import type { Metadata } from "next";
import { PublicShell } from "@/components/site/PublicShell";
import { loadVendorTermsBlocks } from "@/lib/vendor-terms-content";

export const metadata: Metadata = {
  title: "Vendor Membership Agreement",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://napleslist.com/vendor-terms" },
};

export default function VendorTermsPage() {
  const blocks = loadVendorTermsBlocks();
  return (
    <PublicShell>
      <article className="container-nl max-w-3xl py-14">
        <p className="eyebrow">Naples List</p>
        <h1 className="mt-2 font-serif text-4xl text-[var(--ink)] md:text-5xl">
          Vendor Membership Agreement
        </h1>
        <div className="mt-10 space-y-4 text-[var(--ink)]">
          {blocks.map((block, index) => {
            const key = `${block.kind}-${index}`;
            if (block.kind === "hr") {
              return (
                <hr key={key} className="border-[var(--border)]" />
              );
            }
            if (block.kind === "h2") {
              return (
                <h2 key={key} className="pt-6 font-serif text-3xl">
                  {block.text}
                </h2>
              );
            }
            if (block.kind === "h3") {
              return (
                <h3 key={key} className="pt-2 font-serif text-2xl">
                  {block.text}
                </h3>
              );
            }
            if (block.kind === "li") {
              return (
                <p key={key} className="pl-4 text-[var(--muted)]">
                  • {block.text}
                </p>
              );
            }
            return (
              <p key={key} className="leading-7 text-[var(--muted)]">
                {block.text}
              </p>
            );
          })}
        </div>
      </article>
    </PublicShell>
  );
}
