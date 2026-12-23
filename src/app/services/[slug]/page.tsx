import Link from "next/link";
import { notFound } from "next/navigation";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { PublicShell } from "@/components/site/PublicShell";
import { QuoteModal } from "@/components/site/QuoteModal";
import { getVendorBySlug, listVendors } from "@/lib/store";

export function generateStaticParams() {
  return listVendors().map((vendor) => ({ slug: vendor.slug }));
}

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const vendor = getVendorBySlug(slug);
  if (!vendor) notFound();

  return (
    <PublicShell>
      <section className="container-nl py-12">
        <p className="eyebrow">{vendor.category}</p>
        <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_240px]">
          <div>
            <h1 className="font-serif text-5xl">{vendor.displayName}</h1>
            <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">{vendor.blurb}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {vendor.phoneHref ? (
                <a className="btn btn-teal" href={vendor.phoneHref}>
                  Call {vendor.phone}
                </a>
              ) : null}
              <QuoteModal vendorSlug={vendor.slug} vendorName={vendor.displayName} />
              {vendor.website ? (
                <a className="btn btn-ghost" href={vendor.website} target="_blank" rel="noopener noreferrer">
                  Website
                </a>
              ) : null}
            </div>
          </div>
          {vendor.listingTier !== "basic" ? (
            <div className="card flex flex-col items-center p-6 text-center">
              <PreferredVendorBadge
                variant={vendor.listingTier === "anchor" ? "dark" : "light"}
                className="h-44 w-44"
              />
              <p className="mt-3 font-semibold">
                {vendor.listingTier === "anchor" ? "Category Anchor" : "Preferred Vendor"}
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="font-serif text-3xl">Credentials</h2>
            <dl className="mt-4 space-y-3">
              <div><dt className="text-sm text-[var(--muted)]">License</dt><dd>{vendor.license ?? "Not published"}</dd></div>
              <div><dt className="text-sm text-[var(--muted)]">Serving Naples</dt><dd>{vendor.founded ?? "Not published"}</dd></div>
              <div><dt className="text-sm text-[var(--muted)]">Service area</dt><dd>{vendor.serviceArea ?? "Not published"}</dd></div>
              <div><dt className="text-sm text-[var(--muted)]">Hours</dt><dd>{vendor.hours ?? "Not published"}</dd></div>
              <div><dt className="text-sm text-[var(--muted)]">Address</dt><dd>{vendor.address ?? "Not published"}</dd></div>
            </dl>
          </div>
          <div className="card p-6">
            <h2 className="font-serif text-3xl">Services offered</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {vendor.services.map((service) => (
                <li key={service} className="rounded-full bg-[var(--sand)] px-3 py-1 text-sm">
                  {service}
                </li>
              ))}
            </ul>
            <Link href={`/for-vendors?claim=${vendor.slug}`} className="mt-6 inline-block text-[var(--teal)] underline">
              Claim or Upgrade This Listing
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
