import { chromium } from "playwright";


function assertNoRealUpstashInTests() {
  if (process.env.NL_ALLOW_REAL_UPSTASH === "1") return;
  const url = process.env.KV_REST_API_URL ?? "";
  if (!url) return;
  let host = url;
  try { host = new URL(url).hostname; } catch {}
  if (/upstash\.(io|com)$/i.test(host) || host.endsWith(".kv.vercel-storage.com") || host.includes("upstash")) {
    throw new Error("Refusing to run e2e against real Upstash host. Unset KV_REST_API_URL or set NL_ALLOW_REAL_UPSTASH=1. Host=" + host);
  }
}
assertNoRealUpstashInTests();

function assertSafeTestCredentials() {
  if (process.env.NL_ALLOW_REAL_UPSTASH === "1") return;
  if (process.env.NODE_ENV !== "test" && process.env.E2E !== "1") return;
  const keys = ["KV_REST_API_URL", "KV_REST_API_TOKEN", "BLOB_READ_WRITE_TOKEN", "OPS_SYNC_SECRET"];
  const present = keys.filter((key) => Boolean(process.env[key]?.trim()));
  if (present.length) {
    throw new Error("Refusing to run e2e with storage/sync credentials set: " + present.join(", "));
  }
}
assertSafeTestCredentials();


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
    if (path === "/admin") {
      // Visible copy is "MRR" + "$0/yr run rate"; full "MRR Run Rate" lives on aria-label.
      if (!unlocked.includes("$0/yr") || !/run rate/i.test(unlocked)) {
        throw new Error("unlocked /admin did not show $0/yr run rate for paidVendors === 0");
      }
      if (!unlocked.includes("First goal: 1st paying customer")) {
        throw new Error("unlocked /admin is missing the first paying customer goal");
      }
      if (!unlocked.includes("0 / 1")) {
        throw new Error("unlocked /admin is missing 0 / 1 first-goal progress");
      }
      const runRateIndex = unlocked.indexOf("$0/yr");
      const yearGoalIndex = unlocked.indexOf("$104,000/yr");
      if (yearGoalIndex !== -1 && yearGoalIndex < runRateIndex) {
        throw new Error("unlocked /admin led with $104,000/yr while paidVendors === 0");
      }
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
  const zeroTile = await page.getByTestId("mrr-run-rate-tile").innerText();
  if (!zeroTile.includes("$0/yr") || !zeroTile.includes("First goal: 1st paying customer") || !zeroTile.includes("0 / 1")) {
    throw new Error(`paidVendors === 0 tile mismatch:\n${zeroTile}`);
  }
  if (zeroTile.includes("$104,000/yr")) {
    throw new Error("paidVendors === 0 tile led with or showed $104,000/yr");
  }

  const vendorsResponse = await page.request.get(base + "/api/vendors", {
    headers: { "x-admin-key": key },
  });
  const vendorsPayload = await vendorsResponse.json();
  const firstVendor = vendorsPayload.vendors?.[0];
  if (!firstVendor?.id) {
    throw new Error("could not load a vendor to simulate the first paying customer");
  }
  // After Stripe-ledger cutover, vendor.mrr patches must NOT move headline MRR.
  // Paying accounts come only from active Stripe subscription records.
  const patchResponse = await page.request.patch(base + "/api/vendors", {
    headers: { "x-admin-key": key, "content-type": "application/json" },
    data: { id: firstVendor.id, patch: { mrr: 99, listingTier: "preferred", preferred: true } },
  });
  if (!patchResponse.ok()) {
    throw new Error(`could not set first vendor MRR: ${patchResponse.status()}`);
  }
  await page.goto(base + "/admin", { waitUntil: "networkidle", timeout: 45000 });
  const paidTile = await page.getByTestId("mrr-run-rate-tile").innerText();
  if (!paidTile.includes("$0/yr") || !paidTile.includes("First goal: 1st paying customer") || !paidTile.includes("0 / 1")) {
    throw new Error(`vendor.mrr patch must not inflate Stripe MRR tile:\n${paidTile}`);
  }
  await page.request.patch(base + "/api/vendors", {
    headers: { "x-admin-key": key, "content-type": "application/json" },
    data: { id: firstVendor.id, patch: { mrr: firstVendor.mrr ?? 0, listingTier: firstVendor.listingTier, preferred: firstVendor.preferred } },
  });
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
