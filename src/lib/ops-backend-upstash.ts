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
import { revisionForOpsText } from "@/lib/ops-revision";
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

function etagRedisKey(dataKey: string): string {
  return `${dataKey}:etag`;
}

const CAS_SCRIPT = `
local dataKey = KEYS[1]
local etagKey = KEYS[2]
local expected = ARGV[1]
local payload = ARGV[2]
local newEtag = ARGV[3]
local current = redis.call('GET', etagKey)
if current == false then
  if expected ~= '' then
    return 0
  end
else
  if current ~= expected then
    return 0
  end
end
redis.call('SET', dataKey, payload)
redis.call('SET', etagKey, newEtag)
return 1
`;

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
      const items = await this.mget([key]);
      return items[0]?.result ?? { kind: "missing" };
    },

    async mget(keys: string[]): Promise<import("@/lib/ops-backend").OpsStoreMgetItem[]> {
      const mapped = keys.map((key) => ({
        key,
        pathKey: key,
        redisKey: redisKeyForPath(key),
      }));
      const unknown = mapped.filter((row) => !row.redisKey);
      if (unknown.length > 0) {
        return keys.map((key) => ({
          key,
          result: {
            kind: "unavailable" as const,
            errorClass: "UnknownOpsKey",
            message: `Unknown ops key: ${key}`,
          },
        }));
      }
      try {
        const redisKeys: string[] = [];
        for (const row of mapped) {
          redisKeys.push(row.redisKey!, etagRedisKey(row.redisKey!));
        }
        recordOpsCommand("mget", 1);
        const values = await redis.mget<(string | null)[]>(...redisKeys);
        return mapped.map((row, index) => {
          const payloadRaw = values?.[index * 2] ?? null;
          const etag = values?.[index * 2 + 1] ?? null;
          if (payloadRaw == null) {
            return { key: row.key, result: { kind: "missing" as const } };
          }
          const encoded =
            typeof payloadRaw === "string" ? payloadRaw : String(payloadRaw);
          const text = decompressOpsPayload(encoded);
          const size = Buffer.byteLength(text, "utf8");
          const revision =
            typeof etag === "string" && etag.trim()
              ? etag.trim()
              : revisionForOpsText(text);
          return {
            key: row.key,
            result: { kind: "ok" as const, text, size, revision },
          };
        });
      } catch (error) {
        const classified = classifyUpstashError(error);
        return keys.map((key) => ({
          key,
          result: {
            kind: "unavailable" as const,
            errorClass: classified.errorClass,
            message: classified.message,
          },
        }));
      }
    },

    async put(key: string, text: string): Promise<void> {
      const redisKey = redisKeyForPath(key);
      if (!redisKey) throw new Error(`Unknown ops key: ${key}`);
      recordOpsCommand("set");
      await redis.set(redisKey, compressOpsPayload(text));
      await redis.set(etagRedisKey(redisKey), revisionForOpsText(text));
    },

    async compareAndSet(
      key: string,
      expectedRevision: string,
      text: string,
    ): Promise<import("@/lib/ops-backend").OpsStoreCompareAndSetResult> {
      const redisKey = redisKeyForPath(key);
      if (!redisKey) {
        return {
          kind: "unavailable",
          errorClass: "UnknownOpsKey",
          message: `Unknown ops key: ${key}`,
        };
      }
      const newEtag = revisionForOpsText(text);
      const payload = compressOpsPayload(text);
      try {
        recordOpsCommand("eval", 1);
        const result = (await redis.eval(
          CAS_SCRIPT,
          [redisKey, etagRedisKey(redisKey)],
          [expectedRevision, payload, newEtag],
        )) as number;
        if (result === 1) {
          return { kind: "ok", revision: newEtag };
        }
        return { kind: "conflict" };
      } catch (error) {
        const classified = classifyUpstashError(error);
        return {
          kind: "unavailable",
          errorClass: classified.errorClass,
          message: classified.message,
        };
      }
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
