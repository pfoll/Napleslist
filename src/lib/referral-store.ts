import { getOpsStore } from "@/lib/ops-backend";
import {
  REFERRAL_SNAPSHOT_RETENTION_DAYS,
  referralSnapshotKey,
  type ReferralSnapshot,
} from "@/lib/referral-snapshot";

const INDEX_KEY = "referrals:v1:index";
const LATEST_KEY = "referrals:v1:latest";

type ReferralIndex = {
  latest: string | null;
  dates: string[];
};

function storeWritable(): boolean {
  const store = getOpsStore();
  return store.id === "memory" || store.isConfigured();
}

async function readJson<T>(key: string): Promise<T | null> {
  const store = getOpsStore();
  if (!storeWritable() && store.id !== "memory") return null;
  const result = await store.get(key);
  if (result.kind === "unavailable") {
    throw new Error(result.errorClass);
  }
  if (result.kind !== "ok") return null;
  return JSON.parse(result.text) as T;
}

async function writeJson(key: string, value: unknown): Promise<void> {
  const store = getOpsStore();
  if (!storeWritable()) {
    throw new Error("Referral storage is not configured");
  }
  await store.put(key, JSON.stringify(value));
}

function daysBetween(older: string, newer: string): number {
  const start = Date.parse(`${older}T00:00:00Z`);
  const end = Date.parse(`${newer}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export async function saveReferralSnapshot(
  etDate: string,
  snapshot: ReferralSnapshot,
): Promise<string> {
  const key = referralSnapshotKey(etDate);
  await writeJson(key, snapshot);
  const index = (await readJson<ReferralIndex>(INDEX_KEY)) ?? { latest: null, dates: [] };
  const dates = [...new Set([...index.dates, etDate])].sort();
  const kept = dates.filter((date) => daysBetween(date, etDate) < REFERRAL_SNAPSHOT_RETENTION_DAYS);
  await writeJson(INDEX_KEY, { latest: etDate, dates: kept } satisfies ReferralIndex);
  await writeJson(LATEST_KEY, { etDate, snapshot });
  return key;
}

export async function readLatestReferralSnapshot(): Promise<{
  etDate: string;
  snapshot: ReferralSnapshot;
} | null> {
  const latest = await readJson<{ etDate: string; snapshot: ReferralSnapshot }>(LATEST_KEY);
  if (!latest?.snapshot) return null;
  return latest;
}

export async function readReferralSnapshot(etDate: string): Promise<ReferralSnapshot | null> {
  return readJson<ReferralSnapshot>(referralSnapshotKey(etDate));
}
