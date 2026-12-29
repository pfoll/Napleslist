import {
  BlobAccessError,
  BlobNotFoundError,
  BlobServiceNotAvailable,
  BlobServiceRateLimited,
  BlobStoreNotFoundError,
  BlobStoreSuspendedError,
  get,
  head,
  list,
  put,
} from "@vercel/blob";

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

export const STORAGE_UNAVAILABLE_BANNER =
  "Storage unavailable, showing nothing rather than stale data";

export type BlobCallOp = "get" | "put" | "list" | "head";

export type BlobReadOk = {
  kind: "ok";
  text: string;
  size: number;
  fromCache: boolean;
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

export type OpsStorageHealth = {
  storageAvailable: boolean;
  state: "available" | "unavailable" | "memory";
  lastErrorClass: string | null;
  lastErrorMessage: string | null;
  checkedAt: string;
  fromCache: boolean;
  keys: OpsKeyHealth[];
};

type CacheEntry = {
  text: string;
  size: number;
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

export function blobTokenPresent(env: EnvLike = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN?.trim());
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
  return value instanceof StorageUnavailableError;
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
}

/** Test helper: install a warm TTL cache entry without calling Blob. */
export function seedBlobTextCacheForTests(
  pathname: string,
  text: string,
  ttlMs = BLOB_READ_TTL_MS,
): void {
  textCache().set(pathname, {
    text,
    size: Buffer.byteLength(text, "utf8"),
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
  if (error instanceof BlobStoreSuspendedError) {
    return { errorClass: "BlobStoreSuspendedError", message: error.message };
  }
  if (error instanceof BlobAccessError) {
    return { errorClass: "BlobAccessError", message: error.message };
  }
  if (error instanceof BlobServiceNotAvailable) {
    return { errorClass: "BlobServiceNotAvailable", message: error.message };
  }
  if (error instanceof BlobServiceRateLimited) {
    return { errorClass: "BlobServiceRateLimited", message: error.message };
  }
  if (error instanceof BlobStoreNotFoundError) {
    return { errorClass: "BlobStoreNotFoundError", message: error.message };
  }
  if (error instanceof BlobNotFoundError) {
    return { errorClass: "BlobNotFoundError", message: error.message };
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = String((error as { message?: unknown }).message ?? "Blob error");
    const name =
      "name" in error && typeof (error as { name?: unknown }).name === "string"
        ? String((error as { name: string }).name)
        : "BlobError";
    return { errorClass: name, message };
  }
  return { errorClass: "BlobError", message: "Blob storage unavailable" };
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
  };
}

function storeTextCache(pathname: string, text: string, size: number): void {
  textCache().set(pathname, {
    text,
    size,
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
  if (!blobTokenPresent()) {
    return { kind: "missing" };
  }

  const availability = getStorageAvailability();
  if (!availability.available) {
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
    const result = await get(pathname, {
      access: "private",
      useCache: false,
    });
    if (!result) {
      return { kind: "missing" };
    }
    if (result.statusCode !== 200 || !result.stream) {
      const errorClass = `http-${result.statusCode}`;
      markStorageUnavailable(errorClass);
      return {
        kind: "unavailable",
        errorClass,
        message: STORAGE_UNAVAILABLE_BANNER,
      };
    }
    const text = await new Response(result.stream).text();
    const size = result.blob.size ?? Buffer.byteLength(text, "utf8");
    storeTextCache(pathname, text, size);
    markStorageAvailable();
    return { kind: "ok", text, size, fromCache: false };
  } catch (error) {
    // Clean SDK not-found should not latch unavailable.
    if (error instanceof BlobNotFoundError) {
      return { kind: "missing" };
    }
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
  if (!blobTokenPresent()) return;
  assertStorageWritable();
  try {
    recordBlobCall("put", pathname);
    await put(pathname, text, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    storeTextCache(pathname, text, Buffer.byteLength(text, "utf8"));
    markStorageAvailable();
    g.__naplesBlobHealthCache = null;
  } catch (error) {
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

  if (!blobTokenPresent()) {
    const health: OpsStorageHealth = {
      storageAvailable: true,
      state: "memory",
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
    };
    return health;
  }

  const latch = getStorageAvailability();
  if (!latch.available) {
    const health: OpsStorageHealth = {
      storageAvailable: false,
      state: "unavailable",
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
    };
    g.__naplesBlobHealthCache = {
      health: { ...health, fromCache: false },
      expiresAt: now + STORAGE_HEALTH_TTL_MS,
    };
    return health;
  }

  try {
    recordBlobCall("list", "ops/");
    const listed = await list({
      prefix: "ops/",
      limit: 100,
    });
    const byPath = new Map(
      listed.blobs.map((blob) => [blob.pathname.replace(/^\//, ""), blob] as const),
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
      lastErrorClass: null,
      lastErrorMessage: null,
      checkedAt: new Date().toISOString(),
      fromCache: false,
      keys,
    };
    g.__naplesBlobHealthCache = {
      health: { ...health },
      expiresAt: now + STORAGE_HEALTH_TTL_MS,
    };
    return health;
  } catch (error) {
    // Fall back to a single head on the primary key if list is blocked.
    try {
      recordBlobCall("head", OPS_BLOB_KEYS[0]);
      const primary = await head(OPS_BLOB_KEYS[0]);
      markStorageAvailable();
      const cached = cachedText(OPS_BLOB_KEYS[0], now);
      const health: OpsStorageHealth = {
        storageAvailable: true,
        state: "available",
        lastErrorClass: null,
        lastErrorMessage: null,
        checkedAt: new Date().toISOString(),
        fromCache: false,
        keys: OPS_BLOB_KEYS.map((key, index) => ({
          key,
          present: index === 0,
          size: index === 0 ? primary.size : null,
          recordCount:
            index === 0 && cached
              ? countRecordsForOpsKey(key, cached.text)
              : null,
        })),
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
  if (!blobTokenPresent()) return null;
  const availability = getStorageAvailability();
  if (!availability.available) {
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
    );
  }
  try {
    recordBlobCall("head", pathname);
    const result = await head(pathname);
    return { size: result.size, pathname: result.pathname };
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    const classified = classifyBlobError(error);
    markStorageUnavailable(classified.errorClass);
    throw new StorageUnavailableError(classified.errorClass);
  }
}
