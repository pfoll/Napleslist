"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DraftReviewCard,
  isAgentWorkInFlight,
} from "@/components/admin/AgentWorkDrawer";
import { DecisionMakerCard } from "@/components/admin/DecisionMakerCard";
import { useDecisionMakers } from "@/components/admin/DecisionMakersProvider";
import {
  flattenGroupedQueue,
  groupPriorityQueue,
} from "@/lib/queue-groups";
import {
  resolveVendorDrawerOutreach,
  type OutreachDraftSource,
} from "@/lib/drawer-outreach";
import { isReadyForReviewItem } from "@/lib/queue-review";
import {
  resolveFoundingWhyNow,
  resolveReadyForReviewTrade,
} from "@/lib/ready-for-review-trade";
import { rankExceptions } from "@/lib/triage-scoring";
import { humanizeExceptionTypeSlugsInCopy } from "@/lib/exception-type-label";
import {
  humanizeStageSlugsInCopy,
  vendorStageLabel,
} from "@/lib/vendor-stage-filter";
import type { MarketSignalContext } from "@/lib/demand-radar";
import type {
  AutonomyReadiness,
  ExceptionItem,
  ExceptionType,
  PriorityBreakdown,
  ScoringWeights,
  TriageDecision,
  Vendor,
} from "@/lib/types";

type Telemetry = {
  mrr: number;
  goalBiweekly: number;
  openExceptions: number;
};

export type QueueView = "priority" | "review";

function sentenceParts(text: string | null | undefined) {
  const source = String(text ?? "").trim();
  if (!source) return [];
  return (source.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [source])
    .map((part) => part.trim())
    .filter(Boolean);
}

function readableOperatorCopy(text: string | null | undefined) {
  return humanizeExceptionTypeSlugsInCopy(humanizeStageSlugsInCopy(text));
}

function oneLine(text: string | null | undefined) {
  const sentence = sentenceParts(readableOperatorCopy(text))[0] ?? "";
  return sentence.length > 110 ? `${sentence.slice(0, 107).trim()}...` : sentence;
}

function twoSentences(text: string | null | undefined) {
  return sentenceParts(readableOperatorCopy(text)).slice(0, 2).join(" ");
}

function decisionToast(decision: TriageDecision) {
  if (decision === "approve") return "Sent to Grok Bot · added to Ready for Review";
  if (decision === "defer") return "Skipped · removed from Priority Queue";
  if (decision === "reject") return "Rejected · removed from Priority Queue";
  return "Decision recorded";
}

const NO_DRAFT_SOURCES: OutreachDraftSource[] = [];

export function TriageQueue({
  exceptions,
  hiddenDraftSources = NO_DRAFT_SOURCES,
  telemetry,
  initialWeights,
  autonomyByType,
  market,
  vendors = [],
  queueView,
  onQueueViewChange,
  openDraftId = null,
  onOpenDraftHandled,
  reviewCountHint = 0,
}: {
  exceptions: ExceptionItem[];
  /** Drafts on exceptions hidden from Focus, so both drawers pick the same one. */
  hiddenDraftSources?: OutreachDraftSource[];
  telemetry: Telemetry;
  initialWeights: ScoringWeights;
  autonomyByType: Partial<Record<ExceptionType, AutonomyReadiness>>;
  market: MarketSignalContext;
  vendors?: Vendor[];
  queueView?: QueueView;
  onQueueViewChange?: (view: QueueView) => void;
  openDraftId?: string | null;
  onOpenDraftHandled?: () => void;
  reviewCountHint?: number;
}) {
  const [internalView, setInternalView] = useState<QueueView>("priority");
  const view = queueView ?? internalView;
  function setView(next: QueueView) {
    onQueueViewChange?.(next);
    if (queueView === undefined) setInternalView(next);
  }
  const { forVendor } = useDecisionMakers();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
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
  const reviewItems = items.filter(isReadyForReviewItem);
  const ranked = useMemo(
    () => rankExceptions(open, initialWeights, ruleReadyByType, market),
    [open, initialWeights, ruleReadyByType, market],
  );
  const grouped = useMemo(() => groupPriorityQueue(ranked, query), [ranked, query]);
  const visiblePriority = useMemo(() => flattenGroupedQueue(grouped), [grouped]);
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
  const selectedVendor = selectedException
    ? vendors.find((item) => item.id === selectedException.entityId) ?? null
    : null;
  const selectedOutreach = useMemo(() => {
    if (!selectedVendor) return null;
    const liveIds = new Set(items.map((item) => item.id));
    return resolveVendorDrawerOutreach(selectedVendor, forVendor(selectedVendor), [
      ...items,
      ...hiddenDraftSources.filter((source) => !liveIds.has(source.id)),
    ]);
  }, [selectedVendor, items, hiddenDraftSources, forVendor]);
  const selectedPriorityScore = selectedException
    ? rankExceptions([selectedException], initialWeights, ruleReadyByType, market)[0]
        ?.priority
    : undefined;

  const polling = reviewItems.some((item) => isAgentWorkInFlight(item.agentStatus));
  const reviewCount = rankedReview.length;

  function closeDrawer() {
    setDrawerOpen(false);
    setScoreOpen(false);
    setMessage("");
  }

  function showToast(text: string) {
    setToast(text);
  }

  function openItem(id: string) {
    setSelectedId(id);
    setDrawerOpen(true);
    setScoreOpen(false);
    setReason("");
    setMessage("");
  }

  useEffect(() => {
    if (!openDraftId) return;
    onQueueViewChange?.("review");
    if (queueView === undefined) setInternalView("review");
    openItem(openDraftId);
    onOpenDraftHandled?.();
    // Intentionally keyed only to openDraftId so parent CTA opens once per request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openDraftId]);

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

  useEffect(() => {
    function onCloseDrawers() {
      closeDrawer();
    }
    window.addEventListener("studio:close-drawers", onCloseDrawers);
    return () => window.removeEventListener("studio:close-drawers", onCloseDrawers);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
      setView("priority");
      closeDrawer();
      showToast(decisionToast(decision));
    } else {
      setMessage("Could not record that decision.");
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" && drawerOpen) {
        closeDrawer();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const list =
        view === "review"
          ? rankedReview.map((item) => item.id)
          : visiblePriority.map((item) => item.exception.id);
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

  const focusSearchItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return [
      ...visiblePriority.map((row) => ({
        id: row.exception.id,
        label: row.exception.entityLabel,
        detail: row.exception.title,
        kind: "priority" as const,
      })),
      ...rankedReview
        .filter((item) =>
          `${item.entityLabel} ${item.title} ${item.deliverable?.subject ?? ""}`
            .toLowerCase()
            .includes(q),
        )
        .map((item) => ({
          id: item.id,
          label: item.entityLabel,
          detail: item.deliverable?.subject || item.title,
          kind: "review" as const,
        })),
    ];
  }, [query, visiblePriority, rankedReview]);

  return (
    <div className="w-full space-y-6" data-testid="focus-queue-section">
      <p className="studio-mono text-sm text-[var(--studio-muted)]">
        ${telemetry.mrr.toLocaleString("en-US")} / ${telemetry.goalBiweekly.toLocaleString("en-US")} biweekly
        <span className="mx-2 text-[var(--studio-line)]">·</span>
        {open.length} open action{open.length === 1 ? "" : "s"}
        {polling ? (
          <>
            <span className="mx-2 text-[var(--studio-line)]">·</span>
            <span className="text-[var(--studio-teal)]">Grok Bot working</span>
          </>
        ) : null}
      </p>

      <div
        id="priority-queue"
        data-testid="priority-queue"
        tabIndex={-1}
        className="w-full space-y-5 outline-none"
      >
      <div className="flex">
        <div className="inline-flex rounded-full border border-[var(--studio-line)] bg-white p-1">
          <button
            type="button"
            data-testid="priority-queue-tab"
            onClick={() => {
              setView("priority");
              closeDrawer();
            }}
            className={`rounded-full px-3 py-1.5 text-sm ${
              view === "priority"
                ? "bg-[var(--studio-teal)] text-white"
                : "text-[var(--studio-muted)]"
            }`}
            aria-pressed={view === "priority"}
          >
            Priority Queue
          </button>
          <button
            type="button"
            data-testid="ready-for-review-tab"
            onClick={() => {
              setView("review");
              closeDrawer();
            }}
            className={`rounded-full px-3 py-1.5 text-sm ${
              view === "review"
                ? "bg-[var(--studio-teal)] text-white"
                : "text-[var(--studio-muted)]"
            }`}
            aria-pressed={view === "review"}
          >
            Ready for Review ({reviewCount})
          </button>
        </div>
      </div>

      <label className="block">
        <span className="sr-only">Search Focus queue and drafts</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search actions and review drafts"
          data-testid="focus-search"
          className="min-h-10 w-full rounded-full border border-[var(--studio-line)] bg-white px-4 text-sm"
        />
      </label>
      {query.trim() && focusSearchItems.length > 0 ? (
        <ul className="studio-panel space-y-1 p-2" data-testid="focus-search-results">
          {focusSearchItems.slice(0, 8).map((item) => (
            <li key={`${item.kind}-${item.id}`}>
              <button
                type="button"
                className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(14,86,100,0.06)]"
                onClick={() => {
                  setView(item.kind === "review" ? "review" : "priority");
                  openItem(item.id);
                }}
              >
                <span className="block text-sm font-medium text-[var(--studio-ink)]">
                  {item.label}
                </span>
                <span className="text-xs text-[var(--studio-muted)]">
                  {item.kind === "review" ? "Draft" : "Action"} · {item.detail}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div
        className={`mt-5 ${
          view === "review"
            ? "studio-panel overflow-hidden border-[var(--nl-border)] bg-[#FFFFFF] shadow-[var(--nl-shadow-card)]"
            : "space-y-5"
        }`}
        data-testid={view === "review" ? "ready-for-review-card" : "priority-queue-card"}
      >
        {view === "priority"
          ? grouped.map((group) => (
              <section key={group.id} aria-labelledby={`queue-group-${group.id}`}>
                <div className="mb-1 flex items-center justify-between gap-3 px-4">
                  <h2
                    id={`queue-group-${group.id}`}
                    className="studio-kicker"
                  >
                    {group.label}
                  </h2>
                  <span className="studio-mono rounded-full border border-[var(--nl-border)] px-2 py-0.5 text-[11px] text-[var(--nl-ink-2)]">
                    {group.items.length}
                  </span>
                </div>
                <div className="space-y-1">
                  {group.items.map(({ exception, priority }) => (
                    <button
                      key={exception.id}
                      type="button"
                      data-testid="priority-queue-item"
                      onClick={() => openItem(exception.id)}
                      className="w-full rounded-2xl px-4 py-4 text-left hover:bg-[var(--nl-surface-subtle)]"
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-medium">{exception.entityLabel}</p>
                        <span className="studio-mono text-xs text-[var(--nl-ink-2)]">
                          {priority.bucket} · {priority.score.toFixed(0)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-6 text-[var(--nl-ink-2)]">{oneLine(
                        resolveFoundingWhyNow(
                          exception,
                          vendors.find((vendor) => vendor.id === exception.entityId),
                        ),
                      )}</p>
                    </button>
                  ))}
                </div>
              </section>
            ))
          : (
              <div data-testid="ready-for-review-list">
                {/* Mobile (<640px): Vendors-style stacked cards with a visible Open action. */}
                <div className="space-y-2 p-3 sm:hidden" data-testid="ready-for-review-card-list">
                  {rankedReview.map((exception) => {
                    const trade = resolveReadyForReviewTrade(exception, vendors);
                    const vendor = vendors.find((item) => item.id === exception.entityId);
                    const stageLabel = vendor
                      ? vendorStageLabel(vendor.pipelineStage)
                      : exception.type === "founding-pitch"
                        ? vendorStageLabel("founding-pitch")
                        : "In review";
                    const draftLabel =
                      exception.agentStatus === "ready_for_review"
                        ? "Draft ready"
                        : exception.agentStatus === "saving_draft"
                          ? "Saving"
                          : exception.agentStatus === "completed"
                            ? "Saved"
                            : exception.agentStatus === "failed"
                              ? "Failed"
                              : "Drafting";
                    return (
                      <article
                        key={exception.id}
                        className="rounded-[12px] border border-[var(--nl-border)] bg-white p-3.5"
                        data-testid="ready-for-review-item"
                        data-trade={trade}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-[var(--nl-ink)]">
                              {exception.entityLabel}
                            </p>
                            <p className="mt-0.5 text-[12px] text-[var(--nl-ink-2)]">{trade}</p>
                          </div>
                          <button
                            type="button"
                            className="shrink-0 text-[12.5px] font-semibold text-[var(--nl-teal)]"
                            data-testid="ready-for-review-open"
                            onClick={() => openItem(exception.id)}
                          >
                            Open →
                          </button>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span className="inline-flex rounded-full border border-[rgba(14,86,100,0.2)] bg-[rgba(14,86,100,0.06)] px-2 py-0.5 text-[11px] text-[var(--nl-teal)]">
                            {stageLabel}
                          </span>
                          <span className="inline-flex rounded-full border border-[var(--nl-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--nl-observed)]">
                            {draftLabel}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Desktop/tablet table. */}
                <div className="hidden divide-y divide-[#EFECE4] sm:block" data-testid="ready-for-review-table">
                  <div className="grid grid-cols-[minmax(180px,2fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_auto] gap-3 border-b border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-4 py-2.5">
                    <span className="studio-kicker">Vendor</span>
                    <span className="studio-kicker">Trade</span>
                    <span className="studio-kicker">Stage</span>
                    <span className="studio-kicker text-right">Draft</span>
                  </div>
                  {rankedReview.map((exception) => {
                    const trade = resolveReadyForReviewTrade(exception, vendors);
                    const vendor = vendors.find((item) => item.id === exception.entityId);
                    const stageLabel = vendor
                      ? vendorStageLabel(vendor.pipelineStage)
                      : exception.type === "founding-pitch"
                        ? vendorStageLabel("founding-pitch")
                        : "In review";
                    const draftLabel =
                      exception.agentStatus === "ready_for_review"
                        ? "Draft ready"
                        : exception.agentStatus === "saving_draft"
                          ? "Saving"
                          : exception.agentStatus === "completed"
                            ? "Saved"
                            : exception.agentStatus === "failed"
                              ? "Failed"
                              : "Drafting";
                    return (
                      <button
                        key={exception.id}
                        type="button"
                        data-testid="ready-for-review-item"
                        data-trade={trade}
                        onClick={() => openItem(exception.id)}
                        className="grid w-full grid-cols-[minmax(180px,2fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_auto] gap-3 px-4 py-3.5 text-left hover:bg-[var(--nl-surface-subtle)]"
                      >
                        <span className="min-w-0 truncate font-medium text-[var(--nl-ink)]">
                          {exception.entityLabel}
                        </span>
                        <span className="min-w-0">
                          <span className="inline-flex max-w-full truncate rounded-full border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--nl-ink-2)]">
                            {trade}
                          </span>
                        </span>
                        <span className="min-w-0">
                          <span className="inline-flex max-w-full truncate rounded-full border border-[rgba(14,86,100,0.2)] bg-[rgba(14,86,100,0.06)] px-2 py-0.5 text-[11px] text-[var(--nl-teal)]">
                            {stageLabel}
                          </span>
                        </span>
                        <span className="whitespace-nowrap text-right text-[12px] font-medium text-[var(--nl-observed)]">
                          {draftLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
        {view === "priority" && ranked.length === 0 ? (
          <div className="px-4 py-10 text-center" data-testid="priority-queue-empty">
            <p className="text-sm text-[var(--nl-ink-2)]">The priority queue is clear.</p>
            {reviewCountHint > 0 || reviewCount > 0 ? (
              <button
                type="button"
                className="mt-3 text-[13px] font-semibold text-[var(--nl-teal)]"
                onClick={() => {
                  setView("review");
                  const first = rankedReview[0]?.id;
                  if (first) openItem(first);
                }}
              >
                Review {(reviewCountHint || reviewCount)} founding draft
                {(reviewCountHint || reviewCount) === 1 ? "" : "s"}
              </button>
            ) : null}
          </div>
        ) : null}
        {view === "priority" && ranked.length > 0 && grouped.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--nl-ink-2)]">No actions match that search.</p>
        ) : null}
        {view === "review" && rankedReview.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--nl-ink-2)]">
            Nothing is waiting for review. Approve an action to start a draft.
          </p>
        ) : null}
      </div>
      </div>

      <div
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${
          drawerOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button
          type="button"
          aria-label="Close execution drawer"
          className="absolute inset-0 bg-[rgba(31,42,46,0.2)]"
          onClick={closeDrawer}
        />
        <aside
          className={`absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col border-l border-[var(--nl-border)] bg-[var(--nl-surface)] shadow-[var(--nl-shadow-drawer)] transition-transform duration-300 ${
            drawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="focus-drawer-title"
          data-testid="focus-work-drawer"
        >
          <div className="flex items-center justify-between border-b border-[var(--nl-border)] px-6 py-4">
            <p className="studio-kicker">Execution</p>
            <button
              type="button"
              className="rounded-full px-3 py-1.5 text-sm text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
              data-testid="focus-drawer-close"
              onClick={closeDrawer}
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-7 md:px-8">
            {selectedException ? (
              <>
                <p className="text-sm text-[var(--nl-ink-2)]">{selectedException.entityLabel}</p>
                <h2 id="focus-drawer-title" className="mt-2 font-serif text-3xl leading-tight">
                  {selectedException.title}
                </h2>

                {selectedOutreach ? (
                  <div className="mt-5">
                    <DecisionMakerCard
                      model={selectedOutreach.card}
                      testId="focus-decision-maker-card"
                    />
                  </div>
                ) : null}

                <p className="mt-5 text-sm text-[var(--nl-ink-2)]">Why now</p>
                <p className="mt-1 text-[15px] leading-7 text-[var(--nl-ink-2)]">
                  {twoSentences(resolveFoundingWhyNow(selectedException, selectedVendor))}
                </p>

                {selectedPriorityScore ? (
                  <div className="mt-5">
                    <button
                      type="button"
                      className="text-sm text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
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
                    vendor={selectedVendor}
                    resolved={selectedOutreach}
                    onExceptionUpdate={replaceException}
                    showDecisionMaker={false}
                  />
                ) : (
                  <div className="mt-8">
                    <label className="block text-sm text-[var(--nl-ink-2)]">
                      Note
                      <textarea
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Optional"
                        className="mt-2 min-h-20 w-full rounded-xl border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-3 text-[var(--nl-ink)]"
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
                        className="rounded-full px-3 py-2 text-sm text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
                        type="button"
                        onClick={() => void decide("defer")}
                      >
                        Skip
                      </button>
                      <button
                        className="rounded-full px-3 py-2 text-sm text-[var(--nl-ink-2)] hover:text-[#ffb4b4]"
                        type="button"
                        onClick={() => void decide("reject")}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
                {message ? <p className="mt-4 text-sm text-[var(--nl-gold-ink)]">{message}</p> : null}
              </>
            ) : (
              <p className="text-sm text-[var(--nl-ink-2)]">Select an action to begin.</p>
            )}
          </div>
        </aside>
      </div>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--nl-border)] bg-[var(--nl-surface)] px-4 py-2 text-sm text-[var(--nl-gold-ink)] shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function ScoreWaterfall({ priority }: { priority: PriorityBreakdown }) {
  return (
    <div className="mt-3 rounded-2xl border border-[var(--nl-border)] p-4">
      <div className="space-y-3">
        {priority.factors.map((factor) => (
          <div key={factor.key}>
            <div className="flex justify-between gap-3 text-xs text-[var(--nl-ink-2)]">
              <span>
                {factor.key === "demandRadar"
                  ? `Market Signal: +${factor.points} pts${factor.detail ? ` · ${factor.detail}` : ""}`
                  : factor.label}
              </span>
              <span className="studio-mono whitespace-nowrap">
                {factor.raw} × {factor.weight}% = {factor.points}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--nl-surface-subtle)]">
              <div
                className="h-1.5 rounded-full bg-[var(--nl-teal)]"
                style={{ width: `${Math.min(100, factor.raw)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="studio-mono mt-3 text-sm text-[var(--nl-ink-2)]">
        {priority.bucket} · {priority.score.toFixed(1)}
      </p>
    </div>
  );
}
