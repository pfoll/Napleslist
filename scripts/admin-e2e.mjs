import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const key = process.env.ADMIN_ACCESS_KEY ?? "studio-test-key-18";
const routes = ["/admin", "/admin/vendors", "/admin/demand-radar"];

function assertClean(label, errors, text) {
  const applicationError = text.includes("Application error");
  if (errors.length || applicationError) {
    throw new Error(
      `${label} failed\n${errors.join("\n")}\n${text.slice(0, 400)}`,
    );
  }
}

async function visit(browser, path, { cookie, staleStorage } = {}) {
  const context = await browser.newContext();
  if (cookie) {
    await context.addCookies([
      { name: "nl_studio", value: cookie, url: base },
    ]);
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  if (staleStorage) {
    await page.addInitScript(() => {
      localStorage.setItem("nl_studio", "stale-admin-key");
      localStorage.setItem("nl-admin-ui", "{not-json");
      localStorage.setItem("nl-exception-id", "ex-missing");
    });
  }
  await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
  const text = await page.locator("body").innerText();
  assertClean(`${path} cookie=${Boolean(cookie)} stale=${Boolean(staleStorage)}`, errors, text);
  await context.close();
  return text;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  for (const path of routes) {
    const locked = await visit(browser, path, { staleStorage: true });
    if (!locked.includes("Studio lock")) {
      throw new Error(`${path} did not show the Studio lock`);
    }
    const unlocked = await visit(browser, path, {
      cookie: key,
      staleStorage: true,
    });
    if (unlocked.includes("Studio lock") || unlocked.includes("Application error")) {
      throw new Error(`${path} did not open the unlocked Studio`);
    }
  }

  const context = await browser.newContext();
  await context.addCookies([{ name: "nl_studio", value: key, url: base }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(base + "/admin", { waitUntil: "networkidle", timeout: 45000 });
  const firstAction = page.locator("button").filter({ hasText: "P0" }).first();
  if (await firstAction.count()) {
    await firstAction.click();
  }
  await page.goto(base + "/admin/vendors", { waitUntil: "networkidle", timeout: 45000 });
  const receipt = page.getByTestId("roi-receipt-open").first();
  if (await receipt.count()) {
    await receipt.click();
    await page.getByTestId("roi-receipt-modal").waitFor();
    await page.getByRole("button", { name: "Close" }).click();
  }
  await page.goto(base + "/admin/demand-radar", { waitUntil: "networkidle", timeout: 45000 });
  const text = await page.locator("body").innerText();
  assertClean("unlocked studio click-through", errors, text);
  await context.close();
  console.log("admin e2e passed");
} finally {
  await browser.close();
}
