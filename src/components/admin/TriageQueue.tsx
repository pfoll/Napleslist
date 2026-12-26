"use client";

import { useEffect, useMemo, useState } from "react";
import { AgentBadge } from "@/components/admin/AgentBadge";
import { CopyStripeCheckoutLinks } from "@/components/admin/CopyStripeCheckoutLinks";
import {
  BUCKET_LABELS,
  DEFAULT_WEIGHTS,
  FACTOR_LABELS,
  normalizeWeights,
  rankExceptions,
} from "@/lib/triage-scoring";
import type { DemandRadarSignal, MarketSignalContext } from "@/lib/demand-radar";
import type {
  AutonomyReadiness,
  ExceptionItem,
  ExceptionType,
  PriorityBreakdown,
  ScoringWeights,
  TriageBucket,
  TriageDecision,
} from "@/lib/types";

const TYPE_LABELS: Record<ExceptionType, string> = {
  "data-license": "Data & License Verification",
  "founding-pitch": "High-Value Founding Pitch Ready",
  reputation: "Reputation & Quality Gate",
  editorial: "Editorial & Newsletter Sign-Off",
  renewal: "Renewal & Churn Risk",
};

const RAIL: Record<TriageBucket, string> = {
  P0: "rail-p0",
  P1: "rail-p1",
  P2: "rail-p2",
  P3: "rail-p3",
};

type Telemetry = {
  mrr: number;
  goalMonthly: number;
  openExceptions: number;
  autoResolvedPct: number;
  decisionCount: number;
  approveCount: number;
  learnedRules: number;
  preferredCount: number;
  anchorCount: number;
};

export function TriageQueue({
  exceptions,
  telemetry,
  initialWeights,
  autonomyByType,
  market,
  topOpportunities,
}: {
  exceptions: ExceptionItem[];
  telemetry: Telemetry;
  initialWeights: ScoringWeights;
  autonomyByType: Partial<Record<ExceptionType, AutonomyReadiness>>;
  market: MarketSignalContext;
  topOpportunities: DemandRadarSignal[];
}) {
  const [type, setType] = useState<ExceptionType | "all">("all");
  const [bucket, setBucket] = useState<TriageBucket | "all">("all");
  const [weights, setWeights] = useState<ScoringWeights>(initialWeights);
  const [tuneOpen, setTuneOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [reason, setReason] = useState("");
  const [ruleText, setRuleText] = useState("");
  const [promote, setPromote] = useState(false);
  const [message, setMessage] = useState("");
  const [items, setItems] = useState(exceptions);
  const [decisionCount, setDecisionCount] = useState(telemetry.decisionCount);
  const [approveCount, setApproveCount] = useState(telemetry.approveCount);
  const [learnedRules, setLearnedRules] = useState(telemetry.learnedRules);

  const ruleReadyByType = useMemo(() => {
    return Object.fromEntries(
      Object.entries(autonomyByType).map(([key, value]) => [key, Boolean(value?.ready)]),
    ) as Partial<Record<ExceptionType, boolean>>;
  }, [autonomyByType]);

  const open = items.filter((item) => item.status === "open");
  const liveAgent = items.filter(
    (item) => item.agentStatus && item.agentStatus !== "idle",
  );
  const ranked = useMemo(
    () => rankExceptions(open, weights, ruleReadyByType, market),
    [open, weights, ruleReadyByType, market],
  );
  const visible = ranked.filter(({ exception, priority }) => {
    if (type !== "all" && exception.type !== type) return false;
    if (bucket !== "all" && priority.bucket !== bucket) return false;
    return true;
  });
  const [selectedId, setSelectedId] = useState(visible[0]?.exception.id ?? ranked[0]?.exception.id);
  const selected = ranked.find((item) => item.exception.id === selectedId) ?? visible[0] ?? ranked[0];

  const batches = useMemo(() => {
    return (Object.keys(TYPE_LABELS) as ExceptionType[]).map((key) => {
      const items = ranked.filter((item) => item.exception.type === key);
      return {
        key,
        label: TYPE_LABELS[key],
        count: items.length,
        impact: items.reduce((sum, item) => sum + item.exception.revenueImpact, 0),
      };
    });
  }, [ranked]);

  const distribution = useMemo(() => {
    const counts = { P0: 0, P1: 0, P2: 0, P3: 0 };
    for (const item of ranked) counts[item.priority.bucket] += 1;
    return counts;
  }, [ranked]);

  function updateWeight(key: keyof ScoringWeights, value: number) {
    setWeights((current) => normalizeWeights({ ...current, [key]: value }));
  }

  async function saveWeights() {
    const response = await fetch("/api/weights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(weights),
    });
    setSaveMessage(response.ok ? "Weights saved to agent rules." : "Could not save weights.");
  }

  async function decide(decision: TriageDecision) {
    if (!selected) return;
    const response = await fetch("/api/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exceptionId: selected.exception.id,
        patrickDecision: decision,
        reason: reason || `${decision} from triage queue`,
        promotedToRule: promote,
        ruleText: promote ? ruleText : undefined,
      }),
    });
    if (response.ok) {
      const data = (await response.json()) as { exception?: ExceptionItem };
      if (data.exception) {
        setItems((current) =>
          current.map((item) => (item.id === data.exception?.id ? { ...item, ...data.exception } : item)),
        );
      }
      setDecisionCount((count) => count + 1);
      if (decision === "approve") setApproveCount((count) => count + 1);
      if (promote && ruleText) setLearnedRules((count) => count + 1);
      const dispatched =
        decision === "approve" || decision === "reject"
          ? data.exception?.agentSummary || "Sent to Grok Bot · Working"
          : `Recorded ${decision}.`;
      setMessage(dispatched);
    } else {
      setMessage("Could not record that decision.");
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const index = visible.findIndex((item) => item.exception.id === selected?.exception.id);
      if (event.key === "j" || event.key === "J") {
        const next = visible[Math.min(visible.length - 1, index + 1)];
        if (next) setSelectedId(next.exception.id);
      }
      if (event.key === "k" || event.key === "K") {
        const prev = visible[Math.max(0, index - 1)];
        if (prev) setSelectedId(prev.exception.id);
      }
      if (event.key === "a" || event.key === "A") void decide("approve");
      if (event.key === "d" || event.key === "D") void decide("defer");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pacing = Math.min(100, Math.round((telemetry.mrr / telemetry.goalMonthly) * 100));
  const autoResolvedPct = decisionCount ? Math.round((approveCount / decisionCount) * 100) : 0;
  const autonomy = selected ? autonomyByType[selected.exception.type] : undefined;

  return (
    <div className="space-y-5">
      <section className="grid gap-3 md:grid-cols-4">
        <div className="studio-panel p-4">
          <p className="studio-kicker">Pacing to $4,000 / 2 weeks</p>
          <p className="studio-mono mt-2 text-2xl font-semibold">
            ${telemetry.mrr.toLocaleString()} / ${telemetry.goalMonthly.toLocaleString()}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/40">
            <div className="flex h-full">
              <div className="bg-[#d4af6a]" style={{ width: `${Math.min(100, telemetry.anchorCount * 8)}%` }} />
              <div className="bg-[#2a9d8f]" style={{ width: `${Math.min(100, telemetry.preferredCount * 4)}%` }} />
              <div className="bg-[#0e5664]" style={{ width: `${pacing}%` }} />
            </div>
          </div>
          <p className="mt-2 text-xs text-[#8aa0a8]">
            {telemetry.anchorCount} Anchor · {telemetry.preferredCount} Preferred showcase seats
          </p>
        </div>
        <div className="studio-panel p-4">
          <p className="studio-kicker">Open Exceptions</p>
          <p className="studio-mono mt-2 text-2xl font-semibold">{open.length}</p>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-black/40">
            <div className="bg-[#ff5c5c]" style={{ width: `${(distribution.P0 / Math.max(1, ranked.length)) * 100}%` }} />
            <div className="bg-[#d4af6a]" style={{ width: `${(distribution.P1 / Math.max(1, ranked.length)) * 100}%` }} />
            <div className="bg-[#2a9d8f]" style={{ width: `${(distribution.P2 / Math.max(1, ranked.length)) * 100}%` }} />
            <div className="bg-[#64748b]" style={{ width: `${(distribution.P3 / Math.max(1, ranked.length)) * 100}%` }} />
          </div>
          <p className="studio-mono mt-2 text-xs text-[#8aa0a8]">
            P0 {distribution.P0} · P1 {distribution.P1} · P2 {distribution.P2} · P3 {distribution.P3}
          </p>
        </div>
        <div className="studio-panel flex items-center gap-4 p-4">
          <Ring value={autoResolvedPct} />
          <div>
            <p className="studio-kicker">Auto-Resolved by Agent</p>
            <p className="studio-mono mt-2 text-2xl font-semibold">{autoResolvedPct}%</p>
          </div>
        </div>
        <div className="studio-panel p-4">
          <p className="studio-kicker">Learned Decision Rules</p>
          <p className="studio-mono mt-2 text-2xl font-semibold">{learnedRules}</p>
          <p className="mt-2 text-xs text-[#8aa0a8]">Standing rules Grok Bot can inherit</p>
        </div>
      </section>

      <section className="studio-panel p-4">
        <p className="studio-kicker">Market Intelligence Driving Priority</p>
        {topOpportunities.length ? (
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {topOpportunities.map((item, index) => (
              <div key={item.category} className="rounded-xl border border-white/10 p-3">
                <p className="text-xs text-[#8aa0a8]">#{index + 1} mismatch</p>
                <p className="mt-1 font-medium">{item.category}</p>
                <p className="studio-mono mt-2 text-sm text-[#d4af6a]">
                  Mismatch {Math.round(item.mismatchScore)} · ${Math.round(item.monthlyCommercialSearchValue).toLocaleString()}/mo
                </p>
                <p className="mt-1 text-xs text-[#8aa0a8]">{item.monetizationPlay}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-[#8aa0a8]">
            Upload the private Demand Radar matrix to let Naples market mismatch steer this queue.
          </p>
        )}
      </section>

      <section className="studio-panel p-4">
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          onClick={() => setTuneOpen((value) => !value)}
        >
          <span>
            <span className="studio-kicker">Tune Scoring Weights</span>
            <span className="mt-1 block text-sm text-[#8aa0a8]">
              Seven factors, normalized to 100%. Live re-rank as you move a slider.
            </span>
          </span>
          <span className="text-sm text-[#d4af6a]">{tuneOpen ? "Hide" : "Show"}</span>
        </button>
        {tuneOpen ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(Object.keys(FACTOR_LABELS) as (keyof ScoringWeights)[]).map((key) => (
              <label key={key} className="text-sm">
                <span className="flex justify-between">
                  <span>{FACTOR_LABELS[key]}</span>
                  <span className="studio-mono text-[#d4af6a]">{weights[key].toFixed(1)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={weights[key]}
                  onChange={(event) => updateWeight(key, Number(event.target.value))}
                  className="mt-2 w-full"
                />
              </label>
            ))}
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <button className="btn btn-teal" type="button" onClick={saveWeights}>
                Save Weights to Agent Rules
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => setWeights({ ...DEFAULT_WEIGHTS })}
              >
                Reset to Defaults
              </button>
              {saveMessage ? <p className="self-center text-sm text-[#d4af6a]">{saveMessage}</p> : null}
            </div>
          </div>
        ) : null}
      </section>

      {liveAgent.length ? (
        <section className="studio-panel p-4">
          <p className="studio-kicker">Grok Bot execution</p>
          <ul className="mt-3 space-y-2">
            {liveAgent.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{item.title}</span>
                <AgentBadge status={item.agentStatus} summary={item.agentSummary} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(["all", "P0", "P1", "P2", "P3"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setBucket(item)}
            className={`rounded-full px-3 py-1 text-sm ${bucket === item ? "bg-[#0e5664]" : "border border-white/10"}`}
          >
            {item === "all" ? "All buckets" : BUCKET_LABELS[item]}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <aside className="studio-panel p-4">
          <p className="studio-kicker">Exception batches</p>
          <button
            type="button"
            onClick={() => setType("all")}
            className={`mt-3 w-full rounded-xl px-3 py-2 text-left text-sm ${type === "all" ? "bg-[#0e5664]" : "bg-transparent"}`}
          >
            All open · {open.length}
          </button>
          {batches.map((batch) => (
            <button
              key={batch.key}
              type="button"
              onClick={() => setType(batch.key)}
              className={`mt-2 w-full rounded-xl px-3 py-2 text-left text-sm ${type === batch.key ? "bg-[#0e5664]" : "border border-white/10"}`}
            >
              <div>{batch.label}</div>
              <div className="studio-mono text-xs text-[#8aa0a8]">
                {batch.count} open · ${batch.impact} impact
              </div>
            </button>
          ))}
        </aside>

        <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-3">
            {visible.map(({ exception, priority }) => {
              const active = selected?.exception.id === exception.id;
              return (
                <button
                  key={exception.id}
                  type="button"
                  onClick={() => setSelectedId(exception.id)}
                  className={`studio-panel w-full p-4 text-left ${RAIL[priority.bucket]} ${active ? "selected-glow" : "hover:border-white/14"}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="studio-kicker">{TYPE_LABELS[exception.type]}</p>
                    <BucketPill bucket={priority.bucket} score={priority.score} />
                  </div>
                  <h2 className="mt-1 text-lg font-semibold">{exception.title}</h2>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full border border-white/10 px-2 py-1 text-[#d4af6a]">
                      {priority.reasonCode}
                    </span>
                    {exception.revenueImpact ? (
                      <span className="studio-mono rounded-full border border-white/10 px-2 py-1">
                        ${exception.revenueImpact}
                      </span>
                    ) : null}
                    <span className="text-[#8aa0a8]">{exception.entityLabel}</span>
                  </div>
                </button>
              );
            })}
            {visible.length === 0 ? (
              <div className="studio-panel p-6 text-[#8aa0a8]">No open exceptions in this batch.</div>
            ) : null}
          </div>

          {selected ? (
            <article className="studio-panel p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="studio-kicker">Detail inspector</p>
                  <h2 className="mt-2 font-serif text-3xl">{selected.exception.title}</h2>
                </div>
                <BucketPill bucket={selected.priority.bucket} score={selected.priority.score} />
              </div>
              <div className="mt-3">
                <AgentBadge status={selected.exception.agentStatus} summary={selected.exception.agentSummary} />
              </div>
              <p className="mt-3 text-sm text-[#d4af6a]">{selected.priority.reasonCode}</p>
              <ScoreWaterfall priority={selected.priority} />
              {autonomy ? (
                <div className="mt-4 flex items-center gap-4 rounded-xl border border-white/10 p-3">
                  <Ring value={Math.round((autonomy.consistentDecisions / autonomy.threshold) * 100)} />
                  <div>
                    <p className="studio-kicker">Autonomy readiness</p>
                    <p className="mt-1 text-sm">{autonomy.label}</p>
                  </div>
                </div>
              ) : null}
              <p className="mt-4 text-sm text-[#d4af6a]">Why it surfaced</p>
              <p className="mt-1">{selected.exception.why}</p>
              <p className="mt-4 text-sm text-[#8aa0a8]">
                Confidence {(selected.exception.confidence * 100).toFixed(0)}% · {selected.exception.impact}
              </p>
              <div className="mt-4">
                <p className="text-sm text-[#d4af6a]">Evidence</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {selected.exception.evidence.map((link) => (
                    <li key={link.href}>
                      <a href={link.href} className="text-[#7ec8d4] underline">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-4 text-sm text-[#d4af6a]">Recommended action</p>
              <p className="mt-1">{selected.exception.recommendation}</p>
              <CopyStripeCheckoutLinks compact />
              <label className="mt-5 block text-sm">
                Decision note
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="mt-2 min-h-20 w-full rounded-xl border border-white/10 bg-[#090d10] p-3 text-white"
                />
              </label>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={promote} onChange={(event) => setPromote(event.target.checked)} />
                Save as Standing Rule for Agents
              </label>
              {promote ? (
                <input
                  value={ruleText}
                  onChange={(event) => setRuleText(event.target.value)}
                  placeholder="Always hold Preferred eligibility if public rating < 4.0"
                  className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#090d10] px-3 text-white"
                />
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn btn-teal" type="button" onClick={() => decide("approve")}>Approve & Execute</button>
                <button className="btn btn-gold" type="button" onClick={() => decide("modify")}>Modify</button>
                <button className="btn btn-ghost" type="button" onClick={() => decide("defer")}>Defer</button>
                <button className="btn btn-coral" type="button" onClick={() => decide("reject")}>Reject</button>
              </div>
              <p className="studio-mono mt-4 text-xs text-[#8aa0a8]">
                J / K move · A approve · D defer
              </p>
              {message ? <p className="mt-3 text-sm text-[#d4af6a]">{message}</p> : null}
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ScoreWaterfall({ priority }: { priority: PriorityBreakdown }) {
  return (
    <div className="mt-4 rounded-xl border border-white/10 p-4">
      <p className="studio-kicker">Score breakdown</p>
      <div className="mt-3 space-y-3">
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
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-[#0e5664] to-[#d4af6a] transition-all duration-300"
                style={{ width: `${Math.min(100, factor.raw)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="studio-mono mt-3 text-sm text-[#8aa0a8]">
        Weighted {priority.weightedScore} × {priority.multiplier} = {priority.multipliedScore}
      </p>
      {priority.floorReason ? (
        <p className="mt-2 inline-flex rounded-full border border-[#d4af6a]/40 px-3 py-1 text-sm text-[#d4af6a]">
          {priority.floorReason}
        </p>
      ) : null}
      <p className="studio-mono mt-3 text-xl font-semibold">Priority Score {priority.score.toFixed(1)}</p>
    </div>
  );
}

function BucketPill({ bucket, score }: { bucket: TriageBucket; score: number }) {
  const color =
    bucket === "P0"
      ? "bg-[#ff5c5c] text-white"
      : bucket === "P1"
        ? "bg-[#d4af6a] text-[#1f2a2e]"
        : bucket === "P2"
          ? "bg-[#2a9d8f] text-white"
          : "bg-[#64748b] text-white";
  return (
    <span className={`studio-mono whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${color}`}>
      {bucket} · {score.toFixed(1)}
    </span>
  );
}

function Ring({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className="grid h-14 w-14 place-items-center rounded-full"
      style={{
        background: `conic-gradient(#d4af6a ${clamped}%, rgba(255,255,255,0.08) 0)`,
      }}
    >
      <div className="grid h-10 w-10 place-items-center rounded-full bg-[#0f151a] text-[11px] studio-mono">
        {clamped}
      </div>
    </div>
  );
}
