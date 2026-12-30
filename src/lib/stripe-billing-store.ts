import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";

const EVENT_TTL_SECONDS = 40 * 24 * 60 * 60; // ≥ 35 days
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
  /** Opaque owner token used for compare-and-set stale reclaim. */
  claimToken?: string;
};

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

export type BillingDedupeStore = {
  /** SETNX-style claim. Returns true if this caller owns the event. */
  claimEvent(eventId: string, record: BillingEventRecord): Promise<"claimed" | "duplicate" | "unavailable">;
  markProcessed(eventId: string): Promise<void>;
  /** Drop a pending claim after processing fails so Stripe can retry. */
  releaseEvent(eventId: string): Promise<void>;
  getEvent(eventId: string): Promise<BillingEventRecord | null>;
};

type BillingGlobals = typeof globalThis & {
  __naplesBillingDedupe?: BillingDedupeStore;
  __naplesBillingMemory?: Map<string, BillingEventRecord>;
};

function memoryMap(): Map<string, BillingEventRecord> {
  const g = globalThis as BillingGlobals;
  if (!g.__naplesBillingMemory) g.__naplesBillingMemory = new Map();
  return g.__naplesBillingMemory;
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
  memoryMap().clear();
  return {
    async claimEvent(eventId, record) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (existing?.state === "processed") return "duplicate";
      if (existing?.state === "pending" && !pendingIsStale(existing)) return "duplicate";
      if (existing?.state === "pending" && pendingIsStale(existing)) {
        const observedToken = existing.claimToken ?? "";
        const observedReceived = existing.receivedAt ?? "";
        const current = map.get(eventId);
        if (
          !current ||
          current.state !== "pending" ||
          (current.claimToken ?? "") !== observedToken ||
          (current.receivedAt ?? "") !== observedReceived
        ) {
          return "duplicate";
        }
      }
      map.set(eventId, withClaimToken(record));
      return "claimed";
    },
    async markProcessed(eventId) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (existing) map.set(eventId, { ...existing, state: "processed" });
    },
    async releaseEvent(eventId) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (existing?.state === "pending") map.delete(eventId);
    },
    async getEvent(eventId) {
      return memoryMap().get(eventId) ?? null;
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
        if (ok) return "claimed";
        recordOpsCommand("get");
        const existing = parseRecord(await redis.get<string>(key));
        if (!existing) {
          const retryOwned = withClaimToken(record);
          const retry = await redis.set(key, JSON.stringify(retryOwned), {
            nx: true,
            ex: PENDING_EVENT_TTL_SECONDS,
          });
          return retry ? "claimed" : "duplicate";
        }
        if (existing.state === "processed") return "duplicate";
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
          return Number(swapped) === 1 ? "claimed" : "duplicate";
        }
        return "duplicate";
      } catch {
        return "unavailable";
      }
    },
    async markProcessed(eventId) {
      recordOpsCommand("get");
      const key = `${EVENT_PREFIX}${eventId}`;
      const parsed = parseRecord(await redis.get<string>(key));
      if (!parsed) return;
      recordOpsCommand("set");
      await redis.set(
        key,
        JSON.stringify({ ...parsed, state: "processed" }),
        { ex: EVENT_TTL_SECONDS },
      );
    },
    async releaseEvent(eventId) {
      recordOpsCommand("get");
      const key = `${EVENT_PREFIX}${eventId}`;
      const parsed = parseRecord(await redis.get<string>(key));
      if (parsed?.state !== "pending") return;
      recordOpsCommand("del");
      await redis.del(key);
    },
    async getEvent(eventId) {
      recordOpsCommand("get");
      return parseRecord(await redis.get<string>(`${EVENT_PREFIX}${eventId}`));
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
  memoryMap().clear();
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
