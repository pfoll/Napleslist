import type { AgentStatus } from "@/lib/types";

const LABELS: Record<Exclude<AgentStatus, "idle">, string> = {
  dispatched: "Sent to Grok Bot",
  working: "Sent to Grok Bot · Working",
  ready_for_review: "Ready for Review",
  saving_draft: "Saving HEY Draft",
  completed: "Completed by Grok Bot",
  failed: "Grok Bot dispatch failed",
};

export function AgentBadge({
  status,
  summary,
}: {
  status?: AgentStatus;
  summary?: string;
}) {
  if (!status || status === "idle") return null;
  const completed = status === "completed" || status === "ready_for_review";
  const failed = status === "failed";
  const review = status === "ready_for_review" || status === "saving_draft";
  const label =
    failed
      ? summary || LABELS.failed
      : status === "completed" && summary
        ? summary
        : LABELS[status];
  const tone = failed
    ? "border-[#ff5c5c]/40 bg-[#ff5c5c]/10 text-[#ffb4b4]"
    : review
      ? "border-[#d4af6a]/45 bg-[#d4af6a]/12 text-[#f0d9a0]"
      : completed
        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
        : "border-emerald-400/40 bg-emerald-500/15 text-emerald-300";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {label}
    </span>
  );
}
