/**
 * Headless Chrome E2E for Studio QA re-audit fixes.
 * Unlocked Studio via nl_studio cookie. Fake fixture data only in assertions.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3029";
const key = process.env.ADMIN_ACCESS_KEY ?? "studio-qa-reaudit-key";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const artifactDir = "/opt/cursor/artifacts";
mkdirSync(artifactDir, { recursive: true });

const ROUTES = [
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
  "/admin/relationships",
];

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

function ok(condition, message) {
  assert.equal(Boolean(condition), true, message);
}

async function openStudio(browser, viewport) {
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
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource:.*404/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  page.on("request", (request) => {
    if (/posthog|i\.posthog\.com|eu\.posthog\.com/i.test(request.url())) {
      posthog.push(request.url());
    }
  });
  return { context, page, errors, posthog };
}

async function assertRouteClean(page, route, errors, posthog, label) {
  const response = await page.goto(base + route, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(500);
  ok(response && response.status() === 200, `${label} ${route} expected 200`);
  const body = await page.locator("body").innerText();
  ok(!body.includes("Studio lock"), `${label} ${route} stayed locked`);
  ok(!body.includes("Application error"), `${label} ${route} application error`);
  ok(!body.includes("\u2014"), `${label} ${route} has em dash`);
  ok(!body.includes("A2P 10DLC"), `${label} ${route} still mentions A2P`);
  ok(!body.includes("Jan 4"), `${label} ${route} still mentions Jan 4`);
  ok(!/in the founding-pitch pipeline/i.test(body), `${label} ${route} raw founding-pitch copy`);
  ok(posthog.length === 0, `${label} PostHog on ${route}: ${posthog.join(" | ")}`);
  const hydration = errors.filter((item) => /418|Hydration|hydration/i.test(item));
  ok(hydration.length === 0, `${label} hydration: ${hydration.join(" | ")}`);
  ok(errors.length === 0, `${label} ${route} errors: ${errors.join(" | ")}`);
  return body;
}

async function activeChannel(page, prefix) {
  for (const channel of ["email", "sms", "call"]) {
    const selected = await page
      .getByTestId(`${prefix}-channel-${channel}`)
      .getAttribute("aria-selected");
    if (selected === "true") return channel;
  }
  return null;
}

async function openVendorDrafts(page, vendorName) {
  await page.goto(base + "/admin/vendors", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(400);
  const search = page.getByTestId("vendor-search");
  ok((await search.count()) > 0, "vendor search missing");
  await search.fill(vendorName);
  await page.waitForTimeout(350);
  const row = page.locator('[data-testid="vendor-list-item"]').filter({
    hasText: vendorName,
  });
  ok((await row.count()) > 0, `${vendorName} row missing`);
  // Mobile cards and desktop table both render; click the visible Inspect control.
  await row.locator('[data-testid="vendor-open-drawer"]:visible').first().click();
  await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("vendor-drawer-tab-drafts").click();
  await page.waitForTimeout(400);
  await page.getByTestId("vendor-outreach-channel-switcher").waitFor({
    state: "visible",
    timeout: 8000,
  });
  return activeChannel(page, "vendor-outreach");
}

async function seedFocusDrafts(page) {
  const list = await page.request.get(base + "/api/vendors", {
    headers: { cookie: `nl_studio=${key}` },
  });
  ok(list.ok(), `vendors list failed: ${list.status()}`);
  const payload = await list.json();
  const vendors = payload.vendors ?? [];
  const targets = [
    {
      match: /freeze the heat/i,
      slug: "freeze-the-heat",
      // Phone-only → Quo SMS via the shared resolver.
      patch: { pipelineStage: "founding-pitch", listingTier: "basic" },
    },
    {
      match: /terra garden/i,
      slug: "terra-garden-solutions",
      // Listing email so both drawers prefer email without Blob enrichment.
      patch: {
        pipelineStage: "founding-pitch",
        listingTier: "basic",
        email: "office@terragarden.example",
      },
    },
  ];

  for (const target of targets) {
    const vendor = vendors.find(
      (item) =>
        target.match.test(item.displayName ?? "") ||
        target.match.test(item.name ?? "") ||
        item.slug === target.slug,
    );
    ok(vendor, `seed target missing: ${target.slug}`);
    const promote = await page.request.patch(base + "/api/vendors", {
      headers: {
        "content-type": "application/json",
        cookie: `nl_studio=${key}`,
      },
      data: {
        id: vendor.id,
        patch: target.patch,
      },
    });
    ok(promote.ok(), `promote ${target.slug} failed: ${promote.status()}`);

    // Ready for Review requires approved/modified + non-idle agentStatus.
    const exceptionId = `ex-founding-${target.slug}`;
    const decision = await page.request.post(base + "/api/decisions", {
      headers: {
        "content-type": "application/json",
        cookie: `nl_studio=${key}`,
      },
      data: {
        exceptionId,
        patrickDecision: "approve",
        reason: `QA seed approve for ${vendor.displayName}`,
        promotedToRule: false,
      },
    });
    ok(
      decision.ok(),
      `approve seed for ${target.slug} failed: ${decision.status()}`,
    );

    // Empty deliverable body → Focus uses the shared resolver default (same as Vendors).
    const callback = await page.request.post(base + "/api/agent-callback", {
      headers: {
        "content-type": "application/json",
        cookie: `nl_studio=${key}`,
      },
      data: {
        exceptionId,
        agentStatus: "ready_for_review",
        agentSummary: `QA seed queue item for ${vendor.displayName}`,
        deliverable: {
          channel: "email",
          to: "",
          subject: "",
          body: "",
        },
      },
    });
    ok(
      callback.ok(),
      `agent-callback seed for ${target.slug} failed: ${callback.status()}`,
    );
  }
}

async function dismissOverlays(page) {
  const drawer = page.getByTestId("vendor-drawer");
  if ((await drawer.count()) > 0 && (await drawer.isVisible().catch(() => false))) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
  }
  const focusDrawer = page.getByTestId("focus-work-drawer");
  if (
    (await focusDrawer.count()) > 0 &&
    (await focusDrawer.isVisible().catch(() => false))
  ) {
    const close = page.getByTestId("focus-drawer-close");
    if ((await close.count()) > 0) {
      await close.click({ force: true }).catch(() => {});
    } else {
      await page.keyboard.press("Escape");
    }
    await page.waitForTimeout(200);
  }
}

function isFocusHomeUrl(url) {
  try {
    const path = new URL(url).pathname.replace(/\/$/, "") || "/";
    return path === "/admin";
  } catch {
    return false;
  }
}

async function gotoFocusHome(page) {
  // Mobile studio section dropdown can steal navigation; always land on Focus home.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.goto(base + "/admin", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(450);
    if (!isFocusHomeUrl(page.url())) continue;
    if ((await page.getByTestId("ready-for-review-tab").count()) > 0) return;
    if ((await page.getByTestId("focus-queue-section").count()) > 0) return;
  }
  ok(false, `Could not open Focus home; landed on ${page.url()}`);
}

async function openFocusDrawer(page, vendorName) {
  await gotoFocusHome(page);

  // Prefer Ready for Review (seeded drafts live there).
  const reviewTab = page.getByTestId("ready-for-review-tab");
  ok((await reviewTab.count()) > 0, "ready-for-review-tab missing on Focus home");
  await reviewTab.click({ force: true });
  await page.waitForTimeout(350);

  let item = page
    .locator('[data-testid="ready-for-review-item"]')
    .filter({ hasText: vendorName });
  if ((await item.count()) === 0) {
    await page.screenshot({
      path: `${artifactDir}/debug_missing_focus_${vendorName.toLowerCase().replace(/\s+/g, "-")}.png`,
      fullPage: true,
    });
    const priorityTab = page.getByTestId("priority-queue-tab");
    if ((await priorityTab.count()) > 0) {
      await priorityTab.click({ force: true });
      await page.waitForTimeout(250);
    }
    item = page
      .locator('[data-testid="priority-queue-item"]')
      .filter({ hasText: vendorName });
  }
  ok(
    (await item.count()) > 0,
    `Focus queue item missing for ${vendorName} at ${page.url()}`,
  );
  await item.first().click({ force: true });
  await page.waitForTimeout(500);

  const composer = page.getByTestId("focus-outreach-channel-switcher");
  ok(
    (await composer.count()) > 0,
    `Focus composer missing for seeded vendor ${vendorName}`,
  );
  await composer.waitFor({ state: "visible", timeout: 8000 });
  const why = page.getByTestId("focus-work-drawer");
  if ((await why.count()) > 0) {
    const text = await why.innerText();
    ok(!/founding-pitch/i.test(text), `Focus drawer still shows founding-pitch for ${vendorName}`);
  }
  return activeChannel(page, "focus-outreach");
}

async function runViewport(browser, viewport) {
  const { context, page, errors, posthog } = await openStudio(browser, viewport);
  const label = viewport.name;
  const summary = { viewport: label, routes: {}, channels: {} };

  await seedFocusDrafts(page);

  // Memory page: exception types must be readable labels, never raw slugs.
  {
    errors.length = 0;
    posthog.length = 0;
    const memoryBody = await assertRouteClean(
      page,
      "/admin/memory",
      errors,
      posthog,
      label,
    );
    ok(!/\bfounding-pitch\b/i.test(memoryBody), `${label} memory still shows founding-pitch`);
    ok(!/\bdata-license\b/i.test(memoryBody), `${label} memory still shows data-license`);
    summary.routes["/admin/memory"] = 200;
    await page.screenshot({
      path: `${artifactDir}/qa_${label}_admin_memory.png`,
      fullPage: true,
    });
  }

  for (const route of ROUTES) {
    errors.length = 0;
    posthog.length = 0;
    await assertRouteClean(page, route, errors, posthog, label);
    summary.routes[route] = 200;
    const shot = `${artifactDir}/qa_${label}${route.replace(/\//g, "_") || "_admin"}.png`;
    await page.screenshot({ path: shot, fullPage: true });
  }

  // Mobile vendors: stacked cards, no horizontal clipping of Stage/Tier/Action.
  if (viewport.width < 640) {
    await page.goto(base + "/admin/vendors", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(400);
    const cards = page.getByTestId("vendor-card-list");
    ok((await cards.count()) === 1, "mobile vendor card list missing");
    const firstCard = page.locator('[data-testid="vendor-card-list"] [data-testid="vendor-list-item"]').first();
    ok((await firstCard.count()) === 1, "mobile vendor card missing");
    const cardText = await firstCard.innerText();
    ok(/Inspect/i.test(cardText), "mobile card missing Inspect action");
    ok(
      /Spotted|Researched|Outreach Sent|Founding Pitch|Active Paid|Renewal Due/i.test(cardText),
      "mobile card missing readable stage",
    );
    const clipped = await firstCard.evaluate((node) => {
      const style = window.getComputedStyle(node);
      return {
        overflowX: style.overflowX,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
      };
    });
    ok(
      clipped.scrollWidth <= clipped.clientWidth + 1,
      `mobile vendor card clips horizontally: ${JSON.stringify(clipped)}`,
    );
    await page.screenshot({
      path: `${artifactDir}/qa_mobile_vendors_cards.png`,
      fullPage: true,
    });
  }

  // Channel parity: same vendor defaults to the same channel in both drawers.
  for (const vendorName of ["Freeze The Heat", "Terra Garden Solutions"]) {
    errors.length = 0;
    const vendorsChannel = await openVendorDrafts(page, vendorName);
    ok(vendorsChannel, `${vendorName} Vendors drawer channel missing`);
    const drawerText = await page.getByTestId("vendor-drawer").innerText();
    ok(!drawerText.includes("founding-pitch"), `${vendorName} drawer has raw slug`);
    ok(!drawerText.includes("A2P 10DLC"), `${vendorName} drawer has A2P copy`);
    ok(!drawerText.includes("Jan 4"), `${vendorName} drawer has Jan 4`);
    if (vendorsChannel === "sms") {
      const note = page.getByTestId("vendor-outreach-sms-note");
      if ((await note.count()) > 0) {
        const noteText = await note.innerText();
        ok(/Sending opens Jan 15/i.test(noteText), `${vendorName} SMS note wrong: ${noteText}`);
        ok(!/A2P|Jan 4/i.test(noteText), `${vendorName} SMS note still has A2P/Jan 4`);
      }
      const body = await page.getByTestId("vendor-outreach-body").inputValue();
      // Rough 2-segment guard for generated draft.
      ok(body.length <= 306, `${vendorName} SMS draft too long: ${body.length}`);
    }
    await page.screenshot({
      path: `${artifactDir}/qa_${label}_vendors_${vendorName.toLowerCase().replace(/\s+/g, "-")}.png`,
    });
    await dismissOverlays(page);

    const focusChannel = await openFocusDrawer(page, vendorName);
    ok(focusChannel, `${vendorName} Focus drawer channel missing after seed`);
    // Seeded Focus drafts keep the operator/agent channel on purpose. Compare
    // against the Vendors drawer default only when Focus has no saved body path
    // left to keep — here both seeds use the shared resolver default channel
    // for the same contact record when the operator did not switch away.
    // Freeze SMS + Terra email seeds match each vendor's resolver default.
    ok(
      focusChannel === vendorsChannel,
      `${vendorName} channel mismatch Focus=${focusChannel} Vendors=${vendorsChannel}`,
    );
    summary.channels[vendorName] = { focus: focusChannel, vendors: vendorsChannel };
    await page.screenshot({
      path: `${artifactDir}/qa_${label}_focus_${vendorName.toLowerCase().replace(/\s+/g, "-")}.png`,
    });
  }

  // Priority Queue preview must never show raw stage/exception slugs.
  {
    await page.goto(base + "/admin", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    const priorityTab = page.getByTestId("priority-queue-tab");
    if ((await priorityTab.count()) > 0) {
      await priorityTab.click();
      await page.waitForTimeout(300);
    }
    const queueText = await page.locator("body").innerText();
    ok(
      !/\bin the founding-pitch pipeline\b/i.test(queueText),
      `${label} Priority Queue still shows raw founding-pitch pipeline copy`,
    );
  }

  // Pipeline stage dropdown uses readable labels (desktop Inspect overview).
  if (viewport.width >= 1400) {
    await page.goto(base + "/admin/vendors", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.getByTestId("vendor-search").fill("StoneEXpress");
    await page.waitForTimeout(300);
    const row = page.locator('[data-testid="vendor-list-item"]').filter({
      hasText: /StoneEXpress|Stone Express/i,
    });
    if ((await row.count()) > 0) {
      await row.locator('[data-testid="vendor-open-drawer"]:visible').first().click();
      await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 8000 });
      const options = await page.locator("select option").allInnerTexts();
      ok(options.some((item) => /Founding Pitch/i.test(item)), "Pipeline select missing Founding Pitch label");
      ok(!options.some((item) => item.trim() === "founding-pitch"), "Pipeline select still shows raw slug");
      await page.screenshot({
        path: `${artifactDir}/qa_desktop_pipeline_select.png`,
      });
    }
  }

  ok(errors.length === 0, `${label} leftover errors: ${errors.join(" | ")}`);
  await context.close();
  return summary;
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const results = [];
  for (const viewport of VIEWPORTS) {
    results.push(await runViewport(browser, viewport));
  }
  console.log(JSON.stringify({ ok: true, results }, null, 2));
} finally {
  await browser.close();
}
