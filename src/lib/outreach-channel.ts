import { PUBLIC_CONCIERGE_PHONE, PUBLIC_CONCIERGE_PHONE_HREF } from "@/lib/public-contact";
import {
  FOUNDING_CLASS_DATE,
  daysUntilFoundingClass,
  todayIso,
} from "@/lib/studio-dates";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import type { AgentDeliverable, DeliverableChannel, Vendor } from "@/lib/types";

/** Studio outreach modes Patrick switches between in the Execution / Drafts drawers. */
export type OutreachChannel = "email" | "sms" | "call";

export const QUO_FROM_LABEL = `Quo ${PUBLIC_CONCIERGE_PHONE}`;
export const QUO_FROM_HREF = PUBLIC_CONCIERGE_PHONE_HREF;
/** @deprecated Prefer quoSmsStatusNote(); kept for string-search guards in tests. */
export const QUO_SMS_STATUS_NOTE = "Sending opens Jan 15";
/** Max SMS segments (GSM-7 160/153 or UCS-2 70/67). */
export const SMS_MAX_SEGMENTS = 2;
/** Soft char cap for the textarea (2 concatenated GSM-7 segments = 306). */
export const SMS_CHAR_LIMIT = 306;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const PHONE_DIGIT_RE = /\d/g;
/** Stale pre-Jan 15 deadline fragments that must never render in Studio. */
const STALE_JAN2_RE =
  /\(\s*Closes\s+Jan(?:uary)?\s*2(?:st|nd|rd|th)?,?\s*(?:202[6-7])?\s*\)|\bCloses\s+Jan(?:uary)?\s*2(?:st|nd|rd|th)?,?\s*(?:202[6-7])?\b|\bJan(?:uary)?\s*2(?:st|nd|rd|th)?,?\s*2027\b|\bJan(?:uary)?\s*2(?:st|nd|rd|th)?\b/gi;

const GSM7_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ ÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXTENDED = "^{}\\[~]|€";

export type ContactFields = {
  email?: string | null;
  phone?: string | null;
  phoneHref?: string | null;
  /** Optional recorded decision-maker fields (never fabricate). */
  decisionMakerName?: string | null;
  decisionMakerTitle?: string | null;
  decisionMakerEmail?: string | null;
  decisionMakerPhone?: string | null;
};

export type ResolvedContact = {
  email: string | null;
  phone: string | null;
  phoneHref: string | null;
  hasEmail: boolean;
  hasPhone: boolean;
  phoneOnly: boolean;
};

export type EmailTypeBadge = "Direct Email" | "Office Email" | "Phone-only · Quo";

export type DecisionMakerCardModel = {
  badge: "Verified decision maker" | "Generic company line";
  verified: boolean;
  name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  enrichNote: string | null;
  /** Private enrichment badge when a decision-maker record is present. */
  emailTypeBadge?: EmailTypeBadge | null;
  /** Channel the drawers open on, from the shared drawer resolver. */
  channel?: OutreachChannel;
  /** Replaces the badge when an operator-saved draft decides the channel. */
  savedDraftLabel?: string | null;
  personalizationHook?: string | null;
};

export type SmsMetrics = {
  chars: number;
  segments: number;
  encoding: "gsm7" | "ucs2";
  overLimit: boolean;
  label: string;
};

export type NormalizedDeliverable = AgentDeliverable & {
  channel: OutreachChannel;
};

function trimOrNull(value: string | null | undefined): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : null;
}

/** Strict email check: must contain @ and look like a mailbox, never a phone. */
export function isValidEmail(value: string | null | undefined): boolean {
  const trimmed = trimOrNull(value);
  if (!trimmed || !trimmed.includes("@")) return false;
  return EMAIL_RE.test(trimmed);
}

const DISPLAY_MAILBOX_RE = /<([^<>\s]+)>\s*$/;

/**
 * Bare mailbox, or a display-name recipient such as `Front Desk <desk@example.com>`.
 * Phone numbers and other non-mailboxes return null.
 */
export function emailRecipientAddress(
  value: string | null | undefined,
): string | null {
  const trimmed = trimOrNull(value);
  if (!trimmed) return null;
  if (isValidEmail(trimmed)) return trimmed;
  const display = trimmed.match(DISPLAY_MAILBOX_RE);
  const mailbox = display?.[1]?.trim() ?? "";
  return isValidEmail(mailbox) ? mailbox : null;
}

/** Phone-like values: enough digits, no @. */
export function isPhoneLike(value: string | null | undefined): boolean {
  const trimmed = trimOrNull(value);
  if (!trimmed || trimmed.includes("@")) return false;
  const digits = trimmed.match(PHONE_DIGIT_RE)?.join("") ?? "";
  return digits.length >= 7;
}

export function phoneDigitCount(value: string | null | undefined): number {
  return (String(value ?? "").match(PHONE_DIGIT_RE) ?? []).length;
}

export function resolveContact(fields: ContactFields): ResolvedContact {
  const email = isValidEmail(fields.email) ? trimOrNull(fields.email) : null;
  const phone = isPhoneLike(fields.phone) ? trimOrNull(fields.phone) : null;
  const phoneHref = trimOrNull(fields.phoneHref);
  const hasEmail = Boolean(email);
  const hasPhone = Boolean(phone) || isPhoneLike(phoneHref);
  return {
    email,
    phone,
    phoneHref,
    hasEmail,
    hasPhone,
    phoneOnly: hasPhone && !hasEmail,
  };
}

/**
 * Patrick's exact default channel rule:
 * real email -> email; phone-only -> sms. Never default phone-only to email.
 */
export function defaultOutreachChannel(fields: ContactFields): OutreachChannel {
  const contact = resolveContact(fields);
  if (contact.hasEmail) return "email";
  if (contact.hasPhone) return "sms";
  return "email";
}

/** Map legacy `sms_call` and any persisted channel onto the clean 3-way switcher. */
export function normalizeOutreachChannel(
  channel: DeliverableChannel | OutreachChannel | string | null | undefined,
  to?: string | null,
): OutreachChannel {
  const raw = String(channel ?? "").trim().toLowerCase();
  if (raw === "call" || raw === "phone_call" || raw === "phone") return "call";
  if (raw === "sms" || raw === "sms_call" || raw === "text") return "sms";
  if (raw === "email") {
    // Never keep a phone number typed as email.
    if (isPhoneLike(to) && !isValidEmail(to)) return "sms";
    return "email";
  }
  if (isPhoneLike(to) && !isValidEmail(to)) return "sms";
  if (isValidEmail(to)) return "email";
  return "email";
}

/** Hard suppression: blocks Studio call / SMS / email channel actions. */
export function vendorOutreachSuppressed(
  vendor: Pick<Vendor, "doNotContact"> | null | undefined,
): boolean {
  return vendor?.doNotContact === true;
}

export function channelSupportsSubject(channel: OutreachChannel): boolean {
  return channel === "email";
}

export function channelCtaLabel(channel: OutreachChannel): string {
  if (channel === "email") return "Save to HEY Drafts";
  if (channel === "sms") return "Approve Quo SMS Draft";
  return "Log Call Outcome";
}

export function channelSecondaryCtaLabel(channel: OutreachChannel): string | null {
  if (channel === "sms") return "Queue for Quo SMS";
  if (channel === "call") return "Open in Quo";
  return null;
}

function isGsm7Char(char: string): boolean {
  return GSM7_BASIC.includes(char) || GSM7_EXTENDED.includes(char);
}

export function smsEncoding(body: string): "gsm7" | "ucs2" {
  for (const char of body) {
    if (!isGsm7Char(char)) return "ucs2";
  }
  return "gsm7";
}

function gsm7SeptetLength(body: string): number {
  let length = 0;
  for (const char of body) {
    if (GSM7_EXTENDED.includes(char)) length += 2;
    else length += 1;
  }
  return length;
}

/** Accurate SMS segment count for GSM-7 / UCS-2, including concatenated segments. */
export function countSmsSegments(body: string): SmsMetrics {
  const encoding = smsEncoding(body);
  // Display char count uses visible code points; segment math uses encoding units.
  const displayChars = [...body].length;
  let units = 0;
  let segments = 0;
  if (encoding === "gsm7") {
    units = gsm7SeptetLength(body);
    segments = units === 0 ? 0 : units <= 160 ? 1 : Math.ceil(units / 153);
  } else {
    // UCS-2 counts UTF-16 code units (emoji = 2).
    units = body.length;
    segments = units === 0 ? 0 : units <= 70 ? 1 : Math.ceil(units / 67);
  }
  return {
    chars: displayChars,
    segments,
    encoding,
    overLimit: segments > SMS_MAX_SEGMENTS,
    label: `${displayChars} chars · ${segments} SMS segment${segments === 1 ? "" : "s"}`,
  };
}

/**
 * Neutral pre-send status for Quo SMS drawers. Dynamic off the Founding Class
 * date so the label disappears once outreach is open.
 */
export function quoSmsStatusNote(today: string = todayIso()): string | null {
  if (daysUntilFoundingClass(today) <= 0) return null;
  const [, month, day] = FOUNDING_CLASS_DATE.split("-");
  const monthIndex = Number(month) - 1;
  const monthLabel = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][monthIndex] ?? "Jan";
  return `Sending opens ${monthLabel} ${Number(day)}`;
}

export function stripEmDashes(value: string): string {
  return value.replace(/\u2014/g, "-").replace(/&mdash;/gi, "-");
}

/**
 * Runtime sanitizer for persisted Blob drafts / seeds that still mention the
 * stale Jan 2 deadline. Replaces with Founding Class / Jan 15 window phrasing.
 */
export function sanitizeStaleDeadlineCopy(value: string): string {
  if (!value) return value;
  let next = value;
  next = next.replace(
    /\(\s*Closes\s+Jan(?:uary)?\s*2(?:st|nd|rd|th)?,?\s*(?:202[6-7])?\s*\)/gi,
    "(Founding Class opens Jan 15)",
  );
  next = next.replace(
    /\bCloses\s+Jan(?:uary)?\s*2(?:st|nd|rd|th)?,?\s*(?:202[6-7])?\b/gi,
    "Founding Class opens Jan 15",
  );
  next = next.replace(/\bJan(?:uary)?\s*2(?:st|nd|rd|th)?,?\s*2027\b/gi, "Jan 15, 2027");
  // Bare "Jan 2" deadline fragments (after more specific replacements).
  next = next.replace(/\bJan(?:uary)?\s*2(?:st|nd|rd|th)?\b/gi, "Jan 15");
  return stripEmDashes(next);
}

export function containsStaleJan2(value: string | null | undefined): boolean {
  if (!value) return false;
  STALE_JAN2_RE.lastIndex = 0;
  return STALE_JAN2_RE.test(value);
}

/**
 * Normalize a persisted deliverable so phone numbers are never typed as email,
 * subjects are cleared for SMS/Call, and stale Jan 2 copy is purged.
 */
export function normalizeOutreachDeliverable(
  deliverable: Partial<AgentDeliverable> | null | undefined,
  contact?: ContactFields,
): NormalizedDeliverable {
  const toRaw = trimOrNull(deliverable?.to) ?? "";
  const inferredTo =
    toRaw ||
    (contact
      ? resolveContact(contact).email ?? resolveContact(contact).phone ?? ""
      : "");
  const channel = normalizeOutreachChannel(
    deliverable?.channel ?? (contact ? defaultOutreachChannel(contact) : "email"),
    inferredTo || toRaw,
  );

  let to = inferredTo || toRaw;
  if (channel === "email") {
    // Never put a phone number in an email To field.
    if (isPhoneLike(to) && !isValidEmail(to)) {
      to = contact && isValidEmail(contact.email) ? String(contact.email).trim() : "";
    }
  } else if (isValidEmail(to) && contact && isPhoneLike(contact.phone)) {
    to = String(contact.phone).trim();
  } else if (!to && contact && isPhoneLike(contact.phone)) {
    to = String(contact.phone).trim();
  }

  const subject =
    channel === "email"
      ? sanitizeStaleDeadlineCopy(deliverable?.subject ?? "")
      : "";
  const body = sanitizeStaleDeadlineCopy(deliverable?.body ?? "");

  return {
    channel,
    to,
    subject,
    body,
    checkoutLinks: deliverable?.checkoutLinks,
    heyDraftUrl: deliverable?.heyDraftUrl ?? null,
    heyDraftId: deliverable?.heyDraftId ?? null,
    operatorSaved: deliverable?.operatorSaved === true || undefined,
    updatedAt: deliverable?.updatedAt,
  };
}

export function resolveDecisionMaker(fields: ContactFields): DecisionMakerCardModel {
  const name = trimOrNull(fields.decisionMakerName);
  const title = trimOrNull(fields.decisionMakerTitle);
  const directEmail = isValidEmail(fields.decisionMakerEmail)
    ? trimOrNull(fields.decisionMakerEmail)
    : null;
  const directPhone = isPhoneLike(fields.decisionMakerPhone)
    ? trimOrNull(fields.decisionMakerPhone)
    : null;
  const company = resolveContact(fields);

  if (name) {
    return {
      badge: "Verified decision maker",
      verified: true,
      name,
      title,
      email: directEmail ?? company.email,
      phone: directPhone ?? company.phone,
      enrichNote: null,
      emailTypeBadge: null,
      personalizationHook: null,
    };
  }

  return {
    badge: "Generic company line",
    verified: false,
    name: null,
    title: null,
    email: company.email,
    phone: company.phone,
    enrichNote: "Enrich owner contact",
    emailTypeBadge: company.hasEmail ? "Office Email" : company.hasPhone ? "Phone-only · Quo" : null,
    personalizationHook: null,
  };
}

export function decisionMakerFromVendor(vendor: Vendor): DecisionMakerCardModel {
  return resolveDecisionMaker({
    email: vendor.email,
    phone: vendor.phone,
    phoneHref: vendor.phoneHref,
    decisionMakerName: vendor.decisionMakerName,
    decisionMakerTitle: vendor.decisionMakerTitle,
    decisionMakerEmail: vendor.decisionMakerEmail,
    decisionMakerPhone: vendor.decisionMakerPhone,
  });
}

export type ContactReadinessSummary = {
  directEmailReady: number;
  officeEmailReady: number;
  phoneOnlyQuoReady: number;
  needsDecisionMaker: number;
  total: number;
  provenance: "Observed";
};

/** Observed contact readiness counts for the Focus Pipeline Distribution card. */
export function buildContactReadiness(vendors: Vendor[]): ContactReadinessSummary {
  const directEmailReady = 0;
  let officeEmailReady = 0;
  let phoneOnlyQuoReady = 0;
  let needsDecisionMaker = 0;
  for (const vendor of vendors) {
    const contact = resolveContact(vendor);
    const dm = decisionMakerFromVendor(vendor);
    // Without private enrichment, a company email counts as office-ready.
    if (contact.hasEmail) officeEmailReady += 1;
    else if (contact.hasPhone) phoneOnlyQuoReady += 1;
    if (!dm.verified) needsDecisionMaker += 1;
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

/** Split comma-separated FL license strings into individual display pills. */
export function splitLicenseNumbers(license: string | null | undefined): string[] {
  const raw = trimOrNull(license);
  if (!raw) return [];
  return raw
    .split(/[,;|/]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part.toUpperCase().startsWith("FL ") ? part : `FL ${part}`));
}

export function profileUrlFor(vendor: Pick<Vendor, "slug">): string {
  return `https://napleslist.com/services/${vendor.slug}`;
}

/**
 * Concise SMS-ready founding copy. Enforced to <= 2 SMS segments
 * (GSM-7 160/153 rules; UCS-2 if non-GSM chars). Zero em dashes.
 */
export function buildQuoSmsDraft(vendor: Pick<Vendor, "displayName" | "category" | "slug">): string {
  const shortName =
    vendor.displayName.length > 28
      ? `${vendor.displayName.slice(0, 25).trim()}...`
      : vendor.displayName;
  const candidates = [
    `Patrick, Naples List. ${shortName} is live: ${profileUrlFor(vendor)}. Founding Preferred $99/mo opens Jan 15. Hold a seat?`,
    `Patrick, Naples List. ${shortName} is live on napleslist.com. Founding Preferred $99/mo opens Jan 15. Hold a seat?`,
    `Patrick, Naples List. ${shortName}: founding Preferred $99/mo opens Jan 15. Reply to hold a seat.`,
  ];
  for (const candidate of candidates) {
    const body = stripEmDashes(candidate);
    if (countSmsSegments(body).segments <= SMS_MAX_SEGMENTS) return body;
  }
  const fallback = stripEmDashes(
    `Patrick, Naples List. Founding Preferred $99/mo opens Jan 15. Hold a seat for ${shortName}?`,
  );
  let trimmed = fallback;
  while (
    trimmed.length > 40 &&
    countSmsSegments(trimmed).segments > SMS_MAX_SEGMENTS
  ) {
    trimmed = trimmed.slice(0, Math.max(40, trimmed.length - 12)).trim();
  }
  return trimmed;
}

/** Tight 3-bullet call script / opener for Quo Call mode. */
export function buildQuoCallScript(vendor: Pick<Vendor, "displayName" | "category" | "slug">): string {
  return stripEmDashes(
    [
      `• Opener: Hi, this is Patrick with Naples List. We keep a short curated ${vendor.category} list for Naples homeowners who do not shop on price.`,
      `• Seat: ${vendor.displayName} is already live at napleslist.com/services/${vendor.slug}. Founding Preferred is $99/mo, capped at 3 per trade, opening Jan 15.`,
      `• Close: I can send the Roman laurel badge kit and hold a seat through Jan 31 if you want to look before deciding.`,
    ].join("\n"),
  );
}

export type FoundingEmailOptions = {
  /** First name for office/direct email greetings (e.g. "Carlos"). */
  greetFirstName?: string | null;
  /** Override To: when private enrichment supplies a mailbox. */
  toEmail?: string | null;
};

export function buildFoundingEmailFields(
  vendor: Pick<Vendor, "displayName" | "category" | "slug" | "email">,
  options?: FoundingEmailOptions,
): {
  from: string;
  to: string;
  subject: string;
  body: string;
} {
  const subject = sanitizeStaleDeadlineCopy(
    `A quieter way for ${vendor.displayName} to reach Naples homeowners`,
  );
  const greetingName = trimOrNull(options?.greetFirstName);
  const opener = greetingName ? `Hi ${greetingName},` : `${vendor.displayName},`;
  const body = sanitizeStaleDeadlineCopy(
    `${opener}

Naples List is the locals' guide for homeowners who do not shop on price. We do not auction leads, and we do not run a race to the bottom.

Your public profile is already live:
${profileUrlFor(vendor)}

We are opening a small number of founding seats in ${vendor.category}: one Exclusive Category Anchor, and no more than three Preferred Vendors. Founding Preferred is $99/mo, locked for 12 months. The Founding Class window opens Jan 15.

If you want the seat, reply and we will send the Roman laurel badge kit and the first month's placement.

Patrick
Naples List`,
  );
  const toOverride = isValidEmail(options?.toEmail) ? trimOrNull(options?.toEmail) : null;
  return {
    from: STUDIO_FOUNDER_FROM,
    to: toOverride ?? (isValidEmail(vendor.email) ? String(vendor.email).trim() : ""),
    subject,
    body,
  };
}

export type ChannelDraftOptions = FoundingEmailOptions & {
  phoneOverride?: string | null;
};

export function buildChannelDraft(
  channel: OutreachChannel,
  vendor: Vendor,
  options?: ChannelDraftOptions,
): { to: string; subject: string; body: string; from: string } {
  const contact = resolveContact({
    email: options?.toEmail ?? vendor.email,
    phone: options?.phoneOverride ?? vendor.phone,
    phoneHref: vendor.phoneHref,
  });
  if (channel === "email") {
    return buildFoundingEmailFields(vendor, options);
  }
  if (channel === "sms") {
    return {
      from: QUO_FROM_LABEL,
      to: contact.phone ?? "",
      subject: "",
      body: buildQuoSmsDraft(vendor),
    };
  }
  return {
    from: QUO_FROM_LABEL,
    to: contact.phone ?? "",
    subject: "",
    body: buildQuoCallScript(vendor),
  };
}

/** Persistable channel value for APIs (drops legacy sms_call). */
export function toDeliverableChannel(channel: OutreachChannel): DeliverableChannel {
  return channel;
}
