import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";

const EVENT_TTL_SECONDS = 40 * 24 * 60 * 60; // ≥ 35 days
const EVENT_PREFIX = "ops:v1:billing:event:";

export type BillingEventRecord = {
  id: string;
  type: string;
  created: number | null;
  livemode: boolean | null;
  state: "pending" | "processed";
  receivedAt: string;
};

export type BillingDedupeStore = {
  /** SETNX-style claim. Returns true if this caller owns the event. */
  claimEvent(eventId: string, record: BillingEventRecord): Promise<"claimed" | "duplicate" | "unavailable">;
  markProcessed(eventId: string): Promise<void>;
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

export function createMemoryBillingDedupeStore(): BillingDedupeStore {
  return {
    async claimEvent(eventId, record) {
      const map = memoryMap();
      if (map.has(eventId)) return "duplicate";
      map.set(eventId, record);
      return "claimed";
    },
    async markProcessed(eventId) {
      const map = memoryMap();
      const existing = map.get(eventId);
      if (existing) map.set(eventId, { ...existing, state: "processed" });
    },
    async getEvent(eventId) {
      return memoryMap().get(eventId) ?? null;
    },
  };
}

function upstashConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
}

export function createUpstashBillingDedupeStore(
  env: NodeJS.ProcessEnv = process.env,
): BillingDedupeStore {
  const redis = new Redis({
    url: env.KV_REST_API_URL!.trim(),
    token: env.KV_REST_API_TOKEN!.trim(),
  });

  return {
    async claimEvent(eventId, record) {
      try {
        recordOpsCommand("setnx");
        const key = `${EVENT_PREFIX}${eventId}`;
        const ok = await redis.set(key, JSON.stringify(record), {
          nx: true,
          ex: EVENT_TTL_SECONDS,
        });
        return ok ? "claimed" : "duplicate";
      } catch {
        return "unavailable";
      }
    },
    async markProcessed(eventId) {
      recordOpsCommand("get");
      const key = `${EVENT_PREFIX}${eventId}`;
      const raw = await redis.get<string>(key);
      if (!raw) return;
      const parsed =
        typeof raw === "string" ? (JSON.parse(raw) as BillingEventRecord) : (raw as BillingEventRecord);
      recordOpsCommand("set");
      await redis.set(
        key,
        JSON.stringify({ ...parsed, state: "processed" }),
        { ex: EVENT_TTL_SECONDS },
      );
    },
    async getEvent(eventId) {
      recordOpsCommand("get");
      const raw = await redis.get<string>(`${EVENT_PREFIX}${eventId}`);
      if (!raw) return null;
      return typeof raw === "string"
        ? (JSON.parse(raw) as BillingEventRecord)
        : (raw as BillingEventRecord);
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
  if (!store) {
    delete g.__naplesBillingDedupe;
    memoryMap().clear();
    return;
  }
  g.__naplesBillingDedupe = store;
}

export function billingStorageConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(getBillingDedupeStore(env));
}
