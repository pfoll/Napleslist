#!/usr/bin/env node
/**
 * Post-build gate: crawled public detail routes must be prerendered with
 * daily ISR (86400) and fallback false. Admin must stay dynamic.
 *
 * Derives expected slug sets from the same data modules the pages use.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = join(ROOT, ".next", "prerender-manifest.json");
const EXPECTED_REVALIDATE = 86400;

const SRC_ROUTES = {
  price: "/price-index/[area]/[job]",
  guides: "/guides/[slug]",
  services: "/services/[slug]",
  categories: "/services/category/[categorySlug]",
  neighborhoods: "/neighborhoods/[slug]",
};

function fail(message) {
  console.error(`check-static-routes: ${message}`);
  process.exit(1);
}

function loadExpectedPaths() {
  const require = createRequire(import.meta.url);
  const tsxCli = require.resolve("tsx/cli");
  const probe = `
import { getCategoryGuide, listCategoryGuides } from "@/data/category-guides";
import { listNeighborhoods } from "@/data/neighborhoods";
import {
  PRICE_INDEX_AREA_PAGE_MIN_N,
  listPriceIndexAreaPages,
  priceIndexAreaPageParams,
} from "@/data/price-index-area-pages-v1";
import {
  activeServiceCategories,
  categoryToSlug,
} from "@/lib/category-slug";
import { homeownerGuideSlugs } from "@/lib/guides";
import { publishedSeedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

const vendors = publishedSeedPublicVendors() as Vendor[];
const categorySlugs = new Set([
  ...activeServiceCategories(vendors).map((category) => categoryToSlug(category)),
  ...listCategoryGuides().map((guide) => guide.slug),
]);

const pricePages = listPriceIndexAreaPages();
for (const page of pricePages) {
  if (page.n < PRICE_INDEX_AREA_PAGE_MIN_N) {
    throw new Error(
      \`price page \${page.path} has n=\${page.n} below \${PRICE_INDEX_AREA_PAGE_MIN_N}\`,
    );
  }
}

const expected = {
  price: priceIndexAreaPageParams().map(
    ({ area, job }) => \`/price-index/\${area}/\${job}\`,
  ),
  guides: homeownerGuideSlugs().map((slug) => \`/guides/\${slug}\`),
  services: vendors.map((vendor) => \`/services/\${vendor.slug}\`),
  categories: [...categorySlugs].map(
    (categorySlug) => \`/services/category/\${categorySlug}\`,
  ),
  neighborhoods: listNeighborhoods().map(
    (neighborhood) => \`/neighborhoods/\${neighborhood.slug}\`,
  ),
};

process.stdout.write(JSON.stringify(expected));
`;
  const result = spawnSync(
    process.execPath,
    [tsxCli, "--eval", probe],
    {
      cwd: ROOT,
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: "test",
      },
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  if (result.status !== 0) {
    fail(`expected-path probe failed:\n${result.stderr || result.stdout}`);
  }
  return JSON.parse(result.stdout);
}

function assertSetEqual(label, actual, expected) {
  const actualSet = new Set(actual);
  const expectedSet = new Set(expected);
  const missing = [...expectedSet].filter((path) => !actualSet.has(path));
  const extra = [...actualSet].filter((path) => !expectedSet.has(path));
  if (missing.length || extra.length) {
    fail(
      `${label} slug set mismatch. missing=${JSON.stringify(missing)} extra=${JSON.stringify(extra)}`,
    );
  }
}

function htmlPathForRoute(routePath) {
  if (routePath === "/") return join(ROOT, ".next", "server", "app", "index.html");
  return join(ROOT, ".next", "server", "app", `${routePath.slice(1)}.html`);
}

if (!existsSync(MANIFEST_PATH)) {
  fail(`missing ${MANIFEST_PATH}; run npm run build first`);
}

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
const routes = manifest.routes ?? {};
const dynamicRoutes = manifest.dynamicRoutes ?? {};
const expected = loadExpectedPaths();

for (const hub of ["/price-index", "/guides"]) {
  const entry = routes[hub];
  if (!entry) fail(`missing fully-static hub ${hub}`);
  if (entry.initialRevalidateSeconds !== false) {
    fail(
      `${hub} must stay fully static (initialRevalidateSeconds=false), got ${JSON.stringify(entry.initialRevalidateSeconds)}`,
    );
  }
}

for (const [key, srcRoute] of Object.entries(SRC_ROUTES)) {
  const dyn = dynamicRoutes[srcRoute];
  if (!dyn) fail(`missing dynamicRoutes entry for ${srcRoute}`);
  if (dyn.fallback !== false) {
    fail(`${srcRoute} fallback must be false, got ${JSON.stringify(dyn.fallback)}`);
  }

  const generated = Object.entries(routes)
    .filter(([, value]) => value.srcRoute === srcRoute)
    .map(([path]) => path)
    .sort();
  assertSetEqual(srcRoute, generated, expected[key]);

  for (const path of generated) {
    const entry = routes[path];
    if (entry.initialRevalidateSeconds !== EXPECTED_REVALIDATE) {
      fail(
        `${path} initialRevalidateSeconds must be ${EXPECTED_REVALIDATE}, got ${JSON.stringify(entry.initialRevalidateSeconds)}`,
      );
    }
    const htmlPath = htmlPathForRoute(path);
    if (!existsSync(htmlPath)) {
      fail(`missing prerendered HTML for ${path} at ${htmlPath}`);
    }
  }
}

for (const path of Object.keys(routes)) {
  if (path === "/admin" || path.startsWith("/admin/")) {
    fail(`admin route must not be prerendered: ${path}`);
  }
}

console.log(
  `check-static-routes: ok (${expected.price.length} price, ${expected.guides.length} guides, ${expected.services.length} services, ${expected.categories.length} categories, ${expected.neighborhoods.length} neighborhoods)`,
);
