"use client";

import Link from "next/link";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { QuoteModal } from "@/components/site/QuoteModal";
import { trackVendorEvent } from "@/components/site/VendorEventTracker";
import { categoryToSlug } from "@/lib/category-slug";
import { formatLicenseVerifiedLabel } from "@/lib/license-verified";
import type { PublicVendor } from "@/lib/vendor-sanitize";
import { hasRealFlLicense } from "@/lib/vendor-sanitize";
import {
  isPaidFeaturedVendor,
  publicPlacementLabel,
  showsCategoryAnchorBadge,
  showsFoundingPartnerSeal,
  showsPreferredVendorBadge,
} from "@/lib/vendor-placement";
import { withReferralUtm } from "@/lib/referral-tracking";
import { formatPublicPhone } from "@/lib/phone-format";
import type { Vendor } from "@/lib/types";

export function VendorCard({
  vendor,
  tone = "light",
}: {
  vendor: Vendor | PublicVendor;
  tone?: "light" | "dark";
}) {
  const featured =
    showsCategoryAnchorBadge(vendor) || showsPreferredVendorBadge(vendor);
  const dark = tone === "dark";
  const phoneLabel = formatPublicPhone(vendor.phone) || vendor.phone;

  return (
    <article
      className={`relative max-w-full overflow-hidden rounded-[1.35rem] border p-6 ${
        featured
          ? "border-[#c5a059]/45 bg-[#fbf9f5] text-[var(--ink)] shadow-[0_18px_50px_rgba(11,63,74,0.08)]"
          : dark
            ? "border-white/10 bg-white/6 text-[#f7f1e6]"
            : "border-[var(--border)] bg-[#fbf9f5]"
      }`}
    >
      {featured ? <div className="absolute inset-x-0 top-0 h-[3px] bg-[#c5a059]" /> : null}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={`eyebrow ${dark && !featured ? "eyebrow-light" : ""}`}>
            <Link href={`/services/category/${categoryToSlug(vendor.category)}`} className="no-underline">
              {vendor.category}
            </Link>
          </p>
          <h3 className={`mt-2 font-serif text-3xl ${featured ? "text-[var(--ink)]" : ""}`}>
            <Link href={`/services/${vendor.slug}`} className="no-underline">
              {vendor.displayName}
            </Link>
          </h3>
        </div>
        {showsFoundingPartnerSeal(vendor) ? (
          <PreferredVendorBadge variant="light" className="h-40 w-40" />
        ) : featured ? (
          <span className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1 text-sm text-[var(--ink)]">
            {publicPlacementLabel(vendor)}
          </span>
        ) : (
          <span
            className={`rounded-full border px-3 py-1 text-sm ${
              dark
                ? "border-white/20 bg-white/10 text-[#f7f1e6]"
                : "border-[var(--border)] bg-[#f3ede2] text-[var(--ink)]"
            }`}
          >
            {publicPlacementLabel(vendor)}
          </span>
        )}
      </div>
      <p className={`mt-3 ${dark && !featured ? "text-[#f7f1e6]/78" : "text-[var(--muted)]"}`}>{vendor.blurb}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {hasRealFlLicense(vendor) && vendor.license?.trim() ? (
          <span className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1 text-sm text-[var(--ink)]">
            FL License {vendor.license.trim()}
            {formatLicenseVerifiedLabel(vendor.licenseVerifiedAt)
              ? ` · ${formatLicenseVerifiedLabel(vendor.licenseVerifiedAt)}`
              : ""}
          </span>
        ) : null}
        {vendor.founded ? (
          <span className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1 text-sm text-[var(--ink)]">
            {vendor.founded}
          </span>
        ) : null}
        {vendor.serviceArea ? (
          <span className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1 text-sm text-[var(--ink)]">
            Service area noted
          </span>
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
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
        {vendor.website ? (
          <a
            className={
              dark && !featured ? "btn btn-ghost-on-dark" : "btn btn-ghost"
            }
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
        <QuoteModal
          vendorSlug={vendor.slug}
          vendorId={vendor.id}
          vendorName={vendor.displayName}
          category={vendor.category}
          buttonLabel="Request Quote"
        />
        {!vendor.claimed ? (
          <Link href={`/for-vendors?claim=${vendor.slug}`} className="text-sm text-[var(--teal)] underline">
            Claim this business
          </Link>
        ) : null}
      </div>
    </article>
  );
}
