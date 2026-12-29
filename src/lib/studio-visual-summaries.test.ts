import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import {
  buildConversionFunnel,
  buildPipelineDistribution,
} from "./studio-visual-summaries";
import { PIPELINE_STAGES, vendorStageLabel } from "./vendor-stage-filter";
import type { Vendor } from "./types";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, label);
  assert.equal(value.includes("&mdash;"), false, label);
}

describe("readable pipeline stage labels", () => {
  it("covers all 6 stages with zero raw OUTREACH-SENT / FOUNDING-PITCH slugs", () => {
    assert.equal(PIPELINE_STAGES.length, 6);
    const labels = PIPELINE_STAGES.map(vendorStageLabel);
    assert.deepEqual(labels, [
      "Spotted",
      "Researched",
      "Outreach Sent",
      "Founding Pitch",
      "Active Paid",
      "Renewal Due",
    ]);
    for (const label of labels) {
      assert.equal(/OUTREACH-SENT|FOUNDING-PITCH|ACTIVE-PREFERRED|RENEWAL-DUE/i.test(label), false);
      assert.equal(label.includes("-"), false);
      assertNoEmDash(label, label);
    }
  });
});

describe("conversion funnel", () => {
  it("uses real paid counts and honest empty states without fabricating traffic", () => {
    const empty = buildConversionFunnel({
      publicVisitors: null,
      forVendorsViews: null,
      checkoutClicks: null,
      paidCustomers: 0,
    });

    assert.equal(empty.steps.length, 4);
    assert.equal(empty.hasLiveTraffic, false);
    assert.equal(empty.steps[0]?.count, 0);
    assert.equal(empty.steps[0]?.awaitingLiveTraffic, true);
    assert.equal(empty.steps[0]?.emptyLabel, "Awaiting live traffic");
    assert.equal(empty.steps[0]?.provenance, "Observed");
    assert.equal(empty.steps[3]?.label, "Paid Customers");
    assert.equal(empty.steps[3]?.count, 0);
    assert.equal(empty.steps[3]?.awaitingLiveTraffic, false);

    const live = buildConversionFunnel({
      publicVisitors: 1200,
      forVendorsViews: 80,
      checkoutClicks: 6,
      paidCustomers: 2,
    });
    assert.equal(live.hasLiveTraffic, true);
    assert.equal(live.steps[0]?.count, 1200);
    assert.equal(live.steps[1]?.count, 80);
    assert.equal(live.steps[2]?.count, 6);
    assert.equal(live.steps[3]?.count, 2);
    assert.equal(live.steps.every((step) => step.count >= 0), true);

    // Negative / non-finite inputs never invent positive traffic.
    const clamped = buildConversionFunnel({
      publicVisitors: -5,
      forVendorsViews: Number.NaN,
      checkoutClicks: undefined,
      paidCustomers: 1,
    });
    assert.equal(clamped.steps[0]?.count, 0);
    assert.equal(clamped.steps[1]?.count, 0);
    assert.equal(clamped.steps[2]?.count, 0);
    assert.equal(clamped.steps[3]?.count, 1);
  });
});

describe("pipeline distribution", () => {
  it("computes observed stage counts with readable labels and drill hrefs", () => {
    const distribution = buildPipelineDistribution(seedVendors as Vendor[]);
    assert.equal(distribution.provenance, "Observed");
    assert.equal(distribution.segments.length, 6);
    assert.equal(distribution.total, seedVendors.length);

    const founding = distribution.segments.find((item) => item.stage === "founding-pitch");
    assert.ok(founding);
    assert.equal(founding.label, "Founding Pitch");
    assert.equal(founding.href, "/admin/vendors?stage=founding-pitch");
    assert.equal(founding.count >= 0, true);

    const paid = distribution.segments.find((item) => item.stage === "active-preferred");
    assert.ok(paid);
    assert.equal(paid.label, "Active Paid");
    assert.equal(paid.href, "/admin/vendors?paid=true");

    for (const segment of distribution.segments) {
      assert.equal(/OUTREACH-SENT|FOUNDING-PITCH/i.test(segment.label), false);
      assertNoEmDash(segment.label, `${segment.label} ${segment.href}`);
    }

    const sumShares = distribution.segments.reduce((sum, item) => sum + item.share, 0);
    assert.equal(sumShares <= 1.0001, true);

    assert.equal(distribution.contactReadiness.provenance, "Observed");
    assert.equal(distribution.contactReadiness.total, seedVendors.length);
    assert.equal(distribution.contactReadiness.directEmailReady >= 0, true);
    assert.equal(distribution.contactReadiness.officeEmailReady >= 0, true);
    assert.equal(distribution.contactReadiness.phoneOnlyQuoReady >= 0, true);
    assert.equal(distribution.contactReadiness.needsDecisionMaker >= 0, true);
    assert.equal(
      distribution.contactReadiness.directEmailReady +
        distribution.contactReadiness.officeEmailReady +
        distribution.contactReadiness.phoneOnlyQuoReady <=
        distribution.contactReadiness.total,
      true,
    );
  });
});
