"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CopyStripeCheckoutLinks } from "@/components/admin/CopyStripeCheckoutLinks";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import { RoiReceiptModal } from "@/components/admin/RoiReceiptModal";
import {
  embedHtml,
  foundingEmail,
  foundingPhoneScript,
  foundingSms,
} from "@/lib/outreach";
import {
  formatMonthlyRoiReceipt,
  type CategoryCpcInput,
} from "@/lib/roi-receipt";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";
import { emptyVendorEventCounters } from "@/lib/vendor-events";
import {
  PIPELINE_STAGES,
  filterVendorsByStage,
  parseVendorStageParam,
  vendorStageHref,
} from "@/lib/vendor-stage-filter";
import type { PipelineStage, Vendor, VendorEventCounters, VendorMetrics } from "@/lib/types";

const STAGES = PIPELINE_STAGES;

function roiFor(
  vendorId: string | undefined,
  events: VendorEventCounters[],
): VendorEventCounters {
  return (
    events.find((item) => item.vendorId === vendorId) ??
    emptyVendorEventCounters(vendorId ?? "")
  );
}

export function VendorStudio({
  vendors,
  events,
  categoryCpc,
  reportingMonth,
  initialStage = null,
}: {
  vendors: Vendor[];
  metrics?: VendorMetrics[];
  events: VendorEventCounters[];
  categoryCpc: CategoryCpcInput;
  reportingMonth: string;
  initialStage?: PipelineStage | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlStage = parseVendorStageParam(searchParams.get("stage"));
  const [stageFilter, setStageFilter] = useState<PipelineStage | null>(
    urlStage ?? initialStage,
  );
  const [query, setQuery] = useState("");
  const [receiptVendorId, setReceiptVendorId] = useState<string | null>(null);

  useEffect(() => {
    setStageFilter(urlStage);
  }, [urlStage]);

  const stageVendors = useMemo(
    () => filterVendorsByStage(vendors, stageFilter),
    [vendors, stageFilter],
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return stageVendors.filter((vendor) =>
      `${vendor.displayName ?? ""} ${vendor.category ?? ""} ${vendor.pipelineStage ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [stageVendors, query]);

  const [selectedId, setSelectedId] = useState(filtered[0]?.id);
  const selected =
    filtered.find((vendor) => vendor.id === selectedId) ?? filtered[0] ?? null;
  const receiptVendor = vendors.find((vendor) => vendor.id === receiptVendorId) ?? null;
  const roi = roiFor(selected?.id, events);

  function applyStage(next: PipelineStage | null) {
    setStageFilter(next);
    const href = vendorStageHref(next);
    router.replace(href, { scroll: false });
  }

  function toggleStage(stage: PipelineStage) {
    applyStage(stageFilter === stage ? null : stage);
  }

  async function patch(id: string, next: Partial<Vendor>) {
    await fetch("/api/vendors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, patch: next }),
    });
    window.location.reload();
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STAGES.map((stage) => {
          const active = stageFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              className={`studio-panel studio-kpi-tile p-3 text-left ${
                active ? "studio-kpi-tile-active" : ""
              }`}
              data-testid={`vendor-stage-${stage}`}
              data-active={active ? "true" : "false"}
              aria-pressed={active}
              onClick={() => toggleStage(stage)}
            >
              <p className="studio-kicker leading-4">{stage}</p>
              <p className="mt-2 text-2xl">
                {vendors.filter((vendor) => vendor.pipelineStage === stage).length}
              </p>
              <div className="mt-2">
                <ProvenancePill tag={STUDIO_PROVENANCE.vendorStageCounts} />
              </div>
            </button>
          );
        })}
      </section>

      {stageFilter ? (
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="vendor-stage-filter-pill"
        >
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-[#d5e0e3]">
            Stage: {stageFilter}
          </span>
          <button
            type="button"
            className="rounded-full px-3 py-1 text-sm text-[#9bb0b6] hover:text-white"
            data-testid="vendor-stage-filter-clear"
            onClick={() => applyStage(null)}
          >
            Clear
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <aside className="studio-panel p-4">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter vendors"
            className="min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
          />
          <div className="mt-3 max-h-[640px] space-y-2 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-1 py-6 text-sm text-[#8aa0a8]">No vendors in this stage.</p>
            ) : null}
            {filtered.map((vendor) => (
              <div
                key={vendor.id}
                className={`rounded-lg px-3 py-2 text-sm ${selected?.id === vendor.id ? "bg-[#0E5664]" : "border border-[#2a353a]"}`}
              >
                <button
                  type="button"
                  data-testid="vendor-list-item"
                  data-stage={vendor.pipelineStage}
                  onClick={() => setSelectedId(vendor.id)}
                  className="w-full text-left"
                >
                  {vendor.displayName}
                  <div className="text-xs text-[#9bb0b6]">{vendor.category} · {vendor.pipelineStage}</div>
                  <RoiSummary counters={roiFor(vendor.id, events)} />
                </button>
                <button
                  className="btn btn-ghost mt-2 min-h-9 px-3 py-1 text-xs"
                  type="button"
                  data-testid="roi-receipt-open"
                  onClick={() => {
                    setSelectedId(vendor.id);
                    setReceiptVendorId(vendor.id);
                  }}
                >
                  ROI Receipt
                </button>
              </div>
            ))}
          </div>
        </aside>

        {selected ? (
          <div className="space-y-5">
            <section key={selected.id} className="studio-panel p-5">
              <p className="studio-kicker">Inline editor</p>
              <h2 className="mt-2 font-serif text-3xl">{selected.displayName}</h2>
              <p className="mt-2 text-sm text-[#9bb0b6]">
                {selected.listingTier === "anchor"
                  ? "Category Anchor"
                  : selected.listingTier === "preferred"
                    ? "Preferred Vendor"
                    : "Basic listing"}
                {" · "}
                {selected.category}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="btn btn-gold"
                  type="button"
                  data-testid="roi-receipt-open-detail"
                  onClick={() => setReceiptVendorId(selected.id)}
                >
                  ROI Receipt
                </button>
                <button className="btn btn-teal" type="button" onClick={() => patch(selected.id, { listingTier: selected.listingTier === "preferred" ? "basic" : "preferred", preferred: selected.listingTier !== "preferred" })}>
                  Toggle Preferred
                </button>
                <button className="btn btn-gold" type="button" onClick={() => patch(selected.id, { listingTier: "anchor", preferred: true, mrr: 349 })}>
                  Mark Anchor
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => patch(selected.id, { verifiedLicense: !selected.verifiedLicense })}>
                  {selected.verifiedLicense ? "Unverify license" : "Verify license"}
                </button>
              </div>
              <label className="mt-4 block text-sm">
                Pipeline
                <select
                  defaultValue={selected.pipelineStage}
                  onChange={(event) => patch(selected.id, { pipelineStage: event.target.value as PipelineStage })}
                  className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
                >
                  {STAGES.map((stage) => (
                    <option key={stage} value={stage}>{stage}</option>
                  ))}
                </select>
              </label>
              <label className="mt-4 block text-sm">
                MRR
                <input
                  type="number"
                  defaultValue={selected.mrr}
                  onBlur={(event) => patch(selected.id, { mrr: Number(event.target.value) })}
                  className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
                />
              </label>
              <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
                <RoiStat label="Views" value={roi.profile_views} />
                <RoiStat label="Calls" value={roi.call_clicks} />
                <RoiStat label="Web" value={roi.website_clicks} />
                <RoiStat label="Quotes" value={roi.quote_requests} />
              </div>
              <p className="mt-4 text-sm text-[#9bb0b6]">{selected.blurb}</p>
              {selected.billingStatus ? (
                <p className="mt-2 text-xs text-[#d4af6a]">
                  Billing {selected.billingStatus}
                  {selected.stripeSubscriptionId ? ` · ${selected.stripeSubscriptionId}` : ""}
                </p>
              ) : null}
              <div className="mt-5 border-t border-white/10 pt-4">
                <CopyStripeCheckoutLinks />
              </div>
            </section>

            <section className="studio-panel p-5">
              <p className="studio-kicker">Quick Add / AI Intake</p>
              <p className="mt-2 text-sm text-[#9bb0b6]">
                Grok Bot can POST a structured vendor record to /api/vendors. Required fields: slug, name, displayName, category, blurb.
              </p>
              <pre className="mt-3 overflow-x-auto rounded-lg bg-[#12181b] p-3 text-xs">{`{
  "slug": "example-hvac",
  "name": "Example HVAC LLC",
  "displayName": "Example HVAC",
  "category": "HVAC",
  "blurb": "Short editorial note.",
  "services": ["AC Repair"]
}`}</pre>
            </section>

            <section className="studio-panel p-5">
              <p className="studio-kicker">Badge kit & founding outreach</p>
              <CopyBlock title="Embed HTML" value={embedHtml(selected)} />
              <CopyBlock title="Cold email" value={foundingEmail(selected)} />
              <CopyBlock title="24-hr SMS follow-up" value={foundingSms(selected)} />
              <CopyBlock title="30-second phone script" value={foundingPhoneScript(selected)} />
            </section>

            <section className="studio-panel p-5">
              <p className="studio-kicker">Monthly ROI receipt</p>
              <p className="mt-2 text-sm text-[#9bb0b6]">
                Live profile views, call clicks, website clicks, and quote requests from the public listing.
              </p>
              <CopyBlock
                title="Monthly performance summary"
                value={formatMonthlyRoiReceipt(selected, roi, categoryCpc, reportingMonth)}
              />
            </section>
          </div>
        ) : (
          <section className="studio-panel p-5" data-testid="vendor-empty-stage">
            <p className="studio-kicker">Inline editor</p>
            <p className="mt-3 text-sm text-[#8aa0a8]">No vendors in this stage.</p>
          </section>
        )}
      </div>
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

function RoiSummary({ counters }: { counters: VendorEventCounters }) {
  return (
    <div className="mt-1 text-[11px] text-[#d4af6a]">
      Views {counters.profile_views} · Calls {counters.call_clicks} · Web {counters.website_clicks} · Quotes {counters.quote_requests}
    </div>
  );
}

function RoiStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-[#2a353a] px-3 py-2">
      <p className="studio-kicker">{label}</p>
      <p className="mt-1 text-2xl">{value}</p>
    </div>
  );
}

function CopyBlock({ title, value }: { title: string; value: string }) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => navigator.clipboard.writeText(value)}
        >
          Copy
        </button>
      </div>
      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#12181b] p-3 text-xs">{value}</pre>
    </div>
  );
}
