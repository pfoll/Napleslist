"use client";

import { useEffect, useState } from "react";

import { STORAGE_UNAVAILABLE_BANNER } from "@/lib/storage-banner";

type HealthPayload = {
  storageAvailable?: boolean;
  state?: string;
  lastErrorClass?: string | null;
};

export function StorageUnavailableBanner() {
  const [unavailable, setUnavailable] = useState(false);
  const [errorClass, setErrorClass] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/admin/storage-health");
        if (response.status === 401) return;
        const data = (await response.json()) as HealthPayload;
        if (cancelled) return;
        const down =
          response.status === 503 ||
          data.storageAvailable === false ||
          data.state === "unavailable";
        setUnavailable(down);
        setErrorClass(data.lastErrorClass ?? null);
      } catch {
        if (!cancelled) {
          setUnavailable(true);
          setErrorClass("fetch-failed");
        }
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (!unavailable) return null;

  return (
    <div
      role="alert"
      data-testid="storage-unavailable-banner"
      className="border-b border-[var(--studio-gold)] bg-[color-mix(in_srgb,var(--studio-gold)_18%,white)] px-4 py-3 text-sm text-[var(--studio-ink)]"
    >
      <p className="font-medium">{STORAGE_UNAVAILABLE_BANNER}</p>
      <p className="mt-1 text-[var(--studio-muted)]">
        Studio is showing nothing rather than seed or stale memory data.
        {errorClass ? ` (${errorClass})` : ""}
      </p>
    </div>
  );
}
