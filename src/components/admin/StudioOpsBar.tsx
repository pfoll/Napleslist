"use client";

import { useEffect, useState } from "react";

type HealthPayload = {
  storage?: { label?: string; mode?: string };
  stripeConfigured?: boolean;
};

export function StudioOpsBar() {
  const [storageLabel, setStorageLabel] = useState("Checking storage…");
  const [stripeLive, setStripeLive] = useState<boolean | null>(null);
  const [linkLabel, setLinkLabel] = useState("");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/health");
        const data = (await response.json()) as HealthPayload;
        if (!cancelled) {
          setStorageLabel(`Storage: ${data.storage?.label ?? "Unknown"}`);
          setStripeLive(Boolean(data.stripeConfigured));
        }
      } catch {
        if (!cancelled) {
          setStorageLabel("Storage: Unavailable");
          setStripeLive(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function testLink() {
    setTesting(true);
    setLinkLabel("Testing Grok Bot link…");
    try {
      const response = await fetch("/api/webhook-test", { method: "POST" });
      const data = (await response.json()) as { label?: string; error?: string };
      setLinkLabel(data.label ?? data.error ?? `HTTP ${response.status}`);
    } catch {
      setLinkLabel("Could not reach webhook test");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="border-b border-white/10 px-4 py-2">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-[#8aa0a8]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="studio-mono rounded-full border border-white/10 px-2.5 py-1">
            {storageLabel}
          </span>
          <span
            className={`studio-mono rounded-full border px-2.5 py-1 ${
              stripeLive
                ? "border-[#2a9d8f]/50 text-[#8ee0d4]"
                : "border-white/10 text-[#8aa0a8]"
            }`}
          >
            {stripeLive == null
              ? "Stripe: Checking"
              : stripeLive
                ? "Stripe: Live"
                : "Stripe: Off"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {linkLabel ? <span className="studio-mono text-[#d4af6a]">{linkLabel}</span> : null}
          <button
            className="rounded-full border border-white/10 px-3 py-1 text-xs text-[#d5e0e3] hover:border-white/20"
            type="button"
            onClick={() => void testLink()}
            disabled={testing}
          >
            Test Grok Bot Link
          </button>
        </div>
      </div>
    </div>
  );
}
