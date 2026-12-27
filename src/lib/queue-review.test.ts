import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearInactiveQueueAgentWork,
  isReadyForReviewItem,
  shouldDispatchAgentWork,
} from "./queue-review";
import type { ExceptionItem } from "./types";

function item(overrides: Partial<ExceptionItem> = {}): ExceptionItem {
  return {
    id: "ex-founding-absolute-air-duct-cleaning-1798327629166",
    type: "founding-pitch",
    entityId: "v-1798326253597",
    entityLabel: "Absolute Air Duct Cleaning",
    title: "Absolute Air Duct Cleaning is ready for a founding pitch",
    why: "Basic listing in the founding-pitch pipeline.",
    confidence: 0.86,
    evidence: [],
    impact: "Founding outreach · Cleaning",
    revenueImpact: 99,
    recommendation: "Approve and execute founding outreach.",
    status: "open",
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
      unverified: true,
      anchorsOpen: 1,
      preferredOpen: 3,
      lastPreferredSeat: false,
      effortMinutes: 15,
      listingTier: "basic",
    },
    agentStatus: "idle",
    ...overrides,
  };
}

describe("Ready for Review queue", () => {
  it("dispatches agent work only for Approve", () => {
    assert.equal(shouldDispatchAgentWork("approve"), true);
    assert.equal(shouldDispatchAgentWork("reject"), false);
    assert.equal(shouldDispatchAgentWork("defer"), false);
    assert.equal(shouldDispatchAgentWork("modify"), false);
  });

  it("keeps approved drafts in Ready for Review", () => {
    assert.equal(
      isReadyForReviewItem(item({ status: "approved", agentStatus: "working" })),
      true,
    );
    assert.equal(
      isReadyForReviewItem(
        item({ status: "approved", agentStatus: "ready_for_review" }),
      ),
      true,
    );
  });

  it("excludes rejected and skipped items even when agentStatus is working", () => {
    assert.equal(
      isReadyForReviewItem(item({ status: "rejected", agentStatus: "working" })),
      false,
    );
    assert.equal(
      isReadyForReviewItem(item({ status: "deferred", agentStatus: "working" })),
      false,
    );
    assert.equal(
      isReadyForReviewItem(item({ status: "rejected", agentStatus: "dispatched" })),
      false,
    );
  });

  it("cleans already-rejected or skipped items that were left working", () => {
    const exceptions = [
      item({
        id: "ex-founding-absolute-air-duct-cleaning-1798327629166",
        status: "rejected",
        agentStatus: "working",
        agentSummary: "Sent to Grok Bot · Working",
        agentDispatchedAt: "2026-12-27T12:00:00.000Z",
      }),
      item({
        id: "ex-skipped",
        status: "deferred",
        agentStatus: "dispatched",
        agentSummary: "Sent to Grok Bot · Working",
      }),
      item({
        id: "ex-approved",
        status: "approved",
        agentStatus: "working",
        agentSummary: "Sent to Grok Bot · Working",
      }),
    ];

    assert.equal(clearInactiveQueueAgentWork(exceptions), true);
    assert.equal(exceptions[0]?.agentStatus, "idle");
    assert.equal(exceptions[0]?.agentSummary, undefined);
    assert.equal(exceptions[1]?.agentStatus, "idle");
    assert.equal(exceptions[2]?.agentStatus, "working");
    assert.equal(
      exceptions.filter(isReadyForReviewItem).map((exception) => exception.id).join(","),
      "ex-approved",
    );
    assert.equal(clearInactiveQueueAgentWork(exceptions), false);
  });
});
