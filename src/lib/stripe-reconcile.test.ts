import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import * as fc from "fast-check";
import {
  PROCESSED_EVENT_TTL_SECONDS,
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

  it("stores the daily reconcile checkpoint with the 40-day processed TTL", async () => {
    const store = createMemoryBillingDedupeStore();
    setBillingDedupeStoreForTests(store);
    process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
    installStripeFetchMock({
      charges: [],
      refunds: [],
      disputes: [],
      subscriptions: [],
    });

    const checkedAt = new Date("2026-12-30T12:00:00Z");
    const report = await runStripeReconcile(process.env, checkedAt);
    assert.equal(report.status, "ok");
    const checkpointId = `reconcile:${report.checkedAt.slice(0, 10)}`;
    const checkpoint = await store.getEvent(checkpointId);
    assert.equal(checkpoint?.state, "processed");
    assert.equal(
      await store.getEventTtlSeconds(checkpointId),
      PROCESSED_EVENT_TTL_SECONDS,
    );
  });

  it("overlapping webhook refund and reconcile (Promise.all) never double-counts a fully refunded charge", async () => {
    setBillingDedupeStoreForTests(null);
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
    ]);
    const refunds = await listStripeRefunds();
    assert.equal(
      refunds.filter((row) => !isSynthesizedChargeRefundId(row.id)).length,
      1,
    );
    assert.equal(
      refunds.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
    );
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 9900);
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
    type Step =
      | "webhook_refund"
      | "reconcile_ok"
      | "reconcile_refund_fail"
      | "webhook_charge_refunded";

    let runSeq = 0;

    async function runStep(
      step: Step,
      i: number,
      chargeId: string,
      refund: Record<string, unknown>,
      charge: Record<string, unknown>,
      assertNoNewSynth: boolean,
      webhookWindow?: { open: number; finished: number },
    ) {
      if (step === "webhook_refund") {
        return processStripeEvent({
          id: `evt_prop_refund_${chargeId}_${i}`,
          type: "refund.created",
          data: { object: refund },
        });
      }
      if (step === "webhook_charge_refunded") {
        return processStripeEvent({
          id: `evt_prop_charge_${chargeId}_${i}`,
          type: "charge.refunded",
          data: { object: charge },
        });
      }
      if (step === "reconcile_refund_fail") {
        installStripeFetchMock({
          charges: [charge],
          refunds: "fail",
          disputes: [],
          subscriptions: [],
        });
        const finishedBefore = webhookWindow?.finished ?? 0;
        const openBefore = webhookWindow?.open ?? 0;
        const before = await listStripeRefunds();
        const synthBefore = new Set(
          before
            .filter((row) => isSynthesizedChargeRefundId(row.id))
            .map((row) => row.id),
        );
        const report = await runStripeReconcile(process.env, new Date());
        const refunds = await listStripeRefunds();
        const synthAfter = refunds
          .filter((row) => isSynthesizedChargeRefundId(row.id))
          .map((row) => row.id);
        if (assertNoNewSynth) {
          // After every refund-fetch failure, this step must not add a
          // synthesized row. During overlap a charge.refunded webhook that
          // was already open, or that finished while reconcile ran, may write
          // its own companion. A prior webhook row is already in synthBefore.
          const added = synthAfter.filter((id) => !synthBefore.has(id));
          const webhookWroteDuringStep =
            openBefore > 0 ||
            (webhookWindow?.open ?? 0) > 0 ||
            (webhookWindow?.finished ?? 0) > finishedBefore;
          if (!webhookWroteDuringStep) {
            assert.deepEqual(
              added,
              [],
              `new synthesized rows after reconcile_refund_fail: ${synthAfter.join(",")}`,
            );
          }
        }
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
              "webhook_charge_refunded",
            ) as fc.Arbitrary<Step>,
            { minLength: 1, maxLength: 8 },
          )
          .filter((steps) => steps.includes("reconcile_refund_fail")),
        fc.boolean(),
        async (steps, overlap) => {
          resetNaplesListStoreMemoryForTests();
          setBillingDedupeStoreForTests(null);
          setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
          process.env.STRIPE_RESTRICTED_KEY = "rk_test_reconcile_mock";
          runSeq += 1;
          const chargeId = `ch_prop_${runSeq}`;
          await seedPaidCharge(chargeId);
          const refund = realRefund(`re_prop_${runSeq}`, chargeId);
          const charge = fullyRefundedCharge(chargeId);

          if (overlap) {
            // Start each generated step in order without awaiting the previous
            // one. Reconcile steps share one fetch mock, so they queue behind
            // the previous reconcile while still overlapping webhook steps.
            const inflight: Array<Promise<unknown>> = [];
            let reconcileGate = Promise.resolve();
            const webhookWindow = { open: 0, finished: 0 };
            let boundaryError: unknown;
            const watch = (pending: Promise<unknown>) => {
              inflight.push(pending);
              void pending.then(
                () => undefined,
                (error: unknown) => {
                  boundaryError ??= error;
                },
              );
            };
            for (let i = 0; i < steps.length; i += 1) {
              const step = steps[i]!;
              if (step === "reconcile_ok" || step === "reconcile_refund_fail") {
                const prior = reconcileGate;
                let release: () => void = () => undefined;
                reconcileGate = new Promise<void>((resolve) => {
                  release = resolve;
                });
                watch(
                  prior.then(async () => {
                    try {
                      return await runStep(
                        step,
                        i,
                        chargeId,
                        refund,
                        charge,
                        true,
                        webhookWindow,
                      );
                    } finally {
                      release();
                    }
                  }),
                );
              } else {
                if (step === "webhook_charge_refunded") webhookWindow.open += 1;
                watch(
                  runStep(step, i, chargeId, refund, charge, true).finally(() => {
                    if (step === "webhook_charge_refunded") {
                      webhookWindow.open -= 1;
                      webhookWindow.finished += 1;
                    }
                  }),
                );
              }
              // Await boundary: let started work run, then fail immediately if a
              // finished refund-fetch step already added a synthesized row.
              await Promise.resolve();
              if (boundaryError) throw boundaryError;
            }
            const settled = await Promise.allSettled(inflight);
            const failed = settled.find((row) => row.status === "rejected");
            if (failed && failed.status === "rejected") throw failed.reason;
          } else {
            for (let i = 0; i < steps.length; i += 1) {
              await runStep(steps[i]!, i, chargeId, refund, charge, true);
            }
          }

          const refunds = await listStripeRefunds();
          const hasReal = refunds.some((row) => row.id === `re_prop_${runSeq}`);
          if (hasReal) {
            assert.equal(
              refunds.some((row) => row.id === synthesizedChargeRefundId(chargeId)),
              false,
            );
          }
          assert.ok(sumRefundCentsDedupeByCharge(refunds) <= 9900);
        },
      ),
      { numRuns: 100 },
    );
  });
});
