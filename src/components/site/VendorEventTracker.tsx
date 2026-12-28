"use client";

import { useEffect } from "react";
import {
  captureVendorCallClick,
  captureVendorWebsiteClick,
} from "@/lib/posthog-client";
import type { VendorEventType } from "@/lib/types";

export function trackVendorEvent(input: {
  vendorId: string;
  vendorSlug: string;
  eventType: VendorEventType;
  category?: string;
}) {
  const payload = JSON.stringify({
    vendorId: input.vendorId,
    vendorSlug: input.vendorSlug,
    eventType: input.eventType,
  });
  if (input.eventType === "call_clicks") {
    captureVendorCallClick({
      vendor_slug: input.vendorSlug,
      category: input.category ?? "",
    });
  }
  if (input.eventType === "website_clicks") {
    captureVendorWebsiteClick({
      vendor_slug: input.vendorSlug,
      category: input.category ?? "",
    });
  }
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon("/api/vendor-events", blob)) return;
  }
  void fetch("/api/vendor-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  });
}

export function VendorEventTracker({
  vendorId,
  vendorSlug,
}: {
  vendorId: string;
  vendorSlug: string;
}) {
  useEffect(() => {
    void fetch("/api/vendor-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId,
        vendorSlug,
        eventType: "profile_views",
      }),
      keepalive: true,
    });
  }, [vendorId, vendorSlug]);

  return null;
}
