import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  MRR_RUN_RATE_ANNUAL_GOAL,
  MRR_RUN_RATE_MONTHLY_GOAL,
  buildMrrRunRateMetric,
  formatAnnualRunRate,
  mrrRunRateVisibleCopy,
} from "./mrr-run-rate";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, label);
  assert.equal(value.includes("&mdash;"), false, label);
}

describe("MRR Run Rate and milestone helper", () => {
  it("formats annualized run rate cleanly", () => {
    assert.equal(formatAnnualRunRate(0), "$0/yr");
    assert.equal(formatAnnualRunRate(1188), "$1,188/yr");
    assert.equal(formatAnnualRunRate(104000), "$104,000/yr");
  });

  it("leads with the first paying customer when paidVendors is 0", () => {
    const metric = buildMrrRunRateMetric({ mrr: 0, paidVendors: 0 });
    const copy = mrrRunRateVisibleCopy(metric);

    assert.equal(metric.kicker, "MRR Run Rate");
    assert.equal(metric.formattedRunRate, "$0/yr");
    assert.equal(metric.annualizedRunRate, 0);
    assert.equal(metric.milestoneLabel, "First goal: 1st paying customer");
    assert.equal(metric.milestoneProgress, "0 / 1");
    assert.equal(metric.stage, "first-customer");
    assert.equal(metric.leadsWithYearGoal, false);
    assert.equal(metric.yearGoalLabel, null);
    assert.equal(metric.formattedRunRate.startsWith("$104,000"), false);
    assert.equal(copy.includes("First goal: 1st paying customer"), true);
    assert.equal(copy.includes("0 / 1"), true);
    assert.equal(copy.includes("$104,000/yr"), false);
    assert.equal(copy.trim().startsWith("MRR Run Rate $0/yr"), true);
    assertNoEmDash("zero-state copy", copy);
  });

  it("annualizes the first $99 customer and progresses toward the 1-year goal", () => {
    const metric = buildMrrRunRateMetric({ mrr: 99, paidVendors: 1 });
    const copy = mrrRunRateVisibleCopy(metric);

    assert.equal(metric.formattedRunRate, "$1,188/yr");
    assert.equal(metric.annualizedRunRate, 1188);
    assert.equal(metric.paidProsLabel, "1 paid pro");
    assert.equal(metric.stage, "toward-next-milestone");
    assert.equal(metric.milestoneLabel, "Next milestone: 5 paid pros / $10,000/yr");
    assert.equal(metric.milestoneProgress, "1 / 5");
    assert.equal(metric.yearGoalLabel, "1-year goal: $104,000/yr");
    assert.equal(metric.monthlyTargetLabel, "$8,667/mo target");
    assert.equal(metric.leadsWithYearGoal, false);
    assert.equal(copy.includes("$1,188/yr"), true);
    assert.equal(copy.includes("$104,000/yr"), true);
    assert.equal(copy.includes("$8,667/mo"), true);
    assert.equal(metric.progressPercent > 0, true);
    assert.equal(metric.progressPercent < 100, true);
    assert.equal(MRR_RUN_RATE_ANNUAL_GOAL, 104_000);
    assert.equal(MRR_RUN_RATE_MONTHLY_GOAL, 8667);
    assertNoEmDash("first-customer copy", copy);
  });

  it("marks the 1-year goal reached when run rate hits or exceeds $104,000/yr", () => {
    const atGoal = buildMrrRunRateMetric({ mrr: 8667, paidVendors: 36 });
    const overGoal = buildMrrRunRateMetric({ mrr: 9000, paidVendors: 40 });

    assert.equal(atGoal.annualizedRunRate >= MRR_RUN_RATE_ANNUAL_GOAL, true);
    assert.equal(atGoal.stage, "year-goal-reached");
    assert.equal(atGoal.milestoneLabel, "1-year goal reached");
    assert.equal(atGoal.progressPercent, 100);
    assert.equal(atGoal.paidProsLabel, "36 paid pros");
    assert.equal(atGoal.yearGoalLabel, "1-year goal: $104,000/yr");
    assert.equal(atGoal.monthlyTargetLabel, "$8,667/mo target");

    assert.equal(overGoal.formattedRunRate, "$108,000/yr");
    assert.equal(overGoal.stage, "year-goal-reached");
    assert.equal(overGoal.progressPercent, 100);
    assert.equal(overGoal.paidProsLabel, "40 paid pros");
    assertNoEmDash("goal-reached copy", mrrRunRateVisibleCopy(atGoal));
    assertNoEmDash("over-goal copy", mrrRunRateVisibleCopy(overGoal));
  });

  it("keeps the Studio tile wired to live paid MRR and first-goal copy", () => {
    const page = readFileSync(join(process.cwd(), "src/app/admin/page.tsx"), "utf8");
    const focus = readFileSync(
      join(process.cwd(), "src/components/admin/FocusStudio.tsx"),
      "utf8",
    );
    const tile = readFileSync(
      join(process.cwd(), "src/components/admin/MrrRunRateTile.tsx"),
      "utf8",
    );
    assert.equal(page.includes("FocusStudio"), true);
    assert.equal(page.includes("buildMrrRunRateMetric"), true);
    assert.equal(page.includes("payingAccounts"), true);
    assert.equal(
      focus.includes("mrr-run-rate-tile") || focus.includes("MrrRunRateTile"),
      true,
    );
    assert.equal(tile.includes("MRR Run Rate") || tile.includes("metric.kicker"), true);
    assert.equal(tile.includes("mrrRunRateVendorHref") || tile.includes("paid=true"), true);
    assertNoEmDash("admin page", page);
    assertNoEmDash("focus studio", focus);
    assertNoEmDash("run rate tile", tile);
  });
});
