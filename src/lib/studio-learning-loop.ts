import type { EnrichedDemandRadarCategory } from "@/lib/demand-radar";
import type { ExceptionItem, PipelineStage, Vendor } from "@/lib/types";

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

function recentReviewDecisions(exceptions: ExceptionItem[]): ExceptionItem[] {
  return exceptions
    .filter((item) =>
      ["ready_for_review", "completed", "saving_draft", "dispatched", "failed"].includes(
        item.agentStatus ?? "",
      ),
    )
    .slice(0, 3);
}

/**
 * Builds the Focus "What Studio learned" panel from live Studio state.
 * Never returns a hardcoded bullet list; every insight is derived from inputs.
 */
export function buildLearningLoopInsights(input: LearningLoopInput): LearningLoopInsight[] {
  const insights: LearningLoopInsight[] = [];
  const decisions = recentReviewDecisions(input.exceptions);
  const foundingPitch = stageCount(input.vendors, "founding-pitch");
  const researched = stageCount(input.vendors, "researched");
  const activePreferred = stageCount(input.vendors, "active-preferred");
  const topOpportunity = topDemandOpportunity(input.demandCategories);
  const coveredCategories = new Set(
    input.vendors.map((vendor) => vendor.category).filter(Boolean),
  ).size;

  if (decisions.length > 0) {
    const labels = decisions
      .map((item) => item.entityLabel || item.title || item.id)
      .filter(Boolean)
      .slice(0, 3);
    insights.push({
      id: "recent-decisions",
      title: `Last ${labels.length} review decision${labels.length === 1 ? "" : "s"}`,
      detail: labels.join(", "),
      provenance: "Observed",
      actionLabel:
        input.reviewCount > 0
          ? `Review ${input.reviewCount} draft${input.reviewCount === 1 ? "" : "s"}`
          : undefined,
      actionHref: input.reviewCount > 0 ? "/admin?view=review" : undefined,
    });
  } else if (input.reviewCount > 0) {
    insights.push({
      id: "start-loop",
      title: "No decisions logged yet",
      detail: `Review the ${input.reviewCount} draft${input.reviewCount === 1 ? "" : "s"} to start the loop.`,
      provenance: "Observed",
      actionLabel: `Review ${input.reviewCount} founding draft${input.reviewCount === 1 ? "" : "s"}`,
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

  if (input.paidVendors === 0 && foundingPitch > 0) {
    insights.push({
      id: "closest-paid-seat",
      title: "Closest path to Customer #1",
      detail: `${foundingPitch} founding-pitch vendor${foundingPitch === 1 ? "" : "s"} sit ready for outreach. ${researched} still in researched.`,
      provenance: "Calculated",
      actionLabel: "Open founding pitch vendors",
      actionHref: "/admin/vendors?stage=founding-pitch",
    });
  } else if (input.paidVendors > 0) {
    insights.push({
      id: "paid-pipeline",
      title: "Paid seats on the board",
      detail: `${input.paidVendors} paid pro${input.paidVendors === 1 ? "" : "s"} live. ${activePreferred} marked active-preferred.`,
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
