import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/site/PublicShell";
import { listHoaPartners } from "@/data/hoa-partners";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/public-contact";
import { pageSocialMetadata } from "@/lib/social-metadata";

export const metadata: Metadata = {
  ...pageSocialMetadata({
    title: "Community Partner Program | Naples List",
    description:
      "Naples List Community Partner Program overview for association managers and boards. Request a sample resident page.",
    path: "/hoa",
  }),
  robots: { index: false, follow: false },
};

export default function HoaProgramPage() {
  const partners = listHoaPartners();
  return (
    <PublicShell hideNeighborhoodLinks>
      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl max-w-3xl">
          <p className="eyebrow">Naples List Community Partner Program</p>
          <h1 className="mt-3 font-serif text-5xl">Resident pages for managed communities</h1>
          <p className="mt-4 text-lg text-[var(--muted)]">
            An independent Naples List resource, not an association endorsement. Managers can request
            a sample page before any public launch.
          </p>
          <p className="mt-4">
            Request a sample page:{" "}
            <a href={PUBLIC_CONTACT_MAILTO} className="text-[var(--teal)] underline">
              {PUBLIC_CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </section>
      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Sample</h2>
        <ul className="mt-4 space-y-2">
          {partners.map((partner) => (
            <li key={partner.slug}>
              <Link href={`/hoa/${partner.slug}`} className="text-[var(--teal)] underline">
                {partner.name}
              </Link>
              <span className="text-sm text-[var(--muted)]"> ({partner.status})</span>
            </li>
          ))}
        </ul>
      </section>
    </PublicShell>
  );
}
