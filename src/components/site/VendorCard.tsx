import Link from "next/link";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { QuoteModal } from "@/components/site/QuoteModal";
import type { Vendor } from "@/lib/types";

export function VendorCard({ vendor }: { vendor: Vendor }) {
  const featured = vendor.listingTier !== "basic";
  return (
    <article
      className={`card max-w-full p-6 ${featured ? "border-[#C5A059] shadow-[0_0_0_1px_rgba(197,160,89,0.25)]" : ""}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{vendor.category}</p>
          <h3 className="mt-2 font-serif text-3xl">
            <Link href={`/services/${vendor.slug}`} className="no-underline">
              {vendor.displayName}
            </Link>
          </h3>
        </div>
        {vendor.listingTier === "anchor" ? (
          <PreferredVendorBadge variant="light" className="h-20 w-20" />
        ) : vendor.preferred ? (
          <PreferredVendorBadge variant="pill" />
        ) : null}
      </div>
      <p className="mt-3 text-[var(--muted)]">{vendor.blurb}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {vendor.license ? (
          <span className="rounded-full bg-[var(--sand)] px-3 py-1 text-sm">License noted</span>
        ) : null}
        {vendor.founded ? (
          <span className="rounded-full bg-[var(--sand)] px-3 py-1 text-sm">{vendor.founded}</span>
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        {vendor.phoneHref ? (
          <a className="btn btn-teal" href={vendor.phoneHref}>
            Call {vendor.phone}
          </a>
        ) : null}
        {vendor.website ? (
          <a className="btn btn-ghost" href={vendor.website} target="_blank" rel="noopener noreferrer">
            Website
          </a>
        ) : null}
        {featured ? <QuoteModal vendorSlug={vendor.slug} vendorName={vendor.displayName} /> : null}
        {!vendor.claimed ? (
          <Link href={`/for-vendors?claim=${vendor.slug}`} className="text-sm text-[var(--teal)] underline">
            Claim this business
          </Link>
        ) : null}
      </div>
    </article>
  );
}
