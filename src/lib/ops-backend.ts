/**
 * Storage backend contract for Naples List ops JSON.
 *
 * Fail-closed policy, the unavailable latch, TTL cache, and public seed
 * fallback live in `blob-access.ts` / `public-vendors.ts`.
 *
 * Selection:
 * - Upstash Redis when `KV_REST_API_URL` (+ token) is set (Production)
 * - In-memory otherwise (Preview / local / tests)
 *
 * Vercel Blob remains in `ops-backend-vercel-blob.ts` but is unused.
 */

import { createMemoryOpsStore } from "@/lib/ops-backend-memory";
import {
  createUpstashOpsStore,
  isUpstashEnvConfigured,
} from "@/lib/ops-backend-upstash";

export type OpsStoreGetResult =
  | { kind: "ok"; text: string; size: number; revision: string }
  | { kind: "missing" }
  | { kind: "unavailable"; errorClass: string; message: string };

export type OpsStoreCompareAndSetResult =
  | { kind: "ok"; revision: string }
  | { kind: "conflict" }
  | { kind: "unavailable"; errorClass: string; message: string };

export type OpsStoreMgetItem = {
  key: string;
  result: OpsStoreGetResult;
};

export type OpsStoreListItem = {
  pathname: string;
  size: number;
};

export type OpsStoreHeadResult = {
  pathname: string;
  size: number;
};

export type OpsStoreAvailability = {
  configured: boolean;
  available: boolean;
};

export type OpsStore = {
  readonly id: string;
  isConfigured(): boolean;
  availability(): OpsStoreAvailability;
  get(key: string): Promise<OpsStoreGetResult>;
  /** Batched cold reads; one Redis MGET when supported. */
  mget(keys: string[]): Promise<OpsStoreMgetItem[]>;
  put(key: string, text: string): Promise<void>;
  /**
   * Atomic write when `expectedRevision` matches the stored etag (empty string
   * when the key is missing). Returns conflict when another writer landed first.
   */
  compareAndSet(
    key: string,
    expectedRevision: string,
    text: string,
  ): Promise<OpsStoreCompareAndSetResult>;
  listPrefix(prefix: string): Promise<OpsStoreListItem[]>;
  head(key: string): Promise<OpsStoreHeadResult | null>;
};

type OpsStoreGlobals = typeof globalThis & {
  __naplesOpsStore?: OpsStore;
};

/** Always-configured store that fails every read/write — e2e / unit seam. */
export function createUnavailableOpsStore(
  errorClass = "UpstashError",
): OpsStore {
  return {
    id: "unavailable-test",
    isConfigured: () => true,
    availability: () => ({ configured: true, available: false }),
    async get() {
      return {
        kind: "unavailable",
        errorClass,
        message: "Forced storage unavailable",
      };
    },
    async mget(keys) {
      return keys.map((key) => ({
        key,
        result: {
          kind: "unavailable" as const,
          errorClass,
          message: "Forced storage unavailable",
        },
      }));
    },
    async put() {
      throw new Error(errorClass);
    },
    async compareAndSet() {
      return {
        kind: "unavailable" as const,
        errorClass,
        message: "Forced storage unavailable",
      };
    },
    async listPrefix() {
      return [];
    },
    async head() {
      return null;
    },
  };
}

export function createDefaultOpsStore(): OpsStore {
  if (process.env.OPS_STORE_FORCE_UNAVAILABLE === "1") {
    return createUnavailableOpsStore(
      process.env.OPS_STORE_FORCE_UNAVAILABLE_CLASS?.trim() || "UpstashError",
    );
  }
  if (isUpstashEnvConfigured()) {
    return createUpstashOpsStore();
  }
  return createMemoryOpsStore();
}

export function getOpsStore(): OpsStore {
  const g = globalThis as OpsStoreGlobals;
  if (g.__naplesOpsStore) return g.__naplesOpsStore;
  g.__naplesOpsStore = createDefaultOpsStore();
  return g.__naplesOpsStore;
}

/** Test seam: swap the backend without touching call sites. */
export function setOpsStoreForTests(store: OpsStore | null): void {
  const g = globalThis as OpsStoreGlobals;
  if (!store) {
    delete g.__naplesOpsStore;
    return;
  }
  g.__naplesOpsStore = store;
}

export function assertNoRealUpstashInTests(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): void {
  const url = env.KV_REST_API_URL?.trim() ?? "";
  if (!url) return;
  if (env.NL_ALLOW_REAL_UPSTASH === "1") return;
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    host = url;
  }
  if (
    host.includes("upstash.io") ||
    host.includes("upstash.com") ||
    host.endsWith(".kv.vercel-storage.com")
  ) {
    throw new Error(
      `Refusing to run tests/e2e against real Upstash host ${host}. Unset KV_REST_API_URL or set NL_ALLOW_REAL_UPSTASH=1.`,
    );
  }
}
