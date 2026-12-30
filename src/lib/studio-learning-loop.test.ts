import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedExceptions } from "../data/exceptions";
import { seedVendors } from "../data/vendors";
import {
  buildLearningLoopInsights,
  completedReviewDecisions,
  learningLoopVisibleCopy,
} from "./studio-learning-loop";
import type { DecisionRecord, ExceptionItem, Vendor } from "./types";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, label);
  assert.equal(value.includes("&mdash;"), false, label);
}

describe("studio learning loop", () => {
  it("computes dynamic insights from live state instead of a hardcoded list", () => {
    const base = buildLearningLoopInsights({
      exceptions: seedExceptions as ExceptionItem[],
      vendors: seedVendors as Vendor[],
      parkedCount: 2,
      demandCategories: [
        {
          category: "HVAC",
          mismatch_score: 88,
          demand: { monthly_commercial_search_value: 12000 },
        } as never,
      ],
      paidVendors: 0,
      reviewCount: 8,
      decisions: [],
    });

    assert.equal(base.length >= 3, true);
    assert.equal(base.some((item) => item.id === "pending-drafts"), true);
    assert.equal(base.some((item) => item.id === "closest-paid-seat"), true);
    assert.equal(base.some((item) => item.id === "parked-outreach"), true);
    assert.equal(base.some((item) => item.id === "demand-radar-signal"), true);
    assert.equal(
      base.find((item) => item.id === "pending-drafts")?.title.includes("8"),
      true,
    );
    assertNoEmDash("learning loop copy", learningLoopVisibleCopy(base));
  });

  it("never labels pending drafts as review decisions when zero decisions are logged", () => {
    const pendingOnly = buildLearningLoopInsights({
      exceptions: [
        {
          id: "draft-1",
          entityLabel: "Grace Electric",
          title: "Founding pitch draft",
          status: "approved",
          agentStatus: "ready_for_review",
        } as unknown as ExceptionItem,
        {
          id: "draft-2",
          entityLabel: "Absolute Air",
          title: "Founding pitch draft",
          status: "approved",
          agentStatus: "ready_for_review",
        } as unknown as ExceptionItem,
      ],
      vendors: seedVendors as Vendor[],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 8,
      decisions: [],
    });

    const copy = learningLoopVisibleCopy(pendingOnly);
    assert.equal(/Last \d+ review decisions/i.test(copy), false);
    assert.equal(pendingOnly.some((item) => item.id === "recent-decisions"), false);
    assert.equal(pendingOnly.some((item) => item.id === "pending-drafts"), true);
    const pending = pendingOnly.find((item) => item.id === "pending-drafts");
    assert.ok(pending);
    assert.match(pending.title, /8 founding drafts ready to review/i);
    assert.match(pending.detail, /0 completed review decisions/i);
    assert.match(pending.detail, /approves or skips/i);
    assert.equal(copy.toLowerCase().includes("pending drafts as review"), false);
    assert.equal(completedReviewDecisions([]).length, 0);
  });

  it("reports completed review decisions only from logged triage outcomes", () => {
    const decisions: DecisionRecord[] = [
      {
        id: "d1",
        timestamp: "2026-12-28T12:00:00.000Z",
        exceptionId: "ex-1",
        exceptionType: "founding-pitch",
        entityId: "Grace Electric",
        aiRecommendation: "Approve",
        patrickDecision: "approve",
        reason: "Ready",
        promotedToRule: false,
      },
      {
        id: "d2",
        timestamp: "2026-12-28T12:05:00.000Z",
        exceptionId: "ex-2",
        exceptionType: "founding-pitch",
        entityId: "Absolute Air",
        aiRecommendation: "Defer",
        patrickDecision: "defer",
        reason: "Timing",
        promotedToRule: false,
      },
    ];

    const withDecisions = buildLearningLoopInsights({
      exceptions: seedExceptions as ExceptionItem[],
      vendors: seedVendors as Vendor[],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 3,
      decisions,
    });

    assert.equal(completedReviewDecisions(decisions).length, 2);
    assert.equal(withDecisions.some((item) => item.id === "recent-decisions"), true);
    assert.equal(
      withDecisions.find((item) => item.id === "recent-decisions")?.title.includes("2"),
      true,
    );
  });

  it("hides internal record IDs in What Studio learned copy", () => {
    const vendors = seedVendors as Vendor[];
    const terra =
      vendors.find((vendor) => vendor.slug === "terra-garden-solutions") ??
      ({
        id: "v-1798326579065",
        slug: "terra-garden-solutions",
        displayName: "Terra Garden Solutions",
      } as Vendor);
    const decisions: DecisionRecord[] = [
      {
        id: "d1",
        timestamp: "2026-12-28T12:00:00.000Z",
        exceptionId: "ex-1",
        exceptionType: "founding-pitch",
        entityId: terra.id,
        aiRecommendation: "Approve",
        patrickDecision: "approve",
        reason: "Ready",
        promotedToRule: false,
      },
      {
        id: "d2",
        timestamp: "2026-12-28T12:05:00.000Z",
        exceptionId: "ex-2",
        exceptionType: "founding-pitch",
        entityId: "v-nlc2-naples-air-duct-cleaning-pros",
        aiRecommendation: "Approve",
        patrickDecision: "approve",
        reason: "Ready",
        promotedToRule: false,
      },
    ];
    const insights = buildLearningLoopInsights({
      exceptions: [
        {
          id: "ex-2",
          entityId: "v-nlc2-naples-air-duct-cleaning-pros",
          entityLabel: "Naples Air Duct Cleaning Pros",
          title: "Founding pitch draft",
        } as ExceptionItem,
      ],
      vendors: [
        terra,
        {
          id: "v-nlc2-naples-air-duct-cleaning-pros",
          slug: "naples-air-duct-cleaning-pros",
          displayName: "Naples Air Duct Cleaning Pros",
        } as Vendor,
      ],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 0,
      decisions,
    });
    const detail = insights.find((item) => item.id === "recent-decisions")?.detail ?? "";
    assert.equal(detail.includes("v-1798326579065"), false);
    assert.equal(detail.includes("v-nlc2-"), false);
    assert.match(detail, /Terra Garden Solutions|Naples Air Duct Cleaning Pros/);
  });

  it("resolveStudioEntityLabel covers v10, v-nlc2 slug, and timestamp ids", async () => {
    const { resolveStudioEntityLabel } = await import("./studio-learning-loop");
    const vendors = [
      {
        id: "v10",
        slug: "stoneexpress",
        name: "Stone Express, Inc.",
        displayName: "StoneEXpress",
      } as Vendor,
      {
        id: "v-nlc2-freeze-the-heat",
        slug: "freeze-the-heat",
        name: "Freeze The Heat LLC",
        displayName: "Freeze The Heat",
      } as Vendor,
      {
        id: "v-1798326579065",
        slug: "terra-garden-solutions",
        name: "Terra Garden Solutions",
        displayName: "Terra Garden Solutions",
      } as Vendor,
    ];
    assert.equal(resolveStudioEntityLabel("v10", vendors), "StoneEXpress");
    assert.equal(
      resolveStudioEntityLabel("v-nlc2-freeze-the-heat", vendors),
      "Freeze The Heat",
    );
    assert.equal(
      resolveStudioEntityLabel("v-1798326579065", vendors),
      "Terra Garden Solutions",
    );
    assert.equal(resolveStudioEntityLabel("v99", vendors), "a Studio action");
  });

  it("resolves v10-style vendor IDs and never shows raw IDs for unknown records", () => {
    const stone = {
      id: "v10",
      slug: "stoneexpress",
      name: "Stone Express, Inc.",
      displayName: "StoneEXpress",
    } as Vendor;
    const known: DecisionRecord[] = [
      {
        id: "d-v10",
        timestamp: "2026-12-28T12:00:00.000Z",
        exceptionId: "ex-v10",
        exceptionType: "founding-pitch",
        entityId: "v10",
        aiRecommendation: "Approve",
        patrickDecision: "approve",
        reason: "Ready",
        promotedToRule: false,
      },
    ];
    const knownInsights = buildLearningLoopInsights({
      exceptions: [],
      vendors: [stone],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 0,
      decisions: known,
    });
    const knownDetail =
      knownInsights.find((item) => item.id === "recent-decisions")?.detail ?? "";
    assert.equal(knownDetail.includes("v10"), false);
    assert.match(knownDetail, /Approved StoneEXpress/);

    const unknown: DecisionRecord[] = [
      {
        id: "d-orphan",
        timestamp: "2026-12-28T12:00:00.000Z",
        exceptionId: "ex-orphan",
        exceptionType: "editorial",
        entityId: "v99",
        aiRecommendation: "Defer",
        patrickDecision: "defer",
        reason: "Unknown",
        promotedToRule: false,
      },
    ];
    const unknownInsights = buildLearningLoopInsights({
      exceptions: [],
      vendors: [stone],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 0,
      decisions: unknown,
    });
    const unknownDetail =
      unknownInsights.find((item) => item.id === "recent-decisions")?.detail ?? "";
    assert.equal(unknownDetail.includes("v99"), false);
    assert.match(unknownDetail, /Skipped a Studio action/);
  });

  it("reacts when paid vendors and review count change", () => {
    const empty = buildLearningLoopInsights({
      exceptions: [],
      vendors: seedVendors as Vendor[],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 0,
      decisions: [],
    });
    const paid = buildLearningLoopInsights({
      exceptions: [],
      vendors: seedVendors as Vendor[],
      parkedCount: 0,
      paidVendors: 2,
      reviewCount: 0,
      decisions: [],
    });

    assert.equal(empty.some((item) => item.id === "start-loop-empty"), true);
    assert.equal(paid.some((item) => item.id === "paid-pipeline"), true);
    assert.equal(
      paid.find((item) => item.id === "paid-pipeline")?.actionHref,
      "/admin/vendors?paid=true",
    );
    assert.equal(empty.some((item) => item.id === "paid-pipeline"), false);
  });
});
