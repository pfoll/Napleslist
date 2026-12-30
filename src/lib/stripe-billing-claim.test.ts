import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import * as fc from "fast-check";
import {
  PENDING_EVENT_TTL_SECONDS,
  STALE_CLAIM_CAS_SCRIPT,
  createUpstashBillingDedupeStore,
  type BillingEventRecord,
  type BillingRedisLike,
} from "@/lib/stripe-billing-store";

const EVENT_PREFIX = "ops:v1:billing:event:";

afterEach(() => {
  // no shared globals required for the injected redis mock
});

type YieldGate = {
  waiters: Array<() => void>;
  wait(): Promise<void>;
  releaseAll(): void;
};

function createYieldGate(): YieldGate {
  const waiters: Array<() => void> = [];
  return {
    waiters,
    wait() {
      return new Promise((resolve) => {
        waiters.push(resolve);
      });
    },
    releaseAll() {
      while (waiters.length) waiters.shift()?.();
    },
  };
}

/** In-memory Redis stand-in that can pause after GET so reclaim races are deterministic. */
function createRaceRedis(options?: {
  pauseAfterGet?: YieldGate;
}): BillingRedisLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    async set(key, value, opts) {
      if (opts?.nx && store.has(key)) return null;
      store.set(key, value);
      return "OK";
    },
    async get<T = unknown>(key: string) {
      const value = store.get(key) ?? null;
      if (options?.pauseAfterGet) await options.pauseAfterGet.wait();
      return value as T | null;
    },
    async del(key) {
      return store.delete(key) ? 1 : 0;
    },
    async eval(_script, keys, args) {
      const key = keys[0]!;
      const raw = store.get(key);
      if (!raw) return 0;
      let decoded: BillingEventRecord;
      try {
        decoded = JSON.parse(raw) as BillingEventRecord;
      } catch {
        return 0;
      }
      if (decoded.state !== "pending") return 0;
      const token = decoded.claimToken ?? "";
      const received = decoded.receivedAt ?? "";
      if (token !== args[0] || received !== args[1]) return 0;
      store.set(key, args[2]!);
      return 1;
    },
  };
}

/** Pre-fix reclaim: unconditional SET after observing a stale pending claim. */
async function unconditionalStaleReclaim(
  redis: BillingRedisLike,
  eventId: string,
  record: BillingEventRecord,
): Promise<"claimed" | "duplicate"> {
  const key = `${EVENT_PREFIX}${eventId}`;
  const ok = await redis.set(key, JSON.stringify(record), {
    nx: true,
    ex: PENDING_EVENT_TTL_SECONDS,
  });
  if (ok) return "claimed";
  const raw = await redis.get<string>(key);
  if (!raw) {
    const retry = await redis.set(key, JSON.stringify(record), {
      nx: true,
      ex: PENDING_EVENT_TTL_SECONDS,
    });
    return retry ? "claimed" : "duplicate";
  }
  const existing = JSON.parse(String(raw)) as BillingEventRecord;
  if (existing.state === "processed") return "duplicate";
  const received = Date.parse(existing.receivedAt);
  const stale =
    existing.state === "pending" &&
    (!Number.isFinite(received) ||
      Date.now() - received >= PENDING_EVENT_TTL_SECONDS * 1000);
  if (stale) {
    await redis.set(key, JSON.stringify(record), { ex: PENDING_EVENT_TTL_SECONDS });
    return "claimed";
  }
  return "duplicate";
}

function stalePending(eventId: string): BillingEventRecord {
  return {
    id: eventId,
    type: "refund.created",
    created: 1,
    livemode: false,
    state: "pending",
    receivedAt: new Date(Date.now() - (PENDING_EVENT_TTL_SECONDS + 30) * 1000).toISOString(),
    claimToken: "stale-owner",
  };
}

function freshClaim(eventId: string, token: string): BillingEventRecord {
  return {
    id: eventId,
    type: "refund.created",
    created: 1,
    livemode: false,
    state: "pending",
    receivedAt: new Date().toISOString(),
    claimToken: token,
  };
}

describe("billing stale-claim reclaim", () => {
  it("exports a compare-and-set script for stale reclaim", () => {
    assert.match(STALE_CLAIM_CAS_SCRIPT, /claimToken/);
    assert.match(STALE_CLAIM_CAS_SCRIPT, /receivedAt/);
  });

  it("shows the pre-fix race: two reclaimers both win an unconditional SET", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2, max: 4 }), async (workers) => {
        const gate = createYieldGate();
        const redis = createRaceRedis({ pauseAfterGet: gate });
        const eventId = "evt_race_old";
        redis.store.set(
          `${EVENT_PREFIX}${eventId}`,
          JSON.stringify(stalePending(eventId)),
        );

        const pending = Array.from({ length: workers }, (_, i) =>
          unconditionalStaleReclaim(redis, eventId, freshClaim(eventId, `old-${i}`)),
        );
        // Let every worker finish GET while the stale claim is still present.
        while (gate.waiters.length < workers) {
          await Promise.resolve();
        }
        gate.releaseAll();
        const results = await Promise.all(pending);
        const claimed = results.filter((row) => row === "claimed").length;
        assert.equal(claimed, workers);
      }),
      { numRuns: 12 },
    );
  });

  it("conditional reclaim lets only one concurrent reclaimer win", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2, max: 4 }), async (workers) => {
        const gate = createYieldGate();
        const redis = createRaceRedis({ pauseAfterGet: gate });
        const store = createUpstashBillingDedupeStore(process.env, redis);
        const eventId = "evt_race_cas";
        redis.store.set(
          `${EVENT_PREFIX}${eventId}`,
          JSON.stringify(stalePending(eventId)),
        );

        const pending = Array.from({ length: workers }, (_, i) =>
          store.claimEvent(eventId, freshClaim(eventId, `cas-${i}`)),
        );
        while (gate.waiters.length < workers) {
          await Promise.resolve();
        }
        gate.releaseAll();
        const results = await Promise.all(pending);
        const claimed = results.filter((row) => row === "claimed").length;
        const duplicates = results.filter((row) => row === "duplicate").length;
        assert.equal(claimed, 1);
        assert.equal(duplicates, workers - 1);

        const winner = JSON.parse(
          redis.store.get(`${EVENT_PREFIX}${eventId}`)!,
        ) as BillingEventRecord;
        assert.equal(winner.state, "pending");
        assert.ok(winner.claimToken);
      }),
      { numRuns: 16 },
    );
  });

  it("still reclaims a stale claim when only one caller is present", async () => {
    const redis = createRaceRedis();
    const store = createUpstashBillingDedupeStore(process.env, redis);
    const eventId = "evt_stale_single";
    redis.store.set(
      `${EVENT_PREFIX}${eventId}`,
      JSON.stringify(stalePending(eventId)),
    );
    const result = await store.claimEvent(eventId, freshClaim(eventId, "solo"));
    assert.equal(result, "claimed");
  });
});
