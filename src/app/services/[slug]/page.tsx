import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import { VendorEventTracker } from "@/components/site/VendorEventTracker";
import { VendorProfileActions } from "@/components/site/VendorProfileActions";
import { categoryToSlug, vendorsInCategory } from "@/lib/category-slug";
import { listingInternalLinks } from "@/lib/internal-linking";
import {
  buildBreadcrumbJsonLd,
  localBusinessJsonLd,
  vendorProfileDescription,
  vendorProfileTitle,
} from "@/lib/seo";
import {
  isPaidFeaturedVendor,
  publicPlacementLabel,
  showsCategoryAnchorBadge,
  showsPreferredVendorBadge,
} from "@/lib/vendor-placement";
import { withReferralUtm } from "@/lib/referral-tracking";
import { pageSocialMetadata } from "@/lib/social-metadata";
import {
  FDACS_PEST_LICENSE_URL,
  FLORIDA_LICENSE_VERIFY_URL,
  formatLicenseVerifiedLabel,
  isFdacsPestLicense,
} from "@/lib/license-verified";
import { getCachedPublicVendorBySlug, getCachedPublicVendors } from "@/lib/public-vendors";
import { hasRealFlLicense } from "@/lib/vendor-sanitize";
import type { Vendor } from "@/lib/types";

export const revalidate = 60;
export const dynamicParams = true;

function published(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || /^not published$/i.test(trimmed)) return null;
  return trimmed;
}

export async function generateStaticParams() {
  const vendors = await getCachedPublicVendors();
  return vendors.map((vendor) => ({ slug: vendor.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const vendor = await getCachedPublicVendorBySlug(slug);
  if (!vendor) {
    return { title: { absolute: "Vendor listing | Naples List" } };
  }
  const title = vendorProfileTitle(vendor as Vendor);
  const description = vendorProfileDescription(vendor as Vendor);
  return pageSocialMetadata({
    title,
    description,
    path: `/services/${vendor.slug}`,
  });
}

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const vendor = await getCachedPublicVendorBySlug(slug);
  if (!vendor) notFound();
  const featured =
    showsCategoryAnchorBadge(vendor) || showsPreferredVendorBadge(vendor);
  const sealed = vendor.sealIssued === true;
  const categorySlug = categoryToSlug(vendor.category);
  const jsonLd = localBusinessJsonLd(vendor as Vendor);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Services", path: "/services" },
    { name: vendor.category, path: `/services/category/${categorySlug}` },
    { name: vendor.displayName, path: `/services/${vendor.slug}` },
  ]);
  const license = hasRealFlLicense(vendor) ? published(vendor.license) : null;
  const licenseCheckedLabel = formatLicenseVerifiedLabel(
    vendor.licenseVerifiedAt,
  );
  const founded = published(vendor.founded);
  const serviceArea = published(vendor.serviceArea);
  const hours = published(vendor.hours);
  const address = published(vendor.address);
  const website = published(vendor.website);
  const related = vendorsInCategory(await getCachedPublicVendors() as Vendor[], vendor.category)
    .filter((item) => item.slug !== vendor.slug)
    .slice(0, 4);
  const hubLinks = listingInternalLinks(vendor as Vendor);

  return (
    <PublicShell>
      <VendorEventTracker vendorId={vendor.id} vendorSlug={vendor.slug} category={vendor.category} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <section className={`${featured ? "band-teal" : "band-linen"} py-16`}>
        <div className="container-nl">
          <nav aria-label="Breadcrumb" className={`text-sm ${featured ? "text-[#f7f1e6]/78" : "text-[var(--muted)]"}`}>
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href="/" className="underline">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href="/services" className="underline">
                  Services
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href={`/services/category/${categorySlug}`} className="underline">
                  {vendor.category}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{vendor.displayName}</li>
            </ol>
          </nav>
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_260px] lg:items-center">
            <div>
              <p className={`eyebrow ${featured ? "eyebrow-light" : ""}`}>{vendor.category}</p>
              <h1 className="mt-3 font-serif text-5xl md:text-6xl">{vendor.displayName}</h1>
              <p className={`mt-4 max-w-3xl text-lg ${featured ? "text-[#f7f1e6]/82" : "text-[var(--muted)]"}`}>
                {vendor.blurb}
              </p>
              <VendorProfileActions vendor={vendor as Vendor} featured={featured} />
            </div>
            {sealed ? (
              <div className="flex flex-col items-center text-center">
                <PreferredVendorBadge
                  variant="dark"
                  kind={vendor.listingTier === "anchor" ? "founding" : "preferred"}
                  className="h-48 w-48"
                />
                <p className="mt-4 font-semibold">{publicPlacementLabel(vendor)}</p>
                <p className="mt-3 max-w-xs text-sm">
                  Paid member seal: Naples List VETTED FOUNDING PARTNER 2027. Founding Partners pay a membership fee and must pass our license, insurance, and review check before receiving the seal. The seal is not a license or a guarantee of work.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center">
                <p className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-4 py-2 text-sm font-semibold text-[var(--ink)]">
                  {publicPlacementLabel(vendor)}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container-nl grid gap-5 py-14 md:grid-cols-2">
        {license || founded || serviceArea || hours || address || website ? (
        <div className="card p-7">
          <h2 className="font-serif text-3xl">Credentials</h2>
          <dl className="mt-5 space-y-4">
            {license ? (
              <div>
                <dt className="text-sm text-[var(--muted)]">FL License</dt>
                <dd>
                  {license}
                  {licenseCheckedLabel ? (
                    <span className="mt-1 block text-sm text-[var(--muted)]">
                      {licenseCheckedLabel}
                    </span>
                  ) : null}
                  <span className="mt-2 block text-sm text-[var(--muted)]">
                    Verify active Florida license status and insurance on{" "}
                    <a
                      href={isFdacsPestLicense(license) ? FDACS_PEST_LICENSE_URL : FLORIDA_LICENSE_VERIFY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--teal)] underline"
                    >
                      {isFdacsPestLicense(license) ? "the FDACS pest control license report" : "myfloridalicense.com"}
                    </a>{" "}
                    before hiring.
                  </span>
                </dd>
              </div>
            ) : null}
            {founded ? (
              <div><dt className="text-sm text-[var(--muted)]">Years in Naples</dt><dd>{founded}</dd></div>
            ) : null}
            {serviceArea ? (
              <div><dt className="text-sm text-[var(--muted)]">Service area</dt><dd>{serviceArea}</dd></div>
            ) : null}
            {hours ? (
              <div><dt className="text-sm text-[var(--muted)]">Hours</dt><dd>{hours}</dd></div>
            ) : null}
            {address ? (
              <div><dt className="text-sm text-[var(--muted)]">Address</dt><dd>{address}</dd></div>
            ) : null}
            {website ? (
              <div>
                <dt className="text-sm text-[var(--muted)]">Website</dt>
                <dd>
                  <a href={withReferralUtm(website, vendor.slug)} target="_blank" rel={isPaidFeaturedVendor(vendor) ? "sponsored noopener" : "noopener noreferrer"} className="text-[var(--teal)] underline">
                    Visit {vendor.displayName} website
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
        ) : null}
        <div className="card p-7">
          <h2 className="font-serif text-3xl">Services offered</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {vendor.services.map((service) => (
              <li key={service} className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1 text-sm">
                {service}
              </li>
            ))}
          </ul>
          {vendor.slug === "terra-garden-solutions" ? (
            <div className="mt-6 space-y-2 text-sm text-[var(--muted)]">
              <p className="font-medium text-[var(--ink)]">About this listing</p>
              <p>
                Terra Garden Solutions is listed in{" "}
                <Link
                  href="/services/category/lawn-landscaping"
                  className="text-[var(--teal)] underline"
                >
                  Lawn &amp; Landscaping
                </Link>{" "}
                for lawn care, landscaping, fertilization, weed control, and turf
                pest control in Bonita Springs and Naples. For structural pest
                control or termite work, see the{" "}
                <Link
                  href="/guides/pest-control-termite-cost"
                  className="text-[var(--teal)] underline"
                >
                  Naples pest control and termite cost guide
                </Link>{" "}
                and ask any company for its Florida pest-control license.
              </p>
            </div>
          ) : null}
          <Link href={`/for-vendors?claim=${vendor.slug}`} className="mt-6 inline-block text-[var(--teal)] underline">
            Claim or Upgrade This Listing
          </Link>
        </div>
      </section>

      <section className="container-nl pb-8">
        <p className="eyebrow">Local hubs</p>
        <h2 className="mt-2 font-serif text-3xl">Browse by trade and neighborhood</h2>
        <ul className="mt-4 flex flex-wrap gap-3">
          <li>
            <Link href={hubLinks.trade.href} className="text-[var(--teal)] underline">
              {hubLinks.trade.label}
            </Link>
          </li>
          {hubLinks.neighborhoods.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="text-[var(--teal)] underline">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {related.length ? (
        <section className="container-nl pb-16">
          <p className="eyebrow">Same trade</p>
          <h2 className="mt-2 font-serif text-3xl">Related Naples Pros in {vendor.category}</h2>
          <div className="mt-6 grid gap-5">
            {related.map((item) => (
              <VendorCard key={item.id} vendor={item} />
            ))}
          </div>
          <p className="mt-6">
            <Link href={hubLinks.trade.href} className="text-[var(--teal)] underline">
              {hubLinks.trade.label}
            </Link>
          </p>
        </section>
      ) : (
        <section className="container-nl pb-16">
          <p>
            <Link href={hubLinks.trade.href} className="text-[var(--teal)] underline">
              {hubLinks.trade.label}
            </Link>
          </p>
        </section>
      )}
    </PublicShell>
  );
}
