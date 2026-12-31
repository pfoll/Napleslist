#!/usr/bin/env node
/**
 * Start local next start, run the rendered copy-rule crawl, then stop the server.
 * CI uses this after `npm run build`. Does not call production.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const port = process.env.RENDERED_COPY_PORT ?? "4317";
const base = `http://127.0.0.1:${port}`;
const nextBin = require.resolve("next/dist/bin/next");

const server = spawn(process.execPath, [nextBin, "start", "-p", port], {
  stdio: ["ignore", "pipe", "pipe"],
  env: process.env,
});

let output = "";
server.stdout.on("data", (chunk) => {
  output += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  output += chunk.toString();
});

function stop() {
  if (!server.killed) server.kill("SIGTERM");
}

async function waitForReady() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`next start exited before ready:\n${output}`);
    }
    try {
      const response = await fetch(`${base}/sitemap.xml`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`next start did not become ready:\n${output}`);
}

try {
  await waitForReady();
  const tsxCli = require.resolve("tsx/cli");
  const crawl = spawn(
    process.execPath,
    [tsxCli, "scripts/rendered-copy-rules-e2e.mjs"],
    {
      stdio: "inherit",
      env: { ...process.env, E2E_BASE_URL: base },
    },
  );
  const code = await new Promise((resolve) => {
    crawl.on("exit", (exitCode) => resolve(exitCode ?? 1));
  });
  stop();
  process.exit(code);
} catch (error) {
  stop();
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
