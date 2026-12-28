"use client";

import { FormEvent, useState } from "react";
import { captureVendorQuoteSubmit } from "@/lib/posthog-client";

type QuoteModalProps = {
  vendorSlug: string;
  vendorName: string;
  category?: string;
  buttonLabel?: string;
};

export function QuoteModal({
  vendorSlug,
  vendorName,
  category = "",
  buttonLabel = "Request a Quote / Callback",
}: QuoteModalProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "quote-request",
        name: form.get("name"),
        email: form.get("email"),
        phone: form.get("phone"),
        vendorSlug,
        message: form.get("message"),
      }),
    });
    setStatus(response.ok ? "ok" : "error");
    if (response.ok) {
      captureVendorQuoteSubmit({
        vendor_slug: vendorSlug,
        category,
      });
    }
  }

  return (
    <>
      <button className="btn btn-coral" type="button" onClick={() => setOpen(true)}>
        {buttonLabel}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-serif text-3xl">Ask {vendorName} to call</h2>
              <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <form onSubmit={onSubmit} className="mt-5 space-y-3">
              <input name="name" required placeholder="Your name" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
              <input name="email" type="email" required placeholder="Email" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
              <input name="phone" placeholder="Phone" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
              <textarea name="message" required placeholder="What do you need?" className="min-h-28 w-full rounded-xl border border-[var(--border)] px-4 py-3" />
              <button className="btn btn-teal w-full" type="submit">
                Send request
              </button>
              {status === "ok" ? <p className="text-[var(--teal)]">Request received. We will pass it along.</p> : null}
              {status === "error" ? <p className="text-[var(--coral)]">Please check the form and try again.</p> : null}
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
