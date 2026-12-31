import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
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

type RespValue = string | number | null;

/** Minimal RESP client. Talks Redis over TCP; does not shell out to redis-cli. */
class RedisTcpClient {
  private socket: net.Socket;
  private buffer = Buffer.alloc(0);
  private pending: Array<{
    resolve: (value: RespValue) => void;
    reject: (error: Error) => void;
  }> = [];

  private constructor(socket: net.Socket) {
    this.socket = socket;
    socket.on("data", (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.drain();
    });
    socket.on("error", (error) => {
      const pending = this.pending.splice(0);
      for (const waiter of pending) waiter.reject(error);
    });
  }

  static connect(host: string, port: number, timeoutMs = 1500): Promise<RedisTcpClient> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host, port });
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error(`Redis TCP connect timed out for ${host}:${port}`));
      }, timeoutMs);
      socket.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      socket.once("connect", () => {
        clearTimeout(timer);
        resolve(new RedisTcpClient(socket));
      });
    });
  }

  command(...args: string[]): Promise<RespValue> {
    const parts = [`*${args.length}\r\n`];
    for (const arg of args) {
      const bytes = Buffer.byteLength(arg);
      parts.push(`$${bytes}\r\n${arg}\r\n`);
    }
    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });
      this.socket.write(parts.join(""));
    });
  }

  async close(): Promise<void> {
    this.socket.end();
  }

  private drain(): void {
    while (this.pending.length > 0) {
      const parsed = parseResp(this.buffer);
      if (!parsed) return;
      this.buffer = this.buffer.subarray(parsed.offset);
      const waiter = this.pending.shift()!;
      if (parsed.error) waiter.reject(new Error(parsed.error));
      else waiter.resolve(parsed.value);
    }
  }
}

function parseResp(
  buffer: Buffer,
): { value: RespValue; offset: number; error?: string } | null {
  if (buffer.length === 0) return null;
  const type = String.fromCharCode(buffer[0]!);
  const lineEnd = buffer.indexOf("\r\n");
  if (lineEnd < 0) return null;
  const line = buffer.subarray(1, lineEnd).toString("utf8");
  if (type === "+") return { value: line, offset: lineEnd + 2 };
  if (type === "-") return { value: null, offset: lineEnd + 2, error: line };
  if (type === ":") return { value: Number(line), offset: lineEnd + 2 };
  if (type === "$") {
    const len = Number(line);
    if (len < 0) return { value: null, offset: lineEnd + 2 };
    const start = lineEnd + 2;
    const end = start + len;
    if (buffer.length < end + 2) return null;
    return { value: buffer.subarray(start, end).toString("utf8"), offset: end + 2 };
  }
  throw new Error(`Unsupported RESP type ${type}`);
}

function redisEndpointFromEnv(): { host: string; port: number } | null {
  const raw = process.env.BILLING_LUA_REDIS_URL?.trim();
  if (!raw) return null;
  const url = new URL(raw);
  return { host: url.hostname || "127.0.0.1", port: Number(url.port || 6379) };
}

describe("billing Lua scripts against local redis-server", () => {
  let redisProc: ChildProcess | null = null;
  let client: RedisTcpClient | null = null;
  const ciExpectsRedis = Boolean(process.env.BILLING_LUA_REDIS_URL?.trim());

  async function ping(target: RedisTcpClient): Promise<boolean> {
    try {
      const reply = await target.command("PING");
      return reply === "PONG";
    } catch {
      return false;
    }
  }

  async function connectRequired(): Promise<RedisTcpClient> {
    const endpoint = redisEndpointFromEnv();
    if (!endpoint) {
      throw new Error("BILLING_LUA_REDIS_URL is set but could not be parsed");
    }
    const connected = await RedisTcpClient.connect(endpoint.host, endpoint.port);
    if (!(await ping(connected))) {
      await connected.close();
      throw new Error(
        `BILLING_LUA_REDIS_URL is set but Redis at ${endpoint.host}:${endpoint.port} did not answer PING`,
      );
    }
    return connected;
  }

  async function connectOptionalLocal(): Promise<RedisTcpClient | null> {
    try {
      const existing = await RedisTcpClient.connect("127.0.0.1", 6379, 400);
      if (await ping(existing)) return existing;
      await existing.close();
    } catch {
      // No listener on the default port.
    }

    const port = 6400 + Math.floor(Math.random() * 200);
    redisProc = spawn(
      "redis-server",
      [
        "--port",
        String(port),
        "--save",
        "",
        "--appendonly",
        "no",
        "--dir",
        "/tmp",
        "--dbfilename",
        `naples-billing-${port}.rdb`,
      ],
      { stdio: "ignore" },
    );
    redisProc.on("error", () => {
      redisProc = null;
    });
    for (let i = 0; i < 40; i += 1) {
      try {
        const candidate = await RedisTcpClient.connect("127.0.0.1", port, 200);
        if (await ping(candidate)) return candidate;
        await candidate.close();
      } catch {
        // redis-server may still be starting, or may be absent.
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (redisProc) {
      redisProc.kill("SIGTERM");
      redisProc = null;
    }
    return null;
  }

  after(async () => {
    if (client) {
      if (redisProc) {
        try {
          await client.command("SHUTDOWN", "NOSAVE");
        } catch {
          // Server may already be gone.
        }
      }
      await client.close();
      client = null;
    }
    if (redisProc) {
      redisProc.kill("SIGTERM");
      redisProc = null;
    }
  });

  it("loads real Lua script text and CAS-protects mark/release on redis-server", async (t) => {
    if (ciExpectsRedis) {
      client = await connectRequired();
    } else {
      client = await connectOptionalLocal();
      if (!client) {
        t.skip("local redis-server not available");
        return;
      }
    }

    const redis = client;
    const call = async (...args: string[]): Promise<string> => {
      const value = await redis.command(...args);
      return value == null ? "" : String(value);
    };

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
    await call("SET", key, JSON.stringify(owner));

    // Stale worker mark is a no-op.
    const staleMark = await call(
      "EVAL",
      MARK_PROCESSED_CAS_SCRIPT,
      "1",
      key,
      "stale-token",
      "3600",
    );
    assert.equal(staleMark, "0");
    assert.equal(JSON.parse(await call("GET", key)).claimToken, "lua-owner");
    assert.equal(JSON.parse(await call("GET", key)).state, "pending");

    // Stale worker release is a no-op.
    const staleRelease = await call(
      "EVAL",
      RELEASE_EVENT_CAS_SCRIPT,
      "1",
      key,
      "stale-token",
    );
    assert.equal(staleRelease, "0");
    assert.equal(await call("EXISTS", key), "1");

    // Owner mark succeeds.
    const ownedMark = await call(
      "EVAL",
      MARK_PROCESSED_CAS_SCRIPT,
      "1",
      key,
      "lua-owner",
      "3600",
    );
    assert.equal(ownedMark, "1");
    assert.equal(JSON.parse(await call("GET", key)).state, "processed");

    // Fresh pending for release path.
    const eventId2 = `${eventId}_rel`;
    const key2 = billingEventKey(eventId2);
    await call(
      "SET",
      key2,
      JSON.stringify({ ...owner, id: eventId2, claimToken: "lua-owner-2" }),
    );
    const ownedRelease = await call(
      "EVAL",
      RELEASE_EVENT_CAS_SCRIPT,
      "1",
      key2,
      "lua-owner-2",
    );
    assert.equal(ownedRelease, "1");
    assert.equal(await call("EXISTS", key2), "0");

    // Reclaim CAS script still works against real Redis.
    await call("SET", key2, JSON.stringify(stalePending(eventId2)));
    const reclaim = await call(
      "EVAL",
      STALE_CLAIM_CAS_SCRIPT,
      "1",
      key2,
      "stale-owner",
      JSON.parse(await call("GET", key2)).receivedAt,
      JSON.stringify(freshClaim(eventId2, "reclaimer")),
      String(PENDING_EVENT_TTL_SECONDS),
    );
    assert.equal(reclaim, "1");
    assert.equal(JSON.parse(await call("GET", key2)).claimToken, "reclaimer");
  });
});
