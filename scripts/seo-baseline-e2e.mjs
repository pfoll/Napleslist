import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const site = "https://napleslist.com";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function get(path) {
  const response = await fetch(base + path, { redirect: "manual" });
  const text = await response.text();
  return { response, text, status: response.status };
}

async function follow(path) {
  const response = await fetch(base + path, { redirect: "follow" });
  return {
    status: response.status,
    url: response.url,
    text: await response.text(),
  };
}

function jsonLdBlocks(html) {
  return [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>(.*?)<\/script>/gs)].map(
    (match) => JSON.parse(match[1]),
  );
}

function collectItems(node, acc) {
  if (Array.isArray(node)) {
    for (const value of node) collectItems(value, acc);
    return;
  }
  if (!node || typeof node !== "object") return;
  if (node["@type"] === "ItemList") {
    for (const item of node.itemListElement ?? []) {
      const entry = item.item && typeof item.item === "object" ? item.item : item;
      acc.add(entry.url || entry["@id"]);
    }
  }
  for (const value of Object.values(node)) collectItems(value, acc);
}

function findType(node, type, acc) {
  if (Array.isArray(node)) {
    for (const value of node) findType(value, type, acc);
    return;
  }
  if (!node || typeof node !== "object") return;
  const current = node["@type"];
  if (current === type || (Array.isArray(current) && current.includes(type))) acc.push(node);
  for (const value of Object.values(node)) findType(value, type, acc);
}

function decode(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

const sitemap1 = await get("/sitemap.xml");
assert(sitemap1.status === 200, "sitemap 1 failed");
await new Promise((resolve) => setTimeout(resolve, 6000));
const sitemap2 = await get("/sitemap.xml");
const mods1 = [...sitemap1.text.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1]).sort();
const mods2 = [...sitemap2.text.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1]).sort();
assert(JSON.stringify(mods1) === JSON.stringify(mods2), "FAIL: lastmod changed between fetches");
console.log("PASS: lastmod stable");

const locs = [...sitemap1.text.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
const mods = [...sitemap1.text.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1]);
const today = new Date().toISOString().slice(0, 10);
const future = mods.filter((value) => value.slice(0, 10) > today);
assert(locs.length === mods.length, "sitemap lastmod count mismatch");
assert(locs.length >= 113, `sitemap too small: ${locs.length}`);
assert(new Set(locs).size === locs.length, "duplicate sitemap urls");
assert(future.length === 0, `future lastmod ${future.join(",")}`);
assert(locs[0] === `${site}/`, `homepage loc ${locs[0]}`);
console.log("PASS: sitemap lastmod dates", locs.length);

const home = await get("/");
assert(home.status === 200, "homepage failed");
assert(home.text.includes('<link rel="canonical" href="https://napleslist.com/"'), "homepage canonical");
assert(home.text.includes('<meta property="og:url" content="https://napleslist.com/"'), "homepage og:url");
const homeUrls = [...home.text.matchAll(/"url":"(https:\/\/napleslist.com\/?)"/g)].map((m) => m[1]);
assert(homeUrls.length > 0 && homeUrls.every((url) => url === `${site}/`), `homepage json urls ${homeUrls}`);
console.log("PASS: homepage canonical alignment");

const full = (await get("/llms-full.txt")).text;
const short = (await get("/llms.txt")).text;
const cats = [...new Set([...sitemap1.text.matchAll(/https:\/\/napleslist.com\/services\/category\/([a-z0-9-]+)/g)].map((m) => m[1]))].sort();
let llmsFails = 0;
for (const category of cats) {
  const html = (await get(`/services/category/${category}`)).text;
  const live = new Set();
  for (const block of jsonLdBlocks(html)) collectItems(block, live);
  const liveProfiles = new Set([...live].filter((url) => url && url.includes("/services/") && !url.includes("/category/")));
  const section = full.split(/\n## /).find((part) =>
    part.includes(`Canonical category: ${site}/services/category/${category}`),
  );
  const listed = new Set([...(section ?? "").matchAll(/^- Profile: (\S+)/gm)].map((m) => m[1]));
  const emptyNote = (section ?? "").includes("No public vetted pros are listed in this category yet.");
  const ok =
    listed.size === liveProfiles.size &&
    [...listed].every((url) => liveProfiles.has(url)) &&
    !(emptyNote && liveProfiles.size);
  if (!ok) {
    llmsFails += 1;
    console.log("FAIL", category, "llms", listed.size, "live", liveProfiles.size);
  } else {
    console.log("PASS", category, listed.size);
  }
}
assert(cats.length === 21, `expected 21 categories, got ${cats.length}`);
assert(llmsFails === 0, `${llmsFails} llms category failures`);

for (const file of ["llms.txt", "llms-full.txt"]) {
  const body = file === "llms.txt" ? short : full;
  for (const url of [`${site}/`, `${site}/services`, `${site}/newsletter/1`]) {
    assert(body.includes(`(${url})`), `${file} missing ${url}`);
  }
  assert(/^Last updated: \d{4}-\d{2}-\d{2}$/m.test(body), `${file} missing Last updated`);
  assert(!body.includes("\u2014"), `${file} em dash`);
}
assert(
  /<link[^>]*rel="alternate"[^>]*llms\.txt[^>]*>|href="\/llms\.txt"/.test(home.text),
  "homepage missing llms.txt discovery",
);
console.log("PASS: llms coverage and freshness");

const vendors = locs.filter((url) => /^https:\/\/napleslist.com\/services\/(?!category\/)[^/]+$/.test(url));
const outside = {
  "bastos-pavers": "Fort Myers",
  "catalyst-air-conditioning": "Fort Myers",
  "grace-electric-of-swfl": "Fort Myers",
  "jackrabbit-air-conditioning": "Fort Myers",
  "nbs-painting-services": "Fort Myers",
  "patricks-remodeling-and-more-llc-p-r-a-m": "Fort Myers",
  "absolute-air-duct-cleaning": "Fort Myers",
  "cruz-drywall-stucco-corp": "San Carlos",
};
const addressFails = [];
for (const url of vendors) {
  const slug = url.split("/").pop();
  const html = (await get(`/services/${slug}`)).text;
  const nodes = [];
  for (const block of jsonLdBlocks(html)) findType(block, "LocalBusiness", nodes);
  for (const node of nodes) {
    const address = node.address ?? {};
    const street = address.streetAddress ?? "";
    if (
      /,\s*(Naples|Fort Myers|Ft\.? Myers|San Carlos|Bonita Springs|Estero)\b|\b(FL|Florida)\b|United States|,\s*\d{5}\b|^(Showroom|Office):/.test(
        street,
      )
    ) {
      addressFails.push([slug, "streetAddress not street only", street]);
    }
    if (street && !address.postalCode) addressFails.push([slug, "missing postalCode", street]);
    if (address.postalCode && !/^\d{5}$/.test(String(address.postalCode))) {
      addressFails.push([slug, "postalCode not 5 digits", address.postalCode]);
    }
    if (address.addressRegion !== "FL" || address.addressCountry !== "US") {
      addressFails.push([slug, "region/country", address.addressRegion, address.addressCountry]);
    }
    if (outside[slug]) {
      if (address.addressLocality !== outside[slug]) {
        addressFails.push([slug, "locality", address.addressLocality]);
      }
      const served = Array.isArray(node.areaServed) ? node.areaServed : [node.areaServed];
      const names = new Set(served.map((item) => (typeof item === "string" ? item : item?.name)));
      if (!names.has("Naples, FL") || !names.has("Collier County, FL")) {
        addressFails.push([slug, "areaServed", served]);
      }
    }
    if (slug === "patricks-remodeling-and-more-llc-p-r-a-m" && street) {
      addressFails.push([slug, "streetAddress should be omitted", street]);
    }
  }
}
assert(addressFails.length === 0, JSON.stringify(addressFails, null, 2));
console.log("PASS: LocalBusiness PostalAddress", vendors.length);

for (const path of ["/neighborhoods", "/neighborhoods/"]) {
  const result = await get(path);
  assert(result.status === 200, `${path} status ${result.status}`);
  const canonical = result.text.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "";
  assert(canonical === `${site}/neighborhoods`, `${path} canonical ${canonical}`);
}
for (const slug of [
  "pelican-bay",
  "park-shore",
  "old-naples",
  "north-naples",
  "briarwood",
  "port-royal",
  "golden-gate-estates",
  "east-naples",
  "marco-island",
]) {
  const hub = await get(`/neighborhoods/${slug}`);
  assert(hub.status === 200, `/neighborhoods/${slug} ${hub.status}`);
}
console.log("PASS: neighborhoods index and hubs");

for (const slug of ["events", "live", "play", "shop", "stay"]) {
  const page = await get(`/directory/${slug}`);
  assert(page.status === 200, `/directory/${slug}`);
  const title = page.text.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  const description = page.text.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  const canonical = page.text.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "";
  const robots = page.text.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "";
  const og = page.text.match(/<meta property="og:url" content="([^"]*)"/)?.[1] ?? "";
  assert(title && title !== "Naples List | Vetted Naples Home Services & Newsletter", `${slug} title ${title}`);
  assert(description, `${slug} description`);
  assert(canonical === `${site}/directory/${slug}`, `${slug} canonical ${canonical}`);
  assert(og === `${site}/directory/${slug}`, `${slug} og:url ${og}`);
  assert(robots.includes("noindex") && robots.includes("follow"), `${slug} robots ${robots}`);
}
assert(!sitemap1.text.includes("/directory/"), "directory urls in sitemap");
const robotsTxt = (await get("/robots.txt")).text;
assert(!/directory/i.test(robotsTxt), "robots.txt mentions directory");
console.log("PASS: directory noindex pages");

for (const path of ["/newsletter", "/newsletter/1"]) {
  const html = (await get(path)).text;
  const dates = [...html.matchAll(/"date(?:Published|Modified)":"([^"]*)"/g)].map((m) => m[1]);
  const futureDates = dates.filter((value) => value.slice(0, 10) > today);
  assert(futureDates.length === 0, `${path} future dates ${futureDates}`);
  assert(html.includes("December 28, 2026"), `${path} visible date`);
}
console.log("PASS: newsletter dates");

const metaUrls = [...locs, ...["events", "live", "play", "shop", "stay"].map((slug) => `${site}/directory/${slug}`)];
const titles = new Map();
const descriptions = new Map();
const metaFails = [];
for (const url of metaUrls) {
  const path = url.replace(site, "") || "/";
  const html = (await get(path === "" ? "/" : path)).text;
  const title = decode(html.match(/<title[^>]*>(.*?)<\/title>/s)?.[1] ?? "").trim();
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "").trim();
  titles.set(title, (titles.get(title) ?? 0) + 1);
  descriptions.set(description, (descriptions.get(description) ?? 0) + 1);
  if ([...title].length > 60) metaFails.push([url, "title", [...title].length, title]);
  if ([...description].length > 160) metaFails.push([url, "description", [...description].length]);
  if ([...description].length < 70) metaFails.push([url, "description too short", [...description].length, description]);
  if (title.includes("\u2014") || description.includes("\u2014")) metaFails.push([url, "em dash"]);
}
for (const [title, count] of titles) if (count > 1) metaFails.push(["duplicate title", count, title]);
for (const [description, count] of descriptions) if (count > 1) metaFails.push(["duplicate description", count, description]);
assert(metaFails.length === 0, JSON.stringify(metaFails, null, 2));
console.log("PASS: title and description lengths", metaUrls.length);

const guide = await get("/guides/home-watch-cost");
assert(guide.status === 200, "home watch status");
assert(!guide.text.includes("\u2014") && !guide.text.includes("&mdash;"), "home watch em dash");
const guideLd = jsonLdBlocks(guide.text);
const types = guideLd.map((block) => block["@type"]);
assert(types.includes("Article"), "missing Article");
assert(types.includes("FAQPage"), "missing FAQPage");
assert(types.includes("BreadcrumbList"), "missing BreadcrumbList");
assert(guide.text.includes("Quick Answer"), "missing Quick Answer");
assert(guide.text.includes("Citizens"), "missing Citizens HO-3 guidance");
console.log("PASS: home watch guide");

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
try {
  for (const path of ["/admin", "/admin/vendors", "/admin/demand-radar", "/admin/relationships"]) {
    const context = await browser.newContext({
      timezoneId: "America/New_York",
      viewport: { width: 1280, height: 900 },
    });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
    const text = await page.locator("body").innerText();
    assert(!text.includes("Studio lock"), `${path} locked`);
    assert(!text.includes("Application error"), `${path} application error`);
    assert(pageErrors.length === 0, `${path} pageErrors:\n${pageErrors.join("\n")}`);
    assert(consoleErrors.length === 0, `${path} consoleErrors:\n${consoleErrors.join("\n")}`);
    await context.close();
    console.log("PASS unlocked", path);
  }
} finally {
  await browser.close();
}

console.log("seo baseline e2e passed");
