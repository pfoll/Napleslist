import { spawn } from "node:child_process";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const routes = [
  "/admin/relationships",
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
];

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
  return messages.filter((message) =>
    /418|hydrat|did not match|Text content does not match/i.test(message),
  );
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
  });
  const seedPage = await seedContext.newPage();
  const today = todayIsoNy();
  const dated = await seedPage.request.post(base + "/api/relationships", {
    headers: { "content-type": "application/json" },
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

  for (const path of routes) {
    const context = await browser.newContext({
      timezoneId: "America/New_York",
      viewport: { width: 1280, height: 900 },
    });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const consoleWarnings = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
      if (message.type() === "warning") consoleWarnings.push(message.text());
    });
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
    const text = await page.locator("body").innerText();
    assert(!text.includes("Studio lock"), `${path} stayed locked during unlocked hydration check`);
    assert(!text.includes("Application error"), `${path} showed Application error`);
    assert(pageErrors.length === 0, `${path} pageErrors:\n${pageErrors.join("\n")}`);
    assert(
      consoleErrors.length === 0,
      `${path} consoleErrors:\n${consoleErrors.join("\n")}`,
    );
    const hydration = hydrationNoise([...pageErrors, ...consoleErrors, ...consoleWarnings]);
    assert(hydration.length === 0, `${path} hydration warnings:\n${hydration.join("\n")}`);

    if (path === "/admin/relationships") {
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
    }
    await context.close();
  }
  console.log("hydration e2e passed");
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
