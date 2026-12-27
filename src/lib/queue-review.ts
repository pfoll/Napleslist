import type { DecisionRecord, ExceptionItem, TriageDecision } from "@/lib/types";

const REVIEWABLE_STATUSES = new Set(["approved", "modified"]);

export function shouldDispatchAgentWork(decision: TriageDecision): boolean {
  return decision === "approve";
}

export function isReadyForReviewItem(item: ExceptionItem): boolean {
  return (
    REVIEWABLE_STATUSES.has(item.status) &&
    Boolean(item.agentStatus && item.agentStatus !== "idle")
  );
}

export function isInactiveQueueDecision(item: ExceptionItem): boolean {
  return item.status === "rejected" || item.status === "deferred";
}

function resetAgentWork(target: {
  agentStatus?: ExceptionItem["agentStatus"];
  agentSummary?: string;
  agentDispatchedAt?: string;
}): boolean {
  if (
    (!target.agentStatus || target.agentStatus === "idle") &&
    target.agentSummary === undefined &&
    target.agentDispatchedAt === undefined
  ) {
    return false;
  }
  target.agentStatus = "idle";
  target.agentSummary = undefined;
  target.agentDispatchedAt = undefined;
  return true;
}

export function clearInactiveQueueAgentWork(
  exceptions: ExceptionItem[],
  decisions: DecisionRecord[] = [],
): boolean {
  let changed = false;
  const inactiveIds = new Set(
    exceptions.filter(isInactiveQueueDecision).map((exception) => exception.id),
  );

  for (const exception of exceptions) {
    if (!inactiveIds.has(exception.id)) continue;
    changed = resetAgentWork(exception) || changed;
  }

  for (const decision of decisions) {
    if (!inactiveIds.has(decision.exceptionId)) continue;
    changed = resetAgentWork(decision) || changed;
  }

  return changed;
}
