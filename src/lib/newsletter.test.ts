import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  LEGACY_NEWSLETTER_SLUGS,
  estimateReadMinutes,
  isCurrentNewsletterSlug,
  newsletterIssues,
  newsletterPlainText,
} from "../data/newsletter";
import sitemap from "../app/sitemap";
import { latestIssue, shouldRedirectNewsletterSlug } from "./newsletter";
import { buildSitemapEntries, newsletterArticleJsonLd } from "./seo";
import { seedVendors } from "../data/vendors";

const BANNED_ARCHIVE_NEEDLES = [
  "july 2026",
  "june 2026",
  "summer dining passport",
  "june 1, 2026",
  "july 8, 2026",
  "july 15, 2026",
];

const PUBLIC_NEWSLETTER_FILES = [
  "../data/newsletter.ts",
  "../data/newsletter-meta.ts",
  "../app/page.tsx",
  "../app/newsletter/page.tsx",
  "../app/categories/page.tsx",
  "../app/newsletter/[issue]/page.tsx",
  "../app/sitemap.ts",
  "../components/site/NewsletterIssueArticle.tsx",
  "../components/site/NewsletterSubscribeCard.tsx",
  "./seo.ts",
] as const;

function readPublic(relative: string) {
  return readFileSync(new URL(relative, import.meta.url), "utf8");
}

describe("newsletter dataset", () => {
  it("publishes Issue #1 and Issue #2 on the web archive", () => {
    assert.equal(newsletterIssues.length, 2);
    const issue1 = newsletterIssues[0]!;
    const issue2 = newsletterIssues[1]!;
    assert.equal(issue1.number, 1);
    assert.equal(issue1.slug, "1");
    assert.equal(issue1.title, "Snowbird Season Starts Now (And Your House Knows It)");
    assert.equal(issue1.dateLabel, "December 28, 2026");
    assert.equal(issue1.weekdayDateLabel, "Monday, December 28, 2026");
    assert.equal(issue1.isoDate, "2026-12-28");
    assert.equal(issue1.seoTitle, "Snowbird Season Starts Now | Naples List Newsletter");
    assert.equal(issue2.number, 2);
    assert.equal(issue2.slug, "2");
    assert.equal(issue2.title, "The $49 Whole-House Duct Cleaning Deal, Decoded");
    assert.equal(issue2.seoTitle, "The $49 Duct Cleaning Deal | Naples List Newsletter");
    assert.equal(issue2.isoDate, "2026-12-28");
    assert.equal(issue2.dateLabel, "December 28, 2026");
    assert.ok(issue2.story);
    assert.equal(latestIssue().slug, "2");
    assert.ok(estimateReadMinutes(issue1) >= 4);
    assert.ok(estimateReadMinutes(issue2) >= 4);
  });

  it("keeps newsletter copy free of em dashes and old June or July 2026 archive text", () => {
    const blob = newsletterIssues.map(newsletterPlainText).join("\n");
    assert.equal(blob.includes("—"), false);
    assert.equal(blob.includes("(Draft)"), false);
    assert.equal(blob.includes("Pre-Launch Draft"), false);
    const lower = blob.toLowerCase();
    for (const needle of BANNED_ARCHIVE_NEEDLES) {
      assert.equal(lower.includes(needle), false, needle);
    }
    for (const needle of ["dining", "restaurant", "eat & drink"]) {
      assert.equal(lower.includes(needle), false, needle);
    }
    assert.equal(lower.includes("dryer vent"), true);
    assert.equal(lower.includes("hurricane shutter"), true);
    assert.equal(lower.includes("myfloridalicense.com"), true);
    assert.equal(blob.includes("$36 to $79"), true);
    assert.equal(blob.includes("$300 to $600"), true);
    assert.equal(blob.includes("Lint Out"), true);
  });

  it("keeps public newsletter surfaces free of old issue dates and em dashes", () => {
    for (const relative of PUBLIC_NEWSLETTER_FILES) {
      const source = readPublic(relative);
      assert.equal(source.includes("—"), false, relative);
      const lower = source.toLowerCase();
      for (const needle of BANNED_ARCHIVE_NEEDLES) {
        assert.equal(lower.includes(needle), false, `${relative} ${needle}`);
      }
    }
  });
});

describe("newsletter redirects and sitemap", () => {
  it("treats every non-current issue slug as a redirect", () => {
    assert.equal(isCurrentNewsletterSlug("1"), true);
    assert.equal(isCurrentNewsletterSlug("2"), true);
    assert.equal(shouldRedirectNewsletterSlug("2"), false);
    for (const slug of [...LEGACY_NEWSLETTER_SLUGS, "9", "issue-8", "01"]) {
      assert.equal(shouldRedirectNewsletterSlug(slug), true, slug);
    }
    const issuePage = readPublic("../app/newsletter/[issue]/page.tsx");
    assert.equal(issuePage.includes('permanentRedirect("/newsletter")'), true);
  });

  it("permanently redirects legacy newsletter issue URLs in Next config", () => {
    const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
    assert.equal(
      config.includes(
        `{ source: "/newsletter/2", destination: "/newsletter", permanent: true }`,
      ),
      false,
    );
    for (const slug of LEGACY_NEWSLETTER_SLUGS) {
      assert.equal(
        config.includes(
          `{ source: "/newsletter/${slug}", destination: "/newsletter", permanent: true }`,
        ),
        true,
        slug,
      );
    }
  });

  it("lists /newsletter, /newsletter/1, and /newsletter/2 in the newsletter sitemap section", async () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    const newsletterUrls = urls.filter((url) => url.includes("/newsletter"));
    assert.deepEqual(newsletterUrls.sort(), [
      "https://napleslist.com/newsletter",
      "https://napleslist.com/newsletter/1",
      "https://napleslist.com/newsletter/2",
    ]);

    const live = await sitemap();
    const liveNewsletterUrls = live
      .map((entry) => entry.url)
      .filter((url) => url.includes("/newsletter"));
    assert.deepEqual(liveNewsletterUrls.sort(), [
      "https://napleslist.com/newsletter",
      "https://napleslist.com/newsletter/1",
      "https://napleslist.com/newsletter/2",
    ]);
  });

  it("builds Article JSON-LD for Issue #1 and Issue #2", () => {
    const issue1 = newsletterArticleJsonLd(newsletterIssues[0]!);
    assert.equal(issue1["@type"], "Article");
    assert.equal(issue1.headline, "Snowbird Season Starts Now (And Your House Knows It)");
    assert.equal(issue1.url, "https://napleslist.com/newsletter/1");
    assert.equal(issue1.datePublished, "2026-12-28");

    const issue2 = newsletterArticleJsonLd(newsletterIssues[1]!);
    assert.equal(issue2["@type"], "Article");
    assert.equal(issue2.headline, "The $49 Whole-House Duct Cleaning Deal, Decoded");
    assert.equal(issue2.url, "https://napleslist.com/newsletter/2");
    assert.equal(issue2.datePublished, "2026-12-28");
    assert.equal(JSON.stringify(issue2).includes("—"), false);
  });
});
