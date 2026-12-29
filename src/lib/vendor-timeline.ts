import { formatStudioDateTime } from "@/lib/studio-dates";
import type {
  Application,
  DecisionRecord,
  ExceptionItem,
  Interaction,
  StripePaymentRecord,
  StripeSubscriptionRecord,
  Vendor,
} from "@/lib/types";

export type VendorTimelineEntry = {
  id: string;
  at: string;
  label: string;
  detail: string;
  kind: "interaction" | "decision" | "exception" | "application" | "stripe";
};

export function buildVendorTimeline(input: {
  vendor: Vendor;
  interactions: Interaction[];
  decisions: DecisionRecord[];
  exceptions: ExceptionItem[];
  applications: Application[];
  stripePayments: StripePaymentRecord[];
  stripeSubscriptions: StripeSubscriptionRecord[];
}): VendorTimelineEntry[] {
  const entries: VendorTimelineEntry[] = [];
  const vendorId = input.vendor.id;
  const slug = input.vendor.slug;

  for (const interaction of input.interactions) {
    if (interaction.vendorId !== vendorId) continue;
    entries.push({
      id: `int-${interaction.id}`,
      at: interaction.createdAt,
      label: `${interaction.channel} · ${interaction.outcome}`,
      detail: interaction.summary,
      kind: "interaction",
    });
  }

  for (const decision of input.decisions) {
    if (decision.entityId !== vendorId) continue;
    entries.push({
      id: `dec-${decision.id}`,
      at: decision.timestamp,
      label: `Decision · ${decision.patrickDecision}`,
      detail: decision.reason || decision.aiRecommendation,
      kind: "decision",
    });
  }

  for (const exception of input.exceptions) {
    if (exception.entityId !== vendorId) continue;
    entries.push({
      id: `ex-${exception.id}`,
      at: exception.agentDispatchedAt ?? decisionTimestampFallback(exception.id),
      label: `Exception · ${exception.type}`,
      detail: exception.title,
      kind: "exception",
    });
  }

  for (const application of input.applications) {
    if (application.vendorSlug !== slug && application.businessName !== input.vendor.name) {
      continue;
    }
    entries.push({
      id: `app-${application.id}`,
      at: application.createdAt,
      label: `Application · ${application.kind}`,
      detail: application.message,
      kind: "application",
    });
  }

  for (const payment of input.stripePayments) {
    if (payment.vendorId !== vendorId) continue;
    entries.push({
      id: `pay-${payment.id}`,
      at: payment.updatedAt,
      label: `Stripe ${payment.kind} · ${payment.status}`,
      detail: `${payment.amountCents / 100} ${payment.currency}`,
      kind: "stripe",
    });
  }

  for (const sub of input.stripeSubscriptions) {
    if (sub.vendorId !== vendorId) continue;
    entries.push({
      id: `sub-${sub.id}`,
      at: sub.updatedAt,
      label: `Subscription · ${sub.status}`,
      detail: `$${sub.monthlyAmount}/mo`,
      kind: "stripe",
    });
  }

  return entries.sort((a, b) => b.at.localeCompare(a.at));
}

function decisionTimestampFallback(id: string): string {
  const match = id.match(/\d{13}/);
  if (match) return new Date(Number(match[0])).toISOString();
  return new Date(0).toISOString();
}

export function lastTwoTouches(
  entries: VendorTimelineEntry[],
): VendorTimelineEntry[] {
  return entries
    .filter((entry) => entry.kind === "interaction")
    .slice(0, 2);
}

export function formatTimelineStamp(iso: string): string {
  return formatStudioDateTime(iso);
}