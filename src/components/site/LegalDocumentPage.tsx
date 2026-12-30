import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PublicShell } from "@/components/site/PublicShell";
import { legalPageMeta, renderLegalMarkdown } from "@/lib/legal-markdown";
import { pageSocialMetadata } from "@/lib/social-metadata";
import type { Metadata } from "next";

const FILES = {
  privacy: "privacy.md",
  terms: "terms.md",
  "how-we-vet": "how-we-vet.md",
  about: "about.md",
  contact: "contact.md",
  faq: "faq.md",
} as const;

export type LegalSlug = keyof typeof FILES;

const FALLBACK_TITLES: Record<LegalSlug, string> = {
  privacy: "Naples List Privacy Policy | Naples List",
  terms: "Naples List Terms of Use | Naples List",
  "how-we-vet": "How We Vet Naples Home Service Pros | Naples List",
  about: "About Naples List | Naples and Collier County Home Services",
  contact: "Contact Naples List | Naples List",
  faq: "Naples List FAQ | Home Services, Listings, and the Wednesday Newsletter",
};

export function readLegalMarkdown(slug: LegalSlug): string {
  return readFileSync(join(process.cwd(), "src/content/legal", FILES[slug]), "utf8");
}

export function legalMetadata(slug: LegalSlug, path: string): Metadata {
  const meta = legalPageMeta(readLegalMarkdown(slug), FALLBACK_TITLES[slug]);
  return pageSocialMetadata({
    title: meta.title,
    description: meta.description,
    path,
  });
}

export function LegalDocumentPage({ slug }: { slug: LegalSlug }) {
  const markdown = readLegalMarkdown(slug);
  return (
    <PublicShell>
      <article className="container-nl py-16">{renderLegalMarkdown(markdown)}</article>
    </PublicShell>
  );
}
