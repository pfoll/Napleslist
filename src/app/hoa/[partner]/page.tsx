import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PreferredVendorBadge } from "@/components/brand/PreferredVendorBadge";
import { HoaPrintButton } from "@/components/site/HoaPrintButton";
import { PublicShell } from "@/components/site/PublicShell";
import {
  HOA_DISCLOSURE_LINE,
  HOA_INDEPENDENCE_NOTE,
  buildHoaTradeSections,
  getHoaPartner,
  hoaPartnerIsIndexable,
  hoaPartnerPath,
  hoaPartnerPrintPath,
  hoaVendorPaidLabel,
  hoaVendorShowsSeal,
  listHoaPartners,
} from "@/lib/hoa-partners";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/public-contact";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import { absoluteUrl } from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import type { Vendor } from "@/lib/types";
import { formatPublicPhone } from "@/lib/phone-format";

type RouteParams = Promise<{ partner: string }>;

export function generateStaticParams() {
  return listHoaPartners().map((partner) => ({ partner: partner.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: RouteParams;
}): Promise<Metadata> {
  const { partner: slug } = await params;
  const partner = getHoaPartner(slug);
  if (!partner) return {};
  const path = hoaPartnerPath(partner.slug);
  const base = pageSocialMetadata({
    title: `${partner.name} community resource | Naples List`,
    description: `Co-branded Naples List home-service resource prepared for residents connected with ${partner.name}.`,
    path,
  });
  if (!hoaPartnerIsIndexable(partner)) {
    return {
      ...base,
      robots: { index: false, follow: false },
    };
  }
  return {
    ...base,
    alternates: { canonical: absoluteUrl(path) },
  };
}

export default async function HoaPartnerPage({ params }: { params: RouteParams }) {
  const { partner: slug } = await params;
  const partner = getHoaPartner(slug);
  if (!partner) notFound();

  const vendors = (await getCachedPublicVendors()) as Vendor[];
  const sections = buildHoaTradeSections(vendors);

  return (
    <PublicShell hideNeighborhoodLinks>
      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl">
          <p className="eyebrow">Naples List Community Partner</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            Prepared with Naples List for residents of {partner.name}
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">{HOA_INDEPENDENCE_NOTE}</p>
          <p className="mt-3 max-w-3xl text-[var(--muted)]">{HOA_DISCLOSURE_LINE}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={hoaPartnerPrintPath(partner.slug)} className="btn btn-teal">
              Open printable resident sheet
            </Link>
            <HoaPrintButton />
          </div>
        </div>
      </section>

      <section className="container-nl space-y-12 py-12">
        {sections.map((section) => (
          <div key={section.slug}>
            <h2 className="font-serif text-3xl">{section.category}</h2>
            {section.thin ? (
              <p className="mt-3 text-[var(--muted)]">
                This trade currently has fewer than two public listings.{" "}
                <Link href={section.hubHref} className="text-[var(--teal)] underline">
                  Open the {section.category} category hub
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-6 space-y-6">
                {section.vendors.map((vendor) => {
                  const paid = hoaVendorPaidLabel(vendor);
                  const phone = formatPublicPhone(vendor.phone) || vendor.phone;
                  return (
                    <li
                      key={vendor.slug}
                      className="rounded-[1.25rem] border border-[var(--border)] bg-[#fbf9f5] p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <h3 className="font-serif text-2xl">
                            <Link
                              href={`/services/${vendor.slug}`}
                              className="text-[var(--teal)] underline"
                            >
                              {vendor.displayName}
                            </Link>
                          </h3>
                          <div className="mt-2 flex flex-wrap gap-2 text-sm">
                            {paid ? (
                              <span className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1">
                                {paid}
                              </span>
                            ) : null}
                            {hoaVendorShowsSeal(vendor) ? (
                              <span className="rounded-full border border-[var(--border)] bg-[#f3ede2] px-3 py-1">
                                Founding Partner seal
                              </span>
                            ) : null}
                          </div>
                        </div>
                        {hoaVendorShowsSeal(vendor) ? (
                          <PreferredVendorBadge variant="light" className="h-28 w-28" />
                        ) : null}
                      </div>
                      <p className="mt-3 text-[var(--muted)]">{vendor.blurb}</p>
                      <div className="mt-4 flex flex-wrap gap-4 text-sm">
                        {vendor.phoneHref && phone ? (
                          <a href={vendor.phoneHref} className="text-[var(--teal)] underline">
                            {phone}
                          </a>
                        ) : null}
                        {vendor.website ? (
                          <a
                            href={vendor.website}
                            className="text-[var(--teal)] underline"
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            Website
                          </a>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </section>

      <section className="border-y border-[var(--border)] bg-[#f3ede2] py-12">
        <div className="container-nl max-w-3xl space-y-4 text-[var(--muted)]">
          <h2 className="font-serif text-3xl text-[var(--ink)]">Seasonal checklists</h2>
          <ul className="space-y-2">
            <li>
              <Link
                href="/guides/naples-hurricane-season-prep-checklist"
                className="text-[var(--teal)] underline"
              >
                Naples hurricane-season prep checklist
              </Link>
            </li>
            <li>
              <Link
                href="/guides/snowbird-house-closing-checklist"
                className="text-[var(--teal)] underline"
              >
                Snowbird house-closing checklist
              </Link>
            </li>
          </ul>
          <p>
            Report a problem with a listing:{" "}
            <a href={PUBLIC_CONTACT_MAILTO} className="text-[var(--teal)] underline">
              {PUBLIC_CONTACT_EMAIL}
            </a>
            . We acknowledge corrections and complaints within 2 business days and resolve them or
            explain our decision within 10 business days.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}
