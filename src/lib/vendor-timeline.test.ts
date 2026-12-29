import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildVendorTimeline, formatTimelineStamp, lastTwoTouches } from "@/lib/vendor-timeline";
import type { Interaction, Vendor } from "@/lib/types";

const vendor: Vendor = {
  id: "v1",
  slug: "acme-hvac",
  name: "Acme HVAC",
  displayName: "Acme HVAC",
  category: "HVAC",
  services: [],
  website: null,
  phone: null,
  phoneHref: null,
  email: null,
  address: null,
  serviceArea: null,
  hours: null,
  founded: null,
  license: null,
  blurb: "",
  listingTier: "basic",
  preferred: false,
  claimed: false,
  pipelineStage: "founding-pitch",
  mrr: 0,
  verifiedLicense: false,
};

describe("vendor-timeline", () => {
  it("merges interactions newest-first and returns last two touches", () => {
    const interactions: Interaction[] = [
      {
        id: "a",
        vendorId: "v1",
        vendorName: "Acme HVAC",
        category: "HVAC",
        channel: "email",
        direction: "outbound",
        outcome: "no_answer",
        summary: "First touch",
        lessonLearned: "",
        nextStepDate: null,
        createdAt: "2026-12-28T10:00:00.000Z",
      },
      {
        id: "b",
        vendorId: "v1",
        vendorName: "Acme HVAC",
        category: "HVAC",
        channel: "phone_call",
        direction: "outbound",
        outcome: "interested",
        summary: "Second touch",
        lessonLearned: "",
        nextStepDate: null,
        createdAt: "2026-12-29T10:00:00.000Z",
      },
    ];
    const entries = buildVendorTimeline({
      vendor,
      interactions,
      decisions: [],
      exceptions: [],
      applications: [],
      stripePayments: [],
      stripeSubscriptions: [],
    });
    assert.equal(entries[0]?.id, "int-b");
    const strip = lastTwoTouches(entries);
    assert.equal(strip.length, 2);
    assert.equal(strip[0]?.id, "int-b");
  });

  it("does not stamp an undated exception with the Unix epoch", () => {
    const entries = buildVendorTimeline({
      vendor,
      interactions: [],
      decisions: [],
      exceptions: [
        {
          id: "ex-vicky-reputation",
          type: "reputation",
          entityId: "v1",
          entityLabel: "Acme HVAC",
          title: "Insurance not confirmed",
          why: "",
          confidence: 0.5,
          evidence: [],
          impact: "",
          revenueImpact: 0,
          recommendation: "",
          status: "open",
          reasonCode: "TRUST_LOW_RATING",
          scoring: {
            mrrAtStake: 0,
            dealKind: "basic",
            inactiveEntity: false,
            wrongContact: false,
            parkedUrl: false,
            lowReview: true,
            preferredListing: false,
            hoursToDeadline: 96,
            ownerOperated: true,
            liveProfile: true,
            unverified: true,
            anchorsOpen: 1,
            preferredOpen: 2,
            lastPreferredSeat: false,
            effortMinutes: 10,
            listingTier: "basic",
          },
        },
      ],
      applications: [],
      stripePayments: [],
      stripeSubscriptions: [],
    });
    assert.equal(entries[0]?.at, "");
    assert.equal(formatTimelineStamp(entries[0]?.at ?? ""), "Date not recorded");
  });
});