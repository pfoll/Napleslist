import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { EmbedSealStudio } from "@/components/site/EmbedSealStudio";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorApplicationForm } from "@/components/site/VendorApplicationForm";
import { pricing, SEAT_CAPS } from "@/config/pricing";
import { scarcityGrid } from "@/lib/scarcity";
import { listVendors } from "@/lib/store";

export const metadata = { title: "For Vendors" };

export default async function ForVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ claim?: string }>;
}) {
  const { claim } = await searchParams;
  const seats = scarcityGrid(await listVendors());
  const embed = `<a href="https://napleslist.com/services/your-company" target="_blank" rel="noopener noreferrer">
  <img src="https://napleslist.com/badges/preferred-vendor-badge-light.jpg" alt="Naples List Preferred Vendor" width="180" height="180" />
</a>`;

  return (
    <PublicShell>
      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">Partner with Naples List</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl leading-tight md:text-6xl">
            Reach Naples homeowners who don&apos;t shop on price.
          </h1>
          <p className="mt-5 max-w-3xl text-lg text-[var(--muted)]">
            The anti-Angi for Naples. No lead auctions, no race to the bottom. A short list, capped by trade, for owners who would rather be chosen than bid on.
          </p>
        </div>
      </section>

      <section className="band-teal py-16">
        <div className="container-nl grid items-center gap-10 lg:grid-cols-2">
          <div className="flex flex-wrap items-center justify-center gap-8">
            <PreferredVendorBadge variant="light" className="h-52 w-52" />
            <PreferredVendorBadge variant="dark" className="h-52 w-52" />
          </div>
          <div>
            <p className="eyebrow eyebrow-light">The award seal</p>
            <h2 className="mt-3 font-serif text-4xl">A Roman laurel, not a paid sticker.</h2>
            <p className="mt-4 text-[#f7f1e6]/80">
              Light and dark seals for print, web, and the vendor&apos;s own site. Compact pills mark Preferred Vendor and Category Anchor on the list.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <PreferredVendorBadge variant="pill" />
              <PreferredVendorBadge variant="pill" label="Category Anchor" />
            </div>
          </div>
        </div>
      </section>

      <section className="container-nl py-16">
        <EmbedSealStudio embed={embed} />
      </section>

      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">Live seat scarcity</p>
          <h2 className="mt-2 font-serif text-4xl">What is still open, by trade.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {seats.map((row) => {
              const preferredFilled = SEAT_CAPS.preferredPerTrade - row.preferredOpen;
              const preferredPct = (preferredFilled / SEAT_CAPS.preferredPerTrade) * 100;
              return (
                <div key={row.category} className="card p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl">{row.category}</h3>
                    <span className="text-sm text-[var(--muted)]">
                      {row.anchorsOpen} Anchor · {row.preferredOpen} Preferred open
                    </span>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#e7dfd2]">
                    <div className="h-full rounded-full bg-[#0e5664]" style={{ width: `${preferredPct}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {preferredFilled} of {SEAT_CAPS.preferredPerTrade} Preferred seats filled
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-nl grid gap-5 py-16 md:grid-cols-2">
        {[pricing.basic, pricing.preferred, pricing.anchor, pricing.newsletterSponsor].map((tier) => (
          <article key={tier.id} className="card relative overflow-hidden p-7">
            {"foundingLabel" in tier ? <div className="absolute inset-x-0 top-0 h-[3px] bg-[#c5a059]" /> : null}
            <p className="eyebrow">{tier.name}</p>
            <h3 className="mt-2 font-serif text-4xl">{tier.priceLabel}</h3>
            {"foundingLabel" in tier ? (
              <p className="mt-2 text-[var(--teal)]">{tier.foundingLabel}</p>
            ) : null}
            {"foundingMonthly" in tier && "monthly" in tier ? (
              <p className="mt-1 text-sm text-[var(--muted)]">
                Founding members save ${tier.monthly - tier.foundingMonthly}/mo
              </p>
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

      <section className="container-nl pb-20">
        <VendorApplicationForm claimSlug={claim} />
      </section>
    </PublicShell>
  );
}
