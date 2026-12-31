import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { after, afterEach, describe, it } from "node:test";
import Stripe from "stripe";
import {
  createMemoryBillingDedupeStore,
  setBillingDedupeStoreForTests,
} from "@/lib/stripe-billing-store";
import { LIVE_STRIPE_PRICE_MAP } from "@/lib/stripe-price-map";
import { cleanupSupersededSynthesizedRefunds } from "@/lib/stripe-reconcile";
import {
  isSynthesizedChargeRefundId,
  sumRefundCentsDedupeByCharge,
  synthesizedChargeRefundId,
} from "@/lib/stripe-refund-dedupe";
import {
  LIVE_ENDPOINT_EVENT_TYPES,
  processStripeEvent,
  setStripeProcessFaultForTests,
} from "@/lib/stripe-sync";
import {
  bindLeadAlertFetchForTests,
  resetLeadAlertsForTests,
} from "@/lib/lead-alerts";
import { signStripePayload, verifyStripeSignature } from "@/lib/stripe-signature";
import {
  commitStripeProcessing,
  createStoreInstanceForTests,
  listExceptions,
  listStripePayments,
  listStripeRefunds,
  listStripeSubscriptions,
  listVendors,
  mutateNaplesListState,
  ready,
  resetNaplesListStoreMemoryForTests,
  revenueSummary,
  runWithStoreInstanceForTests,
  setAfterClaimRealRefundHookForTests,
  setStripeCommitCasRetryForTests,
  upsertVendor,
} from "@/lib/store";
import { createMemoryOpsStore } from "@/lib/ops-backend-memory";
import { setOpsStoreForTests } from "@/lib/ops-backend";
import {
  createMemoryStripeRefundGate,
  createRedisStripeRefundGate,
  resetStripeRefundGateMemoryForTests,
  setStripeRefundGateForTests,
  wrapStripeRefundGateForMutation,
  type RefundGateRedis,
} from "@/lib/stripe-refund-gate";
import { resetBlobAccessForTests } from "@/lib/blob-access";
import type { Vendor } from "@/lib/types";

const SECRET = "whsec_test_napleslist_billing";
const originalEnv = { ...process.env };

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  setOpsStoreForTests(null);
  setStripeRefundGateForTests(null);
  resetStripeRefundGateMemoryForTests();
  setStripeCommitCasRetryForTests(true);
  setAfterClaimRealRefundHookForTests(null);
  setBillingDedupeStoreForTests(null);
  setStripeProcessFaultForTests(null);
  resetLeadAlertsForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

function signedFixture(event: Record<string, unknown>) {
  const rawBody = JSON.stringify(event);
  const header = Stripe.webhooks.generateTestHeaderString({
    payload: rawBody,
    secret: SECRET,
  });
  return { rawBody, header };
}

function fixtureVendor(overrides: Partial<Vendor> = {}): Vendor {
  return {
    id: "v-billing-1",
    slug: "billing-fixture-co",
    name: "Billing Fixture Co",
    displayName: "Billing Fixture Co",
    category: "Plumbing",
    services: [],
    website: null,
    phone: null,
    phoneHref: null,
    email: "owner@fixture.test",
    address: null,
    serviceArea: null,
    hours: null,
    founded: null,
    license: null,
    blurb: "Fixture",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "researched",
    mrr: 50,
    verifiedLicense: false,
    ...overrides,
  } as Vendor;
}

async function seedPaidCharge(input: {
  chargeId: string;
  paymentIntentId: string;
  eventPrefix: string;
}) {
  setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
  const paid = await processStripeEvent({
    id: `${input.eventPrefix}_pay`,
    type: "checkout.session.completed",
    livemode: false,
    data: {
      object: {
        id: `${input.eventPrefix}_cs`,
        mode: "payment",
        payment_status: "paid",
        amount_total: 2500,
        payment_intent: input.paymentIntentId,
      },
    },
  });
  assert.equal(paid.handled, true);
  await mutateNaplesListState((state) => {
    const payment = state.stripePayments[0];
    if (payment) payment.chargeId = input.chargeId;
  });
}

describe("stripe billing P0/P1 acceptance (signed fixtures + mocks)", () => {
  it("1+2: one-time $1 payment never counts as MRR, dedupes, and refunds to net 0", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    delete process.env.KV_REST_API_URL;
    const event = {
      id: "evt_test_onetime_1",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_test_onetime_1",
          mode: "payment",
          payment_status: "paid",
          amount_total: 100,
          currency: "usd",
          customer: null,
          subscription: null,
          customer_email: "buyer@example.com",
          payment_intent: "pi_onetime_1",
        },
      },
    };
    const { rawBody, header } = signedFixture(event);
    assert.equal(verifyStripeSignature(rawBody, header, SECRET).ok, true);

    const first = await processStripeEvent(event);
    const second = await processStripeEvent(event);
    assert.equal(first.handled, true);
    assert.equal(first.duplicate, false);
    assert.equal(second.duplicate, true);

    let summary = await revenueSummary();
    assert.equal(summary.mrr, 0);
    assert.equal(summary.payingAccounts, 0);
    assert.equal(summary.oneTimeGross, 1);
    assert.equal(summary.oneTimeNet, 1);
    assert.equal((await listStripeSubscriptions()).length, 0);
    assert.equal((await listStripePayments()).length, 1);

    await processStripeEvent({
      id: "evt_refund_1",
      type: "refund.created",
      livemode: false,
      data: {
        object: {
          id: "re_1",
          amount: 100,
          status: "succeeded",
          payment_intent: "pi_onetime_1",
          charge: "ch_onetime_1",
        },
      },
    });
    summary = await revenueSummary();
    assert.equal(summary.mrr, 0);
    assert.equal(summary.oneTimeGross, 1);
    assert.equal(summary.oneTimeRefunded, 1);
    assert.equal(summary.oneTimeNet, 0);
    assert.equal((await listStripePayments())[0]?.status, "refunded");
  });

  it("3: each live price ID maps to documented monthly MRR; unknown grants no access", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    let i = 0;
    for (const [priceId, plan] of Object.entries(LIVE_STRIPE_PRICE_MAP)) {
      i += 1;
      const result = await processStripeEvent({
        id: `evt_price_${i}`,
        type: "customer.subscription.created",
        livemode: false,
        data: {
          object: {
            id: `sub_price_${i}`,
            status: "active",
            customer: `cus_price_${i}`,
            items: {
              data: [
                {
                  quantity: 1,
                  price: {
                    id: priceId,
                    unit_amount: Math.round(
                      plan.monthlyAmount * (plan.interval === "year" ? 12 : 1) * 100,
                    ),
                    recurring: { interval: plan.interval, interval_count: 1 },
                  },
                },
              ],
            },
            metadata: { businessName: `Vendor ${i}` },
          },
        },
      });
      assert.equal(result.handled, true);
    }
    const summary = await revenueSummary();
    const expected = Object.values(LIVE_STRIPE_PRICE_MAP).reduce(
      (sum, plan) => sum + plan.monthlyAmount,
      0,
    );
    assert.equal(summary.mrr, Math.round(expected * 100) / 100);
    assert.equal(summary.liveStripeSubscriptions, 6);

    await processStripeEvent({
      id: "evt_unknown_price",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_unknown",
          status: "active",
          customer: "cus_unknown",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: "price_unknown_xyz",
                  unit_amount: 50000,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
        },
      },
    });
    const after = await revenueSummary();
    assert.equal(after.mrr, summary.mrr);
    const unknown = (await listStripeSubscriptions()).find((s) => s.id === "sub_unknown");
    assert.equal(unknown?.monthlyAmount, 0);
    const exceptions = await listExceptions();
    assert.ok(exceptions.some((item) => item.id.includes("unknown-price")));
  });

  it("4: unpaid / missing / no_payment_required checkout does not activate", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await upsertVendor(fixtureVendor({ mrr: 50, claimed: false }));

    for (const [i, paymentStatus] of ["unpaid", null, "no_payment_required"].entries()) {
      await processStripeEvent({
        id: `evt_unpaid_${i}`,
        type: "checkout.session.completed",
        livemode: false,
        data: {
          object: {
            id: `cs_unpaid_${i}`,
            mode: "subscription",
            payment_status: paymentStatus,
            amount_total: 9900,
            customer: "cus_unpaid",
            customer_email: "owner@fixture.test",
            subscription: `sub_unpaid_${i}`,
          },
        },
      });
    }
    const vendors = await listVendors();
    const vendor = vendors.find((item) => item.id === "v-billing-1");
    assert.equal(vendor?.claimed, false);
    assert.equal(vendor?.mrr, 50);
    assert.equal((await revenueSummary()).mrr, 0);
  });

  it("5+6: subscription is source of truth; past_due moves to at-risk; invoices do not change price", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    const priceId = "price_1UqF8KHCfV0YLnflsvLjbj7u";
    await processStripeEvent({
      id: "evt_sub_create",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_stable",
          status: "active",
          customer: "cus_stable",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: priceId,
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
        },
      },
    });
    await processStripeEvent({
      id: "evt_invoice_paid",
      type: "invoice.paid",
      livemode: false,
      data: {
        object: {
          id: "in_1",
          subscription: "sub_stable",
          amount_paid: 9900,
          currency: "usd",
          customer: "cus_stable",
        },
      },
    });
    let sub = (await listStripeSubscriptions()).find((s) => s.id === "sub_stable");
    assert.equal(sub?.monthlyAmount, 99);
    assert.equal(sub?.priceId, priceId);
    assert.equal((await revenueSummary()).mrr, 99);

    await processStripeEvent({
      id: "evt_past_due",
      type: "customer.subscription.updated",
      livemode: false,
      data: {
        object: {
          id: "sub_stable",
          status: "past_due",
          customer: "cus_stable",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: priceId,
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
        },
      },
    });
    let summary = await revenueSummary();
    assert.equal(summary.mrr, 0);
    assert.equal(summary.atRiskMrr, 99);

    await processStripeEvent({
      id: "evt_active_again",
      type: "customer.subscription.updated",
      livemode: false,
      data: {
        object: {
          id: "sub_stable",
          status: "active",
          customer: "cus_stable",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: priceId,
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
        },
      },
    });
    summary = await revenueSummary();
    assert.equal(summary.mrr, 99);
    assert.equal(summary.atRiskMrr, 0);

    await processStripeEvent({
      id: "evt_deleted",
      type: "customer.subscription.deleted",
      livemode: false,
      data: {
        object: {
          id: "sub_stable",
          status: "canceled",
          customer: "cus_stable",
          items: { data: [] },
        },
      },
    });
    summary = await revenueSummary();
    assert.equal(summary.mrr, 0);
    sub = (await listStripeSubscriptions()).find((s) => s.id === "sub_stable");
    assert.equal(sub?.status, "canceled");
  });

  it("7+8: partial refunds sum once; refund-before-payment applies when checkout arrives", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await processStripeEvent({
      id: "evt_refund_early",
      type: "refund.created",
      livemode: false,
      data: {
        object: {
          id: "re_early",
          amount: 40,
          status: "succeeded",
          payment_intent: "pi_partial",
        },
      },
    });
    assert.equal((await listStripeRefunds()).length, 1);

    await processStripeEvent({
      id: "evt_pay_partial",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_partial",
          mode: "payment",
          payment_status: "paid",
          amount_total: 100,
          payment_intent: "pi_partial",
        },
      },
    });
    let payment = (await listStripePayments())[0];
    assert.equal(payment?.amountRefundedCents, 40);
    assert.equal(payment?.status, "partially_refunded");

    await processStripeEvent({
      id: "evt_refund_second",
      type: "refund.created",
      livemode: false,
      data: {
        object: {
          id: "re_second",
          amount: 60,
          status: "succeeded",
          payment_intent: "pi_partial",
        },
      },
    });
    // Duplicate delivery
    await processStripeEvent({
      id: "evt_refund_second",
      type: "refund.created",
      livemode: false,
      data: {
        object: {
          id: "re_second",
          amount: 60,
          status: "succeeded",
          payment_intent: "pi_partial",
        },
      },
    });
    payment = (await listStripePayments())[0];
    assert.equal(payment?.amountRefundedCents, 100);
    assert.equal(payment?.status, "refunded");
    assert.equal((await revenueSummary()).oneTimeNet, 0);
  });

  it("9: disputes flag payment without auto-unclaim", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await upsertVendor(fixtureVendor({ claimed: true, listingTier: "preferred" }));
    await processStripeEvent({
      id: "evt_pay_dispute",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_dispute",
          mode: "payment",
          payment_status: "paid",
          amount_total: 500,
          payment_intent: "pi_dispute",
          customer_email: "owner@fixture.test",
        },
      },
    });
    await processStripeEvent({
      id: "evt_dispute_created",
      type: "charge.dispute.created",
      livemode: false,
      data: {
        object: {
          id: "dp_1",
          amount: 500,
          status: "needs_response",
          reason: "fraudulent",
          payment_intent: "pi_dispute",
          evidence_details: { due_by: 1_800_000_000 },
        },
      },
    });
    const payment = (await listStripePayments())[0];
    assert.equal(payment?.status, "open_dispute");
    const vendor = (await listVendors()).find((item) => item.id === "v-billing-1");
    assert.equal(vendor?.claimed, true);
    assert.ok(vendor?.billingReviewFlags?.some((flag) => flag.startsWith("dispute:")));
  });

  it("11: signature helper accepts Stripe test headers; missing store returns storageUnavailable", async () => {
    const event = {
      id: "evt_sig",
      type: "checkout.session.completed",
      data: { object: { id: "cs_x", mode: "payment", payment_status: "paid", amount_total: 100 } },
    };
    const { rawBody, header } = signedFixture(event);
    assert.equal(verifyStripeSignature(rawBody, header, SECRET).ok, true);
    assert.equal(verifyStripeSignature(rawBody, "t=1,v1=deadbeef", SECRET).ok, false);
    assert.equal(
      verifyStripeSignature(rawBody, signStripePayload(rawBody + "x", SECRET), SECRET).ok,
      false,
    );

    setBillingDedupeStoreForTests(null);
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    const result = await processStripeEvent(event);
    assert.equal(result.storageUnavailable, true);
  });

  it("ACH: unpaid completed stays inactive; async success activates; async failure keeps inactive", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    const priceId = "price_1UqF8KHCfV0YLnflsvLjbj7u";
    await upsertVendor(
      fixtureVendor({
        id: "v-ach-1",
        email: "ach-owner@fixture.test",
        claimed: false,
        mrr: 0,
      }),
    );

    await processStripeEvent({
      id: "evt_ach_sub_created",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_ach_1",
          status: "incomplete",
          customer: "cus_ach_1",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: priceId,
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
          metadata: {
            email: "ach-owner@fixture.test",
            businessName: "Billing Fixture Co",
          },
        },
      },
    });
    let vendor = (await listVendors()).find((item) => item.id === "v-ach-1");
    assert.equal(vendor?.claimed, false);
    let sub = (await listStripeSubscriptions()).find((item) => item.id === "sub_ach_1");
    assert.notEqual(sub?.status, "active");

    await processStripeEvent({
      id: "evt_ach_unpaid_completed",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_ach_1",
          mode: "subscription",
          payment_status: "unpaid",
          amount_total: 9900,
          customer: "cus_ach_1",
          customer_email: "ach-owner@fixture.test",
          subscription: "sub_ach_1",
          customer_details: { name: "Billing Fixture Co", email: "ach-owner@fixture.test" },
        },
      },
    });
    vendor = (await listVendors()).find((item) => item.id === "v-ach-1");
    assert.equal(vendor?.claimed, false);
    const unpaidExceptions = await listExceptions();
    assert.ok(
      unpaidExceptions.some((item) => item.title.includes("checkout payment is unpaid")),
    );

    const succeeded = await processStripeEvent({
      id: "evt_ach_async_succeeded",
      type: "checkout.session.async_payment_succeeded",
      livemode: false,
      data: {
        object: {
          id: "cs_ach_1",
          mode: "subscription",
          payment_status: "paid",
          amount_total: 9900,
          customer: "cus_ach_1",
          customer_email: "ach-owner@fixture.test",
          subscription: "sub_ach_1",
          customer_details: { name: "Billing Fixture Co", email: "ach-owner@fixture.test" },
        },
      },
    });
    assert.equal(succeeded.handled, true);
    vendor = (await listVendors()).find((item) => item.id === "v-ach-1");
    assert.equal(vendor?.claimed, true);
    assert.equal(vendor?.listingTier, "preferred");

    await upsertVendor(
      fixtureVendor({
        id: "v-ach-fail",
        slug: "billing-fixture-fail",
        email: "ach-fail@fixture.test",
        displayName: "ACH Fail Co",
        name: "ACH Fail Co",
        claimed: false,
        mrr: 0,
      }),
    );
    await processStripeEvent({
      id: "evt_ach_fail_sub",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_ach_fail",
          status: "incomplete",
          customer: "cus_ach_fail",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: priceId,
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
          metadata: {
            email: "ach-fail@fixture.test",
            businessName: "ACH Fail Co",
          },
        },
      },
    });
    await processStripeEvent({
      id: "evt_ach_fail_unpaid",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_ach_fail",
          mode: "subscription",
          payment_status: "unpaid",
          customer: "cus_ach_fail",
          customer_email: "ach-fail@fixture.test",
          subscription: "sub_ach_fail",
          customer_details: { name: "ACH Fail Co", email: "ach-fail@fixture.test" },
        },
      },
    });
    const failed = await processStripeEvent({
      id: "evt_ach_async_failed",
      type: "checkout.session.async_payment_failed",
      livemode: false,
      data: {
        object: {
          id: "cs_ach_fail",
          mode: "subscription",
          payment_status: "unpaid",
          customer: "cus_ach_fail",
          customer_email: "ach-fail@fixture.test",
          subscription: "sub_ach_fail",
          customer_details: { name: "ACH Fail Co", email: "ach-fail@fixture.test" },
        },
      },
    });
    assert.equal(failed.handled, true);
    assert.ok(failed.createdExceptionId);
    vendor = (await listVendors()).find((item) => item.id === "v-ach-fail");
    assert.equal(vendor?.claimed, false);
    sub = (await listStripeSubscriptions()).find((item) => item.id === "sub_ach_fail");
    assert.notEqual(sub?.status, "active");
    const exceptions = await listExceptions();
    const achException = exceptions.find((item) => item.id === failed.createdExceptionId);
    assert.ok(achException);
    assert.equal(achException?.type, "founding-pitch");
    assert.equal(achException?.entityLabel, "ACH Fail Co");
  });

  it("does not grant vendor access from subscription.created/updated alone", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await upsertVendor(
      fixtureVendor({
        id: "v-sub-only",
        email: "sub-only@fixture.test",
        claimed: false,
      }),
    );
    await processStripeEvent({
      id: "evt_sub_only_created",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_only",
          status: "active",
          customer: "cus_sub_only",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: "price_1UqF8KHCfV0YLnflsvLjbj7u",
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
          metadata: {
            email: "sub-only@fixture.test",
            businessName: "Billing Fixture Co",
          },
        },
      },
    });
    const vendor = (await listVendors()).find((item) => item.id === "v-sub-only");
    assert.equal(vendor?.claimed, false);
    const sub = (await listStripeSubscriptions()).find((item) => item.id === "sub_only");
    assert.equal(sub?.status, "active");
    assert.equal(sub?.monthlyAmount, 99);
  });

  it("unhandled event types are acknowledged without throwing", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    const result = await processStripeEvent({
      id: "evt_unhandled_ping",
      type: "ping",
      livemode: false,
      data: { object: { id: "obj_ping" } },
    });
    assert.equal(result.handled, false);
    assert.equal(result.duplicate, false);
    assert.equal(result.storageUnavailable, undefined);
  });

  it("retries a webhook after the first delivery throws, then skips a later duplicate", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    const event = {
      id: "evt_retry_after_throw",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_retry_throw",
          status: "incomplete",
          customer: "cus_retry_throw",
          items: { data: [] },
        },
      },
    };
    setStripeProcessFaultForTests(() => {
      throw new Error("forced processing failure");
    });
    const first = await processStripeEvent(event);
    assert.equal(first.storageUnavailable, true);
    assert.equal(first.duplicate, false);

    setStripeProcessFaultForTests(null);
    const retry = await processStripeEvent(event);
    assert.equal(retry.storageUnavailable, undefined);
    assert.equal(retry.handled, true);
    assert.equal(retry.duplicate, false);

    const later = await processStripeEvent(event);
    assert.equal(later.duplicate, true);
  });

  it("alerts hello@ and opens a Studio exception when checkout completes unpaid", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    process.env.RESEND_API_KEY = "re_test_unpaid";
    const calls: Array<{ to?: unknown; subject?: unknown }> = [];
    bindLeadAlertFetchForTests(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        to?: unknown;
        subject?: unknown;
      };
      calls.push(body);
      return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
    });
    await upsertVendor(fixtureVendor({ claimed: false, mrr: 50, sealIssued: false }));
    const result = await processStripeEvent({
      id: "evt_unpaid_alert",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_unpaid_alert",
          mode: "subscription",
          payment_status: "unpaid",
          customer: "cus_unpaid_alert",
          customer_email: "owner@fixture.test",
          subscription: "sub_unpaid_alert",
          customer_details: { name: "Billing Fixture Co", email: "owner@fixture.test" },
        },
      },
    });
    assert.equal(result.handled, true);
    assert.ok(result.createdExceptionId);
    const vendor = (await listVendors()).find((item) => item.id === "v-billing-1");
    assert.equal(vendor?.claimed, false);
    assert.equal(vendor?.sealIssued, false);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0]?.to, ["hello@napleslist.com"]);
  });

  it("does not grant the seal when a paid checkout activates a vendor", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    const priceId = "price_1UqF8KHCfV0YLnflsvLjbj7u";
    await upsertVendor(fixtureVendor({ claimed: false, mrr: 0, sealIssued: false }));
    await processStripeEvent({
      id: "evt_paid_no_seal",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_paid_no_seal",
          mode: "subscription",
          payment_status: "paid",
          amount_total: 9900,
          customer: "cus_paid_no_seal",
          customer_email: "owner@fixture.test",
          subscription: "sub_paid_no_seal",
        },
      },
    });
    await processStripeEvent({
      id: "evt_paid_no_seal_sub",
      type: "customer.subscription.created",
      livemode: false,
      data: {
        object: {
          id: "sub_paid_no_seal",
          status: "active",
          customer: "cus_paid_no_seal",
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: priceId,
                  unit_amount: 9900,
                  recurring: { interval: "month", interval_count: 1 },
                },
              },
            ],
          },
          metadata: {
            email: "owner@fixture.test",
            businessName: "Billing Fixture Co",
          },
        },
      },
    });
    const vendor = (await listVendors()).find((item) => item.id === "v-billing-1");
    assert.equal(vendor?.sealIssued ?? false, false);
  });

  it("documents async ACH events on the live endpoint list", () => {
    assert.equal(
      LIVE_ENDPOINT_EVENT_TYPES.includes("checkout.session.async_payment_succeeded"),
      true,
    );
    assert.equal(
      LIVE_ENDPOINT_EVENT_TYPES.includes("checkout.session.async_payment_failed"),
      true,
    );
  });

  it("charge.refunded then refund keeps one row and stays idempotent", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await processStripeEvent({
      id: "evt_pay_charge_first",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_charge_first",
          mode: "payment",
          payment_status: "paid",
          amount_total: 100,
          payment_intent: "pi_charge_first",
        },
      },
    });

    const chargeEvent = {
      id: "evt_charge_refunded_first",
      type: "charge.refunded",
      livemode: false,
      data: {
        object: {
          id: "ch_charge_first",
          amount_refunded: 100,
          refunded: true,
          payment_intent: "pi_charge_first",
          status: "succeeded",
        },
      },
    };
    await processStripeEvent(chargeEvent);
    assert.equal((await listStripeRefunds()).length, 1);
    assert.equal(
      (await listStripeRefunds())[0]?.id,
      synthesizedChargeRefundId("ch_charge_first"),
    );

    const refundEvent = {
      id: "evt_re_after_charge",
      type: "refund.created",
      livemode: false,
      data: {
        object: {
          id: "re_charge_first",
          amount: 100,
          status: "succeeded",
          charge: "ch_charge_first",
          payment_intent: "pi_charge_first",
        },
      },
    };
    await processStripeEvent(refundEvent);
    let refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_charge_first");
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 100);
    assert.equal((await listStripePayments())[0]?.amountRefundedCents, 100);
    assert.equal((await revenueSummary()).oneTimeRefunded, 1);

    // Idempotent replays must not reintroduce the synthesized row or double totals.
    await processStripeEvent(chargeEvent);
    await processStripeEvent(refundEvent);
    refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_charge_first");
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 100);
    assert.equal((await revenueSummary()).oneTimeNet, 0);
  });

  it("refund then charge.refunded keeps one row and stays idempotent", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await processStripeEvent({
      id: "evt_pay_refund_first",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_refund_first",
          mode: "payment",
          payment_status: "paid",
          amount_total: 100,
          payment_intent: "pi_refund_first",
        },
      },
    });

    const refundEvent = {
      id: "evt_re_before_charge",
      type: "refund.created",
      livemode: false,
      data: {
        object: {
          id: "re_refund_first",
          amount: 100,
          status: "succeeded",
          charge: "ch_refund_first",
          payment_intent: "pi_refund_first",
        },
      },
    };
    await processStripeEvent(refundEvent);
    assert.equal((await listStripeRefunds()).length, 1);

    const chargeEvent = {
      id: "evt_charge_after_refund",
      type: "charge.refunded",
      livemode: false,
      data: {
        object: {
          id: "ch_refund_first",
          amount_refunded: 100,
          refunded: true,
          payment_intent: "pi_refund_first",
          status: "succeeded",
        },
      },
    };
    await processStripeEvent(chargeEvent);
    let refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_refund_first");
    assert.equal(
      refunds.some((row) => row.id === synthesizedChargeRefundId("ch_refund_first")),
      false,
    );
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 100);
    assert.equal((await listStripePayments())[0]?.amountRefundedCents, 100);

    await processStripeEvent(refundEvent);
    await processStripeEvent(chargeEvent);
    refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_refund_first");
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 100);
    assert.equal((await revenueSummary()).oneTimeNet, 0);
  });

  it("commitStripeProcessing drops synthesized rows when a real refund lands", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await commitStripeProcessing({
      eventId: "evt_seed_synth",
      refund: {
        id: synthesizedChargeRefundId("ch_cleanup"),
        paymentId: "pay:cs:cleanup",
        chargeId: "ch_cleanup",
        paymentIntentId: "pi_cleanup",
        amountCents: 100,
        status: "succeeded",
        updatedAt: new Date().toISOString(),
      },
    });
    await commitStripeProcessing({
      eventId: "evt_seed_real",
      refund: {
        id: "re_cleanup",
        paymentId: "pay:cs:cleanup",
        chargeId: "ch_cleanup",
        paymentIntentId: "pi_cleanup",
        amountCents: 100,
        status: "succeeded",
        updatedAt: new Date().toISOString(),
      },
    });
    // Atomic charge-level dedupe: the real write removes any synthesized companion
    // in the same commit, so both rows never remain.
    const refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_cleanup");
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 100);
  });

  it("reconcile cleanup drops legacy synthesized rows that still sit beside a real refund", async () => {
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    await mutateNaplesListState((state) => {
      state.stripeRefunds = [
        {
          id: synthesizedChargeRefundId("ch_cleanup_legacy"),
          paymentId: "pay:cs:cleanup_legacy",
          chargeId: "ch_cleanup_legacy",
          paymentIntentId: "pi_cleanup_legacy",
          amountCents: 100,
          status: "succeeded",
          updatedAt: new Date().toISOString(),
        },
        {
          id: "re_cleanup_legacy",
          paymentId: "pay:cs:cleanup_legacy",
          chargeId: "ch_cleanup_legacy",
          paymentIntentId: "pi_cleanup_legacy",
          amountCents: 100,
          status: "succeeded",
          updatedAt: new Date().toISOString(),
        },
      ];
    });
    let refunds = await listStripeRefunds();
    assert.equal(refunds.length, 2);
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 100);

    const removed = await cleanupSupersededSynthesizedRefunds();
    assert.equal(removed, 1);
    refunds = await listStripeRefunds();
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.id, "re_cleanup_legacy");
    assert.equal(await cleanupSupersededSynthesizedRefunds(), 0);
  });

  it("property: interleaved charge.refunded and refund.created never leave both rows", async () => {
    // Deterministic schedules plus Promise.all races for the same charge with
    // distinct Stripe event IDs (the read-then-write race at priorRefunds).
    const schedules: Array<Array<"charge" | "refund">> = [
      ["charge", "refund"],
      ["refund", "charge"],
      ["charge", "refund", "charge", "refund"],
      ["refund", "charge", "refund", "charge"],
      ["charge", "charge", "refund"],
      ["refund", "refund", "charge"],
    ];

    for (let run = 0; run < schedules.length + 40; run += 1) {
      resetNaplesListStoreMemoryForTests();
      setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
      const chargeId = `ch_race_${run}`;
      const pi = `pi_race_${run}`;
      await processStripeEvent({
        id: `evt_pay_race_${run}`,
        type: "checkout.session.completed",
        livemode: false,
        data: {
          object: {
            id: `cs_race_${run}`,
            mode: "payment",
            payment_status: "paid",
            amount_total: 2500,
            payment_intent: pi,
          },
        },
      });

      const chargeEvent = (n: number) => ({
        id: `evt_charge_race_${run}_${n}`,
        type: "charge.refunded" as const,
        livemode: false,
        data: {
          object: {
            id: chargeId,
            amount_refunded: 2500,
            refunded: true,
            payment_intent: pi,
            status: "succeeded",
          },
        },
      });
      const refundEvent = (n: number) => ({
        id: `evt_re_race_${run}_${n}`,
        type: "refund.created" as const,
        livemode: false,
        data: {
          object: {
            id: `re_race_${run}`,
            amount: 2500,
            status: "succeeded",
            charge: chargeId,
            payment_intent: pi,
          },
        },
      });

      if (run < schedules.length) {
        for (let i = 0; i < schedules[run]!.length; i += 1) {
          const step = schedules[run]![i]!;
          await processStripeEvent(
            step === "charge" ? chargeEvent(i) : refundEvent(i),
          );
        }
      } else {
        // Overlapping interleaved delivery of both event types.
        await Promise.all([
          processStripeEvent(chargeEvent(0)),
          processStripeEvent(refundEvent(0)),
          processStripeEvent(chargeEvent(1)),
          processStripeEvent(refundEvent(1)),
        ]);
      }

      const refunds = await listStripeRefunds();
      const hasReal = refunds.some((row) => row.id === `re_race_${run}`);
      const hasSynth = refunds.some((row) =>
        isSynthesizedChargeRefundId(row.id),
      );
      assert.equal(
        hasReal && hasSynth,
        false,
        `run ${run} left both real and synth: ${refunds.map((r) => r.id).join(",")}`,
      );
      assert.ok(sumRefundCentsDedupeByCharge(refunds) <= 2500);
      if (hasReal) {
        assert.equal(refunds.filter((row) => !isSynthesizedChargeRefundId(row.id)).length, 1);
      }
    }
  });

  it("two store instances keep the real refund when charge.refunded overlaps refund.created", async () => {
    const seeded = await ready();
    const inner = createMemoryOpsStore();
    await inner.put("ops/napleslist-state.json", JSON.stringify(seeded));

    let releaseStaleWrite!: () => void;
    const staleWriteHeld = new Promise<void>((resolve) => {
      releaseStaleWrite = resolve;
    });
    let staleWriteEntered = false;
    let holdNextCompareAndSet = false;
    const compareAndSet = inner.compareAndSet.bind(inner);
    setOpsStoreForTests({
      ...inner,
      id: "memory-test",
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
      compareAndSet: async (key, expectedRevision, text) => {
        if (holdNextCompareAndSet) {
          holdNextCompareAndSet = false;
          staleWriteEntered = true;
          await staleWriteHeld;
        }
        return compareAndSet(key, expectedRevision, text);
      },
    });
    resetNaplesListStoreMemoryForTests();
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());
    resetStripeRefundGateMemoryForTests();

    const chargeId = "ch_two_instance";
    const pi = "pi_two_instance";
    const paid = await processStripeEvent({
      id: "evt_pay_two_instance",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_two_instance",
          mode: "payment",
          payment_status: "paid",
          amount_total: 2500,
          payment_intent: pi,
        },
      },
    });
    assert.equal(paid.handled, true);
    await mutateNaplesListState((state) => {
      const payment = state.stripePayments[0];
      if (payment) payment.chargeId = chargeId;
    });

    const stale = createStoreInstanceForTests();
    const writer = createStoreInstanceForTests();
    await runWithStoreInstanceForTests(stale, () => ready());

    holdNextCompareAndSet = true;
    const staleRun = runWithStoreInstanceForTests(stale, () =>
      processStripeEvent({
        id: "evt_charge_two_instance",
        type: "charge.refunded",
        livemode: false,
        data: {
          object: {
            id: chargeId,
            amount_refunded: 2500,
            refunded: true,
            payment_intent: pi,
            status: "succeeded",
          },
        },
      }),
    );
    const started = Date.now();
    while (!staleWriteEntered) {
      if (Date.now() - started > 5000) {
        throw new Error("stale charge.refunded did not reach persist");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const writerResult = await runWithStoreInstanceForTests(writer, () =>
      processStripeEvent({
        id: "evt_re_two_instance",
        type: "refund.created",
        livemode: false,
        data: {
          object: {
            id: "re_two_instance",
            amount: 2500,
            status: "succeeded",
            charge: chargeId,
            payment_intent: pi,
          },
        },
      }),
    );
    releaseStaleWrite();
    const staleResult = await staleRun;

    assert.equal(writerResult.handled, true);
    assert.equal(staleResult.handled, true);

    const reader = createStoreInstanceForTests();
    const refunds = await runWithStoreInstanceForTests(reader, () => listStripeRefunds());
    assert.equal(
      refunds.some((row) => row.id === "re_two_instance"),
      true,
    );
    assert.equal(
      refunds.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
    );
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 2500);
  });

  async function raceClaimInFlight(input: {
    label: string;
    mutation: { claimRealRefund?: boolean; chargeHasRealRefund?: boolean };
  }) {
    resetStripeRefundGateMemoryForTests();
    setStripeRefundGateForTests(
      wrapStripeRefundGateForMutation(createMemoryStripeRefundGate(), input.mutation),
    );
    const chargeId = `ch_${input.label}`;
    const pi = `pi_${input.label}`;
    await seedPaidCharge({
      chargeId,
      paymentIntentId: pi,
      eventPrefix: `evt_${input.label}`,
    });

    let releaseClaim!: () => void;
    const claimHeld = new Promise<void>((resolve) => {
      releaseClaim = resolve;
    });
    let claimEntered = false;
    setAfterClaimRealRefundHookForTests(async () => {
      claimEntered = true;
      await claimHeld;
    });

    const writer = createStoreInstanceForTests();
    const synth = createStoreInstanceForTests();
    const writerRun = runWithStoreInstanceForTests(writer, () =>
      processStripeEvent({
        id: `evt_${input.label}_re`,
        type: "refund.created",
        livemode: false,
        data: {
          object: {
            id: `re_${input.label}`,
            amount: 2500,
            status: "succeeded",
            charge: chargeId,
            payment_intent: pi,
          },
        },
      }),
    );

    const started = Date.now();
    while (!claimEntered) {
      if (Date.now() - started > 5000) {
        throw new Error(`${input.label}: claim hook did not run`);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    await runWithStoreInstanceForTests(synth, () =>
      processStripeEvent({
        id: `evt_${input.label}_charge`,
        type: "charge.refunded",
        livemode: false,
        data: {
          object: {
            id: chargeId,
            amount_refunded: 2500,
            refunded: true,
            payment_intent: pi,
            status: "succeeded",
          },
        },
      }),
    );

    const midFlight = await runWithStoreInstanceForTests(synth, () =>
      listStripeRefunds(),
    );
    releaseClaim();
    await writerRun;
    return midFlight;
  }

  it("mutation: without claimRealRefund, charge.refunded inserts synth while real is in flight", async () => {
    const midFlight = await raceClaimInFlight({
      label: "no_claim",
      mutation: { claimRealRefund: false, chargeHasRealRefund: true },
    });
    assert.equal(
      midFlight.some((row) => isSynthesizedChargeRefundId(row.id)),
      true,
      "disabling claimRealRefund must let synth land before the real persist",
    );
  });

  it("mutation: without chargeHasRealRefund, charge.refunded inserts synth after SETNX claim", async () => {
    const midFlight = await raceClaimInFlight({
      label: "no_charge_gate",
      mutation: { claimRealRefund: true, chargeHasRealRefund: false },
    });
    assert.equal(
      midFlight.some((row) => isSynthesizedChargeRefundId(row.id)),
      true,
      "disabling chargeHasRealRefund must ignore the SETNX charge key",
    );
  });

  it("with claimRealRefund and chargeHasRealRefund, charge.refunded skips synth mid-flight", async () => {
    resetStripeRefundGateMemoryForTests();
    setStripeRefundGateForTests(
      wrapStripeRefundGateForMutation(createMemoryStripeRefundGate(), {
        claimRealRefund: true,
        chargeHasRealRefund: true,
      }),
    );
    const chargeId = "ch_guards_on";
    const pi = "pi_guards_on";
    await seedPaidCharge({
      chargeId,
      paymentIntentId: pi,
      eventPrefix: "evt_guards_on",
    });

    let releaseClaim!: () => void;
    const claimHeld = new Promise<void>((resolve) => {
      releaseClaim = resolve;
    });
    let claimEntered = false;
    setAfterClaimRealRefundHookForTests(async () => {
      claimEntered = true;
      await claimHeld;
    });

    const writer = createStoreInstanceForTests();
    const synth = createStoreInstanceForTests();
    const writerRun = runWithStoreInstanceForTests(writer, () =>
      processStripeEvent({
        id: "evt_guards_on_re",
        type: "refund.created",
        livemode: false,
        data: {
          object: {
            id: "re_guards_on",
            amount: 2500,
            status: "succeeded",
            charge: chargeId,
            payment_intent: pi,
          },
        },
      }),
    );
    const started = Date.now();
    while (!claimEntered) {
      if (Date.now() - started > 5000) {
        throw new Error("guards_on: claim hook did not run");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    await runWithStoreInstanceForTests(synth, () =>
      processStripeEvent({
        id: "evt_guards_on_charge",
        type: "charge.refunded",
        livemode: false,
        data: {
          object: {
            id: chargeId,
            amount_refunded: 2500,
            refunded: true,
            payment_intent: pi,
            status: "succeeded",
          },
        },
      }),
    );
    const midFlight = await runWithStoreInstanceForTests(synth, () =>
      listStripeRefunds(),
    );
    assert.equal(
      midFlight.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
    );

    releaseClaim();
    await writerRun;
    const refunds = await runWithStoreInstanceForTests(writer, () =>
      listStripeRefunds(),
    );
    assert.equal(
      refunds.some((row) => row.id === "re_guards_on"),
      true,
    );
    assert.equal(
      refunds.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
    );
  });
});

type RespValue = string | number | null;

/** Minimal RESP client. Same pattern as stripe-billing-claim.test.ts (#79). */
class RedisTcpClient {
  private socket: net.Socket;
  private buffer = Buffer.alloc(0);
  private pending: Array<{
    resolve: (value: RespValue) => void;
    reject: (error: Error) => void;
  }> = [];

  private constructor(socket: net.Socket) {
    this.socket = socket;
    socket.on("data", (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.drain();
    });
    socket.on("error", (error) => {
      const pending = this.pending.splice(0);
      for (const waiter of pending) waiter.reject(error);
    });
  }

  static connect(host: string, port: number, timeoutMs = 1500): Promise<RedisTcpClient> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host, port });
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error(`Redis TCP connect timed out for ${host}:${port}`));
      }, timeoutMs);
      socket.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      socket.once("connect", () => {
        clearTimeout(timer);
        resolve(new RedisTcpClient(socket));
      });
    });
  }

  command(...args: string[]): Promise<RespValue> {
    const parts = [`*${args.length}\r\n`];
    for (const arg of args) {
      const bytes = Buffer.byteLength(arg);
      parts.push(`$${bytes}\r\n${arg}\r\n`);
    }
    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });
      this.socket.write(parts.join(""));
    });
  }

  async close(): Promise<void> {
    this.socket.end();
  }

  private drain(): void {
    while (this.pending.length > 0) {
      const parsed = parseResp(this.buffer);
      if (!parsed) return;
      this.buffer = this.buffer.subarray(parsed.offset);
      const waiter = this.pending.shift()!;
      if (parsed.error) waiter.reject(new Error(parsed.error));
      else waiter.resolve(parsed.value);
    }
  }
}

function parseResp(
  buffer: Buffer,
): { value: RespValue; offset: number; error?: string } | null {
  if (buffer.length === 0) return null;
  const type = String.fromCharCode(buffer[0]!);
  const lineEnd = buffer.indexOf("\r\n");
  if (lineEnd < 0) return null;
  const line = buffer.subarray(1, lineEnd).toString("utf8");
  if (type === "+") return { value: line, offset: lineEnd + 2 };
  if (type === "-") return { value: null, offset: lineEnd + 2, error: line };
  if (type === ":") return { value: Number(line), offset: lineEnd + 2 };
  if (type === "$") {
    const len = Number(line);
    if (len < 0) return { value: null, offset: lineEnd + 2 };
    const start = lineEnd + 2;
    const end = start + len;
    if (buffer.length < end + 2) return null;
    return {
      value: buffer.subarray(start, end).toString("utf8"),
      offset: end + 2,
    };
  }
  throw new Error(`Unsupported RESP type ${type}`);
}

function redisEndpointFromEnv(): { host: string; port: number } | null {
  const raw = process.env.BILLING_LUA_REDIS_URL?.trim();
  if (!raw) return null;
  const url = new URL(raw);
  return { host: url.hostname || "127.0.0.1", port: Number(url.port || 6379) };
}

function refundGateRedisFromTcp(client: RedisTcpClient): RefundGateRedis {
  return {
    async setNxEx(key, value, exSeconds) {
      const result = await client.command(
        "SET",
        key,
        value,
        "EX",
        String(exSeconds),
        "NX",
      );
      return result === "OK";
    },
    async get(key) {
      const value = await client.command("GET", key);
      return value == null ? null : String(value);
    },
  };
}

describe("two-instance refund gate against local redis-server", () => {
  let redisProc: ChildProcess | null = null;
  let client: RedisTcpClient | null = null;
  const ciExpectsRedis = Boolean(process.env.BILLING_LUA_REDIS_URL?.trim());

  async function ping(target: RedisTcpClient): Promise<boolean> {
    try {
      return (await target.command("PING")) === "PONG";
    } catch {
      return false;
    }
  }

  async function connectRequired(): Promise<RedisTcpClient> {
    const endpoint = redisEndpointFromEnv();
    if (!endpoint) {
      throw new Error("BILLING_LUA_REDIS_URL is set but could not be parsed");
    }
    const connected = await RedisTcpClient.connect(endpoint.host, endpoint.port);
    if (!(await ping(connected))) {
      await connected.close();
      throw new Error(
        `BILLING_LUA_REDIS_URL is set but Redis at ${endpoint.host}:${endpoint.port} did not answer PING`,
      );
    }
    return connected;
  }

  async function connectOptionalLocal(): Promise<RedisTcpClient | null> {
    try {
      const existing = await RedisTcpClient.connect("127.0.0.1", 6379, 400);
      if (await ping(existing)) return existing;
      await existing.close();
    } catch {
      // No listener on the default port.
    }

    const port = 6400 + Math.floor(Math.random() * 200);
    redisProc = spawn(
      "redis-server",
      [
        "--port",
        String(port),
        "--save",
        "",
        "--appendonly",
        "no",
        "--dir",
        "/tmp",
        "--dbfilename",
        `naples-refund-gate-${port}.rdb`,
      ],
      { stdio: "ignore" },
    );
    redisProc.on("error", () => {
      redisProc = null;
    });
    for (let i = 0; i < 40; i += 1) {
      try {
        const candidate = await RedisTcpClient.connect("127.0.0.1", port, 200);
        if (await ping(candidate)) return candidate;
        await candidate.close();
      } catch {
        // redis-server may still be starting, or may be absent.
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (redisProc) {
      redisProc.kill("SIGTERM");
      redisProc = null;
    }
    return null;
  }

  after(async () => {
    if (client) {
      if (redisProc) {
        try {
          await client.command("SHUTDOWN", "NOSAVE");
        } catch {
          // Server may already be gone.
        }
      }
      await client.close();
      client = null;
    }
    if (redisProc) {
      redisProc.kill("SIGTERM");
      redisProc = null;
    }
  });

  async function ensureClient(t: {
    skip: (message?: string) => void;
  }): Promise<RedisTcpClient | null> {
    if (client) return client;
    if (ciExpectsRedis) {
      client = await connectRequired();
    } else {
      client = await connectOptionalLocal();
      if (!client) {
        t.skip("local redis-server not available");
        return null;
      }
    }
    return client;
  }

  /**
   * Pause refund.created after Redis SETNX writes the charge key, then deliver
   * charge.refunded on another store instance. Mirrors memory raceClaimInFlight.
   */
  async function raceRedisClaimInFlight(input: {
    redis: RedisTcpClient;
    label: string;
    mutation?: { claimRealRefund?: boolean; chargeHasRealRefund?: boolean };
  }) {
    await input.redis.command("FLUSHDB");
    const redisGate = createRedisStripeRefundGate(
      refundGateRedisFromTcp(input.redis),
    );
    setStripeRefundGateForTests(
      input.mutation
        ? wrapStripeRefundGateForMutation(redisGate, input.mutation)
        : redisGate,
    );

    const chargeId = `ch_${input.label}`;
    const pi = `pi_${input.label}`;
    const refundId = `re_${input.label}`;
    await seedPaidCharge({
      chargeId,
      paymentIntentId: pi,
      eventPrefix: `evt_${input.label}`,
    });

    let releaseClaim!: () => void;
    const claimHeld = new Promise<void>((resolve) => {
      releaseClaim = resolve;
    });
    let claimEntered = false;
    setAfterClaimRealRefundHookForTests(async () => {
      claimEntered = true;
      await claimHeld;
    });

    const writer = createStoreInstanceForTests();
    const synth = createStoreInstanceForTests();
    const writerRun = runWithStoreInstanceForTests(writer, () =>
      processStripeEvent({
        id: `evt_${input.label}_re`,
        type: "refund.created",
        livemode: false,
        data: {
          object: {
            id: refundId,
            amount: 2500,
            status: "succeeded",
            charge: chargeId,
            payment_intent: pi,
          },
        },
      }),
    );

    const started = Date.now();
    while (!claimEntered) {
      if (Date.now() - started > 5000) {
        throw new Error(`${input.label}: claim hook did not run`);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const chargeKey = await input.redis.command(
      "GET",
      `ops:v1:billing:refund-charge:${chargeId}`,
    );

    await runWithStoreInstanceForTests(synth, () =>
      processStripeEvent({
        id: `evt_${input.label}_charge`,
        type: "charge.refunded",
        livemode: false,
        data: {
          object: {
            id: chargeId,
            amount_refunded: 2500,
            refunded: true,
            payment_intent: pi,
            status: "succeeded",
          },
        },
      }),
    );

    const midFlight = await runWithStoreInstanceForTests(synth, () =>
      listStripeRefunds(),
    );
    return {
      chargeId,
      refundId,
      chargeKey,
      midFlight,
      writer,
      writerRun,
      releaseClaim,
    };
  }

  it("two store instances keep the real refund when Redis SETNX gates the charge", async (t) => {
    const redis = await ensureClient(t);
    if (!redis) return;

    await redis.command("FLUSHDB");
    setStripeRefundGateForTests(
      createRedisStripeRefundGate(refundGateRedisFromTcp(redis)),
    );

    const seeded = await ready();
    const inner = createMemoryOpsStore();
    await inner.put("ops/napleslist-state.json", JSON.stringify(seeded));

    let releaseStaleWrite!: () => void;
    const staleWriteHeld = new Promise<void>((resolve) => {
      releaseStaleWrite = resolve;
    });
    let staleWriteEntered = false;
    let holdNextCompareAndSet = false;
    const compareAndSet = inner.compareAndSet.bind(inner);
    setOpsStoreForTests({
      ...inner,
      id: "memory-test",
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
      compareAndSet: async (key, expectedRevision, text) => {
        if (holdNextCompareAndSet) {
          holdNextCompareAndSet = false;
          staleWriteEntered = true;
          await staleWriteHeld;
        }
        return compareAndSet(key, expectedRevision, text);
      },
    });
    resetNaplesListStoreMemoryForTests();
    setBillingDedupeStoreForTests(createMemoryBillingDedupeStore());

    const chargeId = "ch_redis_two_instance";
    const pi = "pi_redis_two_instance";
    const paid = await processStripeEvent({
      id: "evt_pay_redis_two_instance",
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          id: "cs_redis_two_instance",
          mode: "payment",
          payment_status: "paid",
          amount_total: 2500,
          payment_intent: pi,
        },
      },
    });
    assert.equal(paid.handled, true);
    await mutateNaplesListState((state) => {
      const payment = state.stripePayments[0];
      if (payment) payment.chargeId = chargeId;
    });

    const stale = createStoreInstanceForTests();
    const writer = createStoreInstanceForTests();
    await runWithStoreInstanceForTests(stale, () => ready());

    holdNextCompareAndSet = true;
    const staleRun = runWithStoreInstanceForTests(stale, () =>
      processStripeEvent({
        id: "evt_charge_redis_two_instance",
        type: "charge.refunded",
        livemode: false,
        data: {
          object: {
            id: chargeId,
            amount_refunded: 2500,
            refunded: true,
            payment_intent: pi,
            status: "succeeded",
          },
        },
      }),
    );
    const started = Date.now();
    while (!staleWriteEntered) {
      if (Date.now() - started > 5000) {
        throw new Error("stale charge.refunded did not reach persist");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const writerResult = await runWithStoreInstanceForTests(writer, () =>
      processStripeEvent({
        id: "evt_re_redis_two_instance",
        type: "refund.created",
        livemode: false,
        data: {
          object: {
            id: "re_redis_two_instance",
            amount: 2500,
            status: "succeeded",
            charge: chargeId,
            payment_intent: pi,
          },
        },
      }),
    );
    releaseStaleWrite();
    const staleResult = await staleRun;

    assert.equal(writerResult.handled, true);
    assert.equal(staleResult.handled, true);

    const chargeKey = await redis.command(
      "GET",
      `ops:v1:billing:refund-charge:${chargeId}`,
    );
    assert.equal(chargeKey, "re_redis_two_instance");

    const reader = createStoreInstanceForTests();
    const refunds = await runWithStoreInstanceForTests(reader, () =>
      listStripeRefunds(),
    );
    assert.equal(
      refunds.some((row) => row.id === "re_redis_two_instance"),
      true,
    );
    assert.equal(
      refunds.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
    );
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 2500);
  });

  it("Redis mid-flight: charge.refunded sees SETNX charge key and skips synth", async (t) => {
    const redis = await ensureClient(t);
    if (!redis) return;

    const raced = await raceRedisClaimInFlight({
      redis,
      label: "redis_midflight",
    });
    assert.equal(
      raced.chargeKey,
      raced.refundId,
      "refund.created must SETNX the Redis charge key before persist finishes",
    );
    assert.equal(
      raced.midFlight.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
      "charge.refunded must GET the Redis charge key and skip synth while the claim is held",
    );

    raced.releaseClaim();
    await raced.writerRun;
    const refunds = await runWithStoreInstanceForTests(raced.writer, () =>
      listStripeRefunds(),
    );
    assert.equal(
      refunds.some((row) => row.id === raced.refundId),
      true,
    );
    assert.equal(
      refunds.some((row) => isSynthesizedChargeRefundId(row.id)),
      false,
    );
    assert.equal(sumRefundCentsDedupeByCharge(refunds), 2500);
  });

  it("mutation: without chargeHasRealRefund, Redis mid-flight charge.refunded inserts synth", async (t) => {
    // Disabling chargeHasRealRefund against the live Redis gate must fail the
    // exclusivity assertion above: charge.refunded ignores the SETNX charge key
    // and inserts a synthesized companion while refund.created is paused after
    // claim. claimRealRefund stays enabled so the Redis key is still written.
    const redis = await ensureClient(t);
    if (!redis) return;

    const raced = await raceRedisClaimInFlight({
      redis,
      label: "redis_no_charge_gate",
      mutation: { claimRealRefund: true, chargeHasRealRefund: false },
    });
    assert.equal(
      raced.chargeKey,
      raced.refundId,
      "claimRealRefund must still SETNX the Redis charge key",
    );
    assert.equal(
      raced.midFlight.some((row) => isSynthesizedChargeRefundId(row.id)),
      true,
      "disabling chargeHasRealRefund must ignore the Redis SETNX charge key",
    );

    raced.releaseClaim();
    await raced.writerRun;
  });
});
