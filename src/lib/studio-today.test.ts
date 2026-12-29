import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildTodayAgenda,
  snoozeFollowUpDate,
  suggestedCallFollowUpDate,
} from "@/lib/studio-today";
import type { Interaction, Vendor } from "@/lib/types";

const vendor: Vendor = {
  id: "v1",
  slug: "acme-hvac",
  name: "Acme HVAC",
  displayName: "Acme HVAC",
  category: "HVAC",
  services: [],
  website: null,
  phone: "(239) 555-0100",
  phoneHref: "tel:+12395550100",
  email: "owner@acme.example",
  address: null,
  serviceArea: null,
  hours: null,
  founded: null,
  license: "CFC123",
  blurb: "",
  listingTier: "basic",
  preferred: false,
  claimed: false,
  pipelineStage: "founding-pitch",
  mrr: 0,
  verifiedLicense: false,
  licenseExpiresAt: "2026-01-10",
};

describe("studio-today", () => {
  it("derives overdue interaction follow-ups and license alerts", () => {
    const interaction: Interaction = {
      id: "int-1",
      vendorId: vendor.id,
      vendorName: vendor.displayName,
      category: vendor.category,
      channel: "phone_call",
      direction: "outbound",
      outcome: "booked_followup",
      summary: "Left voicemail",
      lessonLearned: "",
      nextStepDate: "2026-12-28",
      createdAt: "2026-12-25T12:00:00.000Z",
    };
    const agenda = buildTodayAgenda({
      batch: {
        vendors: [vendor],
        interactions: [interaction],
        exceptions: [],
        decisions: [],
        applications: [],
      },
      relationships: [],
      today: "2026-12-29",
    });
    assert.equal(agenda.followUps.length, 1);
    assert.equal(agenda.licenseAlerts.length, 1);
    assert.equal(agenda.followUps[0]?.interactionId, "int-1");
  });

  it("snoozes follow-ups by 1d, 3d, and 1w", () => {
    assert.equal(snoozeFollowUpDate("2026-12-29", "1d"), "2026-12-30");
    assert.equal(snoozeFollowUpDate("2026-12-29", "3d"), "2027-01-01");
    assert.equal(snoozeFollowUpDate("2026-12-29", "1w"), "2027-01-05");
    assert.equal(suggestedCallFollowUpDate("2026-12-29"), "2027-01-01");
  });
});