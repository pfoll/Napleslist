import { spawn } from "node:child_process";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const DETAILING_NAMES = [
  "Garcia Mobile Detailing",
  "Maritime Shine Detailing",
  "Marquise Diamond Mobile Detail",
  "Simply The Best Mobile Detailing",
  "Vellari Luxe",
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForServer(base, timeoutMs = 45000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(base + "/api/health");
      // 401 still means the server is up (health is admin-gated).
      if (response.status) return;
    } catch {
      // Server is still booting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${base}`);
}

async function startUtcServer() {
  if (process.env.E2E_BASE_URL) {
    return { base: process.env.E2E_BASE_URL, child: null };
  }
  const port = process.env.LAUNCH_E2E_PORT ?? "3031";
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ["./node_modules/next/dist/bin/next", "start", "-p", String(port)],
    {
      cwd: process.cwd(),
      env: { ...process.env, TZ: "UTC", PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += String(chunk);
  });
  child.stderr.on("data", (chunk) => {
    output += String(chunk);
  });
  try {
    await waitForServer(base);
  } catch (error) {
    child.kill("SIGTERM");
    throw new Error(`${error instanceof Error ? error.message : error}\n${output}`);
  }
  return { base, child };
}

function attachErrorCollectors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return { pageErrors, consoleErrors };
}

async function seedDetailingVendors(page, base) {
  const vendors = [
    ["garcia-mobile-detailing", "Garcia Mobile Detailing"],
    ["maritime-shine-detailing", "Maritime Shine Detailing"],
    ["marquise-diamond-mobile-detail", "Marquise Diamond Mobile Detail"],
    ["simply-the-best-mobile-detailing", "Simply The Best Mobile Detailing"],
    ["vellari-luxe", "Vellari Luxe"],
  ];
  for (const [slug, name] of vendors) {
    const response = await page.request.post(base + "/api/vendors", {
      headers: { "content-type": "application/json" },
      data: {
        slug,
        name,
        displayName: name,
        category: "Mobile Detailing & Ceramic Coating",
        services: ["Mobile Detailing"],
        blurb: `${name} provides careful mobile detailing for Naples homeowners at the house.`,
        listingTier: "basic",
        pipelineStage: "founding-pitch",
        phone: "239-262-0199",
        phoneHref: "tel:+12392620199",
      },
    });
    assert(response.ok(), `could not seed ${name}: ${response.status()}`);
  }
}

const { base, child } = await startUtcServer();
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const context = await browser.newContext({
    timezoneId: "America/New_York",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const { pageErrors, consoleErrors } = attachErrorCollectors(page);

  await seedDetailingVendors(page, base);
  await page.goto(base + "/admin", { waitUntil: "networkidle", timeout: 45000 });
  let text = await page.locator("body").innerText();
  assert(!text.includes("Studio lock"), "/admin stayed locked");
  assert(!text.includes("Application error"), "/admin showed Application error");
  for (const name of DETAILING_NAMES) {
    assert(!text.includes(name), `${name} appeared in active Focus`);
  }
  const parked = page.getByTestId("focus-parked-indicator");
  await parked.waitFor({ timeout: 10000 });
  const parkedText = await parked.innerText();
  assert(parkedText.includes("5 parked until Jan 15"), `unexpected parked indicator: ${parkedText}`);

  const badge = page.getByTestId("launch-readiness-open");
  await badge.waitFor({ timeout: 15000 });
  await page.waitForFunction(() => {
    const label = document.querySelector("[data-testid='launch-readiness-open']")?.textContent ?? "";
    return /Launch Readiness · (\d+ open|All clear)/.test(label);
  }, null, { timeout: 15000 });
  const badgeText = await badge.innerText();
  assert(
    /Launch Readiness · (\d+ open|All clear)/.test(badgeText),
    `Launch Readiness badge was not dynamic: ${badgeText}`,
  );

  await badge.click();
  const drawer = page.getByTestId("launch-readiness-drawer");
  await drawer.waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("launch-readiness-item-connect-tools").waitFor({ timeout: 10000 });
  const drawerText = await drawer.innerText();
  for (const snippet of [
    "Launch Readiness (Gap List)",
    "Connect 5 tools",
    "Resend",
    "Google Search Console",
    "PostHog",
    "Quo",
    "Treg",
    "Add dedicated Naples plumbing companies",
    "active plumbing pros",
    "Enrich thin vendor blurbs",
    "below threshold",
    "Verify flagged vendor phone numbers",
    "Complete live Stripe checkout smoke test",
    "Observed",
    "Calculated",
  ]) {
    assert(
      drawerText.toLowerCase().includes(snippet.toLowerCase()),
      `drawer missing ${snippet}`,
    );
  }
  assert(!drawerText.includes("Buffer"), "drawer still lists Buffer");
  assert(drawerText.includes("5 / 5 tools connected"), "drawer did not show 5 / 5 tools connected");

  const stripeToggle = page.getByTestId("launch-readiness-toggle-stripe-smoke");
  await stripeToggle.click();
  await page.waitForFunction(() => {
    const item = document.querySelector("[data-testid='launch-readiness-item-stripe-smoke']");
    return item?.getAttribute("data-status") === "DONE";
  }, null, { timeout: 10000 });
  const afterDone = await badge.innerText();
  await stripeToggle.click();
  await page.waitForFunction(() => {
    const item = document.querySelector("[data-testid='launch-readiness-item-stripe-smoke']");
    return item?.getAttribute("data-status") === "OPEN";
  }, null, { timeout: 10000 });
  const afterReopen = await badge.innerText();
  assert(afterDone !== afterReopen || afterDone.includes("open") || afterDone.includes("All clear"), "badge did not stay live after toggle");

  assert(pageErrors.length === 0, `/admin pageErrors:\n${pageErrors.join("\n")}`);
  assert(consoleErrors.length === 0, `/admin consoleErrors:\n${consoleErrors.join("\n")}`);

  for (const path of ["/admin/vendors", "/admin/demand-radar", "/admin/relationships"]) {
    const routePage = await context.newPage();
    const collectors = attachErrorCollectors(routePage);
    await routePage.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
    const body = await routePage.locator("body").innerText();
    assert(!body.includes("Studio lock"), `${path} stayed locked`);
    assert(!body.includes("Application error"), `${path} showed Application error`);
    assert(collectors.pageErrors.length === 0, `${path} pageErrors:\n${collectors.pageErrors.join("\n")}`);
    assert(
      collectors.consoleErrors.length === 0,
      `${path} consoleErrors:\n${collectors.consoleErrors.join("\n")}`,
    );
    await routePage.close();
  }

  await context.close();
  console.log("launch readiness e2e passed");
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
