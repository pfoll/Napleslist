import {
  getBillingDedupeStore,
  type BillingEventRecord,
} from "@/lib/stripe-billing-store";
import {
  hasRealRefundForCharge,
  isSynthesizedChargeRefundId,
  synthesizedRefundIdsForCharge,
} from "@/lib/stripe-refund-dedupe";
import { listStripeRefunds, removeStripeRefundsByIds } from "@/lib/store";
import { processStripeEvent } from "@/lib/stripe-sync";

const STRIPE_API = "https://api.stripe.com/v1";
const LOOKBACK_SECONDS = 30 * 24 * 60 * 60;

export type StripeReconcileReport = {
  configured: boolean;
  status: "ok" | "not_configured" | "storage_unavailable" | "stripe_error";
  lookedBackDays: number;
  listed: {
    charges: number;
    refunds: number;
    disputes: number;
    subscriptions: number;
  };
  backfilled: number;
  skippedDuplicate: number;
  cleanedSynthesizedRefunds: number;
  errors: string[];
  checkedAt: string;
};

function restrictedKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const key = env.STRIPE_RESTRICTED_KEY?.trim();
  return key || null;
}

export function stripeReconcileConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(restrictedKey(env));
}

async function stripeGet(
  path: string,
  key: string,
  params: Record<string, string>,
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  const url = new URL(`${STRIPE_API}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${key}`,
      "Stripe-Version": "2025-02-24.acacia",
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.text();
    return {
      ok: false,
      error: `Stripe ${path} ${response.status}: ${body.slice(0, 200)}`,
    };
  }
  return { ok: true, data: await response.json() };
}

async function listAll(
  path: string,
  key: string,
  createdGte: number,
): Promise<{ ok: true; items: Record<string, unknown>[] } | { ok: false; error: string }> {
  const items: Record<string, unknown>[] = [];
  let startingAfter: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const params: Record<string, string> = {
      limit: "100",
      "created[gte]": String(createdGte),
    };
    if (startingAfter) params.starting_after = startingAfter;
    const result = await stripeGet(path, key, params);
    if (!result.ok) return result;
    const payload = result.data as {
      data?: Record<string, unknown>[];
      has_more?: boolean;
    };
    const batch = Array.isArray(payload.data) ? payload.data : [];
    items.push(...batch);
    if (!payload.has_more || batch.length === 0) break;
    const lastId = batch[batch.length - 1]?.id;
    if (typeof lastId !== "string") break;
    startingAfter = lastId;
  }
  return { ok: true, items };
}

function syntheticEvent(
  type: string,
  object: Record<string, unknown>,
): Record<string, unknown> {
  const id =
    typeof object.id === "string"
      ? `evt_reconcile_${type.replace(/\./g, "_")}_${object.id}`
      : `evt_reconcile_${Date.now()}`;
  return {
    id,
    type,
    livemode: Boolean(object.livemode),
    created: typeof object.created === "number" ? object.created : Math.floor(Date.now() / 1000),
    data: { object },
  };
}

/**
 * Daily Stripe → Upstash backfill. Read-only Stripe key; never refunds or cancels.
 * Without STRIPE_RESTRICTED_KEY, returns not_configured (no-op).
 */
export async function runStripeReconcile(
  env: NodeJS.ProcessEnv = process.env,
  now = new Date(),
): Promise<StripeReconcileReport> {
  const checkedAt = now.toISOString();
  const key = restrictedKey(env);
  if (!key) {
    return {
      configured: false,
      status: "not_configured",
      lookedBackDays: 30,
      listed: { charges: 0, refunds: 0, disputes: 0, subscriptions: 0 },
      backfilled: 0,
      skippedDuplicate: 0,
      cleanedSynthesizedRefunds: 0,
      errors: [],
      checkedAt,
    };
  }

  const dedupe = getBillingDedupeStore(env);
  if (!dedupe) {
    return {
      configured: true,
      status: "storage_unavailable",
      lookedBackDays: 30,
      listed: { charges: 0, refunds: 0, disputes: 0, subscriptions: 0 },
      backfilled: 0,
      skippedDuplicate: 0,
      cleanedSynthesizedRefunds: 0,
      errors: ["Billing dedupe store unavailable"],
      checkedAt,
    };
  }

  const createdGte = Math.floor(now.getTime() / 1000) - LOOKBACK_SECONDS;
  const errors: string[] = [];
  let backfilled = 0;
  let skippedDuplicate = 0;

  const charges = await listAll("/charges", key, createdGte);
  const refunds = await listAll("/refunds", key, createdGte);
  const disputes = await listAll("/disputes", key, createdGte);
  const subscriptions = await listAll("/subscriptions", key, createdGte);

  if (!charges.ok) errors.push(charges.error);
  if (!refunds.ok) errors.push(refunds.error);
  if (!disputes.ok) errors.push(disputes.error);
  if (!subscriptions.ok) errors.push(subscriptions.error);

  if (errors.length && (!charges.ok || !subscriptions.ok)) {
    return {
      configured: true,
      status: "stripe_error",
      lookedBackDays: 30,
      listed: {
        charges: charges.ok ? charges.items.length : 0,
        refunds: refunds.ok ? refunds.items.length : 0,
        disputes: disputes.ok ? disputes.items.length : 0,
        subscriptions: subscriptions.ok ? subscriptions.items.length : 0,
      },
      backfilled: 0,
      skippedDuplicate: 0,
      cleanedSynthesizedRefunds: 0,
      errors,
      checkedAt,
    };
  }

  const chargesWithRealRefund = new Set<string>();
  if (refunds.ok) {
    for (const object of refunds.items) {
      const chargeRef = object.charge;
      const chargeId =
        typeof chargeRef === "string"
          ? chargeRef
          : chargeRef &&
              typeof chargeRef === "object" &&
              typeof (chargeRef as { id?: unknown }).id === "string"
            ? String((chargeRef as { id: string }).id)
            : null;
      if (chargeId) chargesWithRealRefund.add(chargeId);
    }
  }

  const jobs: Array<{ type: string; object: Record<string, unknown> }> = [];
  if (subscriptions.ok) {
    for (const object of subscriptions.items) {
      jobs.push({ type: "customer.subscription.updated", object });
    }
  }
  // Process real refunds before any charge.refunded synthesis so the sync
  // path can skip synthesizing when a re_ row already exists.
  if (refunds.ok) {
    for (const object of refunds.items) {
      jobs.push({ type: "refund.updated", object });
    }
  }
  // Synthesize charge.refunded only when the refunds list succeeded. If the
  // refund fetch failed we cannot know whether a real re_ row already exists,
  // and synthesizing for a fully refunded charge would invent a second refund.
  if (charges.ok && refunds.ok) {
    for (const object of charges.items) {
      // Replay fully refunded charges only when Stripe has no real refund row
      // for that charge (otherwise charge-refunded:* would double-count).
      if (object.refunded === true) {
        const chargeId = typeof object.id === "string" ? object.id : null;
        if (chargeId && chargesWithRealRefund.has(chargeId)) continue;
        jobs.push({ type: "charge.refunded", object });
      }
    }
  }
  if (disputes.ok) {
    for (const object of disputes.items) {
      jobs.push({ type: "charge.dispute.updated", object });
    }
  }

  for (const job of jobs) {
    const event = syntheticEvent(job.type, job.object);
    const eventId = String(event.id);
    const existing = await dedupe.getEvent(eventId);
    if (existing?.state === "processed") {
      skippedDuplicate += 1;
      continue;
    }
    const result = await processStripeEvent(event);
    if (result.storageUnavailable) {
      errors.push(`storage unavailable processing ${eventId}`);
      continue;
    }
    if (result.duplicate) skippedDuplicate += 1;
    else backfilled += 1;
  }

  // One-time (and ongoing) cleanup: drop synthesized charge-refunded rows that
  // a real re_ refund for the same charge supersedes. Covers ledger rows left
  // by earlier reconcile runs before this dedupe existed.
  let cleanedSynthesizedRefunds = 0;
  try {
    cleanedSynthesizedRefunds = await cleanupSupersededSynthesizedRefunds();
  } catch (error) {
    errors.push(
      `synthesized refund cleanup failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  // Persist a small reconcile checkpoint record (counts only, no PII).
  const checkpoint: BillingEventRecord = {
    id: `reconcile:${checkedAt.slice(0, 10)}`,
    type: "reconcile.checkpoint",
    created: Math.floor(now.getTime() / 1000),
    livemode: null,
    // Claim writes a pending record (5-minute TTL). markProcessed is what
    // extends the checkpoint to the 40-day processed TTL.
    state: "pending",
    receivedAt: checkedAt,
  };
  const claimed = await dedupe.claimEvent(checkpoint.id, checkpoint);
  if (claimed.status === "claimed") {
    await dedupe.markProcessed(checkpoint.id, claimed.claimToken);
  }

  return {
    configured: true,
    status: errors.length ? "stripe_error" : "ok",
    lookedBackDays: 30,
    listed: {
      charges: charges.ok ? charges.items.length : 0,
      refunds: refunds.ok ? refunds.items.length : 0,
      disputes: disputes.ok ? disputes.items.length : 0,
      subscriptions: subscriptions.ok ? subscriptions.items.length : 0,
    },
    backfilled,
    skippedDuplicate,
    cleanedSynthesizedRefunds,
    errors,
    checkedAt,
  };
}

/** Drop charge-refunded:* rows when a real re_ refund exists for that charge. */
export async function cleanupSupersededSynthesizedRefunds(): Promise<number> {
  const refunds = await listStripeRefunds();
  const toRemove = new Set<string>();
  for (const row of refunds) {
    if (!isSynthesizedChargeRefundId(row.id)) continue;
    if (!hasRealRefundForCharge(refunds, row.chargeId, row.paymentIntentId)) {
      continue;
    }
    for (const id of synthesizedRefundIdsForCharge(refunds, row.chargeId)) {
      toRemove.add(id);
    }
  }
  return removeStripeRefundsByIds(Array.from(toRemove));
}
