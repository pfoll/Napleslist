"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DraftReviewCard,
  isAgentWorkInFlight,
} from "@/components/admin/AgentWorkDrawer";
import { rankExceptions } from "@/lib/triage-scoring";
import type { MarketSignalContext } from "@/lib/demand-radar";
import type {
  AutonomyReadiness,
  ExceptionItem,
  ExceptionType,
  PriorityBreakdown,
  ScoringWeights,
  TriageDecision,
} from "@/lib/types";

type Telemetry = {
  mrr: number;
  goalBiweekly: number;
  openExceptions: number;
};

type QueueView = "priority" | "review";

function isLiveAgent(item: ExceptionItem) {
  return Boolean(item.agentStatus && item.agentStatus !== "idle");
}

function oneLine(text: string) {
  const sentence = text.split(/(?<=[.!?])\s+/)[0] ?? text;
  return sentence.length > 110 ? `${sentence.slice(0, 107).trim()}…` : sentence;
}

function twoSentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join(" ");
}

export function TriageQueue({
  exceptions,
  telemetry,
  initialWeights,
  autonomyByType,
  market,
}: {
  exceptions: ExceptionItem[];
  telemetry: Telemetry;
  initialWeights: ScoringWeights;
  autonomyByType: Partial<Record<ExceptionType, AutonomyReadiness>>;
  market: MarketSignalContext;
}) {
  const [view, setView] = useState<QueueView>("priority");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [scoreOpen, setScoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [items, setItems] = useState(exceptions);
  const [selectedId, setSelectedId] = useState<string | undefined>();

  const ruleReadyByType = useMemo(() => {
    return Object.fromEntries(
      Object.entries(autonomyByType).map(([key, value]) => [key, Boolean(value?.ready)]),
    ) as Partial<Record<ExceptionType, boolean>>;
  }, [autonomyByType]);

  const open = items.filter((item) => item.status === "open");
  const reviewItems = items.filter(isLiveAgent);
  const ranked = useMemo(
    () => rankExceptions(open, initialWeights, ruleReadyByType, market),
    [open, initialWeights, ruleReadyByType, market],
  );
  const rankedReview = useMemo(() => {
    const order: Record<string, number> = {
      ready_for_review: 0,
      saving_draft: 1,
      working: 2,
      dispatched: 3,
      failed: 4,
      completed: 5,
    };
    return [...reviewItems].sort((a, b) => {
      const left = order[a.agentStatus ?? "completed"] ?? 9;
      const right = order[b.agentStatus ?? "completed"] ?? 9;
      return left - right;
    });
  }, [reviewItems]);

  const selectedException = items.find((item) => item.id === selectedId);
  const selectedPriorityScore = selectedException
    ? rankExceptions([selectedException], initialWeights, ruleReadyByType, market)[0]
        ?.priority
    : undefined;

  const polling = items.some((item) => isAgentWorkInFlight(item.agentStatus));
  const reviewCount = rankedReview.length;

  function closeDrawer() {
    setDrawerOpen(false);
    setScoreOpen(false);
    setMessage("");
  }

  function openItem(id: string) {
    setSelectedId(id);
    setDrawerOpen(true);
    setScoreOpen(false);
    setReason("");
    setMessage("");
  }

  useEffect(() => {
    if (!polling) return;
    const timer = window.setInterval(() => {
      void refreshExceptions();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [polling]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  async function refreshExceptions() {
    const response = await fetch("/api/exceptions");
    if (!response.ok) return;
    const data = (await response.json()) as { exceptions?: ExceptionItem[] };
    if (data.exceptions) setItems(data.exceptions);
  }

  function replaceException(exception: ExceptionItem) {
    setItems((current) =>
      current.map((item) => (item.id === exception.id ? { ...item, ...exception } : item)),
    );
  }

  async function decide(decision: TriageDecision) {
    if (!selectedException) return;
    const response = await fetch("/api/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exceptionId: selectedException.id,
        patrickDecision: decision,
        reason: reason || `${decision} from focus queue`,
        promotedToRule: false,
      }),
    });
    if (response.ok) {
      const data = (await response.json()) as { exception?: ExceptionItem };
      if (data.exception) replaceException(data.exception);
      setReason("");
      if (decision === "approve" || decision === "reject") {
        setView("review");
        setSelectedId(selectedException.id);
        setDrawerOpen(true);
        setMessage(data.exception?.agentSummary || "Sent to Grok Bot.");
      } else {
        closeDrawer();
      }
    } else {
      setMessage("Could not record that decision.");
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && drawerOpen) {
        closeDrawer();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const list =
        view === "review"
          ? rankedReview.map((item) => item.id)
          : ranked.map((item) => item.exception.id);
      const index = list.findIndex((id) => id === selectedId);
      if (event.key === "j" || event.key === "J") {
        const next = list[Math.min(list.length - 1, Math.max(0, index) + (index < 0 ? 0 : 1))];
        if (next) openItem(next);
      }
      if (event.key === "k" || event.key === "K") {
        const prev = list[Math.max(0, (index < 0 ? 0 : index) - 1)];
        if (prev) openItem(prev);
      }
      if ((event.key === "a" || event.key === "A") && drawerOpen && view === "priority") {
        void decide("approve");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const showDraft = Boolean(
    selectedException?.agentStatus && selectedException.agentStatus !== "idle",
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <p className="studio-mono text-center text-sm text-[#9bb0b6]">
        ${telemetry.mrr.toLocaleString()} / ${telemetry.goalBiweekly.toLocaleString()} biweekly
        <span className="mx-2 text-white/20">·</span>
        {open.length} open action{open.length === 1 ? "" : "s"}
        {polling ? (
          <>
            <span className="mx-2 text-white/20">·</span>
            <span className="text-emerald-300">Grok Bot working</span>
          </>
        ) : null}
      </p>

      <div className="flex justify-center">
        <div className="inline-flex rounded-full border border-white/10 p-1">
          <button
            type="button"
            onClick={() => {
              setView("priority");
              closeDrawer();
            }}
            className={`rounded-full px-3 py-1.5 text-sm ${
              view === "priority" ? "bg-white/10 text-white" : "text-[#8aa0a8]"
            }`}
          >
            Priority Queue
          </button>
          <button
            type="button"
            onClick={() => {
              setView("review");
              closeDrawer();
            }}
            className={`rounded-full px-3 py-1.5 text-sm ${
              view === "review" ? "bg-white/10 text-white" : "text-[#8aa0a8]"
            }`}
          >
            Ready for Review ({reviewCount})
          </button>
        </div>
      </div>

      <div className="space-y-1">
        {view === "priority"
          ? ranked.map(({ exception, priority }) => (
              <button
                key={exception.id}
                type="button"
                onClick={() => openItem(exception.id)}
                className="w-full rounded-2xl px-4 py-4 text-left hover:bg-white/4"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{exception.entityLabel}</p>
                  <span className="studio-mono text-xs text-[#8aa0a8]">
                    {priority.bucket} · {priority.score.toFixed(0)}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-[#8aa0a8]">{oneLine(exception.why)}</p>
              </button>
            ))
          : rankedReview.map((exception) => (
              <button
                key={exception.id}
                type="button"
                onClick={() => openItem(exception.id)}
                className="w-full rounded-2xl px-4 py-4 text-left hover:bg-white/4"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{exception.entityLabel}</p>
                  <span className="text-xs text-[#8aa0a8]">
                    {exception.agentStatus === "ready_for_review"
                      ? "Review"
                      : exception.agentStatus === "saving_draft"
                        ? "Saving"
                        : exception.agentStatus === "completed"
                          ? "Saved"
                          : exception.agentStatus === "failed"
                            ? "Failed"
                            : "Drafting"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-[#8aa0a8]">
                  {oneLine(exception.deliverable?.subject || exception.title)}
                </p>
              </button>
            ))}
        {view === "priority" && ranked.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#8aa0a8]">The priority queue is clear.</p>
        ) : null}
        {view === "review" && rankedReview.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#8aa0a8]">
            Nothing is waiting for review. Approve an action to start a draft.
          </p>
        ) : null}
      </div>

      <div
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${
          drawerOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button
          type="button"
          aria-label="Close execution drawer"
          className="absolute inset-0 bg-black/45"
          onClick={closeDrawer}
        />
        <aside
          className={`absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-white/10 bg-[#0c1115] shadow-[-24px_0_60px_rgba(0,0,0,0.35)] transition-transform duration-300 ${
            drawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="focus-drawer-title"
        >
          <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
            <p className="studio-kicker">Execution</p>
            <button
              type="button"
              className="rounded-full px-3 py-1.5 text-sm text-[#9bb0b6] hover:text-white"
              onClick={closeDrawer}
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-7 md:px-8">
            {selectedException ? (
              <>
                <p className="text-sm text-[#8aa0a8]">{selectedException.entityLabel}</p>
                <h2 id="focus-drawer-title" className="mt-2 font-serif text-3xl leading-tight">
                  {selectedException.title}
                </h2>
                <p className="mt-5 text-sm text-[#8aa0a8]">Why now</p>
                <p className="mt-1 text-[15px] leading-7 text-[#c5d2d6]">
                  {twoSentences(selectedException.why)}
                </p>

                {selectedPriorityScore ? (
                  <div className="mt-5">
                    <button
                      type="button"
                      className="text-sm text-[#8aa0a8] hover:text-white"
                      onClick={() => setScoreOpen((value) => !value)}
                    >
                      {scoreOpen ? "Hide score breakdown" : "Score breakdown"}
                    </button>
                    {scoreOpen ? <ScoreWaterfall priority={selectedPriorityScore} /> : null}
                  </div>
                ) : null}

                {showDraft ? (
                  <DraftReviewCard
                    key={selectedException.id}
                    exception={selectedException}
                    onExceptionUpdate={replaceException}
                  />
                ) : (
                  <div className="mt-8">
                    <label className="block text-sm text-[#9bb0b6]">
                      Note
                      <textarea
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Optional"
                        className="mt-2 min-h-20 w-full rounded-xl border border-white/10 bg-[#090d10] p-3 text-white"
                      />
                    </label>
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <button
                        className="btn btn-teal"
                        type="button"
                        onClick={() => void decide("approve")}
                      >
                        Approve & Draft
                      </button>
                      <button
                        className="rounded-full px-3 py-2 text-sm text-[#8aa0a8] hover:text-white"
                        type="button"
                        onClick={() => void decide("defer")}
                      >
                        Skip
                      </button>
                      <button
                        className="rounded-full px-3 py-2 text-sm text-[#8aa0a8] hover:text-[#ffb4b4]"
                        type="button"
                        onClick={() => void decide("reject")}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
                {message ? <p className="mt-4 text-sm text-[#d4af6a]">{message}</p> : null}
              </>
            ) : (
              <p className="text-sm text-[#8aa0a8]">Select an action to begin.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function ScoreWaterfall({ priority }: { priority: PriorityBreakdown }) {
  return (
    <div className="mt-3 rounded-2xl border border-white/8 p-4">
      <div className="space-y-3">
        {priority.factors.map((factor) => (
          <div key={factor.key}>
            <div className="flex justify-between gap-3 text-xs text-[#8aa0a8]">
              <span>
                {factor.key === "demandRadar"
                  ? `Market Signal: +${factor.points} pts${factor.detail ? ` · ${factor.detail}` : ""}`
                  : factor.label}
              </span>
              <span className="studio-mono whitespace-nowrap">
                {factor.raw} × {factor.weight}% = {factor.points}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-1.5 rounded-full bg-white/25"
                style={{ width: `${Math.min(100, factor.raw)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="studio-mono mt-3 text-sm text-[#8aa0a8]">
        {priority.bucket} · {priority.score.toFixed(1)}
      </p>
    </div>
  );
}
