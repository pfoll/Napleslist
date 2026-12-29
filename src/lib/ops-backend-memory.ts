import type {
  OpsStore,
  OpsStoreGetResult,
  OpsStoreHeadResult,
  OpsStoreListItem,
} from "@/lib/ops-backend";
import { OPS_LOGICAL_KEYS, pathForLogical, redisKeyForPath } from "@/lib/ops-keys";

/**
 * In-process memory OpsStore for preview/dev and tests when Upstash env is
 * absent. Never talks to Vercel Blob.
 */
export function createMemoryOpsStore(
  seed: Record<string, string> = {},
): OpsStore {
  const data = new Map<string, string>(Object.entries(seed));

  return {
    id: "memory",

    isConfigured(): boolean {
      // Memory is the non-persistent fallback; Studio treats it as local memory.
      return false;
    },

    availability() {
      return { configured: false, available: true };
    },

    async get(key: string): Promise<OpsStoreGetResult> {
      const redisKey = redisKeyForPath(key) ?? key;
      const text = data.get(redisKey) ?? data.get(key);
      if (text == null) return { kind: "missing" };
      return { kind: "ok", text, size: Buffer.byteLength(text, "utf8") };
    },

    async put(key: string, text: string): Promise<void> {
      const redisKey = redisKeyForPath(key) ?? key;
      data.set(redisKey, text);
    },

    async listPrefix(prefix: string): Promise<OpsStoreListItem[]> {
      const items: OpsStoreListItem[] = [];
      for (const logical of OPS_LOGICAL_KEYS) {
        const path = pathForLogical(logical);
        if (!path.startsWith(prefix) && !`ops/`.startsWith(prefix)) continue;
        const redisKey = redisKeyForPath(path)!;
        const text = data.get(redisKey);
        if (text == null) continue;
        items.push({
          pathname: path,
          size: Buffer.byteLength(text, "utf8"),
        });
      }
      return items;
    },

    async head(key: string): Promise<OpsStoreHeadResult | null> {
      const result = await this.get(key);
      if (result.kind !== "ok") return null;
      return { pathname: key, size: result.size };
    },
  };
}
