"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CopyStripeCheckoutLinks } from "@/components/admin/CopyStripeCheckoutLinks";
import { DecisionMakerCard } from "@/components/admin/DecisionMakerCard";
import { useDecisionMakers } from "@/components/admin/DecisionMakersProvider";
import { OutreachComposer } from "@/components/admin/OutreachComposer";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import { RoiReceiptModal } from "@/components/admin/RoiReceiptModal";
import { embedHtml } from "@/lib/outreach";
import { resolveVendorDrawerOutreach } from "@/lib/drawer-outreach";
import { splitLicenseNumbers } from "@/lib/outreach-channel";
import {
  formatMonthlyRoiReceipt,
  type CategoryCpcInput,
} from "@/lib/roi-receipt";
import { localBusinessJsonLd } from "@/lib/seo";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";
import {
  buildVendorTimeline,
  formatTimelineStamp,
  lastTwoTouches,
  type VendorTimelineEntry,
} from "@/lib/vendor-timeline";
import type {
  Application,
  DecisionRecord,
  ExceptionItem,
  Interaction,
  InteractionOutcome,
  PipelineStage,
  StripePaymentRecord,
  StripeSubscriptionRecord,
  Vendor,
  VendorEventCounters,
  VendorMetrics,
} from "@/lib/types";
import { emptyVendorEventCounters } from "@/lib/vendor-events";
import { todayIso } from "@/lib/studio-dates";
import { hasRealFlLicense } from "@/lib/vendor-sanitize";
import { canIssueSeal, sealIssueBlockReason } from "@/lib/vendor-vetting";
import {
  PIPELINE_STAGES,
  buildVendorFilterHref,
  filterVendorsByQuery,
  isPaidVendor,
  vendorStageLabel,
  type VendorFilterQuery,
} from "@/lib/vendor-stage-filter";

const STAGES = PIPELINE_STAGES;
const VENDOR_PAGE_SIZE = 15;

type DrawerTab = "overview" | "drafts" | "embed" | "timeline";

type ConfirmKind = "preferred" | "anchor" | "license";

type PendingConfirm = {
  vendorId: string;
  kind: ConfirmKind;
};

type UndoToast = {
  vendorId: string;
  message: string;
  revert: Partial<Vendor>;
  interactionId?: string;
};

const QUICK_ADD_JSON = `{
  "slug": "example-hvac",
  "name": "Example HVAC LLC",
  "displayName": "Example HVAC",
  "category": "HVAC",
  "blurb": "Short editorial note.",
  "services": ["AC Repair"]
}`;

function roiFor(
  vendorId: string | undefined,
  events: VendorEventCounters[],
): VendorEventCounters {
  return (
    events.find((item) => item.vendorId === vendorId) ??
    emptyVendorEventCounters(vendorId ?? "")
  );
}

function licenseRecordedOrChecked(vendor: Vendor): boolean {
  return Boolean(
    vendor.studioLicenseChecked ||
      vendor.verifiedLicense ||
      hasRealFlLicense(vendor),
  );
}

function licenseChecked(vendor: Vendor): boolean {
  return Boolean(vendor.studioLicenseChecked || vendor.verifiedLicense);
}

function tierLabel(vendor: Vendor): string {
  if (vendor.listingTier === "anchor") return "Category Anchor";
  if (vendor.listingTier === "preferred" || vendor.preferred) return "Preferred";
  return "Basic";
}

function confirmCopy(kind: ConfirmKind, vendor: Vendor): { title: string; body: string } {
  if (kind === "preferred") {
    const nextPreferred = vendor.listingTier !== "preferred";
    return {
      title: nextPreferred ? "Mark as Preferred?" : "Remove Preferred?",
      body: nextPreferred
        ? `${vendor.displayName} will move to the Preferred listing tier.`
        : `${vendor.displayName} will return to a Basic listing.`,
    };
  }
  if (kind === "anchor") {
    return {
      title: "Mark as Category Anchor?",
      body: `${vendor.displayName} will become the Category Anchor at $349 MRR.`,
    };
  }
  const nextChecked = !licenseChecked(vendor);
  return {
    title: nextChecked ? "Mark license checked?" : "Clear license check?",
    body: nextChecked
      ? `Record that the Florida license for ${vendor.displayName} was checked in Studio.`
      : `Clear the Studio license check for ${vendor.displayName}.`,
  };
}

function patchForConfirm(kind: ConfirmKind, vendor: Vendor): Partial<Vendor> {
  if (kind === "preferred") {
    const nextPreferred = vendor.listingTier !== "preferred";
    return {
      listingTier: nextPreferred ? "preferred" : "basic",
      preferred: nextPreferred,
    };
  }
  if (kind === "anchor") {
    return { listingTier: "anchor", preferred: true, mrr: 349 };
  }
  const nextChecked = !licenseChecked(vendor);
  return {
    studioLicenseChecked: nextChecked,
    verifiedLicense: nextChecked || hasRealFlLicense(vendor),
    licenseVerifiedAt: nextChecked
      ? new Date().toISOString().slice(0, 10)
      : null,
  };
}

function revertForConfirm(kind: ConfirmKind, vendor: Vendor): Partial<Vendor> {
  if (kind === "preferred") {
    return {
      listingTier: vendor.listingTier,
      preferred: vendor.preferred,
    };
  }
  if (kind === "anchor") {
    return {
      listingTier: vendor.listingTier,
      preferred: vendor.preferred,
      mrr: vendor.mrr,
    };
  }
  return {
    studioLicenseChecked: Boolean(vendor.studioLicenseChecked),
    verifiedLicense: vendor.verifiedLicense,
    licenseVerifiedAt: vendor.licenseVerifiedAt ?? null,
  };
}

function toastMessage(kind: ConfirmKind, vendor: Vendor, patch: Partial<Vendor>): string {
  if (kind === "preferred") {
    return patch.listingTier === "preferred"
      ? `${vendor.displayName} marked Preferred.`
      : `${vendor.displayName} set to Basic.`;
  }
  if (kind === "anchor") {
    return `${vendor.displayName} marked Category Anchor.`;
  }
  return patch.studioLicenseChecked
    ? `${vendor.displayName} license marked checked.`
    : `${vendor.displayName} license check cleared.`;
}

export function VendorStudio({
  vendors,
  events,
  exceptions = [],
  interactions = [],
  decisions = [],
  applications = [],
  stripePayments = [],
  stripeSubscriptions = [],
  quoA2pSmsApproved = false,
  vendorDrafts = {},
  categoryCpc,
  reportingMonth,
  initialStage = null,
  initialPaid = false,
  initialCategory = null,
  initialVendor = null,
  initialTab = null,
  initialAction = null,
}: {
  vendors: Vendor[];
  metrics?: VendorMetrics[];
  events: VendorEventCounters[];
  exceptions?: ExceptionItem[];
  interactions?: Interaction[];
  decisions?: DecisionRecord[];
  applications?: Application[];
  stripePayments?: StripePaymentRecord[];
  stripeSubscriptions?: StripeSubscriptionRecord[];
  quoA2pSmsApproved?: boolean;
  vendorDrafts?: Record<string, { channel: string; to: string; subject: string; body: string; updatedAt: string }>;
  categoryCpc: CategoryCpcInput;
  reportingMonth: string;
  initialStage?: PipelineStage | null;
  initialPaid?: boolean;
  initialCategory?: string | null;
  initialVendor?: string | null;
  initialTab?: DrawerTab | null;
  initialAction?: string | null;
}) {
  const router = useRouter();
  // Filters come from the server page's searchParams props. Avoid useSearchParams
  // so this tree never sits behind a Suspense fallback that mismatches hydration.
  const [stageFilter, setStageFilter] = useState(initialStage);
  const [paidFilter, setPaidFilter] = useState(initialPaid);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [vendorParam, setVendorParam] = useState(initialVendor);

  const [localVendors, setLocalVendors] = useState(vendors);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("overview");
  const [receiptVendorId, setReceiptVendorId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [toast, setToast] = useState<UndoToast | null>(null);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [a2pApproved, setA2pApproved] = useState(quoA2pSmsApproved);

  useEffect(() => {
    setLocalVendors(vendors);
  }, [vendors]);

  useEffect(() => {
    setStageFilter(initialStage);
    setPaidFilter(initialPaid);
    setCategoryFilter(initialCategory);
    setVendorParam(initialVendor);
  }, [initialStage, initialPaid, initialCategory, initialVendor]);

  const filterQuery: VendorFilterQuery = useMemo(
    () => ({
      stage: stageFilter,
      paid: paidFilter || null,
      category: categoryFilter,
      vendor: vendorParam,
    }),
    [stageFilter, paidFilter, categoryFilter, vendorParam],
  );

  const queryVendors = useMemo(
    () => filterVendorsByQuery(localVendors, filterQuery),
    [localVendors, filterQuery],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return queryVendors;
    return queryVendors.filter((vendor) =>
      `${vendor.displayName ?? ""} ${vendor.category ?? ""} ${vendor.pipelineStage ?? ""} ${vendor.listingTier ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [queryVendors, query]);

  useEffect(() => {
    setPage(0);
  }, [stageFilter, paidFilter, categoryFilter, vendorParam, query, showAll]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / VENDOR_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageStart = showAll ? 0 : safePage * VENDOR_PAGE_SIZE;
  const pageEnd = showAll
    ? filtered.length
    : Math.min(filtered.length, pageStart + VENDOR_PAGE_SIZE);
  const pagedVendors = showAll ? filtered : filtered.slice(pageStart, pageEnd);
  const showingFrom = filtered.length === 0 ? 0 : pageStart + 1;
  const showingTo = pageEnd;

  useEffect(() => {
    if (!vendorParam) return;
    const match = localVendors.find(
      (vendor) =>
        vendor.id.toLowerCase() === vendorParam.toLowerCase() ||
        vendor.slug.toLowerCase() === vendorParam.toLowerCase(),
    );
    if (!match) return;
    setSelectedId(match.id);
    setDrawerOpen(true);
    setDrawerTab(initialTab ?? "overview");
    if (initialAction === "log-touch") setDrawerTab("drafts");
  }, [vendorParam, localVendors, initialTab, initialAction]);

  useEffect(() => {
    if (selectedId && filtered.some((vendor) => vendor.id === selectedId)) return;
    setSelectedId(filtered[0]?.id);
  }, [filtered, selectedId]);

  const selected =
    localVendors.find((vendor) => vendor.id === selectedId) ??
    filtered[0] ??
    null;
  const receiptVendor =
    localVendors.find((vendor) => vendor.id === receiptVendorId) ?? null;
  const confirmVendor =
    localVendors.find((vendor) => vendor.id === pendingConfirm?.vendorId) ?? null;

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  useEffect(() => {
    function onCloseDrawers() {
      setDrawerOpen(false);
    }
    window.addEventListener("studio:close-drawers", onCloseDrawers);
    return () => window.removeEventListener("studio:close-drawers", onCloseDrawers);
  }, []);

  const timelineByVendor = useMemo(() => {
    const map = new Map<string, VendorTimelineEntry[]>();
    for (const vendor of localVendors) {
      map.set(
        vendor.id,
        buildVendorTimeline({
          vendor,
          interactions,
          decisions,
          exceptions,
          applications,
          stripePayments,
          stripeSubscriptions,
        }),
      );
    }
    return map;
  }, [
    localVendors,
    interactions,
    decisions,
    exceptions,
    applications,
    stripePayments,
    stripeSubscriptions,
  ]);

  async function logKeyboardOutcome(
    vendor: Vendor,
    outcome: InteractionOutcome,
    voicemail: boolean,
  ) {
    const response = await fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId: vendor.id,
        vendorName: vendor.displayName,
        category: vendor.category,
        channel: voicemail ? "voicemail" : "phone_call",
        direction: "outbound",
        outcome,
        summary: voicemail
          ? "Voicemail logged from the Pipeline shortcut."
          : `Outcome logged from the Pipeline shortcut: ${outcome}.`,
        nextStepDate: null,
      }),
    });
    if (!response.ok) return;
    const data = (await response.json()) as { interaction?: { id?: string } };
    setToast({
      vendorId: vendor.id,
      message: `${vendor.displayName}: ${voicemail ? "voicemail" : outcome.replaceAll("_", " ")}`,
      revert: {},
      interactionId: data.interaction?.id,
    });
    router.refresh();
  }

  useEffect(() => {
    function typingTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    }
    function onKey(event: KeyboardEvent) {
      if (typingTarget(event.target)) return;
      if (event.key === "?" || (event.key === "/" && event.shiftKey)) {
        event.preventDefault();
        setHelpOpen((open) => !open);
        return;
      }
      if (event.key === "Escape") {
        setHelpOpen(false);
        return;
      }
      if (!filtered.length) return;
      const index = filtered.findIndex((vendor) => vendor.id === selectedId);
      if (event.key === "j" || event.key === "J") {
        event.preventDefault();
        const next = filtered[Math.min(index + 1, filtered.length - 1)] ?? filtered[0];
        if (next) openDrawer(next.id);
        return;
      }
      if (event.key === "k" || event.key === "K") {
        event.preventDefault();
        const prev = filtered[Math.max(index - 1, 0)] ?? filtered[0];
        if (prev) openDrawer(prev.id);
        return;
      }
      if (event.key === "Enter" && selected) {
        event.preventDefault();
        openDrawer(selected.id);
        return;
      }
      if (selected) {
        const channelKey = event.key.toLowerCase();
        if (channelKey === "e" || channelKey === "s" || channelKey === "c") {
          event.preventDefault();
          openDrawer(selected.id);
          setDrawerTab("drafts");
          const channel = channelKey === "e" ? "email" : channelKey === "s" ? "sms" : "call";
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent("nl-outreach-channel", { detail: channel }));
            document
              .querySelector<HTMLElement>('[data-testid="vendor-drawer-tab-drafts"]')
              ?.focus();
          }, 0);
          return;
        }
        const outcomes = [
          "interested",
          "booked_followup",
          "no_answer",
          "no_answer",
          "price_objection",
          "not_interested",
        ] as const;
        const outcomeIndex = Number(event.key) - 1;
        if (outcomeIndex >= 0 && outcomeIndex < outcomes.length) {
          event.preventDefault();
          void logKeyboardOutcome(selected, outcomes[outcomeIndex], event.key === "4");
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, selected, selectedId, logKeyboardOutcome]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function replaceQuery(next: VendorFilterQuery) {
    setStageFilter(next.stage ?? null);
    setPaidFilter(Boolean(next.paid));
    setCategoryFilter(next.category ?? null);
    setVendorParam(next.vendor ?? null);
    router.replace(buildVendorFilterHref(next), { scroll: false });
  }

  function toggleStage(stage: PipelineStage) {
    replaceQuery({
      ...filterQuery,
      stage: stageFilter === stage ? null : stage,
    });
  }

  function clearStage() {
    replaceQuery({ ...filterQuery, stage: null });
  }

  function clearPaid() {
    replaceQuery({ ...filterQuery, paid: null });
  }

  function clearCategory() {
    replaceQuery({ ...filterQuery, category: null });
  }

  function clearVendorParam() {
    replaceQuery({ ...filterQuery, vendor: null });
  }

  function openDrawer(vendorId: string, tab: DrawerTab = "overview") {
    setSelectedId(vendorId);
    setDrawerTab(tab);
    setDrawerOpen(true);
  }

  async function persistPatch(id: string, patch: Partial<Vendor>): Promise<Vendor> {
    const response = await fetch("/api/vendors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, patch }),
    });
    const body = (await response.json().catch(() => null)) as
      | { error?: string; vendor?: Vendor }
      | null;
    if (!response.ok || !body?.vendor) {
      throw new Error(body?.error || "Could not save vendor");
    }
    return body.vendor;
  }

  function applyLocalPatch(id: string, patch: Partial<Vendor>) {
    setLocalVendors((current) =>
      current.map((vendor) => (vendor.id === id ? { ...vendor, ...patch } : vendor)),
    );
  }

  async function patchVendor(id: string, patch: Partial<Vendor>) {
    applyLocalPatch(id, patch);
    try {
      const saved = await persistPatch(id, patch);
      applyLocalPatch(id, saved);
    } catch {
      setLocalVendors(vendors);
    }
  }

  function requestConfirm(vendorId: string, kind: ConfirmKind) {
    setPendingConfirm({ vendorId, kind });
  }

  async function runConfirmedAction() {
    if (!pendingConfirm || !confirmVendor) return;
    const { kind } = pendingConfirm;
    const patch = patchForConfirm(kind, confirmVendor);
    const revert = revertForConfirm(kind, confirmVendor);
    setBusy(true);
    applyLocalPatch(confirmVendor.id, patch);
    setPendingConfirm(null);
    try {
      await persistPatch(confirmVendor.id, patch);
      setToast({
        vendorId: confirmVendor.id,
        message: toastMessage(kind, confirmVendor, patch),
        revert,
      });
    } catch {
      applyLocalPatch(confirmVendor.id, revert);
    } finally {
      setBusy(false);
    }
  }

  async function undoLastAction() {
    if (!toast) return;
    const { vendorId, revert, interactionId } = toast;
    setToast(null);
    if (interactionId) {
      await fetch("/api/admin/interactions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interactionId }),
      });
      router.refresh();
      return;
    }
    applyLocalPatch(vendorId, revert);
    try {
      await persistPatch(vendorId, revert);
    } catch {
      setLocalVendors(vendors);
    }
  }

  const emptyCopy = paidFilter
    ? "No paid vendors match this filter."
    : stageFilter
      ? "No vendors in this stage."
      : "No vendors match this filter.";

  return (
    <div className="space-y-6 text-[var(--studio-ink)]">
      <section
        className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:gap-3 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-6"
        data-testid="vendor-stage-kpi-strip"
        aria-label="Vendor pipeline stages"
      >
        {STAGES.map((stage) => {
          const active = stageFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              className={`studio-panel studio-kpi-tile min-w-[148px] snap-start p-3 text-left md:min-w-0 ${
                active ? "studio-kpi-tile-active" : ""
              }`}
              data-testid={`vendor-stage-${stage}`}
              data-active={active ? "true" : "false"}
              aria-pressed={active}
              onClick={() => toggleStage(stage)}
            >
              <p className="text-[11px] font-semibold leading-4 tracking-[0.02em] text-[var(--nl-ink-2)] normal-case">
                {vendorStageLabel(stage)}
              </p>
              <p className="studio-metric mt-2 text-2xl">
                {localVendors.filter((vendor) => vendor.pipelineStage === stage).length}
              </p>
              <div className="mt-2">
                <ProvenancePill tag={STUDIO_PROVENANCE.vendorStageCounts} />
              </div>
            </button>
          );
        })}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-[var(--studio-muted)]">
          <input
            type="checkbox"
            data-testid="vendor-a2p-toggle"
            checked={a2pApproved}
            onChange={(event) => {
              const next = event.target.checked;
              setA2pApproved(next);
              void fetch("/api/admin/studio-settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ quoA2pSmsApproved: next }),
              });
            }}
          />
          Quo A2P SMS approved
        </label>
        <button
          type="button"
          className="text-sm text-[var(--studio-teal)] underline"
          data-testid="vendor-shortcut-help"
          onClick={() => setHelpOpen((open) => !open)}
        >
          Shortcuts
        </button>
        {stageFilter ? (
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="vendor-stage-filter-pill"
          >
            <span className="rounded-full border border-[var(--studio-line)] bg-white px-3 py-1 text-sm text-[var(--studio-ink)]">
              Stage: {vendorStageLabel(stageFilter)}
            </span>
            <button
              type="button"
              className="rounded-full px-3 py-1 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
              data-testid="vendor-stage-filter-clear"
              onClick={clearStage}
            >
              Clear
            </button>
          </div>
        ) : null}

        {paidFilter ? (
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="vendor-paid-filter-pill"
          >
            <span className="rounded-full border border-[var(--studio-line)] bg-white px-3 py-1 text-sm text-[var(--studio-ink)]">
              Paid vendors
            </span>
            <button
              type="button"
              className="rounded-full px-3 py-1 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
              data-testid="vendor-paid-filter-clear"
              onClick={clearPaid}
            >
              Clear
            </button>
          </div>
        ) : null}

        {categoryFilter ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[var(--studio-line)] bg-white px-3 py-1 text-sm text-[var(--studio-ink)]">
              Category: {categoryFilter}
            </span>
            <button
              type="button"
              className="rounded-full px-3 py-1 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
              onClick={clearCategory}
            >
              Clear
            </button>
          </div>
        ) : null}

        {vendorParam ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[var(--studio-line)] bg-white px-3 py-1 text-sm text-[var(--studio-ink)]">
              Vendor: {vendorParam}
            </span>
            <button
              type="button"
              className="rounded-full px-3 py-1 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
              onClick={clearVendorParam}
            >
              Clear
            </button>
          </div>
        ) : null}
      </div>

      <section className="studio-panel overflow-hidden" data-testid="vendor-table-panel">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--nl-border)] px-4 py-4">
          <div>
            <p className="studio-kicker">Vendor pipeline</p>
            <p className="mt-1 text-sm text-[var(--studio-muted)]" data-testid="vendor-showing-range">
              {filtered.length === 0
                ? "Showing 0 of 0"
                : `Showing ${showingFrom}-${showingTo} of ${filtered.length}`}
              {paidFilter ? " with paid billing" : ""}
            </p>
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter vendors"
            data-testid="vendor-search"
            className="min-h-11 w-full max-w-sm rounded-lg border border-[var(--studio-line)] bg-white px-3 text-[var(--studio-ink)]"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="px-4 py-8" data-testid="vendor-empty-stage">
            <p className="studio-kicker">No matches</p>
            <p className="mt-3 text-sm text-[var(--studio-muted)]">{emptyCopy}</p>
          </div>
        ) : (
          <>
            {/* Mobile (<640px): stacked cards so Stage, Tier, and Action stay visible. */}
            <div className="space-y-2 p-3 sm:hidden" data-testid="vendor-card-list">
              {pagedVendors.map((vendor) => {
                const active = selected?.id === vendor.id;
                return (
                  <article
                    key={vendor.id}
                    className={`rounded-[12px] border border-[var(--nl-border)] p-3.5 transition ${
                      active
                        ? "bg-[rgba(14,86,100,0.05)]"
                        : "bg-white"
                    }`}
                    data-testid="vendor-list-item"
                    data-stage={vendor.pipelineStage}
                    data-paid={isPaidVendor(vendor) ? "true" : "false"}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[var(--nl-ink)]">
                          {vendor.displayName}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[var(--nl-ink-2)]">
                          {vendor.category}
                        </p>
                      </div>
                      <button
                        className="shrink-0 text-[12.5px] font-semibold text-[var(--nl-teal)]"
                        type="button"
                        data-testid="vendor-open-drawer"
                        onClick={() => openDrawer(vendor.id)}
                      >
                        Inspect →
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="inline-flex rounded-full border border-[rgba(14,86,100,0.2)] bg-[rgba(14,86,100,0.06)] px-2 py-0.5 text-[11px] text-[var(--nl-teal)]">
                        {vendorStageLabel(vendor.pipelineStage)}
                      </span>
                      <span className="inline-flex rounded-full border border-[var(--nl-border)] px-2 py-0.5 text-[11px] text-[var(--nl-ink)]">
                        {tierLabel(vendor)}
                        {vendor.pipelineStage === "founding-pitch" ? " · Founding" : ""}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto sm:block">
              <table className="min-w-full border-collapse text-left" data-testid="vendor-table">
                <thead className="bg-[var(--nl-surface-subtle)]">
                  <tr className="border-b border-[var(--nl-border)] text-[11px] uppercase tracking-[0.08em] text-[var(--nl-ink-3)]">
                    <th className="min-w-[260px] px-4 py-2.5 font-semibold">Vendor</th>
                    <th className="px-2 py-2.5 font-semibold">Trade</th>
                    <th className="px-2 py-2.5 font-semibold">Stage</th>
                    <th className="hidden px-2 py-2.5 font-semibold md:table-cell">Tier</th>
                    <th className="hidden px-2 py-2.5 font-semibold lg:table-cell">License</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedVendors.map((vendor) => {
                    const showLicense = licenseRecordedOrChecked(vendor);
                    const active = selected?.id === vendor.id;
                    return (
                      <tr
                        key={vendor.id}
                        className={`h-14 cursor-pointer border-b border-[#EFECE4] transition hover:bg-[var(--nl-surface-subtle)] ${
                          active ? "bg-[rgba(14,86,100,0.05)]" : "bg-[#FFFFFF]"
                        }`}
                        data-testid="vendor-list-item"
                        data-stage={vendor.pipelineStage}
                        data-paid={isPaidVendor(vendor) ? "true" : "false"}
                        onClick={() => openDrawer(vendor.id)}
                      >
                        <td className="min-w-[260px] px-4 py-2">
                          <div className="truncate text-[13.5px] font-medium text-[var(--nl-ink)]">
                            {vendor.displayName}
                          </div>
                        </td>
                        <td className="px-2 py-2">
                          <span className="inline-flex max-w-[120px] truncate rounded-full border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--nl-ink-2)]">
                            {vendor.category}
                          </span>
                        </td>
                        <td className="px-2 py-2">
                          <span className="inline-flex max-w-[120px] truncate rounded-full border border-[rgba(14,86,100,0.2)] bg-[rgba(14,86,100,0.06)] px-2 py-0.5 text-[11px] text-[var(--nl-teal)]">
                            {vendorStageLabel(vendor.pipelineStage)}
                          </span>
                        </td>
                        <td className="hidden px-2 py-2 md:table-cell">
                          <span className="inline-flex rounded-full border border-[var(--nl-border)] px-2 py-0.5 text-[11px] text-[var(--nl-ink)]">
                            {tierLabel(vendor)}
                            {vendor.pipelineStage === "founding-pitch" ? " · Founding" : ""}
                          </span>
                        </td>
                        <td className="hidden min-w-[160px] max-w-[220px] px-2 py-2 lg:table-cell">
                          {showLicense ? (
                            <div
                              className="flex flex-wrap gap-1"
                              data-testid="vendor-license-pills"
                            >
                              {(vendor.license
                                ? splitLicenseNumbers(vendor.license)
                                : ["FL checked"]
                              ).map((license) => (
                                <span
                                  key={license}
                                  className="inline-flex whitespace-nowrap rounded-full border border-[rgba(14,86,100,0.25)] bg-[rgba(14,86,100,0.06)] px-2 py-0.5 text-[11px] text-[var(--nl-teal)]"
                                >
                                  {license}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--nl-ink-3)]">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            className="text-[12.5px] font-semibold text-[var(--nl-teal)]"
                            type="button"
                            data-testid="vendor-open-drawer"
                            onClick={(event) => {
                              event.stopPropagation();
                              openDrawer(vendor.id);
                            }}
                          >
                            Inspect →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--nl-border)] px-4 py-3">
              <p className="text-[12.5px] text-[var(--nl-ink-2)]">
                {filtered.length === 0
                  ? "Showing 0 of 0"
                  : `Showing ${showingFrom}-${showingTo} of ${filtered.length}`}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="rounded-[10px] border border-[var(--nl-border)] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[var(--nl-ink-2)] disabled:opacity-40"
                  data-testid="vendor-page-prev"
                  disabled={showAll || safePage <= 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="rounded-[10px] border border-[var(--nl-border)] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[var(--nl-ink-2)] disabled:opacity-40"
                  data-testid="vendor-page-next"
                  disabled={showAll || safePage >= pageCount - 1}
                  onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
                >
                  Next
                </button>
                <button
                  type="button"
                  className="rounded-[10px] border border-[var(--nl-border)] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[var(--nl-teal)]"
                  data-testid="vendor-show-all"
                  aria-pressed={showAll}
                  onClick={() => setShowAll((value) => !value)}
                >
                  {showAll ? "Paginate" : "Show all"}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {drawerOpen && selected ? (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <button
            type="button"
            aria-label="Close vendor drawer"
            className="studio-overlay absolute inset-0"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            data-testid="vendor-drawer"
            className="studio-drawer absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vendor-drawer-title"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--studio-line)] px-5 py-4">
              <div>
                <p className="studio-kicker">Vendor drawer</p>
                <h2
                  id="vendor-drawer-title"
                  className="mt-1 font-serif text-2xl text-[var(--studio-ink)]"
                >
                  {selected.displayName}
                </h2>
                <p className="mt-1 text-sm text-[var(--studio-muted)]">
                  {selected.category} · {tierLabel(selected)}
                </p>
              </div>
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
                onClick={() => setDrawerOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="flex gap-1 border-b border-[var(--studio-line)] px-3 py-2">
              {(
                [
                  ["overview", "Overview", "vendor-drawer-tab-overview"],
                  ["timeline", "Timeline", "vendor-drawer-tab-timeline"],
                  ["drafts", "Drafts & Scripts", "vendor-drawer-tab-drafts"],
                  ["embed", "Embed & Billing", "vendor-drawer-tab-embed"],
                ] as const
              ).map(([id, label, testId]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={testId}
                  aria-pressed={drawerTab === id}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    drawerTab === id
                      ? "bg-[rgba(14,86,100,0.1)] text-[var(--studio-teal)]"
                      : "text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
                  }`}
                  onClick={() => setDrawerTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {drawerTab === "overview" ? (
                <OverviewTab
                  vendor={selected}
                  exceptions={exceptions}
                  counters={roiFor(selected.id, events)}
                  recentTouches={lastTwoTouches(timelineByVendor.get(selected.id) ?? [])}
                  onPatch={(patch) => void patchVendor(selected.id, patch)}
                  onConfirm={(kind) => requestConfirm(selected.id, kind)}
                  onOpenReceipt={() => setReceiptVendorId(selected.id)}
                />
              ) : null}
              {drawerTab === "timeline" ? (
                <TimelineTab entries={timelineByVendor.get(selected.id) ?? []} />
              ) : null}
              {drawerTab === "drafts" ? (
                <DraftsTab
                  vendor={selected}
                  exceptions={exceptions}
                  counters={roiFor(selected.id, events)}
                  categoryCpc={categoryCpc}
                  reportingMonth={reportingMonth}
                  quoA2pSmsApproved={a2pApproved}
                  vendorDraft={vendorDrafts[selected.id] ?? null}
                />
              ) : null}
              {drawerTab === "embed" ? <EmbedTab vendor={selected} /> : null}
            </div>
          </aside>
        </div>
      ) : null}

      {pendingConfirm && confirmVendor ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Cancel confirmation"
            className="studio-overlay absolute inset-0"
            onClick={() => setPendingConfirm(null)}
          />
          <div className="studio-panel relative z-10 w-full max-w-md p-5">
            <p className="studio-kicker">Confirm</p>
            <h3 className="mt-2 font-serif text-2xl text-[var(--studio-ink)]">
              {confirmCopy(pendingConfirm.kind, confirmVendor).title}
            </h3>
            <p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
              {confirmCopy(pendingConfirm.kind, confirmVendor).body}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn btn-ghost min-h-10 px-4 py-2 text-sm"
                onClick={() => setPendingConfirm(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-teal min-h-10 px-4 py-2 text-sm"
                disabled={busy}
                onClick={() => void runConfirmedAction()}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {helpOpen ? (
        <div className="studio-panel p-4" data-testid="vendor-shortcut-help-panel">
          <p className="font-semibold">Pipeline shortcuts</p>
          <ul className="mt-2 space-y-1 text-sm text-[var(--studio-muted)]">
            <li>J and K move through vendors. Enter opens the drawer.</li>
            <li>E, S, and C switch Email, SMS, and Call on the draft.</li>
            <li>1 interested, 2 booked follow-up, 3 no answer, 4 voicemail, 5 price objection, 6 not interested.</li>
            <li>Cmd-K opens the command palette. Question mark toggles this help.</li>
          </ul>
        </div>
      ) : null}

      {toast ? (
        <div className="studio-toast" data-testid="vendor-undo-toast" role="status">
          <span>{toast.message}</span>
          <button
            type="button"
            className="font-semibold text-[var(--studio-teal)]"
            onClick={() => void undoLastAction()}
          >
            Undo
          </button>
        </div>
      ) : null}

      {receiptVendor ? (
        <RoiReceiptModal
          vendor={receiptVendor}
          counters={roiFor(receiptVendor.id, events)}
          categoryCpc={categoryCpc}
          reportingMonth={reportingMonth}
          onClose={() => setReceiptVendorId(null)}
        />
      ) : null}
    </div>
  );
}

function TimelineTab({ entries }: { entries: VendorTimelineEntry[] }) {
  if (!entries.length) {
    return (
      <p className="text-sm text-[var(--studio-muted)]">No timeline events yet.</p>
    );
  }
  return (
    <ol className="space-y-4" data-testid="vendor-timeline-list">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="rounded-[12px] border border-[var(--studio-line)] bg-white px-4 py-3"
        >
          <p className="text-xs text-[var(--studio-muted)]">
            {formatTimelineStamp(entry.at)}
          </p>
          <p className="mt-1 font-semibold text-[var(--studio-ink)]">{entry.label}</p>
          <p className="mt-1 text-sm text-[var(--studio-muted)]">{entry.detail}</p>
        </li>
      ))}
    </ol>
  );
}

function OverviewTab({
  vendor,
  exceptions,
  counters,
  recentTouches,
  onPatch,
  onConfirm,
  onOpenReceipt,
}: {
  vendor: Vendor;
  exceptions: ExceptionItem[];
  counters: VendorEventCounters;
  recentTouches: VendorTimelineEntry[];
  onPatch: (patch: Partial<Vendor>) => void;
  onConfirm: (kind: ConfirmKind) => void;
  onOpenReceipt: () => void;
}) {
  const { forVendor } = useDecisionMakers();
  const enrichment = forVendor(vendor);
  const outreach = resolveVendorDrawerOutreach(vendor, enrichment, exceptions);
  return (
    <div className="space-y-5">
      <DecisionMakerCard
        model={outreach.card}
        testId="vendor-decision-maker-card"
      />
      {recentTouches.length ? (
        <div
          className="rounded-[12px] border border-[var(--studio-line)] bg-[var(--nl-surface-subtle)] px-4 py-3"
          data-testid="vendor-last-touches"
        >
          <p className="studio-kicker">Last touches</p>
          <ul className="mt-2 space-y-1 text-sm text-[var(--studio-muted)]">
            {recentTouches.map((touch) => (
              <li key={touch.id}>
                {formatTimelineStamp(touch.at)} · {touch.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-sm leading-6 text-[var(--studio-muted)]">{vendor.blurb}</p>
      {vendor.billingStatus ? (
        <p className="studio-mono text-xs text-[var(--studio-gold)]">
          Billing {vendor.billingStatus}
          {vendor.stripeSubscriptionId ? ` · ${vendor.stripeSubscriptionId}` : ""}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          className="btn btn-gold min-h-10 px-4 py-2 text-sm"
          type="button"
          data-testid="roi-receipt-open-detail"
          onClick={onOpenReceipt}
        >
          ROI Receipt
        </button>
        <button
          className="btn btn-teal min-h-10 px-4 py-2 text-sm"
          type="button"
          data-testid="vendor-toggle-preferred"
          onClick={() => onConfirm("preferred")}
        >
          Toggle Preferred
        </button>
        <button
          className="btn btn-gold min-h-10 px-4 py-2 text-sm"
          type="button"
          data-testid="vendor-mark-anchor"
          onClick={() => onConfirm("anchor")}
        >
          Mark Anchor
        </button>
        <button
          className="btn btn-ghost min-h-10 px-4 py-2 text-sm"
          type="button"
          data-testid="vendor-mark-license"
          onClick={() => onConfirm("license")}
        >
          {licenseChecked(vendor) ? "License checked" : "Mark license checked"}
        </button>
        <button
          className={`btn min-h-10 px-4 py-2 text-sm ${
            vendor.doNotContact ? "btn-gold" : "btn-ghost"
          }`}
          type="button"
          data-testid="vendor-toggle-dnc"
          onClick={() =>
            onPatch({ doNotContact: !vendor.doNotContact })
          }
        >
          {vendor.doNotContact ? "Do-Not-Contact ON" : "Mark Do-Not-Contact"}
        </button>
      </div>
      {vendor.doNotContact ? (
        <p
          className="rounded-lg border border-[var(--studio-line)] bg-[#fff6e8] px-3 py-2 text-sm text-[var(--studio-ink)]"
          data-testid="vendor-dnc-banner"
        >
          Do-Not-Call / SMS / email suppression is on. Studio channel drafts
          and send actions are blocked for this vendor.
        </p>
      ) : null}

      <VettingChecklist vendor={vendor} onPatch={onPatch} />

      <label className="block text-sm text-[var(--studio-ink)]">
        Pipeline
        <select
          value={vendor.pipelineStage}
          onChange={(event) =>
            onPatch({ pipelineStage: event.target.value as PipelineStage })
          }
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3 text-[var(--studio-ink)]"
        >
          {STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {vendorStageLabel(stage)}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm text-[var(--studio-ink)]">
        MRR
        <input
          type="number"
          defaultValue={vendor.mrr}
          key={`${vendor.id}-${vendor.mrr}`}
          onBlur={(event) => onPatch({ mrr: Number(event.target.value) })}
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3 text-[var(--studio-ink)]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <RoiStat label="Views" value={counters.profile_views} />
        <RoiStat label="Calls" value={counters.call_clicks} />
        <RoiStat label="Web" value={counters.website_clicks} />
        <RoiStat label="Quotes" value={counters.quote_requests} />
      </div>
    </div>
  );
}

function VettingChecklist({
  vendor,
  onPatch,
}: {
  vendor: Vendor;
  onPatch: (patch: Partial<Vendor>) => void;
}) {
  const today = todayIso();
  const issueAllowed = canIssueSeal(vendor, today);
  const blockReason = sealIssueBlockReason(vendor, today);
  return (
    <div
      className="space-y-4 rounded-[12px] border border-[var(--studio-line)] bg-[var(--nl-surface-subtle)] px-4 py-3"
      data-testid="vendor-vetting-checklist"
    >
      <p className="studio-kicker">Vetting checklist</p>
      <label className="block text-sm text-[var(--studio-ink)]">
        License number (DBPR or FDACS)
        <input
          defaultValue={vendor.license ?? ""}
          key={`${vendor.id}-license-${vendor.license ?? ""}`}
          onBlur={(event) => onPatch({ license: event.target.value.trim() || null })}
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
          data-testid="vetting-license"
        />
      </label>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm text-[var(--studio-ink)]">
          License verified date
          <input
            type="date"
            defaultValue={vendor.licenseVerifiedAt ?? ""}
            key={`${vendor.id}-license-verified-${vendor.licenseVerifiedAt ?? ""}`}
            onBlur={(event) =>
              onPatch({ licenseVerifiedAt: event.target.value || null })
            }
            className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
            data-testid="vetting-license-verified"
          />
        </label>
        <label className="block text-sm text-[var(--studio-ink)]">
          License expiry
          <input
            type="date"
            defaultValue={vendor.licenseExpiresAt ?? ""}
            key={`${vendor.id}-license-expires-${vendor.licenseExpiresAt ?? ""}`}
            onBlur={(event) =>
              onPatch({ licenseExpiresAt: event.target.value || null })
            }
            className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
            data-testid="vetting-license-expires"
          />
        </label>
      </div>
      <label className="block text-sm text-[var(--studio-ink)]">
        License notes
        <textarea
          defaultValue={vendor.licenseCheckNotes ?? ""}
          key={`${vendor.id}-license-notes-${vendor.licenseCheckNotes ?? ""}`}
          onBlur={(event) =>
            onPatch({ licenseCheckNotes: event.target.value.trim() || null })
          }
          className="mt-2 min-h-20 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3 py-2"
          data-testid="vetting-license-notes"
        />
      </label>
      <label className="block text-sm text-[var(--studio-ink)]">
        COI carrier
        <input
          defaultValue={vendor.coiCarrier ?? ""}
          key={`${vendor.id}-coi-${vendor.coiCarrier ?? ""}`}
          onBlur={(event) => onPatch({ coiCarrier: event.target.value.trim() || null })}
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
          data-testid="vetting-coi-carrier"
        />
      </label>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm text-[var(--studio-ink)]">
          COI verified date
          <input
            type="date"
            defaultValue={vendor.coiVerifiedAt ?? ""}
            key={`${vendor.id}-coi-verified-${vendor.coiVerifiedAt ?? ""}`}
            onBlur={(event) => onPatch({ coiVerifiedAt: event.target.value || null })}
            className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
            data-testid="vetting-coi-verified"
          />
        </label>
        <label className="block text-sm text-[var(--studio-ink)]">
          COI expiry
          <input
            type="date"
            defaultValue={vendor.coiExpiresAt ?? ""}
            key={`${vendor.id}-coi-expires-${vendor.coiExpiresAt ?? ""}`}
            onBlur={(event) => onPatch({ coiExpiresAt: event.target.value || null })}
            className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
            data-testid="vetting-coi-expires"
          />
        </label>
      </div>
      <label className="block text-sm text-[var(--studio-ink)]">
        COI notes
        <textarea
          defaultValue={vendor.coiNotes ?? ""}
          key={`${vendor.id}-coi-notes-${vendor.coiNotes ?? ""}`}
          onBlur={(event) => onPatch({ coiNotes: event.target.value.trim() || null })}
          className="mt-2 min-h-20 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3 py-2"
          data-testid="vetting-coi-notes"
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-[var(--studio-ink)]">
        <input
          type="checkbox"
          checked={vendor.reviewScanDone === true}
          onChange={(event) =>
            onPatch({
              reviewScanDone: event.target.checked,
              reviewScanAt: event.target.checked
                ? vendor.reviewScanAt ?? today
                : vendor.reviewScanAt ?? null,
            })
          }
          data-testid="vetting-review-scan"
        />
        Review scan done
      </label>
      <label className="block text-sm text-[var(--studio-ink)]">
        Review scan date
        <input
          type="date"
          defaultValue={vendor.reviewScanAt ?? ""}
          key={`${vendor.id}-review-at-${vendor.reviewScanAt ?? ""}`}
          onBlur={(event) => onPatch({ reviewScanAt: event.target.value || null })}
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3"
          data-testid="vetting-review-date"
        />
      </label>
      <label className="block text-sm text-[var(--studio-ink)]">
        Review scan notes
        <textarea
          defaultValue={vendor.reviewScanNotes ?? ""}
          key={`${vendor.id}-review-notes-${vendor.reviewScanNotes ?? ""}`}
          onBlur={(event) =>
            onPatch({ reviewScanNotes: event.target.value.trim() || null })
          }
          className="mt-2 min-h-20 w-full rounded-lg border border-[var(--studio-line)] bg-white px-3 py-2"
          data-testid="vetting-review-notes"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn btn-gold min-h-10 px-4 py-2 text-sm"
          type="button"
          data-testid="vendor-issue-seal"
          disabled={!issueAllowed || vendor.sealIssued === true}
          onClick={() => onPatch({ sealIssued: true })}
        >
          Issue seal
        </button>
        <button
          className="btn btn-ghost min-h-10 px-4 py-2 text-sm"
          type="button"
          data-testid="vendor-revoke-seal"
          disabled={vendor.sealIssued !== true}
          onClick={() => onPatch({ sealIssued: false })}
        >
          Revoke seal
        </button>
      </div>
      <p className="text-sm text-[var(--studio-muted)]" data-testid="vendor-seal-status">
        {vendor.sealIssued
          ? `Seal issued${vendor.sealIssuedAt ? ` ${vendor.sealIssuedAt}` : ""}. Paid status does not grant the seal.`
          : blockReason ?? "All three vetting checks are current. The seal can be issued."}
      </p>
    </div>
  );
}

function DraftsTab({
  vendor,
  exceptions,
  counters,
  categoryCpc,
  reportingMonth,
  quoA2pSmsApproved,
  vendorDraft,
}: {
  vendor: Vendor;
  exceptions: ExceptionItem[];
  counters: VendorEventCounters;
  categoryCpc: CategoryCpcInput;
  reportingMonth: string;
  quoA2pSmsApproved: boolean;
  vendorDraft: { channel: string; to: string; subject: string; body: string; updatedAt: string } | null;
}) {
  const { forVendor } = useDecisionMakers();
  const enrichment = forVendor(vendor);
  const outreach = resolveVendorDrawerOutreach(vendor, enrichment, exceptions, {
    smsApproved: quoA2pSmsApproved,
    vendorDraft: vendorDraft
      ? { ...vendorDraft, operatorSaved: true }
      : null,
  });
  return (
    <div className="space-y-5">
      <DecisionMakerCard
        model={outreach.card}
        testId="vendor-drafts-decision-maker-card"
      />
      <div>
        <p className="studio-kicker">Founding outreach</p>
        <p className="mt-1 text-sm text-[var(--studio-muted)]">
          Channel-aware drafts for Email, Quo SMS, and Quo Call.
        </p>
        <div className="mt-4">
          <OutreachComposer
            vendor={vendor}
            resolved={outreach}
            heyDraftUrl={outreach.heyDraftUrl}
            showProgressActions={false}
            vendorDraftSave
            testIdPrefix="vendor-outreach"
          />
        </div>
      </div>
      <CopyBlock
        title="Monthly ROI receipt"
        value={formatMonthlyRoiReceipt(vendor, counters, categoryCpc, reportingMonth)}
      />
    </div>
  );
}

function EmbedTab({ vendor }: { vendor: Vendor }) {
  const jsonLd = JSON.stringify(localBusinessJsonLd(vendor), null, 2);
  return (
    <div>
      <p className="studio-kicker">Badge kit and billing</p>
      <CopyBlock title="Embed HTML" value={embedHtml(vendor)} />
      <CopyBlock title="JSON-LD" value={jsonLd} />
      <div className="mt-5 border-t border-[var(--studio-line)] pt-4">
        <CopyStripeCheckoutLinks />
      </div>
      <details className="mt-5 rounded-xl border border-[var(--studio-line)] p-4">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--studio-ink)]">
          Quick Add JSON
        </summary>
        <p className="mt-2 text-sm text-[var(--studio-muted)]">
          POST a structured vendor record to /api/vendors. Required fields: slug, name,
          displayName, category, blurb.
        </p>
        <pre className="studio-mono mt-3 overflow-x-auto rounded-lg bg-[rgba(14,86,100,0.04)] p-3 text-xs text-[var(--studio-ink)]">
          {QUICK_ADD_JSON}
        </pre>
      </details>
    </div>
  );
}

function RoiStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="studio-kpi-tile rounded-lg border border-[var(--studio-line)] px-3 py-2">
      <p className="studio-kicker">{label}</p>
      <p className="studio-metric mt-1 text-2xl">{value}</p>
    </div>
  );
}

function CopyBlock({ title, value }: { title: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-[var(--studio-ink)]">{title}</h3>
        <button
          className="btn btn-ghost min-h-9 px-3 py-1 text-xs"
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="studio-mono mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[rgba(14,86,100,0.04)] p-3 text-xs text-[var(--studio-ink)]">
        {value}
      </pre>
    </div>
  );
}
