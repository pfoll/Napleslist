"use client";

import { useState } from "react";

export function EmbedSealStudio({ embed }: { embed: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(embed);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="card min-w-0 p-7">
      <p className="eyebrow">Embeddable seal studio</p>
      <h2 className="mt-2 font-serif text-3xl">Place the seal on your own site</h2>
      <p className="mt-3 text-[var(--muted)]">
        Claimed Preferred Vendors can publish this 2027 seal. It links to the live Naples List profile.
      </p>
      <pre className="mt-5 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-2xl bg-[#f3ede2] p-4 text-sm">
        {embed}
      </pre>
      <button className="btn btn-teal mt-4" type="button" onClick={copy}>
        {copied ? "Copied" : "Copy embed code"}
      </button>
    </div>
  );
}
