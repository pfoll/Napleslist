"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { PartnerRefCapture } from "@/components/site/PartnerRefCapture";
import {
  captureForVendorsView,
  capturePostHogPageview,
  initPostHogIfAllowed,
  isPostHogAllowedPath,
  readPostHogKey,
  syncPostHogPath,
} from "@/lib/posthog-client";

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;

    async function syncAnalytics() {
      if (!pathname) return;
      if (!readPostHogKey() || !isPostHogAllowedPath(pathname)) {
        syncPostHogPath(pathname);
        return;
      }

      const ready = await initPostHogIfAllowed(pathname);
      if (cancelled || !ready) return;

      const search = typeof window === "undefined" ? "" : window.location.search;
      capturePostHogPageview(`${pathname}${search}`, pathname);
      if (pathname === "/for-vendors") {
        captureForVendorsView(`${pathname}${search}`, pathname);
      }
    }

    void syncAnalytics();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return (
    <>
      <PartnerRefCapture />
      {children}
    </>
  );
}
