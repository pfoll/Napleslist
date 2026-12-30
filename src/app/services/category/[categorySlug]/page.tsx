import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryHomeownerGuide } from "@/components/site/CategoryHomeownerGuide";
import { GuideRichText } from "@/components/site/GuideRichText";
import { HomeWatchCategoryHub } from "@/components/site/HomeWatchCategoryHub";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import { getCategoryGuide, listCategoryGuides } from "@/data/category-guides";
import { getCategoryPageUpgrade } from "@/data/category-page-upgrades";
import {
  activeServiceCategories,
  categoryToSlug,
  slugToCategory,
  vendorsInCategory,
} from "@/lib/category-slug";
import { categoryNeighborhoodHubLinks } from "@/lib/internal-linking";
import {
  buildBreadcrumbJsonLd,
  categoryFaqJsonLd,
  categoryItemListJsonLd,
  categoryPageDescription,
  categoryPageIntro,
  categoryPageShouldNoindex,
  categoryPageTitle,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import { HOME_WATCH_CATEGORY, type Vendor } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  const vendors = await getCachedPublicVendors();
  const slugs = new Set([
    ...activeServiceCategories(vendors as Vendor[]).map((category) => categoryToSlug(category)),
    ...listCategoryGuides().map((guide) => guide.slug),
  ]);
  return [...slugs].map((categorySlug) => ({ categorySlug }));
}

async function resolveCategory(categorySlug: string) {
  const vendors = (await getCachedPublicVendors()) as Vendor[];
  const category =
    slugToCategory(categorySlug, activeServiceCategories(vendors)) ??
    getCategoryGuide(categoryToSlug(categorySlug))?.category;
  if (!category) return null;
  return {
    category,
    vendors: vendorsInCategory(vendors, category),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorySlug: string }>;
}): Promise<Metadata> {
  const { categorySlug } = await params;
  const resolved = await resolveCategory(categorySlug);
  if (!resolved) {
    return { title: { absolute: "Home services in Naples, FL | Naples List" } };
  }
  const title = categoryPageTitle(resolved.category);
  const description = categoryPageDescription(resolved.category);
  return pageSocialMetadata({
    title,
    description,
    path: `/services/category/${categoryToSlug(resolved.category)}`,
    robots: categoryPageShouldNoindex(resolved.category, resolved.vendors.length)
      ? { index: false, follow: true }
      : undefined,
  });
}

export default async function ServiceCategoryPage({
  params,
}: {
  params: Promise<{ categorySlug: string }>;
}) {
  const { categorySlug } = await params;
  const resolved = await resolveCategory(categorySlug);
  if (!resolved) notFound();

  const { category, vendors } = resolved;
  const anchors = vendors.filter((vendor) => vendor.listingTier === "anchor");
  const preferred = vendors.filter((vendor) => vendor.listingTier === "preferred");
  const basic = vendors.filter((vendor) => vendor.listingTier === "basic");
  const jsonLd = categoryItemListJsonLd(category, vendors);
  const guide = getCategoryGuide(categoryToSlug(category));
  const upgrade = getCategoryPageUpgrade(categoryToSlug(category));
  const faqs = upgrade?.faqs ?? guide?.faqs ?? [];
  const faqJsonLd = faqs.length ? categoryFaqJsonLd(faqs) : null;
  const guideForPage = guide && upgrade ? { ...guide, faqs: upgrade.faqs } : guide;
  const neighborhoodHubs =
    upgrade?.neighborhoods?.length
      ? upgrade.neighborhoods
      : categoryNeighborhoodHubLinks(category);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Services", path: "/services" },
    { name: category, path: `/services/category/${categoryToSlug(category)}` },
  ]);

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      ) : null}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl">
          <nav aria-label="Breadcrumb" className="text-sm text-[var(--muted)]">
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
              <li aria-current="page">{category}</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Naples home services</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            {upgrade?.h1
              ? upgrade.h1
              : category === HOME_WATCH_CATEGORY
                ? "Naples Home Watch Services"
                : `${category} Pros in Naples, FL`}
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            {categoryPageIntro(category)}
          </p>
          <p className="mt-4 max-w-3xl text-[var(--muted)]">
            Paid placements appear first: the Exclusive Category Anchor at the top, then Preferred Vendors, then free listings. Paid placement affects position, not our review standards.{" "}
            <Link href="/how-we-vet" className="text-[var(--teal)] underline">How we vet</Link>
          </p>
          {upgrade ? (
            <aside id="quick-answer" className="card mt-8 max-w-3xl p-6">
              <p className="eyebrow">Quick Answer</p>
              <p className="mt-3 text-lg text-[var(--muted)]">{upgrade.quickAnswer}</p>
            </aside>
          ) : null}
        </div>
      </section>
      <section className="container-nl space-y-10 py-12">
        {anchors.length ? (
          <section>
            <p className="eyebrow">Pinned first</p>
            <h2 className="mt-2 font-serif text-3xl">Category Anchor</h2>
            <div className="mt-4 grid gap-5">
              {anchors.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}
        {preferred.length ? (
          <section>
            <p className="eyebrow">Capped at three per trade</p>
            <h2 className="mt-2 font-serif text-3xl">Preferred Vendors</h2>
            <div className="mt-4 grid gap-5">
              {preferred.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}
        {basic.length ? (
          <section>
            <p className="eyebrow">Public listings</p>
            <h2 className="mt-2 font-serif text-3xl">Listed Vendors</h2>
            <div className="mt-4 grid gap-5">
              {basic.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}
        {!vendors.length && category !== HOME_WATCH_CATEGORY ? (
          <article className="card p-8">
            <p className="eyebrow">Honest directory status</p>
            <h2 className="mt-2 font-serif text-3xl">
              No public vetted pros are listed in this category yet
            </h2>
            <p className="mt-3 max-w-3xl text-[var(--muted)]">
              Naples List does not invent companies to fill an empty category. Use the
              hiring checks and cost guide on this page while listings are reviewed.
            </p>
          </article>
        ) : null}
        {category === HOME_WATCH_CATEGORY ? (
          <HomeWatchCategoryHub vendorCount={vendors.length} />
        ) : null}
        {upgrade?.compareSection ? (
          <article className="card p-8">
            <h2 className="font-serif text-3xl">{upgrade.compareSection.heading}</h2>
            <p className="mt-4 text-[var(--muted)]">
              <GuideRichText text={upgrade.compareSection.intro} />
            </p>
            <ol className="mt-5 list-decimal space-y-3 pl-5">
              {upgrade.compareSection.steps.map((step) => (
                <li key={step} className="rounded-2xl border border-[var(--border)] bg-[#f3ede2] px-4 py-3">
                  <GuideRichText text={step} />
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[var(--muted)]">
              <GuideRichText text={upgrade.compareSection.closing} />
            </p>
          </article>
        ) : null}
        {guideForPage ? <CategoryHomeownerGuide guide={guideForPage} /> : null}
        {upgrade?.relatedGuides?.length ? (
          <section>
            <h2 className="font-serif text-3xl">Related guides</h2>
            <ul className="mt-4 space-y-2">
              {upgrade.relatedGuides.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[var(--teal)] underline">{link.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {neighborhoodHubs.length ? (
          <section>
            <h2 className="font-serif text-3xl">Neighborhood hubs</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {neighborhoodHubs.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[var(--teal)] underline">{link.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className="max-w-3xl text-sm text-[var(--muted)]">
          Listings on this page include free businesses and, when a seat is filled, paid Preferred Vendor and Exclusive Category Anchor placements. Paid placements are labeled &quot;Paid placement&quot; and can appear above free listings. Every listed business goes through the same basic editorial review, whether or not it pays. Businesses showing the Naples List gold medallion also passed the Founding Partner seal check. Before you hire, check the license at myfloridalicense.com and ask for proof of insurance. See a problem with a listing? Email hello@napleslist.com. We acknowledge corrections and complaints within 2 business days and resolve them or explain our decision within 10 business days.
        </p>
        {category === HOME_WATCH_CATEGORY ? (
          <p>
            <Link href="/guides/home-watch-cost" className="text-[var(--teal)] underline">
              Read the Naples Home Watch cost guide
            </Link>
          </p>
        ) : null}
        <p>
          <Link href="/services" className="text-[var(--teal)] underline">
            Back to the full services directory
          </Link>
        </p>
      </section>
    </PublicShell>
  );
}
