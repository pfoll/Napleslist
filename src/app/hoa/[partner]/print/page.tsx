import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HoaPrintButton } from "@/components/site/HoaPrintButton";
import {
  HOA_INDEPENDENCE_NOTE,
  getHoaPartner,
  hoaPartnerIsIndexable,
  hoaPartnerPath,
  hoaPartnerPrintPath,
  hoaPartnerRefUrl,
  listHoaPartners,
} from "@/lib/hoa-partners";
import { qrCodeSvg } from "@/lib/qr-svg";
import { absoluteUrl } from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";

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
  const path = hoaPartnerPrintPath(partner.slug);
  const base = pageSocialMetadata({
    title: `${partner.name} resident sheet | Naples List`,
    description: `Printable resident sheet for ${partner.name} with a Naples List partner QR code.`,
    path,
  });
  if (!hoaPartnerIsIndexable(partner)) {
    return { ...base, robots: { index: false, follow: false } };
  }
  return { ...base, alternates: { canonical: absoluteUrl(path) } };
}

export default async function HoaPartnerPrintPage({ params }: { params: RouteParams }) {
  const { partner: slug } = await params;
  const partner = getHoaPartner(slug);
  if (!partner) notFound();

  const target = hoaPartnerRefUrl(partner);
  const svg = qrCodeSvg(target, {
    moduleSize: 5,
    margin: 4,
    title: `QR code for ${partner.name}`,
  });

  return (
    <div className="min-h-screen bg-[#FDFBF7] px-6 py-10 text-[var(--ink)] print:bg-white">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex flex-wrap gap-3 print:hidden">
          <Link href={hoaPartnerPath(partner.slug)} className="btn btn-ghost">
            Back to partner page
          </Link>
          <HoaPrintButton label="Print / save PDF" />
        </div>
        <article className="rounded-[1.25rem] border border-[rgba(197,160,89,0.45)] bg-white p-8 shadow-sm print:border-0 print:shadow-none">
          <p className="eyebrow">Naples List Community Partner</p>
          <h1 className="mt-3 font-serif text-4xl">{partner.name}</h1>
          <p className="mt-3 text-[var(--muted)]">{HOA_INDEPENDENCE_NOTE}</p>
          <p className="mt-6 text-lg">
            Scan for the resident home-service list prepared with Naples List.
          </p>
          <div
            className="mt-8 inline-block rounded-xl border border-[var(--border)] bg-white p-4"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <p className="mt-4 break-all text-sm text-[var(--muted)]">{target}</p>
          <p className="mt-8 text-sm text-[var(--muted)]">
            Partner code {partner.code}. Printed sheets stay generic and do not name a specific
            neighborhood.
          </p>
        </article>
      </div>
    </div>
  );
}
