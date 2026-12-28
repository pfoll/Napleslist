"use client";

import { FormEvent, useState } from "react";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";

export function VendorApplicationForm({ claimSlug }: { claimSlug?: string }) {
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");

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
      }),
    });
    setStatus(response.ok ? "ok" : "error");
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-3 p-6">
      <h2 className="font-serif text-3xl">Apply or inquire</h2>
      <p className="text-[var(--muted)]">
        Questions before you apply or claim a listing? Email{" "}
        <PublicEmailLink className="text-[var(--teal)] underline" />.
      </p>
      <input name="name" required placeholder="Your name" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input name="businessName" required placeholder="Business name" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input name="email" type="email" required placeholder="Email" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input name="phone" placeholder="Phone" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <input name="category" placeholder="Trade category" className="min-h-12 w-full rounded-xl border border-[var(--border)] px-4" />
      <textarea name="message" required placeholder="Tell us about the business" className="min-h-28 w-full rounded-xl border border-[var(--border)] px-4 py-3" />
      <button className="btn btn-teal" type="submit">
        Send inquiry
      </button>
      {status === "ok" ? <p className="text-[var(--teal)]">Received. Patrick will follow up.</p> : null}
      {status === "error" ? <p className="text-[var(--coral)]">Please check the form and try again.</p> : null}
    </form>
  );
}
