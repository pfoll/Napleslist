import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { seedVendors } from "@/data/vendors";
import { listNeighborhoods, getNeighborhood } from "@/data/neighborhoods";
import {
  BLOB_READ_TTL_MS,
  getBlobCallCounters,
  readPrivateBlobText,
  resetBlobAccessForTests,
  resetBlobCallCountersForTests,
  seedBlobTextCacheForTests,
} from "@/lib/blob-access";
import { findOldCpcRange } from "@/lib/cpc-range-guard";
import {
  FIRST_LOAD_JS_BASELINE_BYTES,
  allowMissingFirstLoadManifests,
  firstLoadJsBudgetCap,
  isCiEnvironment,
  measureAppRouterFirstLoadBytes,
} from "@/lib/first-load-js-budget";
import { publishedSeedPublicVendors } from "@/lib/public-vendors";
import {
  createMemoryBillingDedupeStore,
  setBillingDedupeStoreForTests,
} from "@/lib/stripe-billing-store";
import { processStripeEvent } from "@/lib/stripe-sync";
import { assertSafeTestCredentials } from "@/lib/test-env-guard";
import { assertNoRealUpstashInTests } from "@/lib/ops-backend";
import { resetNaplesListStoreMemoryForTests } from "@/lib/store";
import { POST as stripeWebhookPost } from "@/app/api/stripe-webhook/route";
import Stripe from "stripe";
import { signStripePayload } from "@/lib/stripe-signature";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SRC = join(ROOT, "src");

function walkFiles(dir: string, pred: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkFiles(full, pred));
    else if (pred(entry)) out.push(full);
  }
  return out;
}

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  setBillingDedupeStoreForTests(null);
  delete process.env.OPS_STORE_FORCE_UNAVAILABLE;
  delete process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.STRIPE_RESTRICTED_KEY;
});

describe("deterministic env guards", () => {
  it("assertSafeTestCredentials refuses durable secrets under NODE_ENV=test", () => {
    assert.throws(
      () =>
        assertSafeTestCredentials({
          NODE_ENV: "test",
          KV_REST_API_URL: "https://example.upstash.io",
        }),
      /Refusing to run tests/,
    );
    assert.throws(
      () =>
        assertSafeTestCredentials({
          E2E: "1",
          OPS_SYNC_SECRET: "x".repeat(64),
        }),
      /Refusing to run tests/,
    );
    assert.doesNotThrow(() =>
      assertSafeTestCredentials({ NODE_ENV: "test" }),
    );
  });

  it("assertNoRealUpstashInTests refuses real Upstash hosts", () => {
    assert.throws(
      () =>
        assertNoRealUpstashInTests({
          KV_REST_API_URL: "https://us1-foo.upstash.io",
        }),
      /Refusing/,
    );
  });
});

describe("crawled public route ISR source rules", () => {
  const DETAIL_PAGES = [
    "src/app/price-index/[area]/[job]/page.tsx",
    "src/app/guides/[slug]/page.tsx",
    "src/app/services/[slug]/page.tsx",
    "src/app/services/category/[categorySlug]/page.tsx",
    "src/app/neighborhoods/[slug]/page.tsx",
  ];
  const HUB_PAGES = ["src/app/price-index/page.tsx", "src/app/guides/page.tsx"];
  const BANNED = [
    'dynamic = "force-dynamic"',
    "force-dynamic",
    "getCachedPublicVendors",
    "getCachedPublicVendorBySlug",
    "cookies(",
    "headers(",
    "searchParams",
    "no-store",
    "connection(",
    "@/lib/store",
    "@/lib/ops-backend",
    "@/lib/blob-access",
    "@/data/vendors",
  ];

  it("keeps detail routes on seed helpers with daily revalidate and closed params", () => {
    for (const rel of DETAIL_PAGES) {
      const source = readFileSync(join(ROOT, rel), "utf8");
      assert.match(
        source,
        /export const revalidate = 86400/,
        `${rel} must export revalidate = 86400`,
      );
      assert.match(
        source,
        /export const dynamicParams = false/,
        `${rel} must export dynamicParams = false`,
      );
      assert.match(
        source,
        /generateStaticParams/,
        `${rel} must keep generateStaticParams`,
      );
      for (const needle of BANNED) {
        if (needle === "force-dynamic") {
          assert.equal(
            /force-dynamic/.test(source),
            false,
            `${rel} must not set force-dynamic`,
          );
          continue;
        }
        assert.equal(
          source.includes(needle),
          false,
          `${rel} must not contain ${needle}`,
        );
      }
      assert.ok(
        source.includes("publishedSeedPublicVendors") ||
          source.includes("publishedSeedPublicVendorBySlug"),
        `${rel} must read published seed vendors`,
      );
      assert.ok(
        source.includes("@/lib/public-vendors"),
        `${rel} must import public vendors via @/lib/public-vendors`,
      );
    }
  });

  it("keeps price-index and guides hubs free of the 60s vendor helper and force-dynamic", () => {
    for (const rel of HUB_PAGES) {
      const source = readFileSync(join(ROOT, rel), "utf8");
      assert.equal(source.includes("force-dynamic"), false, rel);
      assert.equal(source.includes("getCachedPublicVendors"), false, rel);
      assert.equal(source.includes("getCachedPublicVendorBySlug"), false, rel);
    }
  });

  it("keeps Studio admin layout force-dynamic", () => {
    const source = readFileSync(join(ROOT, "src/app/admin/layout.tsx"), "utf8");
    assert.match(source, /export const dynamic = "force-dynamic"/);
  });
});

describe("deterministic storage budget", () => {
  it("public pages/layouts do not import OpsStore backend modules", () => {
    const files = [
      ...walkFiles(join(SRC, "app"), (name) =>
        name === "page.tsx" ||
        name === "page.ts" ||
        name === "layout.tsx" ||
        name === "layout.ts",
      ),
      ...walkFiles(join(SRC, "components/site"), (name) =>
        name.endsWith(".ts") || name.endsWith(".tsx"),
      ),
    ];
    for (const file of files) {
      const rel = relative(ROOT, file).replaceAll("\\", "/");
      if (rel.startsWith("src/app/admin/")) continue;
      const source = readFileSync(file, "utf8");
      for (const needle of [
        "@/lib/ops-backend",
        "@/lib/ops-backend-upstash",
        "@/lib/ops-backend-memory",
        "@/lib/ops-backend-vercel-blob",
        "@/lib/ops-usage",
        "@/lib/ops-sync",
        "@/lib/blob-access",
        "@/lib/store",
      ]) {
        assert.equal(
          source.includes(needle),
          false,
          `${rel} imports restricted storage module ${needle}`,
        );
      }
      // Public catalog must go through the published-seed cache wrapper.
      if (source.includes("getCachedPublicVendors") || source.includes("public-vendors")) {
        assert.ok(
          source.includes("@/lib/public-vendors"),
          `${rel} should import public vendors via @/lib/public-vendors`,
        );
      }
    }
    const pub = readFileSync(join(SRC, "lib/public-vendors.ts"), "utf8");
    assert.equal(pub.includes("@/lib/ops-backend"), false);
    assert.equal(pub.includes("@/lib/store"), false);
    assert.equal(pub.includes("publishedSeedPublicVendors"), true);
  });

  it("public catalog cache hit performs 0 storage gets", async () => {
    resetBlobCallCountersForTests();
    const vendors = publishedSeedPublicVendors();
    assert.ok(vendors.length > 0);
    assert.equal(getBlobCallCounters().byOp.get, 0);
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });

  it("Studio page-load style reads stay at <=3 origin gets with warm cache", async () => {
    process.env.OPS_STORE_FORCE_UNAVAILABLE = "1";
    // Warm the five ops keys, then simulate a Studio page that re-reads them.
    const keys = [
      "ops/napleslist-state.json",
      "ops/vendor-decision-makers.json",
      "ops/demand-radar.json",
      "ops/relationships.json",
      "ops/launch-readiness.json",
    ];
    for (const key of keys) {
      seedBlobTextCacheForTests(key, "{}", BLOB_READ_TTL_MS);
    }
    resetBlobCallCountersForTests();
    for (const key of keys) {
      await readPrivateBlobText(key);
    }
    // With caching, a Studio route should need 0 origin gets; hard cap is 3.
    assert.ok(
      getBlobCallCounters().byOp.get <= 3,
      `Studio warm reads used ${getBlobCallCounters().byOp.get} gets`,
    );
  });
});

describe("deterministic public-output lint", () => {
  it("every seed vendor card has a tel: link or a website", () => {
    for (const vendor of seedVendors) {
      const hasTel = Boolean(vendor.phoneHref?.startsWith("tel:"));
      const hasWeb = Boolean(vendor.website?.trim());
      assert.ok(
        hasTel || hasWeb,
        `${vendor.slug} missing tel: and website`,
      );
    }
  });

  it("bans Vintage Lane and founder-Briarwood co-occurrence in public surfaces", () => {
    const publicRoots = [
      join(SRC, "app"),
      join(SRC, "components/site"),
      join(SRC, "data"),
      join(SRC, "lib/llms.ts"),
      join(SRC, "lib/seo.ts"),
      join(SRC, "lib/public-contact.ts"),
    ];
    const files: string[] = [];
    for (const root of publicRoots) {
      if (!existsSync(root)) continue;
      if (statSync(root).isFile()) files.push(root);
      else files.push(...walkFiles(root, (n) => n.endsWith(".ts") || n.endsWith(".tsx") || n.endsWith(".txt") || n.endsWith(".md")));
    }

    for (const file of files) {
      const rel = relative(ROOT, file).replaceAll("\\", "/");
      if (rel.startsWith("src/app/admin/")) continue;
      if (rel.includes(".test.")) continue;
      const source = readFileSync(file, "utf8");
      assert.equal(
        /vintage\s+lane/i.test(source),
        false,
        `${rel} contains Vintage Lane`,
      );
      // Briarwood alone is allowed on neighborhood pages. Ban same-block ties
      // to Patrick / Follen / founder / "I live".
      if (/briarwood/i.test(source)) {
        const windows = source.split(/\n{2,}/);
        for (const block of windows) {
          if (!/briarwood/i.test(block)) continue;
          assert.equal(
            /\bPatrick\b/i.test(block) ||
              /\bFollen\b/i.test(block) ||
              /\bfounder\b/i.test(block) ||
              /\bI live\b/i.test(block) ||
              /patrick@/i.test(block),
            false,
            `${rel} ties Briarwood to founder/personal identity in one block`,
          );
        }
      }
      assert.equal(
        /pfollen@gmail\.com/i.test(source),
        false,
        `${rel} contains personal Gmail`,
      );
      assert.equal(
        /href=["']\/dining/i.test(source),
        false,
        `${rel} links to /dining`,
      );
      assert.equal(
        /rated\s+\d(?:\.\d+)?\s+stars|\d+\s+Google reviews|aggregateRating/i.test(source),
        false,
        `${rel} publishes a star rating or review count`,
      );
    }
  });

  it("published seed catalog has no public ratings or review counts", () => {
    for (const vendor of publishedSeedPublicVendors()) {
      assert.equal(vendor.rating, null, vendor.slug);
      assert.equal(vendor.reviewCount, null, vendor.slug);
      assert.equal(
        /rated\s+\d(?:\.\d+)?\s+stars|\d+\s+Google reviews/i.test(vendor.blurb),
        false,
        vendor.slug,
      );
    }
  });

  it("positive: Briarwood neighborhood page still publishes and passes privacy lint", () => {
    const hub = getNeighborhood("briarwood");
    assert.ok(hub);
    assert.equal(hub?.name, "Briarwood");
    assert.ok(listNeighborhoods().some((item) => item.slug === "briarwood"));
    const page = readFileSync(
      join(SRC, "app/neighborhoods/[slug]/page.tsx"),
      "utf8",
    );
    assert.equal(/Vintage\s+Lane/i.test(page), false);
    assert.equal(/\bPatrick\b/.test(page), false);
    assert.equal(/\bFollen\b/.test(page), false);
    // Page is a shared slug template; Briarwood data is neighborhood-safe.
    const blob = JSON.stringify(hub);
    assert.equal(/\bPatrick\b/.test(blob), false);
    assert.equal(/Vintage\s+Lane/i.test(blob), false);
    assert.match(blob, /Briarwood/);
  });

  it("/for-vendors shows live price points and no free-trial copy", () => {
    const page = readFileSync(join(SRC, "app/for-vendors/page.tsx"), "utf8");
    for (const price of ["$99", "$999", "$149", "$349", "$399", "$750"]) {
      assert.ok(page.includes(price), `missing ${price}`);
    }
    assert.equal(/free trial/i.test(page), false);
    assert.equal(
      page.includes("$349/mo Founding Rate, locked 12 months"),
      true,
    );
  });
});

describe("deterministic webhook durability", () => {
  it("persists the event before 2xx and returns 503 when storage fails", async () => {
    const secret = "whsec_deterministic_webhook";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    delete process.env.VERCEL_ENV;

    const event = {
      id: "evt_det_unhandled_1",
      type: "ping",
      livemode: false,
      data: { object: { id: "obj_1" } },
    };
    const rawBody = JSON.stringify(event);
    let header: string;
    try {
      header = Stripe.webhooks.generateTestHeaderString({
        payload: rawBody,
        secret,
      });
    } catch {
      header = signStripePayload(rawBody, secret);
    }

    // Storage missing → 503, nothing acknowledged as success.
    setBillingDedupeStoreForTests(null);
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    const failed = await stripeWebhookPost(
      new Request("http://localhost/api/stripe-webhook", {
        method: "POST",
        headers: { "stripe-signature": header, "content-type": "application/json" },
        body: rawBody,
      }),
    );
    assert.equal(failed.status, 503);

    // With durable dedupe store, even unhandled types return 2xx after SETNX.
    const store = createMemoryBillingDedupeStore();
    setBillingDedupeStoreForTests(store);
    const ok = await stripeWebhookPost(
      new Request("http://localhost/api/stripe-webhook", {
        method: "POST",
        headers: { "stripe-signature": header, "content-type": "application/json" },
        body: rawBody,
      }),
    );
    assert.equal(ok.status, 200);
    const body = (await ok.json()) as { handled?: boolean; duplicate?: boolean };
    assert.equal(body.handled, false);
    const saved = await store.getEvent(event.id);
    assert.ok(saved);
    assert.equal(saved?.type, "ping");

    // Replay is a duplicate 200.
    const replay = await processStripeEvent(event);
    assert.equal(replay.duplicate, true);
  });
});

describe("deterministic Collier CPC range", () => {
  it("fails if the old $49 to $140 click range returns anywhere in the repo", () => {
    const roots = [ROOT];
    const hits: string[] = [];
    const skip = new Set(["node_modules", ".git", ".next", "coverage"]);
    function walk(dir: string) {
      for (const entry of readdirSync(dir)) {
        if (skip.has(entry)) continue;
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) {
          walk(full);
          continue;
        }
        if (!/\.(ts|tsx|js|jsx|mjs|md|txt|json|html)$/.test(entry)) continue;
        const rel = relative(ROOT, full).replaceAll("\\", "/");
        if (
          rel === "src/lib/cpc-range-guard.ts" ||
          rel === "src/lib/deterministic-checks.test.ts" ||
          rel === "src/lib/release-2b.test.ts"
        ) {
          continue;
        }
        const source = readFileSync(full, "utf8");
        const found = findOldCpcRange(source);
        if (found) hits.push(`${relative(ROOT, full)}: ${found}`);
      }
    }
    for (const root of roots) walk(root);
    assert.deepEqual(hits, []);
    const snapshot = readFileSync(join(SRC, "data/collier-county-cpc.ts"), "utf8");
    assert.equal(snapshot.includes("49.37"), true);
    assert.equal(snapshot.includes("79.04"), true);
  });
});

describe("deterministic first-load JS budget", () => {
  it("keeps / and /services App Router first-load JS within +10% of baseline", () => {
    // CI must fail when manifests are missing. Only prebuild sets
    // FIRST_LOAD_JS_PREBUILD=1, and that flag alone allows the skip.
    const requireMeasurements =
      isCiEnvironment() && !allowMissingFirstLoadManifests();
    for (const route of ["/", "/services"] as const) {
      const { bytes, files, missingFiles } = measureAppRouterFirstLoadBytes(
        ROOT,
        route,
      );
      if (bytes === 0 || files.length === 0 || missingFiles.length > 0) {
        assert.equal(
          requireMeasurements,
          false,
          `${route} first-load JS measurement missing in CI ` +
            `(files=${files.length}, bytes=${bytes}, missing=${missingFiles.join(",") || "none"}). ` +
            "Run next build before npm test in CI.",
        );
        continue;
      }
      const cap = firstLoadJsBudgetCap(route);
      assert.ok(
        bytes <= cap,
        `${route} first-load JS ${bytes}b exceeds budget ${cap}b ` +
          `(baseline ${FIRST_LOAD_JS_BASELINE_BYTES[route]}b +10%)`,
      );
    }
  });
});
