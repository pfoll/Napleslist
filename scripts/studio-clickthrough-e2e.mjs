import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function visible(locator) {
  await locator.waitFor({ state: "visible", timeout: 15000 });
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  const text = message.text();
  if (/Failed to load resource:.*404/.test(text)) return;
  errors.push(`console: ${text}`);
});

try {
  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(500);
  let body = await page.locator("body").innerText();
  assert(!body.includes("Studio lock"), "Studio should be unlocked for click-through QA");
  assert(!body.includes("Application error"), "unlocked /admin showed Application error");
  assert(body.includes("0 / 1") || body.includes("0 /1"), "missing 0 / 1 first-goal progress");
  assert(body.toLowerCase().includes("mrr"), "missing MRR tile");
  assert(body.includes("Live · /with/demo") || body.includes("Live · /with/demo".replace("·", "·")), "missing live Realtor Concierge");
  assert((await page.getByTestId("tool-suite-realtor-concierge").count()) === 1, "missing Realtor Concierge tool card");

  await page.getByTestId("mrr-run-rate-tile").click();
  await page.waitForURL("**/admin/vendors?paid=true", { timeout: 15000 });
  const paidPill = page.getByTestId("vendor-paid-filter-pill");
  await visible(paidPill);
  assert((await page.url()).includes("paid=true"), "MRR drill did not land on paid=true");
  // Zero paid pros is a valid empty state; never redirect to founding-pitch.
  assert(!(await page.url()).includes("stage=founding-pitch"), "MRR drill incorrectly used founding-pitch");

  await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(500);
  await page.getByTestId("ready-for-review-tab").click();
  assert(
    (await page.getByTestId("ready-for-review-tab").getAttribute("aria-pressed")) === "true",
    "Ready for Review tab did not activate before Open Actions drill",
  );
  const beforeOpen = await page.evaluate(() => window.scrollY);
  await page.getByTestId("open-actions-tile").click();
  await visible(page.getByTestId("priority-queue"));
  assert(
    (await page.getByTestId("priority-queue-tab").getAttribute("aria-pressed")) === "true",
    "Open Actions tile did not activate the Priority Queue tab",
  );
  const afterOpen = await page.evaluate(() => window.scrollY);
  assert(Math.abs(afterOpen - beforeOpen) <= 8, "Open Actions scroll jumped");

  await page.getByTestId("ready-for-review-tile").click();
  assert(
    (await page.getByTestId("ready-for-review-tab").getAttribute("aria-pressed")) === "true",
    "Ready for Review tile did not activate the review tab",
  );
  await page.getByTestId("priority-queue-tab").click();

  const firstItem = page.getByTestId("priority-queue-item").first();
  if ((await firstItem.count()) > 0) {
    await visible(firstItem);
    await firstItem.click();
    await visible(page.getByTestId("focus-work-drawer"));
    await page.getByTestId("focus-drawer-close").click();
    await page.waitForTimeout(400);
  }
  const drawerClass = await page.getByTestId("focus-work-drawer").getAttribute("class");
  assert(
    !drawerClass || drawerClass.includes("translate-x-full") || drawerClass.includes("pointer-events-none"),
    "Priority Queue slide-over drawer did not close",
  );

  // Launch Readiness lives in the overflow menu on the coastal shell.
  async function openOverflow() {
    const more = page.getByLabel("More");
    if (await more.count()) {
      await more.click();
      return;
    }
    await page.getByTestId("studio-mobile-menu").click();
  }
  await openOverflow();
  await page.getByTestId("launch-readiness-open").first().click();
  const gap = page.getByTestId("launch-readiness-drawer");
  await visible(gap);
  const gapText = await gap.innerText();
  for (const snippet of [
    "Launch Readiness",
    "Connect 5 tools",
    "Resend",
    "Google Search Console",
    "PostHog",
    "Quo",
    "Treg",
    "Verify flagged vendor phone numbers",
    "Add dedicated Naples plumbing companies",
    "Enrich thin vendor blurbs",
    "Complete live Stripe checkout smoke test",
    "Observed",
    "Calculated",
  ]) {
    assert(
      gapText.toLowerCase().includes(snippet.toLowerCase()),
      `Launch Readiness drawer missing: ${snippet}`,
    );
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  const gapClosed = await gap.evaluate((node) => node.className.includes("translate-x-full"));
  assert(gapClosed, "Launch Readiness drawer did not close on Escape");

  await openOverflow();
  await page.getByTestId("launch-readiness-open").first().click();
  await visible(gap);
  await page.getByTestId("launch-readiness-close").click();
  await page.waitForTimeout(400);
  const gapClosedByButton = await gap.evaluate((node) => node.className.includes("translate-x-full"));
  assert(gapClosedByButton, "Launch Readiness drawer did not close from the Close button");

  await page.goto(base + "/admin/demand-radar", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(400);
  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "/admin/demand-radar showed Application error");

  const radarKpis = [
    ["categories", "All categories"],
    ["sweet-spot", "Sweet-spot operators"],
    ["commercial-value", "Monthly commercial value"],
    ["live-quotes", "Live quote requests"],
  ];
  for (const [id, pill] of radarKpis) {
    const before = await page.evaluate(() => window.scrollY);
    await page.getByTestId(`demand-radar-kpi-${id}`).click();
    const after = await page.evaluate(() => window.scrollY);
    assert(Math.abs(after - before) <= 8, `${id} KPI scroll jumped`);
    const filterPill = page.getByTestId("demand-radar-filter-pill");
    await visible(filterPill);
    const pillText = await filterPill.innerText();
    assert(pillText.includes(pill), `Demand Radar pill missing ${pill}: ${pillText}`);
    assert(
      (await page.getByTestId(`demand-radar-kpi-${id}`).getAttribute("data-active")) === "true",
      `${id} KPI tile was not highlighted`,
    );
    await page.getByTestId("demand-radar-filter-clear").click();
    await filterPill.waitFor({ state: "hidden", timeout: 10000 });
  }

  await page.goto(base + "/admin/vendors", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(400);
  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "/admin/vendors showed Application error");

  for (const stage of ["founding-pitch", "spotted"]) {
    const tile = page.getByTestId(`vendor-stage-${stage}`);
    await visible(tile);
    await tile.click();
    await page.waitForURL(`**/admin/vendors?stage=${stage}`, { timeout: 10000 });
    await page.waitForTimeout(200);
    assert((await tile.getAttribute("data-active")) === "true", `${stage} tile was not highlighted`);
    await visible(page.getByTestId("vendor-stage-filter-pill"));
    const rows = page.getByTestId("vendor-list-item");
    const count = await rows.count();
    for (let index = 0; index < count; index += 1) {
      assert(
        (await rows.nth(index).getAttribute("data-stage")) === stage,
        `${stage} filter leaked another stage`,
      );
    }
    if (count === 0) {
      await visible(page.getByTestId("vendor-empty-stage"));
      const editorText = await page.locator("body").innerText();
      assert(
        !editorText.includes("Vicky Cleaning"),
        `${stage} empty filter still showed a vendor outside the stage`,
      );
    }
    await tile.click();
    await page.waitForURL("**/admin/vendors", { timeout: 10000 });
    await page.waitForTimeout(200);
    assert((await tile.getAttribute("data-active")) === "false", `${stage} tile did not clear on second click`);
    await page.getByTestId("vendor-stage-filter-pill").waitFor({ state: "hidden", timeout: 10000 });
  }

  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "click-through session showed Application error");
  assert(errors.length === 0, `click-through errors:\n${errors.join("\n")}`);
  console.log("studio click-through e2e passed");
} finally {
  await context.close();
  await browser.close();
}
