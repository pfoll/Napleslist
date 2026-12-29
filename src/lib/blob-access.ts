import { getOpsStore, setOpsStoreForTests } from "@/lib/ops-backend";
import { revisionForOpsText } from "@/lib/ops-revision";
import {
  maybeFlushOpsUsage,
  readOpsUsageTotals,
  resetOpsUsageForTests,
  setOpsUsageRoute,
} from "@/lib/ops-usage";

/** Canonical private ops keys for Naples List Studio. */
export const OPS_BLOB_KEYS = [
  "ops/napleslist-state.json",
  "ops/vendor-decision-makers.json",
  "ops/demand-radar.json",
  "ops/relationships.json",
  "ops/launch-readiness.json",
] as const;

export type OpsBlobKey = (typeof OPS_BLOB_KEYS)[number];

export const BLOB_READ_TTL_MS = 60_000;
export const STORAGE_HEALTH_TTL_MS = 60_000;

import { STORAGE_UNAVAILABLE_BANNER } from "@/lib/storage-banner";
export { STORAGE_UNAVAILABLE_BANNER };

export type BlobCallOp = "get" | "put" | "list" | "head";

export type BlobReadOk = {
  kind: "ok";
  text: string;
  size: number;
  fromCache: boolean;
  revision: string;
};

export type BlobReadMissing = {
  kind: "missing";
};

export type BlobReadUnavailable = {
  kind: "unavailable";
  errorClass: string;
  message: string;
};

export type BlobReadOutcome = BlobReadOk | BlobReadMissing | BlobReadUnavailable;

export type StorageAvailability = {
  available: boolean;
  lastErrorClass: string | null;
  lastErrorMessage: string | null;
  updatedAt: string | null;
};

export type OpsKeyHealth = {
  key: OpsBlobKey;
  present: boolean;
  size: number | null;
  /** Present only when a successful JSON body is already in the TTL cache. */
  recordCount: number | null;
};

export type OpsUsageHealth = {
  today: number;
  yesterday: number;
  monthToDate: number;
  todayKey: string;
  yesterdayKey: string;
};

export type OpsStorageHealth = {
  storageAvailable: boolean;
  state: "available" | "unavailable" | "memory";
  backendId: string;
  lastErrorClass: string | null;
  lastErrorMessage: string | null;
  checkedAt: string;
  fromCache: boolean;
  keys: OpsKeyHealth[];
  usage: OpsUsageHealth | null;
  /** Stripe daily reconcile readiness: configured | not configured. */
  stripeReconcile: "configured" | "not configured";
};

type CacheEntry = {
  text: string;
  size: number;
  revision: string;
  expiresAt: number;
};

type HealthCacheEntry = {
  health: OpsStorageHealth;
  expiresAt: number;
};

type BlobAccessGlobals = typeof globalThis & {
  __naplesBlobTextCache?: Map<string, CacheEntry>;
  __naplesBlobHealthCache?: HealthCacheEntry | null;
  __naplesBlobAvailability?: StorageAvailability;
  __naplesBlobCallCounts?: Record<BlobCallOp, number>;
  __naplesBlobCallByPath?: Record<string, number>;
};

const g = globalThis as BlobAccessGlobals;

function textCache(): Map<string, CacheEntry> {
  if (!g.__naplesBlobTextCache) g.__naplesBlobTextCache = new Map();
  return g.__naplesBlobTextCache;
}

function callCounts(): Record<BlobCallOp, number> {
  if (!g.__naplesBlobCallCounts) {
    g.__naplesBlobCallCounts = { get: 0, put: 0, list: 0, head: 0 };
  }
  return g.__naplesBlobCallCounts;
}

function callByPath(): Record<string, number> {
  if (!g.__naplesBlobCallByPath) g.__naplesBlobCallByPath = {};
  return g.__naplesBlobCallByPath;
}

type EnvLike = Record<string, string | undefined>;

/** True when durable OpsStore (Upstash) is configured for this process. */
export function blobTokenPresent(env?: EnvLike): boolean {
  if (env) {
    if (env.OPS_STORE_FORCE_UNAVAILABLE === "1") return true;
    return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
  }
  return getOpsStore().isConfigured();
}

/**
 * Seed-on-missing defaults OFF in production. Opt in with
 * BLOB_ALLOW_SEED_ON_MISSING=1 for brand-new empty stores only.
 */
export function allowSeedOnMissing(env: EnvLike = process.env): boolean {
  if (env.BLOB_ALLOW_SEED_ON_MISSING === "1") return true;
  if (env.BLOB_ALLOW_SEED_ON_MISSING === "0") return false;
  return env.VERCEL_ENV !== "production" && env.NODE_ENV !== "production";
}

export function isProductionLike(env: EnvLike = process.env): boolean {
  return env.VERCEL_ENV === "production" || env.NODE_ENV === "production";
}

export class StorageUnavailableError extends Error {
  readonly errorClass: string;
  readonly status = 503;

  constructor(errorClass: string, message = STORAGE_UNAVAILABLE_BANNER) {
    super(message);
    this.name = "StorageUnavailableError";
    this.errorClass = errorClass;
  }
}

export function isStorageUnavailableError(
  value: unknown,
): value is StorageUnavailableError {
  if (value instanceof StorageUnavailableError) return true;
  if (!value || typeof value !== "object") return false;
  const err = value as { name?: unknown; message?: unknown; cause?: unknown };
  if (err.name === "StorageUnavailableError") return true;
  if (
    typeof err.message === "string" &&
    err.message.includes(STORAGE_UNAVAILABLE_BANNER)
  ) {
    return true;
  }
  if (err.cause) return isStorageUnavailableError(err.cause);
  return false;
}

export function getStorageAvailability(): StorageAvailability {
  return (
    g.__naplesBlobAvailability ?? {
      available: true,
      lastErrorClass: null,
      lastErrorMessage: null,
      updatedAt: null,
    }
  );
}

export function markStorageUnavailable(
  errorClass: string,
  message = STORAGE_UNAVAILABLE_BANNER,
): void {
  g.__naplesBlobAvailability = {
    available: false,
    lastErrorClass: errorClass,
    lastErrorMessage: message,
    updatedAt: new Date().toISOString(),
  };
  // Drop any cached bodies so a warm instance cannot treat seed/memory as real.
  textCache().clear();
  g.__naplesBlobHealthCache = null;
}

export function markStorageAvailable(): void {
  g.__naplesBlobAvailability = {
    available: true,
    lastErrorClass: null,
    lastErrorMessage: null,
    updatedAt: new Date().toISOString(),
  };
}

export function assertStorageWritable(): void {
  const availability = getStorageAvailability();
  if (!availability.available) {
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
      availability.lastErrorMessage ?? STORAGE_UNAVAILABLE_BANNER,
    );
  }
}

/**
 * While the latch is down, skip Blob for one TTL window, then retry a real
 * read. A successful 200 clears the latch without a redeploy. Writes stay
 * blocked until that successful read.
 */
export function shouldRetryUnavailableBlobRead(now = Date.now()): boolean {
  const availability = getStorageAvailability();
  if (availability.available) return true;
  if (!availability.updatedAt) return true;
  const stamped = Date.parse(availability.updatedAt);
  if (!Number.isFinite(stamped)) return true;
  return now - stamped >= BLOB_READ_TTL_MS;
}

export function ageStorageUnavailableForTests(msAgo: number): void {
  const availability = getStorageAvailability();
  g.__naplesBlobAvailability = {
    available: false,
    lastErrorClass: availability.lastErrorClass ?? "unavailable",
    lastErrorMessage: availability.lastErrorMessage ?? STORAGE_UNAVAILABLE_BANNER,
    updatedAt: new Date(Date.now() - msAgo).toISOString(),
  };
}

export function recordBlobCall(op: BlobCallOp, path = "*"): void {
  const counts = callCounts();
  counts[op] += 1;
  const byPath = callByPath();
  const key = `${op}:${path}`;
  byPath[key] = (byPath[key] ?? 0) + 1;
}

export function getBlobCallCounters(): {
  byOp: Record<BlobCallOp, number>;
  byPath: Record<string, number>;
} {
  return {
    byOp: { ...callCounts() },
    byPath: { ...callByPath() },
  };
}

export function resetBlobAccessForTests(): void {
  g.__naplesBlobTextCache = new Map();
  g.__naplesBlobHealthCache = null;
  g.__naplesBlobAvailability = {
    available: true,
    lastErrorClass: null,
    lastErrorMessage: null,
    updatedAt: null,
  };
  g.__naplesBlobCallCounts = { get: 0, put: 0, list: 0, head: 0 };
  g.__naplesBlobCallByPath = {};
  setOpsStoreForTests(null);
  resetOpsUsageForTests();
  setOpsUsageRoute(null);
}

/** Test helper: install a warm TTL cache entry without calling Blob. */
export function seedBlobTextCacheForTests(
  pathname: string,
  text: string,
  ttlMs = BLOB_READ_TTL_MS,
  revision = "",
): void {
  textCache().set(pathname, {
    text,
    size: Buffer.byteLength(text, "utf8"),
    revision: revision || revisionForOpsText(text),
    expiresAt: Date.now() + ttlMs,
  });
}

export function resetBlobCallCountersForTests(): void {
  g.__naplesBlobCallCounts = { get: 0, put: 0, list: 0, head: 0 };
  g.__naplesBlobCallByPath = {};
}

export function invalidateBlobTextCache(pathname?: string): void {
  if (!pathname) {
    textCache().clear();
  } else {
    textCache().delete(pathname);
  }
  g.__naplesBlobHealthCache = null;
}

function classifyBlobError(error: unknown): { errorClass: string; message: string } {
  if (error instanceof StorageUnavailableError) {
    return { errorClass: error.errorClass, message: error.message };
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = String((error as { message?: unknown }).message ?? "Blob error");
    const name =
      "name" in error && typeof (error as { name?: unknown }).name === "string"
        ? String((error as { name: string }).name)
        : "OpsStoreError";
    return { errorClass: name, message };
  }
  return { errorClass: "OpsStoreError", message: "Ops storage unavailable" };
}

function cachedText(pathname: string, now = Date.now()): BlobReadOk | null {
  const entry = textCache().get(pathname);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    textCache().delete(pathname);
    return null;
  }
  return {
    kind: "ok",
    text: entry.text,
    size: entry.size,
    fromCache: true,
    revision: entry.revision,
  };
}

function storeTextCache(
  pathname: string,
  text: string,
  size: number,
  revision: string,
): void {
  textCache().set(pathname, {
    text,
    size,
    revision,
    expiresAt: Date.now() + BLOB_READ_TTL_MS,
  });
}

/**
 * Read a private JSON blob. Uses a 60s in-memory TTL so Studio does at most
 * one origin get per key per window. Never treats errors as empty/seed.
 */
export async function readPrivateBlobText(
  pathname: string,
  options?: { bypassCache?: boolean },
): Promise<BlobReadOutcome> {
  const store = getOpsStore();
  if (!store.isConfigured()) {
    return { kind: "missing" };
  }

  const availability = getStorageAvailability();
  if (!availability.available && !shouldRetryUnavailableBlobRead()) {
    return {
      kind: "unavailable",
      errorClass: availability.lastErrorClass ?? "unavailable",
      message: availability.lastErrorMessage ?? STORAGE_UNAVAILABLE_BANNER,
    };
  }

  if (!options?.bypassCache) {
    const hit = cachedText(pathname);
    if (hit) return hit;
  }

  try {
    recordBlobCall("get", pathname);
    const result = await store.get(pathname);
    if (result.kind === "missing") {
      return { kind: "missing" };
    }
    if (result.kind === "unavailable") {
      markStorageUnavailable(result.errorClass);
      return {
        kind: "unavailable",
        errorClass: result.errorClass,
        message: STORAGE_UNAVAILABLE_BANNER,
      };
    }
    storeTextCache(pathname, result.text, result.size, result.revision);
    markStorageAvailable();
    void maybeFlushOpsUsage();
    return {
      kind: "ok",
      text: result.text,
      size: result.size,
      fromCache: false,
      revision: result.revision,
    };
  } catch (error) {
    const classified = classifyBlobError(error);
    markStorageUnavailable(classified.errorClass, STORAGE_UNAVAILABLE_BANNER);
    return {
      kind: "unavailable",
      errorClass: classified.errorClass,
      message: STORAGE_UNAVAILABLE_BANNER,
    };
  }
}

/**
 * Write private JSON only after availability is confirmed. Mutations must call
 * this; read paths must never write.
 */
export async function writePrivateBlobText(
  pathname: string,
  text: string,
): Promise<void> {
  const store = getOpsStore();
  if (!store.isConfigured()) return;
  assertStorageWritable();
  try {
    recordBlobCall("put", pathname);
    await store.put(pathname, text);
    storeTextCache(
      pathname,
      text,
      Buffer.byteLength(text, "utf8"),
      revisionForOpsText(text),
    );
    markStorageAvailable();
    g.__naplesBlobHealthCache = null;
    void maybeFlushOpsUsage();
  } catch (error) {
    const classified = classifyBlobError(error);
    markStorageUnavailable(classified.errorClass, STORAGE_UNAVAILABLE_BANNER);
    throw new StorageUnavailableError(classified.errorClass);
  }
}

/**
 * Batched cold reads for Studio pages (one OpsStore MGET when backed by Upstash).
 */
export async function readPrivateBlobTexts(
  pathnames: string[],
  options?: { bypassCache?: boolean },
): Promise<Map<string, BlobReadOutcome>> {
  const out = new Map<string, BlobReadOutcome>();
  if (pathnames.length === 0) return out;

  const store = getOpsStore();
  if (!store.isConfigured()) {
    for (const pathname of pathnames) {
      out.set(pathname, { kind: "missing" });
    }
    return out;
  }

  const availability = getStorageAvailability();
  if (!availability.available && !shouldRetryUnavailableBlobRead()) {
    const unavailable: BlobReadUnavailable = {
      kind: "unavailable",
      errorClass: availability.lastErrorClass ?? "unavailable",
      message: availability.lastErrorMessage ?? STORAGE_UNAVAILABLE_BANNER,
    };
    for (const pathname of pathnames) out.set(pathname, unavailable);
    return out;
  }

  const uncached: string[] = [];
  if (!options?.bypassCache) {
    for (const pathname of pathnames) {
      const hit = cachedText(pathname);
      if (hit) out.set(pathname, hit);
      else uncached.push(pathname);
    }
  } else {
    uncached.push(...pathnames);
  }

  if (uncached.length > 0) {
    try {
      recordBlobCall("get", "*");
      const items = await store.mget(uncached);
      for (const item of items) {
        if (item.result.kind === "missing") {
          out.set(item.key, { kind: "missing" });
          continue;
        }
        if (item.result.kind === "unavailable") {
          markStorageUnavailable(item.result.errorClass);
          out.set(item.key, {
            kind: "unavailable",
            errorClass: item.result.errorClass,
            message: STORAGE_UNAVAILABLE_BANNER,
          });
          continue;
        }
        storeTextCache(
          item.key,
          item.result.text,
          item.result.size,
          item.result.revision,
        );
        out.set(item.key, {
          kind: "ok",
          text: item.result.text,
          size: item.result.size,
          fromCache: false,
          revision: item.result.revision,
        });
      }
      markStorageAvailable();
      void maybeFlushOpsUsage();
    } catch (error) {
      const classified = classifyBlobError(error);
      markStorageUnavailable(classified.errorClass, STORAGE_UNAVAILABLE_BANNER);
      const unavailable: BlobReadUnavailable = {
        kind: "unavailable",
        errorClass: classified.errorClass,
        message: STORAGE_UNAVAILABLE_BANNER,
      };
      for (const pathname of uncached) out.set(pathname, unavailable);
    }
  }

  return out;
}

export type CompareAndSetWriteResult =
  | { kind: "ok"; revision: string }
  | { kind: "conflict" };

export async function compareAndSetPrivateBlobText(
  pathname: string,
  expectedRevision: string,
  text: string,
): Promise<CompareAndSetWriteResult> {
  const store = getOpsStore();
  if (!store.isConfigured()) return { kind: "ok", revision: revisionForOpsText(text) };
  assertStorageWritable();
  try {
    recordBlobCall("put", pathname);
    const result = await store.compareAndSet(pathname, expectedRevision, text);
    if (result.kind === "unavailable") {
      throw new StorageUnavailableError(result.errorClass);
    }
    if (result.kind === "conflict") return { kind: "conflict" };
    storeTextCache(
      pathname,
      text,
      Buffer.byteLength(text, "utf8"),
      result.revision,
    );
    markStorageAvailable();
    g.__naplesBlobHealthCache = null;
    void maybeFlushOpsUsage();
    return { kind: "ok", revision: result.revision };
  } catch (error) {
    if (error instanceof StorageUnavailableError) throw error;
    const classified = classifyBlobError(error);
    markStorageUnavailable(classified.errorClass, STORAGE_UNAVAILABLE_BANNER);
    throw new StorageUnavailableError(classified.errorClass);
  }
}

export function throwIfUnavailable(outcome: BlobReadOutcome): asserts outcome is BlobReadOk | BlobReadMissing {
  if (outcome.kind === "unavailable") {
    throw new StorageUnavailableError(outcome.errorClass, outcome.message);
  }
}

/** Count top-level records for known ops JSON shapes when already cached. */
export function countRecordsForOpsKey(key: OpsBlobKey, text: string): number | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    switch (key) {
      case "ops/napleslist-state.json": {
        const decisions = Array.isArray(parsed.decisions) ? parsed.decisions.length : 0;
        const vendors = Array.isArray(parsed.vendors) ? parsed.vendors.length : 0;
        const exceptions = Array.isArray(parsed.exceptions) ? parsed.exceptions.length : 0;
        return decisions + vendors + exceptions;
      }
      case "ops/vendor-decision-makers.json":
        return Array.isArray(parsed.records) ? parsed.records.length : 0;
      case "ops/demand-radar.json": {
        if (Array.isArray(parsed.signals)) return parsed.signals.length;
        if (Array.isArray(parsed.categories)) return parsed.categories.length;
        return Object.keys(parsed).length;
      }
      case "ops/relationships.json":
        return Array.isArray(parsed.contacts) ? parsed.contacts.length : 0;
      case "ops/launch-readiness.json":
        return 1;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function detailCountsForStateJson(text: string): {
  vendors: number;
  exceptions: number;
  decisions: number;
} | null {
  try {
    const parsed = JSON.parse(text) as Partial<{
      vendors: unknown[];
      exceptions: unknown[];
      decisions: unknown[];
    }>;
    return {
      vendors: Array.isArray(parsed.vendors) ? parsed.vendors.length : 0,
      exceptions: Array.isArray(parsed.exceptions) ? parsed.exceptions.length : 0,
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions.length : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Admin storage health: at most one list (or fallback heads) per TTL window.
 * Never writes. Counts come only from already-cached JSON bodies.
 */
export async function getOpsStorageHealth(options?: {
  bypassCache?: boolean;
}): Promise<OpsStorageHealth> {
  const now = Date.now();
  if (!options?.bypassCache && g.__naplesBlobHealthCache && g.__naplesBlobHealthCache.expiresAt > now) {
    return { ...g.__naplesBlobHealthCache.health, fromCache: true };
  }

  const store = getOpsStore();
  const usage = store.isConfigured() ? await readOpsUsageTotals() : null;

  if (!store.isConfigured()) {
    const health: OpsStorageHealth = {
      storageAvailable: true,
      state: "memory",
      backendId: store.id,
      lastErrorClass: null,
      lastErrorMessage: null,
      checkedAt: new Date().toISOString(),
      fromCache: false,
      keys: OPS_BLOB_KEYS.map((key) => ({
        key,
        present: false,
        size: null,
        recordCount: null,
      })),
      usage: null,
      stripeReconcile: process.env.STRIPE_RESTRICTED_KEY?.trim() ? "configured" : "not configured",
    };
    return health;
  }

  const latch = getStorageAvailability();
  if (!latch.available && !shouldRetryUnavailableBlobRead(now)) {
    const health: OpsStorageHealth = {
      storageAvailable: false,
      state: "unavailable",
      backendId: store.id,
      lastErrorClass: latch.lastErrorClass,
      lastErrorMessage: latch.lastErrorMessage,
      checkedAt: new Date().toISOString(),
      fromCache: false,
      keys: OPS_BLOB_KEYS.map((key) => ({
        key,
        present: false,
        size: null,
        recordCount: null,
      })),
      usage,
      stripeReconcile: process.env.STRIPE_RESTRICTED_KEY?.trim() ? "configured" : "not configured",
    };
    g.__naplesBlobHealthCache = {
      health: { ...health, fromCache: false },
      expiresAt: now + STORAGE_HEALTH_TTL_MS,
    };
    return health;
  }

  try {
    recordBlobCall("list", "ops/");
    const listed = await store.listPrefix("ops/");
    const byPath = new Map(
      listed.map((blob) => [blob.pathname.replace(/^\//, ""), blob] as const),
    );
    const keys: OpsKeyHealth[] = OPS_BLOB_KEYS.map((key) => {
      const blob = byPath.get(key);
      const cached = cachedText(key, now);
      return {
        key,
        present: Boolean(blob),
        size: blob?.size ?? null,
        recordCount: cached ? countRecordsForOpsKey(key, cached.text) : null,
      };
    });
    markStorageAvailable();
    const health: OpsStorageHealth = {
      storageAvailable: true,
      state: "available",
      backendId: store.id,
      lastErrorClass: null,
      lastErrorMessage: null,
      checkedAt: new Date().toISOString(),
      fromCache: false,
      keys,
      usage,
      stripeReconcile: process.env.STRIPE_RESTRICTED_KEY?.trim() ? "configured" : "not configured",
    };
    g.__naplesBlobHealthCache = {
      health: { ...health },
      expiresAt: now + STORAGE_HEALTH_TTL_MS,
    };
    void maybeFlushOpsUsage();
    return health;
  } catch (error) {
    // Fall back to a single head on the primary key if list is blocked.
    try {
      recordBlobCall("head", OPS_BLOB_KEYS[0]);
      const primary = await store.head(OPS_BLOB_KEYS[0]);
      markStorageAvailable();
      const cached = cachedText(OPS_BLOB_KEYS[0], now);
      const health: OpsStorageHealth = {
        storageAvailable: true,
        state: "available",
        backendId: store.id,
        lastErrorClass: null,
        lastErrorMessage: null,
        checkedAt: new Date().toISOString(),
        fromCache: false,
        keys: OPS_BLOB_KEYS.map((key, index) => ({
          key,
          present: index === 0 && Boolean(primary),
          size: index === 0 ? (primary?.size ?? null) : null,
          recordCount:
            index === 0 && cached
              ? countRecordsForOpsKey(key, cached.text)
              : null,
        })),
        usage,
        stripeReconcile: process.env.STRIPE_RESTRICTED_KEY?.trim() ? "configured" : "not configured",
      };
      g.__naplesBlobHealthCache = {
        health: { ...health },
        expiresAt: now + STORAGE_HEALTH_TTL_MS,
      };
      return health;
    } catch (headError) {
      const classified = classifyBlobError(headError ?? error);
      markStorageUnavailable(classified.errorClass);
      const health: OpsStorageHealth = {
        storageAvailable: false,
        state: "unavailable",
        backendId: store.id,
        lastErrorClass: classified.errorClass,
        lastErrorMessage: STORAGE_UNAVAILABLE_BANNER,
        checkedAt: new Date().toISOString(),
        fromCache: false,
        keys: OPS_BLOB_KEYS.map((key) => ({
          key,
          present: false,
          size: null,
          recordCount: null,
        })),
        usage,
        stripeReconcile: process.env.STRIPE_RESTRICTED_KEY?.trim() ? "configured" : "not configured",
      };
      g.__naplesBlobHealthCache = {
        health: { ...health },
        expiresAt: now + STORAGE_HEALTH_TTL_MS,
      };
      return health;
    }
  }
}

/** Optional test seam: inject get/put/list/head replacements via env is not used; tests mock module. */
export async function headPrivateBlob(
  pathname: string,
): Promise<{ size: number; pathname: string } | null> {
  const store = getOpsStore();
  if (!store.isConfigured()) return null;
  const availability = getStorageAvailability();
  if (!availability.available) {
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
    );
  }
  try {
    recordBlobCall("head", pathname);
    return await store.head(pathname);
  } catch (error) {
    const classified = classifyBlobError(error);
    markStorageUnavailable(classified.errorClass);
    throw new StorageUnavailableError(classified.errorClass);
  }
}
