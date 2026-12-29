import { Redis } from "@upstash/redis";
import { gunzipSync, gzipSync } from "zlib";
import type {
  OpsStore,
  OpsStoreGetResult,
  OpsStoreHeadResult,
  OpsStoreListItem,
} from "@/lib/ops-backend";
import {
  OPS_LOGICAL_KEYS,
  pathForLogical,
  redisKeyForLogical,
  redisKeyForPath,
} from "@/lib/ops-keys";
import { recordOpsCommand } from "@/lib/ops-usage";

function upstashConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim(),
  );
}

function createRedis(env: NodeJS.ProcessEnv = process.env): Redis {
  return new Redis({
    url: env.KV_REST_API_URL!.trim(),
    token: env.KV_REST_API_TOKEN!.trim(),
  });
}

/** gzip JSON → base64 for Redis string values. */
export function compressOpsPayload(text: string): string {
  return gzipSync(Buffer.from(text, "utf8")).toString("base64");
}

export function decompressOpsPayload(value: string): string {
  const buf = Buffer.from(value, "base64");
  return gunzipSync(buf).toString("utf8");
}

function classifyUpstashError(error: unknown): { errorClass: string; message: string } {
  if (error && typeof error === "object" && "message" in error) {
    const message = String((error as { message?: unknown }).message ?? "Upstash error");
    const name =
      "name" in error && typeof (error as { name?: unknown }).name === "string"
        ? String((error as { name: string }).name)
        : "UpstashError";
    return { errorClass: name, message };
  }
  return { errorClass: "UpstashError", message: "Upstash storage unavailable" };
}

export function createUpstashOpsStore(
  env: NodeJS.ProcessEnv = process.env,
  redis = createRedis(env),
): OpsStore {
  return {
    id: "upstash-redis",

    isConfigured(): boolean {
      return upstashConfigured(env);
    },

    availability() {
      const configured = upstashConfigured(env);
      return { configured, available: configured };
    },

    async get(key: string): Promise<OpsStoreGetResult> {
      const redisKey = redisKeyForPath(key);
      if (!redisKey) {
        return {
          kind: "unavailable",
          errorClass: "UnknownOpsKey",
          message: `Unknown ops key: ${key}`,
        };
      }
      try {
        recordOpsCommand("get");
        const value = await redis.get<string>(redisKey);
        if (value == null) return { kind: "missing" };
        const encoded = typeof value === "string" ? value : String(value);
        const text = decompressOpsPayload(encoded);
        return { kind: "ok", text, size: Buffer.byteLength(text, "utf8") };
      } catch (error) {
        const classified = classifyUpstashError(error);
        return {
          kind: "unavailable",
          errorClass: classified.errorClass,
          message: classified.message,
        };
      }
    },

    async put(key: string, text: string): Promise<void> {
      const redisKey = redisKeyForPath(key);
      if (!redisKey) throw new Error(`Unknown ops key: ${key}`);
      recordOpsCommand("set");
      await redis.set(redisKey, compressOpsPayload(text));
    },

    async listPrefix(prefix: string): Promise<OpsStoreListItem[]> {
      const items: OpsStoreListItem[] = [];
      for (const logical of OPS_LOGICAL_KEYS) {
        const path = pathForLogical(logical);
        if (!path.startsWith(prefix)) continue;
        recordOpsCommand("exists");
        const exists = await redis.exists(redisKeyForLogical(logical));
        if (!exists) continue;
        // Size unknown without GET; report presence with size 0 placeholder.
        // Health prefers cached body sizes when available.
        items.push({ pathname: path, size: 0 });
      }
      return items;
    },

    async head(key: string): Promise<OpsStoreHeadResult | null> {
      const redisKey = redisKeyForPath(key);
      if (!redisKey) return null;
      recordOpsCommand("exists");
      const exists = await redis.exists(redisKey);
      if (!exists) return null;
      return { pathname: key, size: 0 };
    },
  };
}

export function isUpstashEnvConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return upstashConfigured(env);
}
