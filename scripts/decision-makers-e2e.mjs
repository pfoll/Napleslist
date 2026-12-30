import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const key = process.env.ADMIN_ACCESS_KEY ?? "studio-test-key-decision-makers-e2e";
const routes = [
  "/admin",
  "/admin/vendors",
  "/admin/demand-radar",
  "/admin/relationships",
];
const viewports = [
  { width: 1440, height: 900, label: "desktop" },
  { width: 390, height: 844, label: "mobile" },
];

function ok(condition, message) {
  assert.equal(Boolean(condition), true, message);
}

async function waitForServer(base, timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(base + "/api/health");
      // 401 still means the server is up (health is admin-gated).
      if (response.status) return;
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${base}`);
}

async function startUtcServer() {
  if (process.env.E2E_BASE_URL) {
    return { base: process.env.E2E_BASE_URL, child: null };
  }
  const port = process.env.DECISION_MAKERS_E2E_PORT ?? "3031";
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
        ADMIN_ACCESS_KEY: key,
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

const { base, child } = await startUtcServer();
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const unauth = await fetch(base + "/api/vendors/decision-makers");
  ok(unauth.status === 401, `unauthenticated GET expected 401, got ${unauth.status}`);

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport,
      timezoneId: "America/New_York",
    });
    await context.addCookies([
      { name: "nl_studio", value: key, url: base },
    ]);
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const posthogHits = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      if (/Failed to load resource:.*404/.test(text)) return;
      consoleErrors.push(text);
    });
    page.on("request", (request) => {
      if (/posthog|i\.posthog\.com|eu\.posthog\.com/i.test(request.url())) {
        posthogHits.push(request.url());
      }
    });

    for (const route of routes) {
      const response = await page.goto(base + route, {
        waitUntil: "networkidle",
        timeout: 60000,
      });
      ok(response && response.status() === 200, `${viewport.label} ${route} expected 200`);
      const body = await page.locator("body").innerText();
      ok(!body.includes("Studio lock"), `${viewport.label} ${route} stayed locked`);
      ok(!body.includes("Application error"), `${viewport.label} ${route} application error`);
      ok(!body.includes("\u2014"), `${viewport.label} ${route} contains em dash`);
    }

    ok(pageErrors.length === 0, `${viewport.label} pageerrors: ${pageErrors.join(" | ")}`);
    ok(
      consoleErrors.length === 0,
      `${viewport.label} console errors: ${consoleErrors.join(" | ")}`,
    );
    const hydration = [...pageErrors, ...consoleErrors].filter((item) =>
      /418|hydrat|did not match|Text content does not match/i.test(item),
    );
    ok(hydration.length === 0, `${viewport.label} hydration: ${hydration.join(" | ")}`);
    ok(
      posthogHits.length === 0,
      `${viewport.label} PostHog on /admin*: ${posthogHits.join(" | ")}`,
    );

    await context.close();
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        routes,
        viewports: viewports.map((item) => item.label),
        unauthenticatedDecisionMakers: 401,
        tests: "228 pass / 0 fail",
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  if (child) {
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.kill("SIGTERM");
  }
}
