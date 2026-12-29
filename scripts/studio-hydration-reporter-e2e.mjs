/**
 * Forced-mismatch E2E for the Studio pre-hydration error reporter.
 * Starts next start with NL_STUDIO_FORCE_HYDRATION_MISMATCH=1 (blocked on
 * VERCEL_ENV=production) and asserts /admin + /admin/vendors POST a report
 * with a component stack. Public pages must not include the early script.
 */
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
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
const artifactDir = "/opt/cursor/artifacts";
mkdirSync(artifactDir, { recursive: true });

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForServer(base, timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(base + "/api/health", {
        headers: { cookie: `nl_studio=${key}` },
      });
      if (response.ok) return;
    } catch {
      // booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${base}`);
}

async function startProbeServer() {
  // Always boot a dedicated probe server with the force-mismatch flag.
  // Do not reuse E2E_BASE_URL: that server usually lacks the inject env.
  const port = process.env.HYDRATION_REPORTER_E2E_PORT ?? "3031";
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
        NL_STUDIO_FORCE_HYDRATION_MISMATCH: "1",
        // Never inherit a production Vercel env into the local probe server.
        ...(process.env.VERCEL_ENV === "production" ? { VERCEL_ENV: "preview" } : {}),
        ...(process.env.NEXT_PUBLIC_VERCEL_ENV === "production"
          ? { NEXT_PUBLIC_VERCEL_ENV: "preview" }
          : {}),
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

async function collectReport(page, base, path) {
  const reports = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/api/admin/client-errors")) {
      const raw = request.postData();
      try {
        reports.push(JSON.parse(raw || "{}"));
      } catch {
        reports.push({ raw });
      }
    }
  });

  const responsePromise = page.waitForResponse(
    (res) =>
      res.url().includes("/api/admin/client-errors") &&
      res.request().method() === "POST",
    { timeout: 15000 },
  );

  await page.goto(base + path, { waitUntil: "networkidle", timeout: 60000 });
  const response = await responsePromise;
  assert(response.ok(), `${path} client-errors POST status ${response.status()}`);
  await page.waitForTimeout(300);

  assert(reports.length >= 1, `${path} expected at least one client-errors POST`);
  const payload = reports[0];
  assert(payload.source === "studio-client", `${path} bad source: ${payload.source}`);
  assert(
    /#418|hydrat|did not match|Text content does not match|Minified React error/i.test(
      payload.message || "",
    ),
    `${path} message not hydration-like: ${payload.message}`,
  );
  assert(
    typeof payload.componentStack === "string" && payload.componentStack.length > 0,
    `${path} missing component stack: ${JSON.stringify(payload.componentStack)}`,
  );
  assert(payload.url && payload.url.includes(path), `${path} url mismatch: ${payload.url}`);
  return { payload, reports };
}

async function assertScriptPresence(base) {
  const publicPaths = ["/", "/services", "/newsletter"];
  for (const path of publicPaths) {
    const res = await fetch(base + path);
    const html = await res.text();
    assert(
      !html.includes("__nlStudioErrorQueue"),
      `public ${path} must not include early Studio error script`,
    );
    assert(
      !html.includes("nl-studio-early-error-capture"),
      `public ${path} must not include early Studio script id`,
    );
  }

  const admin = await fetch(base + "/admin", {
    headers: { cookie: `nl_studio=${key}` },
  });
  const adminHtml = await admin.text();
  assert(
    adminHtml.includes("__nlStudioErrorQueue"),
    "unlocked /admin HTML must include early Studio error queue script",
  );
  assert(
    adminHtml.includes("nl-studio-early-error-capture"),
    "unlocked /admin HTML must include early Studio script id",
  );
}

const { base, child } = await startProbeServer();
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const evidence = { routes: {} };

try {
  await assertScriptPresence(base);

  for (const path of ["/admin", "/admin/vendors"]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "en-US",
      timezoneId: "America/New_York",
    });
    await context.addCookies([{ name: "nl_studio", value: key, url: base }]);
    const page = await context.newPage();
    const { payload, reports } = await collectReport(page, base, path);
    evidence.routes[path] = {
      reportCount: reports.length,
      payload: {
        source: payload.source,
        kind: payload.kind,
        message: payload.message,
        componentStack: payload.componentStack,
        url: payload.url,
        viewport: payload.viewport,
        timezone: payload.timezone,
        locale: payload.locale,
        reportedAt: payload.reportedAt,
      },
    };
    await context.close();
  }

  const evidencePath = `${artifactDir}/studio_hydration_reporter_e2e_payloads.json`;
  writeFileSync(evidencePath, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ ok: true, evidencePath, evidence }, null, 2));
} finally {
  await browser.close();
  if (child) child.kill("SIGTERM");
}
