import Link from "next/link";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import type { MrrRunRateMetric } from "@/lib/mrr-run-rate";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";
import { mrrRunRateVendorHref } from "@/lib/vendor-stage-filter";

export function MrrRunRateTile({ metric }: { metric: MrrRunRateMetric }) {
  const href = mrrRunRateVendorHref(metric.paidVendors);
  return (
    <Link
      href={href}
      className="studio-panel studio-kpi-tile mx-auto block max-w-2xl p-5 no-underline"
      data-testid="mrr-run-rate-tile"
      data-stage={metric.stage}
      data-href={href}
      aria-label={`MRR Run Rate. ${metric.milestoneLabel}. Open vendor pipeline.`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="studio-kicker">{metric.kicker}</p>
        <ProvenancePill tag={STUDIO_PROVENANCE.mrrRunRate} />
      </div>
      <p
        className="studio-mono mt-2 text-4xl tracking-tight text-white"
        data-testid="mrr-run-rate-value"
      >
        {metric.formattedRunRate}
      </p>
      {metric.paidProsLabel ? (
        <p className="mt-2 text-sm text-[#9bb0b6]" data-testid="mrr-run-rate-paid-pros">
          {metric.paidProsLabel}
        </p>
      ) : null}
      <p
        className="mt-4 text-sm text-[#e8eef0]"
        data-testid="mrr-run-rate-milestone"
      >
        {metric.milestoneLabel}
      </p>
      <p
        className="studio-mono mt-1 text-sm text-[#d4af6a]"
        data-testid="mrr-run-rate-progress"
      >
        {metric.milestoneProgress}
      </p>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#12181b]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={metric.progressPercent}
        aria-label={metric.milestoneLabel}
      >
        <div
          className="h-1.5 rounded-full bg-[#0E5664]"
          style={{ width: `${metric.progressPercent}%` }}
        />
      </div>
      {metric.yearGoalLabel ? (
        <p className="mt-3 text-xs text-[#8aa0a8]" data-testid="mrr-run-rate-year-goal">
          {metric.yearGoalLabel}
          {metric.monthlyTargetLabel ? ` · ${metric.monthlyTargetLabel}` : ""}
        </p>
      ) : null}
    </Link>
  );
}
