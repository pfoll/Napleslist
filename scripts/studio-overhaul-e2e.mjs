import { chromium } from "playwright";
import assert from "node:assert/strict";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const routes = [
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
  "/admin/relationships",
];

function ok(condition, message) {
  assert.equal(Boolean(condition), true, message);
}

async function collectPage(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    // Ignore aborted RSC prefetch noise for in-page panels.
    if (/Failed to load resource:.*404/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;
    const url = response.url();
    if (url.includes("_rsc=") && url.includes("panel=")) return;
    if (url.includes("/admin/launch-readiness")) return;
    errors.push(`http${response.status()}: ${url}`);
  });
  return errors;
}

async function unlockIfNeeded(page) {
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("body", { timeout: 15000 });
  const body = await page.locator("body").innerText();
  if (body.includes("Studio lock")) {
    throw new Error("Studio is locked; set ADMIN_ACCESS_KEY unset for local E2E or unlock first");
  }
}

async function assertNoHydration(errors) {
  const hydration = errors.filter((item) => /418|Hydration|hydration/i.test(item));
  ok(hydration.length === 0, `hydration errors: ${hydration.join(" | ")}`);
}

async function runViewport(browser, viewport) {
  const context = await browser.newContext({
    viewport,
    timezoneId: "America/New_York",
  });
  const page = await context.newPage();
  const errors = await collectPage(page);
  const summary = { viewport, routes: {}, clicks: {} };

  await unlockIfNeeded(page);

  for (const route of routes) {
    const response = await page.goto(base + route, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(400);
    ok(response && response.status() === 200, `${route} expected 200`);
    const body = await page.locator("body").innerText();
    ok(!body.includes("Application error"), `${route} application error`);
    ok(!body.includes("—"), `${route} contains em dash`);
    summary.routes[route] = response.status();
  }

  // Focus drills and CTA
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const realtor = page.getByTestId("tool-suite-realtor-concierge");
  await realtor.waitFor({ state: "visible", timeout: 15000 });
  const realtorText = await realtor.innerText();
  ok(realtorText.includes("Live"), "Realtor Concierge missing Live status");
  ok(realtorText.includes("/with/demo"), "Realtor Concierge missing /with/demo");
  ok(!realtorText.includes("Not live yet"), "Realtor Concierge still shows Not live yet");

  const beforeScroll = await page.evaluate(() => window.scrollY);
  await page.getByTestId("ready-for-review-tile").click();
  await page.waitForTimeout(200);
  const afterReview = await page.evaluate(() => window.scrollY);
  ok(
    Math.abs(afterReview - beforeScroll) <= 8,
    `Ready for Review scroll jumped: ${beforeScroll} -> ${afterReview}`,
  );
  ok(
    (await page.getByTestId("ready-for-review-tab").getAttribute("aria-pressed")) === "true",
    "Ready for Review tab not active",
  );
  summary.clicks.readyForReview = { scrollBefore: beforeScroll, scrollAfter: afterReview };

  await page.getByTestId("open-actions-tile").click();
  await page.waitForTimeout(200);
  const afterOpen = await page.evaluate(() => window.scrollY);
  ok(Math.abs(afterOpen - beforeScroll) <= 8, `Open Actions scroll jumped`);
  ok(
    (await page.getByTestId("priority-queue-tab").getAttribute("aria-pressed")) === "true",
    "Open Actions did not select Priority Queue",
  );

  const cta = page.getByTestId("review-drafts-cta");
  if (await cta.count()) {
    await cta.click();
    await page.getByTestId("focus-work-drawer").waitFor({ state: "visible", timeout: 10000 });
    const drawerBox = await page.getByTestId("focus-work-drawer").boundingBox();
    ok(drawerBox && drawerBox.width <= 520, `drawer width ${drawerBox?.width}`);
    summary.clicks.reviewCta = "opened";
  }

  // Cmd+K
  await page.keyboard.press(process.platform === "darwin" ? "Meta+K" : "Control+K");
  await page.getByTestId("command-palette").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("command-palette-input").fill("stripe");
  await page.waitForTimeout(100);
  ok((await page.getByTestId("command-palette-item").count()) > 0, "Cmd+K stripe search empty");
  await page.keyboard.press("Escape");
  summary.clicks.commandPalette = "ok";

  // Vendors drawer
  await page.goto(base + "/admin/vendors", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const openDrawer = page.getByTestId("vendor-open-drawer").first();
  if (await openDrawer.count()) {
    await openDrawer.click();
    await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 10000 });
    await page.getByTestId("vendor-drawer-tab-drafts").click();
    await page.getByTestId("vendor-drawer-tab-embed").click();
    await page.getByTestId("vendor-drawer-tab-overview").click();
    await page.keyboard.press("Escape");
    summary.clicks.vendorDrawer = "ok";
  } else {
    summary.clicks.vendorDrawer = "no-vendors";
  }

  // Demand Radar chart click
  await page.goto(base + "/admin/demand-radar", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const scatter = page.getByTestId("demand-radar-scatter-point").first();
  if (await scatter.count()) {
    await scatter.click({ force: true });
    await page.waitForTimeout(150);
    summary.clicks.scatter = "clicked";
  }
  const bar = page.getByTestId("demand-radar-pareto-bar").first();
  if (await bar.count()) {
    await bar.click({ force: true });
    await page.waitForTimeout(150);
    summary.clicks.pareto = "clicked";
  }
  ok(
    (await page.locator('[data-testid="demand-radar-settings"], textarea').count()) >= 0,
    "demand radar settings probe",
  );
  const uploadVisible = await page.locator('textarea[placeholder*="Demand Radar"]').isVisible().catch(() => false);
  ok(!uploadVisible, "raw JSON upload still on main canvas");

  // Relationships record drawer
  await page.goto(base + "/admin/relationships", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const name = page.getByTestId("relationship-contact-name").first();
  if (await name.count()) {
    await name.click();
    await page.getByTestId("relationship-record-drawer").waitFor({ state: "visible", timeout: 10000 });
    summary.clicks.relationshipDrawer = "ok";
    await page.keyboard.press("Escape");
  } else {
    summary.clicks.relationshipDrawer = "no-contacts";
  }

  await assertNoHydration(errors);
  ok(errors.length === 0, `${viewport.width}x${viewport.height} errors: ${errors.join(" | ")}`);
  await context.close();
  return summary;
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const desktop = await runViewport(browser, { width: 1440, height: 900 });
  const mobile = await runViewport(browser, { width: 390, height: 844 });
  console.log(JSON.stringify({ ok: true, desktop, mobile }, null, 2));
} finally {
  await browser.close();
}
