"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CommandPalette,
  CommandPaletteTrigger,
} from "@/components/admin/CommandPalette";
import {
  LaunchReadinessDrawer,
  LaunchReadinessTrigger,
} from "@/components/admin/LaunchReadinessDrawer";
import { DecisionMakersProvider } from "@/components/admin/DecisionMakersProvider";
import { StudioClientErrorReporter } from "@/components/admin/StudioClientErrorReporter";
import { StorageUnavailableBanner } from "@/components/admin/StorageUnavailableBanner";
import { StudioOpsBar } from "@/components/admin/StudioOpsBar";
import type { CommandPaletteInput } from "@/lib/studio-command-palette";

const primary = [
  { href: "/admin", label: "Today" },
  { href: "/admin/vendors", label: "Vendors" },
  { href: "/admin/demand-radar", label: "Demand Radar" },
  { href: "/admin/relationships", label: "Relationships" },
  { href: "/admin/referrals", label: "Referrals" },
];

const more = [
  { href: "/admin/interactions", label: "Calls & Emails" },
  { href: "/admin/ideas", label: "Ideas Vault" },
  { href: "/admin/memory", label: "Memory & Weights" },
  { href: "/admin/revenue", label: "Revenue & Pacing" },
  { href: "/admin/newsletter", label: "Newsletter Studio" },
  { href: "/", label: "Public site" },
];

export function StudioShell({
  children,
  preview,
  commandCatalog,
  demandRadarUpload,
}: {
  children: React.ReactNode;
  preview: boolean;
  commandCatalog?: CommandPaletteInput;
  demandRadarUpload?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const current =
    primary.find((tab) => tab.href === pathname)?.label ??
    more.find((tab) => tab.href === pathname)?.label ??
    "Studio";

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
      if (!mobileRef.current?.contains(event.target as Node)) setMobileOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
        setMobileOpen(false);
      }
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <DecisionMakersProvider>
    <StudioClientErrorReporter />
    <StorageUnavailableBanner />
    <div className="studio-shell">
      {/* Desktop 60px sticky nav */}
      <header className="sticky top-0 z-40 hidden h-[60px] border-b border-[var(--nl-border)] bg-[rgba(253,251,247,0.9)] backdrop-blur md:block">
        <div className="mx-auto flex h-full max-w-[1440px] items-center gap-6 px-8">
          <Link href="/admin" className="flex items-center gap-3 no-underline" aria-label="Naples List Studio">
            <Image
              src="/brand/naples-list-navbar-light.svg"
              alt="Naples List"
              width={751}
              height={232}
              unoptimized
              className="h-9 w-auto object-contain"
              priority
            />
            <span className="h-5 w-px bg-[var(--nl-border)]" aria-hidden="true" />
            <span className="rounded-md border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--nl-teal)]">
              Studio
            </span>
          </Link>

          <nav className="mx-auto flex h-full items-center gap-1" aria-label="Studio">
            {primary.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-full items-center px-3 text-[14px] no-underline transition ${
                    active
                      ? "font-semibold text-[var(--nl-teal)] after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[var(--nl-teal)]"
                      : "font-medium text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <CommandPaletteTrigger onClick={() => setPaletteOpen(true)} />
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--nl-ink-2)]">
              <span className="h-2 w-2 rounded-full bg-[var(--nl-observed)] ring-4 ring-[var(--nl-observed-bg)]" />
              Live
            </span>
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--nl-ink-2)] hover:bg-[var(--nl-surface-subtle)]"
                aria-label="More"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((value) => !value)}
              >
                ···
              </button>
              {moreOpen ? (
                <div className="absolute right-0 z-30 mt-2 w-56 rounded-[14px] border border-[var(--nl-border)] bg-white p-2 shadow-[var(--nl-shadow-pop)]">
                  <div className="px-2 py-1">
                    <LaunchReadinessTrigger />
                  </div>
                  <div className="px-2 py-1">
                    <StudioOpsBar preview={preview} demandRadarUpload={demandRadarUpload} />
                  </div>
                  <div className="my-1 border-t border-[var(--nl-border)]" />
                  {more.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={`block rounded-[10px] px-3 py-2 text-sm no-underline ${
                        pathname === item.href
                          ? "bg-[rgba(14,86,100,0.08)] text-[var(--nl-teal)]"
                          : "text-[var(--nl-ink-2)] hover:bg-[var(--nl-surface-subtle)]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile 56px header */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-[var(--nl-border)] bg-[rgba(253,251,247,0.95)] px-4 backdrop-blur md:hidden">
        <Image
          src="/brand/naples-list-navbar-light.svg"
          alt="Naples List"
          width={751}
          height={232}
          unoptimized
          className="h-8 w-auto object-contain"
          priority
        />
        <div className="relative" ref={mobileRef}>
          <button
            type="button"
            className="flex h-11 items-center gap-1 rounded-[10px] px-2 text-[15px] font-semibold text-[var(--nl-ink)]"
            aria-haspopup="menu"
            aria-expanded={mobileOpen}
            data-testid="studio-mobile-menu"
            onClick={() => setMobileOpen((value) => !value)}
          >
            {current}
            <span className="text-[var(--nl-ink-3)]" aria-hidden="true">
              ▾
            </span>
          </button>
          {mobileOpen ? (
            <div className="absolute left-0 z-30 mt-1 w-56 rounded-[14px] border border-[var(--nl-border)] bg-white p-2 shadow-[var(--nl-shadow-pop)]">
              {[...primary, ...more].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block rounded-[10px] px-3 py-2 text-sm no-underline ${
                    pathname === item.href
                      ? "bg-[rgba(14,86,100,0.08)] text-[var(--nl-teal)]"
                      : "text-[var(--nl-ink-2)]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 border-t border-[var(--nl-border)] pt-2">
                <LaunchReadinessTrigger />
                <StudioOpsBar preview={preview} demandRadarUpload={demandRadarUpload} />
              </div>
            </div>
          ) : null}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-[10px] text-[var(--nl-ink-2)] hover:bg-[var(--nl-surface-subtle)]"
            aria-label="Search (Cmd+K)"
            data-testid="command-palette-trigger"
            onClick={() => {
              window.dispatchEvent(new CustomEvent("studio:close-drawers"));
              setPaletteOpen(true);
            }}
          >
            ⌕
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 py-6 md:px-8">{children}</div>
      <LaunchReadinessDrawer showTrigger={false} />
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        catalog={commandCatalog}
      />
    </div>
    </DecisionMakersProvider>
  );
}
