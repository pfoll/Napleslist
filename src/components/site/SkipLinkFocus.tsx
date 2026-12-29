"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function SkipLinkFocus() {
  const pathname = usePathname();

  useEffect(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLAnchorElement)) return;
    if (active.getAttribute("href") !== "#main-content") return;
    if (active.matches(":focus-visible")) return;
    document.getElementById("main-content")?.focus();
  }, [pathname]);

  return null;
}
