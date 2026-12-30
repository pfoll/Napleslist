"use client";

import { useEffect, useRef, useState } from "react";
import { DecisionMakerUploadPanel } from "@/components/admin/DecisionMakerUploadPanel";

type HealthPayload = {
  storage?: { label?: string; mode?: string };
  stripeConfigured?: boolean;
};

/**
 * Advanced diagnostics live behind Settings so founder-facing chrome stays clean.
 * Storage labels, Stripe probe status, and Grok Bot link tests stay here.
 */
export function StudioOpsBar({
  preview,
  demandRadarUpload,
}: {
  preview?: boolean;
  demandRadarUpload?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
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
          setStorageLabel(data.storage?.label ?? "Unknown");
          setStripeLive(Boolean(data.stripeConfigured));
        }
      } catch {
        if (!cancelled) {
          setStorageLabel("Unavailable");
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
        className="rounded-full px-3 py-1.5 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        data-testid="studio-settings-open"
      >
        Settings
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[var(--studio-line)] bg-white p-4 shadow-[0_18px_50px_rgba(22,34,38,0.12)]">
          <p className="studio-kicker">Studio settings</p>
          {preview ? (
            <p className="mt-3 text-xs text-[var(--studio-gold)]">
              Preview mode: ADMIN_ACCESS_KEY is unset, so Studio is open for inspection.
            </p>
          ) : null}

          {demandRadarUpload ? (
            <div className="mt-4 border-t border-[var(--studio-line)] pt-4">
              <p className="text-sm font-medium text-[var(--studio-ink)]">Demand Radar matrix</p>
              <div className="mt-2">{demandRadarUpload}</div>
            </div>
          ) : null}

          <div className="mt-4 border-t border-[var(--studio-line)] pt-4">
            <p className="text-sm font-medium text-[var(--studio-ink)]">
              Private decision makers
            </p>
            <div className="mt-2">
              <DecisionMakerUploadPanel />
            </div>
          </div>

          <button
            type="button"
            className="mt-4 text-xs font-semibold text-[var(--studio-teal)]"
            onClick={() => setShowAdvanced((value) => !value)}
            data-testid="studio-settings-advanced"
          >
            {showAdvanced ? "Hide advanced diagnostics" : "Show advanced diagnostics"}
          </button>

          {showAdvanced ? (
            <div className="mt-3 space-y-2 rounded-xl border border-[var(--studio-line)] bg-[var(--studio)] p-3">
              <p className="studio-mono text-xs text-[var(--studio-muted)]">
                Storage label: {storageLabel}
              </p>
              <p
                className={`studio-mono text-xs ${
                  stripeLive ? "text-[var(--studio-teal)]" : "text-[var(--studio-muted)]"
                }`}
              >
                {stripeLive == null
                  ? "Billing probe: Checking"
                  : stripeLive
                    ? "Billing probe: Live"
                    : "Billing probe: Off"}
              </p>
              <button
                className="rounded-full border border-[var(--studio-line)] px-3 py-1.5 text-xs text-[var(--studio-ink-soft)] hover:border-[rgba(14,86,100,0.35)]"
                type="button"
                onClick={() => void testLink()}
                disabled={testing}
              >
                Run webhook diagnostics
              </button>
              {linkLabel ? (
                <p className="studio-mono text-xs text-[var(--studio-gold)]">{linkLabel}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
