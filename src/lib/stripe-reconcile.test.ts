import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import * as fc from "fast-check";
import {
  createMemoryBillingDedupeStore,
  setBillingDedupeStoreForTests,
} from "@/lib/stripe-billing-store";
import { runStripeReconcile } from "@/lib/stripe-reconcile";
import {
  isSynthesizedChargeRefundId,
  sumRefundCentsDedupeByCharge,
  synthesizedChargeRefundId,
} from "@/lib/stripe-refund-dedupe";
import { processStripeEvent } from "@/lib/stripe-sync";
import {
  commitStripeProcessing,
  listStripeRefunds,
  resetNaplesListStoreMemoryForTests,
} from "@/lib/store";
import { resetBlobAccessForTests } from "@/lib/blob-access";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  setBillingDedupeStoreForTests(null);
  globalThis.fetch = originalFetch;
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

type StripeListPayload = {
  charges?: Record<string, unknown>[];
  refunds?: Record<string, unknown>[] | "fail";
  disputes?: Record<string, unknown>[];
  subscriptions?: Record<string, unknown>[];
};

function installStripeFetchMock(payload: StripeListPayload) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const fail = (path: string) =>
      new Response(`{"error":{"message":"mock ${path} failed"}}`, {
        status: 500,
        headers: { "content-type": "application/json" },
      });
    const ok = (items: Record<string, unknown>[]) =>
      new Response(JSON.stringify({ data: items, has_more: false }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    if (url.includes("/v1/charges")) return ok(payload.charges ?? []);
    if (url.includes("/v1/refunds")) {
      if (payload.refunds === "fail") return fail("refunds");
      return ok(payload.refunds ?? []);
    }
    if (url.includes("/v1/disputes")) return ok(payload.disputes ?? []);
    if (url.includes("/v1/subscriptions")) {
      return ok(payload.subscriptions ?? []);
    }
    return fail("unknown");
  }) as typeof fetch;
}

function fullyRefundedCharge(id: string, amount = 9900) {
  return {
    id,
    object: "charge",
    amount,
    amount_refunded: amount,
    refunded: true,
    status: "succeeded",
    livemode: false,
    created: Math.floor(Date.now() / 1000) - 60,
    payment_intent: `pi_${id}`,
  };
}

function realRefund(id: string, chargeId: string, amount = 9900) {
  return {
    id,
    object: "refund",
    amount,
    charge: chargeId,
    payment_intent: `pi_${chargeId}`,
    status: "succeeded",
    livemode: false,
    created: Math.floor(Date.now() / 1000) - 30,
  };
}

async function seedPaidCharge(chargeId: string, amount = 9900) {
  await processStripeEvent({
    id: `evt_seed_pay_${chargeId}`,
    type: "checkout.session.completed",
    livemode: false,
    data: {
      object: {
        id: `cs_${chargeId}`,
        mode: "payment",
        payment_status: "paid",
        amount_total: amount,
        payment_intent: `pi_${chargeId}`,
      },
    },
  });
  // Attach the charge id the same way Stripe refunds will reference it.
  await commitStripeProcessing({
    eventId: `evt_seed_charge_link_${chargeId}`,
    payment: {
      id: `pay:cs:cs_${chargeId}`,
      kind: "checkout",
      checkoutSessionId: `cs_${chargeId}`,
      invoiceId: null,
      paymentIntentId: `pi_${chargeId}`,
      chargeId,
      customerId: null,
      customerEmail: null,
      businessName: null,
      amountCents: amount,
      amountRefundedCents: 0,
      currency: "usd",
      status: "paid",
      vendorId: null,
      updatedAt: new Date().toISOString(),
    },
  });
}

describe("runStripeReconcile refund synthesis invariant", () => {
  it("never synthesizes a refund when only the refund fetch fails", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
    const chargeId = "ch_full_refund_fail";
    await seedPaidCharge(chargeId);
    installStripeFetchMock({
      charges: [fullyRefundedCharge(chargeId)],
      refunds: "fail",
      disputes: [],
      subscriptions: [],
    });

    const report = await runStripeReconcile(process.env, new Date());
    assert.equal(report.configured, true);
    assert.ok(report.errors.some((row) => row.includes("/refunds")));
    const refunds = await listStripeRefunds();
    assert.equal(refunds.length, 0);
    assert.equal(
      refunds.some((row) => row.id === synthesizedChargeRefundId(chargeId)),
      false,
    );
  });

  it("still synthesizes only when refunds list succeeds and has no real re_ row", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
    const withReal = "ch_with_real";
    const withoutReal = "ch_without_real";
    await seedPaidCharge(withReal);
    await seedPaidCharge(withoutReal);
    installStripeFetchMock({
      charges: [fullyRefundedCharge(withReal), fullyRefundedCharge(withoutReal)],
      refunds: [realRefund("re_with_real", withReal)],
      disputes: [],
      subscriptions: [],
    });

    const report = await runStripeReconcile(process.env, new Date());
    assert.equal(report.status, "ok");
    const refunds = await listStripeRefunds();
    assert.equal(
      refunds.some((row) => row.id === "re_with_real"),
      true,
    );
    assert.equal(
      refunds.some((row) => row.id === synthesizedChargeRefundId(withReal)),
      false,
    );
    assert.equal(
      refunds.some((row) => row.id === synthesizedChargeRefundId(withoutReal)),
      true,
    );
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 9900 + 9900);
  });

  it("repeat reconcile runs stay idempotent and do not invent refunds", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
    const chargeId = "ch_repeat";
    await seedPaidCharge(chargeId);
    installStripeFetchMock({
      charges: [fullyRefundedCharge(chargeId)],
      refunds: [realRefund("re_repeat", chargeId)],
      disputes: [],
      subscriptions: [],
    });

    const first = await runStripeReconcile(process.env, new Date("2026-12-30T12:00:00Z"));
    const second = await runStripeReconcile(process.env, new Date("2026-12-30T12:05:00Z"));
    assert.equal(first.backfilled >= 1, true);
    assert.equal(second.skippedDuplicate >= 1, true);
    const refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_repeat");
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 9900);
  });

  it("overlapping webhook refund and reconcile (Promise.all) never double-counts a fully refunded charge", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
    const chargeId = "ch_overlap";
    await seedPaidCharge(chargeId);
    const refund = realRefund("re_overlap", chargeId);
    const charge = fullyRefundedCharge(chargeId);
    installStripeFetchMock({
      charges: [charge],
      refunds: [refund],
      disputes: [],
      subscriptions: [],
    });
    // Genuinely concurrent: webhook write and reconcile backfill race.
    await Promise.all([
      processStripeEvent({
        id: "evt_webhook_refund_overlap",
        type: "refund.created",
        data: { object: refund },
      }),
      runStripeReconcile(process.env, new Date()),
      runStripeReconcile(process.env, new Date()),
    ]);
    const refunds = await listStripeRefunds();
    assert.equal(
      refunds.filter((row) => !isSynthesizedChargeRefundId(row.id)).length >= 1,
      true,
    );
    assert.equal(
      refunds.some((row) => row.id === synthesizedChargeRefundId(chargeId)),
      false,
    );
    assert.ok(sumRefundCentsDedupeByCharge(refunds) <= 9900);
  });

  it("Promise.all delivery of the same webhook event records one refund", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    const chargeId = "ch_concurrent";
    await seedPaidCharge(chargeId);
    const event = {
      id: "evt_concurrent_same",
      type: "refund.created",
      data: { object: realRefund("re_concurrent", chargeId) },
    };
    const results = await Promise.all([
      processStripeEvent(event),
      processStripeEvent(event),
      processStripeEvent(event),
    ]);
    // One caller owns the claim; in-flight losers fail closed (storageUnavailable)
    // until the winner marks processed, so Stripe can retry safely.
    const winners = results.filter((row) => row.handled && !row.duplicate);
    const losers = results.filter(
      (row) => row.storageUnavailable || row.duplicate,
    );
    assert.equal(winners.length, 1);
    assert.equal(losers.length, 2);
    const refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_concurrent");
  });

  it("property: interleaved webhook/reconcile steps never synthesize when refund fetch fails", async () => {
    type Step = "webhook_refund" | "reconcile_ok" | "reconcile_refund_fail";

    async function runStep(
      step: Step,
      i: number,
      chargeId: string,
      refund: Record<string, unknown>,
      charge: Record<string, unknown>,
    ) {
      if (step === "webhook_refund") {
        return processStripeEvent({
          id: `evt_prop_refund_${i}_${Math.random().toString(16).slice(2)}`,
          type: "refund.created",
          data: { object: refund },
        });
      }
      if (step === "reconcile_refund_fail") {
        installStripeFetchMock({
          charges: [charge],
          refunds: "fail",
          disputes: [],
          subscriptions: [],
        });
        const before = await listStripeRefunds();
        const synthBefore = before
          .filter((row) => isSynthesizedChargeRefundId(row.id))
          .map((row) => row.id);
        const report = await runStripeReconcile(process.env, new Date());
        const refunds = await listStripeRefunds();
        // After EVERY refund-fetch failure: zero synthesized rows, whatever
        // else (real refunds, charges, checkpoints) is already stored. The
        // fix refuses to synthesize when refunds.ok is false; cleanup also
        // drops any prior synth once a real re_ row exists.
        assert.equal(
          refunds.filter((row) => isSynthesizedChargeRefundId(row.id)).length,
          0,
          `synthesized rows after reconcile_refund_fail (before=${synthBefore.join(",") || "none"}): ${refunds
            .map((row) => row.id)
            .join(",")}`,
        );
        assert.ok(report.errors.some((row) => row.includes("/refunds")));
        return report;
      }
      installStripeFetchMock({
        charges: [charge],
        refunds: [refund],
        disputes: [],
        subscriptions: [],
      });
      return runStripeReconcile(process.env, new Date());
    }

    await fc.assert(
      fc.asyncProperty(
        fc
          .array(
            fc.constantFrom(
              "webhook_refund",
              "reconcile_ok",
              "reconcile_refund_fail",
            ) as fc.Arbitrary<Step>,
            { minLength: 1, maxLength: 10 },
          )
          .filter((steps) => steps.includes("reconcile_refund_fail")),
        fc.boolean(),
        async (steps, overlap) => {
          resetNaplesListStoreMemoryForTests();
          setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
          process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
          const chargeId = "ch_prop";
          await seedPaidCharge(chargeId);
          const refund = realRefund("re_prop", chargeId);
          const charge = fullyRefundedCharge(chargeId);

          if (overlap) {
            // Overlapping interleaved async steps: a webhook write races the
            // reconcile lane (ok and refund-fail stay ordered so the Stripe
            // fetch mock for ok vs fail does not thrash mid-request).
            const indexed = steps.map((step, i) => [step, i] as const);
            const reconcileLane = indexed.filter(([step]) => step !== "webhook_refund");
            const webhookLane = indexed.filter(([step]) => step === "webhook_refund");
            await Promise.all([
              (async () => {
                if (webhookLane.length === 0) {
                  await runStep("webhook_refund", -1, chargeId, refund, charge);
                  return;
                }
                for (const [step, i] of webhookLane) {
                  await runStep(step, i, chargeId, refund, charge);
                }
              })(),
              (async () => {
                const lane =
                  reconcileLane.length > 0
                    ? reconcileLane
                    : ([["reconcile_refund_fail", 0]] as const);
                for (const [step, i] of lane) {
                  await runStep(step, i, chargeId, refund, charge);
                }
              })(),
            ]);
          } else {
            for (let i = 0; i < steps.length; i += 1) {
              await runStep(steps[i]!, i, chargeId, refund, charge);
            }
          }

          const refunds = await listStripeRefunds();
          const hasReal = refunds.some((row) => row.id === "re_prop");
          if (hasReal) {
            assert.equal(
              refunds.some((row) => row.id === synthesizedChargeRefundId(chargeId)),
              false,
            );
          }
          assert.ok(sumRefundCentsDedupeByCharge(refunds) <= 9900);
          assert.equal(
            refunds.some((row) => isSynthesizedChargeRefundId(row.id)),
            false,
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
