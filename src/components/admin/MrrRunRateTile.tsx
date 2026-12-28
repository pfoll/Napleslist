import Link from "next/link";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import {
  formatMonthlyTarget,
  type MrrRunRateMetric,
} from "@/lib/mrr-run-rate";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";
import { mrrRunRateVendorHref } from "@/lib/vendor-stage-filter";

export function MrrRunRateTile({ metric }: { metric: MrrRunRateMetric }) {
  const href = mrrRunRateVendorHref(metric.paidVendors);
  const monthly = formatMonthlyTarget(metric.mrr);
  return (
    <Link
      href={href}
      className="studio-panel studio-kpi-tile block p-4 no-underline"
      data-testid="mrr-run-rate-tile"
      data-stage={metric.stage}
      data-href={href}
      aria-label={`MRR Run Rate. ${monthly}. Open paid vendors.`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="studio-kicker">{metric.kicker}</p>
        <ProvenancePill tag={STUDIO_PROVENANCE.mrrRunRate} />
      </div>
      <p
        className="studio-metric mt-2 text-3xl tracking-tight"
        data-testid="mrr-run-rate-value"
      >
        {monthly}
      </p>
      <p className="mt-1 text-xs text-[var(--studio-muted)]">
        Annualized {metric.formattedRunRate}
      </p>
      {metric.paidProsLabel ? (
        <p className="mt-2 text-sm text-[var(--studio-muted)]" data-testid="mrr-run-rate-paid-pros">
          {metric.paidProsLabel}
        </p>
      ) : null}
      <p
        className="mt-3 text-sm text-[var(--studio-ink-soft)]"
        data-testid="mrr-run-rate-milestone"
      >
        {metric.milestoneLabel}
      </p>
      <p
        className="studio-mono mt-1 text-sm text-[var(--studio-gold)]"
        data-testid="mrr-run-rate-progress"
      >
        {metric.milestoneProgress}
      </p>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-[rgba(14,86,100,0.1)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={metric.progressPercent}
        aria-label={metric.milestoneLabel}
      >
        <div
          className="h-1.5 rounded-full bg-[var(--studio-teal)]"
          style={{ width: `${metric.progressPercent}%` }}
        />
      </div>
      {metric.yearGoalLabel ? (
        <p className="mt-3 text-xs text-[var(--studio-muted)]" data-testid="mrr-run-rate-year-goal">
          {metric.yearGoalLabel}
          {metric.monthlyTargetLabel ? ` · ${metric.monthlyTargetLabel}` : ""}
        </p>
      ) : null}
    </Link>
  );
}
