"use client";

import { useState } from "react";
import { shortJobLabel } from "@/lib/price-index";

type PriceIndexEmbedCopyProps = {
  job: string;
};

export function PriceIndexEmbedCopy({ job }: PriceIndexEmbedCopyProps) {
  const [copied, setCopied] = useState(false);
  const label = shortJobLabel(job);
  const snippet = `<iframe src="https://napleslist.com/price-index/embed?job=${job}" width="640" height="400" title="Naples Home Price Index: ${label}" loading="lazy"></iframe>
<p>Source: <a href="https://napleslist.com/price-index">Naples Home Price Index by Naples List</a></p>`;

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-4">
      <pre className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[#f3ede2] p-4 text-xs text-[var(--ink)] whitespace-pre-wrap">
        {snippet}
      </pre>
      <button type="button" className="btn btn-ghost mt-3" onClick={onCopy}>
        {copied ? "Copied" : "Copy embed snippet"}
      </button>
    </div>
  );
}
