import { TriageQueue } from "@/components/admin/TriageQueue";
import { REVENUE_GOAL } from "@/config/pricing";
import { topMismatchOpportunities } from "@/lib/demand-radar";
import { loadMarketSignalContext } from "@/lib/demand-radar-ops";
import {
  autonomyFor,
  getWeights,
  listDecisions,
  listExceptions,
  listRules,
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
  const [exceptions, summary, decisions, weights, rules, vendors, market, autonomyEntries] = await Promise.all([
    listExceptions(),
    revenueSummary(),
    listDecisions(),
    getWeights(),
    listRules(),
    listVendors(),
    loadMarketSignalContext(),
    Promise.all(TYPES.map(async (type) => [type, await autonomyFor(type)] as const)),
  ]);
  const autoResolved = decisions.filter((item) => item.patrickDecision === "approve").length;
  const autoResolvedPct = decisions.length
    ? Math.round((autoResolved / decisions.length) * 100)
    : 0;
  const autonomyByType = Object.fromEntries(autonomyEntries);
  const vendorsById = new Map(vendors.map((vendor) => [vendor.id, vendor]));

  return (
    <TriageQueue
      exceptions={exceptions.map((exception) =>
        attachVendorMarketContext(exception, vendorsById.get(exception.entityId)),
      )}
      initialWeights={weights}
      autonomyByType={autonomyByType}
      market={market}
      topOpportunities={topMismatchOpportunities(market.signals)}
      telemetry={{
        mrr: summary.mrr,
        goalMonthly: REVENUE_GOAL.monthly,
        openExceptions: summary.openExceptions,
        autoResolvedPct,
        decisionCount: decisions.length,
        approveCount: autoResolved,
        learnedRules: rules.length,
        preferredCount: summary.preferredCount,
        anchorCount: summary.anchorCount,
      }}
    />
  );
}
