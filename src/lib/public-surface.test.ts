import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { GET } from "../app/api/vendors/route";
import { resetBlobAccessForTests } from "./blob-access";
import { setOpsStoreForTests } from "./ops-backend";
import { createMemoryOpsStore } from "./ops-backend-memory";
import { founderContactEmail } from "./founder-contact";
import { findForbiddenPrivacyHash } from "./privacy-hash";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "./public-contact";
import { listPublicVendors, resetNaplesListStoreMemoryForTests } from "./store";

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
      ["llms-txt", "../app/llms.txt/route.ts"],
      ["llms-full-txt", "../app/llms-full.txt/route.ts"],
      ["llms-lib", "./llms.ts"],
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

const PUBLIC_MAILTO_SURFACES = [
  "../components/site/SiteFooter.tsx",
  "../components/site/PublicEmailLink.tsx",
  "../components/site/VendorApplicationForm.tsx",
  "../components/site/NewsletterIssueArticle.tsx",
  "../components/site/NewsletterForm.tsx",
  "../app/for-vendors/page.tsx",
  "../app/newsletter/page.tsx",
  "../app/guides/page.tsx",
  "../app/guides/[slug]/page.tsx",
  "./public-contact.ts",
  "./seo.ts",
] as const;

const BANNED_PUBLIC_EMAILS = [
  [
    new RegExp(founderContactEmail().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
    "founder contact email",
  ],
  [/@gmail\.com/i, "@gmail.com"],
  [/@hey\.com/i, "@hey.com"],
  [/@example\.(com|org|net)/i, "example email"],
  [/you@email\.com/i, "you@email.com"],
  [/support@/i, "support@"],
  [/info@napleslist\.com/i, "info@napleslist.com"],
  [/patrick@napleslist\.com/i, "patrick@napleslist.com"],
] as const;

function publicWebsiteFiles(): string[] {
  const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const roots = [
    join(srcRoot, "app"),
    join(srcRoot, "components", "site"),
    join(srcRoot, "components", "brand"),
    join(srcRoot, "data"),
  ];
  const extras = [
    join(srcRoot, "lib", "seo.ts"),
    join(srcRoot, "lib", "public-contact.ts"),
    join(srcRoot, "lib", "guides.ts"),
    join(srcRoot, "lib", "search.ts"),
    join(srcRoot, "lib", "social-metadata.ts"),
    join(srcRoot, "lib", "llms.ts"),
  ];
  const files: string[] = [];

  function walk(dir: string) {
    for (const entry of readdirSync(dir)) {
      if (entry === "admin" || entry === "api" || entry === "vendors.ts") continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(tsx|ts|jsx|js)$/.test(entry)) files.push(full);
    }
  }

  for (const root of roots) walk(root);
  files.push(...extras);
  return files;
}

describe("public contact email", () => {
  it("publishes hello@napleslist.com as the only Naples List contact address", () => {
    assert.equal(PUBLIC_CONTACT_EMAIL, "hello@napleslist.com");
    assert.equal(PUBLIC_CONTACT_MAILTO, "mailto:hello@napleslist.com");

    for (const relativePath of PUBLIC_MAILTO_SURFACES) {
      const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
      assert.equal(source.includes("—"), false, relativePath);
      assert.equal(source.includes("&mdash;"), false, relativePath);
    }

    const link = readFileSync(
      new URL("../components/site/PublicEmailLink.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(link.includes("PUBLIC_CONTACT_MAILTO"), true);
    assert.equal(link.includes("PUBLIC_CONTACT_EMAIL"), true);

    for (const relativePath of [
      "../components/site/SiteFooter.tsx",
      "../components/site/VendorApplicationForm.tsx",
      "../components/site/NewsletterIssueArticle.tsx",
      "../app/for-vendors/page.tsx",
      "../app/newsletter/page.tsx",
      "../app/guides/page.tsx",
      "../app/guides/[slug]/page.tsx",
    ]) {
      const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
      assert.equal(source.includes("PublicEmailLink"), true, relativePath);
    }
  });

  it("keeps personal and placeholder emails off public pages and components", () => {
    const files = publicWebsiteFiles();
    assert.ok(files.length > 10);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const label = relative(join(dirname(fileURLToPath(import.meta.url)), ".."), file);
      assert.equal(
        findForbiddenPrivacyHash(source),
        null,
        `${label} matches a forbidden privacy content hash`,
      );
      for (const [pattern, name] of BANNED_PUBLIC_EMAILS) {
        assert.equal(pattern.test(source), false, `${label} contains ${name}`);
      }
      const naplesListEmails = source.match(/[a-z0-9._%+-]+@napleslist\.com/gi) ?? [];
      for (const email of naplesListEmails) {
        assert.equal(email.toLowerCase(), PUBLIC_CONTACT_EMAIL, label);
      }
    }
  });
});

const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;

afterEach(() => {
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
});

describe("public vendors API", () => {
  beforeEach(() => {
    // Explicit memory backend — never inherit Production KV/Blob selection.
    // resetBlobAccessForTests clears the OpsStore seam, so install memory after.
    resetBlobAccessForTests();
    setOpsStoreForTests(createMemoryOpsStore());
    resetNaplesListStoreMemoryForTests();
  });

  afterEach(() => {
    resetNaplesListStoreMemoryForTests();
    resetBlobAccessForTests();
  });

  it("returns 401 for unauthenticated GET /api/vendors (no public client callers)", async () => {
    process.env.ADMIN_ACCESS_KEY = "studio-test-key-public-vendors";
    const response = await GET(new Request("http://localhost/api/vendors"));
    assert.equal(response.status, 401);
    const payload = await response.json();
    assert.equal(payload.error, "Unauthorized");
  });

  it("keeps listPublicVendors free of CRM fields and research notes", async () => {
    const vendors = await listPublicVendors();
    assert.ok(vendors.length > 0);
    const blob = JSON.stringify(vendors).toLowerCase();
    for (const vendor of vendors) {
      assert.equal("pipelineStage" in vendor, false);
      assert.equal("mrr" in vendor, false);
      assert.equal("demandCategory" in vendor, false);
      assert.equal("decisionMakerEmail" in vendor, false);
      assert.equal("decisionMakerName" in vendor, false);
      assert.equal("decisionMakerPhone" in vendor, false);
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
