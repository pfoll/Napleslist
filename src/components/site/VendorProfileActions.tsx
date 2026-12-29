"use client";

import { QuoteModal } from "@/components/site/QuoteModal";
import { trackVendorEvent } from "@/components/site/VendorEventTracker";
import { formatPublicPhone } from "@/lib/phone-format";
import { isPaidFeaturedVendor } from "@/lib/vendor-placement";
import { withReferralUtm } from "@/lib/referral-tracking";
import type { Vendor } from "@/lib/types";

export function VendorProfileActions({
  vendor,
  featured,
}: {
  vendor: Vendor;
  featured: boolean;
}) {
  const phoneLabel = formatPublicPhone(vendor.phone) || vendor.phone;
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
              category: vendor.category,
            })
          }
        >
          Call {phoneLabel}
        </a>
      ) : null}
      <QuoteModal
        vendorSlug={vendor.slug}
        vendorId={vendor.id}
        vendorName={vendor.displayName}
        category={vendor.category}
      />
      {vendor.website ? (
        <a
          className={`btn ${featured ? "btn-ivory" : "btn-ghost"}`}
          href={withReferralUtm(vendor.website, vendor.slug)}
          target="_blank"
          rel={isPaidFeaturedVendor(vendor) ? "sponsored noopener" : "noopener noreferrer"}
          onClick={() =>
            trackVendorEvent({
              vendorId: vendor.id,
              vendorSlug: vendor.slug,
              eventType: "website_clicks",
              category: vendor.category,
            })
          }
        >
          Website
        </a>
      ) : null}
    </div>
  );
}
