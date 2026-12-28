import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedExceptions } from "../data/exceptions";
import { seedVendors } from "../data/vendors";
import {
  buildLearningLoopInsights,
  learningLoopVisibleCopy,
} from "./studio-learning-loop";
import type { ExceptionItem, Vendor } from "./types";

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
    });

    assert.equal(base.length >= 3, true);
    assert.equal(
      base.some((item) => item.id === "start-loop" || item.id === "recent-decisions"),
      true,
    );
    assert.equal(base.some((item) => item.id === "closest-paid-seat"), true);
    assert.equal(base.some((item) => item.id === "parked-outreach"), true);
    assert.equal(base.some((item) => item.id === "demand-radar-signal"), true);
    assert.equal(
      base.find((item) => item.id === "start-loop")?.detail.includes("8"),
      true,
    );
    assertNoEmDash("learning loop copy", learningLoopVisibleCopy(base));
  });

  it("reacts when paid vendors and review count change", () => {
    const empty = buildLearningLoopInsights({
      exceptions: [],
      vendors: seedVendors as Vendor[],
      parkedCount: 0,
      paidVendors: 0,
      reviewCount: 0,
    });
    const paid = buildLearningLoopInsights({
      exceptions: [],
      vendors: seedVendors as Vendor[],
      parkedCount: 0,
      paidVendors: 2,
      reviewCount: 0,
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
