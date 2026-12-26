"use client";

import { useEffect, useRef, useState } from "react";

type HealthPayload = {
  storage?: { label?: string; mode?: string };
  stripeConfigured?: boolean;
};

export function StudioOpsBar({ preview }: { preview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [storageLabel, setStorageLabel] = useState("Checking storage…");
  const [stripeLive, setStripeLive] = useState<boolean | null>(null);
  const [linkLabel, setLinkLabel] = useState("");
  const [testing, setTesting] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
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
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="rounded-full px-3 py-1.5 text-sm text-[#8aa0a8] hover:text-[#e8eef0]"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        Settings
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-white/10 bg-[#0f151a] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
          <p className="studio-kicker">Studio settings</p>
          {preview ? (
            <p className="mt-3 text-xs text-[#d4af6a]">
              Preview mode: ADMIN_ACCESS_KEY is unset, so Studio is open for inspection.
            </p>
          ) : null}
          <p className="studio-mono mt-3 text-xs text-[#8aa0a8]">{storageLabel}</p>
          <p
            className={`studio-mono mt-2 text-xs ${
              stripeLive ? "text-[#8ee0d4]" : "text-[#8aa0a8]"
            }`}
          >
            {stripeLive == null
              ? "Stripe: Checking"
              : stripeLive
                ? "Stripe: Live"
                : "Stripe: Off"}
          </p>
          <button
            className="mt-4 rounded-full border border-white/10 px-3 py-1.5 text-xs text-[#d5e0e3] hover:border-white/20"
            type="button"
            onClick={() => void testLink()}
            disabled={testing}
          >
            Test Grok Bot Link
          </button>
          {linkLabel ? <p className="studio-mono mt-2 text-xs text-[#d4af6a]">{linkLabel}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
