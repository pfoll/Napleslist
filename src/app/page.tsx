import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { CheatSheetDownload } from "@/components/site/CheatSheetDownload";
import { NewsletterForm } from "@/components/site/NewsletterForm";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import { latestIssue } from "@/lib/newsletter";
import { HOME_SEARCH_PLACEHOLDER } from "@/lib/search";
import {
  HOME_PAGE_DESCRIPTION,
  HOME_PAGE_TITLE,
  HOME_PAGE_URL,
  organizationJsonLd,
  websiteJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { getCachedPublicVendors } from "@/lib/public-vendors";

export const revalidate = 60;

export const metadata: Metadata = pageSocialMetadata({
  title: HOME_PAGE_TITLE,
  description: HOME_PAGE_DESCRIPTION,
  path: "/",
  canonical: null,
});

const pills = [
  { href: "/services", label: "Services" },
  { href: "/services/category/hvac", label: "HVAC" },
  { href: "/services/category/mold-inspection-remediation", label: "Mold" },
  { href: "/services/category/water-damage-restoration", label: "Water Damage" },
  { href: "/services/category/painting", label: "Painting" },
  { href: "/services/category/hurricane-shutters", label: "Shutters" },
  { href: "/services/category/lawn-landscaping", label: "Lawn" },
  { href: "/services/category/home-watch", label: "Home Watch" },
  { href: "/guides", label: "Guides" },
  { href: "/cheat-sheet", label: "Cheat sheet" },
  { href: "/price-index", label: "Price Index" },
  { href: "/newsletter", label: "Newsletter" },
];

const discoveryLinks = [
  { href: "/services/category/home-watch", label: "Home Watch pros" },
  { href: "/services/category/hvac", label: "HVAC pros" },
  { href: "/services/category/mold-inspection-remediation", label: "Mold pros" },
  {
    href: "/services/category/water-damage-restoration",
    label: "Water damage pros",
  },
  { href: "/guides/home-watch-cost", label: "Home Watch cost" },
  {
    href: "/guides/mold-inspection-remediation-cost",
    label: "Mold inspection cost",
  },
  {
    href: "/guides/hurricane-shutters-cost",
    label: "Hurricane shutters cost",
  },
  {
    href: "/guides/impact-window-rebates-naples-florida",
    label: "Impact window rebates",
  },
  { href: "/guides/5000-ac-rule-naples-florida", label: "$5,000 AC rule" },
  { href: "/guides/plumber-cost-naples-florida", label: "Plumber cost" },
  { href: "/neighborhoods", label: "Naples neighborhoods" },
  {
    href: "/neighborhoods/golden-gate-estates",
    label: "Golden Gate Estates",
  },
  { href: "/neighborhoods/marco-island", label: "Marco Island" },
  {
    href: "/services/southern-electric-llc",
    label: "Southern Electric",
  },
];

export default async function HomePage() {
  const vendors = await getCachedPublicVendors();
  const featured = vendors.filter((vendor) => vendor.listingTier !== "basic");
  const spotlight = featured.length ? featured : vendors.slice(0, 6);
  const issue = latestIssue();

  const organizationLd = organizationJsonLd();
  const websiteLd = websiteJsonLd();

  return (
    <PublicShell>
      <link rel="canonical" href={HOME_PAGE_URL} />
      <meta property="og:url" content={HOME_PAGE_URL} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }}
      />
      <section className="relative min-h-[78vh] overflow-hidden">
        <Image
          src="/images/naples-hero-editorial.jpg"
          alt="Gulf shoreline and palms along a Naples beach at golden hour"
          fill
          priority
          fetchPriority="high"
          className="object-cover object-[70%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b3f4a]/82 via-[#0b3f4a]/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b3f4a]/35 via-transparent to-black/10" />
        <div className="container-nl relative flex min-h-[78vh] flex-col justify-end pb-16 pt-28 md:justify-center md:pb-20">
          <p className="eyebrow eyebrow-light">Naples · Marco Island · Southwest Florida</p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[1.05] text-[#fbf9f5] md:text-7xl">
            Trusted home services for <em>Naples.</em>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-[#f7f1e6]/90">
            Listed local pros and the Wednesday homeowner letter, written for the people who keep a house here.
          </p>
          <form action="/services" className="mt-8 flex max-w-2xl flex-col gap-3 rounded-[1.6rem] border border-white/25 bg-white/16 p-2 shadow-[0_20px_60px_rgba(11,63,74,0.28)] backdrop-blur-xl sm:flex-row">
            <label className="sr-only" htmlFor="home-search">
              Search Naples List
            </label>
            <input
              id="home-search"
              name="q"
              placeholder={HOME_SEARCH_PLACEHOLDER}
              className="min-h-14 flex-1 rounded-full border-0 bg-[#fbf9f5]/95 px-5"
            />
            <button className="btn btn-teal" type="submit">
              Search
            </button>
          </form>
          <div className="mt-5 flex flex-wrap gap-2">
            {pills.map((pill) => (
              <Link
                key={pill.href}
                href={pill.href}
                className="rounded-full border border-white/25 bg-white/12 px-4 py-2 text-sm font-medium text-[#fbf9f5] no-underline backdrop-blur-md"
              >
                {pill.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="band-linen border-b border-[var(--border)] py-14">
        <div className="container-nl">
          <p className="eyebrow">Start with these Naples checks</p>
          <h2 className="mt-3 max-w-3xl font-serif text-3xl md:text-4xl">
            Local cost guides and Home Watch, one click from home.
          </h2>
          <p className="mt-3 max-w-2xl text-[var(--muted)]">
            Direct links for seasonal owners pricing Home Watch, impact-window rebates, the $5,000 AC rule, and Naples plumber rates.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {discoveryLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="band-teal py-20">
        <div className="container-nl">
          <div className="grid items-center gap-10 lg:grid-cols-[280px_1fr]">
            <div className="flex flex-col items-center text-center">
              {spotlight.some((vendor) => vendor.sealIssued === true) ? (
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <PreferredVendorBadge
                    kind="founding"
                    variant="dark"
                    className="h-40 w-40"
                  />
                </div>
              ) : null}
              <p className="mt-5 font-serif text-3xl">
                {featured.length ? "Preferred Vendors" : "Listed Directory Pros"}
              </p>
              <p className="mt-2 max-w-xs text-[#f7f1e6]/78">
                Free listings are reviewed for a public directory and never sold on a pay-per-click auction. Founding Preferred and Exclusive Category Anchor are flat-rate featured memberships. The gold medallion appears only after the Founding Partner seal check.
              </p>
            </div>
            <div>
              <p className="eyebrow eyebrow-light">
                {featured.length ? "Preferred Vendors Spotlight" : "Listed Directory Spotlight"}
              </p>
              <h2 className="mt-3 font-serif text-4xl md:text-5xl">The crews we would send a neighbor to.</h2>
              <div className="mt-8 grid gap-5">
                {spotlight.map((vendor) => (
                  <VendorCard key={vendor.id} vendor={vendor} tone="dark" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[var(--border)] py-14">
        <div className="container-nl flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow">Naples Homeowner Cheat Sheet</p>
            <h2 className="mt-2 font-serif text-3xl">Numbers, sprinkler days, and a hiring check.</h2>
            <p className="mt-2 max-w-2xl text-[var(--muted)]">
              A free two-page sheet for Collier County homes. No email required.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/cheat-sheet" className="btn btn-ghost">View the cheat sheet</Link>
            <CheatSheetDownload source="homepage" />
          </div>
        </div>
      </section>

      <section className="border-b border-[var(--border)] py-14">
        <div className="container-nl flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow">Naples Home Price Index</p>
            <h2 className="mt-2 font-serif text-3xl">Median declared permit values for Collier County jobs.</h2>
            <p className="mt-2 max-w-2xl text-[var(--muted)]">
              AC changeouts, roofs, water heaters, pools, windows, and shutters from county issued-permit records in unincorporated Collier County.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/price-index" className="btn btn-ghost">Open the Price Index</Link>
          </div>
        </div>
      </section>

      <section className="band-linen py-20">
        <div className="container-nl grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <article className="card p-8 md:p-10">
            <p className="eyebrow">Wednesday homeowner letter</p>
            <p className="newsletter-badge mt-4">
              Issue #{issue.number} · {issue.weekdayDateLabel}
            </p>
            <h2 className="mt-4 font-serif text-4xl leading-tight">{issue.title}</h2>
            <p className="mt-4 text-[var(--muted)]">{issue.intro}</p>
            <p className="mt-3 text-sm text-[var(--muted)]">
              We do not invent listings, dates, or vendor claims.
            </p>
            <Link href={`/newsletter/${issue.slug}`} className="btn btn-teal mt-6">
              Read Issue #{issue.number}
            </Link>
          </article>
          <PresentingSponsorCard
            title="A quieter room for a serious local partner"
            body="This is how a luxury realtor, wealth advisor, medspa, or private club appears on Naples List: an editorial presenting card, never a banner ad."
          />
        </div>
      </section>

      <section className="py-20">
        <div className="container-nl">
          <div className="card p-8 md:p-12">
            <p className="eyebrow">Wednesday Newsletter</p>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">Trusted local pros, and the homeowner notes worth your time.</h2>
            <p className="mt-4 max-w-2xl text-[var(--muted)]">
              One short Wednesday email for Naples homeowners. No noise, and no sold-out inbox.
            </p>
            <NewsletterForm source="homepage" />
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
