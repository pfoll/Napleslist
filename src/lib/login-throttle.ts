import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";

export const ADMIN_LOGIN_LIMIT = 10;
export const ADMIN_LOGIN_WINDOW_SECONDS = 15 * 60;

type MemoryEntry = { count: number; resetAt: number };

type ThrottleGlobals = typeof globalThis & {
  __naplesAdminLoginThrottle?: Map<string, MemoryEntry>;
};

function memoryMap(): Map<string, MemoryEntry> {
  const g = globalThis as ThrottleGlobals;
  if (!g.__naplesAdminLoginThrottle) {
    g.__naplesAdminLoginThrottle = new Map();
  }
  return g.__naplesAdminLoginThrottle;
}

export function resetAdminLoginThrottleForTests(): void {
  memoryMap().clear();
}

export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

function redisConfigured(): boolean {
  return Boolean(
    process.env.KV_REST_API_URL?.trim() && process.env.KV_REST_API_TOKEN?.trim(),
  );
}

function throttleKey(ip: string): string {
  return `ops:v1:admin-login:${ip}`;
}

function consumeMemory(ip: string, now = Date.now()): number {
  const map = memoryMap();
  const existing = map.get(ip);
  if (!existing || existing.resetAt <= now) {
    map.set(ip, {
      count: 1,
      resetAt: now + ADMIN_LOGIN_WINDOW_SECONDS * 1000,
    });
    return 1;
  }
  existing.count += 1;
  map.set(ip, existing);
  return existing.count;
}

async function consumeUpstash(ip: string): Promise<number> {
  const redis = new Redis({
    url: process.env.KV_REST_API_URL!.trim(),
    token: process.env.KV_REST_API_TOKEN!.trim(),
  });
  const key = throttleKey(ip);
  recordOpsCommand("incr");
  const count = await redis.incr(key);
  if (count === 1) {
    recordOpsCommand("expire");
    await redis.expire(key, ADMIN_LOGIN_WINDOW_SECONDS);
  }
  return count;
}

/**
 * Count every unlock attempt (failed and successful) per IP.
 * Uses Upstash when KV_REST_API_URL + TOKEN are set, except in tests
 * where an in-memory Map is used.
 */
export async function consumeAdminLoginAttempt(
  request: Request,
): Promise<{ limited: boolean; count: number; ip: string }> {
  const ip = clientIpFromRequest(request);
  let count: number;
  const useMemory =
    process.env.NODE_ENV === "test" || !redisConfigured();
  if (useMemory) {
    count = consumeMemory(ip);
  } else {
    try {
      count = await consumeUpstash(ip);
    } catch {
      count = consumeMemory(ip);
    }
  }
  return { limited: count > ADMIN_LOGIN_LIMIT, count, ip };
}
