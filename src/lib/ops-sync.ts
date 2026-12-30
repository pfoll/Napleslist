import {
  countRecordsForOpsKey,
  detailCountsForStateJson,
  readPrivateBlobText,
  writePrivateBlobText,
  type OpsBlobKey,
} from "@/lib/blob-access";
import { getOpsStore } from "@/lib/ops-backend";
import { OPS_LOGICAL_KEYS, OPS_PATH_BY_LOGICAL, type OpsLogicalKey } from "@/lib/ops-keys";
import { parseDemandRadarMatrix } from "@/lib/demand-radar";
import { parseLaunchReadinessState } from "@/lib/launch-readiness";
import { revalidatePublicVendors } from "@/lib/public-vendors";

export const OPS_BUNDLE_VERSION = 1 as const;

export type OpsBundle = {
  version: typeof OPS_BUNDLE_VERSION;
  keys: Partial<Record<OpsLogicalKey, unknown>>;
};

export type OpsKeyValidation = {
  key: OpsLogicalKey;
  path: string;
  ok: boolean;
  errors: string[];
  recordCount: number | null;
  detail?: Record<string, number> | null;
  existingNonEmpty: boolean;
};

export type OpsMergeMode = false | "append" | "upsert";

export type OpsImportPlan = {
  dryRun: boolean;
  force: boolean;
  merge: boolean;
  mergeMode: OpsMergeMode;
  keys: OpsKeyValidation[];
  canCommit: boolean;
};

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 10;

type RateGlobals = typeof globalThis & {
  __naplesOpsSyncHits?: number[];
};

function rateLimited(now = Date.now()): boolean {
  const g = globalThis as RateGlobals;
  const hits = (g.__naplesOpsSyncHits ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) {
    g.__naplesOpsSyncHits = hits;
    return true;
  }
  hits.push(now);
  g.__naplesOpsSyncHits = hits;
  return false;
}

export function resetOpsSyncRateLimitForTests(): void {
  (globalThis as RateGlobals).__naplesOpsSyncHits = [];
}

export function isOpsSyncRateLimited(): boolean {
  return rateLimited();
}

export function logOpsSync(
  action: string,
  extra: Record<string, unknown> = {},
): void {
  console.info(`[ops-sync] ${JSON.stringify({ action, ...extra })}`);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseOpsBundle(raw: unknown): { bundle: OpsBundle | null; error: string | null } {
  if (!isPlainObject(raw)) return { bundle: null, error: "Body must be a JSON object" };
  if (raw.version !== OPS_BUNDLE_VERSION) {
    return { bundle: null, error: `version must be ${OPS_BUNDLE_VERSION}` };
  }
  if (!isPlainObject(raw.keys)) {
    return { bundle: null, error: "keys must be an object" };
  }
  const keys: OpsBundle["keys"] = {};
  for (const [key, value] of Object.entries(raw.keys)) {
    if (!(OPS_LOGICAL_KEYS as readonly string[]).includes(key)) {
      return { bundle: null, error: `Unknown key: ${key}` };
    }
    keys[key as OpsLogicalKey] = value;
  }
  return { bundle: { version: OPS_BUNDLE_VERSION, keys }, error: null };
}

function validateKeyPayload(
  logical: OpsLogicalKey,
  value: unknown,
): { errors: string[]; recordCount: number | null; detail: Record<string, number> | null } {
  const errors: string[] = [];
  try {
    if (logical === "napleslist-state") {
      if (!isPlainObject(value)) {
        errors.push("napleslist-state must be an object");
        return { errors, recordCount: null, detail: null };
      }
      const text = JSON.stringify(value);
      const detail = detailCountsForStateJson(text);
      const recordCount = countRecordsForOpsKey(
        OPS_PATH_BY_LOGICAL[logical] as OpsBlobKey,
        text,
      );
      if (!Array.isArray(value.vendors)) errors.push("vendors must be an array");
      if (!Array.isArray(value.decisions)) errors.push("decisions must be an array");
      if (!Array.isArray(value.exceptions)) errors.push("exceptions must be an array");
      return { errors, recordCount, detail };
    }
    if (logical === "vendor-decision-makers") {
      if (!isPlainObject(value) || !Array.isArray(value.records)) {
        errors.push("vendor-decision-makers must have records[]");
        return { errors, recordCount: null, detail: null };
      }
      return { errors, recordCount: value.records.length, detail: { records: value.records.length } };
    }
    if (logical === "demand-radar") {
      parseDemandRadarMatrix(value);
      const categories = isPlainObject(value) && Array.isArray(value.categories)
        ? value.categories.length
        : null;
      return {
        errors,
        recordCount: categories,
        detail: categories != null ? { categories } : null,
      };
    }
    if (logical === "relationships") {
      if (!isPlainObject(value) || !Array.isArray(value.contacts)) {
        errors.push("relationships must have contacts[]");
        return { errors, recordCount: null, detail: null };
      }
      return {
        errors,
        recordCount: value.contacts.length,
        detail: { contacts: value.contacts.length },
      };
    }
    if (logical === "launch-readiness") {
      parseLaunchReadinessState(value);
      const gates =
        isPlainObject(value) && isPlainObject(value.gates)
          ? Object.keys(value.gates).length
          : 0;
      const tools =
        isPlainObject(value) && isPlainObject(value.tools)
          ? Object.keys(value.tools).length
          : 0;
      return {
        errors,
        recordCount: gates + tools,
        detail: { gates, tools },
      };
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }
  return { errors, recordCount: null, detail: null };
}

async function existingNonEmpty(path: string): Promise<boolean> {
  const outcome = await readPrivateBlobText(path);
  if (outcome.kind !== "ok") return false;
  const trimmed = outcome.text.trim();
  if (!trimmed || trimmed === "{}" || trimmed === "[]") return false;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) return parsed.length > 0;
    if (isPlainObject(parsed)) {
      if (Array.isArray(parsed.vendors) && parsed.vendors.length > 0) return true;
      if (Array.isArray(parsed.records) && parsed.records.length > 0) return true;
      if (Array.isArray(parsed.contacts) && parsed.contacts.length > 0) return true;
      if (Array.isArray(parsed.categories) && parsed.categories.length > 0) return true;
      if (isPlainObject(parsed.gates) && Object.keys(parsed.gates).length > 0) return true;
      return Object.keys(parsed).length > 0;
    }
  } catch {
    return trimmed.length > 0;
  }
  return false;
}

export async function planOpsImport(
  bundle: OpsBundle,
  options: { commit?: boolean; force?: boolean; merge?: boolean | "upsert" } = {},
): Promise<OpsImportPlan> {
  const dryRun = !options.commit;
  const force = Boolean(options.force);
  const mergeMode: OpsMergeMode =
    options.merge === "upsert" ? "upsert" : options.merge ? "append" : false;
  const merge = mergeMode !== false;
  const keys: OpsKeyValidation[] = [];

  for (const logical of Object.keys(bundle.keys) as OpsLogicalKey[]) {
    const path = OPS_PATH_BY_LOGICAL[logical];
    const value = bundle.keys[logical];
    const validated = validateKeyPayload(logical, value);
    const existing = await existingNonEmpty(path);
    const mergeable = merge && (logical === "napleslist-state" || logical === "vendor-decision-makers");
    const blocked = existing && !force && !dryRun && !mergeable;
    keys.push({
      key: logical,
      path,
      ok: validated.errors.length === 0 && !blocked,
      errors: [
        ...validated.errors,
        ...(blocked ? ["Refusing to overwrite non-empty key without force=1"] : []),
      ],
      recordCount: validated.recordCount,
      detail: validated.detail,
      existingNonEmpty: existing,
    });
  }

  const canCommit =
    !dryRun && keys.length > 0 && keys.every((item) => item.ok && item.errors.length === 0);

  return { dryRun, force, merge, mergeMode, keys, canCommit };
}

function recordIdentity(record: Record<string, unknown>): string {
  const slug = typeof record.vendorSlug === "string" ? record.vendorSlug.trim().toLowerCase() : "";
  if (slug) return `slug:${slug}`;
  const company = typeof record.companyName === "string" ? record.companyName.trim().toLowerCase() : "";
  return `company:${company}`;
}

function upsertFields(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...existing };
  for (const [key, value] of Object.entries(incoming)) {
    if (value !== undefined) next[key] = value;
  }
  return next;
}

function decisionMakerMatchIndex(
  records: Record<string, unknown>[],
  incoming: Record<string, unknown>,
): number {
  const slug = typeof incoming.vendorSlug === "string" ? incoming.vendorSlug.trim().toLowerCase() : "";
  if (slug) {
    const bySlug = records.findIndex(
      (record) =>
        typeof record.vendorSlug === "string" &&
        record.vendorSlug.trim().toLowerCase() === slug,
    );
    if (bySlug >= 0) return bySlug;
  }
  const company =
    typeof incoming.companyName === "string" ? incoming.companyName.trim().toLowerCase() : "";
  if (!company) return -1;
  return records.findIndex(
    (record) =>
      typeof record.companyName === "string" &&
      record.companyName.trim().toLowerCase() === company,
  );
}

export async function mergeOpsValue(
  logical: OpsLogicalKey,
  incoming: unknown,
  mode: Exclude<OpsMergeMode, false> = "append",
): Promise<unknown> {
  const path = OPS_PATH_BY_LOGICAL[logical];
  const existing = await getOpsStore().get(path);
  if (existing.kind !== "ok") return incoming;
  const current = JSON.parse(existing.text) as unknown;
  if (logical === "napleslist-state" && isPlainObject(current) && isPlainObject(incoming)) {
    const currentVendors = Array.isArray(current.vendors) ? current.vendors.filter(isPlainObject) : [];
    const incomingVendors = Array.isArray(incoming.vendors) ? incoming.vendors.filter(isPlainObject) : [];
    if (mode === "upsert") {
      const next = currentVendors.map((vendor) => ({ ...vendor }));
      for (const vendor of incomingVendors) {
        const id = String(vendor.id ?? "");
        if (!id) continue;
        const index = next.findIndex((item) => String(item.id ?? "") === id);
        if (index >= 0) next[index] = upsertFields(next[index]!, vendor);
        else next.push({ ...vendor });
      }
      return { ...current, vendors: next };
    }
    const seen = new Set(currentVendors.map((vendor) => String(vendor.id ?? "")));
    const appended = incomingVendors.filter((vendor) => !seen.has(String(vendor.id ?? "")));
    return { ...current, vendors: [...currentVendors, ...appended] };
  }
  if (logical === "vendor-decision-makers" && isPlainObject(current) && isPlainObject(incoming)) {
    const currentRecords = Array.isArray(current.records) ? current.records.filter(isPlainObject) : [];
    const incomingRecords = Array.isArray(incoming.records) ? incoming.records.filter(isPlainObject) : [];
    if (mode === "upsert") {
      const next = currentRecords.map((record) => ({ ...record }));
      for (const record of incomingRecords) {
        const index = decisionMakerMatchIndex(next, record);
        if (index >= 0) next[index] = upsertFields(next[index]!, record);
        else next.push({ ...record });
      }
      return {
        ...current,
        records: next,
        updatedAt: new Date().toISOString(),
      };
    }
    const seen = new Set(currentRecords.map((record) => recordIdentity(record)));
    const appended = incomingRecords.filter((record) => !seen.has(recordIdentity(record)));
    return {
      ...current,
      records: [...currentRecords, ...appended],
      updatedAt: new Date().toISOString(),
    };
  }
  return incoming;
}

export async function commitOpsImport(bundle: OpsBundle, plan: OpsImportPlan): Promise<void> {
  if (!plan.canCommit) {
    throw new Error("Import plan is not commit-ready");
  }
  for (const item of plan.keys) {
    const value = bundle.keys[item.key];
    const next =
      plan.mergeMode === "append" || plan.mergeMode === "upsert"
        ? await mergeOpsValue(item.key, value, plan.mergeMode)
        : value;
    await writePrivateBlobText(item.path, JSON.stringify(next));
  }
  await revalidatePublicVendors();
}

export async function exportOpsBundle(): Promise<{
  bundle: OpsBundle;
  counts: Record<string, number | null>;
}> {
  const keys: OpsBundle["keys"] = {};
  const counts: Record<string, number | null> = {};
  for (const logical of OPS_LOGICAL_KEYS) {
    const path = OPS_PATH_BY_LOGICAL[logical];
    const outcome = await readPrivateBlobText(path);
    if (outcome.kind === "ok") {
      const parsed = JSON.parse(outcome.text) as unknown;
      keys[logical] = parsed;
      counts[logical] = countRecordsForOpsKey(path as OpsBlobKey, outcome.text);
    } else if (outcome.kind === "missing") {
      counts[logical] = 0;
    } else {
      throw new Error(`Storage unavailable exporting ${logical}`);
    }
  }
  return { bundle: { version: OPS_BUNDLE_VERSION, keys }, counts };
}
