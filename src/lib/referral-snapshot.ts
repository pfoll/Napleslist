export const REFERRAL_SNAPSHOT_MAX_BYTES = 256 * 1024;
export const REFERRAL_SNAPSHOT_RETENTION_DAYS = 400;
export const REFERRAL_COUNT_KEYS = [
  "profile_view",
  "call_click",
  "website_click",
  "quote_request",
  "sms_click",
  "newsletter_click",
] as const;

export type ReferralCounts = Record<(typeof REFERRAL_COUNT_KEYS)[number], number>;

export type ReferralSnapshot = {
  schemaVersion: 1;
  asOf: string;
  window: { start: string; end: string; timezone: "America/New_York" };
  sources: { posthogProject: string; gscProperty: string };
  site: {
    pageviews: number;
    visitors: number;
    funnel: Array<{ step: string; count: number }>;
    topPages: Array<{ path: string; views: number }>;
    topSources: Array<{ source: string; medium: string; visits: number }>;
  };
  vendors: Array<{
    vendorId: string;
    slug: string;
    category: string;
    counts: ReferralCounts;
    daily: Array<ReferralCounts & { date: string }>;
  }>;
  categories: Array<{ category: string; counts: ReferralCounts }>;
  gsc: {
    clicks: number | null;
    impressions: number | null;
    ctr: number | null;
    position: number | null;
    indexedPages: number | null;
    daily: Array<{ date: string; clicks: number; impressions: number }>;
    topQueries: Array<{ query: string; clicks: number; impressions: number }>;
    topPages: Array<{ path: string; clicks: number; impressions: number }>;
  };
};

export type ReferralSnapshotValidation = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  snapshot: ReferralSnapshot | null;
  etDate: string | null;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ASOF_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const IP_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
const PERSON_RE = /\b(?:person[_-]?id|distinct_id|email)\b/i;

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function nonNegInt(value: unknown, label: string, errors: string[]): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    errors.push(`${label} must be a non-negative integer`);
    return null;
  }
  return value;
}

function nullableNumber(
  value: unknown,
  label: string,
  errors: string[],
  check: (n: number) => boolean,
): number | null {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || !check(value)) {
    errors.push(`${label} is out of range`);
    return null;
  }
  return value;
}

function publicPath(value: unknown, label: string, errors: string[]): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.includes("?") || value.includes("#")) {
    errors.push(`${label} must be a path with no query string`);
    return null;
  }
  if (EMAIL_RE.test(value) || IP_RE.test(value) || PERSON_RE.test(value)) {
    errors.push(`${label} contains personal data`);
    return null;
  }
  return value;
}

function readCounts(value: unknown, label: string, errors: string[]): ReferralCounts | null {
  if (!isObject(value)) {
    errors.push(`${label} must be an object`);
    return null;
  }
  const counts = {} as ReferralCounts;
  for (const key of REFERRAL_COUNT_KEYS) {
    const parsed = nonNegInt(value[key], `${label}.${key}`, errors);
    if (parsed == null) return null;
    counts[key] = parsed;
  }
  return counts;
}

function sortedDates(dates: string[], label: string, errors: string[]): void {
  for (let i = 1; i < dates.length; i += 1) {
    if (dates[i]! < dates[i - 1]!) {
      errors.push(`${label} must be sorted ascending`);
      return;
    }
  }
}

export function etDateFromAsOf(asOf: string): string | null {
  const parsed = new Date(asOf);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

export function referralSnapshotKey(etDate: string): string {
  return `referrals:v1:${etDate}`;
}

export function validateReferralSnapshot(
  raw: unknown,
  knownVendorIds: Set<string> = new Set(),
): ReferralSnapshotValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObject(raw)) {
    return { ok: false, errors: ["Body must be a JSON object"], warnings, snapshot: null, etDate: null };
  }

  const blob = JSON.stringify(raw);
  if (EMAIL_RE.test(blob) || IP_RE.test(blob)) {
    errors.push("Snapshot must not contain emails or IP addresses");
  }

  if (raw.schemaVersion !== 1) errors.push("schemaVersion must be 1");
  if (typeof raw.asOf !== "string" || !ASOF_RE.test(raw.asOf)) {
    errors.push("asOf must be an ISO timestamp with offset");
  }
  const etDate = typeof raw.asOf === "string" ? etDateFromAsOf(raw.asOf) : null;
  if (!etDate) errors.push("asOf could not be converted to an ET date");

  if (!isObject(raw.window)) errors.push("window is required");
  else {
    if (typeof raw.window.start !== "string" || !DATE_RE.test(raw.window.start)) {
      errors.push("window.start must be YYYY-MM-DD");
    }
    if (typeof raw.window.end !== "string" || !DATE_RE.test(raw.window.end)) {
      errors.push("window.end must be YYYY-MM-DD");
    }
    if (raw.window.timezone !== "America/New_York") {
      errors.push("window.timezone must be America/New_York");
    }
  }

  if (!isObject(raw.sources)) errors.push("sources is required");
  if (!isObject(raw.site)) errors.push("site is required");
  if (!Array.isArray(raw.vendors)) errors.push("vendors must be an array");
  if (!isObject(raw.gsc)) errors.push("gsc is required");

  if (errors.length) {
    return { ok: false, errors, warnings, snapshot: null, etDate };
  }

  const site = raw.site as Record<string, unknown>;
  nonNegInt(site.pageviews, "site.pageviews", errors);
  nonNegInt(site.visitors, "site.visitors", errors);
  if (!Array.isArray(site.funnel)) errors.push("site.funnel must be an array");
  else {
    for (const [index, step] of site.funnel.entries()) {
      if (!isObject(step) || typeof step.step !== "string") {
        errors.push(`site.funnel[${index}] is invalid`);
        continue;
      }
      nonNegInt(step.count, `site.funnel[${index}].count`, errors);
    }
  }
  if (!Array.isArray(site.topPages) || site.topPages.length > 25) {
    errors.push("site.topPages must be an array of at most 25");
  } else {
    for (const [index, row] of site.topPages.entries()) {
      if (!isObject(row)) {
        errors.push(`site.topPages[${index}] is invalid`);
        continue;
      }
      publicPath(row.path, `site.topPages[${index}].path`, errors);
      nonNegInt(row.views, `site.topPages[${index}].views`, errors);
    }
  }
  if (!Array.isArray(site.topSources) || site.topSources.length > 25) {
    errors.push("site.topSources must be an array of at most 25");
  } else {
    for (const [index, row] of site.topSources.entries()) {
      if (!isObject(row) || typeof row.source !== "string" || typeof row.medium !== "string") {
        errors.push(`site.topSources[${index}] is invalid`);
        continue;
      }
      nonNegInt(row.visits, `site.topSources[${index}].visits`, errors);
    }
  }

  const vendors = [];
  for (const [index, row] of (raw.vendors as unknown[]).entries()) {
    if (!isObject(row) || typeof row.vendorId !== "string" || typeof row.slug !== "string" || typeof row.category !== "string") {
      errors.push(`vendors[${index}] is invalid`);
      continue;
    }
    if (knownVendorIds.size && !knownVendorIds.has(row.vendorId)) {
      warnings.push(`Unknown vendorId ${row.vendorId}`);
    }
    const counts = readCounts(row.counts, `vendors[${index}].counts`, errors);
    if (!Array.isArray(row.daily) || row.daily.length > 92) {
      errors.push(`vendors[${index}].daily must have at most 92 entries`);
      continue;
    }
    const daily = [];
    const dates: string[] = [];
    for (const [dayIndex, day] of row.daily.entries()) {
      if (!isObject(day) || typeof day.date !== "string" || !DATE_RE.test(day.date)) {
        errors.push(`vendors[${index}].daily[${dayIndex}].date is invalid`);
        continue;
      }
      const dayCounts = readCounts(day, `vendors[${index}].daily[${dayIndex}]`, errors);
      if (!dayCounts) continue;
      dates.push(day.date);
      daily.push({ date: day.date, ...dayCounts });
    }
    sortedDates(dates, `vendors[${index}].daily`, errors);
    if (counts) {
      vendors.push({
        vendorId: row.vendorId,
        slug: row.slug,
        category: row.category,
        counts,
        daily,
      });
    }
  }

  const categories = [];
  if (!Array.isArray(raw.categories)) errors.push("categories must be an array");
  else {
    for (const [index, row] of raw.categories.entries()) {
      if (!isObject(row) || typeof row.category !== "string") {
        errors.push(`categories[${index}] is invalid`);
        continue;
      }
      const counts = readCounts(row.counts, `categories[${index}].counts`, errors);
      if (counts) categories.push({ category: row.category, counts });
    }
  }

  const gsc = raw.gsc as Record<string, unknown>;
  const gscClicks = gsc.clicks == null ? null : nonNegInt(gsc.clicks, "gsc.clicks", errors);
  const gscImpressions = gsc.impressions == null ? null : nonNegInt(gsc.impressions, "gsc.impressions", errors);
  const ctr = nullableNumber(gsc.ctr, "gsc.ctr", errors, (n) => n >= 0 && n <= 1);
  const position = nullableNumber(gsc.position, "gsc.position", errors, (n) => n >= 0);
  const indexedPages = gsc.indexedPages == null ? null : nonNegInt(gsc.indexedPages, "gsc.indexedPages", errors);
  const gscDaily = [];
  if (!Array.isArray(gsc.daily) || gsc.daily.length > 92) {
    errors.push("gsc.daily must have at most 92 entries");
  } else {
    const dates: string[] = [];
    for (const [index, row] of gsc.daily.entries()) {
      if (!isObject(row) || typeof row.date !== "string" || !DATE_RE.test(row.date)) {
        errors.push(`gsc.daily[${index}] is invalid`);
        continue;
      }
      const clicks = nonNegInt(row.clicks, `gsc.daily[${index}].clicks`, errors);
      const impressions = nonNegInt(row.impressions, `gsc.daily[${index}].impressions`, errors);
      dates.push(row.date);
      if (clicks != null && impressions != null) {
        gscDaily.push({ date: row.date, clicks, impressions });
      }
    }
    sortedDates(dates, "gsc.daily", errors);
  }
  if (!Array.isArray(gsc.topQueries) || gsc.topQueries.length > 25) {
    errors.push("gsc.topQueries must be an array of at most 25");
  }
  if (!Array.isArray(gsc.topPages) || gsc.topPages.length > 25) {
    errors.push("gsc.topPages must be an array of at most 25");
  } else {
    for (const [index, row] of gsc.topPages.entries()) {
      if (!isObject(row)) continue;
      publicPath(row.path, `gsc.topPages[${index}].path`, errors);
    }
  }

  if (errors.length) {
    return { ok: false, errors, warnings, snapshot: null, etDate };
  }

  const snapshot = raw as unknown as ReferralSnapshot;
  snapshot.vendors = vendors;
  snapshot.categories = categories;
  snapshot.gsc = {
    clicks: gscClicks,
    impressions: gscImpressions,
    ctr,
    position,
    indexedPages,
    daily: gscDaily,
    topQueries: Array.isArray(gsc.topQueries) ? (gsc.topQueries as ReferralSnapshot["gsc"]["topQueries"]) : [],
    topPages: Array.isArray(gsc.topPages) ? (gsc.topPages as ReferralSnapshot["gsc"]["topPages"]) : [],
  };

  return { ok: true, errors, warnings, snapshot, etDate };
}

export function snapshotIsStale(asOf: string, now = new Date()): boolean {
  const parsed = new Date(asOf);
  if (Number.isNaN(parsed.getTime())) return true;
  return now.getTime() - parsed.getTime() > 36 * 60 * 60 * 1000;
}

export function emptyReferralCounts(): ReferralCounts {
  return {
    profile_view: 0,
    call_click: 0,
    website_click: 0,
    quote_request: 0,
    sms_click: 0,
    newsletter_click: 0,
  };
}

export type ReferralAdminVendorRow = {
  vendorId: string;
  slug: string;
  displayName: string;
  counts: ReferralCounts;
  daily: ReferralSnapshot["vendors"][number]["daily"];
};

/** Studio referrals lists every store vendor. Snapshot counts merge by vendorId. */
export function referralAdminVendorRows(
  vendors: Array<{ id: string; slug: string; displayName: string }>,
  snapshotVendors: ReferralSnapshot["vendors"] | null | undefined,
): ReferralAdminVendorRow[] {
  const byId = new Map(
    (snapshotVendors ?? []).map((row) => [row.vendorId, row]),
  );
  return vendors.map((vendor) => {
    const snap = byId.get(vendor.id);
    return {
      vendorId: vendor.id,
      slug: vendor.slug,
      displayName: vendor.displayName,
      counts: snap?.counts ?? emptyReferralCounts(),
      daily: snap?.daily ?? [],
    };
  });
}
