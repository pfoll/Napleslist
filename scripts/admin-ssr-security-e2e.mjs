/**
 * Deterministic P0 security check: unauthenticated GETs of Studio routes
 * must not serialize private emails, ADMIN_ACCESS_KEY copy, or pipeline props.
 */
import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const key = process.env.ADMIN_ACCESS_KEY ?? "studio-test-key-18";
const routes = [
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
  "/admin/relationships",
];

const founderInbox =
  process.env.FOUNDER_CONTACT_EMAIL?.trim() || "founder@example.test";

const FORBIDDEN = [
  founderInbox,
  "patrick@napleslist.com",
  "courtney@anchormanagers.com",
  "ADMIN_ACCESS_KEY",
  "pipelineStage",
];

async function assertLockedHtml(path) {
  const response = await fetch(`${base}${path}`, {
    headers: { Accept: "text/html" },
    redirect: "manual",
  });
  if (response.status !== 200) {
    throw new Error(`${path} expected HTTP 200, got ${response.status}`);
  }
  const html = await response.text();
  const bytes = Buffer.byteLength(html, "utf8");
  if (bytes > 80_000) {
    throw new Error(`${path} locked HTML is too large (${bytes} bytes)`);
  }
  for (const needle of FORBIDDEN) {
    if (html.includes(needle)) {
      throw new Error(`${path} locked HTML still contains ${needle}`);
    }
  }
  if (!html.toLowerCase().includes("studio lock")) {
    throw new Error(`${path} locked HTML is missing the Studio lock UI`);
  }
  console.log(`ok locked ${path} (${bytes} bytes)`);
}

async function assertUnlocked(browser, path, viewport) {
  const context = await browser.newContext({
    viewport,
    timezoneId: "America/New_York",
  });
  await context.addCookies([{ name: "nl_studio", value: key, url: base }]);
  const page = await context.newPage();
  const errors = [];
  const posthog = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("request", (request) => {
    const url = request.url();
    if (/posthog|i\.posthog|eu\.i\.posthog/i.test(url)) {
      posthog.push(url);
    }
  });
  const response = await page.goto(base + path, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  if (!response || response.status() !== 200) {
    throw new Error(`${path} unlocked expected 200`);
  }
  const text = await page.locator("body").innerText();
  if (text.includes("Studio lock") || text.includes("Application error")) {
    throw new Error(`${path} did not unlock cleanly`);
  }
  if (errors.length) {
    throw new Error(`${path} errors:\n${errors.join("\n")}`);
  }
  if (posthog.length) {
    throw new Error(`${path} fired PostHog: ${posthog.join(", ")}`);
  }
  await context.close();
  console.log(`ok unlocked ${path} ${viewport.width}x${viewport.height}`);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  for (const path of routes) {
    await assertLockedHtml(path);
  }
  for (const path of routes) {
    await assertUnlocked(browser, path, { width: 1440, height: 900 });
    await assertUnlocked(browser, path, { width: 390, height: 844 });
  }
  console.log("admin SSR security e2e passed");
} finally {
  await browser.close();
}
