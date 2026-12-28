"use client";

import Link from "next/link";
import { useState } from "react";
import { MrrRunRateTile } from "@/components/admin/MrrRunRateTile";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import { TriageQueue, type QueueView } from "@/components/admin/TriageQueue";
import type { MrrRunRateMetric } from "@/lib/mrr-run-rate";
import { isReadyForReviewItem } from "@/lib/queue-review";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";
import { mrrRunRateVendorHref } from "@/lib/vendor-stage-filter";
import type { MarketSignalContext } from "@/lib/demand-radar";
import type {
  AutonomyReadiness,
  ExceptionItem,
  ExceptionType,
  ScoringWeights,
} from "@/lib/types";

type Telemetry = {
  mrr: number;
  goalBiweekly: number;
  openExceptions: number;
};

function focusQueueSection() {
  window.requestAnimationFrame(() => {
    const section = document.getElementById("priority-queue");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
    section?.focus({ preventScroll: true });
  });
}

export function FocusStudio({
  metric,
  exceptions,
  telemetry,
  initialWeights,
  autonomyByType,
  market,
  parkedCount = 0,
  parkedUntilLabel = "Jan 15",
}: {
  metric: MrrRunRateMetric;
  exceptions: ExceptionItem[];
  telemetry: Telemetry;
  initialWeights: ScoringWeights;
  autonomyByType: Partial<Record<ExceptionType, AutonomyReadiness>>;
  market: MarketSignalContext;
  parkedCount?: number;
  parkedUntilLabel?: string;
}) {
  const [view, setView] = useState<QueueView>("priority");
  const openCount = exceptions.filter((item) => item.status === "open").length;
  const reviewCount = exceptions.filter(isReadyForReviewItem).length;
  const paidHref = mrrRunRateVendorHref(metric.paidVendors);

  function openQueue(next: QueueView) {
    setView(next);
    focusQueueSection();
  }

  return (
    <div className="space-y-6">
      <MrrRunRateTile metric={metric} />
      <section className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-3">
        <button
          type="button"
          className="studio-panel studio-kpi-tile p-4 text-left"
          data-testid="open-actions-tile"
          onClick={() => openQueue("priority")}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="studio-kicker">Open Actions</p>
            <ProvenancePill tag={STUDIO_PROVENANCE.openActions} />
          </div>
          <p className="studio-mono mt-2 text-2xl text-white">{openCount}</p>
          <p className="mt-1 text-xs text-[#8aa0a8]">Priority Queue</p>
        </button>
        <button
          type="button"
          className="studio-panel studio-kpi-tile p-4 text-left"
          data-testid="ready-for-review-tile"
          onClick={() => openQueue("review")}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="studio-kicker">Ready for Review</p>
            <ProvenancePill tag={STUDIO_PROVENANCE.readyForReview} />
          </div>
          <p className="studio-mono mt-2 text-2xl text-white">{reviewCount}</p>
          <p className="mt-1 text-xs text-[#8aa0a8]">Review drafts</p>
        </button>
        <Link
          href={paidHref}
          className="studio-panel studio-kpi-tile block p-4 no-underline"
          data-testid="active-paid-pros-tile"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="studio-kicker">Active Paid Pros</p>
            <ProvenancePill tag={STUDIO_PROVENANCE.activePaidPros} />
          </div>
          <p className="studio-mono mt-2 text-2xl text-white">{metric.paidVendors}</p>
          <p className="mt-1 text-xs text-[#8aa0a8]">Vendor pipeline</p>
        </Link>
      </section>
      {parkedCount > 0 ? (
        <p
          className="text-xs text-[#8aa0a8]"
          data-testid="focus-parked-indicator"
        >
          {parkedCount} parked until {parkedUntilLabel}
        </p>
      ) : null}
      <TriageQueue
        exceptions={exceptions}
        initialWeights={initialWeights}
        autonomyByType={autonomyByType}
        market={market}
        telemetry={telemetry}
        queueView={view}
        onQueueViewChange={setView}
      />
    </div>
  );
}
