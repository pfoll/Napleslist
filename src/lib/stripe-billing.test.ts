import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import Stripe from "stripe";
import {
  createMemoryBillingDedupeStore,
  setBillingDedupeStoreForTests,
} from "@/lib/stripe-billing-store";
import { LIVE_STRIPE_PRICE_MAP } from "@/lib/stripe-price-map";
import { processStripeEvent } from "@/lib/stripe-sync";
import { signStripePayload, verifyStripeSignature } from "@/lib/stripe-signature";
import {
  listExceptions,
  listStripePayments,
  listStripeRefunds,
  listStripeSubscriptions,
  listVendors,
  resetNaplesListStoreMemoryForTests,
  revenueSummary,
  upsertVendor,
} from "@/lib/store";
import { resetBlobAccessForTests } from "@/lib/blob-access";
import type { Vendor } from "@/lib/types";

const SECRET = "whsec_test_napleslist_billing";
const originalEnv = { ...process.env };

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  setBillingDedupeStoreForTests(null);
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
});
