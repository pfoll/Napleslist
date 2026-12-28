"use client";

import { useEffect, useState } from "react";
import { formatMonthlyRoiReceipt } from "@/lib/roi-receipt";
import type { Vendor, VendorEventCounters } from "@/lib/types";

export function RoiReceiptModal({
  vendor,
  counters,
  onClose,
}: {
  vendor: Vendor;
  counters: VendorEventCounters;
  onClose: () => void;
}) {
  const receipt = formatMonthlyRoiReceipt(vendor, counters);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copyReceipt() {
    await navigator.clipboard.writeText(receipt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roi-receipt-title"
      data-testid="roi-receipt-modal"
      onClick={onClose}
    >
      <div
        className="studio-panel w-full max-w-xl p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="studio-kicker">Monthly Vendor ROI Receipt</p>
        <h2 id="roi-receipt-title" className="mt-2 font-serif text-3xl">
          {vendor.displayName}
        </h2>
        <p className="mt-2 text-sm text-[#9bb0b6]">
          Exact tracked counters from the live listing. Zeros stay zeros.
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          <ReceiptStat label="Profile Views" value={counters.profile_views} />
          <ReceiptStat label="Direct Call Clicks" value={counters.call_clicks} />
          <ReceiptStat label="Website Clicks" value={counters.website_clicks} />
          <ReceiptStat label="Quote Requests" value={counters.quote_requests} />
        </dl>
        <pre
          className="mt-5 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#12181b] p-4 text-xs"
          data-testid="roi-receipt-text"
        >
          {receipt}
        </pre>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            className="btn btn-gold"
            type="button"
            data-testid="roi-receipt-copy"
            onClick={copyReceipt}
          >
            {copied ? "Copied!" : "Copy Receipt"}
          </button>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ReceiptStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-[#2a353a] px-3 py-2">
      <p className="studio-kicker">{label}</p>
      <p className="mt-1 text-2xl">{value}</p>
    </div>
  );
}
