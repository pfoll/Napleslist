import {
  buildFoundingEmailFields,
  buildQuoCallScript,
  buildQuoSmsDraft,
  profileUrlFor,
} from "@/lib/outreach-channel";
import { formatMonthlyRoiReceipt } from "@/lib/roi-receipt";
import { studioFounderFromLine } from "@/lib/studio-outreach";
import type { Vendor, VendorEventCounters } from "@/lib/types";

export function profileUrl(vendor: Vendor): string {
  return profileUrlFor(vendor);
}

export function foundingEmail(vendor: Vendor): string {
  const fields = buildFoundingEmailFields(vendor);
  return `${studioFounderFromLine()}
Subject: ${fields.subject}

${fields.body}`;
}

export function foundingSms(vendor: Vendor): string {
  return buildQuoSmsDraft(vendor);
}

export function foundingPhoneScript(vendor: Vendor): string {
  return buildQuoCallScript(vendor);
}

export function roiReceipt(
  vendor: Vendor,
  metrics: {
    profileViews: number;
    callClicks: number;
    quoteClicks: number;
    websiteClicks?: number;
    newsletterImpressions?: number;
    nextSpotlightDate?: string;
  },
): string {
  const counters: Pick<
    VendorEventCounters,
    "profile_views" | "call_clicks" | "website_clicks" | "quote_requests"
  > = {
    profile_views: metrics.profileViews,
    call_clicks: metrics.callClicks,
    website_clicks: metrics.websiteClicks ?? 0,
    quote_requests: metrics.quoteClicks,
  };
  return formatMonthlyRoiReceipt(vendor, counters);
}

export function embedHtml(vendor: Vendor): string {
  return `<a href="${profileUrl(vendor)}" target="_blank" rel="sponsored noopener">
  <img src="https://napleslist.com/badges/naples-list-founding-partner-2027-seal.png" alt="${vendor.displayName} is a Naples List Vetted Founding Partner 2027" width="180" height="180" />
</a>`;
}
