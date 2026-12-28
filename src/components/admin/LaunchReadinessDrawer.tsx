"use client";

import { useEffect, useState } from "react";
import {
  LAUNCH_READINESS_ITEMS,
  launchReadinessPillLabel,
} from "@/lib/launch-readiness";

export function LaunchReadinessDrawer() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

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
        {launchReadinessPillLabel()}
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
              Five remaining items before the Jan 15 launch window. Outreach stays paused until then.
            </p>
            <ol className="mt-6 space-y-3">
              {LAUNCH_READINESS_ITEMS.map((item, index) => (
                <li
                  key={item.id}
                  className="rounded-2xl border border-white/8 p-4"
                  data-testid={`launch-readiness-item-${item.id}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="studio-mono text-[11px] text-[#8aa0a8]">
                      {index + 1} · {item.category}
                    </p>
                    <span className="studio-provenance">Open</span>
                  </div>
                  <p className="mt-2 font-medium text-[#e8eef0]">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-[#8aa0a8]">{item.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </>
  );
}
