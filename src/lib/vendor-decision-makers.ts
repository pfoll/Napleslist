import {
  assertStorageWritable,
  blobTokenPresent,
  getStorageAvailability,
  invalidateBlobTextCache,
  readPrivateBlobText,
  shouldRetryUnavailableBlobRead,
  throwIfUnavailable,
  writePrivateBlobText,
  StorageUnavailableError,
} from "@/lib/blob-access";
import {
  defaultOutreachChannel,
  isPhoneLike,
  isValidEmail,
  resolveDecisionMaker,
  type ContactFields,
  type DecisionMakerCardModel,
  type EmailTypeBadge,
  type OutreachChannel,
} from "@/lib/outreach-channel";
import type { Vendor } from "@/lib/types";

export const VENDOR_DECISION_MAKERS_BLOB_PATH = "ops/vendor-decision-makers.json";

export const EMAIL_TYPES = ["direct", "office", "none"] as const;
export const RECOMMENDED_CHANNELS = ["email", "sms", "call"] as const;
export const DECISION_MAKER_STATUSES = ["verified", "generic"] as const;

export type DecisionMakerEmailType = (typeof EMAIL_TYPES)[number];
export type DecisionMakerRecommendedChannel = (typeof RECOMMENDED_CHANNELS)[number];
export type DecisionMakerStatus = (typeof DECISION_MAKER_STATUSES)[number];

/**
 * Private ops enrichment for founding outreach. Lives only in Vercel Blob
 * (`ops/vendor-decision-makers.json`, access: private). Never seed this into
 * the public GitHub catalog.
 */
export type VendorDecisionMakerRecord = {
  vendorSlug?: string;
  companyName: string;
  studioDisplayName?: string | null;
  contactName: string | null;
  contactRole: string | null;
  decisionMakerStatus?: DecisionMakerStatus | null;
  email: string | null;
  emailType: DecisionMakerEmailType;
  officeEmail?: string | null;
  phone: string | null;
  officePhone?: string | null;
  recommendedChannel: DecisionMakerRecommendedChannel;
  personalizationHook: string | null;
  sourceNote?: string | null;
  sourceUrls?: string[];
  gaps?: string | null;
  updatedAt?: string;
};

export type VendorDecisionMakersState = {
  records: VendorDecisionMakerRecord[];
  updatedAt: string | null;
};

export type DecisionMakerImportResult = {
  recognized: boolean;
  reason: string | null;
  parsedCount: number;
  matched: number;
  unmatched: number;
  written: number;
  unmatchedNames: string[];
  records: VendorDecisionMakerRecord[];
};

const FUZZY_THRESHOLD = 0.62;

const globalDecisionMakers = globalThis as typeof globalThis & {
  __naplesVendorDecisionMakers?: VendorDecisionMakersState;
};

function blobEnabled(): boolean {
  return blobTokenPresent();
}

function trimOrNull(value: unknown): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : null;
}

/**
 * Pull a bare mailbox out of annotated founding JSON values like
 * `office@example.com (company site structured data)`.
 */
export function extractEmailAddress(value: unknown): string | null {
  const trimmed = trimOrNull(value);
  if (!trimmed) return null;
  if (isValidEmail(trimmed)) return trimmed;
  const match = trimmed.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (!match) return null;
  return isValidEmail(match[0]) ? match[0] : null;
}

function pickString(
  raw: Record<string, unknown>,
  ...keys: string[]
): string | null {
  for (const key of keys) {
    const value = trimOrNull(raw[key]);
    if (value) return value;
  }
  return null;
}

export function normalizeCompanyKey(value: string | null | undefined): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(
      /\b(llc|inc|incorporated|corp|corporation|co|company|ltd|pllc|pc|of|the)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

export function isDecisionMakerEmailType(
  value: string,
): value is DecisionMakerEmailType {
  return (EMAIL_TYPES as readonly string[]).includes(value);
}

export function isDecisionMakerRecommendedChannel(
  value: string,
): value is DecisionMakerRecommendedChannel {
  return (RECOMMENDED_CHANNELS as readonly string[]).includes(value);
}

export function emptyVendorDecisionMakersState(): VendorDecisionMakersState {
  return { records: [], updatedAt: null };
}

function normalizeChannel(
  raw: string | null,
  emailType: DecisionMakerEmailType,
): DecisionMakerRecommendedChannel {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (
    value === "email" ||
    value === "direct email" ||
    value === "office email" ||
    value.includes("email")
  ) {
    return "email";
  }
  if (value === "call" || value === "phone" || value.includes("call")) {
    return "call";
  }
  if (
    value === "sms" ||
    value === "text" ||
    value.includes("sms") ||
    value.includes("quo")
  ) {
    return "sms";
  }
  if (isDecisionMakerRecommendedChannel(value)) return value;
  return emailType === "none" ? "sms" : "email";
}

function normalizeStatus(raw: string | null): DecisionMakerStatus | null {
  const value = String(raw ?? "").trim().toLowerCase();
  if (!value) return null;
  if (value.includes("verif") || value.includes("named") || value === "owner") {
    return "verified";
  }
  if (value.includes("generic") || value.includes("company") || value.includes("unknown")) {
    return "generic";
  }
  if ((DECISION_MAKER_STATUSES as readonly string[]).includes(value)) {
    return value as DecisionMakerStatus;
  }
  return null;
}

function normalizeEmailType(
  emailStatus: string | null,
  directEmail: string | null,
  officeEmail: string | null,
): DecisionMakerEmailType {
  const status = String(emailStatus ?? "").trim().toLowerCase();
  if (status.includes("direct") && directEmail) return "direct";
  if (status.includes("office") || status.includes("generic")) {
    return officeEmail || directEmail ? "office" : "none";
  }
  if (status.includes("none") || status.includes("phone")) return "none";
  if (directEmail) return "direct";
  if (officeEmail) return "office";
  return "none";
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => trimOrNull(item))
      .filter((item): item is string => Boolean(item));
  }
  const single = trimOrNull(value);
  return single ? [single] : [];
}

export function normalizeVendorDecisionMakerRecord(
  raw: Partial<VendorDecisionMakerRecord> | Record<string, unknown> | null | undefined,
): VendorDecisionMakerRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;

  const companyName =
    pickString(row, "companyName", "company_name", "company", "vendorName", "name") ??
    pickString(row, "studioDisplayName", "studio_display_name");
  if (!companyName) return null;

  const studioDisplayName = pickString(
    row,
    "studioDisplayName",
    "studio_display_name",
  );

  const vendorSlug =
    pickString(row, "vendorSlug", "vendor_slug", "slug") ?? undefined;

  const contactName = pickString(
    row,
    "contactName",
    "contact_name",
    "decisionMakerName",
    "decision_maker_name",
    "ownerName",
  );

  const contactRole = pickString(
    row,
    "contactRole",
    "contact_role",
    "decisionMakerTitle",
    "decision_maker_role",
    "decision_maker_title",
    "role",
    "title",
  );

  const decisionMakerStatus = normalizeStatus(
    pickString(row, "decisionMakerStatus", "decision_maker_status", "status"),
  );

  const directEmailRaw = pickString(
    row,
    "direct_work_email",
    "directWorkEmail",
    "decisionMakerEmail",
    "decision_maker_email",
  );
  const officeEmailRaw = pickString(
    row,
    "generic_or_office_email",
    "genericOrOfficeEmail",
    "office_email",
    "officeEmail",
  );
  const emailFallback = pickString(row, "email");
  const directEmail = extractEmailAddress(directEmailRaw);
  const plainEmail = extractEmailAddress(emailFallback);
  const officeEmail =
    extractEmailAddress(officeEmailRaw) ??
    (!directEmail && plainEmail ? plainEmail : null);

  const emailStatus = pickString(row, "email_status", "emailStatus", "emailType", "email_type");
  let emailType = normalizeEmailType(emailStatus, directEmail, officeEmail ?? plainEmail);
  if (isDecisionMakerEmailType(String(emailStatus ?? "").trim().toLowerCase())) {
    emailType = String(emailStatus).trim().toLowerCase() as DecisionMakerEmailType;
  }

  let email: string | null = null;
  if (emailType === "direct") email = directEmail ?? plainEmail;
  else if (emailType === "office") email = officeEmail ?? plainEmail ?? directEmail;
  else email = null;
  if (emailType !== "none" && !email) emailType = "none";

  const directPhoneRaw = pickString(
    row,
    "direct_or_mobile_phone",
    "directOrMobilePhone",
    "decisionMakerPhone",
    "decision_maker_phone",
    "phone",
  );
  const officePhoneRaw = pickString(
    row,
    "main_office_phone",
    "mainOfficePhone",
    "office_phone",
    "officePhone",
  );
  const phone = isPhoneLike(directPhoneRaw)
    ? directPhoneRaw
    : isPhoneLike(officePhoneRaw)
      ? officePhoneRaw
      : null;
  const officePhone = isPhoneLike(officePhoneRaw) ? officePhoneRaw : null;

  let recommendedChannel = normalizeChannel(
    pickString(
      row,
      "recommendedChannel",
      "recommended_first_channel",
      "recommended_channel",
      "channel",
    ),
    emailType,
  );
  if (emailType !== "none" && email) recommendedChannel = "email";
  else if (emailType === "none") {
    // Phone-only Studio defaults are always Quo SMS (never Call).
    recommendedChannel = "sms";
  }

  const personalizationHook = pickString(
    row,
    "personalizationHook",
    "personalization_hook",
    "hook",
  );

  const sourceUrls = asStringArray(row.source_urls ?? row.sourceUrls);
  const sourceNote =
    pickString(row, "sourceNote", "source_note", "source") ??
    (sourceUrls.length ? sourceUrls.join(" ") : null);

  const gapsValue = row.gaps ?? row.gap;
  const gaps = Array.isArray(gapsValue)
    ? gapsValue.map((item) => String(item).trim()).filter(Boolean).join("; ") || null
    : trimOrNull(gapsValue);

  const updatedAt = pickString(row, "updatedAt", "updated_at") ?? undefined;

  const record: VendorDecisionMakerRecord = {
    companyName,
    contactName,
    contactRole,
    email,
    emailType,
    phone,
    recommendedChannel,
    personalizationHook,
  };
  if (vendorSlug) record.vendorSlug = vendorSlug;
  if (studioDisplayName) record.studioDisplayName = studioDisplayName;
  if (decisionMakerStatus) record.decisionMakerStatus = decisionMakerStatus;
  if (officeEmail) record.officeEmail = officeEmail;
  if (officePhone) record.officePhone = officePhone;
  if (sourceNote) record.sourceNote = sourceNote;
  if (sourceUrls.length) record.sourceUrls = sourceUrls;
  if (gaps) record.gaps = gaps;
  if (updatedAt) record.updatedAt = updatedAt;
  return record;
}

export function payloadHasDecisionMakerShape(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  if (Array.isArray(raw)) return raw.length > 0;
  const record = raw as { records?: unknown; vendors?: unknown };
  return Array.isArray(record.records) || Array.isArray(record.vendors);
}

/**
 * Accept either `{ records: [...] }` or the native founding export
 * `{ vendors: [...] }` (camelCase or snake_case) so ops can upload without reformatting.
 */
export function parseVendorDecisionMakersPayload(
  raw: unknown,
): VendorDecisionMakersState {
  if (!raw || typeof raw !== "object") return emptyVendorDecisionMakersState();
  const record = raw as {
    records?: unknown;
    vendors?: unknown;
    updatedAt?: unknown;
  };
  const list = Array.isArray(record.records)
    ? record.records
    : Array.isArray(record.vendors)
      ? record.vendors
      : Array.isArray(raw)
        ? raw
        : [];
  const records = list
    .map((item) =>
      normalizeVendorDecisionMakerRecord(
        item as Partial<VendorDecisionMakerRecord>,
      ),
    )
    .filter((item): item is VendorDecisionMakerRecord => Boolean(item));
  return {
    records,
    updatedAt:
      typeof record.updatedAt === "string" && record.updatedAt.trim()
        ? record.updatedAt.trim()
        : null,
  };
}

export function recordMatchKey(record: VendorDecisionMakerRecord): string {
  if (record.vendorSlug?.trim()) {
    return `slug:${record.vendorSlug.trim().toLowerCase()}`;
  }
  return `name:${normalizeCompanyKey(record.studioDisplayName || record.companyName)}`;
}

function vendorMatchKeys(
  vendor: Pick<Vendor, "slug" | "name" | "displayName">,
): string[] {
  return [vendor.displayName, vendor.name, vendor.slug]
    .map((value) => normalizeCompanyKey(value))
    .filter(Boolean);
}

function tokenOverlap(left: string, right: string): number {
  const leftTokens = new Set(left.split(" ").filter(Boolean));
  const rightTokens = new Set(right.split(" ").filter(Boolean));
  if (!leftTokens.size || !rightTokens.size) return 0;
  let shared = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) shared += 1;
  }
  return shared / Math.max(leftTokens.size, rightTokens.size);
}

export function scoreCompanyMatch(source: string, target: string): number {
  const left = normalizeCompanyKey(source);
  const right = normalizeCompanyKey(target);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) {
    const shorter = Math.min(left.length, right.length);
    const longer = Math.max(left.length, right.length);
    return 0.82 + (shorter / longer) * 0.1;
  }
  return tokenOverlap(left, right);
}

export function bestVendorMatchScore(
  record: VendorDecisionMakerRecord,
  vendor: Pick<Vendor, "slug" | "name" | "displayName">,
): number {
  const sources = [record.studioDisplayName, record.companyName].filter(
    (value): value is string => Boolean(value && String(value).trim()),
  );
  const targets = [vendor.displayName, vendor.name, vendor.slug];
  let best = 0;
  for (const source of sources) {
    for (const target of targets) {
      best = Math.max(best, scoreCompanyMatch(source, target));
    }
  }
  return best;
}

/**
 * One-to-one fuzzy matching: prefer studio_display_name, then company_name,
 * against vendor displayName/name/slug. Exact normalized wins, then
 * containment/token overlap above threshold. Never assigns one vendor twice.
 */
export function matchDecisionMakersToVendors(
  records: VendorDecisionMakerRecord[],
  vendors: Array<Pick<Vendor, "slug" | "name" | "displayName">>,
): {
  matched: Array<{ record: VendorDecisionMakerRecord; vendorSlug: string }>;
  unmatched: VendorDecisionMakerRecord[];
} {
  type Pair = {
    recordIndex: number;
    vendorIndex: number;
    score: number;
  };
  const pairs: Pair[] = [];
  for (let recordIndex = 0; recordIndex < records.length; recordIndex += 1) {
    const record = records[recordIndex]!;
    for (let vendorIndex = 0; vendorIndex < vendors.length; vendorIndex += 1) {
      const vendor = vendors[vendorIndex]!;
      if (
        record.vendorSlug &&
        record.vendorSlug.trim().toLowerCase() === vendor.slug.trim().toLowerCase()
      ) {
        pairs.push({ recordIndex, vendorIndex, score: 1.05 });
        continue;
      }
      const score = bestVendorMatchScore(record, vendor);
      if (score >= FUZZY_THRESHOLD) {
        pairs.push({ recordIndex, vendorIndex, score });
      }
    }
  }

  pairs.sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score;
    return left.recordIndex - right.recordIndex;
  });

  const usedRecords = new Set<number>();
  const usedVendors = new Set<number>();
  const matched: Array<{ record: VendorDecisionMakerRecord; vendorSlug: string }> =
    [];

  for (const pair of pairs) {
    if (usedRecords.has(pair.recordIndex) || usedVendors.has(pair.vendorIndex)) {
      continue;
    }
    usedRecords.add(pair.recordIndex);
    usedVendors.add(pair.vendorIndex);
    const record = records[pair.recordIndex]!;
    const vendor = vendors[pair.vendorIndex]!;
    matched.push({
      record: { ...record, vendorSlug: vendor.slug },
      vendorSlug: vendor.slug,
    });
  }

  const unmatched = records.filter((_, index) => !usedRecords.has(index));
  return { matched, unmatched };
}

export function findDecisionMakerForVendor(
  records: VendorDecisionMakerRecord[],
  vendor: Pick<Vendor, "slug" | "name" | "displayName">,
): VendorDecisionMakerRecord | null {
  const slug = vendor.slug.trim().toLowerCase();
  const bySlug = records.find(
    (record) => record.vendorSlug?.trim().toLowerCase() === slug,
  );
  if (bySlug) return bySlug;

  let best: VendorDecisionMakerRecord | null = null;
  let bestScore = 0;
  for (const record of records) {
    const score = bestVendorMatchScore(record, vendor);
    if (score > bestScore) {
      bestScore = score;
      best = record;
    }
  }
  return bestScore >= FUZZY_THRESHOLD ? best : null;
}

export function firstNameFromContact(contactName: string | null | undefined): string | null {
  const trimmed = trimOrNull(contactName);
  if (!trimmed) return null;
  const first = trimmed.split(/\s+/)[0]?.replace(/[^A-Za-z'.-]/g, "") ?? "";
  return first || null;
}

export type ResolvedOutreachChannel = {
  channel: OutreachChannel;
  /** Email address or phone number for the default channel To field. */
  target: string;
  /** Decision-maker first name for greetings (e.g. "George"), or null. */
  greetingName: string | null;
  /** Contact-readiness label shared by cards, badges, and pipeline summary. */
  readinessLabel: EmailTypeBadge;
  directEmail: string | null;
  officeEmail: string | null;
  phone: string | null;
};

export type ResolveOutreachChannelOptions = {
  /**
   * Email found on a saved Focus/Vendors draft `to` field. Counted as an
   * office/generic email so both drawers agree when a draft carries a mailbox
   * that is not yet on the enrichment record or listing.
   */
  draftEmail?: string | null;
  /** When false, phone-only vendors default to call instead of SMS (pre-A2P). */
  smsApproved?: boolean;
};

/**
 * Single source of truth for Focus, Vendors, and Pipeline Contact Readiness.
 * Owner rule: prefer email whenever any email exists.
 * Priority: verified direct email, then office/generic email (DM officeEmail,
 * typed office email, vendor listing email, or saved-draft email), then Quo
 * phone-only vendors default to Quo Call until A2P SMS is approved, then SMS.
 */
export function resolveOutreachChannel(
  vendor: (Pick<Vendor, "email" | "phone" | "phoneHref" | "displayName" | "name" | "slug"> &
    Partial<Pick<Vendor, "decisionMakerName" | "decisionMakerEmail" | "decisionMakerPhone">>) | null | undefined,
  decisionMaker?: VendorDecisionMakerRecord | null,
  options?: ResolveOutreachChannelOptions,
): ResolvedOutreachChannel {
  const record = decisionMaker ?? null;
  const vendorDirectEmail =
    !record && trimOrNull(vendor?.decisionMakerName) && isValidEmail(vendor?.decisionMakerEmail)
      ? String(vendor!.decisionMakerEmail).trim()
      : null;
  const directEmail =
    record?.emailType === "direct" && isValidEmail(record.email)
      ? String(record.email).trim()
      : vendorDirectEmail;
  const typedOffice =
    record?.emailType === "office" && isValidEmail(record.email)
      ? String(record.email).trim()
      : null;
  const storedOffice = isValidEmail(record?.officeEmail)
    ? String(record!.officeEmail).trim()
    : null;
  const listingEmail = isValidEmail(vendor?.email) ? String(vendor!.email).trim() : null;
  const draftEmail = isValidEmail(options?.draftEmail)
    ? String(options!.draftEmail).trim()
    : null;
  const officeEmail = typedOffice ?? storedOffice ?? listingEmail ?? draftEmail;
  const phone =
    (isPhoneLike(record?.phone) ? String(record!.phone).trim() : null) ??
    (isPhoneLike(record?.officePhone) ? String(record!.officePhone).trim() : null) ??
    (!record && trimOrNull(vendor?.decisionMakerName) && isPhoneLike(vendor?.decisionMakerPhone)
      ? String(vendor!.decisionMakerPhone).trim()
      : null) ??
    (isPhoneLike(vendor?.phone) ? String(vendor!.phone).trim() : null) ??
    (isPhoneLike(vendor?.phoneHref) ? String(vendor!.phoneHref).trim() : null);

  const greetingName = firstNameFromContact(record?.contactName);

  if (directEmail) {
    return {
      channel: "email",
      target: directEmail,
      greetingName,
      readinessLabel: "Direct Email",
      directEmail,
      officeEmail,
      phone,
    };
  }

  if (officeEmail) {
    return {
      channel: "email",
      target: officeEmail,
      greetingName,
      readinessLabel: "Office Email",
      directEmail: null,
      officeEmail,
      phone,
    };
  }

  const smsApproved = options?.smsApproved === true;
  return {
    channel: phone ? (smsApproved ? "sms" : "call") : "email",
    target: phone ?? "",
    greetingName,
    readinessLabel: "Phone-only · Quo",
    directEmail: null,
    officeEmail: null,
    phone,
  };
}

export function emailTypeBadgeFor(
  record: VendorDecisionMakerRecord | null | undefined,
  fallbackEmail?: string | null,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref" | "displayName" | "name" | "slug"> | null,
  draftEmail?: string | null,
): EmailTypeBadge {
  if (vendor || record) {
    return resolveOutreachChannel(
      vendor ?? {
        email: fallbackEmail ?? null,
        phone: record?.phone ?? null,
        phoneHref: null,
        displayName: record?.companyName ?? "",
        name: record?.companyName ?? "",
        slug: record?.vendorSlug ?? "",
      },
      record,
      { draftEmail: draftEmail ?? fallbackEmail },
    ).readinessLabel;
  }
  if (isValidEmail(fallbackEmail) || isValidEmail(draftEmail)) return "Office Email";
  return "Phone-only · Quo";
}

export function contactFieldsFromDecisionMaker(
  record: VendorDecisionMakerRecord | null | undefined,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref" | "displayName" | "name" | "slug"> | null,
  draftEmail?: string | null,
): ContactFields {
  const resolved = resolveOutreachChannel(vendor, record, { draftEmail });
  if (!record) {
    return {
      email: resolved.officeEmail ?? vendor?.email,
      phone: resolved.phone ?? vendor?.phone,
      phoneHref: vendor?.phoneHref,
      decisionMakerName: null,
      decisionMakerTitle: null,
      decisionMakerEmail: null,
      decisionMakerPhone: null,
    };
  }
  const verified =
    record.decisionMakerStatus === "verified" ||
    (record.decisionMakerStatus !== "generic" && Boolean(record.contactName));
  return {
    email: resolved.directEmail ?? resolved.officeEmail,
    phone: resolved.phone,
    phoneHref: vendor?.phoneHref,
    decisionMakerName: verified ? record.contactName : null,
    decisionMakerTitle: verified ? record.contactRole : null,
    decisionMakerEmail: resolved.directEmail,
    decisionMakerPhone: record.phone,
  };
}

export function decisionMakerCardFromRecord(
  record: VendorDecisionMakerRecord | null | undefined,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref" | "displayName" | "name" | "slug"> | null,
  options?: { draftEmail?: string | null },
): DecisionMakerCardModel {
  const draftEmail = options?.draftEmail ?? null;
  const resolved = resolveOutreachChannel(vendor, record, { draftEmail });
  const fields = contactFieldsFromDecisionMaker(record, vendor, draftEmail);
  const model = resolveDecisionMaker(fields);
  // Prefer the shared resolver's email so card email matches the default To.
  // A draft mailbox must never render as "Email Not recorded".
  const email = resolved.directEmail ?? resolved.officeEmail;
  if (record?.decisionMakerStatus === "generic") {
    return {
      ...model,
      badge: "Generic company line",
      verified: false,
      name: null,
      title: null,
      email,
      phone: resolved.phone ?? model.phone,
      enrichNote: "Enrich owner contact",
      emailTypeBadge: resolved.readinessLabel,
      personalizationHook: record.personalizationHook ?? null,
    };
  }
  return {
    ...model,
    email: email ?? model.email,
    phone: resolved.phone ?? model.phone,
    emailTypeBadge: resolved.readinessLabel,
    personalizationHook: record?.personalizationHook ?? null,
  };
}

/**
 * Patrick's channel priority with private enrichment.
 * Delegates to resolveOutreachChannel so Focus and Vendors never diverge.
 */
export function defaultChannelFromDecisionMaker(
  record: VendorDecisionMakerRecord | null | undefined,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref" | "displayName" | "name" | "slug"> | null,
): OutreachChannel {
  if (!vendor && !record) {
    return defaultOutreachChannel({ email: null, phone: null });
  }
  return resolveOutreachChannel(vendor, record).channel;
}

export function upsertDecisionMakerRecords(
  existing: VendorDecisionMakerRecord[],
  incoming: VendorDecisionMakerRecord[],
): VendorDecisionMakerRecord[] {
  const map = new Map<string, VendorDecisionMakerRecord>();
  for (const record of existing) {
    map.set(recordMatchKey(record), record);
  }
  const now = new Date().toISOString();
  for (const record of incoming) {
    map.set(recordMatchKey(record), {
      ...record,
      updatedAt: record.updatedAt ?? now,
    });
  }
  return [...map.values()].sort((left, right) =>
    left.companyName.localeCompare(right.companyName),
  );
}

async function readBlobState(): Promise<VendorDecisionMakersState | null> {
  const outcome = await readPrivateBlobText(VENDOR_DECISION_MAKERS_BLOB_PATH);
  throwIfUnavailable(outcome);
  if (outcome.kind === "missing") return null;
  if (!outcome.text.trim()) return null;
  return parseVendorDecisionMakersPayload(JSON.parse(outcome.text) as unknown);
}

async function writeBlobState(state: VendorDecisionMakersState): Promise<void> {
  assertStorageWritable();
  await writePrivateBlobText(
    VENDOR_DECISION_MAKERS_BLOB_PATH,
    JSON.stringify(state),
  );
  invalidateBlobTextCache(VENDOR_DECISION_MAKERS_BLOB_PATH);
}

function memoryState(): VendorDecisionMakersState {
  if (!globalDecisionMakers.__naplesVendorDecisionMakers) {
    globalDecisionMakers.__naplesVendorDecisionMakers =
      emptyVendorDecisionMakersState();
  }
  return globalDecisionMakers.__naplesVendorDecisionMakers;
}

async function persist(
  state: VendorDecisionMakersState,
): Promise<VendorDecisionMakersState> {
  if (blobEnabled()) assertStorageWritable();
  globalDecisionMakers.__naplesVendorDecisionMakers = state;
  if (blobEnabled()) {
    await writeBlobState(state);
  }
  return state;
}

async function ready(): Promise<VendorDecisionMakersState> {
  if (!blobEnabled()) {
    return memoryState();
  }
  if (
    !getStorageAvailability().available &&
    !shouldRetryUnavailableBlobRead()
  ) {
    globalDecisionMakers.__naplesVendorDecisionMakers = undefined;
    const availability = getStorageAvailability();
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
    );
  }
  const remote = await readBlobState();
  if (remote) {
    globalDecisionMakers.__naplesVendorDecisionMakers = remote;
    return remote;
  }
  // Clean missing: ephemeral empty, never write-on-read, never warm-cache empty
  // as authoritative for a later put.
  return emptyVendorDecisionMakersState();
}

export async function listVendorDecisionMakers(): Promise<
  VendorDecisionMakerRecord[]
> {
  return (await ready()).records;
}

export async function loadVendorDecisionMakersState(): Promise<VendorDecisionMakersState> {
  return ready();
}

export function planVendorDecisionMakerImport(
  payload: unknown,
  vendors: Array<Pick<Vendor, "slug" | "name" | "displayName">>,
): DecisionMakerImportResult {
  if (!payloadHasDecisionMakerShape(payload)) {
    return {
      recognized: false,
      reason: "Unrecognized shape. Expected { records: [...] } or { vendors: [...] }.",
      parsedCount: 0,
      matched: 0,
      unmatched: 0,
      written: 0,
      unmatchedNames: [],
      records: [],
    };
  }

  const parsed = parseVendorDecisionMakersPayload(payload);
  if (parsed.records.length === 0) {
    return {
      recognized: true,
      reason: "Payload recognized but no usable decision-maker rows were found.",
      parsedCount: 0,
      matched: 0,
      unmatched: 0,
      written: 0,
      unmatchedNames: [],
      records: [],
    };
  }

  const { matched, unmatched } = matchDecisionMakersToVendors(
    parsed.records,
    vendors,
  );
  const records = matched.map((item) => item.record);
  return {
    recognized: true,
    reason:
      records.length === 0
        ? "No source rows matched a Studio vendor."
        : null,
    parsedCount: parsed.records.length,
    matched: matched.length,
    unmatched: unmatched.length,
    written: records.length,
    unmatchedNames: unmatched.map(
      (item) => item.studioDisplayName || item.companyName,
    ),
    records,
  };
}

export async function saveVendorDecisionMakers(
  payload: unknown,
  options?: { replace?: boolean },
): Promise<VendorDecisionMakersState> {
  const parsed = parseVendorDecisionMakersPayload(payload);
  const current = await ready();
  const records = options?.replace
    ? parsed.records
    : upsertDecisionMakerRecords(current.records, parsed.records);
  return persist({
    records,
    updatedAt: new Date().toISOString(),
  });
}

export async function importVendorDecisionMakers(
  payload: unknown,
  vendors: Array<Pick<Vendor, "slug" | "name" | "displayName">>,
  options?: { replace?: boolean },
): Promise<DecisionMakerImportResult & { updatedAt: string | null }> {
  const plan = planVendorDecisionMakerImport(payload, vendors);
  if (!plan.recognized || plan.written === 0) {
    return { ...plan, updatedAt: null };
  }
  const current = await ready();
  const records = options?.replace
    ? plan.records
    : upsertDecisionMakerRecords(current.records, plan.records);
  const state = await persist({
    records,
    updatedAt: new Date().toISOString(),
  });
  return {
    ...plan,
    written: plan.records.length,
    records: state.records,
    updatedAt: state.updatedAt,
  };
}

export function resetVendorDecisionMakersMemoryForTests(
  state?: VendorDecisionMakersState,
): void {
  globalDecisionMakers.__naplesVendorDecisionMakers =
    state ?? emptyVendorDecisionMakersState();
}

/** Observed Contact Readiness using private enrichment when present. */
export function buildContactReadinessWithEnrichment(
  vendors: Vendor[],
  records: VendorDecisionMakerRecord[] = [],
  draftEmailFor?: (vendor: Vendor) => string | null,
): {
  directEmailReady: number;
  officeEmailReady: number;
  phoneOnlyQuoReady: number;
  needsDecisionMaker: number;
  total: number;
  provenance: "Observed";
} {
  let directEmailReady = 0;
  let officeEmailReady = 0;
  let phoneOnlyQuoReady = 0;
  let needsDecisionMaker = 0;

  for (const vendor of vendors) {
    const enrichment = findDecisionMakerForVendor(records, vendor);
    const resolved = resolveOutreachChannel(vendor, enrichment, {
      draftEmail: draftEmailFor?.(vendor) ?? null,
    });
    if (resolved.readinessLabel === "Direct Email") directEmailReady += 1;
    else if (resolved.readinessLabel === "Office Email") officeEmailReady += 1;
    else if (resolved.phone) phoneOnlyQuoReady += 1;

    if (
      !enrichment ||
      enrichment.decisionMakerStatus === "generic" ||
      !enrichment.contactName
    ) {
      needsDecisionMaker += 1;
    }
  }

  return {
    directEmailReady,
    officeEmailReady,
    phoneOnlyQuoReady,
    needsDecisionMaker,
    total: vendors.length,
    provenance: "Observed",
  };
}

// Keep helper available for tests / diagnostics.
export const __testing = {
  vendorMatchKeys,
  FUZZY_THRESHOLD,
};
