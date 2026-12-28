"use client";

import { useEffect, useState } from "react";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import {
  buildVendorRoiReceipt,
  type CategoryCpcInput,
} from "@/lib/roi-receipt";
import { formatStudioUsd } from "@/lib/studio-dates";
import type { Vendor, VendorEventCounters } from "@/lib/types";

export function RoiReceiptModal({
  vendor,
  counters,
  categoryCpc,
  reportingMonth,
  onClose,
}: {
  vendor: Vendor;
  counters: VendorEventCounters;
  categoryCpc: CategoryCpcInput;
  reportingMonth: string;
  onClose: () => void;
}) {
  const receipt = buildVendorRoiReceipt(
    vendor,
    counters,
    categoryCpc,
    reportingMonth,
  );
  const [copied, setCopied] = useState(false);
  const [printPreview, setPrintPreview] = useState(false);
  const [heyBusy, setHeyBusy] = useState(false);
  const [heyMessage, setHeyMessage] = useState("");
  const [heyDraftUrl, setHeyDraftUrl] = useState<string | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(receipt.copyText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function draftHey() {
    setHeyBusy(true);
    setHeyMessage("");
    setHeyDraftUrl(null);
    try {
      const response = await fetch("/api/actions/hey-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: vendor.id,
          to: vendor.email ?? "",
          subject: receipt.heyDraft.subject,
          body: receipt.heyDraft.body,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        heyDraftUrl?: string | null;
        webhook?: { reason?: string; heyDraftUrl?: string | null };
      };
      if (!response.ok) {
        setHeyMessage(data.error ?? "Could not save that HEY draft.");
        return;
      }
      if (!data.ok) {
        setHeyMessage(
          data.webhook?.reason || "Could not save the HEY draft. Nothing was sent.",
        );
        return;
      }
      const url = data.heyDraftUrl || data.webhook?.heyDraftUrl || null;
      setHeyDraftUrl(url);
      setHeyMessage("Draft saved to HEY");
    } catch {
      setHeyMessage("Could not reach the HEY draft API. Nothing was sent.");
    } finally {
      setHeyBusy(false);
    }
  }

  function openPrintView() {
    setPrintPreview(true);
  }

  function printReceipt() {
    window.print();
  }

  return (
    <div
      className="roi-receipt-overlay fixed inset-0 z-50 overflow-hidden"
      data-testid="roi-receipt-modal"
    >
      <button
        type="button"
        aria-label="Close ROI receipt"
        className="roi-receipt-no-print absolute inset-0 bg-black/45"
        onClick={onClose}
      />
      <aside
        className="roi-receipt-drawer absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-white/10 bg-[#0c1115] shadow-[-24px_0_60px_rgba(0,0,0,0.35)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="roi-receipt-title"
        data-testid="roi-receipt-drawer"
      >
        <div className="roi-receipt-no-print flex items-center justify-between border-b border-white/8 px-6 py-4">
          <p className="studio-kicker">Studio</p>
          <button
            type="button"
            className="rounded-full px-3 py-1.5 text-sm text-[#9bb0b6] hover:text-white"
            data-testid="roi-receipt-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className="roi-receipt-print-root flex-1 overflow-y-auto px-6 py-7">
          <p className="studio-kicker">Monthly Vendor ROI Receipt</p>
          <h2 id="roi-receipt-title" className="mt-2 font-serif text-3xl">
            {vendor.displayName}
          </h2>
          <p className="mt-2 text-sm text-[#9bb0b6]" data-testid="roi-receipt-month">
            {receipt.reportingMonth}
          </p>
          <p className="mt-2 text-sm text-[#9bb0b6]">
            Observed listing actions, modeled Collier County Google Ads value, and a calculated ROI multiple. Zeros stay zeros.
          </p>

          <section className="mt-6" data-testid="roi-receipt-observed">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">Observed</h3>
              <ProvenancePill tag={receipt.observed.provenance} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <ReceiptStat
                label="Profile Views"
                value={receipt.observed.profileViews}
                title={receipt.observed.provenance.title}
              />
              <ReceiptStat
                label="Phone Calls"
                value={receipt.observed.phoneCalls}
                title={receipt.observed.provenance.title}
              />
              <ReceiptStat
                label="Website Clicks"
                value={receipt.observed.websiteClicks}
                title={receipt.observed.provenance.title}
              />
              <ReceiptStat
                label="Homeowner Quote Requests"
                value={receipt.observed.quoteRequests}
                title={receipt.observed.provenance.title}
              />
            </dl>
            <div
              className="mt-3 rounded-lg border border-[#2a353a] px-3 py-2"
              title={receipt.observed.highIntentProvenance.title}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="studio-kicker">Total High-Intent Actions</p>
                <ProvenancePill tag={receipt.observed.highIntentProvenance} />
              </div>
              <p className="mt-1 text-2xl" data-testid="roi-receipt-high-intent">
                {receipt.observed.totalHighIntentActions}
              </p>
              <p className="mt-1 text-xs text-[#9bb0b6]">
                Phone Calls + Website Clicks + Homeowner Quote Requests
              </p>
            </div>
          </section>

          <section className="mt-6" data-testid="roi-receipt-modeled">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">Modeled</h3>
              <ProvenancePill tag={receipt.modeled.provenance} />
            </div>
            <p className="mt-2 text-sm text-[#d5e0e3]" data-testid="roi-receipt-cpc-match">
              {receipt.modeled.matchNote}
            </p>
            <p
              className="mt-2 text-sm text-[#d5e0e3]"
              data-testid="roi-receipt-modeled-formula"
              title={receipt.modeled.provenance.title}
            >
              {receipt.modeled.formula}
            </p>
            <p className="mt-2 text-sm text-[#9bb0b6]" data-testid="roi-receipt-seat-price">
              {receipt.modeled.seatPrice.label}
            </p>
            <p className="mt-1 text-sm text-[#9bb0b6]">{receipt.modeled.comparisonNote}</p>
            {receipt.modeled.estimatedGoogleAdsValue != null ? (
              <p className="mt-2 text-2xl">
                {formatStudioUsd(receipt.modeled.estimatedGoogleAdsValue)}
              </p>
            ) : null}
          </section>

          <section className="mt-6" data-testid="roi-receipt-calculated">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">Calculated</h3>
              <ProvenancePill tag={receipt.calculated.provenance} />
            </div>
            <p
              className="mt-2 text-2xl"
              data-testid="roi-receipt-multiple"
              title={receipt.calculated.provenance.title}
            >
              {receipt.calculated.roiMultipleLabel}
            </p>
            <p className="mt-2 text-sm text-[#9bb0b6]">{receipt.calculated.formula}</p>
          </section>

          {receipt.zeroActivityNote ? (
            <p
              className="mt-5 rounded-lg border border-[#2a353a] px-3 py-3 text-sm text-[#d5e0e3]"
              data-testid="roi-receipt-zero-note"
            >
              {receipt.zeroActivityNote}
            </p>
          ) : null}

          <pre
            className="mt-5 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#12181b] p-4 text-xs"
            data-testid="roi-receipt-text"
          >
            {receipt.copyText}
          </pre>

          {printPreview ? (
            <div
              className="roi-receipt-print-preview mt-5 rounded-lg border border-[#d9d1c3] bg-[#fbf9f5] p-5 text-[#1f2a2e]"
              data-testid="roi-receipt-print-preview"
            >
              <p className="text-xs uppercase tracking-[0.18em] text-[#0e5664]">
                Print view
              </p>
              <h3 className="mt-2 font-serif text-2xl">{vendor.displayName}</h3>
              <p className="mt-1 text-sm">{receipt.reportingMonth}</p>
              <pre className="mt-4 whitespace-pre-wrap text-sm">{receipt.copyText}</pre>
            </div>
          ) : null}

          <div className="roi-receipt-no-print mt-5 flex flex-wrap gap-2">
            <button
              className="btn btn-gold"
              type="button"
              data-testid="roi-receipt-hey-draft"
              disabled={heyBusy}
              onClick={() => void draftHey()}
            >
              {heyBusy ? "Saving HEY draft" : "Draft Monthly ROI Receipt in HEY"}
            </button>
            <button
              className="btn btn-gold"
              type="button"
              data-testid="roi-receipt-copy"
              onClick={() => void copyReceipt()}
            >
              {copied ? "Copied" : "Copy Receipt Text"}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              data-testid="roi-receipt-print"
              onClick={printPreview ? printReceipt : openPrintView}
            >
              Print View
            </button>
            <button className="btn btn-ghost" type="button" onClick={onClose}>
              Close
            </button>
          </div>
          {heyMessage ? (
            <p className="roi-receipt-no-print mt-3 text-sm text-[#d4af6a]" data-testid="roi-receipt-hey-status">
              {heyMessage}
            </p>
          ) : null}
          {heyDraftUrl ? (
            <a
              className="roi-receipt-no-print mt-2 inline-flex text-sm text-[#d4af6a]"
              href={heyDraftUrl}
              target="_blank"
              rel="noreferrer"
              data-testid="roi-receipt-hey-open"
            >
              Open Draft in HEY
            </a>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function ReceiptStat({
  label,
  value,
  title,
}: {
  label: string;
  value: number;
  title: string;
}) {
  return (
    <div className="rounded-lg border border-[#2a353a] px-3 py-2" title={title}>
      <p className="studio-kicker">{label}</p>
      <p className="mt-1 text-2xl">{value}</p>
    </div>
  );
}
