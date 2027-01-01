import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";
import { setSubmissionIdempotencyBinding } from "@/lib/submission-idempotency";

/**
 * Short-lived exclusive claim around Grok webhook delivery for one
 * clientSubmissionId. Concurrent pending replays must send exactly once
 * while a claim is held. TTL covers the 8s webhook timeout plus persist.
 */
export const SUBMISSION_DELIVERY_CLAIM_TTL_SECONDS = 30;

const KEY_PREFIX = "ops:v1:submission:delivery:";

export type SubmissionDeliveryClaimStore = {
  /**
   * SET NX the delivery-claim key. Returns an ownership token when this
   * caller won, or null when another delivery is already in flight.
   */
  claim(clientSubmissionId: string): Promise<string | null>;
  /** Drop the claim only when the caller still owns the token. */
  release(clientSubmissionId: string, token: string): Promise<void>;
};

type MemoryEntry = { token: string; expiresAt: number };

type ClaimGlobals = typeof globalThis & {
  __naplesSubmissionDeliveryClaim?: SubmissionDeliveryClaimStore;
  __naplesSubmissionDeliveryClaimMemory?: Map<string, MemoryEntry>;
  __naplesSubmissionDeliveryClaimNow?: () => number;
  __naplesSubmissionDeliveryClaimEnabled?: boolean;
};

function nowMs(): number {
  const g = globalThis as ClaimGlobals;
  return g.__naplesSubmissionDeliveryClaimNow?.() ?? Date.now();
}

function memoryMap(): Map<string, MemoryEntry> {
  const g = globalThis as ClaimGlobals;
  if (!g.__naplesSubmissionDeliveryClaimMemory) {
    g.__naplesSubmissionDeliveryClaimMemory = new Map();
  }
  return g.__naplesSubmissionDeliveryClaimMemory;
}

function keyFor(clientSubmissionId: string): string {
  return `${KEY_PREFIX}${clientSubmissionId}`;
}

export function createMemorySubmissionDeliveryClaimStore(
  ttlSeconds = SUBMISSION_DELIVERY_CLAIM_TTL_SECONDS,
): SubmissionDeliveryClaimStore {
  return {
    async claim(clientSubmissionId) {
      // Synchronous check-and-set so concurrent pending replays cannot both
      // observe a miss and both send.
      const map = memoryMap();
      const entry = map.get(clientSubmissionId);
      if (entry && entry.expiresAt > nowMs()) return null;
      const token = crypto.randomUUID();
      map.set(clientSubmissionId, {
        token,
        expiresAt: nowMs() + ttlSeconds * 1000,
      });
      return token;
    },
    async release(clientSubmissionId, token) {
      const map = memoryMap();
      const entry = map.get(clientSubmissionId);
      if (!entry) return;
      if (entry.token !== token) return;
      map.delete(clientSubmissionId);
    },
  };
}

export type SubmissionDeliveryClaimRedis = {
  setNxEx(key: string, value: string, exSeconds: number): Promise<boolean>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<void>;
};

export function createRedisSubmissionDeliveryClaimStore(
  redis: SubmissionDeliveryClaimRedis,
  ttlSeconds = SUBMISSION_DELIVERY_CLAIM_TTL_SECONDS,
): SubmissionDeliveryClaimStore {
  return {
    async claim(clientSubmissionId) {
      recordOpsCommand("setnx");
      const token = crypto.randomUUID();
      const won = await redis.setNxEx(keyFor(clientSubmissionId), token, ttlSeconds);
      return won ? token : null;
    },
    async release(clientSubmissionId, token) {
      recordOpsCommand("get");
      const key = keyFor(clientSubmissionId);
      const current = await redis.get(key);
      if (current !== token) return;
      await redis.del(key);
    },
  };
}

function upstashConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
}

export function createUpstashSubmissionDeliveryClaimStore(
  env: NodeJS.ProcessEnv = process.env,
): SubmissionDeliveryClaimStore {
  const redis = new Redis({
    url: env.KV_REST_API_URL!.trim(),
    token: env.KV_REST_API_TOKEN!.trim(),
  });
  return createRedisSubmissionDeliveryClaimStore({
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
    async del(key) {
      await redis.del(key);
    },
  });
}

export function getSubmissionDeliveryClaimStore(
  env: NodeJS.ProcessEnv = process.env,
): SubmissionDeliveryClaimStore {
  const g = globalThis as ClaimGlobals;
  if (g.__naplesSubmissionDeliveryClaim) return g.__naplesSubmissionDeliveryClaim;
  if (upstashConfigured(env)) return createUpstashSubmissionDeliveryClaimStore(env);
  return createMemorySubmissionDeliveryClaimStore();
}

export function setSubmissionDeliveryClaimStoreForTests(
  store: SubmissionDeliveryClaimStore | null,
): void {
  const g = globalThis as ClaimGlobals;
  g.__naplesSubmissionDeliveryClaimMemory = new Map();
  if (!store) {
    delete g.__naplesSubmissionDeliveryClaim;
    return;
  }
  g.__naplesSubmissionDeliveryClaim = store;
}

export function resetSubmissionDeliveryClaimMemoryForTests(): void {
  const g = globalThis as ClaimGlobals;
  g.__naplesSubmissionDeliveryClaimMemory = new Map();
  delete g.__naplesSubmissionDeliveryClaimNow;
  g.__naplesSubmissionDeliveryClaimEnabled = true;
}

/** Test seam: advance or pin the memory-claim clock for TTL checks. */
export function setSubmissionDeliveryClaimNowForTests(now: (() => number) | null): void {
  const g = globalThis as ClaimGlobals;
  if (!now) {
    delete g.__naplesSubmissionDeliveryClaimNow;
    return;
  }
  g.__naplesSubmissionDeliveryClaimNow = now;
}

/**
 * Mutation seam: when false, claim always succeeds so concurrent pending
 * replays can double-send (must make the exactly-one concurrent assertion fail).
 */
export function setDeliveryClaimEnabledForTests(enabled: boolean): void {
  const g = globalThis as ClaimGlobals;
  g.__naplesSubmissionDeliveryClaimEnabled = enabled;
}

export function deliveryClaimEnabled(): boolean {
  const g = globalThis as ClaimGlobals;
  return g.__naplesSubmissionDeliveryClaimEnabled !== false;
}

/**
 * Claim exclusive webhook delivery for this clientSubmissionId.
 * When the mutation seam is off, every caller is treated as the winner.
 */
export async function claimSubmissionDelivery(
  clientSubmissionId: string,
): Promise<string | null> {
  if (!deliveryClaimEnabled()) return "mutation-bypass";
  return getSubmissionDeliveryClaimStore().claim(clientSubmissionId);
}

export async function releaseSubmissionDelivery(
  clientSubmissionId: string,
  token: string,
): Promise<void> {
  if (!deliveryClaimEnabled()) return;
  if (token === "mutation-bypass") return;
  await getSubmissionDeliveryClaimStore().release(clientSubmissionId, token);
}
