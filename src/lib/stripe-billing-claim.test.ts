import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { after, afterEach, describe, it } from "node:test";
import * as fc from "fast-check";
import {
  MARK_PROCESSED_CAS_SCRIPT,
  PENDING_EVENT_TTL_SECONDS,
  RELEASE_EVENT_CAS_SCRIPT,
  STALE_CLAIM_CAS_SCRIPT,
  billingEventKey,
  createMemoryBillingDedupeStore,
  createUpstashBillingDedupeStore,
  setBillingDedupeStoreForTests,
  type BillingEventRecord,
  type BillingRedisLike,
} from "@/lib/stripe-billing-store";

const EVENT_PREFIX = "ops:v1:billing:event:";

afterEach(() => {
  setBillingDedupeStoreForTests(null);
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
    async eval(script, keys, args) {
      const key = keys[0]!;
      const raw = store.get(key);
      if (!raw) return 0;
      let decoded: BillingEventRecord;
      try {
        decoded = JSON.parse(raw) as BillingEventRecord;
      } catch {
        return 0;
      }
      if (script.includes("cjson.encode") && script.includes("processed")) {
        // MARK_PROCESSED_CAS_SCRIPT
        if (decoded.state !== "pending") return 0;
        if ((decoded.claimToken ?? "") !== args[0]) return 0;
        store.set(
          key,
          JSON.stringify({ ...decoded, state: "processed" }),
        );
        return 1;
      }
      if (script.includes("DEL") && script.includes("claimToken")) {
        // RELEASE_EVENT_CAS_SCRIPT
        if (decoded.state !== "pending") return 0;
        if ((decoded.claimToken ?? "") !== args[0]) return 0;
        store.delete(key);
        return 1;
      }
      // STALE_CLAIM_CAS_SCRIPT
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
  it("exports compare-and-set scripts for reclaim, mark, and release", () => {
    assert.match(STALE_CLAIM_CAS_SCRIPT, /claimToken/);
    assert.match(STALE_CLAIM_CAS_SCRIPT, /receivedAt/);
    assert.match(MARK_PROCESSED_CAS_SCRIPT, /claimToken/);
    assert.match(MARK_PROCESSED_CAS_SCRIPT, /processed/);
    assert.match(RELEASE_EVENT_CAS_SCRIPT, /claimToken/);
    assert.match(RELEASE_EVENT_CAS_SCRIPT, /DEL/);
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
        const claimed = results.filter((row) => row.status === "claimed").length;
        const duplicates = results.filter((row) => row.status === "duplicate").length;
        assert.equal(claimed, 1);
        assert.equal(duplicates, workers - 1);

        const winner = JSON.parse(
          redis.store.get(`${EVENT_PREFIX}${eventId}`)!,
        ) as BillingEventRecord;
        assert.equal(winner.state, "pending");
        assert.ok(winner.claimToken);
        const claimedRow = results.find((row) => row.status === "claimed");
        assert.ok(claimedRow && claimedRow.status === "claimed");
        assert.equal(claimedRow.claimToken, winner.claimToken);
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
    assert.equal(result.status, "claimed");
    if (result.status === "claimed") assert.equal(result.claimToken, "solo");
  });

  it("claimEvent returns the token it wrote", async () => {
    const store = createMemoryBillingDedupeStore();
    const result = await store.claimEvent(
      "evt_token_return",
      freshClaim("evt_token_return", "owner-a"),
    );
    assert.equal(result.status, "claimed");
    if (result.status !== "claimed") return;
    assert.equal(result.claimToken, "owner-a");
    const stored = await store.getEvent("evt_token_return");
    assert.equal(stored?.claimToken, "owner-a");
  });
});

describe("billing claim ownership after stall", () => {
  it("property: stale worker markProcessed/releaseEvent are no-ops after reclaim", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("markProcessed", "releaseEvent") as fc.Arbitrary<
          "markProcessed" | "releaseEvent"
        >,
        fc.integer({ min: 1, max: 3 }),
        async (staleOp, extraReclaims) => {
          setBillingDedupeStoreForTests(null);
          const store = createMemoryBillingDedupeStore();
          const eventId = "evt_ownership_prop";
          // First worker claims with an already-stale receivedAt so a later
          // reclaim can take ownership after the 5-minute window.
          const first = await store.claimEvent(eventId, {
            ...freshClaim(eventId, "stale-worker"),
            receivedAt: new Date(
              Date.now() - (PENDING_EVENT_TTL_SECONDS + 5) * 1000,
            ).toISOString(),
          });
          assert.equal(first.status, "claimed");
          if (first.status !== "claimed") return;

          let ownerToken = "";
          for (let i = 0; i < extraReclaims; i += 1) {
            const next = await store.claimEvent(
              eventId,
              {
                ...freshClaim(eventId, `new-owner-${i}`),
                // Intermediate owners also appear stale so the next reclaim wins.
                receivedAt:
                  i === extraReclaims - 1
                    ? new Date().toISOString()
                    : new Date(
                        Date.now() - (PENDING_EVENT_TTL_SECONDS + 5) * 1000,
                      ).toISOString(),
              },
            );
            assert.equal(next.status, "claimed");
            if (next.status === "claimed") ownerToken = next.claimToken;
          }
          assert.ok(ownerToken);

          if (staleOp === "markProcessed") {
            const ok = await store.markProcessed(eventId, first.claimToken);
            assert.equal(ok, false);
            const current = await store.getEvent(eventId);
            assert.equal(current?.state, "pending");
            assert.equal(current?.claimToken, ownerToken);
          } else {
            const ok = await store.releaseEvent(eventId, first.claimToken);
            assert.equal(ok, false);
            const current = await store.getEvent(eventId);
            assert.ok(current);
            assert.equal(current.claimToken, ownerToken);
          }

          // Current owner can still finish.
          const finish = await store.markProcessed(eventId, ownerToken);
          assert.equal(finish, true);
          assert.equal((await store.getEvent(eventId))?.state, "processed");
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe("billing Lua scripts against local redis-server", () => {
  let redisProc: ChildProcess | null = null;
  let redisPort: number | null = null;
  let redisAvailable = false;

  function redisCli(...args: string[]): string {
    const result = spawnSync(
      "redis-cli",
      ["-p", String(redisPort), "--raw", ...args],
      { encoding: "utf8" },
    );
    if (result.status !== 0) {
      throw new Error(
        `redis-cli failed: ${result.stderr || result.stdout || result.status}`,
      );
    }
    return (result.stdout || "").replace(/\n$/, "");
  }

  function tryStartRedis(): boolean {
    const whichServer = spawnSync("which", ["redis-server"], { encoding: "utf8" });
    const whichCli = spawnSync("which", ["redis-cli"], { encoding: "utf8" });
    if (whichServer.status !== 0 || whichCli.status !== 0) return false;

    const envUrl = process.env.BILLING_LUA_REDIS_URL?.trim();
    if (envUrl) {
      try {
        const u = new URL(envUrl);
        redisPort = Number(u.port || 6379);
      } catch {
        redisPort = 6379;
      }
      const ping = spawnSync(
        "redis-cli",
        ["-p", String(redisPort), "PING"],
        { encoding: "utf8" },
      );
      if (ping.status === 0 && ping.stdout.includes("PONG")) {
        redisAvailable = true;
        return true;
      }
    }

    // Prefer CI service on 6379 when already up.
    const existing = spawnSync("redis-cli", ["-p", "6379", "PING"], {
      encoding: "utf8",
    });
    if (existing.status === 0 && existing.stdout.includes("PONG")) {
      redisPort = 6379;
      redisAvailable = true;
      return true;
    }

    redisPort = 6400 + Math.floor(Math.random() * 200);
    redisProc = spawn(
      "redis-server",
      [
        "--port",
        String(redisPort),
        "--save",
        "",
        "--appendonly",
        "no",
        "--dir",
        "/tmp",
        "--dbfilename",
        `naples-billing-${redisPort}.rdb`,
      ],
      { stdio: "ignore" },
    );
    for (let i = 0; i < 40; i += 1) {
      const ping = spawnSync(
        "redis-cli",
        ["-p", String(redisPort), "PING"],
        { encoding: "utf8" },
      );
      if (ping.status === 0 && ping.stdout.includes("PONG")) {
        redisAvailable = true;
        return true;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
    return false;
  }

  const started = tryStartRedis();

  after(() => {
    if (redisProc && redisPort) {
      spawnSync("redis-cli", ["-p", String(redisPort), "SHUTDOWN", "NOSAVE"]);
      redisProc.kill("SIGTERM");
      redisProc = null;
    }
  });

  it("loads real Lua script text and CAS-protects mark/release on redis-server", async (t) => {
    if (!started || !redisAvailable || redisPort == null) {
      t.skip("redis-server/redis-cli not available");
      return;
    }

    const eventId = `evt_lua_${Date.now()}`;
    const key = billingEventKey(eventId);
    const owner = {
      id: eventId,
      type: "refund.created",
      created: 1,
      livemode: false,
      state: "pending",
      receivedAt: new Date().toISOString(),
      claimToken: "lua-owner",
    };
    redisCli("SET", key, JSON.stringify(owner));

    // Stale worker mark is a no-op.
    const staleMark = redisCli(
      "EVAL",
      MARK_PROCESSED_CAS_SCRIPT,
      "1",
      key,
      "stale-token",
      "3600",
    );
    assert.equal(staleMark, "0");
    assert.equal(JSON.parse(redisCli("GET", key)).claimToken, "lua-owner");
    assert.equal(JSON.parse(redisCli("GET", key)).state, "pending");

    // Stale worker release is a no-op.
    const staleRelease = redisCli(
      "EVAL",
      RELEASE_EVENT_CAS_SCRIPT,
      "1",
      key,
      "stale-token",
    );
    assert.equal(staleRelease, "0");
    assert.equal(redisCli("EXISTS", key), "1");

    // Owner mark succeeds.
    const ownedMark = redisCli(
      "EVAL",
      MARK_PROCESSED_CAS_SCRIPT,
      "1",
      key,
      "lua-owner",
      "3600",
    );
    assert.equal(ownedMark, "1");
    assert.equal(JSON.parse(redisCli("GET", key)).state, "processed");

    // Fresh pending for release path.
    const eventId2 = `${eventId}_rel`;
    const key2 = billingEventKey(eventId2);
    redisCli(
      "SET",
      key2,
      JSON.stringify({ ...owner, id: eventId2, claimToken: "lua-owner-2" }),
    );
    const ownedRelease = redisCli(
      "EVAL",
      RELEASE_EVENT_CAS_SCRIPT,
      "1",
      key2,
      "lua-owner-2",
    );
    assert.equal(ownedRelease, "1");
    assert.equal(redisCli("EXISTS", key2), "0");

    // Reclaim CAS script still works against real Redis.
    redisCli("SET", key2, JSON.stringify(stalePending(eventId2)));
    const reclaim = redisCli(
      "EVAL",
      STALE_CLAIM_CAS_SCRIPT,
      "1",
      key2,
      "stale-owner",
      JSON.parse(redisCli("GET", key2)).receivedAt,
      JSON.stringify(freshClaim(eventId2, "reclaimer")),
      String(PENDING_EVENT_TTL_SECONDS),
    );
    assert.equal(reclaim, "1");
    assert.equal(JSON.parse(redisCli("GET", key2)).claimToken, "reclaimer");
  });
});
