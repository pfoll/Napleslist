"use client";

import { FormEvent, useState } from "react";
import { captureRealtorConciergeSignup } from "@/lib/posthog-client";

export function ConciergeNewsletterForm({
  realtorSlug,
  isDemo,
  id = "concierge-newsletter-email",
}: {
  realtorSlug: string;
  isDemo: boolean;
  id?: string;
}) {
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "");
    const response = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        source: `realtor-concierge:${realtorSlug}`,
        company_website: data.get("company_website"),
      }),
    });
    setStatus(response.ok ? "ok" : "error");
    if (response.ok) {
      captureRealtorConciergeSignup({
        realtor_slug: realtorSlug,
        is_demo: isDemo,
      });
      form.reset();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-6 flex flex-col gap-3 sm:flex-row concierge-no-print"
    >
      <label className="sr-only" htmlFor={id}>
        Email address
      </label>
      <input
        id={id}
        name="email"
        type="email"
        required
        placeholder="Your email"
        className="min-h-12 flex-1 rounded-full border border-[var(--border)] bg-white px-5"
      />
      <input
        name="company_website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
        defaultValue=""
      />
      <button className="btn btn-coral" type="submit">
        Get the Wednesday Letter
      </button>
      {status === "ok" ? (
        <p className="text-sm text-[var(--teal)] sm:self-center">
          You are on the Wednesday list.
        </p>
      ) : null}
      {status === "error" ? (
        <p className="text-sm text-[var(--coral)] sm:self-center">
          Please try a valid email.
        </p>
      ) : null}
    </form>
  );
}
