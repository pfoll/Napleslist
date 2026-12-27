import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  flattenGroupedQueue,
  groupPriorityQueue,
  matchesQueueQuery,
  queueActionGroupFor,
} from "./queue-groups";
import type { ExceptionItem, PriorityBreakdown } from "./types";

function scoring(): ExceptionItem["scoring"] {
  return {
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
  };
}

function item(
  overrides: Partial<ExceptionItem> & Pick<ExceptionItem, "id" | "reasonCode" | "type">,
): ExceptionItem {
  return {
    entityId: overrides.id,
    entityLabel: overrides.entityLabel ?? overrides.id,
    title: overrides.title ?? overrides.id,
    why: "Needs a decision.",
    confidence: 0.8,
    evidence: [],
    impact: "Studio",
    revenueImpact: 0,
    recommendation: "Review.",
    status: "open",
    scoring: scoring(),
    ...overrides,
  };
}

function ranked(
  exception: ExceptionItem,
  score: number,
  bucket: PriorityBreakdown["bucket"] = score >= 80 ? "P0" : score >= 60 ? "P1" : score >= 35 ? "P2" : "P3",
) {
  return {
    exception,
    priority: {
      score,
      bucket,
      reasonCode: exception.reasonCode,
      multiplier: 1,
      floorApplied: null,
      floorReason: null,
      factors: [],
      weightedScore: score,
      multipliedScore: score,
    },
  };
}

describe("Priority Queue action groups", () => {
  it("maps founding, trust, editorial, and fallback reason codes", () => {
    assert.equal(
      queueActionGroupFor({ type: "founding-pitch", reasonCode: "REV_ANCHOR_READY" }),
      "founding-pitch",
    );
    assert.equal(
      queueActionGroupFor({ type: "founding-pitch", reasonCode: "REV_FOUNDING_BATCH" }),
      "founding-pitch",
    );
    assert.equal(
      queueActionGroupFor({ type: "founding-pitch", reasonCode: "DEMAND_RADAR_PROSPECT" }),
      "founding-pitch",
    );
    assert.equal(
      queueActionGroupFor({ type: "data-license", reasonCode: "TRUST_INACTIVE_ENTITY" }),
      "directory-trust",
    );
    assert.equal(
      queueActionGroupFor({ type: "reputation", reasonCode: "TRUST_LOW_RATING" }),
      "directory-trust",
    );
    assert.equal(
      queueActionGroupFor({ type: "data-license", reasonCode: "DATA_DOMAIN_PARKED" }),
      "directory-trust",
    );
    assert.equal(
      queueActionGroupFor({ type: "data-license", reasonCode: "DATA_WRONG_CONTACT" }),
      "directory-trust",
    );
    assert.equal(
      queueActionGroupFor({ type: "data-license", reasonCode: "DATA_PHONE_TYPO" }),
      "directory-trust",
    );
    assert.equal(
      queueActionGroupFor({ type: "editorial", reasonCode: "SLA_NEWSLETTER_LOCK" }),
      "editorial",
    );
    assert.equal(
      queueActionGroupFor({ type: "renewal", reasonCode: "REV_CHURN_RISK" }),
      "operations",
    );
  });

  it("sorts items by score within a group and groups by their top score", () => {
    const groups = groupPriorityQueue([
      ranked(item({ id: "pitch-low", type: "founding-pitch", reasonCode: "REV_FOUNDING_BATCH" }), 62),
      ranked(item({ id: "trust-high", type: "data-license", reasonCode: "TRUST_INACTIVE_ENTITY" }), 91),
      ranked(item({ id: "pitch-high", type: "founding-pitch", reasonCode: "REV_ANCHOR_READY" }), 88),
      ranked(item({ id: "ops", type: "renewal", reasonCode: "REV_CHURN_RISK" }), 40),
      ranked(item({ id: "news", type: "editorial", reasonCode: "SLA_NEWSLETTER_LOCK" }), 85),
    ]);

    assert.deepEqual(
      groups.map((group) => group.label),
      [
        "Directory Trust & Verification",
        "Draft Founding Pitch",
        "Editorial & Newsletter",
        "Operations & Follow-Up",
      ],
    );
    assert.deepEqual(
      groups[1]?.items.map((entry) => entry.exception.id),
      ["pitch-high", "pitch-low"],
    );
  });

  it("never duplicates a card across groups and keeps search working", () => {
    const hansen = ranked(
      item({
        id: "hansen",
        type: "founding-pitch",
        reasonCode: "REV_FOUNDING_BATCH",
        entityLabel: "Hansen Painting",
        title: "Hansen Painting is ready for a founding Preferred pitch",
      }),
      74,
    );
    const duplicate = ranked(
      item({
        id: "hansen",
        type: "founding-pitch",
        reasonCode: "REV_FOUNDING_BATCH",
        entityLabel: "Hansen Painting",
      }),
      70,
    );
    const nbs = ranked(
      item({
        id: "nbs",
        type: "data-license",
        reasonCode: "DATA_PHONE_MISMATCH",
        entityLabel: "NBS Painting Services",
        title: "Phone digit mismatch on NBS Painting",
      }),
      66,
    );

    const grouped = groupPriorityQueue([hansen, duplicate, nbs], "hansen");
    const ids = flattenGroupedQueue(grouped).map((entry) => entry.exception.id);
    assert.deepEqual(ids, ["hansen"]);
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0]?.label, "Draft Founding Pitch");
    assert.equal(matchesQueueQuery(nbs, "trust"), true);
    assert.equal(matchesQueueQuery(hansen, "trust"), false);
  });
});
