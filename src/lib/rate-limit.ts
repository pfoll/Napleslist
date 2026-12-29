import { Redis } from "@upstash/redis";
import { OPS_REDIS_PREFIX } from "@/lib/ops-keys";
import { recordOpsCommand } from "@/lib/ops-usage";

export const PUBLIC_POST_RATE_LIMIT = 20;
export const PUBLIC_POST_RATE_WINDOW_SECONDS = 60 * 60;
/** Profile views fire on every vendor page load, so this bucket is higher. */
export const PUBLIC_EVENT_RATE_LIMIT = 200;

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  windowSeconds: number;
  commands: number;
};

type MemoryBucket = {
  count: number;
  expiresAt: number;
};

type RateLimitGlobals = typeof globalThis & {
  __naplesRateLimitMemory?: Map<string, MemoryBucket>;
  __naplesRateLimitNow?: () => number;
};

const g = globalThis as RateLimitGlobals;

function nowMs(): number {
  return g.__naplesRateLimitNow?.() ?? Date.now();
}

function memoryStore(): Map<string, MemoryBucket> {
  if (!g.__naplesRateLimitMemory) g.__naplesRateLimitMemory = new Map();
  return g.__naplesRateLimitMemory;
}

function redisConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
}

function createRedis(env: NodeJS.ProcessEnv = process.env): Redis {
  return new Redis({
    url: env.KV_REST_API_URL!.trim(),
    token: env.KV_REST_API_TOKEN!.trim(),
  });
}

export function rateLimitRedisKey(bucket: string, id: string, windowStart: number): string {
  const safeBucket = bucket.replace(/[^a-z0-9:_-]/gi, "_");
  const safeId = id.replace(/[^a-z0-9:._-]/gi, "_") || "unknown";
  return `${OPS_REDIS_PREFIX}ratelimit:${safeBucket}:${safeId}:${windowStart}`;
}

export function windowStartFor(now: number, windowSeconds: number): number {
  const windowMs = windowSeconds * 1000;
  return Math.floor(now / windowMs) * (windowMs / 1000);
}

async function incrMemory(key: string, windowSeconds: number): Promise<number> {
  const store = memoryStore();
  const now = nowMs();
  const existing = store.get(key);
  if (!existing || existing.expiresAt <= now) {
    store.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

async function expireMemory(key: string, windowSeconds: number): Promise<void> {
  const existing = memoryStore().get(key);
  if (!existing) return;
  existing.expiresAt = nowMs() + windowSeconds * 1000;
}

async function incrUpstash(key: string): Promise<number> {
  recordOpsCommand("incr");
  const count = await createRedis().incr(key);
  return Number(count) || 0;
}

async function expireUpstash(key: string, windowSeconds: number): Promise<void> {
  recordOpsCommand("expire");
  await createRedis().expire(key, windowSeconds);
}

/**
 * Fixed-window counter: one INCR per request, plus EXPIRE only on the first
 * hit of the window (count === 1). Memory fallback is used when Upstash is
 * unset (tests, preview, local).
 */
export async function consumeFixedWindow(input: {
  bucket: string;
  id: string;
  limit?: number;
  windowSeconds?: number;
}): Promise<RateLimitResult> {
  const limit = input.limit ?? PUBLIC_POST_RATE_LIMIT;
  const windowSeconds = input.windowSeconds ?? PUBLIC_POST_RATE_WINDOW_SECONDS;
  const windowStart = windowStartFor(nowMs(), windowSeconds);
  const key = rateLimitRedisKey(input.bucket, input.id, windowStart);
  const useRedis = redisConfigured();

  let commands = 0;
  let count = 0;
  try {
    if (useRedis) {
      count = await incrUpstash(key);
      commands += 1;
      if (count === 1) {
        await expireUpstash(key, windowSeconds);
        commands += 1;
      }
    } else {
      recordOpsCommand("incr");
      count = await incrMemory(key, windowSeconds);
      commands += 1;
      if (count === 1) {
        recordOpsCommand("expire");
        await expireMemory(key, windowSeconds);
        commands += 1;
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : "rate limit backend failed";
    console.error("[napleslist] Public POST rate limit backend failed", { reason });
    return {
      allowed: true,
      count: 0,
      limit,
      remaining: limit,
      windowSeconds,
      commands,
    };
  }

  const allowed = count <= limit;
  return {
    allowed,
    count,
    limit,
    remaining: Math.max(0, limit - count),
    windowSeconds,
    commands,
  };
}

export function resetRateLimitForTests(): void {
  g.__naplesRateLimitMemory = new Map();
  delete g.__naplesRateLimitNow;
}

export function setRateLimitNowForTests(now: (() => number) | null): void {
  if (now) g.__naplesRateLimitNow = now;
  else delete g.__naplesRateLimitNow;
}

export function peekRateLimitMemoryForTests(): Map<string, MemoryBucket> {
  return memoryStore();
}
