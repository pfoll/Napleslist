import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConciergeNewsletterForm } from "@/components/site/ConciergeNewsletterForm";
import { PrintClosingPdfButton } from "@/components/site/PrintClosingPdfButton";
import { PublicShell } from "@/components/site/PublicShell";
import { RealtorConciergeTracker } from "@/components/site/RealtorConciergeTracker";
import {
  PUBLIC_CONCIERGE_PHONE,
  PUBLIC_CONCIERGE_PHONE_HREF,
  PUBLIC_CONTACT_EMAIL,
  PUBLIC_CONTACT_MAILTO,
} from "@/lib/public-contact";
import {
  getRealtorPartner,
  getRealtorShortList,
  realtorConciergePath,
  type RealtorPartner,
  type RealtorShortListSection,
} from "@/lib/realtor-partners";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { getCachedPublicVendors } from "@/lib/public-vendors";

export const dynamic = "force-dynamic";

function partnerTitle(partner: RealtorPartner): string {
  if (partner.isDemo) {
    return `Sample Closing Concierge Preview | Naples List`;
  }
  return `${partner.agentName} Closing Concierge | Naples List`;
}

function partnerDescription(partner: RealtorPartner): string {
  if (partner.isDemo) {
    return "Sample preview of a co-branded Naples List closing concierge page for luxury realtor partners. Not a real agent listing.";
  }
  return `First-90-day Naples homeowner short list prepared with ${partner.agentName} at ${partner.brokerage}, powered by Naples List.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const partner = getRealtorPartner(slug);
  if (!partner) {
    return { title: { absolute: "Closing Concierge | Naples List" } };
  }

  const path = realtorConciergePath(partner.slug);
  const base = pageSocialMetadata({
    title: partnerTitle(partner),
    description: partnerDescription(partner),
    path,
  });

  if (partner.isDemo) {
    return {
      ...base,
      robots: { index: false, follow: false },
    };
  }

  return base;
}

function Monogram({ value }: { value: string }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[rgba(197,160,89,0.45)] bg-[var(--linen)] font-serif text-2xl text-[var(--teal-deep)]"
    >
      {value}
    </div>
  );
}

function ShortListSection({ section }: { section: RealtorShortListSection }) {
  return (
    <section
      className="concierge-shortlist-section border-t border-[var(--border)] py-8 first:border-t-0 first:pt-0"
      aria-labelledby={`shortlist-${section.slug}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{section.label}</p>
          <h3
            id={`shortlist-${section.slug}`}
            className="mt-2 font-serif text-3xl text-[var(--ink)]"
          >
            {section.category}
          </h3>
        </div>
        <Link
          href={section.categoryHref}
          className="text-sm font-medium text-[var(--teal)] no-underline"
        >
          View category
        </Link>
      </div>

      {section.isOpenSlot ? (
        <article className="mt-5 rounded-[1.35rem] border border-dashed border-[var(--border)] bg-[var(--ivory)] p-6">
          <p className="eyebrow">Open slot</p>
          <h4 className="mt-2 font-serif text-2xl">
            Vetting in progress for Collier County
          </h4>
          <p className="mt-3 max-w-2xl text-[var(--muted)]">
            Naples List does not invent vendors. When a vetted {section.label}{" "}
            pro is live, the card will appear here.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={section.categoryHref}
              className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
            >
              Category hub
            </Link>
            <Link
              href={section.costGuideHref}
              className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
            >
              Cost guide
            </Link>
          </div>
        </article>
      ) : (
        <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {section.listings.map((listing) => (
            <li key={listing.slug}>
              <article className="h-full rounded-[1.35rem] border border-[var(--border)] bg-[var(--ivory)] p-5">
                <h4 className="font-serif text-2xl">
                  <Link
                    href={listing.profileHref}
                    className="no-underline text-[var(--ink)]"
                  >
                    {listing.displayName}
                  </Link>
                </h4>
                {listing.phone ? (
                  <p className="mt-3 text-[var(--ink)]">
                    {listing.phoneHref ? (
                      <a href={listing.phoneHref} className="no-underline">
                        {listing.phone}
                      </a>
                    ) : (
                      listing.phone
                    )}
                  </p>
                ) : null}
                {listing.license ? (
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    FL License {listing.license}
                  </p>
                ) : null}
                <p className="mt-4">
                  <Link
                    href={listing.profileHref}
                    className="text-sm font-medium text-[var(--teal)] no-underline"
                  >
                    View profile
                  </Link>
                </p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function RealtorConciergePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const partner = getRealtorPartner(slug);
  if (!partner) notFound();

  const vendors = await getCachedPublicVendors();
  const shortList = getRealtorShortList(partner, vendors);

  return (
    <PublicShell>
      <RealtorConciergeTracker
        realtorSlug={partner.slug}
        isDemo={partner.isDemo}
      />
      <div className="concierge-sheet">
        <section className="band-linen border-b border-[var(--border)] py-12 md:py-14">
          <div className="container-nl">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex gap-5">
                <Monogram value={partner.monogram} />
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="eyebrow">Closing Concierge</p>
                    {partner.isDemo ? (
                      <span className="rounded-full border border-[rgba(197,160,89,0.55)] bg-[rgba(197,160,89,0.12)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--teal-deep)]">
                        Sample Preview
                      </span>
                    ) : null}
                  </div>
                  <h1 className="mt-3 font-serif text-4xl md:text-5xl">
                    {partner.agentName}
                  </h1>
                  <p className="mt-2 text-lg text-[var(--muted)]">
                    {partner.title} · {partner.brokerage}
                  </p>
                  <p className="mt-4 max-w-2xl text-[var(--ink)]">
                    Prepared for your new Naples home · Powered by Naples List
                  </p>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
                    <a
                      href={`tel:+1${partner.phone.replace(/\D/g, "")}`}
                      className="no-underline"
                    >
                      {partner.phone}
                    </a>
                    <a href={`mailto:${partner.email}`} className="no-underline">
                      {partner.email}
                    </a>
                  </div>
                  <p className="mt-4 max-w-2xl text-[var(--muted)]">
                    {partner.welcomeNote}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
                <PrintClosingPdfButton />
              </div>
            </div>
          </div>
        </section>

        <section className="container-nl py-12 md:py-14">
          <div className="max-w-3xl">
            <p className="eyebrow">First 90 days</p>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">
              New Naples homeowner vetted short list
            </h2>
            <p className="mt-4 text-lg text-[var(--muted)]">
              Live Naples List directory picks for the six trades that matter
              most after closing. Licenses shown only when recorded.
            </p>
          </div>
          <div className="mt-10">
            {shortList.map((section) => (
              <ShortListSection key={section.slug} section={section} />
            ))}
          </div>
        </section>

        <section className="border-t border-[var(--border)] bg-[var(--linen)] py-12 md:py-14">
          <div className="container-nl grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="eyebrow">The Wednesday Letter</p>
              <h2 className="mt-3 font-serif text-4xl">
                One weekly Naples homeowner briefing
              </h2>
              <p className="mt-4 max-w-xl text-[var(--muted)]">
                Quiet coastal maintenance notes, storm timing, and vetted local
                context. Unsubscribe anytime. Zero spam.
              </p>
              <ConciergeNewsletterForm
                realtorSlug={partner.slug}
                isDemo={partner.isDemo}
              />
              <p className="mt-3 text-sm text-[var(--muted)] concierge-no-print">
                One field. One weekly letter. No lead auctions.
              </p>
            </div>

            <aside className="rounded-[1.35rem] border border-[var(--border)] bg-[var(--ivory)] p-6 md:p-7">
              <p className="eyebrow">Naples List Concierge</p>
              <h2 className="mt-3 font-serif text-3xl">Need a hand?</h2>
              <p className="mt-3 text-[var(--muted)]">
                Questions about a listing, a license, or this closing folder.
              </p>
              <div className="mt-6 space-y-3">
                <p>
                  <a
                    href={PUBLIC_CONCIERGE_PHONE_HREF}
                    className="font-medium text-[var(--ink)] no-underline"
                  >
                    {PUBLIC_CONCIERGE_PHONE}
                  </a>
                </p>
                <p>
                  <a
                    href={PUBLIC_CONTACT_MAILTO}
                    className="font-medium text-[var(--ink)] no-underline"
                  >
                    {PUBLIC_CONTACT_EMAIL}
                  </a>
                </p>
              </div>
              <div className="mt-6 concierge-no-print">
                <PrintClosingPdfButton className="btn btn-teal" />
              </div>
            </aside>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
