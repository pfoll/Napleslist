"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import { useDecisionMakers } from "@/components/admin/DecisionMakersProvider";
import { TriageQueue, type QueueView } from "@/components/admin/TriageQueue";
import type { EnrichedDemandRadarCategory } from "@/lib/demand-radar";
import type { MarketSignalContext } from "@/lib/demand-radar";
import type { LaunchReadinessSnapshot } from "@/lib/launch-readiness";
import {
  draftEmailFromSaved,
  pickVendorOutreachDraft,
  type OutreachDraftSource,
} from "@/lib/drawer-outreach";
import { buildContactReadinessWithEnrichment } from "@/lib/vendor-decision-makers";
import {
  formatAnnualRunRate,
  formatMonthlyTarget,
  type MrrRunRateMetric,
} from "@/lib/mrr-run-rate";
import { isReadyForReviewItem } from "@/lib/queue-review";
import { daysUntilFoundingClass } from "@/lib/studio-dates";
import { buildLearningLoopInsights } from "@/lib/studio-learning-loop";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";
import { buildStudioToolSuite } from "@/lib/studio-tool-suite";
import {
  buildConversionFunnel,
  buildPipelineDistribution,
  type FunnelAnalyticsInput,
} from "@/lib/studio-visual-summaries";
import { activePaidProsHref, vendorStageHref } from "@/lib/vendor-stage-filter";
import type { Vendor } from "@/lib/types";
import type {
  AutonomyReadiness,
  DecisionRecord,
  ExceptionItem,
  ExceptionType,
  ScoringWeights,
} from "@/lib/types";

type Telemetry = {
  mrr: number;
  goalBiweekly: number;
  openExceptions: number;
};

type FocusTile = "customer" | "mrr" | "founding" | "review" | "priority" | "launch";

const NO_DRAFT_SOURCES: OutreachDraftSource[] = [];

export function FocusStudio({
  hiddenDraftSources = NO_DRAFT_SOURCES,
  metric,
  exceptions,
  telemetry,
  initialWeights,
  autonomyByType,
  market,
  vendors = [],
  demandCategories = [],
  launchReadiness = null,
  parkedCount = 0,
  parkedUntilLabel = "Jan 15",
  sitemapUrlCount = 119,
  realtorPartnerCount = 1,
  checkoutLinkCount = 3,
  todayIso = "2026-12-28",
  greeting = "Good afternoon",
  decisions = [],
  funnelAnalytics = null,
}: {
  hiddenDraftSources?: OutreachDraftSource[];
  metric: MrrRunRateMetric;
  exceptions: ExceptionItem[];
  telemetry: Telemetry;
  initialWeights: ScoringWeights;
  autonomyByType: Partial<Record<ExceptionType, AutonomyReadiness>>;
  market: MarketSignalContext;
  vendors?: Vendor[];
  demandCategories?: EnrichedDemandRadarCategory[];
  launchReadiness?: LaunchReadinessSnapshot | null;
  parkedCount?: number;
  parkedUntilLabel?: string;
  sitemapUrlCount?: number;
  realtorPartnerCount?: number;
  realtorDemoLive?: boolean;
  checkoutLinkCount?: number;
  todayIso?: string;
  greeting?: string;
  decisions?: DecisionRecord[];
  /** Live analytics counts when synced into Studio. Null/undefined = awaiting traffic. */
  funnelAnalytics?: Omit<FunnelAnalyticsInput, "paidCustomers"> | null;
}) {
  const [view, setView] = useState<QueueView>("review");
  const [selectedTile, setSelectedTile] = useState<FocusTile>("review");
  const [openDraftId, setOpenDraftId] = useState<string | null>(null);

  const openCount = exceptions.filter((item) => item.status === "open").length;
  const reviewItems = exceptions.filter(isReadyForReviewItem);
  const reviewCount = reviewItems.length;
  const foundingCount = vendors.filter((v) => v.pipelineStage === "founding-pitch").length;
  const researchedCount = vendors.length;
  const paidHref = activePaidProsHref();
  const foundingHref = vendorStageHref("founding-pitch");
  const daysLeft = daysUntilFoundingClass(todayIso);

  const tools = useMemo(
    () =>
      buildStudioToolSuite({
        mrr: metric.mrr,
        paidVendors: metric.paidVendors,
        checkoutLinkCount,
        launchReadiness,
        sitemapUrlCount,
        realtorPartnerCount,
        realtorDemoLive: true,
      }),
    [
      metric.mrr,
      metric.paidVendors,
      checkoutLinkCount,
      launchReadiness,
      sitemapUrlCount,
      realtorPartnerCount,
    ],
  );

  const insights = useMemo(
    () =>
      buildLearningLoopInsights({
        exceptions,
        vendors,
        parkedCount,
        demandCategories,
        paidVendors: metric.paidVendors,
        reviewCount,
        decisions,
      }),
    [exceptions, vendors, parkedCount, demandCategories, metric.paidVendors, reviewCount, decisions],
  );

  const funnel = useMemo(
    () =>
      buildConversionFunnel({
        publicVisitors: funnelAnalytics?.publicVisitors ?? null,
        forVendorsViews: funnelAnalytics?.forVendorsViews ?? null,
        checkoutClicks: funnelAnalytics?.checkoutClicks ?? null,
        paidCustomers: metric.paidVendors,
      }),
    [funnelAnalytics, metric.paidVendors],
  );

  const { records: decisionMakerRecords } = useDecisionMakers();
  const draftSources = useMemo<OutreachDraftSource[]>(
    () => [...exceptions, ...hiddenDraftSources],
    [exceptions, hiddenDraftSources],
  );
  const pipeline = useMemo(
    () =>
      buildPipelineDistribution(
        vendors,
        buildContactReadinessWithEnrichment(vendors, decisionMakerRecords, (vendor) =>
          draftEmailFromSaved(pickVendorOutreachDraft(vendor, draftSources)),
        ),
      ),
    [vendors, decisionMakerRecords, draftSources],
  );
  const funnelMax = Math.max(1, ...funnel.steps.map((step) => step.count));

  function openQueue(next: QueueView, tile: FocusTile) {
    setSelectedTile(tile);
    setView(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("focus", next === "review" ? "review" : "priority");
      window.history.replaceState({}, "", url.toString());
    }
  }

  function reviewDrafts() {
    const first = reviewItems[0]?.id ?? null;
    setSelectedTile("review");
    setView("review");
    setOpenDraftId(first);
  }

  function openLaunch() {
    setSelectedTile("launch");
    window.dispatchEvent(new CustomEvent("studio:open-launch-readiness"));
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const nextView = params.get("view") ?? params.get("focus");
    const draft = params.get("draft");
    if (nextView === "review" || nextView === "priority") {
      setView(nextView);
      setSelectedTile(nextView === "review" ? "review" : "priority");
    }
    if (draft) setOpenDraftId(draft);
    if (params.get("panel") === "launch-readiness") openLaunch();
  }, []);

  const monthly = formatMonthlyTarget(metric.mrr);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif text-[24px] font-semibold tracking-[-0.02em] text-[var(--nl-ink)] md:text-[30px]">
            {greeting}. Focus Queue
          </h1>
          <p className="mt-1 text-[13px] text-[var(--nl-ink-2)]">
            Naples, FL · {daysLeft} day{daysLeft === 1 ? "" : "s"} to the Jan 15 Founding Class
          </p>
        </div>
        {reviewCount > 0 ? (
          <button
            type="button"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--nl-coral)] px-4 text-[14px] font-semibold text-white shadow-[0_1px_2px_rgba(232,90,90,0.25)] transition hover:bg-[var(--nl-coral-hover)] md:h-10 md:w-auto"
            data-testid="review-drafts-cta"
            onClick={reviewDrafts}
          >
            Review {reviewCount} Founding Draft{reviewCount === 1 ? "" : "s"} →
          </button>
        ) : (
          <button
            type="button"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--nl-teal)] px-4 text-[14px] font-semibold text-white md:h-10 md:w-auto"
            data-testid="open-actions-cta"
            onClick={() => openQueue("priority", "priority")}
          >
            Open Priority Queue
          </button>
        )}
      </div>

      <section
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0"
        data-testid="north-star-strip"
        aria-label="North Star metrics"
      >
        <Link
          href={paidHref}
          className="studio-panel studio-kpi-tile group relative flex min-w-[210px] snap-start flex-col gap-2 p-4 no-underline md:min-w-0"
          data-testid="customer-one-tile"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="studio-kicker">Paying Customer</span>
            <ProvenancePill tag={STUDIO_PROVENANCE.customerOne} />
          </div>
          <div className="studio-metric text-[30px] leading-none">
            {metric.paidVendors} / 1
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-[var(--nl-ink-2)]">
            <span>First Founding seat, target Jan 15</span>
            <span className="text-[var(--nl-ink-3)] group-hover:text-[var(--nl-teal)]" aria-hidden="true">
              ›
            </span>
          </div>
        </Link>

        <Link
          href={paidHref}
          className="studio-panel studio-kpi-tile group relative flex min-w-[210px] snap-start flex-col gap-2 p-4 no-underline md:min-w-0"
          data-testid="mrr-run-rate-tile"
          data-stage={metric.stage}
          data-href={paidHref}
          aria-label={`MRR Run Rate. ${monthly}. Open paid vendors.`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="studio-kicker">MRR</span>
            <ProvenancePill tag={STUDIO_PROVENANCE.mrrRunRate} />
          </div>
          <div className="studio-metric text-[30px] leading-none" data-testid="mrr-run-rate-value">
            {monthly.replace("/mo", "")}
            <span className="ml-1 text-[14px] font-medium text-[var(--nl-ink-3)]">/ mo</span>
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-[var(--nl-ink-2)]">
            <span data-testid="mrr-run-rate-progress">
              {formatAnnualRunRate(metric.annualizedRunRate)} run rate
            </span>
            <span className="text-[var(--nl-ink-3)] group-hover:text-[var(--nl-teal)]" aria-hidden="true">
              ›
            </span>
          </div>
          <span className="sr-only" data-testid="mrr-run-rate-milestone">
            {metric.milestoneLabel} {metric.milestoneProgress}
          </span>
        </Link>

        <Link
          href={foundingHref}
          className="studio-panel studio-kpi-tile group relative flex min-w-[210px] snap-start flex-col gap-2 p-4 no-underline md:min-w-0"
          data-testid="founding-pitches-tile"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="studio-kicker">Founding Pitches</span>
            <ProvenancePill tag={STUDIO_PROVENANCE.vendorStageCounts} />
          </div>
          <div className="studio-metric text-[30px] leading-none">{foundingCount}</div>
          <div className="flex items-center justify-between text-[12.5px] text-[var(--nl-ink-2)]">
            <span>
              of <span className="tabular-nums">{researchedCount}</span> researched vendors
            </span>
            <span className="text-[var(--nl-ink-3)] group-hover:text-[var(--nl-teal)]" aria-hidden="true">
              ›
            </span>
          </div>
        </Link>

        <button
          type="button"
          aria-pressed={selectedTile === "review"}
          className="studio-panel studio-kpi-tile group relative flex min-w-[210px] snap-start flex-col gap-2 p-4 text-left md:min-w-0"
          data-testid="ready-for-review-tile"
          onClick={() => openQueue("review", "review")}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="studio-kicker group-aria-pressed:text-[var(--nl-teal)]">
              Review Drafts
            </span>
            <ProvenancePill tag={STUDIO_PROVENANCE.readyForReview} />
          </div>
          <div className="studio-metric text-[30px] leading-none">{reviewCount}</div>
          <div className="flex items-center justify-between text-[12.5px] text-[var(--nl-ink-2)]">
            <span>Founding drafts waiting</span>
            <span className="text-[var(--nl-ink-3)] group-hover:text-[var(--nl-teal)]" aria-hidden="true">
              ›
            </span>
          </div>
        </button>
      </section>

      <section
        className="studio-panel overflow-hidden"
        data-testid="tool-suite-strip"
        aria-label="Live tool suite"
      >
        <div className="grid grid-cols-2 divide-x-0 divide-[var(--nl-border)] sm:grid-cols-4 lg:grid-cols-7 lg:divide-x">
          {tools.map((tool, index) => (
            <Link
              key={tool.id}
              href={tool.href}
              prefetch={false}
              onClick={(event) => {
                if (tool.href.includes("panel=launch-readiness")) {
                  event.preventDefault();
                  openLaunch();
                }
              }}
              className={`group flex min-w-0 flex-col gap-1 px-4 py-3 no-underline transition hover:bg-[var(--nl-surface-subtle)] ${
                index === 0 ? "lg:rounded-l-[14px]" : ""
              } ${index === tools.length - 1 ? "lg:rounded-r-[14px]" : ""}`}
              data-testid={`tool-suite-${tool.id}`}
              data-connected={tool.connected ? "true" : "false"}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    tool.connected
                      ? tool.id === "stripe" && metric.paidVendors === 0
                        ? "bg-[var(--nl-modeled)]"
                        : "bg-[var(--nl-observed)]"
                      : "bg-[var(--nl-ink-3)]"
                  }`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap text-[12.5px] font-semibold text-[var(--nl-ink)]">
                  {tool.name}
                </span>
                <span
                  className="ml-auto text-[var(--nl-ink-3)] opacity-0 transition group-hover:opacity-100"
                  aria-hidden="true"
                >
                  ↗
                </span>
              </div>
              <div className="whitespace-nowrap text-[12px] tabular-nums text-[var(--nl-ink-2)]">
                {tool.detail}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section
        className="grid gap-3 md:grid-cols-2"
        data-testid="executive-visual-summaries"
        aria-label="Conversion funnel and pipeline distribution"
      >
        <article
          className="studio-panel p-4"
          data-testid="conversion-funnel-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="studio-kicker">Conversion Funnel</h2>
            <ProvenancePill tag={STUDIO_PROVENANCE.conversionFunnel} />
          </div>
          <div className="mt-4 space-y-3">
            {funnel.steps.map((step) => {
              const widthPct = step.count > 0 ? Math.max(8, (step.count / funnelMax) * 100) : 0;
              return (
                <div key={step.id} data-testid={`funnel-step-${step.id}`}>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="text-[12.5px] font-medium text-[var(--nl-ink)]">
                      {step.label}
                    </span>
                    <span className="studio-mono text-[12px] text-[var(--nl-ink-2)]">
                      {step.awaitingLiveTraffic && step.count === 0
                        ? step.emptyLabel
                        : step.count.toLocaleString("en-US")}
                      <span className="ml-1.5 text-[10px] uppercase tracking-[0.06em] text-[var(--nl-ink-3)]">
                        {step.provenance}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--nl-surface-subtle)]">
                    <div
                      className={`h-2 rounded-full ${
                        step.count > 0 ? "bg-[var(--nl-teal)]" : "bg-[rgba(14,86,100,0.12)]"
                      }`}
                      style={{ width: step.count > 0 ? `${widthPct}%` : "4%" }}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {!funnel.hasLiveTraffic ? (
            <p className="mt-3 text-[12px] text-[var(--nl-ink-3)]" data-testid="funnel-empty-state">
              Awaiting live traffic. Funnel steps stay at 0 until public analytics sync into Studio.
            </p>
          ) : null}
        </article>

        <article
          className="studio-panel p-4"
          data-testid="pipeline-distribution-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="studio-kicker">Pipeline Distribution</h2>
            <ProvenancePill tag={STUDIO_PROVENANCE.pipelineDistribution} />
          </div>
          <div
            className="mt-4 flex h-3 overflow-hidden rounded-full bg-[var(--nl-surface-subtle)]"
            data-testid="pipeline-distribution-bar"
            role="img"
            aria-label={`Pipeline across ${pipeline.total} vendors`}
          >
            {pipeline.segments.map((segment, index) => {
              if (segment.count <= 0) return null;
              const palette = [
                "bg-[rgba(14,86,100,0.25)]",
                "bg-[rgba(14,86,100,0.4)]",
                "bg-[rgba(14,86,100,0.55)]",
                "bg-[var(--nl-teal)]",
                "bg-[var(--nl-coral)]",
                "bg-[var(--nl-gold)]",
              ];
              return (
                <Link
                  key={segment.stage}
                  href={segment.href}
                  title={`${segment.label}: ${segment.count}`}
                  className={`h-full min-w-[4px] ${palette[index % palette.length]}`}
                  style={{ flexGrow: segment.count, flexBasis: 0 }}
                  data-testid={`pipeline-bar-${segment.stage}`}
                />
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5" data-testid="pipeline-distribution-legend">
            {pipeline.segments.map((segment) => (
              <Link
                key={segment.stage}
                href={segment.href}
                className="inline-flex items-center gap-1.5 text-[12px] text-[var(--nl-ink-2)] no-underline hover:text-[var(--nl-teal)]"
                data-testid={`pipeline-legend-${segment.stage}`}
              >
                <span className="font-medium text-[var(--nl-ink)]">{segment.label}</span>
                <span className="studio-mono tabular-nums">{segment.count}</span>
              </Link>
            ))}
          </div>

          <div
            className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[var(--nl-border)] pt-3"
            data-testid="pipeline-stage-breakdown"
          >
            {pipeline.segments.map((segment) => (
              <Link
                key={`break-${segment.stage}`}
                href={segment.href}
                className="flex items-baseline justify-between gap-2 rounded-[10px] px-1 py-0.5 text-[12.5px] text-[var(--nl-ink-2)] no-underline hover:bg-[var(--nl-surface-subtle)] hover:text-[var(--nl-teal)]"
                data-testid={`pipeline-breakdown-${segment.stage}`}
              >
                <span className="truncate font-medium text-[var(--nl-ink)]">{segment.label}</span>
                <span className="studio-mono shrink-0 tabular-nums">{segment.count}</span>
              </Link>
            ))}
          </div>

          <div
            className="mt-3 rounded-[12px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-3"
            data-testid="pipeline-contact-readiness"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--nl-ink-3)]">
                Contact Readiness
              </p>
              <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--nl-ink-3)]">
                Observed
              </span>
            </div>
            <dl className="mt-2 space-y-1.5 text-[12.5px]">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--nl-ink-2)]">Direct Email</dt>
                <dd className="studio-mono tabular-nums text-[var(--nl-ink)]" data-testid="readiness-email">
                  {pipeline.contactReadiness.directEmailReady}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--nl-ink-2)]">Office Email</dt>
                <dd className="studio-mono tabular-nums text-[var(--nl-ink)]" data-testid="readiness-office-email">
                  {pipeline.contactReadiness.officeEmailReady}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--nl-ink-2)]">Phone-only · Quo</dt>
                <dd className="studio-mono tabular-nums text-[var(--nl-ink)]" data-testid="readiness-phone">
                  {pipeline.contactReadiness.phoneOnlyQuoReady}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--nl-ink-2)]">Needs decision maker</dt>
                <dd className="studio-mono tabular-nums text-[var(--nl-ink)]" data-testid="readiness-dm">
                  {pipeline.contactReadiness.needsDecisionMaker}
                </dd>
              </div>
            </dl>
          </div>
        </article>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          aria-pressed={selectedTile === "priority"}
          className="studio-panel studio-kpi-tile p-4 text-left"
          data-testid="open-actions-tile"
          onClick={() => openQueue("priority", "priority")}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="studio-kicker">Open Actions</p>
            <ProvenancePill tag={STUDIO_PROVENANCE.openActions} />
          </div>
          <p className="studio-metric mt-2 text-[24px]">{openCount}</p>
          <p className="mt-1 text-[12.5px] text-[var(--nl-ink-2)]">
            {openCount === 0 && reviewCount > 0
              ? `Priority queue is clear. Review ${reviewCount} draft${reviewCount === 1 ? "" : "s"} next.`
              : "Priority Queue"}
          </p>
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
          <p className="studio-metric mt-2 text-[24px]">{metric.paidVendors}</p>
          <p className="mt-1 text-[12.5px] text-[var(--nl-ink-2)]">Paid vendor filter</p>
        </Link>
        <button
          type="button"
          aria-pressed={selectedTile === "launch"}
          className="studio-panel studio-kpi-tile p-4 text-left"
          data-testid="launch-readiness-tile"
          onClick={openLaunch}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="studio-kicker">Launch Readiness</p>
            <ProvenancePill tag={STUDIO_PROVENANCE.launchReadiness} />
          </div>
          <p className="studio-metric mt-2 text-[24px]">
            {launchReadiness?.openCount ?? 0} open
          </p>
          <p className="mt-1 text-[12.5px] text-[var(--nl-ink-2)]">Pre-launch gap list</p>
        </button>
      </div>

      {parkedCount > 0 ? (
        <p className="text-xs text-[var(--nl-ink-3)]" data-testid="focus-parked-indicator">
          {parkedCount} parked until {parkedUntilLabel}
        </p>
      ) : null}

      <TriageQueue
        hiddenDraftSources={hiddenDraftSources}
        exceptions={exceptions}
        initialWeights={initialWeights}
        autonomyByType={autonomyByType}
        market={market}
        vendors={vendors}
        telemetry={telemetry}
        queueView={view}
        onQueueViewChange={(next) => {
          setView(next);
          setSelectedTile(next === "review" ? "review" : "priority");
        }}
        openDraftId={openDraftId}
        onOpenDraftHandled={() => setOpenDraftId(null)}
        reviewCountHint={reviewCount}
      />

      <article
        className="relative overflow-hidden rounded-[14px] border border-[var(--nl-border)] bg-[var(--nl-surface-insight)] p-5 pl-6 shadow-[var(--nl-shadow-card)]"
        data-testid="learning-loop-panel"
      >
        <span
          className="absolute inset-y-0 left-0 w-[3px] bg-[var(--nl-gold)]"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-serif text-[18px] font-semibold tracking-[-0.01em] text-[var(--nl-ink)]">
            What Studio learned
          </h3>
          <ProvenancePill tag={STUDIO_PROVENANCE.learningLoop} />
        </div>
        <ul className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-[var(--nl-ink-2)]">
          {insights.map((insight) => (
            <li key={insight.id} data-testid={`learning-loop-${insight.id}`}>
              <span className="font-medium text-[var(--nl-ink)]">{insight.title}. </span>
              {insight.detail}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          {reviewCount > 0 ? (
            <button
              type="button"
              className="h-9 rounded-[10px] bg-[var(--nl-teal)] px-3.5 text-[13px] font-semibold text-white hover:bg-[var(--nl-teal-hover)]"
              onClick={reviewDrafts}
            >
              Review {reviewCount} draft{reviewCount === 1 ? "" : "s"}
            </button>
          ) : null}
          <Link
            href="/admin/demand-radar"
            className="inline-flex h-9 items-center rounded-[10px] border border-[var(--nl-border)] bg-[var(--nl-surface)] px-3.5 text-[13px] font-semibold text-[var(--nl-teal)] no-underline hover:bg-[var(--nl-surface-subtle)]"
          >
            View Evidence
          </Link>
        </div>
      </article>
    </div>
  );
}
