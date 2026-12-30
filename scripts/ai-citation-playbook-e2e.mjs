import { spawn } from "node:child_process";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const routes = [
  "/",
  "/services/category/plumbing",
  "/services/category/home-watch",
  "/guides/plumber-cost-naples-florida",
  "/guides/air-duct-dryer-vent-cleaning-cost",
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
  "/admin/relationships",
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForServer(base, timeoutMs = 60000) {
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
  const port = process.env.AI_CITATION_E2E_PORT ?? "3033";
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

const { base, child } = await startUtcServer();
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const context = await browser.newContext({
    timezoneId: "America/New_York",
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  for (const route of routes) {
    pageErrors.length = 0;
    consoleErrors.length = 0;
    const response = await page.goto(base + route, { waitUntil: "networkidle" });
    assert(response, `${route} missing response`);
    assert(response.ok(), `${route} HTTP ${response.status()}`);
    assert(pageErrors.length === 0, `${route} pageerrors: ${pageErrors.join(" | ")}`);
    assert(
      consoleErrors.length === 0,
      `${route} console errors: ${consoleErrors.join(" | ")}`,
    );
    console.log(`OK ${route}`);
  }

  const home = await page.goto(base + "/", { waitUntil: "networkidle" });
  assert(home?.ok(), "homepage revisit failed");
  for (const href of [
    "/services/category/home-watch",
    "/guides/home-watch-cost",
    "/guides/impact-window-rebates-naples-florida",
    "/guides/5000-ac-rule-naples-florida",
    "/guides/plumber-cost-naples-florida",
  ]) {
    const link = page.locator(`a[href="${href}"]`).first();
    assert((await link.count()) > 0, `missing homepage link ${href}`);
  }

  const plumbing = await page.goto(base + "/services/category/plumbing", {
    waitUntil: "networkidle",
  });
  assert(plumbing?.ok(), "plumbing category failed");
  const licenseText = await page.locator("text=FL License CFC").count();
  assert(licenseText > 0, "expected visible FL License number on plumbing cards");

  const duct = await page.goto(base + "/guides/air-duct-dryer-vent-cleaning-cost", {
    waitUntil: "networkidle",
  });
  assert(duct?.ok(), "air duct guide failed");
  const body = await page.locator("body").innerText();
  assert(body.includes("$350 to $750"), "expected fixed duct package range");
  assert(!body.includes("Duct and dryer vent package\n$150 to $450"), "old package range still present");

  console.log("AI citation playbook E2E passed");
} finally {
  await browser.close();
  if (child) child.kill("SIGTERM");
}
