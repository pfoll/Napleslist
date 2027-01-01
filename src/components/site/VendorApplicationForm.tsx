"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { readPersistedPartnerRef } from "@/lib/partner-ref-client";

export function VendorApplicationForm({
  claimSlug,
  claimBusinessName,
}: {
  claimSlug?: string;
  claimBusinessName?: string;
}) {
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");
  const [clientSubmissionId] = useState(() => crypto.randomUUID());
  const formRef = useRef<HTMLFormElement>(null);
  const claiming = Boolean(claimSlug && claimBusinessName);

  useEffect(() => {
    if (!claimSlug) return;
    const node = formRef.current ?? document.getElementById("apply");
    if (!node) return;
    const timer = window.setTimeout(() => {
      node.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [claimSlug]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: claimSlug ? "claim-listing" : "vendor-application",
        name: form.get("name"),
        email: form.get("email"),
        phone: form.get("phone"),
        businessName: form.get("businessName"),
        category: form.get("category"),
        vendorSlug: claimSlug,
        message: form.get("message"),
        company_website: form.get("company_website"),
        smsConsent: form.get("smsConsent") === "on",
        smsConsentForm: claimSlug ? "claim-listing" : "vendor-application",
        partnerRef: readPersistedPartnerRef() ?? undefined,
        clientSubmissionId,
      }),
    });
    setStatus(response.ok ? "ok" : "error");
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card space-y-3 p-6">
      <h2 className="font-serif text-3xl">Apply or inquire</h2>
      <p className="text-[var(--muted)]">
        Questions before you apply or claim a listing? Email{" "}
        <PublicEmailLink className="text-[var(--teal)] underline" />.
      </p>
      {claiming ? (
        <p
          className="inline-flex rounded-full border border-[var(--teal)]/30 bg-[rgba(14,86,100,0.08)] px-3 py-1 text-sm font-medium text-[var(--teal)]"
          data-testid="claiming-pill"
        >
          Claiming: {claimBusinessName}
        </p>
      ) : null}
      <input name="name" required placeholder="Your name" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input
        name="businessName"
        required
        placeholder="Business name"
        defaultValue={claimBusinessName ?? ""}
        className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4"
      />
      <input name="email" type="email" required placeholder="Email" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input name="phone" type="tel" placeholder="Phone" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <label className="flex items-start gap-3 text-sm text-[var(--muted)]">
        <input name="smsConsent" type="checkbox" className="mt-1" />
        <span>
          Yes, text me. I agree to receive text messages from Naples List about my listing, application, or inquiry at the phone number above. Message frequency varies. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. Consent is not a condition of purchase. See our{" "}
          <Link href="/privacy" className="underline">Privacy Policy</Link> and{" "}
          <Link href="/terms" className="underline">Terms of Use</Link>.
        </span>
      </label>
      <input name="category" placeholder="Trade category" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input
        name="company_website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
        defaultValue=""
      />
      <textarea name="message" required placeholder="Tell us about the business" className="min-h-28 w-full rounded-xl border border-[var(--border)] px-4 py-3" />
      <button className="btn btn-teal" type="submit">
        Send inquiry
      </button>
      {status === "ok" ? <p className="text-[var(--teal)]">Received. Thanks, we&apos;ll follow up by email.</p> : null}
      {status === "error" ? <p className="text-[var(--coral)]">Please check the form and try again.</p> : null}
    </form>
  );
}
