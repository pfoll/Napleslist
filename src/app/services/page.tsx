import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import { ServicesDirectory } from "@/components/site/ServicesDirectory";
import { listVendors } from "@/lib/store";

export const metadata = { title: "Home Services" };

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const vendors = await listVendors();

  return (
    <PublicShell>
      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl">
          <p className="eyebrow">Flagship directory</p>
          <h1 className="mt-3 max-w-3xl font-serif text-5xl md:text-6xl">Home services, kept short on purpose.</h1>
          <p className="mt-4 max-w-2xl text-lg text-[var(--muted)]">
            Preferred Vendors sit at the top. Basic listings stay public, with a quiet claim link. No lead auctions.
          </p>
        </div>
      </section>
      <section className="container-nl py-12">
        <ServicesDirectory vendors={vendors} initialQuery={q ?? ""} />
        <div className="mt-14">
          <PresentingSponsorCard
            kicker="Featured Local Partner"
            title="Need a household name beside this list?"
            body="Category partners appear as an editorial card for a luxury realtor, wealth advisor, medspa, or private club."
          />
        </div>
      </section>
    </PublicShell>
  );
}
