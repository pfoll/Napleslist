import type { Metadata } from "next";
import { CheatSheetDownload } from "@/components/site/CheatSheetDownload";
import { PublicShell } from "@/components/site/PublicShell";
import { absoluteUrl } from "@/lib/seo";

const TITLE = "Naples Homeowner Cheat Sheet | Naples List";
const DESCRIPTION =
  "Download the Naples List homeowner cheat sheet: Collier County numbers, sprinkler days, and a short check before you hire.";
const OG = "/images/cheat-sheet/naples-homeowner-cheat-sheet-og.jpg";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl("/cheat-sheet") },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: absoluteUrl("/cheat-sheet"),
    siteName: "Naples List",
    locale: "en_US",
    type: "website",
    images: [{ url: OG, width: 1200, height: 630, alt: "Naples Homeowner Cheat Sheet" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [OG],
  },
};

export default function CheatSheetPage() {
  return (
    <PublicShell>
      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl">
          <p className="eyebrow">Collier County homeowner guide</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            Naples Homeowner Cheat Sheet
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            Collier County numbers, sprinkler days, and a 30-second check before you hire, on one sheet you can keep. Download the PDF with no email required.
          </p>
          <p className="mt-6">
            <CheatSheetDownload source="cheat-sheet-page" />
          </p>
        </div>
      </section>
      <section className="container-nl py-12">
        <picture>
          <source
            type="image/webp"
            srcSet="/images/cheat-sheet/naples-homeowner-cheat-sheet-preview-640.webp 640w, /images/cheat-sheet/naples-homeowner-cheat-sheet-preview.webp 850w"
            sizes="(max-width: 720px) 100vw, 850px"
          />
          <img
            src="/images/cheat-sheet/naples-homeowner-cheat-sheet-preview.webp"
            alt="Front page of the Naples Homeowner Cheat Sheet"
            width={850}
            height={1100}
            className="mx-auto h-auto w-full max-w-[850px] rounded-[1.35rem] border border-[var(--border)]"
          />
        </picture>
      </section>
    </PublicShell>
  );
}
