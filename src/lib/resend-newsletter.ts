import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";

export const RESEND_API_BASE = "https://api.resend.com";
export const RESEND_NEWSLETTER_FROM = `Naples List <${PUBLIC_CONTACT_EMAIL}>`;
export const RESEND_GENERAL_SEGMENT_NAME = "General";

export const DISPOSABLE_EMAIL_DOMAINS = [
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "invalid",
  "localhost",
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "10minutemail.com",
  "yopmail.com",
  "sharklasers.com",
  "trashmail.com",
  "throwaway.email",
  "mailchuwee.com",
] as const;

const DISPOSABLE_EMAIL_TLDS = new Set(["invalid", "localhost", "test", "example"]);

const BULK_OR_HISTORICAL_SOURCES = new Set([
  "bulk",
  "historical",
  "import",
  "csv",
  "seed",
  "backfill",
  "migration",
]);

export type ResendNewsletterSkipReason =
  | "missing-api-key"
  | "not-new-signup"
  | "disposable-or-test-email"
  | "bulk-or-historical"
  | "invalid-email";

export type ResendNewsletterSyncResult = {
  attempted: boolean;
  skipped: boolean;
  reason: ResendNewsletterSkipReason | "synced" | "resend-error" | null;
  contactSynced: boolean;
  welcomeSent: boolean;
  segmentId: string | null;
};

export type ResendNewsletterWelcomeEmail = {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
};

type FetchLike = typeof fetch;

const globalResend = globalThis as typeof globalThis & {
  __naplesResendFetch?: FetchLike;
  __naplesResendSegmentId?: string | null;
};

function trimEnv(value: string | undefined): string {
  return String(value ?? "").trim();
}

export function readResendApiKey(
  env: Record<string, string | undefined> = process.env,
): string {
  return trimEnv(env.RESEND_API_KEY);
}

export function readResendGeneralSegmentId(
  env: Record<string, string | undefined> = process.env,
): string {
  return trimEnv(env.RESEND_GENERAL_SEGMENT_ID);
}

export function emailDomain(email: string): string {
  const normalized = String(email ?? "").trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at < 0 || at === normalized.length - 1) return "";
  return normalized.slice(at + 1);
}

export function isDisposableOrTestEmail(email: string): boolean {
  const domain = emailDomain(email);
  if (!domain) return true;
  if ((DISPOSABLE_EMAIL_DOMAINS as readonly string[]).includes(domain)) return true;
  for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  const tld = domain.split(".").pop() ?? "";
  if (DISPOSABLE_EMAIL_TLDS.has(domain) || DISPOSABLE_EMAIL_TLDS.has(tld)) return true;
  return false;
}

export function isBulkOrHistoricalSignup(source: string | null | undefined): boolean {
  const value = String(source ?? "")
    .trim()
    .toLowerCase();
  if (!value) return false;
  if (BULK_OR_HISTORICAL_SOURCES.has(value)) return true;
  return (
    value.includes("bulk") ||
    value.includes("historical") ||
    value.includes("import") ||
    value.includes("backfill")
  );
}

export function shouldSyncNewsletterSignupToResend(input: {
  email: string;
  created: boolean;
  source?: string | null;
  apiKey?: string | null;
}): { ok: true } | { ok: false; reason: ResendNewsletterSkipReason } {
  const apiKey = trimEnv(input.apiKey ?? readResendApiKey());
  if (!apiKey) return { ok: false, reason: "missing-api-key" };
  if (!input.created) return { ok: false, reason: "not-new-signup" };
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!email.includes("@") || !emailDomain(email)) {
    return { ok: false, reason: "invalid-email" };
  }
  if (isDisposableOrTestEmail(email)) {
    return { ok: false, reason: "disposable-or-test-email" };
  }
  if (isBulkOrHistoricalSignup(input.source)) {
    return { ok: false, reason: "bulk-or-historical" };
  }
  return { ok: true };
}

export function buildNewsletterWelcomeEmail(input: {
  email: string;
  name?: string | null;
}): ResendNewsletterWelcomeEmail {
  const greetingName = String(input.name ?? "").trim();
  const greeting = greetingName ? `Hi ${greetingName},` : "Hi,";
  const text = [
    greeting,
    "",
    "Welcome to the Wednesday Naples List.",
    "",
    "Each Wednesday we send a short homeowner letter for Naples and Collier County. You will get practical house notes and a curated path to vetted local home services.",
    "",
    "Browse the directory: https://napleslist.com/services",
    "Read the homeowner guides: https://napleslist.com/guides",
    "",
    "If you have a question, reply to this email or write hello@napleslist.com.",
    "",
    "Naples List",
    "https://napleslist.com",
  ].join("\n");
  const html = [
    `<p>${greeting}</p>`,
    "<p>Welcome to the Wednesday Naples List.</p>",
    "<p>Each Wednesday we send a short homeowner letter for Naples and Collier County. You will get practical house notes and a curated path to vetted local home services.</p>",
    '<p>Browse the directory: <a href="https://napleslist.com/services">https://napleslist.com/services</a><br />Read the homeowner guides: <a href="https://napleslist.com/guides">https://napleslist.com/guides</a></p>',
    "<p>If you have a question, reply to this email or write hello@napleslist.com.</p>",
    "<p>Naples List<br /><a href=\"https://napleslist.com\">https://napleslist.com</a></p>",
  ].join("");

  return {
    from: RESEND_NEWSLETTER_FROM,
    to: [String(input.email).trim().toLowerCase()],
    subject: "Welcome to the Wednesday Naples List",
    text,
    html,
  };
}

export function newsletterWelcomeEmailCopy(
  email: ResendNewsletterWelcomeEmail = buildNewsletterWelcomeEmail({
    email: "homeowner@napleslist.com",
  }),
): string {
  return [email.from, email.subject, email.text, email.html].join("\n");
}

function resendFetch(): FetchLike {
  return globalResend.__naplesResendFetch ?? fetch;
}

export function bindResendFetchForTests(fetchImpl: FetchLike | null): void {
  if (fetchImpl) globalResend.__naplesResendFetch = fetchImpl;
  else delete globalResend.__naplesResendFetch;
}

export function resetResendNewsletterForTests(): void {
  delete globalResend.__naplesResendFetch;
  delete globalResend.__naplesResendSegmentId;
}

function authHeaders(apiKey: string): HeadersInit {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function namedIdFromList(payload: unknown, name: string): string | null {
  if (!payload || typeof payload !== "object") return null;
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;
  const match = data.find((item) => {
    if (!item || typeof item !== "object") return false;
    const record = item as { id?: unknown; name?: unknown };
    return (
      typeof record.id === "string" &&
      String(record.name ?? "")
        .trim()
        .toLowerCase() === name.toLowerCase()
    );
  }) as { id: string } | undefined;
  return match?.id ?? null;
}

async function lookupNamedCollection(
  apiKey: string,
  path: "/segments" | "/audiences",
): Promise<string | null> {
  const response = await resendFetch()(`${RESEND_API_BASE}${path}?limit=100`, {
    method: "GET",
    headers: authHeaders(apiKey),
  });
  if (!response.ok) return null;
  return namedIdFromList(await readJson(response), RESEND_GENERAL_SEGMENT_NAME);
}

export async function resolveGeneralSegmentId(
  apiKey: string,
  env: Record<string, string | undefined> = process.env,
): Promise<string | null> {
  const configured = readResendGeneralSegmentId(env);
  if (configured) return configured;
  if (globalResend.__naplesResendSegmentId !== undefined) {
    return globalResend.__naplesResendSegmentId;
  }
  try {
    const fromSegments = await lookupNamedCollection(apiKey, "/segments");
    if (fromSegments) {
      globalResend.__naplesResendSegmentId = fromSegments;
      return fromSegments;
    }
    const fromAudiences = await lookupNamedCollection(apiKey, "/audiences");
    globalResend.__naplesResendSegmentId = fromAudiences;
    return fromAudiences;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "segment lookup failed";
    console.error("[napleslist] Resend General segment lookup failed", { reason });
    return null;
  }
}

function splitName(name: string | null | undefined): {
  first_name?: string;
  last_name?: string;
} {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return {};
  if (parts.length === 1) return { first_name: parts[0] };
  return { first_name: parts[0], last_name: parts.slice(1).join(" ") };
}

async function createContact(input: {
  apiKey: string;
  email: string;
  name?: string | null;
  segmentId: string | null;
}): Promise<{ ok: boolean; contactId: string | null }> {
  const body: Record<string, unknown> = {
    email: input.email,
    unsubscribed: false,
    ...splitName(input.name),
  };
  if (input.segmentId) {
    body.segments = [{ id: input.segmentId }];
  }
  const response = await resendFetch()(`${RESEND_API_BASE}/contacts`, {
    method: "POST",
    headers: authHeaders(input.apiKey),
    body: JSON.stringify(body),
  });
  const payload = (await readJson(response)) as { id?: string } | null;
  if (response.ok) {
    return { ok: true, contactId: payload?.id ?? null };
  }
  if (response.status === 409 || response.status === 422) {
    return { ok: true, contactId: payload?.id ?? input.email };
  }
  return { ok: false, contactId: null };
}

async function addContactToSegment(input: {
  apiKey: string;
  contactId: string;
  segmentId: string;
}): Promise<boolean> {
  const encoded = encodeURIComponent(input.contactId);
  const response = await resendFetch()(
    `${RESEND_API_BASE}/contacts/${encoded}/segments/${input.segmentId}`,
    {
      method: "POST",
      headers: authHeaders(input.apiKey),
    },
  );
  return response.ok || response.status === 409;
}

async function addContactToAudience(input: {
  apiKey: string;
  audienceId: string;
  email: string;
  name?: string | null;
}): Promise<boolean> {
  const response = await resendFetch()(
    `${RESEND_API_BASE}/audiences/${input.audienceId}/contacts`,
    {
      method: "POST",
      headers: authHeaders(input.apiKey),
      body: JSON.stringify({
        email: input.email,
        unsubscribed: false,
        ...splitName(input.name),
      }),
    },
  );
  return response.ok || response.status === 409;
}

async function sendWelcomeEmail(input: {
  apiKey: string;
  email: string;
  name?: string | null;
}): Promise<boolean> {
  const message = buildNewsletterWelcomeEmail({
    email: input.email,
    name: input.name,
  });
  const response = await resendFetch()(`${RESEND_API_BASE}/emails`, {
    method: "POST",
    headers: authHeaders(input.apiKey),
    body: JSON.stringify(message),
  });
  return response.ok;
}

export async function syncNewsletterSignupToResend(input: {
  email: string;
  name?: string | null;
  source?: string | null;
  created: boolean;
}): Promise<ResendNewsletterSyncResult> {
  const email = String(input.email ?? "").trim().toLowerCase();
  const decision = shouldSyncNewsletterSignupToResend({
    email,
    created: input.created,
    source: input.source,
  });
  if (!decision.ok) {
    return {
      attempted: false,
      skipped: true,
      reason: decision.reason,
      contactSynced: false,
      welcomeSent: false,
      segmentId: null,
    };
  }

  const apiKey = readResendApiKey();
  try {
    const segmentId = await resolveGeneralSegmentId(apiKey);
    let contactSynced = false;
    const created = await createContact({
      apiKey,
      email,
      name: input.name,
      segmentId,
    });
    if (created.ok) {
      contactSynced = true;
      if (segmentId && created.contactId) {
        const assigned = await addContactToSegment({
          apiKey,
          contactId: created.contactId,
          segmentId,
        });
        if (!assigned) {
          contactSynced = await addContactToAudience({
            apiKey,
            audienceId: segmentId,
            email,
            name: input.name,
          });
        }
      } else if (segmentId) {
        contactSynced = await addContactToAudience({
          apiKey,
          audienceId: segmentId,
          email,
          name: input.name,
        });
      }
    } else if (segmentId) {
      contactSynced = await addContactToAudience({
        apiKey,
        audienceId: segmentId,
        email,
        name: input.name,
      });
    }

    const welcomeSent = await sendWelcomeEmail({
      apiKey,
      email,
      name: input.name,
    });

    if (!contactSynced || !welcomeSent) {
      console.error("[napleslist] Resend newsletter sync incomplete", {
        contactSynced,
        welcomeSent,
        segmentResolved: Boolean(segmentId),
      });
    }

    return {
      attempted: true,
      skipped: false,
      reason: contactSynced && welcomeSent ? "synced" : "resend-error",
      contactSynced,
      welcomeSent,
      segmentId,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Resend request failed";
    console.error("[napleslist] Resend newsletter sync failed", { reason });
    return {
      attempted: true,
      skipped: false,
      reason: "resend-error",
      contactSynced: false,
      welcomeSent: false,
      segmentId: null,
    };
  }
}
