import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveReadyForReviewTrade } from "./ready-for-review-trade";
import type { ExceptionItem, Vendor } from "./types";

function exception(
  partial: Partial<ExceptionItem> & Pick<ExceptionItem, "id" | "entityId">,
): ExceptionItem {
  return {
    type: "founding-pitch",
    entityLabel: partial.entityLabel ?? "Vendor",
    title: partial.title ?? "Founding pitch",
    why: partial.why ?? "Ready.",
    confidence: 0.9,
    evidence: [],
    impact: partial.impact ?? "Founding outreach",
    revenueImpact: 99,
    recommendation: "Approve",
    status: "approved",
    reasonCode: "REV_FOUNDING_BATCH",
    scoring: {
      mrrAtStake: 99,
      dealKind: "preferred",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: false,
      hoursToDeadline: 72,
      ownerOperated: true,
      liveProfile: true,
      unverified: false,
      anchorsOpen: 1,
      preferredOpen: 3,
      lastPreferredSeat: false,
      effortMinutes: 15,
      listingTier: "basic",
      vendorCategory: null,
      demandCategory: null,
      ...partial.scoring,
    },
    agentStatus: "ready_for_review",
    ...partial,
  };
}

function vendor(id: string, category: string): Vendor {
  return {
    id,
    slug: id,
    name: id,
    displayName: id,
    category,
    services: [category],
    website: null,
    phone: null,
    phoneHref: null,
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Local pro.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: false,
  };
}

describe("resolveReadyForReviewTrade", () => {
  it("never returns founding-pitch for a vendor draft", () => {
    const draft = exception({
      id: "ex-1",
      entityId: "v-nlc2-freeze-the-heat",
      entityLabel: "Freeze The Heat",
      type: "founding-pitch",
      scoring: {
        mrrAtStake: 99,
        dealKind: "preferred",
        inactiveEntity: false,
        wrongContact: false,
        parkedUrl: false,
        lowReview: false,
        preferredListing: false,
        hoursToDeadline: 72,
        ownerOperated: true,
        liveProfile: true,
        unverified: false,
        anchorsOpen: 1,
        preferredOpen: 3,
        lastPreferredSeat: false,
        effortMinutes: 15,
        listingTier: "basic",
        vendorCategory: "Air Duct & Dryer Vent Cleaning",
      },
    });

    const trade = resolveReadyForReviewTrade(draft);
    assert.equal(trade, "Air Duct & Dryer Vent Cleaning");
    assert.notEqual(trade, "founding-pitch");
    assert.equal(trade.includes("founding"), false);
  });

  it("looks up the vendor category when scoring.vendorCategory is missing", () => {
    const draft = exception({
      id: "ex-2",
      entityId: "v-lint",
      entityLabel: "Lint Out Dryer Vent & Air Duct Cleaning",
      type: "founding-pitch",
    });
    const trade = resolveReadyForReviewTrade(draft, [
      vendor("v-lint", "Air Duct & Dryer Vent Cleaning"),
    ]);
    assert.equal(trade, "Air Duct & Dryer Vent Cleaning");
    assert.notEqual(trade, "founding-pitch");
  });

  it("falls back gracefully when a draft is not linked to a vendor", () => {
    const draft = exception({
      id: "ex-3",
      entityId: "missing-vendor",
      type: "founding-pitch",
      impact: "Founding outreach",
    });
    const trade = resolveReadyForReviewTrade(draft, []);
    assert.equal(trade, "Trade pending");
    assert.notEqual(trade, "founding-pitch");
    assert.equal(/founding-pitch|OUTREACH-SENT|ACTIVE-PREFERRED/i.test(trade), false);
  });

  it("ignores raw slug values stored in scoring.vendorCategory", () => {
    const draft = exception({
      id: "ex-4",
      entityId: "v-hvac",
      scoring: {
        mrrAtStake: 99,
        dealKind: "preferred",
        inactiveEntity: false,
        wrongContact: false,
        parkedUrl: false,
        lowReview: false,
        preferredListing: false,
        hoursToDeadline: 72,
        ownerOperated: true,
        liveProfile: true,
        unverified: false,
        anchorsOpen: 1,
        preferredOpen: 3,
        lastPreferredSeat: false,
        effortMinutes: 15,
        listingTier: "basic",
        vendorCategory: "founding-pitch",
      },
    });
    const trade = resolveReadyForReviewTrade(draft, [vendor("v-hvac", "HVAC")]);
    assert.equal(trade, "HVAC");
  });
});
