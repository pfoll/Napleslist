import {
  VENDOR_EVENT_TYPES,
  type VendorEventCounters,
  type VendorEventType,
  type VendorMetrics,
} from "@/lib/types";

export function isVendorEventType(value: unknown): value is VendorEventType {
  return (
    typeof value === "string" &&
    (VENDOR_EVENT_TYPES as readonly string[]).includes(value)
  );
}

export function emptyVendorEventCounters(vendorId: string): VendorEventCounters {
  return {
    vendorId,
    profile_views: 0,
    call_clicks: 0,
    website_clicks: 0,
    quote_requests: 0,
    lastEventAt: null,
  };
}

export function applyVendorEvent(
  current: VendorEventCounters | undefined,
  vendorId: string,
  eventType: VendorEventType,
  at = new Date().toISOString(),
): VendorEventCounters {
  const next = current ? { ...current } : emptyVendorEventCounters(vendorId);
  next.vendorId = vendorId;
  next[eventType] += 1;
  next.lastEventAt = at;
  return next;
}

export function metricsFromEvents(
  vendorId: string,
  events: VendorEventCounters | undefined,
  existing?: VendorMetrics,
): VendorMetrics {
  return {
    vendorId,
    profileViews: events?.profile_views ?? existing?.profileViews ?? 0,
    callClicks: events?.call_clicks ?? existing?.callClicks ?? 0,
    quoteClicks: events?.quote_requests ?? existing?.quoteClicks ?? 0,
    newsletterImpressions: existing?.newsletterImpressions ?? 0,
    nextSpotlightDate:
      existing?.nextSpotlightDate ?? "After first paid Preferred month",
  };
}
