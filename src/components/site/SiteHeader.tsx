"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";

const links = [
  { href: "/services", label: "Services" },
  { href: "/guides", label: "Guides" },
  { href: "/directory/play", label: "Play" },
  { href: "/directory/stay", label: "Stay" },
  { href: "/directory/live", label: "Live" },
  { href: "/directory/shop", label: "Shop" },
  { href: "/directory/events", label: "Events" },
  { href: "/newsletter", label: "Newsletter" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[#fbf9f5]">
      <div className="container-nl flex items-center justify-between gap-4 py-2 md:py-2.5">
        <BrandLogo
          variant="light"
          layout="navbar"
          className="h-10 w-auto max-w-[11.5rem] sm:max-w-[13.5rem] md:h-12 md:max-w-[15.5rem]"
        />
        <div className="md:hidden">
          <button
            className="btn btn-ghost"
            aria-expanded={open}
            aria-controls="primary-nav"
            onClick={() => setOpen((value) => !value)}
          >
            Menu
          </button>
        </div>
        <nav
          id="primary-nav"
          className={`${open ? "flex" : "hidden"} absolute left-0 right-0 top-full flex-col gap-3 border-b border-[var(--border)] bg-[#fbf9f5] px-5 py-4 md:static md:flex md:flex-row md:items-center md:gap-5 md:border-0 md:bg-transparent md:p-0`}
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[15px] font-medium tracking-[0.01em] text-[var(--ink)] no-underline hover:text-[var(--teal)]"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link href="/for-vendors" className="btn btn-teal whitespace-nowrap text-sm">
            For vendors
          </Link>
        </nav>
      </div>
    </header>
  );
}
