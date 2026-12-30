"use client";

import { useEffect } from "react";
import { capturePartnerRefFromLocation } from "@/lib/partner-ref-client";
import { capturePostHogEvent } from "@/lib/posthog-client";

export function PartnerRefCapture() {
  useEffect(() => {
    const code = capturePartnerRefFromLocation();
    if (!code) return;
    const path = window.location.pathname;
    if (path.startsWith("/hoa/")) {
      capturePostHogEvent(
        "partner_landing",
        { partnerRef: code, path },
        path,
      );
    }
  }, []);
  return null;
}
