import Link from "next/link";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { NewsletterForm } from "@/components/site/NewsletterForm";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import { latestIssue } from "@/lib/newsletter";
import { listVendors } from "@/lib/store";

const pills = [
  { href: "/services", label: "Services" },
  { href: "/directory/eat-drink", label: "Eat & Drink" },
  { href: "/directory/play", label: "Play" },
  { href: "/directory/stay", label: "Stay" },
  { href: "/directory/live", label: "Live" },
  { href: "/directory/shop", label: "Shop" },
  { href: "/directory/events", label: "Events" },
];

export default function HomePage() {
  const vendors = listVendors();
  const preferred = vendors.filter((vendor) => vendor.listingTier !== "basic").slice(0, 3);
  const issue = latestIssue();

  return (
    <PublicShell>
      <section className="container-nl grid gap-10 py-16 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <p className="eyebrow">Naples · Marco Island · Southwest Florida</p>
          <h1 className="mt-4 font-serif text-5xl leading-tight md:text-6xl">
            The locals&apos; guide to <em>Naples.</em>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-[var(--muted)]">
            Where to eat, play, stay, and the trades we actually trust — a curated list for the people who live here and the ones lucky enough to visit.
          </p>
          <form action="/services" className="mt-8 flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="home-search">
              Search Naples List
            </label>
            <input
              id="home-search"
              name="q"
              placeholder="Search plumbers, dining, beaches, events..."
              className="min-h-14 flex-1 rounded-full border border-[var(--border)] bg-white px-5"
            />
            <button className="btn btn-teal" type="submit">
              Search
            </button>
          </form>
          <div className="mt-5 flex flex-wrap gap-2">
            {pills.map((pill) => (
              <Link key={pill.href} href={pill.href} className="rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline">
                {pill.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="card flex flex-col items-center p-8 text-center">
          <PreferredVendorBadge variant="light" className="h-56 w-56" />
          <p className="mt-4 font-serif text-2xl">Preferred Vendors</p>
          <p className="mt-2 text-[var(--muted)]">
            A short list, capped by trade. The seal is earned, not bought by the click.
          </p>
        </div>
      </section>

      <section className="container-nl py-8">
        <p className="eyebrow">Preferred Vendors Spotlight</p>
        <h2 className="mt-2 font-serif text-4xl">The crews we would send a neighbor to.</h2>
        <div className="mt-8 grid gap-5">
          {preferred.map((vendor) => (
            <VendorCard key={vendor.id} vendor={vendor} />
          ))}
        </div>
      </section>

      <section className="container-nl grid gap-6 py-12 lg:grid-cols-[1.2fr_0.8fr]">
        <article className="card p-8">
          <p className="eyebrow">This Week in Naples</p>
          <h2 className="mt-2 font-serif text-4xl">Issue #{issue.number} · {issue.dateLabel}</h2>
          <p className="mt-4 text-[var(--muted)]">{issue.intro}</p>
          <p className="mt-3 text-sm text-[var(--muted)]">
            Pulled from the recovered Wednesday archive. We do not invent events or openings.
          </p>
          <Link href={`/newsletter/${issue.slug}`} className="btn btn-teal mt-6">
            Read the issue
          </Link>
        </article>
        <PresentingSponsorCard
          title="A quieter room for a serious local partner"
          body="This is how a luxury realtor, wealth advisor, medspa, or private club appears on Naples List: an editorial presenting card, never a banner ad."
        />
      </section>

      <section className="container-nl py-8">
        <div className="card p-8 md:p-10">
          <p className="eyebrow">Wednesday Newsletter</p>
          <h2 className="mt-2 font-serif text-4xl">What&apos;s new, what&apos;s open, what&apos;s worth your time.</h2>
          <p className="mt-3 max-w-2xl text-[var(--muted)]">
            One short email each week. No noise, and no sold-out inbox.
          </p>
          <NewsletterForm />
        </div>
      </section>
    </PublicShell>
  );
}
