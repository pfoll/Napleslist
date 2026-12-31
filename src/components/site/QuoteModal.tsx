"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { captureVendorQuoteSubmit } from "@/lib/posthog-client";
import { readPersistedPartnerRef } from "@/lib/partner-ref-client";

type QuoteModalProps = {
  vendorSlug: string;
  vendorId?: string;
  vendorName: string;
  category?: string;
  buttonLabel?: string;
};

export function QuoteModal({
  vendorSlug,
  vendorId,
  vendorName,
  category = "",
  buttonLabel = "Request a Quote / Callback",
}: QuoteModalProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");
  const [clientSubmissionId] = useState(() => crypto.randomUUID());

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
        company_website: form.get("company_website"),
        smsConsent: form.get("smsConsent") === "on",
        smsConsentForm: "quote-request",
        partnerRef: readPersistedPartnerRef() ?? undefined,
        clientSubmissionId,
      }),
    });
    setStatus(response.ok ? "ok" : "error");
    if (response.ok) {
      captureVendorQuoteSubmit({
        vendor_id: vendorId,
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
              <h2 className="font-serif text-3xl">Request a callback from {vendorName}</h2>
              <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <form onSubmit={onSubmit} className="mt-5 space-y-3">
              <label className="block text-sm text-[var(--muted)]">
                Your name
                <input
                  name="name"
                  required
                  autoComplete="name"
                  placeholder="Jane Homeowner"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--border)] px-4 text-[var(--ink)]"
                />
              </label>
              <label className="block text-sm text-[var(--muted)]">
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="hello@napleslist.com"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--border)] px-4 text-[var(--ink)]"
                />
              </label>
              <label className="block text-sm text-[var(--muted)]">
                Phone
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="(239) 555-0100"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--border)] px-4 text-[var(--ink)]"
                />
              </label>
              <label className="flex items-start gap-3 text-sm text-[var(--muted)]">
                <input name="smsConsent" type="checkbox" className="mt-1" />
                <span>
                  Yes, text me. I agree to receive text messages from Naples List about this quote request at the phone number above. Message frequency varies. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. Consent is not a condition of purchase. See our{" "}
                  <Link href="/privacy" className="underline">Privacy Policy</Link> and{" "}
                  <Link href="/terms" className="underline">Terms of Use</Link>.
                </span>
              </label>
              <input
                name="company_website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
                defaultValue=""
              />
              <label className="block text-sm text-[var(--muted)]">
                What do you need?
                <textarea
                  name="message"
                  required
                  placeholder="Briefly describe the job"
                  className="mt-1.5 min-h-28 w-full rounded-xl border border-[var(--border)] px-4 py-3 text-[var(--ink)]"
                />
              </label>
              <button className="btn btn-teal w-full" type="submit">
                Send request
              </button>
              {status === "ok" ? (
                <p className="text-[var(--teal)]">
                  Request received. Thanks for reaching out. To reach this business directly, call the number or visit the website on its listing.
                </p>
              ) : null}
              {status === "error" ? <p className="text-[var(--coral)]">Please check the form and try again.</p> : null}
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
