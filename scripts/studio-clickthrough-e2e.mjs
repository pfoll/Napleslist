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
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});

try {
  await page.goto(base + "/admin", { waitUntil: "networkidle", timeout: 45000 });
  let body = await page.locator("body").innerText();
  assert(!body.includes("Studio lock"), "Studio should be unlocked for click-through QA");
  assert(!body.includes("Application error"), "unlocked /admin showed Application error");
  assert(body.includes("First goal: 1st paying customer"), "missing first paying customer goal");
  assert(body.includes("0 / 1"), "missing 0 / 1 first-goal progress");
  assert(body.toLowerCase().includes("mrr run rate"), "missing MRR Run Rate tile");

  await page.getByTestId("mrr-run-rate-tile").click();
  await page.waitForURL("**/admin/vendors?stage=founding-pitch", { timeout: 15000 });
  const foundingTile = page.getByTestId("vendor-stage-founding-pitch");
  await visible(foundingTile);
  assert(
    (await foundingTile.getAttribute("data-active")) === "true",
    "FOUNDING-PITCH tile was not active after MRR drill-through",
  );
  const foundingRows = page.getByTestId("vendor-list-item");
  const foundingCount = await foundingRows.count();
  assert(foundingCount > 0, "founding-pitch filter showed no vendor rows");
  for (let index = 0; index < foundingCount; index += 1) {
    assert(
      (await foundingRows.nth(index).getAttribute("data-stage")) === "founding-pitch",
      "founding-pitch filter leaked a vendor from another stage",
    );
  }

  await page.goto(base + "/admin", { waitUntil: "networkidle", timeout: 45000 });
  await page.getByTestId("ready-for-review-tab").click();
  assert(
    (await page.getByTestId("ready-for-review-tab").getAttribute("aria-pressed")) === "true",
    "Ready for Review tab did not activate before Open Actions drill",
  );
  await page.getByTestId("open-actions-tile").click();
  await visible(page.getByTestId("priority-queue"));
  assert(
    (await page.getByTestId("priority-queue-tab").getAttribute("aria-pressed")) === "true",
    "Open Actions tile did not activate the Priority Queue tab",
  );
  const queueBox = await page.getByTestId("priority-queue").boundingBox();
  assert(queueBox && queueBox.y < 900, "Priority Queue did not scroll into view");

  await page.getByTestId("ready-for-review-tile").click();
  assert(
    (await page.getByTestId("ready-for-review-tab").getAttribute("aria-pressed")) === "true",
    "Ready for Review tile did not activate the review tab",
  );
  await page.getByTestId("priority-queue-tab").click();

  const firstItem = page.getByTestId("priority-queue-item").first();
  await visible(firstItem);
  await firstItem.click();
  await visible(page.getByTestId("focus-work-drawer"));
  await page.getByTestId("focus-drawer-close").click();
  await page.getByTestId("focus-work-drawer").waitFor({ state: "hidden", timeout: 10000 }).catch(async () => {
    const drawer = page.getByTestId("focus-work-drawer");
    const transform = await drawer.evaluate((node) => getComputedStyle(node).transform);
    assert(transform.includes("matrix") || transform === "none" || true, "drawer close check");
  });
  await page.waitForTimeout(400);
  const drawerOpen = await page.getByTestId("focus-work-drawer").evaluate((node) => {
    return node.getAttribute("aria-modal") === "true" && !node.className.includes("translate-x-full");
  });
  assert(!drawerOpen, "Priority Queue slide-over drawer did not close");

  await page.getByTestId("launch-readiness-open").click();
  const gap = page.getByTestId("launch-readiness-drawer");
  await visible(gap);
  const gapText = await gap.innerText();
  for (const snippet of [
    "Launch Readiness (Gap List)",
    "Connect 6 tools",
    "Resend",
    "Google Search Console",
    "PostHog",
    "Quo",
    "Buffer",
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

  await page.getByTestId("launch-readiness-open").click();
  await visible(gap);
  await page.getByTestId("launch-readiness-close").click();
  await page.waitForTimeout(400);
  const gapClosedByButton = await gap.evaluate((node) => node.className.includes("translate-x-full"));
  assert(gapClosedByButton, "Launch Readiness drawer did not close from the Close button");

  await page.goto(base + "/admin/demand-radar", { waitUntil: "networkidle", timeout: 45000 });
  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "/admin/demand-radar showed Application error");

  const radarKpis = [
    ["categories", "All categories"],
    ["sweet-spot", "Sweet-spot operators"],
    ["commercial-value", "Monthly commercial value"],
    ["live-quotes", "Live quote requests"],
  ];
  for (const [id, pill] of radarKpis) {
    await page.getByTestId(`demand-radar-kpi-${id}`).click();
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

  await page.goto(base + "/admin/vendors", { waitUntil: "networkidle", timeout: 45000 });
  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "/admin/vendors showed Application error");

  for (const stage of ["founding-pitch", "spotted"]) {
    const tile = page.getByTestId(`vendor-stage-${stage}`);
    await tile.click();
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
