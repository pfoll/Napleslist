"use client";

import { useCallback, useEffect, useState } from "react";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import type { LaunchReadinessItem, LaunchReadinessSnapshot } from "@/lib/launch-readiness";

async function fetchSnapshot(): Promise<LaunchReadinessSnapshot | null> {
  const response = await fetch("/api/admin/launch-readiness", { cache: "no-store" });
  if (!response.ok) return null;
  return (await response.json()) as LaunchReadinessSnapshot;
}

function toolStatusCopy(tool: NonNullable<LaunchReadinessItem["tools"]>[number]): string {
  if (tool.envDetected || tool.connected) return "Connected";
  if (tool.manualDone) return "Marked done in Studio";
  return "Not connected";
}

export function LaunchReadinessTrigger({
  className = "",
}: {
  className?: string;
}) {
  const [label, setLabel] = useState("Launch Readiness");
  const [openCount, setOpenCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetchSnapshot().then((next) => {
      if (!next || cancelled) return;
      setLabel(next.pillLabel);
      setOpenCount(next.openCount);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <button
      type="button"
      className={
        className ||
        `rounded-full border px-3 py-1.5 text-sm ${
          openCount > 0
            ? "border-[rgba(255,107,107,0.35)] bg-[rgba(255,107,107,0.08)] text-[var(--nl-attention)]"
            : "border-[var(--nl-border)] text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
        }`
      }
      data-testid="launch-readiness-open"
      onClick={() => window.dispatchEvent(new CustomEvent("studio:open-launch-readiness"))}
    >
      {label}
    </button>
  );
}

export function LaunchReadinessDrawer({
  controlledOpen,
  onOpenChange,
  showTrigger = true,
}: {
  controlledOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
} = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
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
    function onOpenEvent() {
      setOpen(true);
    }
    function onCloseDrawers() {
      setOpen(false);
    }
    window.addEventListener("studio:open-launch-readiness", onOpenEvent);
    window.addEventListener("studio:close-drawers", onCloseDrawers);
    return () => {
      window.removeEventListener("studio:open-launch-readiness", onOpenEvent);
      window.removeEventListener("studio:close-drawers", onCloseDrawers);
    };
  }, [setOpen]);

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
  }, [open, refresh, setOpen]);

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
  const openCount = snapshot?.openCount ?? 0;

  return (
    <>
      {showTrigger ? (
        <button
          type="button"
          className={`rounded-full border px-3 py-1.5 text-sm ${
            openCount > 0
              ? "border-[rgba(255,107,107,0.35)] bg-[rgba(255,107,107,0.08)] text-[var(--nl-attention)]"
              : "border-[var(--nl-border)] text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
          }`}
          data-testid="launch-readiness-open"
          aria-expanded={open}
          aria-controls="launch-readiness-drawer"
          onClick={() => setOpen(true)}
        >
          {pillLabel}
        </button>
      ) : null}
      <div
        className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-200 ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button
          type="button"
          aria-label="Close launch readiness"
          className="studio-overlay absolute inset-0"
          onClick={() => setOpen(false)}
        />
        <aside
          id="launch-readiness-drawer"
          data-testid="launch-readiness-drawer"
          className={`studio-drawer absolute inset-y-0 right-0 flex w-full max-w-md flex-col transition-transform duration-300 ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="launch-readiness-title"
          aria-hidden={!open}
        >
          <div className="flex items-center justify-between border-b border-[var(--studio-line)] px-6 py-4">
            <p className="studio-kicker">Studio</p>
            <button
              type="button"
              className="rounded-full px-3 py-1.5 text-sm text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
              data-testid="launch-readiness-close"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-7">
            <h2 id="launch-readiness-title" className="font-serif text-3xl leading-tight text-[var(--studio-ink)]">
              Launch Readiness
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--studio-muted)]">
              Live directory checks and operational gates. Outreach stays paused until Jan 15.
            </p>
            <ol className="mt-6 space-y-3">
              {(snapshot?.items ?? []).map((item, index) => (
                <li
                  key={item.id}
                  className="rounded-2xl border border-[var(--studio-line)] bg-[var(--studio)] p-4"
                  data-testid={`launch-readiness-item-${item.id}`}
                  data-status={item.status}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="studio-mono text-[11px] text-[var(--studio-muted)]">
                      {index + 1} · {item.category}
                    </p>
                    <div className="flex items-center gap-2">
                      <ProvenancePill
                        tag={{ kind: item.provenance, title: item.provenanceTitle }}
                      />
                      <span className="studio-provenance">
                        {item.status === "DONE" ? "Done" : "Open"}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 font-medium text-[var(--studio-ink)]">{item.title}</p>
                  {item.countLabel ? (
                    <p className="mt-1 text-sm text-[var(--studio-ink-soft)]">{item.countLabel}</p>
                  ) : null}
                  <p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">{item.detail}</p>
                  {item.completedAtDisplay ? (
                    <p className="mt-2 text-xs text-[var(--studio-muted)]">
                      Updated {item.completedAtDisplay}
                    </p>
                  ) : null}
                  {item.tools ? (
                    <ul className="mt-3 space-y-2">
                      {item.tools.map((tool) => (
                        <li
                          key={tool.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--studio-line)] bg-white px-3 py-2"
                          data-testid={`launch-readiness-tool-${tool.id}`}
                        >
                          <div>
                            <p className="text-sm text-[var(--studio-ink)]">{tool.name}</p>
                            <p className="text-xs text-[var(--studio-muted)]">
                              {toolStatusCopy(tool)}
                            </p>
                          </div>
                          {tool.envDetected || (tool.liveConnected && tool.connected && !tool.manualDone) ? (
                            <span className="studio-provenance">Connected</span>
                          ) : (
                            <button
                              type="button"
                              className="rounded-full border border-[var(--studio-line)] px-3 py-1 text-xs text-[var(--studio-ink-soft)] hover:text-[var(--studio-ink)]"
                              data-testid={`launch-readiness-toggle-${tool.id}`}
                              disabled={busyKey === `${item.id}:${tool.id}`}
                              onClick={() => void toggle(item, tool.id)}
                            >
                              {tool.connected ? "Mark open" : "Mark Done"}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {item.canToggle ? (
                    <button
                      type="button"
                      className="mt-3 rounded-full border border-[var(--studio-line)] px-3 py-1.5 text-sm text-[var(--studio-ink-soft)] hover:text-[var(--studio-ink)]"
                      data-testid={`launch-readiness-toggle-${item.id}`}
                      disabled={busyKey === item.id}
                      onClick={() => void toggle(item)}
                    >
                      {item.status === "DONE" ? "Mark open" : "Mark Done"}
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
