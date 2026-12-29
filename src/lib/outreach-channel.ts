import { PUBLIC_CONCIERGE_PHONE } from "@/lib/public-contact";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import type { AgentDeliverable, DeliverableChannel, ExceptionItem, Vendor } from "@/lib/types";

/** Studio outreach modes in the Focus Execution drawer and the Vendors Drafts tab. */
export type OutreachChannel = "email" | "sms" | "call";

export const OUTREACH_CHANNELS: ReadonlyArray<{ id: OutreachChannel; label: string }> = [
  { id: "email", label: "Email" },
  { id: "sms", label: "Quo SMS" },
  { id: "call", label: "Quo Call" },
];

export const QUO_FROM_LABEL = `Quo ${PUBLIC_CONCIERGE_PHONE}`;
export const QUO_SMS_STATUS_NOTE = "A2P 10DLC unlocks Jan 4 · Outreach opens Jan 15";
export const SMS_CHAR_LIMIT = 320;

const EMAIL_RE = /^[^\s@<>(),;:]+@[^\s@<>(),;:]+\.[a-z]{2,}$/i;

const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const GSM7_EXTENDED = new Set("^{}\\[~]|€\f");

export type ContactFields = {
  email?: string | null;
  phone?: string | null;
  phoneHref?: string | null;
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

export type DecisionMakerCardModel = {
  badge: "Verified decision maker" | "Generic company line";
  verified: boolean;
  name: string | null;
  title: string | null;
  /** Person-level contact only. Never filled from the general company line. */
  directEmail: string | null;
  directPhone: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  source: string | null;
  enrichNote: string | null;
};

export type SmsMetrics = {
  chars: number;
  segments: number;
  encoding: "gsm7" | "ucs2";
  overLimit: boolean;
  label: string;
};

export type NormalizedDeliverable = AgentDeliverable & { channel: OutreachChannel };

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

/** Strict email check: requires an @ mailbox shape. */
export function isValidEmail(value: string | null | undefined): boolean {
  const trimmed = clean(value);
  return Boolean(trimmed && trimmed.includes("@") && EMAIL_RE.test(trimmed));
}

/**
 * Recipients an existing draft may carry: one address, "Name <a@b.com>",
 * or a comma-separated list of either.
 */
export function isEmailRecipient(value: string | null | undefined): boolean {
  const trimmed = clean(value);
  if (!trimmed) return false;
  if (isValidEmail(trimmed)) return true;
  return trimmed.split(/[;,]\s*(?![^<]*>)/).every((part) => {
    const entry = part.trim();
    const named = entry.match(/^[^<>@]*<([^<>]+)>$/);
    return isValidEmail(named ? named[1] : entry);
  });
}

export function phoneDigitCount(value: string | null | undefined): number {
  return String(value ?? "").replace(/\D/g, "").length;
}

/** Phone-shaped value: no @, 7 to 15 digits, and only phone punctuation. */
export function isPhoneLike(value: string | null | undefined): boolean {
  const trimmed = clean(value)?.replace(/^tel:/i, "");
  if (!trimmed || trimmed.includes("@")) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  if (!/^\+?[\d\s().\-]+(?:\s*(?:x|ext\.?|extension)\s*\d{1,6})?$/i.test(trimmed)) return false;
  const digits = phoneDigitCount(trimmed.replace(/\s*(?:x|ext\.?|extension)\s*\d+$/i, ""));
  return digits >= 7 && digits <= 15;
}

export function toTelHref(value: string | null | undefined): string | null {
  if (!isPhoneLike(value)) return null;
  const raw = String(value).trim().replace(/^tel:/i, "");
  const digits = raw.replace(/\s*(?:x|ext\.?|extension)\s*\d+$/i, "").replace(/\D/g, "");
  if (raw.startsWith("+")) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `tel:+${digits}`;
  return `tel:${digits}`;
}

/**
 * Resolves the best recorded outreach contact. A decision maker's direct
 * contact wins over the company line. Vanity numbers such as 888-COLD-AIR
 * count as a phone when their recorded tel: link is dialable.
 */
export function resolveContact(fields: ContactFields): ResolvedContact {
  const email =
    [fields.decisionMakerEmail, fields.email].map(clean).find((v) => isValidEmail(v)) ?? null;

  let phone: string | null = null;
  let phoneHref: string | null = null;
  const direct = clean(fields.decisionMakerPhone);
  const company = clean(fields.phone);
  const companyHref = /^tel:/i.test(clean(fields.phoneHref) ?? "") ? toTelHref(fields.phoneHref) : null;
  if (direct && isPhoneLike(direct)) {
    phone = direct;
    phoneHref = isPhoneLike(company) && toTelHref(company) === toTelHref(direct) && companyHref ? companyHref : toTelHref(direct);
  } else if (company && isPhoneLike(company)) {
    phone = company;
    phoneHref = companyHref ?? toTelHref(company);
  } else if (companyHref) {
    phone = company && !company.includes("@") ? company : companyHref.slice(4);
    phoneHref = companyHref;
  }

  const hasEmail = Boolean(email);
  const hasPhone = Boolean(phone);
  return { email, phone, phoneHref, hasEmail, hasPhone, phoneOnly: hasPhone && !hasEmail };
}

/** Email only when a real email address exists. Everything else opens on Quo SMS. */
export function defaultOutreachChannel(fields: ContactFields): OutreachChannel {
  return resolveContact(fields).hasEmail ? "email" : "sms";
}

/** Maps legacy `sms_call` and keeps phone recipients off the email channel. */
export function normalizeOutreachChannel(
  channel: DeliverableChannel | string | null | undefined,
  to?: string | null,
): OutreachChannel {
  const raw = String(channel ?? "").trim().toLowerCase();
  if (raw === "call" || raw === "phone_call" || raw === "phone") return "call";
  if (raw === "sms" || raw === "sms_call" || raw === "text") return "sms";
  return isPhoneLike(to) ? "sms" : "email";
}

export function channelSupportsSubject(channel: OutreachChannel): boolean {
  return channel === "email";
}

export function channelCtaLabel(channel: OutreachChannel, surface: "focus" | "vendor" = "focus"): string {
  if (channel === "email") return "Save to HEY Drafts";
  if (channel === "sms") return surface === "focus" ? "Approve Quo SMS Draft" : "Queue for Quo SMS";
  return "Log Call Outcome";
}

/* ---------- Deadline sanitizer ---------- */

// Early January (1st to 14th), excluding historical or later years such as 2008.
const EARLY_JAN =
  String.raw`(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\s+)?(?:(?:jan(?:uary)?\.?[ \u00a0]*0?(?:1[0-4]|[1-9])(?:st|nd|rd|th)?\b(?:,?[ \u00a0]*(?:2026|2027)\b)?)(?!,?[ \u00a0]*(?:19|20)\d\d)|2027-01-(?:0[1-9]|1[0-4])\b|0?1/0?(?:1[0-4]|[1-9])/(?:20)?27\b)`;
const JAN_TWO =
  String.raw`\b(?:jan(?:uary)?\.?[ \u00a0]*0?2(?:nd)?\b(?:,?[ \u00a0]*2027\b)?(?!,?[ \u00a0]*(?:19|20)\d\d)|2027-01-02\b)`;
const CLOSING =
  String.raw`\b(?:clos(?:e|es|ing|ed)|ends?|ending|expir(?:e|es|ing)|deadline(?:\s+is)?|due|lock(?:s|ing)?|wraps?(?:\s+up)?|until|till|through|thru|before)`;

function withCase(match: string, replacement: string): string {
  const index = match.search(/jan|2027|\d/i);
  return index >= 0 && match[index] === "j" ? replacement.toLowerCase() : replacement;
}

/** Rewrites outreach deadlines that fall before the Jan 15, 2027 launch. */
export function sanitizeStaleDeadlineCopy(value: string): string {
  if (!value) return value;
  let next = String(value);
  // "(Closes ...)", "(Deadline: ...)"
  next = next.replace(
    new RegExp(String.raw`([\[(])\s*${CLOSING}[\s:]*(?:on\s+)?${EARLY_JAN}\s*[\])]`, "gi"),
    (_, open: string) => `${open}Founding Class opens Jan 15${open === "[" ? "]" : ")"}`,
  );
  // "seats close on ...", "expires ...", "deadline: ..."
  next = next.replace(
    new RegExp(
      String.raw`\b(clos(?:e|es|ing)|ends?|ending|expir(?:e|es|ing)|wraps?(?:\s+up)?)(\s+(?:on\s+)?)?${EARLY_JAN}`,
      "gi",
    ),
    (_m, verb: string) => {
      const word = verb.toLowerCase();
      if (verb[0] !== verb[0]?.toLowerCase()) return "Founding Class opens Jan 15";
      return `${word} Jan 31`;
    },
  );
  next = next.replace(
    new RegExp(String.raw`\b(deadline)(\s+is\s+|\s*:\s*|\s+(?:of\s+)?)${EARLY_JAN}`, "gi"),
    (_m, word: string, sep: string) => `${word}${sep}Jan 31`,
  );
  next = next.replace(
    new RegExp(String.raw`(${EARLY_JAN})\s+(deadline|cutoff|cut-off)\b`, "gi"),
    (_m, _d, noun: string) => `Jan 31 ${noun}`,
  );
  // "by ...", "before ...", "until ..."
  next = next.replace(
    new RegExp(String.raw`\b(by|before|until|till|through|thru|no later than)(\s+)${EARLY_JAN}`, "gi"),
    (match, prep: string, space: string, offset: number, whole: string) => {
      const lead = whole.slice(Math.max(0, offset - 40), offset);
      // Keep Patrick's own travel window.
      if (/traveling|travelling|out of town|away|sedona|in the office/i.test(lead) && !containsStaleJan2(match)) return match;
      return `${prep}${space}Jan 31`;
    },
  );
  // "opens ...", "launching ..."
  next = next.replace(
    new RegExp(
      String.raw`\b(opens?|opening|starts?|starting|begins?|beginning|launch(?:es|ing)?|kicks? off)(\s+(?:on\s+)?)${EARLY_JAN}`,
      "gi",
    ),
    (_m, verb: string, space: string) => `${verb}${space}Jan 15`,
  );
  next = next.replace(new RegExp(JAN_TWO, "gi"), (match) =>
    match.startsWith("2027") ? "2027-01-15" : withCase(match, "Jan 15"),
  );
  return next;
}

export function containsStaleJan2(value: string | null | undefined): boolean {
  return Boolean(value) && new RegExp(JAN_TWO, "i").test(String(value));
}

export function stripEmDashes(value: string): string {
  return value.replace(/\s*(?:[\u2014]|&mdash;|&#8212;)\s*/gi, ", ");
}

/** Cleans outreach copy: stale deadlines and em dashes. */
export function cleanOutreachCopy(value: string | null | undefined): string {
  return stripEmDashes(sanitizeStaleDeadlineCopy(String(value ?? "")));
}

/** Editorial copy may cite real early January dates, so only stale deadline copy goes. */
function cleanEditorialCopy(value: string | null | undefined): string {
  const text = String(value ?? "");
  return containsStaleJan2(text) ? cleanOutreachCopy(text) : stripEmDashes(text);
}

/* ---------- SMS counting ---------- */

export function smsEncoding(body: string): "gsm7" | "ucs2" {
  for (const char of body) {
    if (!GSM7_BASIC.has(char) && !GSM7_EXTENDED.has(char)) return "ucs2";
  }
  return "gsm7";
}

/** GSM-7: 160 single / 153 per part. UCS-2: 70 single / 67 per part, in UTF-16 units. */
export function countSmsSegments(body: string): SmsMetrics {
  const encoding = smsEncoding(body);
  const chars = [...body].length;
  let segments = 0;
  if (encoding === "gsm7") {
    let units = 0;
    for (const char of body) units += GSM7_EXTENDED.has(char) ? 2 : 1;
    segments = units === 0 ? 0 : units <= 160 ? 1 : Math.ceil(units / 153);
  } else {
    const units = body.length;
    segments = units <= 70 ? 1 : Math.ceil(units / 67);
  }
  return {
    chars,
    segments,
    encoding,
    overLimit: chars > SMS_CHAR_LIMIT,
    label: `${chars} char${chars === 1 ? "" : "s"} · ${segments} SMS segment${segments === 1 ? "" : "s"}`,
  };
}

function toSmsSafe(value: string): string {
  return cleanOutreachCopy(value)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2012]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00a0/g, " ");
}

function looksLikeEmail(body: string): boolean {
  return /\n\s*\n/.test(body.trim()) || /^\s*(?:subject|from|to):/im.test(body);
}

/** Condenses longer copy into whole sentences that fit one SMS draft. */
export function condenseForSms(body: string): string {
  const flat = toSmsSafe(body)
    .replace(/^\s*(?:subject|from|to):.*$/gim, "")
    .replace(/\n+\s*(?:thanks|best|cheers|regards|talk soon|patrick)[,.!]?\s*(?:\n.*)*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (flat.length <= SMS_CHAR_LIMIT) return flat;
  let out = "";
  for (const sentence of flat.match(/.+?(?:[.!?]+(?=\s|$)|$)/g) ?? [flat]) {
    const next = out ? `${out} ${sentence.trim()}` : sentence.trim();
    if (next.length > SMS_CHAR_LIMIT) break;
    out = next;
  }
  if (out) return out;
  const cut = flat.slice(0, SMS_CHAR_LIMIT - 3);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 1))}...`;
}

/* ---------- Generated copy ---------- */

export type CopyVendor = Pick<Vendor, "displayName" | "category" | "slug">;

function tradeLabel(category: string | null | undefined): string {
  const trade = clean(category) ?? "home services";
  return trade
    .split(" ")
    .map((word) => (/^[A-Z]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(" ");
}

/** Drops a legal-name aside such as "Hansen Painting (Hansen Painting Inc.)". */
function shortName(value: string): string {
  return value.replace(/\s*\([^)]*\)\s*$/, "").trim() || value;
}

function greeting(name?: string | null): string {
  const first = clean(name)?.split(/\s+/)[0];
  return first ? `Hi ${first}, ` : "Hi, ";
}

/** Shared source for the Studio founding email. */
export function foundingEmailParts(vendor: CopyVendor): { subject: string; body: string } {
  return {
    subject: `A quieter way for ${vendor.displayName} to reach Naples homeowners`,
    body: `${vendor.displayName},

Naples List is the locals' guide for homeowners who do not shop on price. We do not auction leads, and we do not run a race to the bottom.

Your public profile is already live:
https://napleslist.com/services/${vendor.slug}

Our Founding Class opens Jan 15 with a small number of founding seats in ${vendor.category}: one Exclusive Category Anchor, and no more than three Preferred Vendors. Founding Preferred is $99/mo, locked for 12 months.

If you want the seat, reply and we will send the Roman laurel badge kit and the first month's placement.

Patrick
Naples List`,
  };
}

export function buildQuoSmsDraft(vendor: CopyVendor, firstName?: string | null): string {
  const hi = greeting(firstName);
  const business = shortName(vendor.displayName);
  const trade = tradeLabel(vendor.category);
  const url = `napleslist.com/services/${vendor.slug}`;
  const candidates = [
    `${hi}Patrick with Naples List. ${business} is already listed on our ${trade} page: ${url}. Our Founding Class opens Jan 15 with a few $99/mo Preferred seats. Can I send you the details?`,
    `${hi}Patrick with Naples List. ${business} is listed here: ${url}. Our Founding Class opens Jan 15 with a few $99/mo seats. Can I send details?`,
    `${hi}Patrick with Naples List. ${business} is listed on Naples List. Our Founding Class opens Jan 15 with a few $99/mo seats. Can I send details?`,
    `Hi, Patrick with Naples List. Your business is listed on Naples List, and our Founding Class opens Jan 15 with a few $99/mo seats. Can I send details?`,
  ].map(toSmsSafe);
  return candidates.find((item) => item.length <= SMS_CHAR_LIMIT) ?? candidates[candidates.length - 1]!;
}

const TRADE_HOOKS: Array<[RegExp, string]> = [
  [/duct|dryer/i, "homeowners who want their ducts and dryer vents cleaned properly"],
  [/hvac|air condition|cooling|heating/i, "homeowners looking for an AC company they can keep calling"],
  [/plumb/i, "homeowners who need a plumber they trust in an emergency"],
  [/paint/i, "homeowners planning interior or exterior painting"],
  [/pool/i, "homeowners who want steady, reliable pool care"],
  [/paver|stone|countertop|hardscape/i, "homeowners planning a surface upgrade at home"],
  [/electric/i, "homeowners who want a licensed electrician they trust"],
  [/clean/i, "seasonal and year-round homeowners who want a cleaner they can rely on"],
  [/roof|shutter|impact|window/i, "homeowners getting their house ready before storm season"],
  [/water|mold|restoration/i, "homeowners who need fast, careful help after water damage"],
  [/remodel/i, "homeowners planning a serious remodel"],
  [/lawn|landscap|tree/i, "homeowners who take pride in their yard"],
  [/detail|ceramic/i, "Naples owners who care about how their car is kept"],
  [/home watch/i, "seasonal homeowners who need someone checking the house while they are away"],
  [/pest/i, "homeowners who want a dependable pest plan"],
];

export function callOpenerHook(category: string | null | undefined): string {
  return TRADE_HOOKS.find(([pattern]) => pattern.test(category ?? ""))?.[1] ??
    `homeowners looking for a ${tradeLabel(category)} pro they trust`;
}

export function buildQuoCallBullets(vendor: CopyVendor, name?: string | null): string[] {
  const trade = tradeLabel(vendor.category);
  return [
    `Opener: ${greeting(name)}this is Patrick with Naples List. We connect local pros with ${callOpenerHook(vendor.category)}, with no lead auctions.`,
    `Why ${shortName(vendor.displayName)}: you're already listed on our ${trade} page. Our Founding Class opens Jan 15 with a few $99/mo Preferred seats and one Anchor seat for the trade.`,
    `Ask: Would you be open to me sending your live profile and the seat details so you can look before deciding?`,
  ].map(cleanOutreachCopy);
}

export function buildQuoCallScript(vendor: CopyVendor, name?: string | null): string {
  return buildQuoCallBullets(vendor, name).map((line) => `• ${line}`).join("\n");
}

export function parseCallBullets(body: string): string[] {
  return body
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[•*\-]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

/* ---------- Persisted deliverables ---------- */

export type DraftContext = ContactFields & {
  name?: string | null;
  displayName?: string | null;
  category?: string | null;
  slug?: string | null;
  license?: string | null;
  blurb?: string | null;
};

export function normalizeOutreachDeliverable(
  deliverable: Partial<AgentDeliverable> | null | undefined,
  contact?: DraftContext | null,
  founding = false,
  editorial = false,
): NormalizedDeliverable {
  const rawTo = clean(deliverable?.to) ?? "";
  const resolved = contact ? resolveContact(contactFieldsFor(contact)) : null;
  let channel = normalizeOutreachChannel(deliverable?.channel, rawTo);
  if (channel === "email" && !isEmailRecipient(rawTo) && resolved?.phoneOnly) channel = "sms";

  let to = rawTo;
  if (channel === "email") {
    if (!to && resolved?.email) to = resolved.email;
  } else if ((rawTo.includes("@") || !rawTo) && resolved?.phone) {
    to = resolved.phone;
  } else if (rawTo.includes("@")) {
    to = "";
  }

  const tidy = editorial || (!founding && !contact) ? cleanEditorialCopy : cleanOutreachCopy;
  let body = tidy(deliverable?.body);
  const overLimit = channel === "sms" && countSmsSegments(body).overLimit;
  if (channel === "sms" && body && (overLimit || (!deliverable?.channelLocked && looksLikeEmail(body)))) {
    const copyVendor = asCopyVendor(contact);
    const alreadyEmail = normalizeOutreachChannel(deliverable?.channel) === "email";
    if (founding && copyVendor && (alreadyEmail || overLimit)) {
      body = buildQuoSmsDraft(copyVendor, resolveDecisionMaker(contact ?? {}).name);
    } else if (founding) {
      body = condenseForSms(body);
    }
    // Other drafts keep their full copy on record; the composer shows the limit.
  }

  return {
    ...(deliverable ?? {}),
    channel,
    to,
    subject: channel === "email" ? tidy(deliverable?.subject) : "",
    body,
  } as NormalizedDeliverable;
}

function asCopyVendor(vendor?: DraftContext | null): CopyVendor | null {
  if (!vendor?.displayName || !vendor.slug) return null;
  return { displayName: vendor.displayName, category: vendor.category ?? "", slug: vendor.slug };
}

/** Normalizes every persisted draft and outreach deadline in loaded ops state. */
export function normalizeOpsOutreach(state: {
  vendors: Vendor[];
  exceptions: ExceptionItem[];
  decisions?: Array<{ entityId?: string; exceptionType?: string; deliverable?: AgentDeliverable; agentSummary?: string; aiRecommendation?: string }>;
}): void {
  const byId = new Map(state.vendors.map((vendor) => [vendor.id, vendor]));
  for (const item of state.exceptions) {
    const founding = item.type === "founding-pitch";
    if (item.deliverable) {
      item.deliverable = normalizeOutreachDeliverable(item.deliverable, byId.get(item.entityId), founding, item.type === "editorial");
    }
    if (!founding) continue;
    if (item.title) item.title = sanitizeStaleDeadlineCopy(item.title);
    if (item.why) item.why = sanitizeStaleDeadlineCopy(item.why);
    if (item.impact) item.impact = sanitizeStaleDeadlineCopy(item.impact);
    if (item.recommendation) item.recommendation = sanitizeStaleDeadlineCopy(item.recommendation);
    if (item.agentSummary) item.agentSummary = sanitizeStaleDeadlineCopy(item.agentSummary);
  }
  for (const decision of state.decisions ?? []) {
    const founding = decision.exceptionType === "founding-pitch";
    if (decision.deliverable) {
      decision.deliverable = normalizeOutreachDeliverable(
        decision.deliverable,
        byId.get(decision.entityId ?? ""),
        founding,
        decision.exceptionType === "editorial",
      );
    }
    if (founding && decision.agentSummary) decision.agentSummary = sanitizeStaleDeadlineCopy(decision.agentSummary);
    if (founding && decision.aiRecommendation) {
      decision.aiRecommendation = sanitizeStaleDeadlineCopy(decision.aiRecommendation);
    }
  }
}

/* ---------- Decision makers ---------- */

const ROLE_TITLES: Array<[string, string]> = [
  ["ownerName", "Owner"],
  ["owner", "Owner"],
  ["qualifierName", "Qualifier"],
  ["qualifier", "Qualifier"],
  ["licenseQualifier", "Qualifier"],
  ["generalManager", "General Manager"],
];

const PLACEHOLDER = /^(unknown|n\/?a|none|null|tbd|owner|manager|office|front desk|team|contact|not (?:found|recorded|listed)|[-?]+)$/i;

export function orgKey(value: string | null | undefined): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(llc|inc|corp|corporation|co|company|the|of)\b/g, " ")
    .replace(/\s+/g, "");
}

/** A recorded person name: not a placeholder, an email, a number, or the company itself. */
export function personName(value: unknown, ...orgs: Array<string | null | undefined>): string | null {
  const name = clean(value);
  if (!name || PLACEHOLDER.test(name) || /[@\d]/.test(name)) return null;
  if (/\b(llc|inc|corp|plumbing|cleaning|electric|services|solutions|company)\b/i.test(name) || name.includes("&")) {
    return null;
  }
  const key = orgKey(name);
  return orgs.some((org) => org && orgKey(org) === key) ? null : name;
}

const FULL_NAME = String.raw`([A-Z][a-zA-Z'\-]+(?:\s+[A-Z]\.)?(?:\s+(?:(?:de|del|van|von|la)\s+)?[A-Z][a-zA-Z'\-]+){1,2})`;

/** Only names explicitly tied to a role in the recorded text. */
export function decisionMakerFromText(
  text: string | null | undefined,
): { name: string; title: string } | null {
  if (!text) return null;
  const patterns: Array<[RegExp, (m: RegExpMatchArray) => { name: string; title: string }]> = [
    [new RegExp(String.raw`\b(Co-[Oo]wner|[Oo]wner|[Ff]ounder|[Gg]eneral [Mm]anager|GM|[Qq]ualifier)[:,]?\s+${FULL_NAME}`), (m) => ({ name: m[2]!, title: titleCase(m[1]!) })],
    [new RegExp(String.raw`\b${FULL_NAME},?\s*\(?(?:the\s+)?(co-owner|owner|founder|general manager|qualifier|Co-Owner|Owner|Founder|General Manager|Qualifier)\)`), (m) => ({ name: m[1]!, title: titleCase(m[2]!) })],
    [new RegExp(String.raw`\bowned by ${FULL_NAME}`), (m) => ({ name: m[1]!, title: "Owner" })],
    [new RegExp(String.raw`\bqualified by ${FULL_NAME}`), (m) => ({ name: m[1]!, title: "Qualifier" })],
  ];
  for (const [pattern, build] of patterns) {
    const match = text.match(pattern);
    if (match) {
      const found = build(match);
      if (personName(found.name) && !/^(Naples|Florida|Southwest|Collier)\b/.test(found.name)) return found;
    }
  }
  return null;
}

function titleCase(value: string): string {
  return value === "GM" ? "General Manager" : value.replace(/(^|[\s-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
}

/** Reads every recorded shape of a decision maker off a vendor or ops record. */
export function recordedDecisionMaker(record: DraftContext): Partial<ContactFields> & { source?: string } {
  const raw = record as Record<string, unknown>;
  const orgs = [record.name, record.displayName];
  const nested = (raw.decisionMaker && typeof raw.decisionMaker === "object" ? raw.decisionMaker : {}) as Record<string, unknown>;
  const ops = (raw.ops && typeof raw.ops === "object" ? raw.ops : raw) as Record<string, unknown>;

  const name = personName(record.decisionMakerName, ...orgs) ?? personName(nested.name, ...orgs);
  if (name) {
    return {
      decisionMakerName: name,
      decisionMakerTitle: clean(record.decisionMakerTitle) ?? clean(nested.title) ?? clean(nested.role),
      decisionMakerEmail: clean(record.decisionMakerEmail) ?? clean(nested.email),
      decisionMakerPhone: clean(record.decisionMakerPhone) ?? clean(nested.phone),
      source: clean(raw.decisionMakerSource) ?? undefined,
    };
  }
  for (const holder of [raw, ops]) {
    for (const [key, title] of ROLE_TITLES) {
      const value = holder[key];
      const obj = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
      const found = personName(typeof value === "string" ? value : obj.name, ...orgs);
      if (!found) continue;
      const prefix = key.replace(/Name$/, "");
      return {
        decisionMakerName: found,
        decisionMakerTitle: clean(obj.title) ?? title,
        decisionMakerEmail: clean(obj.email) ?? clean(holder[`${prefix}Email`]) ?? clean(record.decisionMakerEmail),
        decisionMakerPhone: clean(obj.phone) ?? clean(holder[`${prefix}Phone`]) ?? clean(record.decisionMakerPhone),
      };
    }
  }
  const fromLicense = decisionMakerFromText(record.license);
  if (fromLicense) {
    return { decisionMakerName: fromLicense.name, decisionMakerTitle: fromLicense.title, source: "License record" };
  }
  const fromBlurb = decisionMakerFromText(record.blurb);
  if (fromBlurb) {
    return { decisionMakerName: fromBlurb.name, decisionMakerTitle: fromBlurb.title, source: "Vendor profile" };
  }
  return {};
}

/** Contact fields with any recorded decision maker flattened in. */
export function contactFieldsFor(record: DraftContext): DraftContext {
  const { decisionMakerName, decisionMakerTitle, decisionMakerEmail, decisionMakerPhone } =
    recordedDecisionMaker(record);
  return {
    ...record,
    decisionMakerName: decisionMakerName ?? null,
    decisionMakerTitle: decisionMakerTitle ?? null,
    decisionMakerEmail: decisionMakerEmail ?? null,
    decisionMakerPhone: decisionMakerPhone ?? null,
  };
}

export function resolveDecisionMaker(fields: DraftContext): DecisionMakerCardModel {
  const person = recordedDecisionMaker(fields);
  const company = resolveContact({ email: fields.email, phone: fields.phone, phoneHref: fields.phoneHref });
  if (person.decisionMakerName) {
    return {
      badge: "Verified decision maker",
      verified: true,
      name: person.decisionMakerName,
      title: person.decisionMakerTitle ?? null,
      directEmail: isValidEmail(person.decisionMakerEmail) ? person.decisionMakerEmail! : null,
      directPhone: isPhoneLike(person.decisionMakerPhone) ? person.decisionMakerPhone! : null,
      companyEmail: company.email,
      companyPhone: company.phone,
      source: person.source ?? null,
      enrichNote: null,
    };
  }
  return {
    badge: "Generic company line",
    verified: false,
    name: null,
    title: null,
    directEmail: null,
    directPhone: null,
    companyEmail: company.email,
    companyPhone: company.phone,
    source: null,
    enrichNote: "Enrich owner contact",
  };
}

export function decisionMakerFromVendor(vendor: Vendor): DecisionMakerCardModel {
  return resolveDecisionMaker(vendor);
}

export type OwnerRelationship = { name: string; org: string; role: string; email?: string; phone?: string; lastNote?: string };

/**
 * Overlays recorded Founder / Owner relationships on matching vendors for
 * Studio display. The overlay is never written back to the public catalog.
 */
export function withRelationshipOwners(vendors: Vendor[], contacts: OwnerRelationship[]): Vendor[] {
  const owners = contacts.filter((c) => c.role === "Founder / Owner" && personName(c.name, c.org));
  if (!owners.length) return vendors;
  return vendors.map((vendor) => {
    if (personName(vendor.decisionMakerName, vendor.name, vendor.displayName)) return vendor;
    const keys = new Set([orgKey(vendor.name), orgKey(vendor.displayName)]);
    const vendorTel = resolveContact(vendor).phoneHref;
    const match = owners.find((c) => {
      if (keys.has(orgKey(c.org))) return true;
      const tel = toTelHref(c.phone);
      if (!tel || tel !== vendorTel) return false;
      // A shared number alone is not enough: require a shared license or the person's surname.
      const licenses = (vendor.license ?? "").split(/[,\s]+/).filter(Boolean);
      const surname = c.name.trim().split(/\s+/).slice(1).join(" ").toLowerCase();
      return (
        licenses.some((l) => (c.lastNote ?? "").toUpperCase().includes(l.toUpperCase())) ||
        surname.split(/\s+/).some((part) => part.length > 3 && [vendor.name, vendor.displayName].join(" ").toLowerCase().includes(part))
      );
    });
    if (!match) return vendor;
    return {
      ...vendor,
      decisionMakerName: match.name.trim(),
      decisionMakerTitle: match.role,
      decisionMakerEmail: clean(match.email),
      decisionMakerPhone: clean(match.phone),
      decisionMakerSource: "Relationships",
    };
  });
}

export type ContactReadinessSummary = {
  directEmailReady: number;
  phoneOnlyQuoReady: number;
  needsDecisionMaker: number;
  total: number;
  provenance: "Observed";
};

export function buildContactReadiness(vendors: Vendor[]): ContactReadinessSummary {
  const summary: ContactReadinessSummary = {
    directEmailReady: 0,
    phoneOnlyQuoReady: 0,
    needsDecisionMaker: 0,
    total: vendors.length,
    provenance: "Observed",
  };
  for (const vendor of vendors) {
    const contact = resolveContact(contactFieldsFor(vendor));
    if (contact.hasEmail) summary.directEmailReady += 1;
    else if (contact.hasPhone) summary.phoneOnlyQuoReady += 1;
    if (!decisionMakerFromVendor(vendor).verified) summary.needsDecisionMaker += 1;
  }
  return summary;
}

export function splitLicenseNumbers(license: string | null | undefined): string[] {
  const parts = String(license ?? "")
    .split(/\s*[,;|/]\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (/^FL\s/i.test(part) ? part : `FL ${part}`));
  return [...new Set(parts)];
}

/* ---------- Composer model ---------- */

export type OutreachDraft = { channel: OutreachChannel; to: string; subject: string; body: string };

export type ComposerSeed = {
  channel: OutreachChannel;
  drafts: Record<OutreachChannel, OutreachDraft>;
  contact: ResolvedContact;
  /** Only drafts with no linked vendor accept a typed recipient. */
  editableRecipient: boolean;
};

export function buildChannelDraft(channel: OutreachChannel, vendor: DraftContext): OutreachDraft & { from: string } {
  const fields = contactFieldsFor(vendor);
  const contact = resolveContact(fields);
  const person = recordedDecisionMaker(vendor).decisionMakerName ?? null;
  const v = asCopyVendor(vendor);
  if (channel === "email") {
    const email = v ? foundingEmailParts(v) : { subject: "", body: "" };
    return { channel, from: STUDIO_FOUNDER_FROM, to: contact.email ?? "", subject: cleanOutreachCopy(email.subject), body: cleanOutreachCopy(email.body) };
  }
  const body = !v ? "" : channel === "sms" ? buildQuoSmsDraft(v, person) : buildQuoCallScript(v, person);
  return { channel, from: QUO_FROM_LABEL, to: contact.phone ?? "", subject: "", body };
}

/** Builds per-channel drafts so switching away and back keeps the original copy. */
export function buildComposerSeed(
  vendor: DraftContext | null | undefined,
  deliverable?: Partial<AgentDeliverable> | null,
  founding = true,
  editorial = false,
): ComposerSeed {
  const fields = vendor ? contactFieldsFor(vendor) : {};
  const tidy = editorial || (!vendor && !founding) ? cleanEditorialCopy : cleanOutreachCopy;
  const saved = deliverable ? normalizeOutreachDeliverable(deliverable, vendor ? fields : null, founding, editorial) : null;
  const savedChannel = saved?.channel;
  const contact = resolveContact({
    ...fields,
    email: isValidEmail(fields.email) ? fields.email : !vendor && isValidEmail(saved?.to) ? saved!.to : vendor ? firstEmail(saved?.to) ?? fields.email : fields.email,
    phone: saved && savedChannel !== "email" && isPhoneLike(saved.to) && !isPhoneLike(fields.phone) && !fields.phoneHref ? saved.to : fields.phone,
  });
  const editableRecipient = !vendor;

  let channel: OutreachChannel = contact.hasEmail ? "email" : "sms";
  if (saved && (saved.channelLocked || !vendor)) {
    if (saved.channel !== "email" || contact.hasEmail || (!vendor && !contact.hasPhone)) channel = saved.channel;
  }
  if (!vendor && (!saved || (editorial && !contact.hasPhone && !saved.channelLocked))) channel = "email";

  const make = (id: OutreachChannel): OutreachDraft => {
    const useTemplate = founding;
    const base = useTemplate ? buildChannelDraft(id, fields) : { to: "", subject: "", body: "" };
    const sameChannel = saved && saved.channel === id;
    const rawSaved = tidy(deliverable?.body);
    let body = base.body;
    let subject = base.subject;
    if (sameChannel && rawSaved.trim()) {
      body = id === "sms" && !founding && countSmsSegments(saved.body).overLimit ? condenseForSms(saved.body) : saved.body;
      subject = id === "email" ? saved.subject || base.subject : "";
    } else if (!sameChannel && !founding && rawSaved.trim() && id !== "email") {
      body = id === "sms" || countSmsSegments(rawSaved).overLimit || looksLikeEmail(rawSaved) ? condenseForSms(rawSaved) : rawSaved;
      if (id === "call") body = `• ${body}`;
    }
    const savedTo = sameChannel ? saved.to : "";
    const to =
      id === "email"
        ? isEmailRecipient(savedTo) || (!vendor && savedTo) ? savedTo : contact.email ?? ""
        : isPhoneLike(savedTo) || (savedTo && savedTo === contact.phone) ? savedTo : contact.phone ?? "";
    if (id === "call" && body && !/^\s*[•*\-]/.test(body) && !body.includes("\n")) body = `• ${body}`;
    return { channel: id, to, subject: id === "email" ? subject : "", body };
  };

  return {
    channel,
    contact,
    editableRecipient,
    drafts: { email: make("email"), sms: make("sms"), call: make("call") },
  };
}

function firstEmail(value: string | null | undefined): string | null {
  if (!isEmailRecipient(value)) return null;
  return String(value).split(/[\s<>,;]+/).find((part) => isValidEmail(part)) ?? null;
}

export function callHrefFor(draft: OutreachDraft, contact: ResolvedContact): string | null {
  if (draft.to === contact.phone && contact.phoneHref) return contact.phoneHref;
  return toTelHref(draft.to);
}
