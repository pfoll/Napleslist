"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { persistInternalAnalyticsOptOut } from "@/lib/referral-tracking";

/** Minimal Coastal Light Studio lock screen. Renders zero Studio data. */
export function StudioLockScreen() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const key = String(new FormData(event.currentTarget).get("key") ?? "");
    const response = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (response.ok) {
      persistInternalAnalyticsOptOut(window.localStorage);
      router.refresh();
      return;
    }
    setBusy(false);
    setError("That key did not match.");
  }

  return (
    <div className="studio-shell flex min-h-screen items-center justify-center p-6">
      <form onSubmit={onSubmit} className="studio-panel w-full max-w-md p-6">
        <p className="studio-kicker">Naples List Studio</p>
        <h1 className="mt-2 font-serif text-3xl text-[var(--studio-ink)]">Studio lock</h1>
        <p className="mt-3 text-sm text-[var(--studio-muted)]">
          Enter the access key to open the command center.
        </p>
        <input
          name="key"
          type="password"
          autoComplete="current-password"
          disabled={busy}
          className="mt-5 min-h-12 w-full rounded-lg border border-[var(--studio-line)] bg-white px-4 text-[var(--studio-ink)]"
        />
        <button className="btn btn-teal mt-4 w-full" type="submit" disabled={busy}>
          Unlock
        </button>
        {error ? <p className="mt-3 text-sm text-[var(--studio-coral)]">{error}</p> : null}
      </form>
    </div>
  );
}

/** @deprecated Prefer StudioLockScreen */
export function AdminGate() {
  return <StudioLockScreen />;
}
