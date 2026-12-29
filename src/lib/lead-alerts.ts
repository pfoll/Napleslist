import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import { RESEND_API_BASE, readResendApiKey } from "@/lib/resend-newsletter";
import { addException, getVendorBySlug } from "@/lib/store";
import type { Application, ExceptionItem, Vendor } from "@/lib/types";

export const LEAD_ALERT_FROM = `Naples List <${PUBLIC_CONTACT_EMAIL}>`;
export const LEAD_ALERT_TO = PUBLIC_CONTACT_EMAIL;
export const LEAD_SUBMITTER_EMAIL_FLAG = "LEAD_SUBMITTER_EMAIL_ENABLED";

type FetchLike = typeof fetch;

const globalLeadAlerts = globalThis as typeof globalThis & {
  __naplesLeadAlertFetch?: FetchLike;
};

function resendFetch(): FetchLike {
  return globalLeadAlerts.__naplesLeadAlertFetch ?? fetch;
}

export function bindLeadAlertFetchForTests(fetchImpl: FetchLike | null): void {
  if (fetchImpl) globalLeadAlerts.__naplesLeadAlertFetch = fetchImpl;
  else delete globalLeadAlerts.__naplesLeadAlertFetch;
}

export function resetLeadAlertsForTests(): void {
  delete globalLeadAlerts.__naplesLeadAlertFetch;
}

export function leadSubmitterEmailEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return String(env[LEAD_SUBMITTER_EMAIL_FLAG] ?? "").trim() === "1";
}

export function leadEntityLabel(
  application: Application,
  vendor?: Vendor | null,
): string {
  return (
    vendor?.displayName ||
    application.businessName ||
    application.vendorSlug ||
    application.name ||
    "Lead"
  );
}

function kindLabel(kind: Application["kind"]): string {
  if (kind === "quote-request") return "Quote request";
  if (kind === "claim-listing") return "Claim listing";
  return "Vendor application";
}

export function buildLeadAlertText(
  application: Application,
  vendor?: Vendor | null,
): string {
  const lines = [
    `${kindLabel(application.kind)} received on Naples List.`,
    "",
    `Application id: ${application.id}`,
    `Kind: ${application.kind}`,
    `Name: ${application.name}`,
    `Email: ${application.email}`,
    `Phone: ${application.phone || "(none)"}`,
    `Business: ${application.businessName || "(none)"}`,
    `Vendor: ${vendor?.displayName || application.vendorSlug || "(none)"}`,
    `Category: ${application.category || vendor?.category || "(none)"}`,
    "",
    "Message:",
    application.message,
  ];
  return lines.join("\n");
}

export function buildLeadAlertEmail(
  application: Application,
  vendor?: Vendor | null,
): {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
} {
  const label = leadEntityLabel(application, vendor);
  return {
    from: LEAD_ALERT_FROM,
    to: [LEAD_ALERT_TO],
    reply_to: application.email,
    subject: `Naples List ${kindLabel(application.kind).toLowerCase()}: ${label}`,
    text: buildLeadAlertText(application, vendor),
  };
}

export function buildSubmitterConfirmationEmail(application: Application): {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
} {
  const quoteCopy =
    "Thanks. Naples List will review your request and connect you with the pro within one business day.";
  const otherCopy =
    "Thanks. Naples List will review your submission and follow up within one business day.";
  return {
    from: LEAD_ALERT_FROM,
    to: [application.email],
    reply_to: PUBLIC_CONTACT_EMAIL,
    subject:
      application.kind === "quote-request"
        ? "We received your Naples List quote request"
        : "We received your Naples List submission",
    text: application.kind === "quote-request" ? quoteCopy : otherCopy,
  };
}

async function postResendEmail(
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; reason: string | null }> {
  try {
    const response = await resendFetch()(`${RESEND_API_BASE}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (response.ok) return { ok: true, status: response.status, reason: null };
    return {
      ok: false,
      status: response.status,
      reason: `Resend HTTP ${response.status}`,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Resend request failed";
    return { ok: false, status: 0, reason };
  }
}

function leadAlertException(input: {
  application: Application;
  vendor?: Vendor | null;
  reason: string;
}): ExceptionItem {
  const label = leadEntityLabel(input.application, input.vendor);
  return {
    id: `ex-lead-alert-${input.application.id}`,
    type: "lead-alert",
    entityId: input.vendor?.id ?? input.application.id,
    entityLabel: label,
    title: `Lead alert email failed for ${label}`,
    why: `Internal Resend alert for ${input.application.kind} ${input.application.id} did not send: ${input.reason}`,
    confidence: 1,
    evidence: [],
    impact: "Studio may miss a new quote, claim, or vendor application until this is retried.",
    revenueImpact: 0,
    recommendation: "Open the stored application and follow up with the submitter from Studio.",
    status: "open",
    reasonCode: "SLA_NEWSLETTER_LOCK",
    scoring: {
      mrrAtStake: 0,
      dealKind: "none",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: Boolean(input.vendor?.preferred),
      hoursToDeadline: 24,
      ownerOperated: false,
      liveProfile: Boolean(input.vendor),
      unverified: false,
      anchorsOpen: 0,
      preferredOpen: 0,
      lastPreferredSeat: false,
      effortMinutes: 10,
      listingTier: input.vendor?.listingTier ?? "basic",
      demandCategory: input.vendor?.demandCategory ?? input.application.category ?? null,
      vendorCategory: input.vendor?.category ?? input.application.category ?? null,
    },
  };
}

async function recordLeadAlertFailure(input: {
  application: Application;
  vendor?: Vendor | null;
  reason: string;
}): Promise<void> {
  console.error("[napleslist] Lead alert email failed", {
    applicationId: input.application.id,
    kind: input.application.kind,
    entityLabel: leadEntityLabel(input.application, input.vendor),
    reason: input.reason,
  });
  try {
    await addException(leadAlertException(input));
  } catch (error) {
    const reason = error instanceof Error ? error.message : "addException failed";
    console.error("[napleslist] Failed to store lead alert exception", {
      applicationId: input.application.id,
      reason,
    });
  }
}

export async function sendStripeUnpaidCheckoutAlert(input: {
  eventId: string;
  sessionId: string | null;
  email: string | null;
  businessName: string | null;
}): Promise<{ sent: boolean; skipped: boolean; reason: string | null }> {
  const apiKey = readResendApiKey();
  if (!apiKey) {
    return { sent: false, skipped: true, reason: "RESEND_API_KEY is unset" };
  }
  const label = input.businessName || input.email || "A Stripe customer";
  const result = await postResendEmail(apiKey, {
    from: LEAD_ALERT_FROM,
    to: [LEAD_ALERT_TO],
    reply_to: PUBLIC_CONTACT_EMAIL,
    subject: `Unpaid Stripe checkout for ${label}`,
    text: [
      `${label} finished checkout, but Stripe reported payment_status unpaid.`,
      "The vendor was not activated.",
      `Event: ${input.eventId}`,
      input.sessionId ? `Checkout session: ${input.sessionId}` : null,
      input.email ? `Email: ${input.email}` : null,
      "Bank transfers can take 3-5 business days to clear. Review the Studio exception before granting access.",
    ]
      .filter(Boolean)
      .join("\n"),
  });
  if (!result.ok) {
    return { sent: false, skipped: false, reason: result.reason };
  }
  return { sent: true, skipped: false, reason: null };
}

export async function sendLeadAlert(
  application: Application,
  vendor?: Vendor | null,
): Promise<{ sent: boolean; skipped: boolean; reason: string | null }> {
  const apiKey = readResendApiKey();
  if (!apiKey) {
    await recordLeadAlertFailure({
      application,
      vendor,
      reason: "RESEND_API_KEY is unset",
    });
    return { sent: false, skipped: true, reason: "missing-api-key" };
  }
  const result = await postResendEmail(apiKey, buildLeadAlertEmail(application, vendor));
  if (!result.ok) {
    await recordLeadAlertFailure({
      application,
      vendor,
      reason: result.reason ?? "Resend send failed",
    });
    return { sent: false, skipped: false, reason: result.reason };
  }
  return { sent: true, skipped: false, reason: null };
}

export async function sendSubmitterConfirmation(
  application: Application,
): Promise<{ sent: boolean; skipped: boolean; reason: string | null }> {
  if (!leadSubmitterEmailEnabled()) {
    return { sent: false, skipped: true, reason: "flag-off" };
  }
  const apiKey = readResendApiKey();
  if (!apiKey) {
    return { sent: false, skipped: true, reason: "missing-api-key" };
  }
  const result = await postResendEmail(apiKey, buildSubmitterConfirmationEmail(application));
  if (!result.ok) {
    console.error("[napleslist] Submitter confirmation email failed", {
      applicationId: application.id,
      reason: result.reason,
    });
    return { sent: false, skipped: false, reason: result.reason };
  }
  return { sent: true, skipped: false, reason: null };
}

export async function notifyLeadSubmission(
  application: Application,
): Promise<void> {
  const vendor = application.vendorSlug
    ? await getVendorBySlug(application.vendorSlug)
    : undefined;
  await sendLeadAlert(application, vendor);
  await sendSubmitterConfirmation(application);
}
