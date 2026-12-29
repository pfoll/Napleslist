import { spawn } from "node:child_process";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const adminRoutes = [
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
  const port = process.env.REALTOR_CONCIERGE_E2E_PORT ?? "3036";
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

  // /with/demo
  pageErrors.length = 0;
  consoleErrors.length = 0;
  const demoResponse = await page.goto(base + "/with/demo", {
    waitUntil: "networkidle",
  });
  assert(demoResponse, "/with/demo produced no response");
  assert(demoResponse.status() === 200, `/with/demo status ${demoResponse.status()}`);
  await page.waitForTimeout(400);
  assert(pageErrors.length === 0, `/with/demo pageerrors:\n${pageErrors.join("\n")}`);
  assert(
    consoleErrors.length === 0,
    `/with/demo console errors:\n${consoleErrors.join("\n")}`,
  );

  const demoHtml = await page.content();
  assert(demoHtml.includes("Sample Naples Luxury Agent"), "/with/demo missing agent name");
  assert(demoHtml.includes("Naples Coastal Realty"), "/with/demo missing brokerage");
  assert(demoHtml.includes("Sample Preview"), "/with/demo missing Sample Preview badge");
  assert(
    demoHtml.includes("Prepared for your new Naples home · Powered by Naples List"),
    "/with/demo missing co-branding line",
  );
  assert(
    demoHtml.includes("New Naples homeowner vetted short list") ||
      demoHtml.includes("First 90 days"),
    "/with/demo missing First-90-Day shortlist",
  );
  assert(demoHtml.includes('name="email"'), "/with/demo missing newsletter email field");
  assert(
    demoHtml.includes("Print / Save Closing PDF"),
    "/with/demo missing Print / Save Closing PDF button",
  );
  assert(demoHtml.includes("(239) 276-6060"), "/with/demo missing Quo phone");
  assert(demoHtml.includes("tel:+12392766060"), "/with/demo missing Quo tel href");
  assert(demoHtml.includes("hello@napleslist.com"), "/with/demo missing public email");
  assert(
    /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex[^"']*nofollow/i.test(demoHtml) ||
      /<meta[^>]+content=["'][^"']*noindex[^"']*nofollow[^"']*["'][^>]+name=["']robots["']/i.test(
        demoHtml,
      ),
    "/with/demo missing noindex,nofollow robots meta",
  );
  assert(!demoHtml.includes("—"), "/with/demo contains em dash");

  // Unknown slug -> 404
  pageErrors.length = 0;
  consoleErrors.length = 0;
  const missingResponse = await page.goto(base + "/with/unknown-agent-404", {
    waitUntil: "domcontentloaded",
  });
  assert(missingResponse, "/with/unknown-agent-404 produced no response");
  assert(
    missingResponse.status() === 404,
    `/with/unknown-agent-404 status ${missingResponse.status()}`,
  );

  // Admin routes stay healthy
  for (const route of adminRoutes) {
    pageErrors.length = 0;
    consoleErrors.length = 0;
    const response = await page.goto(base + route, {
      waitUntil: "networkidle",
    });
    assert(response, `${route} produced no response`);
    assert(response.status() === 200, `${route} status ${response.status()}`);
    await page.waitForTimeout(300);
    assert(
      pageErrors.length === 0,
      `${route} pageerrors:\n${pageErrors.join("\n")}`,
    );
    assert(
      consoleErrors.length === 0,
      `${route} console errors:\n${consoleErrors.join("\n")}`,
    );
  }

  console.log("realtor-concierge-e2e: ok");
} finally {
  await browser.close();
  if (child) child.kill("SIGTERM");
}
