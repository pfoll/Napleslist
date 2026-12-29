/**
 * Suspended-Blob public fallback e2e.
 * Starts next start with a fake Blob token so get() fails, then asserts:
 * - `/` and `/services` still show published seed vendors
 * - a vendor slug page returns 200
 * - Studio still surfaces storage unavailable
 * - admin APIs return 503
 */
import { spawn } from "node:child_process";

const key = process.env.ADMIN_ACCESS_KEY ?? "studio-test-key-18";
const port = process.env.BLOB_SUSPENDED_E2E_PORT ?? "3041";
const base = `http://127.0.0.1:${port}`;
const sampleSlug = "vicky-cleaning";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForServer(timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(base + "/");
      if (response.ok) return;
    } catch {
      // booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${base}`);
}

function countVendorLinks(html) {
  const matches = html.match(/href="\/services\/(?!category\/)[^"]+"/g) ?? [];
  return new Set(matches).size;
}

const child = spawn(
  process.execPath,
  ["./node_modules/next/dist/bin/next", "start", "-p", String(port)],
  {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      ADMIN_ACCESS_KEY: key,
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_fake_suspended_store",
      BLOB_ALLOW_SEED_ON_MISSING: "0",
      VERCEL_ENV: "preview",
      NEXT_PUBLIC_VERCEL_ENV: "preview",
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
  await waitForServer();

  const home = await fetch(base + "/");
  const homeHtml = await home.text();
  assert(home.ok, `/ status ${home.status}`);
  assert(countVendorLinks(homeHtml) > 0, "/ rendered zero vendor links");

  const services = await fetch(base + "/services");
  const servicesHtml = await services.text();
  assert(services.ok, `/services status ${services.status}`);
  assert(
    countVendorLinks(servicesHtml) > 0,
    "/services rendered zero vendor links",
  );

  const profile = await fetch(base + `/services/${sampleSlug}`);
  assert(profile.status === 200, `vendor slug status ${profile.status}`);
  const profileHtml = await profile.text();
  assert(
    profileHtml.includes(sampleSlug) || profileHtml.length > 500,
    "vendor slug page looked empty",
  );

  const vendorsApi = await fetch(base + "/api/vendors", {
    headers: { cookie: `nl_studio=${key}` },
  });
  assert(vendorsApi.status === 503, `/api/vendors status ${vendorsApi.status}`);
  const vendorsBody = await vendorsApi.json();
  assert(vendorsBody.storageAvailable === false, "vendors API leaked data");
  assert(!("vendors" in vendorsBody), "vendors API returned a vendors payload");

  const health = await fetch(base + "/api/admin/storage-health", {
    headers: { "x-admin-key": key },
  });
  assert(health.status === 200, `storage-health status ${health.status}`);
  const healthBody = await health.json();
  assert(healthBody.storageAvailable === false, "storage-health still available");

  const admin = await fetch(base + "/admin", {
    headers: { cookie: `nl_studio=${key}` },
  });
  const adminHtml = await admin.text();
  assert(
    adminHtml.includes("Storage unavailable") ||
      adminHtml.includes("showing nothing rather than stale data"),
    "Studio did not surface storage unavailable",
  );

  console.log(
    JSON.stringify({
      ok: true,
      homeVendors: countVendorLinks(homeHtml),
      servicesVendors: countVendorLinks(servicesHtml),
      sampleSlug,
    }),
  );
} catch (error) {
  console.error(output);
  throw error;
} finally {
  child.kill("SIGTERM");
}
