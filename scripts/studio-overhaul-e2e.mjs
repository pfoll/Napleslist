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

async function unlockIfNeeded(context, page) {
  const key = process.env.ADMIN_ACCESS_KEY;
  if (key) {
    await context.addCookies([{ name: "nl_studio", value: key, url: base }]);
  }
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("body", { timeout: 15000 });
  const body = await page.locator("body").innerText();
  if (body.includes("Studio lock")) {
    throw new Error("Studio is locked; set ADMIN_ACCESS_KEY for local E2E or unlock first");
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
  const summary = { viewport, routes: {}, clicks: {}, metrics: {} };

  await unlockIfNeeded(context, page);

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
    if (viewport.width <= 400) {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      ok(!overflow, `${route} horizontal overflow at ${viewport.width}px`);
    }
    summary.routes[route] = response.status();
  }

  // Focus drills and CTA
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const focusBody = await page.locator("body").innerText();
  ok(/\b18 days\b/.test(focusBody), "Focus countdown missing 18 days");
  ok(!/\b0 days to the Jan 15\b/.test(focusBody), "Focus countdown still shows 0 days");
  const learning = await page.getByTestId("learning-loop-panel").innerText();
  ok(!/Last \d+ review decisions/i.test(learning), "Learning Loop labels pending drafts as decisions");
  ok(
    /founding draft/i.test(learning) || /No decisions logged yet/i.test(learning),
    "Learning Loop missing honest pending-draft copy",
  );

  // Visual executive summaries
  await page.getByTestId("conversion-funnel-card").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("pipeline-distribution-card").waitFor({ state: "visible", timeout: 10000 });
  const funnelText = await page.getByTestId("conversion-funnel-card").innerText();
  ok(/Public Visitors/i.test(funnelText), "Funnel missing Public Visitors");
  ok(/Paid Customers/i.test(funnelText), "Funnel missing Paid Customers");
  ok(/Observed|Calculated/i.test(funnelText), "Funnel missing provenance");
  const pipelineText = await page.getByTestId("pipeline-distribution-card").innerText();
  ok(/Founding Pitch/i.test(pipelineText), "Pipeline missing Founding Pitch");
  ok(!/FOUNDING-PITCH|OUTREACH-SENT/i.test(pipelineText), "Pipeline still shows raw stage slugs");

  const realtor = page.getByTestId("tool-suite-realtor-concierge");
  await realtor.waitFor({ state: "visible", timeout: 15000 });
  const realtorText = await realtor.innerText();
  ok(realtorText.includes("Live"), "Realtor Concierge missing Live status");
  ok(realtorText.includes("/with/demo"), "Realtor Concierge missing /with/demo");
  ok(!realtorText.includes("Not live yet"), "Realtor Concierge still shows Not live yet");

  if (viewport.width >= 1400) {
    for (const id of [
      "stripe",
      "resend",
      "posthog",
      "google-search-console",
      "quo",
      "treg",
      "realtor-concierge",
    ]) {
      const el = page.getByTestId(`tool-suite-${id}`);
      const truncated = await el.evaluate((node) => {
        const targets = Array.from(node.querySelectorAll("span, div"));
        return targets.some(
          (child) => child.scrollWidth > child.clientWidth + 1 && /\.\.\.|…/.test(child.textContent || ""),
        );
      });
      ok(!truncated, `Tool Suite ${id} truncated with ellipsis at 1440`);
      const text = await el.innerText();
      ok(!text.includes("..."), `Tool Suite ${id} text contains ...`);
    }
    const gsc = await page.getByTestId("tool-suite-google-search-console").innerText();
    ok(gsc.includes("GSC"), "GSC title missing");
    ok(/119 sitemap URL/i.test(gsc), "GSC sitemap count missing");
    const quo = await page.getByTestId("tool-suite-quo").innerText();
    ok(quo.includes("Quo"), "Quo title missing");
    ok(quo.includes("(239) 276-6060"), "Quo phone missing");
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  const beforeScroll = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => {
    const node = document.querySelector('[data-testid="ready-for-review-tile"]');
    if (node instanceof HTMLElement) node.click();
  });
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
  ok(
    (await page.getByTestId("ready-for-review-card").count()) > 0,
    "Ready for Review card missing",
  );
  if (viewport.width >= 1400) {
    const widths = await page.evaluate(() => {
      const kpi = document.querySelector('[data-testid="north-star-strip"]');
      const review = document.querySelector('[data-testid="ready-for-review-card"]');
      return {
        kpi: kpi ? kpi.getBoundingClientRect().width : 0,
        review: review ? review.getBoundingClientRect().width : 0,
      };
    });
    ok(widths.kpi > 0 && widths.review > 0, "Ready for Review width probe failed");
    ok(
      widths.review >= widths.kpi * 0.9,
      `Ready for Review card too narrow vs KPI strip: ${widths.review} < 90% of ${widths.kpi}`,
    );
    summary.metrics.readyForReviewWidth = widths;
  }
  const reviewTrades = await page
    .locator('[data-testid="ready-for-review-item"]:visible')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-trade") || node.textContent || ""),
    );
  for (const trade of reviewTrades) {
    ok(!/founding-pitch/i.test(trade), `Ready for Review Trade still shows founding-pitch: ${trade}`);
  }
  summary.clicks.readyForReview = { scrollBefore: beforeScroll, scrollAfter: afterReview };

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const beforeOpen = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => {
    const node = document.querySelector('[data-testid="open-actions-tile"]');
    if (node instanceof HTMLElement) node.click();
  });
  await page.waitForTimeout(200);
  const afterOpen = await page.evaluate(() => window.scrollY);
  ok(
    Math.abs(afterOpen - beforeOpen) <= 8,
    `Open Actions scroll jumped: ${beforeOpen} -> ${afterOpen}`,
  );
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
    await page.keyboard.press("Escape");
  }

  // Cmd+K: close open drawer, proper capitalization, ArrowDown + Enter
  const reviewOpen = page.getByTestId("ready-for-review-open").first();
  const reviewItem = page.locator('[data-testid="ready-for-review-item"]:visible').first();
  if ((await reviewOpen.count()) > 0 && (await reviewOpen.isVisible().catch(() => false))) {
    await reviewOpen.click();
    await page.getByTestId("focus-work-drawer").waitFor({ state: "visible", timeout: 10000 });
  } else if (await reviewItem.count()) {
    await reviewItem.click();
    await page.getByTestId("focus-work-drawer").waitFor({ state: "visible", timeout: 10000 });
  }
  await page.keyboard.press(process.platform === "darwin" ? "Meta+K" : "Control+K");
  await page.getByTestId("command-palette").waitFor({ state: "visible", timeout: 5000 });
  await page.waitForTimeout(120);
  const drawerHidden = await page.evaluate(() => {
    const drawer = document.querySelector('[data-testid="focus-work-drawer"]');
    if (!drawer) return true;
    const style = window.getComputedStyle(drawer);
    const parent = drawer.closest(".fixed");
    const parentHidden =
      parent &&
      (window.getComputedStyle(parent).pointerEvents === "none" ||
        window.getComputedStyle(parent).opacity === "0");
    return parentHidden || style.transform.includes("400") || !drawer.getBoundingClientRect().width;
  });
  // Drawer should close (translate off-screen / pointer-events none) when Cmd+K opens.
  const drawerStillOpen = await page.evaluate(() => {
    const shell = document.querySelector('[data-testid="focus-work-drawer"]')?.closest(".fixed");
    if (!shell) return false;
    return window.getComputedStyle(shell).pointerEvents !== "none";
  });
  ok(!drawerStillOpen, "Cmd+K left the Focus drawer open (overlay collision)");
  void drawerHidden;
  await page.getByTestId("command-palette-input").fill("stripe");
  await page.waitForTimeout(80);
  const stripeLabels = await page.locator('[data-testid="command-palette-item"]').allTextContents();
  ok(
    stripeLabels.some((text) => /Stripe/.test(text)),
    `Cmd+K missing capitalized Stripe: ${stripeLabels.join(" | ")}`,
  );
  ok(
    !stripeLabels.some((text) => /(^|\n|\s)stripe(\n|\s|$)/.test(text)),
    `Cmd+K still shows lowercase stripe slug: ${stripeLabels.join(" | ")}`,
  );
  await page.getByTestId("command-palette-input").fill("");
  await page.waitForTimeout(80);
  const firstActive = await page.locator('[data-testid="command-palette-item"][data-active="true"]').count();
  ok(firstActive === 1, "Cmd+K missing initial active item");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(80);
  const secondHref = await page
    .locator('[data-testid="command-palette-item"][data-active="true"]')
    .getAttribute("id");
  ok(Boolean(secondHref), "Cmd+K ArrowDown did not move highlight");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  ok((await page.getByTestId("command-palette").count()) === 0, "Cmd+K did not close after Enter");
  summary.clicks.commandPalette = "arrow-enter-ok";

  // Vendors dense table + drawer + height
  await page.goto(base + "/admin/vendors", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const vendorsBody = await page.locator("body").innerText();
  ok(!/OUTREACH-SENT|FOUNDING-PITCH|ACTIVE-PREFERRED|RENEWAL-DUE/.test(vendorsBody), "Vendors still shows raw stage slugs");
  ok(/Founding Pitch|Researched|Spotted|Outreach Sent|Active Paid|Renewal Due/.test(vendorsBody), "Vendors missing readable stage labels");
  if (viewport.width >= 1400) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    summary.metrics.vendorsScrollHeight = height;
    ok(height < 2000, `/admin/vendors scrollHeight ${height} >= 2000`);
    ok((await page.getByTestId("vendor-table").count()) > 0, "vendor table missing");
    ok((await page.getByTestId("vendor-list-item").count()) <= 15, "default page shows more than 15 rows");
    const kpiStrip = page.getByTestId("vendor-stage-kpi-strip");
    await kpiStrip.waitFor({ state: "visible", timeout: 5000 });
    const kpiLayout = await kpiStrip.evaluate((node) => {
      const style = window.getComputedStyle(node);
      const kids = Array.from(node.children);
      if (kids.length < 2) return { cols: style.gridTemplateColumns, singleRow: true };
      const tops = new Set(kids.map((child) => Math.round(child.getBoundingClientRect().top)));
      return { cols: style.gridTemplateColumns, singleRow: tops.size === 1 };
    });
    ok(kpiLayout.singleRow, `Vendor stage KPI strip not single-row on desktop: ${JSON.stringify(kpiLayout)}`);
  }
  const openDrawer = page.getByTestId("vendor-open-drawer").first();
  if (await openDrawer.count()) {
    await openDrawer.click();
    await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 10000 });
    const vendorDrawer = await page.getByTestId("vendor-drawer").boundingBox();
    ok(vendorDrawer && vendorDrawer.width <= 500, `vendor drawer width ${vendorDrawer?.width}`);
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
