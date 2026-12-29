export type ProvenanceKind = "Observed" | "Calculated" | "Modeled";

export type ProvenanceTag = {
  kind: ProvenanceKind;
  title: string;
};

export const STUDIO_PROVENANCE = {
  mrrRunRate: {
    kind: "Calculated",
    title: "Calculated: Active paid MRR this month",
  },
  customerOne: {
    kind: "Observed",
    title: "Observed from live paid vendor seats toward Customer #1.",
  },
  launchReadiness: {
    kind: "Observed",
    title: "Observed from the live Launch Readiness gap list.",
  },
  activePaidPros: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  openActions: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  readyForReview: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  toolSuite: {
    kind: "Observed",
    title: "Observed from live tool connection and catalog state.",
  },
  learningLoop: {
    kind: "Calculated",
    title: "Calculated from live Studio decisions, pipeline, and Demand Radar signals.",
  },
  vendorStageCounts: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  conversionFunnel: {
    kind: "Observed",
    title: "Observed from live public analytics when synced; otherwise awaiting traffic.",
  },
  pipelineDistribution: {
    kind: "Observed",
    title: "Observed directly from live Studio vendor pipeline counts.",
  },
  liveQuoteRequests: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  relationships: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  demandRadarCategories: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  sweetSpotOperators: {
    kind: "Observed",
    title: "Observed directly from live Studio records.",
  },
  mismatchScore: {
    kind: "Calculated",
    title:
      "Calculated from demand volume, local CPC, and vetted Naples supply gap. Studio market signal uses 65% mismatch plus 35% commercial value.",
  },
  monthlyCommercialValue: {
    kind: "Modeled",
    title: "Modeled: Local Searches x Google Ads CPC (DataForSEO snapshot 2026-12-26)",
  },
} as const satisfies Record<string, ProvenanceTag>;

export function provenanceVisibleCopy(tag: ProvenanceTag): string {
  return `${tag.kind} ${tag.title}`;
}
