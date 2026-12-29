"use client";

import { useEffect } from "react";
import {
  captureProfileView,
  captureSmsClick,
  captureVendorCallClick,
  captureVendorWebsiteClick,
} from "@/lib/posthog-client";
import type { VendorEventType } from "@/lib/types";

export function trackVendorEvent(input: {
  vendorId: string;
  vendorSlug: string;
  eventType: VendorEventType | "sms_clicks";
  category?: string;
}) {
  const properties = {
    vendor_id: input.vendorId,
    vendor_slug: input.vendorSlug,
    category: input.category ?? "",
  };
  if (input.eventType === "call_clicks") {
    captureVendorCallClick(properties);
  }
  if (input.eventType === "website_clicks") {
    captureVendorWebsiteClick(properties);
  }
  if (input.eventType === "sms_clicks") {
    captureSmsClick(properties);
  }
}

export function VendorEventTracker({
  vendorId,
  vendorSlug,
  category = "",
}: {
  vendorId: string;
  vendorSlug: string;
  category?: string;
}) {
  useEffect(() => {
    captureProfileView({
      vendor_id: vendorId,
      vendor_slug: vendorSlug,
      category,
    });
  }, [vendorId, vendorSlug, category]);

  return null;
}
