import { TriageQueue } from "@/components/admin/TriageQueue";
import { REVENUE_GOAL } from "@/config/pricing";
import {
  autonomyFor,
  getWeights,
  listDecisions,
  listExceptions,
  listRules,
  revenueSummary,
} from "@/lib/store";
import type { ExceptionType } from "@/lib/types";

const TYPES: ExceptionType[] = [
  "data-license",
  "founding-pitch",
  "reputation",
  "editorial",
  "renewal",
];

export default async function AdminHomePage() {
  const [exceptions, summary, decisions, weights, rules, autonomyEntries] = await Promise.all([
    listExceptions(),
    revenueSummary(),
    listDecisions(),
    getWeights(),
    listRules(),
    Promise.all(TYPES.map(async (type) => [type, await autonomyFor(type)] as const)),
  ]);
  const autoResolved = decisions.filter((item) => item.patrickDecision === "approve").length;
  const autoResolvedPct = decisions.length
    ? Math.round((autoResolved / decisions.length) * 100)
    : 0;
  const autonomyByType = Object.fromEntries(autonomyEntries);

  return (
    <TriageQueue
      exceptions={exceptions}
      initialWeights={weights}
      autonomyByType={autonomyByType}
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
