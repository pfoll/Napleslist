import type { Metadata } from "next";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { EmbedSealStudio } from "@/components/site/EmbedSealStudio";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { PublicShell } from "@/components/site/PublicShell";
import { StripeCheckoutButton } from "@/components/site/StripeCheckoutButton";
import { VendorApplicationForm } from "@/components/site/VendorApplicationForm";
import { pricing } from "@/config/pricing";
import { scarcityGrid } from "@/lib/scarcity";
import {
  FOR_VENDORS_FAQS,
  categoryFaqJsonLd,
  forVendorsServiceJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { stripeLinkById } from "@/lib/stripe-links";
import { listPublicVendors } from "@/lib/store";
import type { Vendor } from "@/lib/types";

export const metadata: Metadata = pageSocialMetadata({
  title: "For Vendors | Naples List",
  description:
    "Reach Naples homeowners who do not shop on price. Category Anchor and Preferred Vendor seats on a short local list, with no lead auctions.",
  path: "/for-vendors",
});

export default async function ForVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ claim?: string; enrolled?: string }>;
}) {
  const { claim, enrolled } = await searchParams;
  const seats = scarcityGrid((await listPublicVendors()) as Vendor[]);
  const foundingMonthly = stripeLinkById("founding-monthly");
  const foundingAnnual = stripeLinkById("founding-annual");
  const preferredMonthly = stripeLinkById("preferred-monthly");
  const anchorMonthly = stripeLinkById("anchor-monthly");
  const anchorStandard = stripeLinkById("anchor-standard-monthly");
  const sponsorMonthly = stripeLinkById("sponsor-monthly");
  const embed = `<a href="https://napleslist.com/services/your-company" target="_blank" rel="noopener noreferrer">
  <img src="https://napleslist.com/badges/preferred-vendor-badge-light.jpg" alt="Naples List Preferred Vendor" width="180" height="180" />
</a>`;
  const serviceLd = forVendorsServiceJsonLd();
  const faqLd = categoryFaqJsonLd([...FOR_VENDORS_FAQS]);

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      {enrolled === "true" ? (
        <section className="border-y border-[#c5a059] bg-[linear-gradient(90deg,#e7f6ee_0%,#f7f1e0_100%)] py-6">
          <div className="container-nl">
            <p className="eyebrow text-[#1f7a4d]">Enrollment confirmed</p>
            <h2 className="mt-2 font-serif text-3xl text-[#1f2a2e]">
              Thank you. Your Preferred or Anchor profile is activating.
            </h2>
            <p className="mt-2 max-w-3xl text-[var(--muted)]">
              Payment is in. Naples List is matching your seat, and Patrick will follow up shortly to confirm the live listing, badge, and welcome details.
            </p>
          </div>
        </section>
      ) : null}

      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">Partner with Naples List</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl leading-tight md:text-6xl">
            Reach Naples homeowners who don&apos;t shop on price.
          </h1>
          <p className="mt-5 max-w-3xl text-lg text-[var(--muted)]">
            The anti-Angi for Naples. No lead auctions, no race to the bottom. A short list, capped by trade, for owners who would rather be chosen than bid on. Paid placement starts on day 1, with no free trial.
          </p>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            Questions about a seat, a claim, or a listing? Email{" "}
            <PublicEmailLink className="text-[var(--teal)] underline" />.
          </p>
        </div>
      </section>

      <section className="container-nl py-16">
        <p className="eyebrow">3-click Google Ads math</p>
        <h2 className="mt-3 max-w-4xl font-serif text-4xl md:text-5xl">
          Three Naples clicks can cost more than a month of founding placement.
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <article className="card p-6">
            <p className="eyebrow">Local service clicks</p>
            <p className="mt-3 font-serif text-4xl">$36.59</p>
            <p className="mt-3 text-[var(--muted)]">
              Naples local service clicks average $36.59 per click.
            </p>
          </article>
          <article className="card p-6">
            <p className="eyebrow">3 clicks</p>
            <p className="mt-3 font-serif text-4xl">$110</p>
            <p className="mt-3 text-[var(--muted)]">
              Three clicks can run about $110, and those visitors may not even call.
            </p>
          </article>
          <article className="card p-6">
            <p className="eyebrow">Founding Preferred</p>
            <p className="mt-3 font-serif text-4xl">$99/mo</p>
            <p className="mt-3 text-[var(--muted)]">
              Flat Founding Preferred placement. One booked job pays for months of that flat rate.
            </p>
          </article>
        </div>
      </section>

      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">Day-1 tangible assets</p>
          <h2 className="mt-3 font-serif text-4xl">What you get the day you enroll.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <article className="card p-6">
              <h3 className="font-serif text-2xl">Hosted Naples SEO profile</h3>
              <p className="mt-3 text-[var(--muted)]">
                A live Naples List profile with a local backlink to your business.
              </p>
            </article>
            <article className="card p-6">
              <h3 className="font-serif text-2xl">Naples List Trust Badge</h3>
              <p className="mt-3 text-[var(--muted)]">
                The trust badge for your website, trucks, and invoices.
              </p>
            </article>
            <article className="card p-6">
              <h3 className="font-serif text-2xl">Wednesday spotlight</h3>
              <p className="mt-3 text-[var(--muted)]">
                A featured spotlight in the Wednesday Naples Newsletter.
              </p>
            </article>
          </div>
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
            <h2 className="mt-3 font-serif text-4xl">A paid featured seal for claimed members.</h2>
            <p className="mt-4 text-[#f7f1e6]/80">
              Light and dark seals for print, web, and the vendor&apos;s own site. Compact pills mark Preferred Vendor and Category Anchor only after a business claims the listing and enrolls in that paid membership. Free vetted directory listings stay labeled as listed pros.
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
          <p className="eyebrow">Founding seat scarcity</p>
          <h2 className="mt-2 font-serif text-4xl">2 Founding Seats Open in every trade.</h2>
          <p className="mt-3 max-w-3xl text-[var(--muted)]">
            Each category has 1 Exclusive Category Anchor and 1 Founding Preferred Vendor. That is 2 founding seats total per trade.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {seats.map((row) => {
              const filled = 2 - row.foundingSeatsOpen;
              const filledPct = (filled / 2) * 100;
              return (
                <div key={row.category} className="card p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl">{row.category}</h3>
                    <span className="text-sm text-[var(--muted)]">
                      {row.foundingSeatsOpen} Founding Seats Open
                    </span>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#e7dfd2]">
                    <div className="h-full rounded-full bg-[#0e5664]" style={{ width: `${filledPct}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {row.foundingAnchorOpen} Exclusive Category Anchor + {row.foundingPreferredOpen} Founding Preferred Vendor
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
            <div className="mt-6 flex flex-wrap gap-2">
              {tier.id === "basic" ? (
                <a className="btn btn-ghost" href="#apply">
                  Apply or inquire
                </a>
              ) : null}
              {tier.id === "preferred" ? (
                <>
                  <StripeCheckoutButton link={foundingMonthly} tone="gold">
                    Enroll founding · $99/mo
                  </StripeCheckoutButton>
                  <StripeCheckoutButton link={foundingAnnual} tone="teal">
                    Enroll annual · $999/yr
                  </StripeCheckoutButton>
                  <StripeCheckoutButton link={preferredMonthly} tone="ghost">
                    Standard · $149/mo
                  </StripeCheckoutButton>
                </>
              ) : null}
              {tier.id === "anchor" ? (
                <>
                  <StripeCheckoutButton link={anchorMonthly} tone="gold">
                    Founding Anchor · $349/mo
                  </StripeCheckoutButton>
                  <StripeCheckoutButton link={anchorStandard} tone="teal">
                    Standard Anchor · $399/mo
                  </StripeCheckoutButton>
                </>
              ) : null}
              {tier.id === "newsletter-sponsor" ? (
                <StripeCheckoutButton link={sponsorMonthly} tone="gold">
                  Become presenting sponsor · $750/mo
                </StripeCheckoutButton>
              ) : null}
            </div>
          </article>
        ))}
      </section>

      <section className="container-nl py-16">
        <p className="eyebrow">Vendor FAQ</p>
        <h2 className="mt-2 font-serif text-4xl">Questions Naples businesses ask before they enroll.</h2>
        <div className="mt-6 space-y-4">
          {FOR_VENDORS_FAQS.map((faq) => (
            <article key={faq.question} className="card p-6">
              <h3 className="font-serif text-2xl">{faq.question}</h3>
              <p className="mt-3 text-[var(--muted)]">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="apply" className="container-nl pb-20">
        <VendorApplicationForm claimSlug={claim} />
      </section>
    </PublicShell>
  );
}
