import dynamic from "next/dynamic";
import { TodayStudio } from "@/components/admin/TodayStudio";
import { REVENUE_GOAL } from "@/config/pricing";
import { requireStudioPage } from "@/lib/admin-auth";
import { loadMarketSignalContext, loadEnrichedDemandRadar } from "@/lib/demand-radar-ops";
import { outreachDraftSources } from "@/lib/drawer-outreach";
import { buildLaunchReadinessSnapshot } from "@/lib/launch-readiness";
import { buildMrrRunRateMetric } from "@/lib/mrr-run-rate";
import { listRealtorPartners } from "@/lib/realtor-partners";
import { loadStudioTodayBatch } from "@/lib/studio-ops-batch";
import {
  autonomyFor,
  getWeights,
  listDecisions,
  listExceptions,
  ready,
  redactInteractionNotes,
  revenueSummary,
} from "@/lib/store";
import {
  activeFocusExceptions,
  parkedDetailingPitchCount,
  parkedUntilLabel,
} from "@/lib/outreach-park";
import { buildTodayAgenda } from "@/lib/studio-today";
import { todayIso } from "@/lib/studio-dates";
import { attachVendorMarketContext } from "@/lib/triage-scoring";
import type { ExceptionType } from "@/lib/types";

const FocusStudio = dynamic(
  () =>
    import("@/components/admin/FocusStudio").then((mod) => mod.FocusStudio),
  { loading: () => <p className="text-sm text-[var(--studio-muted)]">Loading Focus…</p> },
);

const TYPES: ExceptionType[] = [
  "data-license",
  "founding-pitch",
  "reputation",
  "editorial",
  "renewal",
];

function greetingForEasternNow(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/New_York",
    }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  if (!(await requireStudioPage())) {
    return null;
  }

  const params = await searchParams;
  const view = Array.isArray(params.view) ? params.view[0] : params.view;
  const today = todayIso();

  if (view === "focus" || view === "review") {
    const [exceptions, summary, weights, vendors, market, radar, autonomyEntries, decisions] =
      await Promise.all([
        listExceptions(),
        revenueSummary(),
        getWeights(),
        ready().then((s) => s.vendors),
        loadMarketSignalContext(),
        loadEnrichedDemandRadar(),
        Promise.all(TYPES.map(async (type) => [type, await autonomyFor(type)] as const)),
        listDecisions(),
      ]);
    const autonomyByType = Object.fromEntries(autonomyEntries);
    const vendorsById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
    const focusExceptions = activeFocusExceptions(exceptions, vendors, today);
    const focusIds = new Set(focusExceptions.map((exception) => exception.id));
    const hiddenDraftSources = outreachDraftSources(
      exceptions.filter((exception) => !focusIds.has(exception.id)),
    );
    const parkedCount = parkedDetailingPitchCount(exceptions, vendors, today);
    const runRate = buildMrrRunRateMetric({
      mrr: summary.mrr,
      paidVendors: summary.payingAccounts,
    });
    const launchReadiness = buildLaunchReadinessSnapshot({
      vendors,
      exceptions,
      env: process.env,
      today,
    });
    const realtorPartners = listRealtorPartners();

    return (
      <FocusStudio
        metric={runRate}
        hiddenDraftSources={hiddenDraftSources}
        parkedCount={parkedCount}
        parkedUntilLabel={parkedUntilLabel()}
        vendors={vendors}
        demandCategories={radar.categories}
        launchReadiness={launchReadiness}
        sitemapUrlCount={119}
        realtorPartnerCount={realtorPartners.length}
        realtorDemoLive
        todayIso={today}
        greeting={greetingForEasternNow()}
        decisions={decisions}
        exceptions={focusExceptions.map((exception) =>
          attachVendorMarketContext(exception, vendorsById.get(exception.entityId)),
        )}
        initialWeights={weights}
        autonomyByType={autonomyByType}
        market={market}
        telemetry={{
          mrr: summary.mrr,
          goalBiweekly: REVENUE_GOAL.biweekly,
          openExceptions: summary.openExceptions,
        }}
      />
    );
  }

  const batch = await loadStudioTodayBatch();
  const state = await ready();
  const agenda = buildTodayAgenda({
    batch: {
      vendors: state.vendors,
      interactions: state.interactions.map(redactInteractionNotes),
      exceptions: state.exceptions,
      decisions: state.decisions,
      applications: state.applications,
      stripePayments: state.stripePayments,
      stripeDisputes: state.stripeDisputes,
      studioSettings: state.studioSettings,
    },
    relationships: batch.relationships?.contacts ?? [],
    today,
  });

  return <TodayStudio agenda={agenda} greeting={greetingForEasternNow()} />;
}