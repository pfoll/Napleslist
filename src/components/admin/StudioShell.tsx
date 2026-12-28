"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LaunchReadinessDrawer } from "@/components/admin/LaunchReadinessDrawer";
import { StudioOpsBar } from "@/components/admin/StudioOpsBar";

const titles: Record<string, string> = {
  "/admin": "Focus",
  "/admin/demand-radar": "Demand Radar",
  "/admin/memory": "Memory & Weights",
  "/admin/interactions": "Calls & Emails",
  "/admin/ideas": "Ideas Vault",
  "/admin/vendors": "Vendors",
  "/admin/relationships": "Relationships",
  "/admin/revenue": "Revenue & Pacing",
  "/admin/newsletter": "Newsletter Studio",
};

const primary = [
  { href: "/admin", label: "Focus" },
  { href: "/admin/demand-radar", label: "Demand Radar" },
  { href: "/admin/vendors", label: "Vendors" },
  { href: "/admin/relationships", label: "Relationships" },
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
}: {
  children: React.ReactNode;
  preview: boolean;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreActive = more.some((item) => item.href === pathname);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="studio-shell">
      <header className="border-b border-white/8 px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div>
            <p className="studio-kicker">Naples List Studio</p>
            <h1 className="mt-1 font-serif text-2xl tracking-tight">
              {titles[pathname] ?? "Naples List Studio"}
            </h1>
          </div>
          <nav className="flex flex-wrap items-center justify-end gap-1">
            {primary.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`rounded-full px-3.5 py-1.5 text-sm no-underline ${
                    active ? "bg-white/8 text-white" : "text-[#9bb0b6] hover:text-white"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                className={`rounded-full px-3.5 py-1.5 text-sm ${
                  moreActive || moreOpen ? "bg-white/8 text-white" : "text-[#9bb0b6] hover:text-white"
                }`}
                onClick={() => setMoreOpen((value) => !value)}
                aria-expanded={moreOpen}
              >
                More
              </button>
              {moreOpen ? (
                <div className="absolute right-0 z-20 mt-2 w-52 rounded-2xl border border-white/10 bg-[#0f151a] p-2 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
                  {more.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={`block rounded-xl px-3 py-2 text-sm no-underline ${
                        pathname === item.href
                          ? "bg-white/8 text-white"
                          : "text-[#d5e0e3] hover:bg-white/5"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
            <LaunchReadinessDrawer />
            <StudioOpsBar preview={preview} />
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
