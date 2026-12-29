import type {
  OpsStore,
  OpsStoreCompareAndSetResult,
  OpsStoreGetResult,
  OpsStoreHeadResult,
  OpsStoreListItem,
  OpsStoreMgetItem,
} from "@/lib/ops-backend";
import { OPS_LOGICAL_KEYS, pathForLogical, redisKeyForPath } from "@/lib/ops-keys";
import { revisionForOpsText } from "@/lib/ops-revision";

/**
 * In-process memory OpsStore for preview/dev and tests when Upstash env is
 * absent. Never talks to Vercel Blob.
 */
export function createMemoryOpsStore(
  seed: Record<string, string> = {},
): OpsStore {
  const data = new Map<string, string>(Object.entries(seed));
  const etags = new Map<string, string>();
  for (const [key, text] of data) {
    etags.set(key, revisionForOpsText(text));
  }

  function resolveKey(key: string): string {
    return redisKeyForPath(key) ?? key;
  }

  function readOne(key: string): OpsStoreGetResult {
    const storageKey = resolveKey(key);
    const text = data.get(storageKey) ?? data.get(key);
    if (text == null) return { kind: "missing" };
    const revision = etags.get(storageKey) ?? revisionForOpsText(text);
    return { kind: "ok", text, size: Buffer.byteLength(text, "utf8"), revision };
  }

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
      return readOne(key);
    },

    async mget(keys: string[]): Promise<OpsStoreMgetItem[]> {
      return keys.map((key) => ({ key, result: readOne(key) }));
    },

    async put(key: string, text: string): Promise<void> {
      const storageKey = resolveKey(key);
      data.set(storageKey, text);
      etags.set(storageKey, revisionForOpsText(text));
    },

    async compareAndSet(
      key: string,
      expectedRevision: string,
      text: string,
    ): Promise<OpsStoreCompareAndSetResult> {
      const storageKey = resolveKey(key);
      const current = etags.get(storageKey);
      const missing = !data.has(storageKey);
      if (missing && expectedRevision !== "") return { kind: "conflict" };
      if (!missing && current !== expectedRevision) return { kind: "conflict" };
      data.set(storageKey, text);
      const revision = revisionForOpsText(text);
      etags.set(storageKey, revision);
      return { kind: "ok", revision };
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
