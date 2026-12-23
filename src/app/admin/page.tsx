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

export default function AdminHomePage() {
  const exceptions = listExceptions();
  const summary = revenueSummary();
  const decisions = listDecisions();
  const autoResolved = decisions.filter((item) => item.patrickDecision === "approve").length;
  const autoResolvedPct = decisions.length
    ? Math.round((autoResolved / decisions.length) * 100)
    : 0;
  const ruleReadyByType = Object.fromEntries(
    TYPES.map((type) => [type, autonomyFor(type).ready]),
  ) as Partial<Record<ExceptionType, boolean>>;

  return (
    <TriageQueue
      exceptions={exceptions}
      initialWeights={getWeights()}
      ruleReadyByType={ruleReadyByType}
      telemetry={{
        mrr: summary.mrr,
        goalMonthly: REVENUE_GOAL.monthly,
        openExceptions: summary.openExceptions,
        autoResolvedPct,
        learnedRules: listRules().length,
      }}
    />
  );
}
