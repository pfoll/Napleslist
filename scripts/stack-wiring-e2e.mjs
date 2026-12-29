import { spawn } from "node:child_process";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";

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
  const port = process.env.STACK_E2E_PORT ?? "3039";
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

function attachCollectors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const posthogRequests = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("request", (request) => {
    const url = request.url();
    if (/posthog/i.test(url)) posthogRequests.push(url);
  });
  return { pageErrors, consoleErrors, posthogRequests };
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

  const publicPage = await context.newPage();
  const publicCollectors = attachCollectors(publicPage);
  await publicPage.goto(base + "/for-vendors", { waitUntil: "networkidle", timeout: 45000 });
  const publicText = await publicPage.locator("body").innerText();
  assert(publicText.includes("Founding Preferred"), "/for-vendors missing Founding Preferred");
  assert(publicCollectors.pageErrors.length === 0, `/for-vendors pageErrors:\n${publicCollectors.pageErrors.join("\n")}`);
  assert(
    publicCollectors.consoleErrors.length === 0,
    `/for-vendors consoleErrors:\n${publicCollectors.consoleErrors.join("\n")}`,
  );
  await publicPage.close();

  for (const path of ["/admin", "/admin/vendors", "/admin/demand-radar", "/admin/relationships"]) {
    const page = await context.newPage();
    const collectors = attachCollectors(page);
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
    const text = await page.locator("body").innerText();
    assert(!text.includes("Studio lock"), `${path} stayed locked`);
    assert(!text.includes("Application error"), `${path} showed Application error`);
    assert(collectors.pageErrors.length === 0, `${path} pageErrors:\n${collectors.pageErrors.join("\n")}`);
    assert(
      collectors.consoleErrors.length === 0,
      `${path} consoleErrors:\n${collectors.consoleErrors.join("\n")}`,
    );
    assert(
      collectors.posthogRequests.length === 0,
      `${path} made PostHog requests:\n${collectors.posthogRequests.join("\n")}`,
    );

    if (path === "/admin") {
      const badge = page.getByTestId("launch-readiness-open");
      await badge.waitFor({ timeout: 15000 });
      await page.waitForFunction(() => {
        const label = document.querySelector("[data-testid='launch-readiness-open']")?.textContent ?? "";
        return /Launch Readiness · (\d+ open|All clear)/.test(label);
      }, null, { timeout: 15000 });
      const badgeText = await badge.innerText();
      assert(badgeText.includes("1 open"), `expected 1 open badge, got ${badgeText}`);
      await badge.click();
      const drawer = page.getByTestId("launch-readiness-drawer");
      await drawer.waitFor({ state: "visible", timeout: 10000 });
      const drawerText = await drawer.innerText();
      for (const name of ["Google Search Console", "PostHog", "Resend", "Quo", "Treg"]) {
        assert(drawerText.includes(name), `drawer missing ${name}`);
      }
      assert(!drawerText.includes("Buffer"), "drawer still lists Buffer");
      assert(drawerText.includes("Connect 5 tools"), "drawer missing Connect 5 tools");
      assert(drawerText.includes("5 / 5 tools connected"), "drawer did not show 5 / 5");
      const tools = drawer.locator("[data-testid^='launch-readiness-tool-']");
      assert((await tools.count()) === 5, `expected 5 tools, got ${await tools.count()}`);
      const stripe = page.getByTestId("launch-readiness-item-stripe-smoke");
      assert((await stripe.getAttribute("data-status")) === "OPEN", "Stripe smoke test was not OPEN");
    }

    await page.close();
  }

  await context.close();
  console.log("stack wiring e2e passed");
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
