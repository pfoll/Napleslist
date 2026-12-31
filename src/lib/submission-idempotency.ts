import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";

/**
 * Bound for clientSubmissionId replay keys.
 * Forms mint a fresh UUID per mount; seven days covers retries, double-clicks,
 * and flaky networks without retaining keys forever in Redis or memory.
 */
export const SUBMISSION_IDEMPOTENCY_TTL_SECONDS = 7 * 24 * 60 * 60;

const KEY_PREFIX = "ops:v1:submission:id:";

export type SubmissionIdempotencyStore = {
  /** Return the application id previously bound to this clientSubmissionId, if any. */
  get(clientSubmissionId: string): Promise<string | null>;
  /**
   * Bind clientSubmissionId -> applicationId with TTL.
   * Returns true when this caller created the binding (SETNX), false if one
   * already existed.
   */
  setNx(clientSubmissionId: string, applicationId: string): Promise<boolean>;
};

type MemoryEntry = { applicationId: string; expiresAt: number };

type GateGlobals = typeof globalThis & {
  __naplesSubmissionIdempotency?: SubmissionIdempotencyStore;
  __naplesSubmissionIdempotencyMemory?: Map<string, MemoryEntry>;
  __naplesSubmissionIdempotencyNow?: () => number;
};

function nowMs(): number {
  const g = globalThis as GateGlobals;
  return g.__naplesSubmissionIdempotencyNow?.() ?? Date.now();
}

function memoryMap(): Map<string, MemoryEntry> {
  const g = globalThis as GateGlobals;
  if (!g.__naplesSubmissionIdempotencyMemory) {
    g.__naplesSubmissionIdempotencyMemory = new Map();
  }
  return g.__naplesSubmissionIdempotencyMemory;
}

function keyFor(clientSubmissionId: string): string {
  return `${KEY_PREFIX}${clientSubmissionId}`;
}

export function createMemorySubmissionIdempotencyStore(
  ttlSeconds = SUBMISSION_IDEMPOTENCY_TTL_SECONDS,
): SubmissionIdempotencyStore {
  return {
    async get(clientSubmissionId) {
      const entry = memoryMap().get(clientSubmissionId);
      if (!entry) return null;
      if (entry.expiresAt <= nowMs()) {
        memoryMap().delete(clientSubmissionId);
        return null;
      }
      return entry.applicationId;
    },
    async setNx(clientSubmissionId, applicationId) {
      // Synchronous check-and-set so concurrent repair/create callers cannot
      // both observe a miss and both return true (TOCTOU on await get()).
      const map = memoryMap();
      const entry = map.get(clientSubmissionId);
      if (entry && entry.expiresAt > nowMs()) return false;
      map.set(clientSubmissionId, {
        applicationId,
        expiresAt: nowMs() + ttlSeconds * 1000,
      });
      return true;
    },
  };
}

/** Minimal Redis surface used by the submission idempotency store. */
export type SubmissionIdempotencyRedis = {
  setNxEx(key: string, value: string, exSeconds: number): Promise<boolean>;
  get(key: string): Promise<string | null>;
};

/**
 * Production binding write: SET key value NX EX ttl.
 * Returns true only when this caller created the key (SET NX won).
 * Downgrading to plain SET EX breaks multi-writer exclusivity.
 */
export async function setSubmissionIdempotencyBinding(
  redis: {
    set(
      key: string,
      value: string,
      opts: { nx?: boolean; ex: number },
    ): Promise<"OK" | null | undefined | boolean>;
  },
  key: string,
  value: string,
  exSeconds: number,
): Promise<boolean> {
  // Production: SET NX EX. Omitting nx (plain SET EX) fails exclusivity tests.
  const result = await redis.set(key, value, { nx: true, ex: exSeconds });
  return result === "OK";
}

export function createRedisSubmissionIdempotencyStore(
  redis: SubmissionIdempotencyRedis,
  ttlSeconds = SUBMISSION_IDEMPOTENCY_TTL_SECONDS,
): SubmissionIdempotencyStore {
  return {
    async get(clientSubmissionId) {
      recordOpsCommand("get");
      return redis.get(keyFor(clientSubmissionId));
    },
    async setNx(clientSubmissionId, applicationId) {
      recordOpsCommand("setnx");
      return redis.setNxEx(
        keyFor(clientSubmissionId),
        applicationId,
        ttlSeconds,
      );
    },
  };
}

function upstashConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
}

export function createUpstashSubmissionIdempotencyStore(
  env: NodeJS.ProcessEnv = process.env,
): SubmissionIdempotencyStore {
  const redis = new Redis({
    url: env.KV_REST_API_URL!.trim(),
    token: env.KV_REST_API_TOKEN!.trim(),
  });
  return createRedisSubmissionIdempotencyStore({
    async setNxEx(key, value, exSeconds) {
      return setSubmissionIdempotencyBinding(
        {
          async set(k, v, opts) {
            const result = opts.nx
              ? await redis.set(k, v, { nx: true, ex: opts.ex })
              : await redis.set(k, v, { ex: opts.ex });
            return result === "OK" ? "OK" : null;
          },
        },
        key,
        value,
        exSeconds,
      );
    },
    async get(key) {
      const value = await redis.get<string>(key);
      return value == null ? null : String(value);
    },
  });
}

export type SubmissionIdempotencyMutation = {
  /** When false, get always returns null (disables replay via the key store). */
  get?: boolean;
  /** When false, setNx is a no-op that reports success without storing. */
  setNx?: boolean;
};

export function wrapSubmissionIdempotencyStoreForMutation(
  inner: SubmissionIdempotencyStore,
  mutation: SubmissionIdempotencyMutation,
): SubmissionIdempotencyStore {
  return {
    async get(clientSubmissionId) {
      if (mutation.get === false) return null;
      return inner.get(clientSubmissionId);
    },
    async setNx(clientSubmissionId, applicationId) {
      if (mutation.setNx === false) return true;
      return inner.setNx(clientSubmissionId, applicationId);
    },
  };
}

export function getSubmissionIdempotencyStore(
  env: NodeJS.ProcessEnv = process.env,
): SubmissionIdempotencyStore {
  const g = globalThis as GateGlobals;
  if (g.__naplesSubmissionIdempotency) return g.__naplesSubmissionIdempotency;
  if (upstashConfigured(env)) return createUpstashSubmissionIdempotencyStore(env);
  return createMemorySubmissionIdempotencyStore();
}

export function setSubmissionIdempotencyStoreForTests(
  store: SubmissionIdempotencyStore | null,
): void {
  const g = globalThis as GateGlobals;
  g.__naplesSubmissionIdempotencyMemory = new Map();
  if (!store) {
    delete g.__naplesSubmissionIdempotency;
    return;
  }
  g.__naplesSubmissionIdempotency = store;
}

export function resetSubmissionIdempotencyMemoryForTests(): void {
  const g = globalThis as GateGlobals;
  g.__naplesSubmissionIdempotencyMemory = new Map();
  delete g.__naplesSubmissionIdempotencyNow;
}

/** Test seam: advance or pin the memory-store clock for TTL checks. */
export function setSubmissionIdempotencyNowForTests(now: (() => number) | null): void {
  const g = globalThis as GateGlobals;
  if (!now) {
    delete g.__naplesSubmissionIdempotencyNow;
    return;
  }
  g.__naplesSubmissionIdempotencyNow = now;
}
