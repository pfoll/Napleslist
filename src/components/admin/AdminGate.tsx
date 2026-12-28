"use client";

import { FormEvent, useState } from "react";

export function AdminGate() {
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get("key") ?? "");
    const response = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (response.ok) {
      window.location.reload();
      return;
    }
    setError("That key did not match.");
  }

  return (
    <div className="studio-shell flex min-h-screen items-center justify-center p-6">
      <form onSubmit={onSubmit} className="studio-panel w-full max-w-md p-6">
        <p className="studio-kicker">Naples List Studio</p>
        <h1 className="mt-2 font-serif text-3xl text-[var(--studio-ink)]">Studio lock</h1>
        <p className="mt-3 text-sm text-[var(--studio-muted)]">
          Set ADMIN_ACCESS_KEY in production. Enter the key to open the command center.
        </p>
        <input
          name="key"
          type="password"
          className="mt-5 min-h-12 w-full rounded-lg border border-[var(--studio-line)] bg-white px-4 text-[var(--studio-ink)]"
        />
        <button className="btn btn-teal mt-4 w-full" type="submit">
          Unlock
        </button>
        {error ? <p className="mt-3 text-sm text-[var(--studio-coral)]">{error}</p> : null}
      </form>
    </div>
  );
}
