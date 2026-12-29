import { Redis } from "@upstash/redis";
import { usageRedisKeyForEtDate } from "@/lib/ops-keys";
import { addCalendarDays, todayIso } from "@/lib/studio-dates";

const FLUSH_INTERVAL_MS = 5 * 60 * 1000;
const USAGE_TTL_SECONDS = 40 * 24 * 60 * 60;

type UsageGlobals = typeof globalThis & {
  __naplesOpsUsagePending?: number;
  __naplesOpsUsageLastFlushAt?: number;
  __naplesOpsUsageRoute?: string;
};

const g = globalThis as UsageGlobals;

/** Calendar day in America/New_York. Used for daily INCRBY keys and yesterday labels. */
export function etDateString(date = new Date()): string {
  return todayIso(date);
}

export function etYesterdayString(date = new Date()): string {
  return addCalendarDays(etDateString(date), -1);
}

export function usageDayKeys(now = new Date()): { today: string; yesterday: string; todayKey: string; yesterdayKey: string } {
  const today = etDateString(now);
  const yesterday = etYesterdayString(now);
  return {
    today,
    yesterday,
    todayKey: usageRedisKeyForEtDate(today),
    yesterdayKey: usageRedisKeyForEtDate(yesterday),
  };
}

export function setOpsUsageRoute(route: string | null): void {
  if (!route) {
    delete g.__naplesOpsUsageRoute;
    return;
  }
  g.__naplesOpsUsageRoute = route;
}

export function recordOpsCommand(op = "cmd", count = 1): void {
  void op;
  g.__naplesOpsUsagePending = (g.__naplesOpsUsagePending ?? 0) + count;
}

export function peekOpsUsagePending(): number {
  return g.__naplesOpsUsagePending ?? 0;
}

export function resetOpsUsageForTests(): void {
  g.__naplesOpsUsagePending = 0;
  g.__naplesOpsUsageLastFlushAt = 0;
  delete g.__naplesOpsUsageRoute;
}

export function emitOpsUsageLogLine(extra?: Record<string, unknown>): void {
  const cmds = peekOpsUsagePending();
  if (cmds <= 0) return;
  const payload = {
    cmds,
    route: g.__naplesOpsUsageRoute ?? "unknown",
    ...extra,
  };
  console.info(`[ops-usage] ${JSON.stringify(payload)}`);
}

function upstashClient(): Redis | null {
  const url = process.env.KV_REST_API_URL?.trim();
  const token = process.env.KV_REST_API_TOKEN?.trim();
  if (!url || !token) return null;
  return new Redis({ url, token });
}

/**
 * Flush pending command counts to Redis at most once every 5 minutes,
 * piggybacked on a request that already used storage.
 */
export async function maybeFlushOpsUsage(options?: {
  force?: boolean;
  now?: number;
}): Promise<{ flushed: number; key: string | null }> {
  const pending = peekOpsUsagePending();
  if (pending <= 0) return { flushed: 0, key: null };

  emitOpsUsageLogLine();

  const now = options?.now ?? Date.now();
  const last = g.__naplesOpsUsageLastFlushAt ?? 0;
  if (!options?.force && now - last < FLUSH_INTERVAL_MS) {
    return { flushed: 0, key: null };
  }

  const redis = upstashClient();
  if (!redis) return { flushed: 0, key: null };

  const key = usageRedisKeyForEtDate(etDateString(new Date(now)));
  // One INCRBY (+ optional EXPIRE). Count the INCRBY itself toward usage next window.
  await redis.incrby(key, pending);
  await redis.expire(key, USAGE_TTL_SECONDS);
  g.__naplesOpsUsagePending = 0;
  g.__naplesOpsUsageLastFlushAt = now;
  // The flush commands themselves are not double-counted into pending; they are
  // part of the piggyback request's logged cmds above.
  return { flushed: pending, key };
}

export type OpsUsageTotals = {
  today: number;
  yesterday: number;
  monthToDate: number;
  todayKey: string;
  yesterdayKey: string;
};

export async function readOpsUsageTotals(
  now = new Date(),
): Promise<OpsUsageTotals | null> {
  const redis = upstashClient();
  if (!redis) return null;

  const { today, todayKey, yesterdayKey } = usageDayKeys(now);

  // Month-to-date: sum days 1..today in America/New_York calendar month.
  const [y, m] = today.split("-").map(Number);
  const dayNum = Number(today.slice(8, 10));
  const monthKeys: string[] = [];
  for (let d = 1; d <= dayNum; d += 1) {
    const dd = String(d).padStart(2, "0");
    monthKeys.push(usageRedisKeyForEtDate(`${y}-${String(m).padStart(2, "0")}-${dd}`));
  }

  recordOpsCommand("mget", 1);
  const values = await redis.mget<(string | number | null)[]>(
    todayKey,
    yesterdayKey,
    ...monthKeys,
  );
  const asNumber = (value: unknown) => {
    const n = typeof value === "number" ? value : Number(value ?? 0);
    return Number.isFinite(n) ? n : 0;
  };
  const todayCount = asNumber(values?.[0]);
  const yesterdayCount = asNumber(values?.[1]);
  const monthValues = (values ?? []).slice(2);
  const monthToDate = monthValues.reduce<number>(
    (sum, value) => sum + asNumber(value),
    0,
  );

  return {
    today: todayCount,
    yesterday: yesterdayCount,
    monthToDate,
    todayKey,
    yesterdayKey,
  };
}
