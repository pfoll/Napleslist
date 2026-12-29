/**
 * Storage backend contract for Naples List ops JSON.
 *
 * Fail-closed policy, the unavailable latch, TTL cache, and public seed
 * fallback live in `blob-access.ts`. Swap backends (Upstash Redis, Edge
 * Config, Postgres) by replacing `ops-backend-vercel-blob.ts` and the
 * factory import in `getOpsStore()` — call sites stay unchanged.
 */

import { createVercelBlobOpsStore } from "@/lib/ops-backend-vercel-blob";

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

export function getOpsStore(): OpsStore {
  const g = globalThis as OpsStoreGlobals;
  if (g.__naplesOpsStore) return g.__naplesOpsStore;
  g.__naplesOpsStore = createVercelBlobOpsStore();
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
