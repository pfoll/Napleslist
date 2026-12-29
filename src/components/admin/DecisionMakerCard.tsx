"use client";

import { useState, type FormEvent } from "react";
import { isPhoneLike, isValidEmail, personName, type DecisionMakerCardModel } from "@/lib/outreach-channel";
import type { Vendor } from "@/lib/types";

const inputClass =
  "min-h-9 w-full rounded-lg border border-[var(--nl-border)] bg-white px-2.5 text-[13px]";

export async function saveVendorContact(id: string, patch: Partial<Vendor>): Promise<void> {
  const response = await fetch("/api/vendors", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, patch }),
  });
  if (!response.ok) throw new Error("Could not save contact");
}

function ContactRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-wrap gap-x-2">
      <dt className="text-[var(--nl-ink-3)]">{label}</dt>
      <dd className="studio-mono min-w-0 break-all text-[var(--nl-ink)]">{value}</dd>
    </div>
  );
}

export function DecisionMakerCard({
  model,
  vendor,
  onSaved,
  testId = "decision-maker-card",
}: {
  model: DecisionMakerCardModel;
  vendor?: Vendor | null;
  onSaved?: (patch: Partial<Vendor>) => void;
  testId?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!vendor || !onSaved) return;
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const name = personName(read("name"), vendor.name, vendor.displayName);
    const title = read("title");
    const email = read("email");
    const phone = read("phone");
    if (!name || !title) return setError("Enter the person's name and their title.");
    if (email && !isValidEmail(email)) return setError("Enter a valid email address.");
    if (phone && !isPhoneLike(phone)) return setError("Enter a valid phone number.");
    const patch: Partial<Vendor> = {
      decisionMakerName: name,
      decisionMakerTitle: title,
      decisionMakerEmail: email || null,
      decisionMakerPhone: phone || null,
    };
    setBusy(true);
    setError("");
    try {
      await saveVendorContact(vendor.id, patch);
      onSaved(patch);
      setEditing(false);
    } catch {
      setError("Could not save this contact.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="rounded-[14px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-3.5 py-3"
      data-testid={testId}
      aria-label="Decision maker"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="studio-kicker">Decision Maker</p>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
            model.verified
              ? "border-[rgba(26,127,90,0.3)] bg-[var(--nl-observed-bg)] text-[var(--nl-observed)]"
              : "border-[rgba(197,160,89,0.5)] bg-[var(--nl-gold-tint)] text-[var(--nl-gold-ink)]"
          }`}
          data-testid="decision-maker-badge"
        >
          {model.badge}
        </span>
      </div>

      {model.verified ? (
        <p className="mt-1.5 text-[14px] font-semibold text-[var(--nl-ink)]" data-testid="decision-maker-name">
          {model.name}
          {model.title ? (
            <span className="ml-1.5 text-[12.5px] font-medium text-[var(--nl-ink-2)]">· {model.title}</span>
          ) : null}
        </p>
      ) : (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-[var(--nl-ink-2)]">
          <span>No owner, qualifier, or GM recorded</span>
          {vendor && onSaved ? (
            <button
              type="button"
              className="text-[12px] font-medium text-[var(--nl-teal)] underline-offset-2 hover:underline"
              aria-expanded={editing}
              onClick={() => setEditing((open) => !open)}
            >
              {model.enrichNote}
            </button>
          ) : (
            <span className="text-[12px] text-[var(--nl-ink-3)]">{model.enrichNote}</span>
          )}
        </p>
      )}

      <dl className="mt-1.5 grid gap-1 text-[12.5px]">
        {model.directEmail ? <ContactRow label="Direct email" value={model.directEmail} /> : null}
        {model.directPhone ? <ContactRow label="Direct phone" value={model.directPhone} /> : null}
        {model.verified && !model.directEmail && !model.directPhone ? (
          <ContactRow label="Direct contact" value="Not recorded" />
        ) : null}
        {!model.verified || !model.directEmail ? (
          !model.verified || model.companyEmail ? (
            <ContactRow label="Company email" value={model.companyEmail ?? "Not recorded"} />
          ) : null
        ) : null}
        {!model.verified || !model.directPhone ? (
          !model.verified || model.companyPhone ? (
            <ContactRow label="Company phone" value={model.companyPhone ?? "Not recorded"} />
          ) : null
        ) : null}
      </dl>
      {model.source ? (
        <p className="mt-1 text-[11px] text-[var(--nl-ink-3)]">Source: {model.source}</p>
      ) : null}

      {editing && !model.verified ? (
        <form className="mt-3 grid gap-2 sm:grid-cols-2" noValidate onSubmit={(e) => void submit(e)}>
          <input name="name" aria-label="Owner name" placeholder="Name" className={inputClass} />
          <input name="title" aria-label="Owner title" placeholder="Title, e.g. Owner" className={inputClass} />
          <input name="email" type="email" aria-label="Direct email" placeholder="Direct email (optional)" className={inputClass} />
          <input name="phone" type="tel" aria-label="Direct phone" placeholder="Direct phone (optional)" className={inputClass} />
          {error ? <p role="alert" className="text-[12px] text-[var(--nl-attention)] sm:col-span-2">{error}</p> : null}
          <div className="sm:col-span-2">
            <button type="submit" disabled={busy} className="h-9 rounded-[10px] bg-[var(--nl-teal)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50">
              {busy ? "Saving..." : "Save contact"}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
