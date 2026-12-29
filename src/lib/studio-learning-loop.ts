import type { EnrichedDemandRadarCategory } from "@/lib/demand-radar";
import type { DecisionRecord, ExceptionItem, PipelineStage, Vendor } from "@/lib/types";

export type LearningLoopInsight = {
  id: string;
  title: string;
  detail: string;
  provenance: "Observed" | "Calculated" | "Modeled";
  actionLabel?: string;
  actionHref?: string;
};

export type LearningLoopInput = {
  exceptions: ExceptionItem[];
  vendors: Vendor[];
  parkedCount: number;
  demandCategories?: EnrichedDemandRadarCategory[];
  paidVendors: number;
  reviewCount: number;
  /** Logged Patrick triage decisions (approve / modify / defer / reject). */
  decisions?: DecisionRecord[];
};

function stageCount(vendors: Vendor[], stage: PipelineStage): number {
  return vendors.filter((vendor) => vendor.pipelineStage === stage).length;
}

function topDemandOpportunity(
  categories: EnrichedDemandRadarCategory[] | undefined,
): EnrichedDemandRadarCategory | null {
  if (!categories?.length) return null;
  return [...categories].sort((a, b) => b.mismatch_score - a.mismatch_score)[0] ?? null;
}

/**
 * Completed review decisions are logged triage outcomes only.
 * Pending drafts (ready_for_review / saving_draft / dispatched) are never counted here.
 */
export function completedReviewDecisions(
  decisions: DecisionRecord[] | undefined,
): DecisionRecord[] {
  return (decisions ?? [])
    .filter((item) =>
      !item.callOutcome &&
        ["approve", "modify", "defer", "reject"].includes(item.patrickDecision),
    )
    .slice(0, 3);
}

function decisionLabel(decision: DecisionRecord): string {
  const verb =
    decision.patrickDecision === "approve"
      ? "Approved"
      : decision.patrickDecision === "modify"
        ? "Modified"
        : decision.patrickDecision === "defer"
          ? "Skipped"
          : "Rejected";
  return `${verb} ${decision.entityId || decision.exceptionId}`;
}

/**
 * Builds the Focus "What Studio learned" panel from live Studio state.
 * Never returns a hardcoded bullet list; every insight is derived from inputs.
 * Never labels pending drafts as "review decisions".
 */
export function buildLearningLoopInsights(input: LearningLoopInput): LearningLoopInsight[] {
  const insights: LearningLoopInsight[] = [];
  const decisions = completedReviewDecisions(input.decisions);
  const foundingPitch = stageCount(input.vendors, "founding-pitch");
  const researched = stageCount(input.vendors, "researched");
  const activePreferred = stageCount(input.vendors, "active-preferred");
  const topOpportunity = topDemandOpportunity(input.demandCategories);
  const coveredCategories = new Set(
    input.vendors.map((vendor) => vendor.category).filter(Boolean),
  ).size;
  const pendingDrafts = Math.max(0, input.reviewCount);

  if (decisions.length > 0) {
    const labels = decisions.map(decisionLabel).slice(0, 3);
    insights.push({
      id: "recent-decisions",
      title: `Last ${labels.length} review decision${labels.length === 1 ? "" : "s"}`,
      detail: labels.join(", "),
      provenance: "Observed",
      actionLabel:
        pendingDrafts > 0
          ? `Review ${pendingDrafts} draft${pendingDrafts === 1 ? "" : "s"}`
          : undefined,
      actionHref: pendingDrafts > 0 ? "/admin?view=review" : undefined,
    });
  } else if (pendingDrafts > 0) {
    insights.push({
      id: "pending-drafts",
      title: `${pendingDrafts} founding draft${pendingDrafts === 1 ? "" : "s"} ready to review`,
      detail:
        "0 completed review decisions logged yet. Studio will log patterns as Patrick approves or skips them.",
      provenance: "Observed",
      actionLabel: `Review ${pendingDrafts} founding draft${pendingDrafts === 1 ? "" : "s"}`,
      actionHref: "/admin?view=review",
    });
  } else {
    insights.push({
      id: "start-loop-empty",
      title: "No decisions logged yet",
      detail: "Approve a Priority Queue action to start the learning loop.",
      provenance: "Observed",
      actionLabel: "Open Priority Queue",
      actionHref: "/admin?view=priority",
    });
  }

  const calls = (input.decisions ?? []).flatMap((item) => (item.callOutcome ? [item.callOutcome] : []));
  if (calls.length > 0) {
    const warm = calls.filter((call) =>
      ["interested", "booked_followup", "closed_won"].includes(call.outcome),
    ).length;
    const recent = calls
      .slice(0, 3)
      .map((call) => `${call.vendorName}: ${call.outcome.replaceAll("_", " ")}`)
      .join(", ");
    insights.push({
      id: "call-outcomes",
      title: `${calls.length} call${calls.length === 1 ? "" : "s"} logged`,
      detail: `${warm} of ${calls.length} positive. Latest: ${recent}.`,
      provenance: "Observed",
    });
  }

  if (input.paidVendors === 0 && foundingPitch > 0) {
    insights.push({
      id: "closest-paid-seat",
      title: "Closest path to Customer #1",
      detail: `${foundingPitch} Founding Pitch vendor${foundingPitch === 1 ? "" : "s"} sit ready for outreach. ${researched} still in Researched.`,
      provenance: "Calculated",
      actionLabel: "Open founding pitch vendors",
      actionHref: "/admin/vendors?stage=founding-pitch",
    });
  } else if (input.paidVendors > 0) {
    insights.push({
      id: "paid-pipeline",
      title: "Paid seats on the board",
      detail: `${input.paidVendors} paid pro${input.paidVendors === 1 ? "" : "s"} live. ${activePreferred} marked Active Paid.`,
      provenance: "Observed",
      actionLabel: "Open paid vendors",
      actionHref: "/admin/vendors?paid=true",
    });
  }

  if (input.parkedCount > 0) {
    insights.push({
      id: "parked-outreach",
      title: "Parked outreach timing",
      detail: `${input.parkedCount} detailing pitch${input.parkedCount === 1 ? "" : "es"} stay parked until the Jan 15 reopen.`,
      provenance: "Observed",
    });
  }

  insights.push({
    id: "directory-coverage",
    title: "Directory coverage",
    detail: `${input.vendors.length} vendors across ${coveredCategories} categor${coveredCategories === 1 ? "y" : "ies"} in the live Studio catalog.`,
    provenance: "Observed",
    actionLabel: "Open Vendors",
    actionHref: "/admin/vendors",
  });

  if (topOpportunity) {
    insights.push({
      id: "demand-radar-signal",
      title: "Top Demand Radar signal",
      detail: `${topOpportunity.category} leads mismatch at ${Math.round(topOpportunity.mismatch_score)} with $${Math.round(topOpportunity.demand.monthly_commercial_search_value).toLocaleString("en-US")}/mo modeled search value.`,
      provenance: "Modeled",
      actionLabel: "Open Demand Radar",
      actionHref: "/admin/demand-radar",
    });
  }

  return insights;
}

export function learningLoopVisibleCopy(insights: LearningLoopInsight[]): string {
  return insights.map((item) => `${item.title} ${item.detail}`).join(" ");
}
