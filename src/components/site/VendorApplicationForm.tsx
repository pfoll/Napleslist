"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";

export function VendorApplicationForm({
  claimSlug,
  claimBusinessName,
}: {
  claimSlug?: string;
  claimBusinessName?: string;
}) {
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");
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
      <input name="phone" placeholder="Phone" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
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
      {status === "ok" ? <p className="text-[var(--teal)]">Received. Patrick will follow up.</p> : null}
      {status === "error" ? <p className="text-[var(--coral)]">Please check the form and try again.</p> : null}
    </form>
  );
}
