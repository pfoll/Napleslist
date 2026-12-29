import {
  buildContactReadiness,
  type ContactReadinessSummary,
} from "@/lib/outreach-channel";
import type { PipelineStage, Vendor } from "@/lib/types";
import {
  PIPELINE_STAGES,
  activePaidProsHref,
  isPaidVendor,
  vendorStageHref,
  vendorStageLabel,
} from "@/lib/vendor-stage-filter";

export type FunnelStepId =
  | "public-visitors"
  | "for-vendors-views"
  | "checkout-clicks"
  | "paid-customers";

export type FunnelStep = {
  id: FunnelStepId;
  label: string;
  count: number;
  provenance: "Observed" | "Calculated";
  emptyLabel: string;
  awaitingLiveTraffic: boolean;
};

export type FunnelSummary = {
  steps: FunnelStep[];
  hasLiveTraffic: boolean;
};

export type FunnelAnalyticsInput = {
  publicVisitors?: number | null;
  forVendorsViews?: number | null;
  checkoutClicks?: number | null;
  paidCustomers: number;
};

function asNonNegativeCount(value: number | null | undefined): {
  count: number;
  synced: boolean;
} {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return { count: 0, synced: false };
  }
  return { count: Math.max(0, Math.floor(value)), synced: true };
}

/**
 * Builds the Focus Conversion Funnel from live analytics + paid seats.
 * Never fabricates visitor or click counts. Unsynced analytics stay at 0
 * with an honest "Awaiting live traffic" empty state.
 */
export function buildConversionFunnel(input: FunnelAnalyticsInput): FunnelSummary {
  const visitors = asNonNegativeCount(input.publicVisitors);
  const views = asNonNegativeCount(input.forVendorsViews);
  const clicks = asNonNegativeCount(input.checkoutClicks);
  const paid = asNonNegativeCount(input.paidCustomers);

  const steps: FunnelStep[] = [
    {
      id: "public-visitors",
      label: "Public Visitors",
      count: visitors.count,
      provenance: "Observed",
      emptyLabel: "Awaiting live traffic",
      awaitingLiveTraffic: !visitors.synced || visitors.count === 0,
    },
    {
      id: "for-vendors-views",
      label: "/for-vendors Views",
      count: views.count,
      provenance: "Observed",
      emptyLabel: "Awaiting live traffic",
      awaitingLiveTraffic: !views.synced || views.count === 0,
    },
    {
      id: "checkout-clicks",
      label: "Checkout Clicks",
      count: clicks.count,
      provenance: "Observed",
      emptyLabel: "Awaiting live traffic",
      awaitingLiveTraffic: !clicks.synced || clicks.count === 0,
    },
    {
      id: "paid-customers",
      label: "Paid Customers",
      count: paid.count,
      provenance: paid.synced ? "Observed" : "Calculated",
      emptyLabel: "0",
      awaitingLiveTraffic: false,
    },
  ];

  return {
    steps,
    hasLiveTraffic: steps.some(
      (step) => step.id !== "paid-customers" && step.count > 0,
    ),
  };
}

export type PipelineDistributionSegment = {
  stage: PipelineStage;
  label: string;
  count: number;
  href: string;
  share: number;
};

export type PipelineDistribution = {
  segments: PipelineDistributionSegment[];
  total: number;
  provenance: "Observed";
  contactReadiness: ContactReadinessSummary;
};

/**
 * Compact pipeline distribution for Focus. Counts are observed from live vendors.
 * Active Paid drills to the paid filter; other stages drill to ?stage=.
 * Includes Contact Readiness so the card fills height next to Conversion Funnel.
 */
export function buildPipelineDistribution(
  vendors: Vendor[],
  contactReadiness?: ContactReadinessSummary,
): PipelineDistribution {
  const total = vendors.length;
  const segments = PIPELINE_STAGES.map((stage) => {
    const count =
      stage === "active-preferred"
        ? vendors.filter((vendor) => isPaidVendor(vendor)).length
        : vendors.filter((vendor) => vendor.pipelineStage === stage).length;
    return {
      stage,
      label: vendorStageLabel(stage),
      count,
      href:
        stage === "active-preferred" ? activePaidProsHref() : vendorStageHref(stage),
      share: total > 0 ? count / total : 0,
    };
  });

  return {
    segments,
    total,
    provenance: "Observed",
    contactReadiness: contactReadiness ?? buildContactReadiness(vendors),
  };
}
