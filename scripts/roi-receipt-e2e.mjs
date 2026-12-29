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
  const port = process.env.ROI_E2E_PORT ?? "3033";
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
    viewport: { width: 1280, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto(base + "/admin/vendors", { waitUntil: "networkidle", timeout: 45000 });
  let body = await page.locator("body").innerText();
  assert(!body.includes("Studio lock"), "Studio should be unlocked for ROI receipt QA");
  assert(!body.includes("Application error"), "/admin/vendors showed Application error");

  await page.getByTestId("roi-receipt-open").first().click();
  const drawer = page.getByTestId("roi-receipt-drawer");
  await drawer.waitFor({ state: "visible", timeout: 15000 });
  const receiptText = await drawer.innerText();
  for (const snippet of [
    "Monthly Vendor ROI Receipt",
    "Observed",
    "Modeled",
    "Calculated",
    "Profile Views",
    "Phone Calls",
    "Website Clicks",
    "Homeowner Quote Requests",
    "Total High-Intent Actions",
    "Draft Monthly ROI Receipt in HEY",
    "Copy Receipt Text",
    "Print View",
  ]) {
    assert(receiptText.includes(snippet), `ROI receipt missing: ${snippet}`);
  }
  assert(
    receiptText.includes("Live tracking has not recorded") ||
      receiptText.includes("high-intent action"),
    "ROI receipt missing honest zero-activity note or live modeled math",
  );
  assert(!receiptText.includes("Application error"), "ROI receipt drawer showed Application error");
  assert(!receiptText.includes("\u2014"), "ROI receipt drawer contains an em dash");

  await page.getByTestId("roi-receipt-print").click();
  await page.getByTestId("roi-receipt-print-preview").waitFor({
    state: "visible",
    timeout: 10000,
  });

  await page.getByTestId("roi-receipt-copy").click();
  await page.getByTestId("roi-receipt-copy").waitFor({ timeout: 5000 });
  const copyLabel = await page.getByTestId("roi-receipt-copy").innerText();
  assert(copyLabel.includes("Copied") || copyLabel.includes("Copy Receipt Text"), "copy button missing");

  await page.getByTestId("roi-receipt-close").click();
  await drawer.waitFor({ state: "hidden", timeout: 10000 });

  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "closing the ROI receipt showed Application error");
  assert(pageErrors.length === 0, `pageErrors:\n${pageErrors.join("\n")}`);
  assert(consoleErrors.length === 0, `consoleErrors:\n${consoleErrors.join("\n")}`);
  console.log("roi receipt e2e passed");
  await context.close();
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
