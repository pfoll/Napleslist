import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GET } from "../app/api/vendors/route";

const PUBLIC_DINING_NEEDLES = [
  "eat & drink",
  "eat-and-drink",
  "eat-drink",
  "/directory/eat",
  "dining",
  "restaurant",
  "dinner",
  "lunch",
];

function assertNoDiningMentions(label: string, source: string) {
  const blob = source.toLowerCase();
  for (const needle of PUBLIC_DINING_NEEDLES) {
    assert.equal(
      blob.includes(needle),
      false,
      `${label} should not mention ${needle}`,
    );
  }
}

describe("public admin exposure", () => {
  it("marks every admin page noindex, nofollow", () => {
    const layout = readFileSync(
      new URL("../app/admin/layout.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(layout.includes("index: false"), true);
    assert.equal(layout.includes("follow: false"), true);
  });

  it("keeps the public footer free of Studio and /admin links", () => {
    const footer = readFileSync(
      new URL("../components/site/SiteFooter.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(footer.includes("/admin"), false);
    assert.equal(footer.includes("Studio"), false);
  });
});

describe("home services focus", () => {
  it("keeps dining and Eat and Drink off public chrome, metadata, and homepage copy", () => {
    const files = [
      ["header", "../components/site/SiteHeader.tsx"],
      ["footer", "../components/site/SiteFooter.tsx"],
      ["layout", "../app/layout.tsx"],
      ["homepage", "../app/page.tsx"],
      ["newsletter", "../app/newsletter/page.tsx"],
      ["newsletter-issue", "../app/newsletter/[issue]/page.tsx"],
      ["newsletter-data", "../data/newsletter.ts"],
      ["newsletter-article", "../components/site/NewsletterIssueArticle.tsx"],
      ["services", "../app/services/page.tsx"],
      ["search", "./search.ts"],
      ["directory-data", "../data/directory.ts"],
      ["neighborhoods", "../data/neighborhoods.ts"],
      ["neighborhood-page", "../app/neighborhoods/[slug]/page.tsx"],
      ["guides-hub", "../app/guides/page.tsx"],
      ["guides-page", "../app/guides/[slug]/page.tsx"],
      ["guides-data", "./guides.ts"],
      ["for-vendors", "../app/for-vendors/page.tsx"],
      ["categories-redirect", "../app/categories/page.tsx"],
    ] as const;
    for (const [label, relative] of files) {
      const source = readFileSync(new URL(relative, import.meta.url), "utf8");
      assertNoDiningMentions(label, source);
    }
  });

  it("keeps dinner, lunch, dining, and restaurant copy out of directory.ts", () => {
    const source = readFileSync(
      new URL("../data/directory.ts", import.meta.url),
      "utf8",
    );
    assertNoDiningMentions("directory.ts", source);
    assert.equal(source.includes("—"), false);
  });

  it("redirects dining directory slugs to services", () => {
    const page = readFileSync(
      new URL("../app/directory/[category]/page.tsx", import.meta.url),
      "utf8",
    );
    const redirects = readFileSync(
      new URL("./dining-redirects.ts", import.meta.url),
      "utf8",
    );
    assert.equal(page.includes("permanentRedirect(\"/services\")"), true);
    assert.equal(redirects.includes("eat-and-drink"), true);
    assert.equal(redirects.includes("eat-drink"), true);
    assert.equal(redirects.includes("dining"), true);
    assert.equal(redirects.includes("restaurant"), true);
  });
});

describe("public vendors API", () => {
  it("strips CRM fields and research notes for unauthenticated requests", async () => {
    const response = await GET(new Request("http://localhost/api/vendors"));
    const payload = (await response.json()) as { vendors: Array<Record<string, unknown>> };
    const blob = JSON.stringify(payload).toLowerCase();
    assert.ok(payload.vendors.length > 0);
    for (const vendor of payload.vendors) {
      assert.equal("pipelineStage" in vendor, false);
      assert.equal("mrr" in vendor, false);
      assert.equal("demandCategory" in vendor, false);
    }
    for (const needle of [
      "sunbiz",
      "yahoo local",
      "not independently verified",
      "demand radar",
      "mixed to poor",
      "public reviews are mixed",
      "luxury car mobile detailing",
    ]) {
      assert.equal(blob.includes(needle), false, needle);
    }
  });
});
