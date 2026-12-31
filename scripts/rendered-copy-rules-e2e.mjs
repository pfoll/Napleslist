#!/usr/bin/env node
/**
 * Rendered copy-rule audit against a local next start server.
 * Fetches every sitemap URL. Briarwood, privacy, em dash, dining, ratings,
 * and unearned "vetted" fail the process when RENDERED_COPY_GATE_VETTED=1.
 * CI sets that flag. Unset, vetted stays report-only.
 *
 * Usage:
 *   E2E_BASE_URL=http://127.0.0.1:4311 node --import tsx scripts/rendered-copy-rules-e2e.mjs
 */
import {
  EXTRA_RENDERED_COPY_PATHS,
  findRenderedCopyViolations,
  isGatingRenderedCopyRule,
} from "../src/lib/rendered-copy-rules.ts";

const base = (process.env.E2E_BASE_URL ?? "http://127.0.0.1:4311").replace(
  /\/$/,
  "",
);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function toPathname(loc) {
  const url = new URL(loc);
  return url.pathname || "/";
}

async function get(path) {
  const response = await fetch(`${base}${path}`, { redirect: "follow" });
  const text = await response.text();
  return { status: response.status, text };
}

const sitemap = await get("/sitemap.xml");
assert(sitemap.status === 200, `sitemap returned HTTP ${sitemap.status}`);
const locs = [...sitemap.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(
  (match) => match[1].trim(),
);
assert(locs.length > 0, "sitemap contained no URLs");

const pathnames = [
  ...new Set([
    ...locs.map(toPathname),
    ...EXTRA_RENDERED_COPY_PATHS,
  ]),
];

const failures = [];
const reports = [];
for (const pathname of pathnames) {
  const page = await get(pathname);
  if (page.status !== 200) {
    failures.push(`${pathname}: HTTP ${page.status}`);
    continue;
  }
  const violations = findRenderedCopyViolations(pathname, page.text);
  for (const violation of violations) {
    const line = `${pathname}: ${violation.rule} - ${violation.detail}`;
    if (isGatingRenderedCopyRule(violation.rule)) failures.push(line);
    else reports.push(line);
  }
}

if (reports.length) {
  console.error(
    `REPORT: ${reports.length} report-only rendered copy finding(s)`,
  );
  for (const report of reports) console.error(` - ${report}`);
}

if (failures.length) {
  console.error(`FAIL: ${failures.length} rendered copy-rule violation(s)`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log(
  `PASS: gating rendered copy rules clean across ${pathnames.length} URLs (${locs.length} sitemap + llms) at ${base}`,
);
