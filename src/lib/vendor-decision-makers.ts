import { get, put } from "@vercel/blob";
import {
  defaultOutreachChannel,
  isPhoneLike,
  isValidEmail,
  resolveContact,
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

export type DecisionMakerEmailType = (typeof EMAIL_TYPES)[number];
export type DecisionMakerRecommendedChannel = (typeof RECOMMENDED_CHANNELS)[number];

/**
 * Private ops enrichment for founding outreach. Lives only in Vercel Blob
 * (`ops/vendor-decision-makers.json`, access: private). Never seed this into
 * the public GitHub catalog.
 */
export type VendorDecisionMakerRecord = {
  vendorSlug?: string;
  companyName: string;
  contactName: string | null;
  contactRole: string | null;
  email: string | null;
  emailType: DecisionMakerEmailType;
  phone: string | null;
  recommendedChannel: DecisionMakerRecommendedChannel;
  personalizationHook: string | null;
  sourceNote?: string | null;
  updatedAt?: string;
};

export type VendorDecisionMakersState = {
  records: VendorDecisionMakerRecord[];
  updatedAt: string | null;
};

const globalDecisionMakers = globalThis as typeof globalThis & {
  __naplesVendorDecisionMakers?: VendorDecisionMakersState;
};

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function trimOrNull(value: unknown): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : null;
}

export function normalizeCompanyKey(value: string | null | undefined): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(llc|inc|corp|co|company|of|the|naples)\b/g, " ")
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

export function normalizeVendorDecisionMakerRecord(
  raw: Partial<VendorDecisionMakerRecord> | Record<string, unknown> | null | undefined,
): VendorDecisionMakerRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const companyName =
    trimOrNull((raw as { companyName?: unknown }).companyName) ??
    trimOrNull((raw as { company?: unknown }).company) ??
    trimOrNull((raw as { vendorName?: unknown }).vendorName) ??
    trimOrNull((raw as { name?: unknown }).name);
  if (!companyName) return null;

  const vendorSlug =
    trimOrNull((raw as { vendorSlug?: unknown }).vendorSlug) ??
    trimOrNull((raw as { slug?: unknown }).slug) ??
    undefined;

  const contactName =
    trimOrNull((raw as { contactName?: unknown }).contactName) ??
    trimOrNull((raw as { decisionMakerName?: unknown }).decisionMakerName) ??
    trimOrNull((raw as { ownerName?: unknown }).ownerName) ??
    null;

  const contactRole =
    trimOrNull((raw as { contactRole?: unknown }).contactRole) ??
    trimOrNull((raw as { decisionMakerTitle?: unknown }).decisionMakerTitle) ??
    trimOrNull((raw as { role?: unknown }).role) ??
    trimOrNull((raw as { title?: unknown }).title) ??
    null;

  const emailRaw =
    trimOrNull((raw as { email?: unknown }).email) ??
    trimOrNull((raw as { decisionMakerEmail?: unknown }).decisionMakerEmail);
  const email = isValidEmail(emailRaw) ? emailRaw : null;

  const phoneRaw =
    trimOrNull((raw as { phone?: unknown }).phone) ??
    trimOrNull((raw as { decisionMakerPhone?: unknown }).decisionMakerPhone);
  const phone = isPhoneLike(phoneRaw) ? phoneRaw : null;

  const emailTypeRaw = String(
    (raw as { emailType?: unknown }).emailType ?? "",
  )
    .trim()
    .toLowerCase();
  let emailType: DecisionMakerEmailType;
  if (isDecisionMakerEmailType(emailTypeRaw)) {
    emailType = emailTypeRaw;
  } else if (!email) {
    emailType = "none";
  } else {
    emailType = "office";
  }
  if (emailType !== "none" && !email) {
    emailType = "none";
  }
  if (emailType === "none") {
    // Keep the typed "none" even if a stray email string failed validation.
  }

  const channelRaw = String(
    (raw as { recommendedChannel?: unknown }).recommendedChannel ??
      (raw as { channel?: unknown }).channel ??
      "",
  )
    .trim()
    .toLowerCase();
  let recommendedChannel: DecisionMakerRecommendedChannel;
  if (isDecisionMakerRecommendedChannel(channelRaw)) {
    recommendedChannel = channelRaw;
  } else if (emailType === "none") {
    recommendedChannel = "sms";
  } else {
    recommendedChannel = "email";
  }

  // Patrick's channel priority: email present => email; phone-only => sms/call.
  if (emailType !== "none" && email) {
    recommendedChannel = "email";
  } else if (emailType === "none") {
    recommendedChannel = recommendedChannel === "call" ? "call" : "sms";
  }

  const personalizationHook =
    trimOrNull((raw as { personalizationHook?: unknown }).personalizationHook) ??
    trimOrNull((raw as { hook?: unknown }).hook) ??
    null;

  const sourceNote =
    trimOrNull((raw as { sourceNote?: unknown }).sourceNote) ??
    trimOrNull((raw as { source?: unknown }).source) ??
    null;

  const updatedAt =
    trimOrNull((raw as { updatedAt?: unknown }).updatedAt) ?? undefined;

  const record: VendorDecisionMakerRecord = {
    companyName,
    contactName,
    contactRole,
    email: emailType === "none" ? null : email,
    emailType,
    phone,
    recommendedChannel,
    personalizationHook,
  };
  if (vendorSlug) record.vendorSlug = vendorSlug;
  if (sourceNote !== null) record.sourceNote = sourceNote;
  if (updatedAt) record.updatedAt = updatedAt;
  return record;
}

/**
 * Accept either `{ records: [...] }` or the native founding export
 * `{ vendors: [...] }` so ops can upload without reformatting.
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
  return `name:${normalizeCompanyKey(record.companyName)}`;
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

  const keys = new Set(
    [vendor.displayName, vendor.name, vendor.slug]
      .map((value) => normalizeCompanyKey(value))
      .filter(Boolean),
  );
  return (
    records.find((record) => keys.has(normalizeCompanyKey(record.companyName))) ??
    null
  );
}

export function emailTypeBadgeFor(
  record: VendorDecisionMakerRecord | null | undefined,
  fallbackEmail?: string | null,
): EmailTypeBadge {
  if (record) {
    if (record.emailType === "direct") return "Direct Email";
    if (record.emailType === "office") return "Office Email";
    return "Phone-only · Quo";
  }
  if (isValidEmail(fallbackEmail)) return "Office Email";
  return "Phone-only · Quo";
}

export function firstNameFromContact(contactName: string | null | undefined): string | null {
  const trimmed = trimOrNull(contactName);
  if (!trimmed) return null;
  const first = trimmed.split(/\s+/)[0]?.replace(/[^A-Za-z'.-]/g, "") ?? "";
  return first || null;
}

export function contactFieldsFromDecisionMaker(
  record: VendorDecisionMakerRecord | null | undefined,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref"> | null,
): ContactFields {
  if (!record) {
    return {
      email: vendor?.email,
      phone: vendor?.phone,
      phoneHref: vendor?.phoneHref,
      decisionMakerName: null,
      decisionMakerTitle: null,
      decisionMakerEmail: null,
      decisionMakerPhone: null,
    };
  }
  return {
    email: record.emailType === "none" ? null : record.email ?? vendor?.email,
    phone: record.phone ?? vendor?.phone,
    phoneHref: vendor?.phoneHref,
    decisionMakerName: record.contactName,
    decisionMakerTitle: record.contactRole,
    decisionMakerEmail: record.emailType === "direct" ? record.email : null,
    decisionMakerPhone: record.phone,
  };
}

export function decisionMakerCardFromRecord(
  record: VendorDecisionMakerRecord | null | undefined,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref"> | null,
): DecisionMakerCardModel {
  const fields = contactFieldsFromDecisionMaker(record, vendor);
  const model = resolveDecisionMaker(fields);
  return {
    ...model,
    emailTypeBadge: emailTypeBadgeFor(record, fields.email),
    personalizationHook: record?.personalizationHook ?? null,
  };
}

/**
 * Patrick's channel priority with private enrichment:
 * email (direct or office) => email; phone-only => sms or call.
 */
export function defaultChannelFromDecisionMaker(
  record: VendorDecisionMakerRecord | null | undefined,
  vendor?: Pick<Vendor, "email" | "phone" | "phoneHref"> | null,
): OutreachChannel {
  if (record) {
    if (record.emailType === "none" || !record.email) {
      return record.recommendedChannel === "call" ? "call" : "sms";
    }
    return "email";
  }
  return defaultOutreachChannel({
    email: vendor?.email,
    phone: vendor?.phone,
    phoneHref: vendor?.phoneHref,
  });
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
  const result = await get(VENDOR_DECISION_MAKERS_BLOB_PATH, {
    access: "private",
    useCache: false,
  });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const text = await new Response(result.stream).text();
  if (!text.trim()) return null;
  return parseVendorDecisionMakersPayload(JSON.parse(text) as unknown);
}

async function writeBlobState(state: VendorDecisionMakersState): Promise<void> {
  await put(VENDOR_DECISION_MAKERS_BLOB_PATH, JSON.stringify(state), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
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
  try {
    const remote = await readBlobState();
    if (remote) {
      globalDecisionMakers.__naplesVendorDecisionMakers = remote;
      return remote;
    }
    const empty = emptyVendorDecisionMakersState();
    globalDecisionMakers.__naplesVendorDecisionMakers = empty;
    return empty;
  } catch {
    return memoryState();
  }
}

export async function listVendorDecisionMakers(): Promise<
  VendorDecisionMakerRecord[]
> {
  return (await ready()).records;
}

export async function loadVendorDecisionMakersState(): Promise<VendorDecisionMakersState> {
  return ready();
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
    if (enrichment) {
      if (enrichment.emailType === "direct") directEmailReady += 1;
      else if (enrichment.emailType === "office") officeEmailReady += 1;
      else phoneOnlyQuoReady += 1;
      if (!enrichment.contactName) needsDecisionMaker += 1;
      continue;
    }
    const contact = resolveContact(vendor);
    if (contact.hasEmail) officeEmailReady += 1;
    else if (contact.hasPhone) phoneOnlyQuoReady += 1;
    needsDecisionMaker += 1;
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
