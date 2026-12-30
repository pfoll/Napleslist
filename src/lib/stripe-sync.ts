import { sendGrokWebhook } from "@/lib/grok-webhook";
import { sendStripeUnpaidCheckoutAlert } from "@/lib/lead-alerts";
import { todayIso } from "@/lib/studio-dates";
import {
  getBillingDedupeStore,
  type BillingEventRecord,
} from "@/lib/stripe-billing-store";
import {
  monthlyFromUnitAmountCents,
  resolvePricePlan,
} from "@/lib/stripe-price-map";
import {
  hasRealRefundForCharge,
  isSynthesizedChargeRefundId,
  synthesizedChargeRefundId,
  synthesizedRefundIdsForCharge,
} from "@/lib/stripe-refund-dedupe";
import {
  commitStripeProcessing,
  listExceptions,
  listStripePayments,
  listStripeRefunds,
  listStripeSubscriptions,
  listVendors,
} from "@/lib/store";
import type {
  BillingStatus,
  DealKind,
  ExceptionItem,
  ListingTier,
  StripeDisputeRecord,
  StripePaymentRecord,
  StripePlanInterval,
  StripeRefundRecord,
  StripeSubscriptionRecord,
  Vendor,
} from "@/lib/types";

export {
  hasRealRefundForCharge,
  isSynthesizedChargeRefundId,
  sumRefundCentsDedupeByCharge,
  synthesizedChargeRefundId,
} from "@/lib/stripe-refund-dedupe";

/** Events this codebase can handle. Live Stripe endpoint subscriptions are separate. */
const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
  "refund.created",
  "refund.updated",
  "refund.failed",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
  "charge.dispute.funds_withdrawn",
  "charge.dispute.funds_reinstated",
]);

/** All event types the live endpoint currently delivers (for docs/tests). */
export const LIVE_ENDPOINT_EVENT_TYPES = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
  "refund.created",
  "refund.updated",
  "refund.failed",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
  "charge.dispute.funds_withdrawn",
  "charge.dispute.funds_reinstated",
] as const;

type JsonRecord = Record<string, unknown>;

export type StripeProcessResult = {
  handled: boolean;
  duplicate: boolean;
  eventType: string;
  vendorId: string | null;
  createdExceptionId: string | null;
  storageUnavailable?: boolean;
};

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" ? (value as JsonRecord) : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nestedId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  const record = asRecord(value);
  return record ? asString(record.id) : null;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function dollarsFromCents(cents: number | null): number {
  if (cents == null) return 0;
  return Math.round(cents) / 100;
}

function billingStatusFromStripe(status: string | null): BillingStatus {
  if (status === "past_due" || status === "unpaid") return "past_due";
  if (
    status === "canceled" ||
    status === "cancelled" ||
    status === "incomplete_expired" ||
    status === "incomplete" ||
    status === "paused" ||
    status === "trialing"
  ) {
    return "canceled";
  }
  return "active";
}

function customFieldValue(fields: unknown, matcher: RegExp): string | null {
  if (!Array.isArray(fields)) return null;
  for (const field of fields) {
    const record = asRecord(field);
    if (!record) continue;
    const key = asString(record.key) ?? "";
    const labelRecord = asRecord(record.label);
    const label =
      asString(labelRecord?.custom) ??
      asString(record.label) ??
      asString(record.name) ??
      "";
    if (!matcher.test(`${key} ${label}`)) continue;
    const text = asRecord(record.text);
    const dropdown = asRecord(record.dropdown);
    const numeric = asRecord(record.numeric);
    return (
      asString(text?.value) ??
      asString(dropdown?.value) ??
      asString(numeric?.value) ??
      asString(record.value)
    );
  }
  return null;
}

function metadataValue(metadata: unknown, keys: string[]): string | null {
  const record = asRecord(metadata);
  if (!record) return null;
  for (const key of keys) {
    const value = asString(record[key]);
    if (value) return value;
  }
  return null;
}

function subscriptionPrice(subscription: JsonRecord): {
  amount: number;
  interval: StripePlanInterval | null;
  priceId: string | null;
  monthlyAmount: number;
  planKnown: boolean;
  listingTier: ListingTier | null;
  dealKind: DealKind;
} {
  const items = asRecord(subscription.items);
  const data = Array.isArray(items?.data) ? items.data : [];
  let monthlyAmount = 0;
  let amount = 0;
  let interval: StripePlanInterval | null = "month";
  let priceId: string | null = null;
  let listingTier: ListingTier | null = null;
  let dealKind: DealKind = "none";
  let planKnown = false;

  for (const row of data) {
    const first = asRecord(row);
    const price = asRecord(first?.price) ?? asRecord(first?.plan);
    const unitAmount =
      asNumber(price?.unit_amount) ?? asNumber(price?.amount) ?? null;
    const recurring = asRecord(price?.recurring);
    const intervalRaw =
      asString(recurring?.interval) ?? asString(price?.interval) ?? null;
    const itemInterval: StripePlanInterval | null =
      intervalRaw === "year" || intervalRaw === "month" ? intervalRaw : "month";
    const intervalCount = asNumber(recurring?.interval_count) ?? 1;
    const quantity = asNumber(first?.quantity) ?? 1;
    const id = asString(price?.id);
    if (!priceId) priceId = id;
    interval = itemInterval;
    amount += dollarsFromCents(unitAmount) * quantity;
    const mapped = resolvePricePlan(id);
    if (mapped) {
      planKnown = true;
      listingTier = mapped.listingTier;
      dealKind = mapped.dealKind;
      monthlyAmount += mapped.monthlyAmount * quantity;
    } else if (unitAmount != null) {
      monthlyAmount += monthlyFromUnitAmountCents(
        unitAmount,
        itemInterval,
        intervalCount,
        quantity,
      );
    }
  }

  return {
    amount,
    interval,
    priceId,
    monthlyAmount: Math.round(monthlyAmount * 100) / 100,
    planKnown,
    listingTier,
    dealKind,
  };
}

function invoiceSubscriptionId(invoice: JsonRecord): string | null {
  const direct = nestedId(invoice.subscription);
  if (direct) return direct;
  const parent = asRecord(invoice.parent);
  const details = asRecord(parent?.subscription_details);
  return nestedId(details?.subscription);
}

export function matchVendor(
  vendors: Vendor[],
  input: {
    email?: string | null;
    customerId?: string | null;
    businessName?: string | null;
  },
): { vendor?: Vendor; fuzzyOnly?: boolean } {
  const email = input.email?.trim().toLowerCase();
  const customerId = input.customerId?.trim();
  const businessName = input.businessName ? normalizeName(input.businessName) : "";

  if (customerId) {
    const byCustomer = vendors.find((vendor) => vendor.stripeCustomerId === customerId);
    if (byCustomer) return { vendor: byCustomer };
  }
  if (email) {
    const byEmail = vendors.find(
      (vendor) => vendor.email?.trim().toLowerCase() === email,
    );
    if (byEmail) return { vendor: byEmail };
  }
  if (businessName) {
    const exact = vendors.find((vendor) => {
      const names = [vendor.displayName, vendor.name].map(normalizeName);
      return names.some((name) => name === businessName);
    });
    if (exact) return { vendor: exact };
    const fuzzy = vendors.find((vendor) => {
      const names = [vendor.displayName, vendor.name].map(normalizeName);
      return names.some(
        (name) => name.includes(businessName) || businessName.includes(name),
      );
    });
    if (fuzzy) return { vendor: fuzzy, fuzzyOnly: true };
  }
  return {};
}

function unknownPriceException(input: {
  subscriptionId: string | null;
  priceId: string | null;
  businessName: string | null;
}): ExceptionItem {
  const label = input.businessName || input.subscriptionId || "Unknown price";
  return {
    id: `ex-stripe-unknown-price-${input.subscriptionId ?? input.priceId ?? "x"}`,
    type: "billing",
    entityId: input.subscriptionId ?? `price-${input.priceId}`,
    entityLabel: label,
    title: `Unknown Stripe price ${input.priceId ?? "(missing)"}`,
    why: "Subscription arrived with a price ID that is not in the Studio price map. No access granted and MRR excluded until mapped.",
    confidence: 0.99,
    evidence: [{ label: "Studio vendors", href: "/admin/vendors" }],
    impact: "Billing review · unknown price",
    revenueImpact: 0,
    recommendation: "Map the price ID or refund/correct the subscription in Stripe.",
    status: "open",
    reasonCode: "DATA_DOMAIN_PARKED",
    scoring: {
      mrrAtStake: 0,
      dealKind: "none",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: false,
      hoursToDeadline: 24,
      ownerOperated: false,
      liveProfile: false,
      unverified: true,
      anchorsOpen: 0,
      preferredOpen: 0,
      lastPreferredSeat: false,
      effortMinutes: 20,
      listingTier: "basic",
    },
    agentStatus: "idle",
  };
}

function vendorPatchForPayment(input: {
  vendor: Vendor;
  listingTier: ListingTier | null;
  monthlyAmount: number;
  billingStatus: BillingStatus;
  customerId: string | null;
  subscriptionId: string | null;
  grantAccess: boolean;
}): Partial<Vendor> {
  if (!input.grantAccess) {
    return {
      billingStatus: input.billingStatus,
      stripeCustomerId: input.customerId ?? input.vendor.stripeCustomerId ?? null,
      stripeSubscriptionId:
        input.subscriptionId ?? input.vendor.stripeSubscriptionId ?? null,
    };
  }
  const nextTier = input.listingTier ?? input.vendor.listingTier;
  return {
    listingTier: nextTier,
    preferred:
      nextTier === "preferred" || nextTier === "anchor"
        ? true
        : input.vendor.preferred,
    claimed: true,
    pipelineStage:
      input.billingStatus === "canceled" ? input.vendor.pipelineStage : "active-preferred",
    mrr: input.billingStatus === "canceled" ? 0 : input.monthlyAmount,
    billingStatus: input.billingStatus,
    stripeCustomerId: input.customerId ?? input.vendor.stripeCustomerId ?? null,
    stripeSubscriptionId:
      input.subscriptionId ?? input.vendor.stripeSubscriptionId ?? null,
    email: input.vendor.email,
    activatedAt: input.vendor.activatedAt ?? todayIso(),
  };
}

let stripeProcessFaultForTests: (() => void) | null = null;

export function setStripeProcessFaultForTests(fault: (() => void) | null): void {
  stripeProcessFaultForTests = fault;
}

function unpaidCheckoutException(input: {
  checkoutSessionId: string | null;
  customerId: string | null;
  email: string | null;
  businessName: string | null;
}): ExceptionItem {
  const entityLabel = input.businessName || input.email || "New Stripe customer";
  const entityToken = normalizeName(
    input.customerId || input.email || input.checkoutSessionId || "x",
  ).replace(/\s+/g, "-");
  return {
    id: `ex-stripe-unpaid-${entityToken}`,
    type: "founding-pitch",
    entityId: `stripe-unpaid-${input.customerId || input.email || input.checkoutSessionId || "x"}`,
    entityLabel,
    title: `${entityLabel} checkout payment is unpaid`,
    why: "checkout.session.completed arrived with payment_status unpaid. The vendor stays inactive until the payment clears.",
    confidence: 0.95,
    evidence: [{ label: "Studio vendors", href: "/admin/vendors" }],
    impact: "ACH pending · listing unpublished",
    revenueImpact: 0,
    recommendation:
      "Watch for the bank transfer to clear. Do not activate the vendor from this unpaid checkout.",
    status: "open",
    reasonCode: "REV_FOUNDING_BATCH",
    scoring: {
      mrrAtStake: 0,
      dealKind: "preferred",
      inactiveEntity: true,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: true,
      hoursToDeadline: 4,
      ownerOperated: true,
      liveProfile: false,
      unverified: true,
      anchorsOpen: 1,
      preferredOpen: 2,
      lastPreferredSeat: false,
      effortMinutes: 15,
      listingTier: "preferred",
    },
    agentStatus: "idle",
  };
}

async function existingOnboardingException(entityId: string) {
  const exceptions = await listExceptions();
  return exceptions.find(
    (item) => item.entityId === entityId && item.status === "open",
  );
}

function findPaymentForRefund(
  payments: StripePaymentRecord[],
  chargeId: string | null,
  paymentIntentId: string | null,
): StripePaymentRecord | undefined {
  if (chargeId) {
    const byCharge = payments.find((item) => item.chargeId === chargeId);
    if (byCharge) return byCharge;
  }
  if (paymentIntentId) {
    return payments.find((item) => item.paymentIntentId === paymentIntentId);
  }
  return undefined;
}

export async function processStripeEvent(
  event: JsonRecord,
): Promise<StripeProcessResult> {
  const eventId = asString(event.id);
  const eventType = asString(event.type) ?? "unknown";
  if (!eventId) {
    return {
      handled: false,
      duplicate: false,
      eventType,
      vendorId: null,
      createdExceptionId: null,
    };
  }

  const dedupe = getBillingDedupeStore();
  if (!dedupe) {
    return {
      handled: false,
      duplicate: false,
      eventType,
      vendorId: null,
      createdExceptionId: null,
      storageUnavailable: true,
    };
  }

  const claimRecord: BillingEventRecord = {
    id: eventId,
    type: eventType,
    created: asNumber(event.created),
    livemode: typeof event.livemode === "boolean" ? event.livemode : null,
    state: "pending",
    receivedAt: new Date().toISOString(),
  };
  const claim = await dedupe.claimEvent(eventId, claimRecord);
  if (claim.status === "unavailable") {
    return {
      handled: false,
      duplicate: false,
      eventType,
      vendorId: null,
      createdExceptionId: null,
      storageUnavailable: true,
    };
  }
  if (claim.status === "duplicate") {
    const existing = await dedupe.getEvent(eventId);
    if (existing?.state !== "processed") {
      return {
        handled: false,
        duplicate: false,
        eventType,
        vendorId: null,
        createdExceptionId: null,
        storageUnavailable: true,
      };
    }
    return {
      handled: true,
      duplicate: true,
      eventType,
      vendorId: null,
      createdExceptionId: null,
    };
  }
  const claimToken = claim.claimToken;

  if (!HANDLED_EVENTS.has(eventType)) {
    await dedupe.markProcessed(eventId, claimToken);
    return {
      handled: false,
      duplicate: false,
      eventType,
      vendorId: null,
      createdExceptionId: null,
    };
  }

  try {
    stripeProcessFaultForTests?.();
    const object = asRecord(asRecord(event.data)?.object) ?? {};
    const vendors = await listVendors();
    const ledger = await listStripeSubscriptions();
    const payments = await listStripePayments();

    // --- Refunds ---
    if (
      eventType === "refund.created" ||
      eventType === "refund.updated" ||
      eventType === "refund.failed" ||
      eventType === "charge.refunded"
    ) {
      const chargeId =
        eventType === "charge.refunded"
          ? asString(object.id)
          : nestedId(object.charge);
      const paymentIntentId = nestedId(object.payment_intent);
      const amountCents =
        eventType === "charge.refunded"
          ? asNumber(object.amount_refunded) ?? 0
          : asNumber(object.amount) ?? 0;
      const status =
        eventType === "refund.failed"
          ? "failed"
          : asString(object.status) ?? "succeeded";
      const payment = findPaymentForRefund(payments, chargeId, paymentIntentId);
      const priorRefunds = await listStripeRefunds();
      const isChargeRefunded = eventType === "charge.refunded";
      // Only synthesize a charge-refunded row when no real re_ row exists yet.
      const shouldSynthesize =
        isChargeRefunded &&
        Boolean(chargeId) &&
        !hasRealRefundForCharge(priorRefunds, chargeId, paymentIntentId);
      const refundId = isChargeRefunded
        ? shouldSynthesize && chargeId
          ? synthesizedChargeRefundId(chargeId)
          : null
        : asString(object.id);
      const refund: StripeRefundRecord | null =
        refundId == null
          ? null
          : {
              id: refundId,
              paymentId: payment?.id ?? null,
              chargeId,
              paymentIntentId,
              amountCents,
              status,
              updatedAt: new Date().toISOString(),
            };
      // Real refunds supersede any synthesized companion for the same charge.
      const removeRefundIds =
        !isChargeRefunded && chargeId
          ? synthesizedRefundIdsForCharge(priorRefunds, chargeId)
          : [];
      let paymentPatch: StripePaymentRecord | null = null;
      let vendorPatch: Partial<Vendor> | undefined;
      let vendorId: string | undefined;
      if (payment) {
        const byId = new Map<string, StripeRefundRecord>();
        for (const row of priorRefunds) {
          if (removeRefundIds.includes(row.id)) continue;
          if (
            row.paymentId === payment.id ||
            (chargeId && row.chargeId === chargeId) ||
            (paymentIntentId && row.paymentIntentId === paymentIntentId)
          ) {
            byId.set(row.id, row);
          }
        }
        if (refund) byId.set(refund.id, refund);
        let refundedCents = 0;
        if (isChargeRefunded) {
          // Stripe's amount_refunded is cumulative — never add it as an extra row.
          refundedCents = Math.min(payment.amountCents, amountCents);
        } else {
          for (const row of byId.values()) {
            if (isSynthesizedChargeRefundId(row.id)) continue;
            if (row.status === "failed" || row.status === "canceled") continue;
            refundedCents += row.amountCents;
          }
          refundedCents = Math.min(payment.amountCents, refundedCents);
        }
        paymentPatch = {
          ...payment,
          chargeId: payment.chargeId ?? chargeId,
          amountRefundedCents: refundedCents,
          status:
            refundedCents <= 0
              ? "paid"
              : refundedCents >= payment.amountCents
                ? "refunded"
                : "partially_refunded",
          updatedAt: new Date().toISOString(),
        };
        if (payment.vendorId && status !== "failed") {
          vendorId = payment.vendorId;
          const vendor = vendors.find((item) => item.id === payment.vendorId);
          if (vendor) {
            const flagId = refund?.id ?? `refund:${chargeId ?? eventId}`;
            vendorPatch = {
              billingReviewFlags: Array.from(
                new Set([...(vendor.billingReviewFlags ?? []), `refund:${flagId}`]),
              ),
            };
          }
        }
      }
      const committed = await commitStripeProcessing({
        eventId,
        refund,
        removeRefundIds,
        payment: paymentPatch,
        vendorId,
        vendorPatch,
      });
      if (!committed.duplicate) {
        await sendGrokWebhook({
          eventType: "stripe_refund_updated",
          vendorId: vendorId ?? null,
          vendorName: null,
          category: null,
          actionTaken: eventType,
          note: `Refund ${refund?.id ?? chargeId ?? eventId} status=${status} amount_cents=${amountCents}`,
          recommendedAction: "Review refund impact; MRR changes only with subscription state.",
        });
      }
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: committed.duplicate,
        eventType,
        vendorId: vendorId ?? null,
        createdExceptionId: null,
      };
    }

    // --- Disputes ---
    if (eventType.startsWith("charge.dispute.")) {
      const disputeId = asString(object.id) ?? eventId;
      const chargeId = nestedId(object.charge);
      const paymentIntentId = nestedId(object.payment_intent);
      const amountCents = asNumber(object.amount) ?? 0;
      const status = asString(object.status) ?? eventType;
      const reason = asString(object.reason);
      const evidence = asRecord(object.evidence_details);
      const evidenceDueBy = evidence
        ? asString(evidence.due_by) ??
          (asNumber(evidence.due_by)
            ? new Date((asNumber(evidence.due_by) as number) * 1000).toISOString()
            : null)
        : null;
      const payment = findPaymentForRefund(payments, chargeId, paymentIntentId);
      const dispute: StripeDisputeRecord = {
        id: disputeId,
        chargeId,
        paymentIntentId,
        amountCents,
        status,
        reason,
        evidenceDueBy,
        updatedAt: new Date().toISOString(),
      };
      let paymentPatch: StripePaymentRecord | null = null;
      let vendorPatch: Partial<Vendor> | undefined;
      let vendorId: string | undefined;
      if (payment) {
        paymentPatch = {
          ...payment,
          status:
            eventType === "charge.dispute.closed" && status === "won"
              ? payment.amountRefundedCents > 0
                ? "partially_refunded"
                : "paid"
              : eventType === "charge.dispute.closed" && status === "lost"
                ? "lost_dispute"
                : "open_dispute",
          updatedAt: new Date().toISOString(),
        };
        if (payment.vendorId) {
          vendorId = payment.vendorId;
          const vendor = vendors.find((item) => item.id === payment.vendorId);
          if (vendor) {
            vendorPatch = {
              billingReviewFlags: Array.from(
                new Set([...(vendor.billingReviewFlags ?? []), `dispute:${dispute.id}`]),
              ),
            };
          }
        }
      }
      const committed = await commitStripeProcessing({
        eventId,
        dispute,
        payment: paymentPatch,
        vendorId,
        vendorPatch,
        exception: !payment
          ? {
              id: `ex-stripe-dispute-${disputeId}`,
              type: "billing",
              entityId: disputeId,
              entityLabel: "Unmatched dispute",
              title: "Stripe dispute with no matched payment",
              why: "A dispute arrived before/without a matching Studio payment record.",
              confidence: 0.9,
              evidence: [],
              impact: "Billing review",
              revenueImpact: dollarsFromCents(amountCents),
              recommendation: "Match the charge to a payment and review evidence deadline.",
              status: "open",
              reasonCode: "DATA_DOMAIN_PARKED",
              scoring: {
                mrrAtStake: 0,
                dealKind: "none",
                inactiveEntity: false,
                wrongContact: false,
                parkedUrl: false,
                lowReview: false,
                preferredListing: false,
                hoursToDeadline: 48,
                ownerOperated: false,
                liveProfile: false,
                unverified: true,
                anchorsOpen: 0,
                preferredOpen: 0,
                lastPreferredSeat: false,
                effortMinutes: 30,
                listingTier: "basic",
              },
              agentStatus: "idle",
            }
          : undefined,
      });
      if (!committed.duplicate) {
        await sendGrokWebhook({
          eventType: "stripe_dispute_updated",
          vendorId: vendorId ?? null,
          vendorName: null,
          category: null,
          actionTaken: eventType,
          note: `Dispute ${disputeId} status=${status}${
            evidenceDueBy ? ` evidence_due=${evidenceDueBy}` : ""
          }`,
          recommendedAction: "Review dispute; do not auto-unclaim.",
        });
      }
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: committed.duplicate,
        eventType,
        vendorId: vendorId ?? null,
        createdExceptionId: null,
      };
    }

    // --- Checkout / subscription / invoice ---
    let customerId: string | null = nestedId(object.customer);
    let email =
      asString(object.customer_email) ??
      asString(asRecord(object.customer_details)?.email) ??
      asString(object.receipt_email);
    let businessName =
      customFieldValue(object.custom_fields, /business|company|vendor/i) ??
      metadataValue(object.metadata, ["businessName", "business_name", "company"]) ??
      asString(asRecord(object.customer_details)?.name) ??
      asString(object.customer_name);
    let subscriptionId =
      eventType.startsWith("customer.subscription.")
        ? asString(object.id)
        : nestedId(object.subscription) ?? invoiceSubscriptionId(object);
    const checkoutSessionId =
      eventType.startsWith("checkout.session.") ? asString(object.id) : null;
    const mode = asString(object.mode);
    const paymentStatus = asString(object.payment_status);

    // ACH / async debit failed: keep the vendor unclaimed and do not rewrite
    // the subscription ledger to active.
    if (eventType === "checkout.session.async_payment_failed") {
      const matched = matchVendor(vendors, { email, customerId, businessName });
      const vendor = matched.fuzzyOnly ? undefined : matched.vendor;
      const entityLabel = businessName || email || "New Stripe customer";
      const entityToken = normalizeName(
        customerId || email || checkoutSessionId || "x",
      ).replace(/\s+/g, "-");
      let exception: ExceptionItem | undefined = {
        id: `ex-stripe-ach-failed-${entityToken}`,
        type: "founding-pitch",
        entityId: `stripe-${customerId || email || checkoutSessionId || "x"}`,
        entityLabel,
        title: `${entityLabel} ACH payment failed`,
        why: "Checkout async payment failed. The vendor stays unclaimed until a successful payment.",
        confidence: 0.95,
        evidence: [{ label: "Studio vendors", href: "/admin/vendors" }],
        impact: "ACH failed · listing unpublished",
        revenueImpact: 0,
        recommendation: "Contact the vendor and retry checkout or collect another payment method.",
        status: "open",
        reasonCode: "REV_FOUNDING_BATCH",
        scoring: {
          mrrAtStake: 0,
          dealKind: "preferred",
          inactiveEntity: true,
          wrongContact: false,
          parkedUrl: false,
          lowReview: false,
          preferredListing: true,
          hoursToDeadline: 4,
          ownerOperated: true,
          liveProfile: false,
          unverified: true,
          anchorsOpen: 1,
          preferredOpen: 2,
          lastPreferredSeat: false,
          effortMinutes: 15,
          listingTier: "preferred",
        },
        agentStatus: "idle",
      };
      const alreadyOpen = await existingOnboardingException(exception.entityId);
      if (alreadyOpen) exception = undefined;
      const committed = await commitStripeProcessing({
        eventId,
        vendorId: vendor?.id,
        exception,
        skipVendorActivation: true,
      });
      if (!committed.duplicate) {
        await sendGrokWebhook({
          eventType: "stripe_payment_failed",
          exceptionId: exception?.id ?? null,
          vendorId: vendor?.id ?? null,
          vendorName: vendor?.displayName ?? businessName ?? email,
          category: vendor?.category ?? null,
          actionTaken: eventType,
          note: `ACH checkout payment failed for ${
            vendor?.displayName ?? businessName ?? email ?? "a vendor"
          }. Listing stays unclaimed.`,
          recommendedAction:
            exception?.recommendation ??
            "Follow up on the failed ACH payment before granting access.",
        });
      }
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: committed.duplicate,
        eventType,
        vendorId: vendor?.id ?? null,
        createdExceptionId: committed.duplicate ? null : exception?.id ?? null,
      };
    }

    // One-time payment checkout: payments ledger only, never MRR / activation.
    if (
      (eventType === "checkout.session.completed" ||
        eventType === "checkout.session.async_payment_succeeded") &&
      mode === "payment"
    ) {
      if (paymentStatus && paymentStatus !== "paid") {
        if (eventType === "checkout.session.completed" && paymentStatus === "unpaid") {
          return finishUnpaidCheckout({
            dedupe,
            eventId,
            claimToken,
            eventType,
            checkoutSessionId,
            customerId,
            email,
            businessName,
          });
        }
        await dedupe.markProcessed(eventId, claimToken);
        return {
          handled: true,
          duplicate: false,
          eventType,
          vendorId: null,
          createdExceptionId: null,
        };
      }
      const amountCents = asNumber(object.amount_total) ?? 0;
      const matched = matchVendor(vendors, { email, customerId, businessName });
      const paymentIntentId = nestedId(object.payment_intent);
      const priorRefunds = await listStripeRefunds();
      const pendingRefundCents = priorRefunds
        .filter(
          (row) =>
            !isSynthesizedChargeRefundId(row.id) &&
            row.status !== "failed" &&
            row.status !== "canceled" &&
            ((paymentIntentId && row.paymentIntentId === paymentIntentId) ||
              row.paymentId === `pay:cs:${checkoutSessionId}`),
        )
        .reduce((sum, row) => sum + row.amountCents, 0);
      const refundedCents = Math.min(amountCents, pendingRefundCents);
      const payment: StripePaymentRecord = {
        id: `pay:cs:${checkoutSessionId}`,
        kind: "checkout",
        checkoutSessionId,
        invoiceId: null,
        paymentIntentId,
        chargeId: null,
        customerId,
        customerEmail: email,
        businessName,
        amountCents,
        amountRefundedCents: refundedCents,
        currency: asString(object.currency) ?? "usd",
        status:
          refundedCents <= 0
            ? "paid"
            : refundedCents >= amountCents
              ? "refunded"
              : "partially_refunded",
        vendorId: matched.fuzzyOnly ? null : matched.vendor?.id ?? null,
        updatedAt: new Date().toISOString(),
      };
      const committed = await commitStripeProcessing({
        eventId,
        payment,
        skipVendorActivation: true,
      });
      if (!committed.duplicate) {
        await sendGrokWebhook({
          eventType: "stripe_payment_received",
          vendorId: payment.vendorId,
          vendorName: businessName ?? email,
          category: null,
          actionTaken: eventType,
          note: `One-time Stripe payment of $${(amountCents / 100).toFixed(2)} (not MRR).`,
          recommendedAction: "Review one-time payment; no subscription seat granted.",
        });
      }
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: committed.duplicate,
        eventType,
        vendorId: payment.vendorId,
        createdExceptionId: null,
      };
    }

    if (eventType === "checkout.session.completed" && mode === "setup") {
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: false,
        eventType,
        vendorId: null,
        createdExceptionId: null,
      };
    }

    // Unpaid subscription checkout: no activation.
    if (
      eventType === "checkout.session.completed" &&
      mode === "subscription" &&
      paymentStatus !== "paid"
    ) {
      if (paymentStatus === "unpaid") {
        return finishUnpaidCheckout({
          dedupe,
          eventId,
          claimToken,
          eventType,
          checkoutSessionId,
          customerId,
          email,
          businessName,
        });
      }
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: false,
        eventType,
        vendorId: null,
        createdExceptionId: null,
      };
    }

    // Async success still requires a paid checkout before activation.
    if (
      eventType === "checkout.session.async_payment_succeeded" &&
      mode === "subscription" &&
      paymentStatus &&
      paymentStatus !== "paid"
    ) {
      await dedupe.markProcessed(eventId, claimToken);
      return {
        handled: true,
        duplicate: false,
        eventType,
        vendorId: null,
        createdExceptionId: null,
      };
    }

    let price = {
      amount: 0,
      interval: "month" as StripePlanInterval | null,
      priceId: null as string | null,
      monthlyAmount: 0,
      planKnown: false,
      listingTier: null as ListingTier | null,
      dealKind: "none" as DealKind,
    };
    let status = "active";

    if (eventType.startsWith("customer.subscription.")) {
      price = subscriptionPrice(object);
      status =
        eventType === "customer.subscription.deleted"
          ? "canceled"
          : asString(object.status) ?? "active";
      email =
        email ??
        metadataValue(object.metadata, ["email", "customer_email"]) ??
        null;
      businessName =
        businessName ??
        metadataValue(object.metadata, ["businessName", "business_name", "company"]);
    } else if (eventType === "checkout.session.completed" || eventType === "checkout.session.async_payment_succeeded") {
      // Prefer linked subscription price when present; otherwise leave unknown.
      const prior = ledger.find((item) => item.id === subscriptionId);
      if (prior) {
        price = {
          amount: prior.amount,
          interval: prior.interval,
          priceId: prior.priceId,
          monthlyAmount: prior.monthlyAmount,
          planKnown: Boolean(resolvePricePlan(prior.priceId)),
          listingTier: prior.listingTier,
          dealKind: prior.dealKind,
        };
        status = prior.status;
      }
      if (paymentStatus === "paid") status = "active";
    } else if (eventType === "invoice.paid" || eventType === "invoice.payment_failed") {
      const prior = ledger.find((item) => item.id === subscriptionId);
      if (prior) {
        // Invoices never overwrite subscription price/tier; only status follow-up.
        price = {
          amount: prior.amount,
          interval: prior.interval,
          priceId: prior.priceId,
          monthlyAmount: prior.monthlyAmount,
          planKnown: Boolean(resolvePricePlan(prior.priceId)),
          listingTier: prior.listingTier,
          dealKind: prior.dealKind,
        };
        status =
          eventType === "invoice.payment_failed" ? "past_due" : prior.status;
        email = email ?? prior.customerEmail;
        businessName = businessName ?? prior.businessName;
        customerId = customerId ?? prior.customerId;
        subscriptionId = subscriptionId ?? prior.id;
      } else if (eventType === "invoice.payment_failed") {
        status = "past_due";
      } else {
        // Standalone invoice with no known subscription: payment ledger only.
        const amountPaid = asNumber(object.amount_paid) ?? asNumber(object.total) ?? 0;
        const invoiceId = asString(object.id);
        const payment: StripePaymentRecord = {
          id: `pay:in:${invoiceId}`,
          kind: "invoice",
          checkoutSessionId: null,
          invoiceId,
          paymentIntentId: nestedId(object.payment_intent),
          chargeId: nestedId(object.charge),
          customerId,
          customerEmail: email,
          businessName,
          amountCents: amountPaid,
          amountRefundedCents: 0,
          currency: asString(object.currency) ?? "usd",
          status: "paid",
          vendorId: null,
          updatedAt: new Date().toISOString(),
        };
        const committed = await commitStripeProcessing({
          eventId,
          payment,
          skipVendorActivation: true,
        });
        await dedupe.markProcessed(eventId, claimToken);
        return {
          handled: true,
          duplicate: committed.duplicate,
          eventType,
          vendorId: null,
          createdExceptionId: null,
        };
      }
    }

    const mapped = resolvePricePlan(price.priceId);
    if (mapped) {
      price = {
        ...price,
        planKnown: true,
        listingTier: mapped.listingTier,
        dealKind: mapped.dealKind,
        monthlyAmount: mapped.monthlyAmount,
        interval: mapped.interval,
      };
    }

    const billingStatus = billingStatusFromStripe(status);
    const matched = matchVendor(vendors, { email, customerId, businessName });
    const vendor = matched.fuzzyOnly ? undefined : matched.vendor;
    const recordId = subscriptionId ?? eventId;
    // Grant listing access only after payment is confirmed. Subscription
    // created/updated still updates the ledger (status/MRR) without unlocking.
    const paymentConfirmed =
      paymentStatus === "paid" ||
      eventType === "invoice.paid" ||
      (eventType === "checkout.session.async_payment_succeeded" &&
        paymentStatus !== "unpaid" &&
        paymentStatus !== "no_payment_required");
    const grantAccess =
      price.planKnown &&
      billingStatus === "active" &&
      Boolean(subscriptionId) &&
      paymentConfirmed;

    const subscription: StripeSubscriptionRecord | null = subscriptionId
      ? {
          id: recordId,
          customerId,
          customerEmail: email,
          businessName,
          status:
            billingStatus === "canceled"
              ? "canceled"
              : billingStatus === "past_due"
                ? "past_due"
                : status,
          amount: price.amount,
          interval: price.interval,
          monthlyAmount:
            billingStatus === "canceled" || !price.planKnown
              ? 0
              : price.monthlyAmount,
          listingTier: price.planKnown ? price.listingTier : null,
          dealKind: price.planKnown ? price.dealKind : "none",
          vendorId: vendor?.id ?? null,
          checkoutSessionId,
          priceId: price.priceId,
          updatedAt: new Date().toISOString(),
        }
      : null;

    let exception: ExceptionItem | undefined;
    if (!price.planKnown && subscriptionId && price.priceId) {
      exception = unknownPriceException({
        subscriptionId,
        priceId: price.priceId,
        businessName,
      });
    } else if (
      !vendor &&
      grantAccess &&
      (eventType === "checkout.session.completed" ||
        eventType === "customer.subscription.created")
    ) {
      exception = {
        id: `ex-stripe-onboard-${normalizeName(customerId || email || "x").replace(/\s+/g, "-")}`,
        type: "founding-pitch",
        entityId: `stripe-${customerId || email || "x"}`,
        entityLabel: businessName || email || "New Stripe customer",
        title: `${businessName || email || "Customer"} paid and needs a published listing`,
        why: "Paid subscription has no matched vendor row yet.",
        confidence: 0.95,
        evidence: [{ label: "Studio vendors", href: "/admin/vendors" }],
        impact: "Paid onboarding · listing unpublished",
        revenueImpact: price.monthlyAmount,
        recommendation: "Match or create the vendor listing.",
        status: "open",
        reasonCode: "REV_FOUNDING_BATCH",
        scoring: {
          mrrAtStake: price.monthlyAmount,
          dealKind: price.dealKind === "none" ? "preferred" : price.dealKind,
          inactiveEntity: false,
          wrongContact: false,
          parkedUrl: false,
          lowReview: false,
          preferredListing: true,
          hoursToDeadline: 4,
          ownerOperated: true,
          liveProfile: true,
          unverified: false,
          anchorsOpen: 1,
          preferredOpen: 2,
          lastPreferredSeat: false,
          effortMinutes: 15,
          listingTier: price.listingTier ?? "preferred",
        },
        agentStatus: "idle",
      };
      const alreadyOpen = await existingOnboardingException(exception.entityId);
      if (alreadyOpen) exception = undefined;
    }

    const vendorPatch = vendor
      ? vendorPatchForPayment({
          vendor,
          listingTier: price.listingTier,
          monthlyAmount: price.monthlyAmount,
          billingStatus:
            eventType === "invoice.payment_failed" ? "past_due" : billingStatus,
          customerId,
          subscriptionId: subscriptionId ?? vendor.stripeSubscriptionId ?? null,
          grantAccess: Boolean(grantAccess && price.planKnown),
        })
      : undefined;

    const committed = await commitStripeProcessing({
      eventId,
      subscription,
      vendorId: vendor?.id,
      vendorPatch,
      exception,
      skipVendorActivation: !grantAccess || !price.planKnown,
    });

    if (!committed.duplicate) {
      if (
        (eventType === "checkout.session.completed" ||
          eventType === "checkout.session.async_payment_succeeded") &&
        paymentStatus === "paid" &&
        mode === "subscription"
      ) {
        await sendGrokWebhook({
          eventType: "stripe_payment_received",
          exceptionId: exception?.id ?? null,
          vendorId: vendor?.id ?? exception?.entityId ?? null,
          vendorName: vendor?.displayName ?? businessName ?? email,
          category: vendor?.category ?? null,
          reasonCode: exception?.reasonCode ?? null,
          actionTaken: eventType,
          note: `${vendor?.displayName ?? businessName ?? email ?? "A vendor"} completed a paid subscription checkout ($${price.monthlyAmount}/mo equivalent).`,
          recommendedAction:
            exception?.recommendation ??
            "Confirm the live listing, badge, and welcome note.",
        });
      }
      if (eventType === "invoice.payment_failed") {
        await sendGrokWebhook({
          eventType: "stripe_payment_failed",
          vendorId: vendor?.id ?? null,
          vendorName: vendor?.displayName ?? businessName ?? email,
          category: vendor?.category ?? null,
          actionTaken: "invoice.payment_failed",
          note: `Stripe invoice payment failed for ${
            vendor?.displayName ?? businessName ?? email ?? "a subscriber"
          }.`,
          recommendedAction:
            "Call or email the vendor; MRR moves to at-risk until active again.",
        });
      }
    }

    await dedupe.markProcessed(eventId, claimToken);
    return {
      handled: true,
      duplicate: committed.duplicate,
      eventType,
      vendorId: vendor?.id ?? null,
      createdExceptionId: committed.duplicate ? null : exception?.id ?? null,
    };
  } catch {
    // Processing failed after the pending claim. Clear it so the Stripe retry is not skipped.
    try {
      await dedupe.releaseEvent(eventId, claimToken);
    } catch {
      // The pending TTL still lets a later retry reclaim the event.
    }
    return {
      handled: false,
      duplicate: false,
      eventType,
      vendorId: null,
      createdExceptionId: null,
      storageUnavailable: true,
    };
  }
}

async function finishUnpaidCheckout(input: {
  dedupe: NonNullable<ReturnType<typeof getBillingDedupeStore>>;
  eventId: string;
  claimToken: string;
  eventType: string;
  checkoutSessionId: string | null;
  customerId: string | null;
  email: string | null;
  businessName: string | null;
}): Promise<StripeProcessResult> {
  let exception: ExceptionItem | undefined = unpaidCheckoutException(input);
  const alreadyOpen = await existingOnboardingException(exception.entityId);
  if (alreadyOpen) exception = undefined;
  const committed = await commitStripeProcessing({
    eventId: input.eventId,
    exception,
    skipVendorActivation: true,
  });
  if (!committed.duplicate) {
    await sendStripeUnpaidCheckoutAlert({
      eventId: input.eventId,
      sessionId: input.checkoutSessionId,
      email: input.email,
      businessName: input.businessName,
    });
  }
  await input.dedupe.markProcessed(input.eventId, input.claimToken);
  return {
    handled: true,
    duplicate: committed.duplicate,
    eventType: input.eventType,
    vendorId: null,
    createdExceptionId: committed.duplicate ? null : exception?.id ?? null,
  };
}
