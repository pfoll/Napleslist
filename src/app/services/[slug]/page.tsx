import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorEventTracker } from "@/components/site/VendorEventTracker";
import { VendorProfileActions } from "@/components/site/VendorProfileActions";
import { categoryToSlug } from "@/lib/category-slug";
import {
  absoluteUrl,
  localBusinessJsonLd,
  vendorProfileDescription,
  vendorProfileTitle,
} from "@/lib/seo";
import { getVendorBySlug, listVendors } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  const vendors = await listVendors();
  return vendors.map((vendor) => ({ slug: vendor.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const vendor = await getVendorBySlug(slug);
  if (!vendor) {
    return { title: { absolute: "Vendor listing | Naples List" } };
  }
  const title = vendorProfileTitle(vendor);
  const description = vendorProfileDescription(vendor);
  const url = absoluteUrl(`/services/${vendor.slug}`);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: "Naples List",
      locale: "en_US",
      type: "website",
    },
  };
}

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const vendor = await getVendorBySlug(slug);
  if (!vendor) notFound();
  const featured = vendor.listingTier !== "basic";
  const categorySlug = categoryToSlug(vendor.category);
  const jsonLd = localBusinessJsonLd(vendor);

  return (
    <PublicShell>
      <VendorEventTracker vendorId={vendor.id} vendorSlug={vendor.slug} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
              <VendorProfileActions vendor={vendor} featured={featured} />
            </div>
            {featured ? (
              <div className="flex flex-col items-center text-center">
                <PreferredVendorBadge
                  variant="dark"
                  className="h-48 w-48"
                />
                <p className="mt-4 font-semibold">
                  {vendor.listingTier === "anchor" ? "Category Anchor" : "Preferred Vendor"}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="container-nl grid gap-5 py-14 md:grid-cols-2">
        <div className="card p-7">
          <h2 className="font-serif text-3xl">Credentials</h2>
          <dl className="mt-5 space-y-4">
            <div><dt className="text-sm text-[var(--muted)]">FL License</dt><dd>{vendor.license ?? "Not published"}</dd></div>
            <div><dt className="text-sm text-[var(--muted)]">Years in Naples</dt><dd>{vendor.founded ?? "Not published"}</dd></div>
            <div><dt className="text-sm text-[var(--muted)]">Service area</dt><dd>{vendor.serviceArea ?? "Not published"}</dd></div>
            <div><dt className="text-sm text-[var(--muted)]">Hours</dt><dd>{vendor.hours ?? "Not published"}</dd></div>
            <div><dt className="text-sm text-[var(--muted)]">Address</dt><dd>{vendor.address ?? "Not published"}</dd></div>
          </dl>
        </div>
        <div className="card p-7">
          <h2 className="font-serif text-3xl">Services offered</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {vendor.services.map((service) => (
              <li key={service} className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1 text-sm">
                {service}
              </li>
            ))}
          </ul>
          <Link href={`/for-vendors?claim=${vendor.slug}`} className="mt-6 inline-block text-[var(--teal)] underline">
            Claim or Upgrade This Listing
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
