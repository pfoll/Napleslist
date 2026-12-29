"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buildCommandPaletteItems,
  commandPaletteActiveItem,
  moveCommandPaletteIndex,
  searchCommandPalette,
  type CommandPaletteItem,
  type CommandPaletteInput,
} from "@/lib/studio-command-palette";

export function CommandPalette({
  open,
  onOpenChange,
  catalog,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalog?: CommandPaletteInput;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const items = useMemo(() => buildCommandPaletteItems(catalog), [catalog]);
  const results = useMemo(() => searchCommandPalette(items, query), [items, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (activeIndex < results.length) return;
    setActiveIndex(results.length === 0 ? 0 : results.length - 1);
  }, [results.length, activeIndex]);

  function go(item: CommandPaletteItem) {
    onOpenChange(false);
    if (item.href.startsWith("/admin?panel=launch-readiness")) {
      window.dispatchEvent(new CustomEvent("studio:open-launch-readiness"));
      if (window.location.pathname !== "/admin") router.push("/admin");
      return;
    }
    router.push(item.href);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const next = !open;
        if (next) {
          window.dispatchEvent(new CustomEvent("studio:close-drawers"));
        }
        onOpenChange(next);
        return;
      }
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => moveCommandPaletteIndex(current, 1, results.length));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) => moveCommandPaletteIndex(current, -1, results.length));
        return;
      }
      if (event.key === "Enter") {
        const item = commandPaletteActiveItem(results, activeIndex);
        if (!item) return;
        event.preventDefault();
        onOpenChange(false);
        if (item.href.startsWith("/admin?panel=launch-readiness")) {
          window.dispatchEvent(new CustomEvent("studio:open-launch-readiness"));
          if (window.location.pathname !== "/admin") router.push("/admin");
          return;
        }
        router.push(item.href);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange, results, activeIndex, router]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70]" data-testid="command-palette">
      <button
        type="button"
        aria-label="Close command palette"
        className="absolute inset-0 bg-[rgba(31,42,46,0.2)] backdrop-blur-[1px]"
        onClick={() => onOpenChange(false)}
      />
      <div
        className="relative mx-auto mt-[12vh] w-[min(560px,calc(100%-1.5rem))] overflow-hidden rounded-[14px] border border-[var(--nl-border)] bg-[var(--nl-surface)] shadow-[var(--nl-shadow-pop)]"
        role="listbox"
        aria-label="Studio command palette"
      >
        <div className="border-b border-[var(--nl-border)] px-4 py-3">
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search drafts, vendors, categories, tools..."
            data-testid="command-palette-input"
            aria-activedescendant={
              results[activeIndex] ? `command-palette-option-${results[activeIndex].id}` : undefined
            }
            className="min-h-11 w-full border-0 bg-transparent text-[14px] text-[var(--nl-ink)] outline-none placeholder:text-[var(--nl-ink-3)]"
          />
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((item, index) => {
            const selected = index === activeIndex;
            return (
              <li key={item.id} role="presentation">
                <button
                  type="button"
                  id={`command-palette-option-${item.id}`}
                  role="option"
                  aria-selected={selected}
                  className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 text-left ${
                    selected
                      ? "bg-[rgba(14,86,100,0.12)] text-[var(--nl-teal)]"
                      : "hover:bg-[rgba(14,86,100,0.08)] hover:text-[var(--nl-teal)]"
                  }`}
                  data-testid="command-palette-item"
                  data-active={selected ? "true" : "false"}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => go(item)}
                >
                  <span>
                    <span className="block text-[13.5px] font-medium text-[var(--nl-ink)]">
                      {item.label}
                    </span>
                    <span className="text-[12px] text-[var(--nl-ink-3)]">{item.group}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--nl-ink-3)]">↵</span>
                </button>
              </li>
            );
          })}
          {results.length === 0 ? (
            <li className="px-3 py-6 text-[13.5px] text-[var(--nl-ink-2)]">
              No matches for that search.
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}

export function CommandPaletteTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="hidden h-9 w-[240px] items-center gap-2 rounded-[10px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-3 text-[13px] text-[var(--nl-ink-3)] transition hover:border-[var(--nl-border-strong)] hover:bg-[var(--nl-surface-hover)] lg:flex"
      data-testid="command-palette-trigger"
      onClick={() => {
        window.dispatchEvent(new CustomEvent("studio:close-drawers"));
        onClick();
      }}
      aria-label="Search or jump (Cmd+K)"
    >
      <span aria-hidden="true">⌕</span>
      <span className="flex-1 text-left">Search or jump...</span>
      <kbd className="rounded border border-[var(--nl-border)] bg-[var(--nl-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--nl-ink-2)]">
        ⌘K
      </kbd>
    </button>
  );
}
