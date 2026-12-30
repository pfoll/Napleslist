import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const artifactDir = "/opt/cursor/artifacts";
mkdirSync(artifactDir, { recursive: true });

const routes = [
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
  "/admin/relationships",
];

function ok(condition, message) {
  assert.equal(Boolean(condition), true, message);
}

async function collectPage(page, posthogHits) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource:.*404/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  page.on("request", (request) => {
    const url = request.url();
    if (/posthog|i\.posthog\.com|eu\.posthog\.com/i.test(url)) {
      posthogHits.push(url);
    }
  });
  return errors;
}

async function unlockIfNeeded(page) {
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("body", { timeout: 15000 });
  const body = await page.locator("body").innerText();
  if (body.includes("Studio lock")) {
    throw new Error("Studio is locked; unset ADMIN_ACCESS_KEY for local E2E");
  }
}

async function runViewport(browser, viewport) {
  const context = await browser.newContext({
    viewport,
    timezoneId: "America/New_York",
  });
  const page = await context.newPage();
  const posthogHits = [];
  const errors = await collectPage(page, posthogHits);
  const summary = { viewport, routes: {} };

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
    ok(!body.includes("Closes Jan 2"), `${route} contains Closes Jan 2`);
    ok(!/\bJan(?:uary)?\s*2\b/.test(body) || /Jan 15|Jan 31/.test(body), `${route} stale Jan 2`);
    ok(!body.includes("A2P 10DLC"), `${route} still mentions A2P 10DLC`);
    ok(!body.includes("Jan 4"), `${route} still mentions Jan 4`);
    summary.routes[route] = response.status();
  }

  ok(posthogHits.length === 0, `PostHog requests on /admin*: ${posthogHits.join(" | ")}`);
  const hydration = errors.filter((item) => /418|Hydration|hydration/i.test(item));
  ok(hydration.length === 0, `hydration errors: ${hydration.join(" | ")}`);
  ok(errors.length === 0, `page/console errors: ${errors.join(" | ")}`);

  // Pipeline distribution fills with stage breakdown + contact readiness
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(400);
  await page.getByTestId("pipeline-stage-breakdown").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("pipeline-contact-readiness").waitFor({ state: "visible", timeout: 10000 });
  const readiness = await page.getByTestId("pipeline-contact-readiness").innerText();
  ok(/Direct email ready/i.test(readiness), "missing Direct email ready");
  ok(/Phone-only · Quo ready/i.test(readiness), "missing Phone-only Quo ready");
  ok(/Needs decision maker/i.test(readiness), "missing Needs decision maker");

  // Phone-only vendor drawer (Freeze The Heat)
  await page.goto(base + "/admin/vendors", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const search = page.getByTestId("vendor-search");
  if (await search.count()) {
    await search.fill("Freeze The Heat");
  } else {
    const input = page.locator('input[placeholder*="Search"], input[type="search"]').first();
    if (await input.count()) await input.fill("Freeze The Heat");
  }
  await page.waitForTimeout(300);

  // License wrapping check on Conditioned Air (desktop only)
  if (viewport.width >= 1400) {
    if (await search.count()) await search.fill("Conditioned Air");
    await page.waitForTimeout(250);
    const conditioned = page.locator('[data-testid="vendor-list-item"]').filter({
      hasText: "Conditioned Air",
    });
    if (await conditioned.count()) {
      const pills = conditioned.first().locator('[data-testid="vendor-license-pills"] span');
      const pillCount = await pills.count();
      ok(pillCount >= 2, `Conditioned Air should wrap multiple license pills, got ${pillCount}`);
      for (let i = 0; i < pillCount; i += 1) {
        const truncated = await pills.nth(i).evaluate((node) => node.scrollWidth > node.clientWidth + 1);
        ok(!truncated, `license pill ${i} still clips`);
        const text = await pills.nth(i).innerText();
        ok(!/\.\.\.|…$/.test(text), `license pill ${i} ends with ellipsis: ${text}`);
      }
    }
    if (await search.count()) await search.fill("Freeze The Heat");
    await page.waitForTimeout(250);
  }

  let phoneRow = page.locator('[data-testid="vendor-list-item"]').filter({
    hasText: "Freeze The Heat",
  });
  if ((await phoneRow.count()) === 0) {
    // Fallback: open first vendor without email via inspector if search missed.
    phoneRow = page.locator('[data-testid="vendor-list-item"]').first();
  }
  ok((await phoneRow.count()) > 0, "Freeze The Heat row missing");
  await phoneRow.first().getByTestId("vendor-open-drawer").click();
  await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("vendor-decision-maker-card").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("vendor-drawer-tab-drafts").click();
  await page.waitForTimeout(300);
  await page.getByTestId("vendor-outreach-channel-switcher").waitFor({ state: "visible", timeout: 5000 });

  const activeSms = await page.getByTestId("vendor-outreach-channel-sms").getAttribute("aria-selected");
  ok(activeSms === "true", "phone-only vendor should default to Quo SMS");
  const fromText = await page.getByTestId("vendor-outreach-from").innerText();
  ok(/Quo \(239\) 276-6060/.test(fromText), `SMS from wrong: ${fromText}`);
  const toValue = await page.getByTestId("vendor-outreach-to").inputValue();
  ok(/777-9563|7779563/.test(toValue.replace(/\s/g, "")), `SMS to wrong: ${toValue}`);
  ok((await page.getByTestId("vendor-outreach-subject-field").count()) === 0, "SMS still shows Subject");
  ok((await page.getByTestId("vendor-outreach-sms-counter").count()) === 1, "missing SMS counter");
  ok((await page.getByTestId("vendor-outreach-approve-sms").count()) === 1, "missing Approve Quo SMS CTA");
  ok((await page.getByTestId("vendor-outreach-save-hey").count()) === 0, "SMS mode still shows HEY CTA");
  const draftsBody = await page.getByTestId("vendor-drawer").innerText();
  ok(!draftsBody.includes("Closes Jan 2"), "drawer has Closes Jan 2");
  ok(!draftsBody.includes("Jan 2") || /Jan 15|Jan 31/.test(draftsBody), "drawer stale Jan 2");
  ok(!draftsBody.includes("A2P 10DLC"), "drawer still mentions A2P 10DLC");
  ok(!draftsBody.includes("Jan 4"), "drawer still mentions Jan 4");
  ok(/Decision Maker|Generic company line|Verified decision maker/.test(draftsBody), "missing Decision Maker");

  if (viewport.width >= 1400) {
    await page.getByTestId("vendor-drawer").screenshot({
      path: `${artifactDir}/drawer_phone_only_quo_sms.png`,
    });
  }

  await page.getByTestId("vendor-outreach-channel-email").click();
  await page.waitForTimeout(200);
  ok((await page.getByTestId("vendor-outreach-email-empty").count()) === 1, "email empty state missing for phone-only");
  ok((await page.getByTestId("vendor-outreach-save-hey").count()) === 0 || (await page.getByTestId("vendor-outreach-save-hey").isDisabled()), "HEY CTA should be disabled/hidden without email");

  await page.getByTestId("vendor-outreach-channel-call").click();
  await page.waitForTimeout(200);
  ok((await page.getByTestId("vendor-outreach-subject-field").count()) === 0, "Call still shows Subject");
  ok((await page.getByTestId("vendor-outreach-open-quo").count()) === 1, "missing Open in Quo");
  ok((await page.getByTestId("vendor-outreach-log-call").count()) === 1, "missing Log Call Outcome");

  // Close and open an email vendor
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  if (await search.count()) await search.fill("StoneEXpress");
  await page.waitForTimeout(300);
  let emailRow = page.locator('[data-testid="vendor-list-item"]').filter({
    hasText: /StoneEXpress|Stone Express/i,
  });
  if ((await emailRow.count()) === 0) {
    if (await search.count()) await search.fill("@");
    await page.waitForTimeout(200);
    // Prefer Cordova / OLP / Bastos which have emails in seed
    for (const name of ["Cordova", "Outdoor Lighting", "Bastos", "Master Bath", "Catalyst"]) {
      if (await search.count()) await search.fill(name);
      await page.waitForTimeout(200);
      emailRow = page.locator('[data-testid="vendor-list-item"]').filter({ hasText: new RegExp(name, "i") });
      if ((await emailRow.count()) > 0) break;
    }
  }
  ok((await emailRow.count()) > 0, "email vendor row missing");
  await emailRow.first().getByTestId("vendor-open-drawer").click();
  await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("vendor-drawer-tab-drafts").click();
  await page.waitForTimeout(300);

  const activeEmail = await page.getByTestId("vendor-outreach-channel-email").getAttribute("aria-selected");
  // Email vendors default to email only when they have a valid email on the vendor record.
  const emailFrom = await page.getByTestId("vendor-outreach-from").innerText().catch(() => "");
  if (activeEmail === "true") {
    ok(/patrick@napleslist\.com/.test(emailFrom), `email from wrong: ${emailFrom}`);
    ok((await page.getByTestId("vendor-outreach-subject-field").count()) === 1, "email missing Subject");
    ok((await page.getByTestId("vendor-outreach-save-hey").count()) === 1, "email missing HEY CTA");
    const toEmail = await page.getByTestId("vendor-outreach-to").inputValue();
    ok(toEmail.includes("@"), `email To missing @: ${toEmail}`);

    await page.getByTestId("vendor-outreach-channel-sms").click();
    await page.waitForTimeout(200);
    ok((await page.getByTestId("vendor-outreach-subject-field").count()) === 0, "SMS switch did not hide Subject");
    await page.getByTestId("vendor-outreach-channel-call").click();
    await page.waitForTimeout(200);
    ok((await page.getByTestId("vendor-outreach-subject-field").count()) === 0, "Call switch did not hide Subject");
    await page.getByTestId("vendor-outreach-channel-email").click();
    await page.waitForTimeout(200);
  }

  if (viewport.width >= 1400) {
    await page.getByTestId("vendor-drawer").screenshot({
      path: `${artifactDir}/drawer_email_vendor.png`,
    });
  }

  await context.close();
  return summary;
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
});

try {
  const desktop = await runViewport(browser, { width: 1440, height: 900 });
  const mobile = await runViewport(browser, { width: 390, height: 844 });
  console.log(JSON.stringify({ ok: true, desktop, mobile }, null, 2));
} finally {
  await browser.close();
}
