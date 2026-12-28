import { REVENUE_GOAL } from "@/config/pricing";

export const MRR_RUN_RATE_ANNUAL_GOAL = 104_000;
export const MRR_RUN_RATE_MONTHLY_GOAL = REVENUE_GOAL.monthly;
export const FIRST_CUSTOMER_GOAL = 1;
export const NEXT_PAID_PROS_MILESTONE = 5;
export const NEXT_ANNUAL_MILESTONE = 10_000;

export type MrrRunRateStage =
  | "first-customer"
  | "toward-next-milestone"
  | "toward-year-goal"
  | "year-goal-reached";

export type MrrRunRateMetric = {
  mrr: number;
  paidVendors: number;
  annualizedRunRate: number;
  formattedRunRate: string;
  kicker: "MRR Run Rate";
  paidProsLabel: string | null;
  milestoneLabel: string;
  milestoneProgress: string;
  nextMilestoneLabel: string | null;
  yearGoalLabel: string | null;
  monthlyTargetLabel: string | null;
  progressPercent: number;
  leadsWithYearGoal: boolean;
  stage: MrrRunRateStage;
};

export function formatAnnualRunRate(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}/yr`;
}

export function formatMonthlyTarget(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}/mo`;
}

function paidProsLabel(count: number): string {
  return count === 1 ? "1 paid pro" : `${count} paid pros`;
}

function clampCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function clampMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

export function buildMrrRunRateMetric(input: {
  mrr: number;
  paidVendors: number;
}): MrrRunRateMetric {
  const mrr = clampMoney(input.mrr);
  const paidVendors = clampCount(input.paidVendors);
  const annualizedRunRate = mrr * 12;
  const formattedRunRate = formatAnnualRunRate(annualizedRunRate);
  const yearGoalLabel = `1-year goal: ${formatAnnualRunRate(MRR_RUN_RATE_ANNUAL_GOAL)}`;
  const monthlyTargetLabel = `${formatMonthlyTarget(MRR_RUN_RATE_MONTHLY_GOAL)} target`;

  if (paidVendors === 0) {
    return {
      mrr,
      paidVendors,
      annualizedRunRate,
      formattedRunRate,
      kicker: "MRR Run Rate",
      paidProsLabel: null,
      milestoneLabel: "First goal: 1st paying customer",
      milestoneProgress: "0 / 1",
      nextMilestoneLabel: null,
      yearGoalLabel: null,
      monthlyTargetLabel: null,
      progressPercent: 0,
      leadsWithYearGoal: false,
      stage: "first-customer",
    };
  }

  const progressPercent = Math.min(
    100,
    Math.round((annualizedRunRate / MRR_RUN_RATE_ANNUAL_GOAL) * 100),
  );

  if (annualizedRunRate >= MRR_RUN_RATE_ANNUAL_GOAL) {
    return {
      mrr,
      paidVendors,
      annualizedRunRate,
      formattedRunRate,
      kicker: "MRR Run Rate",
      paidProsLabel: paidProsLabel(paidVendors),
      milestoneLabel: "1-year goal reached",
      milestoneProgress: `${formattedRunRate} / ${formatAnnualRunRate(MRR_RUN_RATE_ANNUAL_GOAL)}`,
      nextMilestoneLabel: null,
      yearGoalLabel,
      monthlyTargetLabel,
      progressPercent: 100,
      leadsWithYearGoal: false,
      stage: "year-goal-reached",
    };
  }

  if (
    paidVendors < NEXT_PAID_PROS_MILESTONE ||
    annualizedRunRate < NEXT_ANNUAL_MILESTONE
  ) {
    return {
      mrr,
      paidVendors,
      annualizedRunRate,
      formattedRunRate,
      kicker: "MRR Run Rate",
      paidProsLabel: paidProsLabel(paidVendors),
      milestoneLabel: "Next milestone: 5 paid pros / $10,000/yr",
      milestoneProgress: `${paidVendors} / ${NEXT_PAID_PROS_MILESTONE}`,
      nextMilestoneLabel: "5 paid pros / $10,000/yr",
      yearGoalLabel,
      monthlyTargetLabel,
      progressPercent,
      leadsWithYearGoal: false,
      stage: "toward-next-milestone",
    };
  }

  return {
    mrr,
    paidVendors,
    annualizedRunRate,
    formattedRunRate,
    kicker: "MRR Run Rate",
    paidProsLabel: paidProsLabel(paidVendors),
    milestoneLabel: "Progress toward 1-year goal",
    milestoneProgress: `${formattedRunRate} / ${formatAnnualRunRate(MRR_RUN_RATE_ANNUAL_GOAL)}`,
    nextMilestoneLabel: null,
    yearGoalLabel,
    monthlyTargetLabel,
    progressPercent,
    leadsWithYearGoal: false,
    stage: "toward-year-goal",
  };
}

export function mrrRunRateVisibleCopy(metric: MrrRunRateMetric): string {
  return [
    metric.kicker,
    metric.formattedRunRate,
    metric.paidProsLabel,
    metric.milestoneLabel,
    metric.milestoneProgress,
    metric.nextMilestoneLabel,
    metric.yearGoalLabel,
    metric.monthlyTargetLabel,
  ]
    .filter(Boolean)
    .join(" ");
}
