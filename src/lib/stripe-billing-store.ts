import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";

/** Processed billing events stay deduped for 40 days. */
export const PROCESSED_EVENT_TTL_SECONDS = 40 * 24 * 60 * 60; // ≥ 35 days
/** Pending claims expire quickly so a crash cannot block Stripe retries. */
export const PENDING_EVENT_TTL_SECONDS = 5 * 60;
const EVENT_PREFIX = "ops:v1:billing:event:";

export type BillingEventRecord = {
  id: string;
  type: string;
  created: number | null;
  livemode: boolean | null;
  state: "pending" | "processed";
  receivedAt: string;
  /** Opaque owner token used for compare-and-set reclaim / mark / release. */
  claimToken?: string;
};

export type ClaimEventResult =
  | { status: "claimed"; claimToken: string }
  | { status: "duplicate" }
  | { status: "unavailable" };

/** Minimal Redis surface used by the Upstash billing dedupe store. */
export type BillingRedisLike = {
  set(
    key: string,
    value: string,
    opts?: { nx?: boolean; ex?: number },
  ): Promise<unknown>;
  get<T = unknown>(key: string): Promise<T | null>;
  del(key: string): Promise<unknown>;
  eval(script: string, keys: string[], args: string[]): Promise<unknown>;
};

/**
 * Reclaim a stale pending claim only when the stored receivedAt and claimToken
 * still match the values observed by this caller.
 * Returns 1 on success, 0 when another writer won the race.
 */
export const STALE_CLAIM_CAS_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then
  return 0
end
local ok, decoded = pcall(cjson.decode, raw)
if not ok or type(decoded) ~= 'table' then
  return 0
end
if decoded['state'] ~= 'pending' then
  return 0
end
local token = decoded['claimToken']
if token == nil then token = '' end
local received = decoded['receivedAt']
if received == nil then received = '' end
if tostring(token) ~= ARGV[1] or tostring(received) ~= ARGV[2] then
  return 0
end
redis.call('SET', KEYS[1], ARGV[3], 'EX', tonumber(ARGV[4]))
return 1
`;

/**
 * Mark processed only when the caller still owns the pending claimToken.
 * Returns 1 on success, 0 when the token no longer matches (stale worker).
 */
export const MARK_PROCESSED_CAS_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then
  return 0
end
local ok, decoded = pcall(cjson.decode, raw)
if not ok or type(decoded) ~= 'table' then
  return 0
end
if decoded['state'] ~= 'pending' then
  return 0
end
local token = decoded['claimToken']
if token == nil then token = '' end
if tostring(token) ~= ARGV[1] then
  return 0
end
decoded['state'] = 'processed'
redis.call('SET', KEYS[1], cjson.encode(decoded), 'EX', tonumber(ARGV[2]))
return 1
`;

/**
 * Release (delete) a pending claim only when claimToken still matches.
 * Returns 1 on delete, 0 when the token no longer matches (stale worker).
 */
export const RELEASE_EVENT_CAS_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then
  return 0
end
local ok, decoded = pcall(cjson.decode, raw)
if not ok or type(decoded) ~= 'table' then
  return 0
end
if decoded['state'] ~= 'pending' then
  return 0
end
local token = decoded['claimToken']
if token == nil then token = '' end
if tostring(token) ~= ARGV[1] then
  return 0
end
redis.call('DEL', KEYS[1])
return 1
`;

export type BillingDedupeStore = {
  /** SETNX-style claim. On success returns the ownership token that was written. */
  claimEvent(eventId: string, record: BillingEventRecord): Promise<ClaimEventResult>;
  /** Mark processed only if claimToken still owns the pending record. */
  markProcessed(eventId: string, claimToken: string): Promise<boolean>;
  /** Drop a pending claim after processing fails so Stripe can retry. */
  releaseEvent(eventId: string, claimToken: string): Promise<boolean>;
  getEvent(eventId: string): Promise<BillingEventRecord | null>;
  /** Remaining TTL in seconds, or null when the key is missing. */
  getEventTtlSeconds(eventId: string): Promise<number | null>;
};

type BillingGlobals = typeof globalThis & {
  __naplesBillingDedupe?: BillingDedupeStore;
  __naplesBillingMemory?: Map<string, BillingEventRecord>;
  __naplesBillingMemoryTtl?: Map<string, number>;
};

function memoryMap(): Map<string, BillingEventRecord> {
  const g = globalThis as BillingGlobals;
  if (!g.__naplesBillingMemory) g.__naplesBillingMemory = new Map();
  return g.__naplesBillingMemory;
}

function memoryTtlMap(): Map<string, number> {
  const g = globalThis as BillingGlobals;
  if (!g.__naplesBillingMemoryTtl) g.__naplesBillingMemoryTtl = new Map();
  return g.__naplesBillingMemoryTtl;
}

function clearMemoryBillingState(): void {
  memoryMap().clear();
  memoryTtlMap().clear();
}

function pendingIsStale(record: BillingEventRecord, now = Date.now()): boolean {
  if (record.state !== "pending") return false;
  const received = Date.parse(record.receivedAt);
  if (!Number.isFinite(received)) return true;
  return now - received >= PENDING_EVENT_TTL_SECONDS * 1000;
}

function withClaimToken(record: BillingEventRecord): BillingEventRecord {
  return {
    ...record,
    claimToken: record.claimToken ?? crypto.randomUUID(),
  };
}

export function createMemoryBillingDedupeStore(): BillingDedupeStore {
  // Each memory store starts empty. The map is process-global, so a new store
  // must not inherit processed reconcile/webhook ids from a previous test run.
  clearMemoryBillingState();
  return {
    async claimEvent(eventId, record) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (existing?.state === "processed") return { status: "duplicate" };
      if (existing?.state === "pending" && !pendingIsStale(existing)) {
        return { status: "duplicate" };
      }
      // Single-threaded Map set is atomic for this process; no dead observe/re-get CAS.
      const owned = withClaimToken(record);
      map.set(eventId, owned);
      // Match Upstash claimEvent: the SETNX write uses the pending TTL even when
      // the caller passed state "processed". markProcessed is what extends it.
      memoryTtlMap().set(eventId, PENDING_EVENT_TTL_SECONDS);
      return { status: "claimed", claimToken: owned.claimToken! };
    },
    async markProcessed(eventId, claimToken) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (!existing || existing.state !== "pending") return false;
      if ((existing.claimToken ?? "") !== claimToken) return false;
      map.set(eventId, { ...existing, state: "processed" });
      memoryTtlMap().set(eventId, PROCESSED_EVENT_TTL_SECONDS);
      return true;
    },
    async releaseEvent(eventId, claimToken) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (!existing || existing.state !== "pending") return false;
      if ((existing.claimToken ?? "") !== claimToken) return false;
      map.delete(eventId);
      memoryTtlMap().delete(eventId);
      return true;
    },
    async getEvent(eventId) {
      return memoryMap().get(eventId) ?? null;
    },
    async getEventTtlSeconds(eventId) {
      if (!memoryMap().has(eventId)) return null;
      return memoryTtlMap().get(eventId) ?? null;
    },
  };
}

function upstashConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
}

function parseRecord(raw: unknown): BillingEventRecord | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as BillingEventRecord;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object") return raw as BillingEventRecord;
  return null;
}

export function createUpstashBillingDedupeStore(
  env: NodeJS.ProcessEnv = process.env,
  redisClient?: BillingRedisLike,
): BillingDedupeStore {
  const redis: BillingRedisLike =
    redisClient ??
    (new Redis({
      url: env.KV_REST_API_URL!.trim(),
      token: env.KV_REST_API_TOKEN!.trim(),
    }) as unknown as BillingRedisLike);

  return {
    async claimEvent(eventId, record) {
      try {
        const owned = withClaimToken(record);
        const payload = JSON.stringify(owned);
        recordOpsCommand("setnx");
        const key = `${EVENT_PREFIX}${eventId}`;
        const ok = await redis.set(key, payload, {
          nx: true,
          ex: PENDING_EVENT_TTL_SECONDS,
        });
        if (ok) return { status: "claimed", claimToken: owned.claimToken! };
        recordOpsCommand("get");
        const existing = parseRecord(await redis.get<string>(key));
        if (!existing) {
          const retryOwned = withClaimToken(record);
          const retry = await redis.set(key, JSON.stringify(retryOwned), {
            nx: true,
            ex: PENDING_EVENT_TTL_SECONDS,
          });
          return retry
            ? { status: "claimed", claimToken: retryOwned.claimToken! }
            : { status: "duplicate" };
        }
        if (existing.state === "processed") return { status: "duplicate" };
        if (existing.state === "pending" && pendingIsStale(existing)) {
          recordOpsCommand("eval");
          const swapped = await redis.eval(
            STALE_CLAIM_CAS_SCRIPT,
            [key],
            [
              existing.claimToken ?? "",
              existing.receivedAt ?? "",
              payload,
              String(PENDING_EVENT_TTL_SECONDS),
            ],
          );
          return Number(swapped) === 1
            ? { status: "claimed", claimToken: owned.claimToken! }
            : { status: "duplicate" };
        }
        return { status: "duplicate" };
      } catch {
        return { status: "unavailable" };
      }
    },
    async markProcessed(eventId, claimToken) {
      try {
        recordOpsCommand("eval");
        const key = `${EVENT_PREFIX}${eventId}`;
        const swapped = await redis.eval(
          MARK_PROCESSED_CAS_SCRIPT,
          [key],
          [claimToken, String(PROCESSED_EVENT_TTL_SECONDS)],
        );
        return Number(swapped) === 1;
      } catch {
        return false;
      }
    },
    async releaseEvent(eventId, claimToken) {
      try {
        recordOpsCommand("eval");
        const key = `${EVENT_PREFIX}${eventId}`;
        const swapped = await redis.eval(
          RELEASE_EVENT_CAS_SCRIPT,
          [key],
          [claimToken],
        );
        return Number(swapped) === 1;
      } catch {
        return false;
      }
    },
    async getEvent(eventId) {
      recordOpsCommand("get");
      return parseRecord(await redis.get<string>(`${EVENT_PREFIX}${eventId}`));
    },
    async getEventTtlSeconds(eventId) {
      // Upstash REST TTL is not on BillingRedisLike. Callers that need a live
      // TTL use the memory store or a real Redis client in tests.
      void eventId;
      return null;
    },
  };
}

export function getBillingDedupeStore(
  env: NodeJS.ProcessEnv = process.env,
): BillingDedupeStore | null {
  const g = globalThis as BillingGlobals;
  if (g.__naplesBillingDedupe) return g.__naplesBillingDedupe;
  if (!upstashConfigured(env)) return null;
  return createUpstashBillingDedupeStore(env);
}

export function setBillingDedupeStoreForTests(store: BillingDedupeStore | null): void {
  const g = globalThis as BillingGlobals;
  // Always drop leftover claims. Passing a new store used to leave the global
  // map intact, so later runs skipped already-processed reconcile event ids.
  clearMemoryBillingState();
  if (!store) {
    delete g.__naplesBillingDedupe;
    return;
  }
  g.__naplesBillingDedupe = store;
}

export function billingStorageConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(getBillingDedupeStore(env));
}

export function billingEventKey(eventId: string): string {
  return `${EVENT_PREFIX}${eventId}`;
}
