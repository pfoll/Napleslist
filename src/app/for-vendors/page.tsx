import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorApplicationForm } from "@/components/site/VendorApplicationForm";
import { pricing } from "@/config/pricing";
import { scarcityGrid } from "@/lib/scarcity";
import { listVendors } from "@/lib/store";

export const metadata = { title: "For Vendors" };

export default async function ForVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ claim?: string }>;
}) {
  const { claim } = await searchParams;
  const seats = scarcityGrid(listVendors());
  const embed = `<a href="https://napleslist.com/services/your-company" target="_blank" rel="noopener noreferrer">
  <img src="https://napleslist.com/badges/preferred-vendor-badge-light.jpg" alt="Naples List Preferred Vendor" width="180" height="180" />
</a>`;

  return (
    <PublicShell>
      <section className="container-nl py-14">
        <p className="eyebrow">Partner with Naples List</p>
        <h1 className="mt-3 max-w-4xl font-serif text-5xl leading-tight">
          Reach Naples homeowners who don&apos;t shop on price.
        </h1>
        <p className="mt-5 max-w-3xl text-lg text-[var(--muted)]">
          The anti-Angi for Naples. No lead auctions, no race to the bottom. A short list, capped by trade, for owners who would rather be chosen than bid on.
        </p>
      </section>

      <section className="container-nl grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="card flex min-w-0 flex-col items-center p-8 text-center">
          <PreferredVendorBadge variant="light" className="h-56 w-56" />
          <div className="mt-4">
            <PreferredVendorBadge variant="dark" className="h-40 w-40" />
          </div>
          <div className="mt-4">
            <PreferredVendorBadge variant="pill" />
          </div>
        </div>
        <div className="card min-w-0 p-6">
          <h2 className="font-serif text-3xl">Embeddable trust seal</h2>
          <p className="mt-3 text-[var(--muted)]">
            Preferred Vendors can place this seal on their own site. It links back to the live Naples List profile.
          </p>
          <pre className="mt-4 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-[var(--sand)] p-4 text-sm">{embed}</pre>
        </div>
      </section>

      <section className="container-nl py-14">
        <p className="eyebrow">Live seat scarcity</p>
        <h2 className="mt-2 font-serif text-4xl">What is still open, by trade.</h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {seats.map((row) => (
            <div key={row.category} className="card px-5 py-4 font-medium">
              {row.label}
            </div>
          ))}
        </div>
      </section>

      <section className="container-nl grid gap-5 pb-14 md:grid-cols-2">
        {[pricing.basic, pricing.preferred, pricing.anchor, pricing.newsletterSponsor].map((tier) => (
          <article key={tier.id} className="card p-6">
            <p className="eyebrow">{tier.name}</p>
            <h3 className="mt-2 font-serif text-4xl">{tier.priceLabel}</h3>
            {"foundingLabel" in tier ? (
              <p className="mt-2 text-[var(--teal)]">{tier.foundingLabel}</p>
            ) : null}
            <p className="mt-3 text-[var(--muted)]">{tier.summary}</p>
            <ul className="mt-4 space-y-2">
              {tier.includes.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="container-nl pb-16">
        <VendorApplicationForm claimSlug={claim} />
      </section>
    </PublicShell>
  );
}
