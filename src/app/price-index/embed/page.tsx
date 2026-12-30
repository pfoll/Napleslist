import type { Metadata } from "next";
import Link from "next/link";
import { PriceIndexChart } from "@/components/site/PriceIndexChart";
import {
  isPriceIndexDisplayJob,
  shortJobLabel,
} from "@/lib/price-index";
import { absoluteUrl } from "@/lib/seo";

type EmbedSearchParams = Promise<{ job?: string | string[] }>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: EmbedSearchParams;
}): Promise<Metadata> {
  const params = await searchParams;
  const raw = Array.isArray(params.job) ? params.job[0] : params.job;
  const job = raw && isPriceIndexDisplayJob(raw) ? raw : "ac_replacement";
  const label = shortJobLabel(job);
  return {
    title: { absolute: `Naples Home Price Index embed: ${label}` },
    description: `Embeddable quarterly median declared value chart for ${label} in unincorporated Collier County.`,
    robots: { index: false, follow: false },
    alternates: { canonical: absoluteUrl(`/price-index/embed?job=${job}`) },
  };
}

export default async function PriceIndexEmbedPage({
  searchParams,
}: {
  searchParams: EmbedSearchParams;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.job) ? params.job[0] : params.job;
  const job = raw && isPriceIndexDisplayJob(raw) ? raw : "ac_replacement";
  const label = shortJobLabel(job);

  return (
    <main className="min-h-screen bg-[#f7f1e6] p-4 text-[var(--ink)]">
      <PriceIndexChart job={job} width={640} height={340} credit={false} />
      <p className="mt-3 text-sm text-[var(--muted)]">
        Source:{" "}
        <Link
          href="https://napleslist.com/price-index"
          className="text-[var(--teal)] underline"
        >
          Naples Home Price Index by Naples List
        </Link>
        . {label}, unincorporated Collier County. Declared value is what the contractor states on
        the permit, not an invoice or a quote.
      </p>
    </main>
  );
}
