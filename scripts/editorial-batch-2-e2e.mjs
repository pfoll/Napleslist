import { spawn } from "node:child_process";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const routes = [
  "/newsletter",
  "/newsletter/2",
  "/guides",
  "/guides/impact-window-rebates-naples-florida",
  "/guides/5000-ac-rule-naples-florida",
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
  const port = process.env.EDITORIAL_BATCH_2_E2E_PORT ?? "3032";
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
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  for (const route of routes) {
    pageErrors.length = 0;
    consoleErrors.length = 0;
    const response = await page.goto(base + route, {
      waitUntil: "networkidle",
    });
    assert(response, `${route} produced no response`);
    assert(response.status() === 200, `${route} status ${response.status()}`);
    await page.waitForTimeout(400);
    assert(
      pageErrors.length === 0,
      `${route} pageerrors:\n${pageErrors.join("\n")}`,
    );
    assert(
      consoleErrors.length === 0,
      `${route} console errors:\n${consoleErrors.join("\n")}`,
    );

    if (route === "/newsletter/2") {
      const html = await page.content();
      assert(html.includes("application/ld+json"), `${route} missing JSON-LD`);
      assert(html.includes("Article"), `${route} missing Article JSON-LD`);
      assert(!html.includes("(Draft)"), `${route} leaked Draft banner`);
      assert(!html.includes("Pre-Launch Draft"), `${route} leaked Pre-Launch Draft`);
      assert(!html.includes("—"), `${route} contains em dash`);
      assert(html.includes("hello@napleslist.com"), `${route} missing public contact`);
    }

    if (
      route === "/guides/impact-window-rebates-naples-florida" ||
      route === "/guides/5000-ac-rule-naples-florida"
    ) {
      const html = await page.content();
      assert(html.includes("FAQPage"), `${route} missing FAQPage JSON-LD`);
      assert(html.includes("BreadcrumbList"), `${route} missing BreadcrumbList JSON-LD`);
      assert(html.includes("Article"), `${route} missing Article JSON-LD`);
      assert(!html.includes("Pre-Launch Draft"), `${route} leaked Pre-Launch Draft`);
      assert(!html.includes("SEO & Archive Metadata"), `${route} leaked SEO metadata header`);
      assert(!html.includes("SEO and Archive Metadata"), `${route} leaked SEO metadata header`);
      assert(!html.includes("—"), `${route} contains em dash`);
      assert(html.includes("hello@napleslist.com"), `${route} missing public contact`);
    }

    console.log(`PASS ${route}`);
  }

  console.log("editorial batch 2 e2e passed");
} finally {
  await browser.close();
  if (child) {
    child.kill("SIGTERM");
  }
}
