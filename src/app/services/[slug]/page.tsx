import Link from "next/link";
import { notFound } from "next/navigation";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { PublicShell } from "@/components/site/PublicShell";
import { QuoteModal } from "@/components/site/QuoteModal";
import { seedVendors } from "@/data/vendors";
import { getVendorBySlug } from "@/lib/store";

export function generateStaticParams() {
  return seedVendors.map((vendor) => ({ slug: vendor.slug }));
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

  return (
    <PublicShell>
      <section className={`${featured ? "band-teal" : "band-linen"} py-16`}>
        <div className="container-nl grid gap-8 lg:grid-cols-[1fr_260px] lg:items-center">
          <div>
            <p className={`eyebrow ${featured ? "eyebrow-light" : ""}`}>{vendor.category}</p>
            <h1 className="mt-3 font-serif text-5xl md:text-6xl">{vendor.displayName}</h1>
            <p className={`mt-4 max-w-3xl text-lg ${featured ? "text-[#f7f1e6]/82" : "text-[var(--muted)]"}`}>
              {vendor.blurb}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {vendor.phoneHref ? (
                <a className="btn btn-teal" href={vendor.phoneHref}>
                  Call {vendor.phone}
                </a>
              ) : null}
              <QuoteModal vendorSlug={vendor.slug} vendorName={vendor.displayName} />
              {vendor.website ? (
                <a className={`btn ${featured ? "btn-ivory" : "btn-ghost"}`} href={vendor.website} target="_blank" rel="noopener noreferrer">
                  Website
                </a>
              ) : null}
            </div>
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
