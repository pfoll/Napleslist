import { MrrRunRateTile } from "@/components/admin/MrrRunRateTile";
import { TriageQueue } from "@/components/admin/TriageQueue";
import { REVENUE_GOAL } from "@/config/pricing";
import { loadMarketSignalContext } from "@/lib/demand-radar-ops";
import { buildMrrRunRateMetric } from "@/lib/mrr-run-rate";
import {
  autonomyFor,
  getWeights,
  listExceptions,
  listVendors,
  revenueSummary,
} from "@/lib/store";
import { attachVendorMarketContext } from "@/lib/triage-scoring";
import type { ExceptionType } from "@/lib/types";

const TYPES: ExceptionType[] = [
  "data-license",
  "founding-pitch",
  "reputation",
  "editorial",
  "renewal",
];

export default async function AdminHomePage() {
  const [exceptions, summary, weights, vendors, market, autonomyEntries] = await Promise.all([
    listExceptions(),
    revenueSummary(),
    getWeights(),
    listVendors(),
    loadMarketSignalContext(),
    Promise.all(TYPES.map(async (type) => [type, await autonomyFor(type)] as const)),
  ]);
  const autonomyByType = Object.fromEntries(autonomyEntries);
  const vendorsById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
  const runRate = buildMrrRunRateMetric({
    mrr: summary.mrr,
    paidVendors: summary.payingAccounts,
  });

  return (
    <div className="space-y-6">
      <MrrRunRateTile metric={runRate} />
      <TriageQueue
        exceptions={exceptions.map((exception) =>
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
    </div>
  );
}
