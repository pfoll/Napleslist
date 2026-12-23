"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin", label: "Triage Queue" },
  { href: "/admin/memory", label: "Decision Memory & Rules" },
  { href: "/admin/vendors", label: "Vendor Directory & Pipeline" },
  { href: "/admin/revenue", label: "Revenue & Pacing" },
  { href: "/admin/newsletter", label: "Newsletter Studio" },
];

export function StudioShell({
  children,
  preview,
}: {
  children: React.ReactNode;
  preview: boolean;
}) {
  const pathname = usePathname();

  return (
    <div className="studio-shell">
      {preview ? (
        <div className="border-b border-[#C5A059]/40 bg-[#1a2226] px-4 py-2 text-sm text-[#C5A059]">
          Preview mode: ADMIN_ACCESS_KEY is unset, so Studio is open for inspection. Set the env var in production to lock this surface.
        </div>
      ) : null}
      <header className="border-b border-[#2a353a] px-4 py-4">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="studio-kicker">Naples List Studio</p>
            <h1 className="font-serif text-2xl">Exception Triage Command Center</h1>
          </div>
          <nav className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`rounded-full px-3 py-2 text-sm no-underline ${active ? "bg-[#0E5664] text-white" : "border border-[#2a353a] text-[#d5e0e3]"}`}
                >
                  {tab.label}
                </Link>
              );
            })}
            <Link href="/" className="rounded-full border border-[#2a353a] px-3 py-2 text-sm no-underline">
              Public site
            </Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6">{children}</div>
    </div>
  );
}
