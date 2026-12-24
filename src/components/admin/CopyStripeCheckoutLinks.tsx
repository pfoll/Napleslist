"use client";

import { useState } from "react";
import { stripeCheckoutLinks } from "@/lib/stripe-links";

export function CopyStripeCheckoutLinks({
  compact = false,
}: {
  compact?: boolean;
}) {
  const links = stripeCheckoutLinks();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [open, setOpen] = useState(!compact);

  async function copy(id: string, href: string, external: boolean) {
    const value = external ? href : `${window.location.origin}${href}`;
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1600);
  }

  return (
    <div className={compact ? "mt-4" : ""}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="studio-kicker">Copy Stripe Checkout Link</p>
        {compact ? (
          <button
            className="rounded-full border border-white/10 px-3 py-1 text-xs text-[#d5e0e3] hover:border-white/20"
            type="button"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Hide links" : "Show links"}
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="mt-3 grid gap-2">
          {links.map((link) => (
            <div
              key={link.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2"
            >
              <div>
                <p className="text-sm">{link.label}</p>
                <p className="studio-mono text-xs text-[#8aa0a8]">{link.priceLabel}</p>
              </div>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => void copy(link.id, link.href, link.external)}
              >
                {copiedId === link.id ? "Copied" : "Copy"}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
