"use client";

import { useMemo, useState } from "react";
import {
  BUCKET_LABELS,
  DEFAULT_WEIGHTS,
  FACTOR_LABELS,
  normalizeWeights,
  rankExceptions,
} from "@/lib/triage-scoring";
import type {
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

type Telemetry = {
  mrr: number;
  goalMonthly: number;
  openExceptions: number;
  autoResolvedPct: number;
  learnedRules: number;
};

export function TriageQueue({
  exceptions,
  telemetry,
  initialWeights,
  ruleReadyByType,
}: {
  exceptions: ExceptionItem[];
  telemetry: Telemetry;
  initialWeights: ScoringWeights;
  ruleReadyByType: Partial<Record<ExceptionType, boolean>>;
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

  const open = exceptions.filter((item) => item.status === "open");
  const ranked = useMemo(
    () => rankExceptions(open, weights, ruleReadyByType),
    [open, weights, ruleReadyByType],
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

  function updateWeight(key: keyof ScoringWeights, value: number) {
    setWeights((current) => normalizeWeights({ ...current, [key]: value }));
  }

  async function saveWeights() {
    const response = await fetch("/api/weights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(weights),
    });
    setSaveMessage(response.ok ? "Weights saved for Studio and Grok Bot." : "Could not save weights.");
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
      setMessage(`Recorded ${decision}.`);
      window.location.reload();
    } else {
      setMessage("Could not record that decision.");
    }
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-3 md:grid-cols-4">
        <TelemetryCard label="Pacing to $4,000 / 2 weeks" value={`$${telemetry.mrr.toLocaleString()} / $${telemetry.goalMonthly.toLocaleString()}`} />
        <TelemetryCard label="Open Exceptions" value={String(telemetry.openExceptions)} />
        <TelemetryCard label="Auto-Resolved by Agent" value={`${telemetry.autoResolvedPct}%`} />
        <TelemetryCard label="Learned Decision Rules" value={String(telemetry.learnedRules)} />
      </section>

      <section className="studio-panel p-4">
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          onClick={() => setTuneOpen((value) => !value)}
        >
          <span>
            <span className="studio-kicker">Tune Scoring Weights</span>
            <span className="mt-1 block text-sm text-[#9bb0b6]">
              Six factors, normalized to 100%. Live re-rank as you move a slider.
            </span>
          </span>
          <span className="text-sm text-[#C5A059]">{tuneOpen ? "Hide" : "Show"}</span>
        </button>
        {tuneOpen ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {(Object.keys(FACTOR_LABELS) as (keyof ScoringWeights)[]).map((key) => (
              <label key={key} className="text-sm">
                <span className="flex justify-between">
                  <span>{FACTOR_LABELS[key]}</span>
                  <span>{weights[key].toFixed(1)}%</span>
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
                Save weights
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => setWeights({ ...DEFAULT_WEIGHTS })}
              >
                Reset defaults
              </button>
              {saveMessage ? <p className="self-center text-sm text-[#C5A059]">{saveMessage}</p> : null}
            </div>
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap gap-2">
        {(["all", "P0", "P1", "P2", "P3"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setBucket(item)}
            className={`rounded-full px-3 py-1 text-sm ${bucket === item ? "bg-[#0E5664]" : "border border-[#2a353a]"}`}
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
            className={`mt-3 w-full rounded-lg px-3 py-2 text-left text-sm ${type === "all" ? "bg-[#0E5664]" : "bg-transparent"}`}
          >
            All open · {open.length}
          </button>
          {batches.map((batch) => (
            <button
              key={batch.key}
              type="button"
              onClick={() => setType(batch.key)}
              className={`mt-2 w-full rounded-lg px-3 py-2 text-left text-sm ${type === batch.key ? "bg-[#0E5664]" : "border border-[#2a353a]"}`}
            >
              <div>{batch.label}</div>
              <div className="text-xs text-[#9bb0b6]">
                {batch.count} open · ${batch.impact} impact
              </div>
            </button>
          ))}
        </aside>

        <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-3">
            {visible.map(({ exception, priority }) => (
              <button
                key={exception.id}
                type="button"
                onClick={() => setSelectedId(exception.id)}
                className={`studio-panel w-full p-4 text-left ${selected?.exception.id === exception.id ? "border-[#C5A059]" : ""}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="studio-kicker">{TYPE_LABELS[exception.type]}</p>
                  <BucketPill bucket={priority.bucket} score={priority.score} />
                </div>
                <h2 className="mt-1 text-lg font-semibold">{exception.title}</h2>
                <p className="mt-2 text-sm text-[#9bb0b6]">
                  {exception.entityLabel} · {priority.reasonCode}
                </p>
              </button>
            ))}
            {visible.length === 0 ? (
              <div className="studio-panel p-6 text-[#9bb0b6]">No open exceptions in this batch.</div>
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
              <p className="mt-3 text-sm text-[#C5A059]">{selected.priority.reasonCode}</p>
              <ScoreWaterfall priority={selected.priority} />
              <p className="mt-4 text-sm text-[#C5A059]">Why it surfaced</p>
              <p className="mt-1">{selected.exception.why}</p>
              <p className="mt-4 text-sm text-[#9bb0b6]">
                Confidence {(selected.exception.confidence * 100).toFixed(0)}% · {selected.exception.impact}
              </p>
              <div className="mt-4">
                <p className="text-sm text-[#C5A059]">Evidence</p>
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
              <p className="mt-4 text-sm text-[#C5A059]">Recommended action</p>
              <p className="mt-1">{selected.exception.recommendation}</p>
              <label className="mt-5 block text-sm">
                Decision note
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="mt-2 min-h-20 w-full rounded-lg border border-[#2a353a] bg-[#12181b] p-3 text-white"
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
                  className="mt-2 min-h-12 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
                />
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn btn-teal" type="button" onClick={() => decide("approve")}>Approve & Execute</button>
                <button className="btn btn-gold" type="button" onClick={() => decide("modify")}>Modify</button>
                <button className="btn btn-ghost" type="button" onClick={() => decide("defer")}>Defer</button>
                <button className="btn btn-coral" type="button" onClick={() => decide("reject")}>Reject</button>
              </div>
              {message ? <p className="mt-3 text-sm text-[#C5A059]">{message}</p> : null}
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ScoreWaterfall({ priority }: { priority: PriorityBreakdown }) {
  return (
    <div className="mt-4 rounded-lg border border-[#2a353a] p-3">
      <p className="studio-kicker">Score breakdown</p>
      <div className="mt-3 space-y-2">
        {priority.factors.map((factor) => (
          <div key={factor.key}>
            <div className="flex justify-between text-xs text-[#9bb0b6]">
              <span>{factor.label}</span>
              <span>
                {factor.raw} × {factor.weight}% = {factor.points}
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-[#12181b]">
              <div
                className="h-2 rounded-full bg-[#0E5664]"
                style={{ width: `${Math.min(100, factor.points * 3.2)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-[#9bb0b6]">
        Weighted {priority.weightedScore} × {priority.multiplier} = {priority.multipliedScore}
        {priority.floorApplied != null ? ` · floor ${priority.floorApplied}` : ""}
      </p>
      {priority.floorReason ? <p className="mt-1 text-sm text-[#C5A059]">{priority.floorReason}</p> : null}
      <p className="mt-2 text-lg font-semibold">Priority Score {priority.score}</p>
    </div>
  );
}

function BucketPill({ bucket, score }: { bucket: TriageBucket; score: number }) {
  const color =
    bucket === "P0"
      ? "bg-[#FF6B6B] text-white"
      : bucket === "P1"
        ? "bg-[#C5A059] text-[#1F2A2E]"
        : bucket === "P2"
          ? "bg-[#0E5664] text-white"
          : "bg-[#2a353a] text-[#d5e0e3]";
  return (
    <span className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${color}`}>
      {bucket} · {score}
    </span>
  );
}

function TelemetryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="studio-panel p-4">
      <p className="studio-kicker">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}
