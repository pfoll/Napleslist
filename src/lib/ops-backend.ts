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
  | { kind: "ok"; text: string; size: number }
  | { kind: "missing" }
  | { kind: "unavailable"; errorClass: string; message: string };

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
  put(key: string, text: string): Promise<void>;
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
    async put() {
      throw new Error(errorClass);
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
