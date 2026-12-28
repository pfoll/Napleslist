"use client";

import { QuoteModal } from "@/components/site/QuoteModal";
import { trackVendorEvent } from "@/components/site/VendorEventTracker";
import type { Vendor } from "@/lib/types";

export function VendorProfileActions({
  vendor,
  featured,
}: {
  vendor: Vendor;
  featured: boolean;
}) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {vendor.phoneHref ? (
        <a
          className="btn btn-teal"
          href={vendor.phoneHref}
          onClick={() =>
            trackVendorEvent({
              vendorId: vendor.id,
              vendorSlug: vendor.slug,
              eventType: "call_clicks",
            })
          }
        >
          Call {vendor.phone}
        </a>
      ) : null}
      <QuoteModal vendorSlug={vendor.slug} vendorName={vendor.displayName} />
      {vendor.website ? (
        <a
          className={`btn ${featured ? "btn-ivory" : "btn-ghost"}`}
          href={vendor.website}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackVendorEvent({
              vendorId: vendor.id,
              vendorSlug: vendor.slug,
              eventType: "website_clicks",
            })
          }
        >
          Website
        </a>
      ) : null}
    </div>
  );
}
