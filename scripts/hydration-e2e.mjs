import { spawn } from "node:child_process";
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


const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const key = process.env.ADMIN_ACCESS_KEY ?? "studio-test-key-18";
const PASSES = Number(process.env.HYDRATION_PASSES ?? 10);

const routes = [
  "/admin/vendors",
  "/admin",
  "/admin/memory",
  "/admin/demand-radar",
  "/admin/relationships",
];

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

const HYDRATION_RE = /Hydration|#418|#423|#425|hydrat|did not match|Text content does not match/i;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function todayIsoNy() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function waitForServer(base, timeoutMs = 45000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(base + "/api/health", {
        headers: { cookie: `nl_studio=${key}` },
      });
      if (response.ok) return;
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
  const port = process.env.HYDRATION_E2E_PORT ?? "3028";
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

function hydrationNoise(messages) {
  return messages.filter((message) => HYDRATION_RE.test(message));
}

async function loadUnlocked(page, base, path) {
  await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
  const text = await page.locator("body").innerText();
  assert(!text.includes("Studio lock"), `${path} stayed locked during unlocked hydration check`);
  assert(!text.includes("Application error"), `${path} showed Application error`);
  return text;
}

async function openVendorDrawer(page) {
  const mobileOpen = page.locator(
    '[data-testid="vendor-card-list"] [data-testid="vendor-open-drawer"]',
  );
  const desktopOpen = page.locator(
    '[data-testid="vendor-table"] [data-testid="vendor-open-drawer"]',
  );
  // Prefer the visible tree (card list under 640px, table at sm+).
  const opener =
    (await mobileOpen.first().isVisible().catch(() => false))
      ? mobileOpen.first()
      : desktopOpen.first();
  assert((await opener.count()) === 1, "vendor drawer opener missing");
  await opener.click();
  await page.getByTestId("vendor-drawer").waitFor({ state: "visible", timeout: 15000 });
  await page.keyboard.press("Escape");
}

const { base, child } = await startUtcServer();
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const seedContext = await browser.newContext({
    timezoneId: "America/New_York",
    locale: "en-US",
  });
  await seedContext.addCookies([{ name: "nl_studio", value: key, url: base }]);
  const seedPage = await seedContext.newPage();
  const today = todayIsoNy();
  const dated = await seedPage.request.post(base + "/api/relationships", {
    headers: { "content-type": "application/json", "x-admin-key": key },
    data: {
      name: "Hydration Date Contact",
      org: "Hydration Calendar Check",
      role: "Local Connector",
      warmth: "Active",
      lastNote: "Calendar date hydration probe",
      lastTouchDate: "2026-12-28",
      nextFollowUpDate: "2026-12-28",
    },
  });
  assert(dated.ok(), `could not seed dated relationship: ${dated.status()}`);
  await seedContext.close();

  // Calendar sanity on relationships (desktop once).
  {
    const context = await browser.newContext({
      timezoneId: "America/New_York",
      locale: "en-US",
      viewport: { width: 1440, height: 900 },
    });
    await context.addCookies([{ name: "nl_studio", value: key, url: base }]);
    const page = await context.newPage();
    const pageErrors = [];
    const consoleMessages = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => consoleMessages.push(message.text()));
    const text = await loadUnlocked(page, base, "/admin/relationships");
    assert(pageErrors.length === 0, `relationships pageErrors:\n${pageErrors.join("\n")}`);
    assert(
      hydrationNoise([...pageErrors, ...consoleMessages]).length === 0,
      `relationships hydration noise:\n${hydrationNoise([...pageErrors, ...consoleMessages]).join("\n")}`,
    );
    assert(text.includes("Juan Delacruz"), "relationships page missing seed contact");
    assert(text.includes("Hydration Date Contact"), "relationships page missing dated contact");
    assert(
      text.includes("Last touch 2026-12-28"),
      "calendar last-touch date shifted or disappeared during hydration",
    );
    assert(
      text.includes("Follow-up 2026-12-28"),
      "calendar follow-up date shifted or disappeared during hydration",
    );
    const renderedToday = await page
      .getByTestId("relationships-today")
      .getAttribute("data-today");
    assert(
      renderedToday === today,
      `relationships today mismatch: rendered ${renderedToday}, expected ${today}`,
    );
    await context.close();
  }

  // 10x unlocked loads at mobile and desktop for every Studio route.
  // /admin/vendors also opens a vendor drawer on each pass.
  for (const viewport of viewports) {
    for (const path of routes) {
      for (let pass = 1; pass <= PASSES; pass++) {
        const context = await browser.newContext({
          timezoneId: "America/New_York",
          locale: "en-US",
          viewport: { width: viewport.width, height: viewport.height },
        });
        await context.addCookies([{ name: "nl_studio", value: key, url: base }]);
        const page = await context.newPage();
        const pageErrors = [];
        const consoleMessages = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));
        page.on("console", (message) => consoleMessages.push(message.text()));

        await loadUnlocked(page, base, path);
        if (path === "/admin/vendors") {
          await openVendorDrawer(page);
        }

        const noise = hydrationNoise([...pageErrors, ...consoleMessages]);
        assert(
          pageErrors.length === 0,
          `${viewport.name} ${path} pass ${pass}/${PASSES} pageErrors:\n${pageErrors.join("\n")}`,
        );
        assert(
          noise.length === 0,
          `${viewport.name} ${path} pass ${pass}/${PASSES} hydration:\n${noise.join("\n")}`,
        );
        await context.close();
      }
    }
  }

  console.log(
    `hydration e2e passed (${PASSES} passes x ${routes.length} routes x ${viewports.length} viewports)`,
  );
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
