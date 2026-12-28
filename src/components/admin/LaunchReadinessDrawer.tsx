"use client";

import { useCallback, useEffect, useState } from "react";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import type { LaunchReadinessItem, LaunchReadinessSnapshot } from "@/lib/launch-readiness";

async function fetchSnapshot(): Promise<LaunchReadinessSnapshot | null> {
  const response = await fetch("/api/admin/launch-readiness", { cache: "no-store" });
  if (!response.ok) return null;
  return (await response.json()) as LaunchReadinessSnapshot;
}

export function LaunchReadinessDrawer() {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<LaunchReadinessSnapshot | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const next = await fetchSnapshot();
    if (next) setSnapshot(next);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    void refresh();
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, refresh]);

  async function toggle(item: LaunchReadinessItem, toolId?: string) {
    const done = toolId
      ? Boolean(item.tools?.find((tool) => tool.id === toolId)?.connected)
      : item.status === "DONE";
    const key = toolId ? `${item.id}:${toolId}` : item.id;
    setBusyKey(key);
    try {
      const response = await fetch("/api/admin/launch-readiness", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: done ? "reopen" : "mark-done",
          gateId: item.id,
          toolId,
        }),
      });
      if (!response.ok) return;
      const next = (await response.json()) as LaunchReadinessSnapshot;
      setSnapshot(next);
    } finally {
      setBusyKey(null);
    }
  }

  const pillLabel = snapshot?.pillLabel ?? "Launch Readiness";

  return (
    <>
      <button
        type="button"
        className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-[#9bb0b6] hover:border-white/20 hover:text-white"
        data-testid="launch-readiness-open"
        aria-expanded={open}
        aria-controls="launch-readiness-drawer"
        onClick={() => setOpen(true)}
      >
        {pillLabel}
      </button>
      <div
        className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-200 ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button
          type="button"
          aria-label="Close launch readiness"
          className="absolute inset-0 bg-black/45"
          onClick={() => setOpen(false)}
        />
        <aside
          id="launch-readiness-drawer"
          data-testid="launch-readiness-drawer"
          className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-white/10 bg-[#0c1115] shadow-[-24px_0_60px_rgba(0,0,0,0.35)] transition-transform duration-300 ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="launch-readiness-title"
          aria-hidden={!open}
        >
          <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
            <p className="studio-kicker">Studio</p>
            <button
              type="button"
              className="rounded-full px-3 py-1.5 text-sm text-[#9bb0b6] hover:text-white"
              data-testid="launch-readiness-close"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-7">
            <h2 id="launch-readiness-title" className="font-serif text-3xl leading-tight">
              Launch Readiness (Gap List)
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#8aa0a8]">
              Live directory checks and operational gates. Outreach stays paused until Jan 15.
            </p>
            <ol className="mt-6 space-y-3">
              {(snapshot?.items ?? []).map((item, index) => (
                <li
                  key={item.id}
                  className="rounded-2xl border border-white/8 p-4"
                  data-testid={`launch-readiness-item-${item.id}`}
                  data-status={item.status}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="studio-mono text-[11px] text-[#8aa0a8]">
                      {index + 1} · {item.category}
                    </p>
                    <div className="flex items-center gap-2">
                      <ProvenancePill
                        tag={{ kind: item.provenance, title: item.provenanceTitle }}
                      />
                      <span className="studio-provenance">{item.status === "DONE" ? "Done" : "Open"}</span>
                    </div>
                  </div>
                  <p className="mt-2 font-medium text-[#e8eef0]">{item.title}</p>
                  {item.countLabel ? (
                    <p className="mt-1 text-sm text-[#d5e0e3]">{item.countLabel}</p>
                  ) : null}
                  <p className="mt-1 text-sm leading-6 text-[#8aa0a8]">{item.detail}</p>
                  {item.completedAtDisplay ? (
                    <p className="mt-2 text-xs text-[#8aa0a8]">
                      Updated {item.completedAtDisplay}
                    </p>
                  ) : null}
                  {item.tools ? (
                    <ul className="mt-3 space-y-2">
                      {item.tools.map((tool) => (
                        <li
                          key={tool.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/8 px-3 py-2"
                          data-testid={`launch-readiness-tool-${tool.id}`}
                        >
                          <div>
                            <p className="text-sm text-[#e8eef0]">{tool.name}</p>
                            <p className="text-xs text-[#8aa0a8]">
                              {tool.envDetected
                                ? "Connected from environment"
                                : tool.liveConnected && tool.connected && !tool.manualDone
                                  ? "Connected from live integration"
                                  : tool.manualDone
                                    ? "Marked done in Studio"
                                    : "Not connected"}
                            </p>
                          </div>
                          {tool.envDetected ? (
                            <span className="studio-provenance">Connected</span>
                          ) : (
                            <button
                              type="button"
                              className="rounded-full border border-white/10 px-3 py-1 text-xs text-[#d5e0e3] hover:text-white"
                              data-testid={`launch-readiness-toggle-${tool.id}`}
                              disabled={busyKey === `${item.id}:${tool.id}`}
                              onClick={() => void toggle(item, tool.id)}
                            >
                              {tool.connected ? "Reopen" : "Mark Done"}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {item.canToggle ? (
                    <button
                      type="button"
                      className="mt-3 rounded-full border border-white/10 px-3 py-1.5 text-sm text-[#d5e0e3] hover:text-white"
                      data-testid={`launch-readiness-toggle-${item.id}`}
                      disabled={busyKey === item.id}
                      onClick={() => void toggle(item)}
                    >
                      {item.status === "DONE" ? "Reopen" : "Mark Done"}
                    </button>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </>
  );
}
