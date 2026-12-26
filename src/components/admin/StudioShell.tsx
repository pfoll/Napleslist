"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { StudioOpsBar } from "@/components/admin/StudioOpsBar";

const titles: Record<string, string> = {
  "/admin": "Exception Triage Command Center",
  "/admin/demand-radar": "Demand Radar",
  "/admin/memory": "Decision Memory & Rules",
  "/admin/interactions": "Calls, Emails & Outcomes",
  "/admin/ideas": "Ideas Vault",
  "/admin/vendors": "Vendor Directory & Pipeline",
  "/admin/revenue": "Revenue & Pacing",
  "/admin/newsletter": "Newsletter Studio",
};

const tabs = [
  { href: "/admin", label: "Triage Queue" },
  { href: "/admin/demand-radar", label: "Demand Radar" },
  { href: "/admin/memory", label: "Decision Memory & Rules" },
  { href: "/admin/interactions", label: "Calls & Emails" },
  { href: "/admin/ideas", label: "Ideas Vault" },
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
        <div className="border-b border-[#d4af6a]/25 bg-[#0f151a] px-4 py-2 text-sm text-[#d4af6a]">
          Preview mode: ADMIN_ACCESS_KEY is unset, so Studio is open for inspection. Set the env var in production to lock this surface.
        </div>
      ) : null}
      <StudioOpsBar />
      <header className="border-b border-white/10 px-4 py-5">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-[240px]">
            <p className="studio-kicker">Naples List Studio</p>
            <h1 className="mt-1 font-serif text-3xl tracking-tight">{titles[pathname] ?? "Naples List Studio"}</h1>
          </div>
          <nav className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`rounded-full px-3.5 py-2 text-sm no-underline ${
                    active
                      ? "bg-[#0e5664] text-white shadow-[0_0_0_1px_rgba(212,175,106,0.25)]"
                      : "border border-white/8 text-[#d5e0e3] hover:border-white/16"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
            <Link href="/" className="rounded-full border border-white/8 px-3.5 py-2 text-sm no-underline">
              Public site
            </Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6">{children}</div>
    </div>
  );
}
