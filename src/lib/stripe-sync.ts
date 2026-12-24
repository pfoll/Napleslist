import { sendGrokWebhook } from "@/lib/grok-webhook";
import {
  commitStripeProcessing,
  listExceptions,
  listStripeSubscriptions,
  listVendors,
} from "@/lib/store";
import type {
  BillingStatus,
  DealKind,
  ExceptionItem,
  ListingTier,
  StripePlanInterval,
  StripeSubscriptionRecord,
  Vendor,
} from "@/lib/types";

const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
]);

type JsonRecord = Record<string, unknown>;

export type StripeProcessResult = {
  handled: boolean;
  duplicate: boolean;
  eventType: string;
  vendorId: string | null;
  createdExceptionId: string | null;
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

function monthlyEquivalent(amount: number, interval: StripePlanInterval | null): number {
  if (interval === "year") return Math.round((amount / 12) * 100) / 100;
  return amount;
}

function classifyPlan(
  amount: number,
  interval: StripePlanInterval | null,
): {
  listingTier: ListingTier | null;
  dealKind: DealKind;
} {
  if (interval === "year" && amount >= 999) {
    return { listingTier: "preferred", dealKind: "founding-annual" };
  }
  if (amount >= 750) return { listingTier: null, dealKind: "sponsor" };
  if (amount >= 349) return { listingTier: "anchor", dealKind: "anchor" };
  if (amount >= 99) return { listingTier: "preferred", dealKind: "preferred" };
  return { listingTier: null, dealKind: "none" };
}

function billingStatusFromStripe(status: string | null): BillingStatus {
  if (status === "past_due" || status === "unpaid") return "past_due";
  if (
    status === "canceled" ||
    status === "cancelled" ||
    status === "incomplete_expired"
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
} {
  const items = asRecord(subscription.items);
  const data = Array.isArray(items?.data) ? items.data : [];
  const first = asRecord(data[0]);
  const price = asRecord(first?.price) ?? asRecord(first?.plan);
  const unitAmount =
    asNumber(price?.unit_amount) ??
    asNumber(price?.amount) ??
    asNumber(first?.quantity) ??
    null;
  const recurring = asRecord(price?.recurring);
  const intervalRaw =
    asString(recurring?.interval) ?? asString(price?.interval) ?? null;
  const interval: StripePlanInterval | null =
    intervalRaw === "year" || intervalRaw === "month" ? intervalRaw : "month";
  const quantity = asNumber(first?.quantity) ?? 1;
  return {
    amount: dollarsFromCents(unitAmount) * quantity,
    interval,
    priceId: asString(price?.id),
  };
}

function invoiceSubscriptionId(invoice: JsonRecord): string | null {
  const direct = nestedId(invoice.subscription);
  if (direct) return direct;
  const parent = asRecord(invoice.parent);
  const details = asRecord(parent?.subscription_details);
  return nestedId(details?.subscription);
}

function invoiceAmount(invoice: JsonRecord): {
  amount: number;
  interval: StripePlanInterval | null;
} {
  const lines = asRecord(invoice.lines);
  const data = Array.isArray(lines?.data) ? lines.data : [];
  const first = asRecord(data[0]);
  const price = asRecord(first?.price) ?? asRecord(first?.pricing);
  const recurring = asRecord(price?.recurring);
  const intervalRaw = asString(recurring?.interval);
  const interval: StripePlanInterval | null =
    intervalRaw === "year" || intervalRaw === "month" ? intervalRaw : "month";
  const cents =
    asNumber(invoice.amount_paid) ??
    asNumber(invoice.amount_due) ??
    asNumber(first?.amount) ??
    asNumber(price?.unit_amount);
  return { amount: dollarsFromCents(cents), interval };
}

export function matchVendor(
  vendors: Vendor[],
  input: {
    email?: string | null;
    customerId?: string | null;
    businessName?: string | null;
  },
): Vendor | undefined {
  const email = input.email?.trim().toLowerCase();
  const customerId = input.customerId?.trim();
  const businessName = input.businessName ? normalizeName(input.businessName) : "";

  if (customerId) {
    const byCustomer = vendors.find((vendor) => vendor.stripeCustomerId === customerId);
    if (byCustomer) return byCustomer;
  }
  if (email) {
    const byEmail = vendors.find(
      (vendor) => vendor.email?.trim().toLowerCase() === email,
    );
    if (byEmail) return byEmail;
  }
  if (businessName) {
    return vendors.find((vendor) => {
      const names = [vendor.displayName, vendor.name].map(normalizeName);
      return names.some(
        (name) =>
          name === businessName ||
          name.includes(businessName) ||
          businessName.includes(name),
      );
    });
  }
  return undefined;
}

function onboardingException(input: {
  customerId: string | null;
  email: string | null;
  businessName: string | null;
  amount: number;
  monthlyAmount: number;
  dealKind: DealKind;
  listingTier: ListingTier | null;
}): ExceptionItem {
  const label =
    input.businessName || input.email || input.customerId || "New Stripe customer";
  const entityKey = input.customerId || input.email || label;
  const annual = input.dealKind === "founding-annual";
  return {
    id: `ex-stripe-onboard-${normalizeName(entityKey).replace(/\s+/g, "-")}`,
    type: "founding-pitch",
    entityId: `stripe-${entityKey}`,
    entityLabel: label,
    title: `${label} paid and needs a published listing`,
    why: `${label} completed Stripe Checkout${
      input.email ? ` (${input.email})` : ""
    } but is not in the Naples List directory yet. The paid seat should go live while the payment is fresh.`,
    confidence: 0.96,
    evidence: [
      { label: "Vendor enrollment", href: "/for-vendors?enrolled=true" },
      { label: "Studio vendor desk", href: "/admin/vendors" },
    ],
    impact: "Paid onboarding · listing unpublished",
    revenueImpact: annual ? input.amount : input.monthlyAmount,
    recommendation:
      "Publish the listing today, confirm trade category and contact details, then send the Preferred or Anchor welcome with the embed seal.",
    status: "open",
    reasonCode:
      input.listingTier === "anchor" ? "REV_ANCHOR_READY" : "REV_FOUNDING_BATCH",
    scoring: {
      mrrAtStake: annual ? input.amount : Math.max(input.monthlyAmount, 99),
      dealKind: input.dealKind === "none" ? "preferred" : input.dealKind,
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
      listingTier: input.listingTier ?? "preferred",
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
}): Partial<Vendor> {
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
  };
}

async function existingOnboardingException(entityId: string) {
  const exceptions = await listExceptions();
  return exceptions.find(
    (item) => item.entityId === entityId && item.status === "open",
  );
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
  if (!HANDLED_EVENTS.has(eventType)) {
    return {
      handled: false,
      duplicate: false,
      eventType,
      vendorId: null,
      createdExceptionId: null,
    };
  }

  const object = asRecord(asRecord(event.data)?.object) ?? {};
  const vendors = await listVendors();
  const ledger = await listStripeSubscriptions();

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
  const checkoutSessionId = eventType === "checkout.session.completed" ? asString(object.id) : null;
  let amount = 0;
  let interval: StripePlanInterval | null = "month";
  let priceId: string | null = null;
  let status = "active";

  if (eventType === "checkout.session.completed") {
    amount = dollarsFromCents(asNumber(object.amount_total));
    const guessed = classifyPlan(amount, amount >= 999 ? "year" : "month");
    interval = guessed.dealKind === "founding-annual" ? "year" : "month";
    status = asString(object.payment_status) === "unpaid" ? "incomplete" : "active";
  } else if (eventType.startsWith("customer.subscription.")) {
    const price = subscriptionPrice(object);
    amount = price.amount;
    interval = price.interval;
    priceId = price.priceId;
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
  } else {
    const prior = ledger.find(
      (item) =>
        item.id === subscriptionId ||
        (customerId != null && item.customerId === customerId),
    );
    const invoice = invoiceAmount(object);
    amount = prior?.amount || invoice.amount;
    interval = prior?.interval ?? invoice.interval;
    priceId = prior?.priceId ?? null;
    status = eventType === "invoice.payment_failed" ? "past_due" : prior?.status ?? "active";
    email = email ?? prior?.customerEmail ?? null;
    businessName = businessName ?? prior?.businessName ?? asString(object.customer_name);
    subscriptionId = subscriptionId ?? prior?.id ?? null;
    customerId = customerId ?? prior?.customerId ?? null;
  }

  if ((!amount || amount <= 0) && subscriptionId) {
    const prior = ledger.find((item) => item.id === subscriptionId);
    if (prior) {
      amount = prior.amount;
      interval = prior.interval;
      priceId = priceId ?? prior.priceId;
    }
  }

  const plan = classifyPlan(amount, interval);
  const monthlyAmount = monthlyEquivalent(amount, interval);
  const billingStatus = billingStatusFromStripe(status);
  const vendor = matchVendor(vendors, { email, customerId, businessName });
  const recordId = subscriptionId ?? (checkoutSessionId ? `cs:${checkoutSessionId}` : eventId);

  const subscription: StripeSubscriptionRecord = {
    id: recordId,
    customerId,
    customerEmail: email,
    businessName,
    status: billingStatus === "canceled" ? "canceled" : status,
    amount,
    interval,
    monthlyAmount: billingStatus === "canceled" ? 0 : monthlyAmount,
    listingTier: plan.listingTier,
    dealKind: plan.dealKind,
    vendorId: vendor?.id ?? null,
    checkoutSessionId,
    priceId,
    updatedAt: new Date().toISOString(),
  };

  let exception: ExceptionItem | undefined;
  if (
    !vendor &&
    (eventType === "checkout.session.completed" ||
      eventType === "customer.subscription.created")
  ) {
    const draft = onboardingException({
      customerId,
      email,
      businessName,
      amount,
      monthlyAmount,
      dealKind: plan.dealKind,
      listingTier: plan.listingTier,
    });
    const alreadyOpen = await existingOnboardingException(draft.entityId);
    if (!alreadyOpen) exception = draft;
  }

  const vendorPatch = vendor
    ? vendorPatchForPayment({
        vendor,
        listingTier: plan.listingTier,
        monthlyAmount,
        billingStatus:
          eventType === "invoice.payment_failed" ? "past_due" : billingStatus,
        customerId,
        subscriptionId: subscriptionId ?? vendor.stripeSubscriptionId ?? null,
      })
    : undefined;

  const committed = await commitStripeProcessing({
    eventId,
    subscription,
    vendorId: vendor?.id,
    vendorPatch,
    exception,
  });

  if (!committed.duplicate) {
    if (eventType === "checkout.session.completed") {
      await sendGrokWebhook({
        eventType: "stripe_payment_received",
        exceptionId: exception?.id ?? null,
        vendorId: vendor?.id ?? exception?.entityId ?? null,
        vendorName: vendor?.displayName ?? businessName ?? email,
        category: vendor?.category ?? null,
        reasonCode: exception?.reasonCode ?? null,
        actionTaken: "checkout.session.completed",
        note: `${vendor?.displayName ?? businessName ?? email ?? "A vendor"} completed Stripe Checkout for ${
          interval === "year" ? `$${amount}/yr` : `$${monthlyAmount}/mo`
        }.`,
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
          "Call or email the vendor, keep the listing in a past-due watch, and pause Preferred placement if the seat stays unpaid.",
      });
    }
  }

  return {
    handled: true,
    duplicate: committed.duplicate,
    eventType,
    vendorId: vendor?.id ?? null,
    createdExceptionId: committed.duplicate ? null : exception?.id ?? null,
  };
}
