import type { Metadata } from "next";
import Link from "next/link";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { EmbedSealStudio } from "@/components/site/EmbedSealStudio";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { PublicShell } from "@/components/site/PublicShell";
import { StripeCheckoutButton } from "@/components/site/StripeCheckoutButton";
import { VendorApplicationForm } from "@/components/site/VendorApplicationForm";
import { pricing } from "@/config/pricing";
import { FOUNDING_SEATS_PER_TRADE, scarcityGrid } from "@/lib/scarcity";
import {
  FOR_VENDORS_DESCRIPTION,
  FOR_VENDORS_FAQS,
  categoryFaqJsonLd,
  forVendorsServiceJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { stripeLinkById } from "@/lib/stripe-links";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

export const metadata: Metadata = pageSocialMetadata({
  title: "For Vendors | Naples List",
  description: FOR_VENDORS_DESCRIPTION,
  path: "/for-vendors",
});

const CPC_ROWS = [
  {
    trade: "Mold Remediation",
    cpc: "$79.04",
    clicks: "Less than 2 clicks",
    detail: "One mold click costs $79.04. Founding Preferred at $99/mo is less than 2 of those clicks.",
  },
  {
    trade: "Water Damage Restoration",
    cpc: "$68.42",
    clicks: "Less than 2 clicks",
    detail: "One water damage click costs $68.42. Founding Preferred at $99/mo is less than 2 of those clicks.",
  },
  {
    trade: "Exterior Painting",
    cpc: "$54.52",
    clicks: "Less than 2 clicks",
    detail: "One exterior painting click costs $54.52. Founding Preferred at $99/mo is less than 2 of those clicks.",
  },
  {
    trade: "HVAC",
    cpc: "$49.37",
    clicks: "Right around 2 clicks",
    detail: "One HVAC click costs $49.37. Founding Preferred at $99/mo is right around 2 of those clicks.",
  },
] as const;

export default async function ForVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ claim?: string; enrolled?: string; payment?: string }>;
}) {
  const { claim, enrolled, payment } = await searchParams;
  const paymentPending = enrolled === "pending" || payment === "pending";
  const publicVendors = await getCachedPublicVendors();
  const claimBusinessName = claim
    ? publicVendors.find((vendor) => vendor.slug === claim)?.displayName ??
      decodeURIComponent(claim).replace(/-/g, " ")
    : undefined;
  const seats = scarcityGrid(publicVendors as Vendor[]);
  const foundingMonthly = stripeLinkById("founding-monthly");
  const foundingAnnual = stripeLinkById("founding-annual");
  const preferredMonthly = stripeLinkById("preferred-monthly");
  const anchorMonthly = stripeLinkById("anchor-monthly");
  const anchorStandard = stripeLinkById("anchor-standard-monthly");
  const sponsorMonthly = stripeLinkById("sponsor-monthly");
  // Sample embed points at a real published listing (never a 404 placeholder).
  const embed = `<a href="[YOUR_LISTING_URL]" target="_blank" rel="sponsored noopener">
  <img src="https://napleslist.com/badges/naples-list-founding-partner-2027-seal.png" alt="Naples List Vetted Founding Partner 2027" width="180" height="180" />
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
      {paymentPending ? (
        <section className="border-y border-[#c5a059] bg-[linear-gradient(90deg,#e7f6ee_0%,#f7f1e0_100%)] py-6">
          <div className="container-nl">
            <p className="eyebrow text-[#1f7a4d]">Payment pending</p>
            <h2 className="mt-2 font-serif text-3xl text-[#1f2a2e]">
              Payment received, bank transfers take 3-5 business days to clear.
            </h2>
            <p className="mt-2 max-w-3xl text-[var(--muted)]">
              Your seat stays inactive until the bank transfer clears. Patrick will follow up after the payment is confirmed.
            </p>
          </div>
        </section>
      ) : enrolled === "true" ? (
        <section className="border-y border-[#c5a059] bg-[linear-gradient(90deg,#e7f6ee_0%,#f7f1e0_100%)] py-6">
          <div className="container-nl">
            <p className="eyebrow text-[#1f7a4d]">Enrollment confirmed</p>
            <h2 className="mt-2 font-serif text-3xl text-[#1f2a2e]">
              Thank you. Your Preferred or Anchor profile is activating.
            </h2>
            <p className="mt-2 max-w-3xl text-[var(--muted)]">
              Payment is in. Naples List is matching your seat, and Patrick will follow up shortly to confirm the live listing, 2027 seal, and welcome details.
            </p>
          </div>
        </section>
      ) : null}

      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">Partner with Naples List</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl leading-tight md:text-6xl">
            Founding Preferred costs less than 2 Collier County Google Ads clicks in mold, water damage, or painting.
          </h1>
          <p className="mt-5 max-w-3xl text-lg text-[var(--muted)]">
            Verified Collier County Google Ads cost per click is $79.04 for mold remediation, $68.42 for water damage restoration, $54.52 for exterior painting, and $49.37 for HVAC. A $99/mo Founding Preferred membership is less than 2 of those clicks in mold, water damage, or exterior painting, and right around 2 clicks in HVAC. Category visibility stays capped. Homeowners call or request a quote straight from the contractor profile.
          </p>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            Questions about a seat, a claim, or a listing? Email{" "}
            <PublicEmailLink className="text-[var(--teal)] underline" />.
          </p>
        </div>
      </section>

      <section className="container-nl py-16">
        <p className="eyebrow">Local discovery</p>
        <h2 className="mt-3 max-w-4xl font-serif text-4xl md:text-5xl">
          Built for Google and AI Search
        </h2>
        <p className="mt-4 max-w-3xl text-[var(--muted)]">
          Established Naples contractors are still found on Google. Homeowners now also ask ChatGPT, Claude, Grok, and Perplexity who to hire. Every Naples List partner profile is structured with verified local data so those assistants can accurately recommend the business.
        </p>
        <p className="mt-4 max-w-3xl text-[var(--muted)]">
          That public structure includes llms.txt, LocalBusiness structured data on each profile, neighborhood hubs, and Collier County homeowner guides. The same facts a homeowner can read on the live listing are the facts an AI assistant can cite.
        </p>
      </section>

      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">Verified Collier County click math</p>
          <h2 className="mt-3 max-w-4xl font-serif text-4xl md:text-5xl">
            Flat-rate founding membership next to live Google Ads prices.
          </h2>
          <p className="mt-4 max-w-3xl text-[var(--muted)]">
            These figures compare a monthly listing fee with Google Ads click prices. They are not a promise of leads. One booked job can cover months of the $99 founding rate.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {CPC_ROWS.map((row) => (
              <article key={row.trade} className="card p-6">
                <p className="eyebrow">{row.trade}</p>
                <p className="mt-3 font-serif text-4xl">{row.cpc}</p>
                <p className="mt-2 text-sm font-semibold text-[var(--teal)]">{row.clicks} at $99/mo</p>
                <p className="mt-3 text-[var(--muted)]">{row.detail}</p>
              </article>
            ))}
          </div>
          <article className="card mt-5 p-6 md:flex md:items-center md:justify-between md:gap-8">
            <div>
              <p className="eyebrow">Founding Preferred</p>
              <p className="mt-3 font-serif text-4xl">$99/mo</p>
            </div>
            <p className="mt-3 max-w-2xl text-[var(--muted)] md:mt-0">
              Flat Founding Preferred placement for 12 months. No pay-per-click auction, and no reselling the same homeowner to 5 competitors.
            </p>
          </article>
        </div>
      </section>

      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">What a paid seat actually does</p>
          <h2 className="mt-3 font-serif text-4xl">Capped visibility, direct homeowner contact, and 2027 seals.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            <article className="card p-6">
              <h3 className="font-serif text-2xl">Capped category visibility</h3>
              <p className="mt-3 text-[var(--muted)]">
                Each trade keeps a short list. Naples List does not run Angi or Thumbtack lead-bidding wars, and it does not resell the same homeowner to 5 competitors.
              </p>
            </article>
            <article className="card p-6">
              <h3 className="font-serif text-2xl">Direct calls and quotes</h3>
              <p className="mt-3 text-[var(--muted)]">
                Homeowners call the contractor or send a quote request from the live Naples List profile. The inquiry goes to that business.
              </p>
            </article>
            <article className="card p-6">
              <h3 className="font-serif text-2xl">Wednesday newsletter spotlight</h3>
              <p className="mt-3 text-[var(--muted)]">
                Paid members can appear in the Wednesday Naples homeowner newsletter, written for people who keep a house here.
              </p>
            </article>
            <article className="card p-6">
              <h3 className="font-serif text-2xl">2027 digital seals</h3>
              <p className="mt-3 text-[var(--muted)]">
                After the Founding Partner seal check, claimed members can use the gold medallion for their website, email signatures, proposals, and social profiles.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="band-teal py-16">
        <div className="container-nl grid items-center gap-10 lg:grid-cols-2">
          <div className="flex flex-wrap items-center justify-center gap-8">
            <PreferredVendorBadge kind="founding" variant="light" className="h-44 w-44" />
            <PreferredVendorBadge kind="founding" variant="dark" className="h-44 w-44" />
            <PreferredVendorBadge kind="preferred" variant="light" className="h-44 w-44" />
            <PreferredVendorBadge kind="preferred" variant="dark" className="h-44 w-44" />
          </div>
          <div>
            <p className="eyebrow eyebrow-light">2027 award seals</p>
            <h2 className="mt-3 font-serif text-4xl">The Founding Partner gold medallion.</h2>
            <p className="mt-4 text-[#f7f1e6]/80">
              One gold medallion for Preferred Vendor and Exclusive Category Anchor members, shown only after the license, insurance, and review check. Founding Partners pay a membership fee and must pass our license, insurance, and review check before receiving the seal. Free listings stay Listed Directory Pro, or Licensed and Listed when a Florida license number is shown.
            </p>
            <p className="mt-3 text-sm text-[#f7f1e6]/80">
              Please keep the seal as provided, including the rel=&quot;sponsored noopener&quot; link attribute, and keep this sentence next to it: Founding Partners pay a membership fee and must pass our license, insurance, and review check before receiving the seal.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <PreferredVendorBadge variant="pill" />
              <PreferredVendorBadge variant="pill" kind="founding" label="Category Anchor" />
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
          <h2 className="mt-2 font-serif text-4xl">
            {FOUNDING_SEATS_PER_TRADE.total} Founding Seats Open in every trade.
          </h2>
          <p className="mt-3 max-w-3xl text-[var(--muted)]">
            Each category has {FOUNDING_SEATS_PER_TRADE.anchor} Exclusive Category Anchor and{" "}
            {FOUNDING_SEATS_PER_TRADE.preferred} Founding Preferred Vendor. That is{" "}
            {FOUNDING_SEATS_PER_TRADE.total} founding seats total per trade, including Roofing.
            Seat openness is calculated from live listings. Checkout uses the same Founding Preferred
            and Anchor Stripe Payment Links for every trade.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {seats.map((row) => {
              const filled = FOUNDING_SEATS_PER_TRADE.total - row.foundingSeatsOpen;
              const filledPct = (filled / FOUNDING_SEATS_PER_TRADE.total) * 100;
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
            {tier.id !== "basic" ? (
              <p className="mt-3 text-sm text-[var(--muted)]">
                Paid seats follow the{" "}
                <Link href="/vendor-terms" className="text-[var(--teal)] underline">
                  Vendor Membership Agreement
                </Link>
                .
              </p>
            ) : null}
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
                    $349/mo Founding Rate, locked 12 months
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
            {tier.id !== "basic" ? (
              <p className="mt-3 text-sm">
                <Link href="/vendor-terms" className="text-[var(--teal)] underline">
                  Read the vendor terms
                </Link>{" "}
                before you pay.
              </p>
            ) : null}
          </article>
        ))}
      </section>
      <section className="container-nl pb-4">
        <p className="text-sm text-[var(--muted)]">
          Pricing and payment are covered by the{" "}
          <Link href="/vendor-terms" className="text-[var(--teal)] underline">
            Vendor Membership Agreement
          </Link>
          .
        </p>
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
        <VendorApplicationForm claimSlug={claim} claimBusinessName={claimBusinessName} />
      </section>
    </PublicShell>
  );
}
