import type { AgentStatus } from "@/lib/types";

export function AgentBadge({
  status,
  summary,
}: {
  status?: AgentStatus;
  summary?: string;
}) {
  if (!status || status === "idle") return null;
  const completed = status === "completed";
  const failed = status === "failed";
  const label = completed
    ? "Completed by Grok Bot"
    : failed
      ? summary || "Grok Bot dispatch failed"
      : "Sent to Grok Bot · Working";
  const tone = completed
    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
    : failed
      ? "border-[#ff5c5c]/40 bg-[#ff5c5c]/10 text-[#ffb4b4]"
      : "border-emerald-400/40 bg-emerald-500/15 text-emerald-300";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {label}
    </span>
  );
}
