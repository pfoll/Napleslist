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
  const port = process.env.WELCOME_E2E_PORT ?? "3049";
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ["./node_modules/next/dist/bin/next", "start", "-p", String(port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        TZ: "UTC",
        PORT: String(port),
        RESEND_API_KEY: "",
      },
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
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return { pageErrors, consoleErrors };
}

const { base, child } = await startUtcServer();
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const hero = await fetch(base + "/images/newsletter-welcome-hero.jpg");
  assert(hero.status === 200, `hero image status ${hero.status}`);
  const contentType = hero.headers.get("content-type") ?? "";
  assert(
    contentType.includes("image/jpeg"),
    `hero image content-type ${contentType}`,
  );
  const heroBytes = Buffer.from(await hero.arrayBuffer());
  assert(heroBytes.length > 0, "hero image was empty");
  assert(heroBytes[0] === 0xff && heroBytes[1] === 0xd8, "hero image was not JPEG");

  const context = await browser.newContext({
    timezoneId: "America/New_York",
    viewport: { width: 1280, height: 900 },
  });

  for (const path of [
    "/newsletter",
    "/admin",
    "/admin/vendors",
    "/admin/demand-radar",
    "/admin/relationships",
  ]) {
    const page = await context.newPage();
    const collectors = attachCollectors(page);
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
    const text = await page.locator("body").innerText();
    assert(!text.includes("Application error"), `${path} showed Application error`);
    if (path.startsWith("/admin")) {
      assert(!text.includes("Studio lock"), `${path} stayed locked`);
    }
    assert(
      collectors.pageErrors.length === 0,
      `${path} pageErrors:\n${collectors.pageErrors.join("\n")}`,
    );
    assert(
      collectors.consoleErrors.length === 0,
      `${path} consoleErrors:\n${collectors.consoleErrors.join("\n")}`,
    );
    await page.close();
  }

  await context.close();
  console.log("welcome email e2e passed");
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
