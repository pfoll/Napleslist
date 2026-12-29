import { FocusStudio } from "@/components/admin/FocusStudio";
import { REVENUE_GOAL } from "@/config/pricing";
import { loadMarketSignalContext, loadEnrichedDemandRadar } from "@/lib/demand-radar-ops";
import { buildLaunchReadinessSnapshot } from "@/lib/launch-readiness";
import { buildMrrRunRateMetric } from "@/lib/mrr-run-rate";
import { listRealtorPartners } from "@/lib/realtor-partners";
import {
  autonomyFor,
  getWeights,
  listDecisions,
  listExceptions,
  listSmsQueue,
  listVendors,
  revenueSummary,
} from "@/lib/store";
import {
  activeFocusExceptions,
  parkedDetailingPitchCount,
  parkedUntilLabel,
} from "@/lib/outreach-park";
import { withRelationshipOwners } from "@/lib/outreach-channel";
import { listRelationships } from "@/lib/relationships";
import { todayIso } from "@/lib/studio-dates";
import { attachVendorMarketContext } from "@/lib/triage-scoring";
import type { ExceptionType } from "@/lib/types";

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

export default async function AdminHomePage() {
  const [exceptions, summary, weights, vendors, market, radar, autonomyEntries, decisions] =
    await Promise.all([
      listExceptions(),
      revenueSummary(),
      getWeights(),
      listVendors(),
      loadMarketSignalContext(),
      loadEnrichedDemandRadar(),
      Promise.all(TYPES.map(async (type) => [type, await autonomyFor(type)] as const)),
      listDecisions(),
    ]);
  const [relationships, smsQueue] = await Promise.all([
    listRelationships().catch(() => []),
    listSmsQueue(),
  ]);
  const autonomyByType = Object.fromEntries(autonomyEntries);
  const vendorsById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
  const today = todayIso();
  const focusExceptions = activeFocusExceptions(exceptions, vendors, today);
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
      parkedCount={parkedCount}
      parkedUntilLabel={parkedUntilLabel()}
      vendors={withRelationshipOwners(vendors, relationships)}
      queuedSms={smsQueue}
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
