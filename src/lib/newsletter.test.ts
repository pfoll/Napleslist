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
  it("publishes only Issue #1 for December 30, 2026", () => {
    assert.equal(newsletterIssues.length, 1);
    const issue = newsletterIssues[0]!;
    assert.equal(issue.number, 1);
    assert.equal(issue.slug, "1");
    assert.equal(issue.title, "Snowbird Season Starts Now (And Your House Knows It)");
    assert.equal(issue.dateLabel, "December 30, 2026");
    assert.equal(issue.weekdayDateLabel, "Wednesday, December 30, 2026");
    assert.equal(issue.isoDate, "2026-12-30");
    assert.equal(latestIssue().title, issue.title);
    assert.ok(estimateReadMinutes(issue) >= 4);
  });

  it("keeps newsletter copy free of em dashes and old June or July 2026 archive text", () => {
    const blob = newsletterIssues.map(newsletterPlainText).join("\n");
    assert.equal(blob.includes("—"), false);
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
    for (const slug of [...LEGACY_NEWSLETTER_SLUGS, "9", "issue-8", "01"]) {
      assert.equal(shouldRedirectNewsletterSlug(slug), true, slug);
    }
    const issuePage = readPublic("../app/newsletter/[issue]/page.tsx");
    assert.equal(issuePage.includes('permanentRedirect("/newsletter")'), true);
  });

  it("permanently redirects legacy newsletter issue URLs in Next config", () => {
    const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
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

  it("lists only /newsletter and /newsletter/1 in the newsletter sitemap section", async () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    const newsletterUrls = urls.filter((url) => url.includes("/newsletter"));
    assert.deepEqual(newsletterUrls.sort(), [
      "https://napleslist.com/newsletter",
      "https://napleslist.com/newsletter/1",
    ]);

    const live = await sitemap();
    const liveNewsletterUrls = live
      .map((entry) => entry.url)
      .filter((url) => url.includes("/newsletter"));
    assert.deepEqual(liveNewsletterUrls.sort(), [
      "https://napleslist.com/newsletter",
      "https://napleslist.com/newsletter/1",
    ]);
  });

  it("builds Article JSON-LD for Issue #1", () => {
    const jsonLd = newsletterArticleJsonLd(newsletterIssues[0]!);
    assert.equal(jsonLd["@type"], "Article");
    assert.equal(jsonLd.headline, "Snowbird Season Starts Now (And Your House Knows It)");
    assert.equal(jsonLd.url, "https://napleslist.com/newsletter/1");
    assert.equal(jsonLd.datePublished, "2026-12-30");
  });
});
