#!/usr/bin/env node
/**
 * Unit / prebuild test runner.
 *
 * Vercel Production builds inject KV_*, BLOB_*, OPS_SYNC_SECRET, and CRON_SECRET
 * into the build environment. Preview does not. That made `npm test` / `prebuild`
 * select the Upstash OpsStore on Production and throw StorageUnavailableError
 * (or worse, talk to real Redis) while Preview stayed green.
 *
 * This wrapper strips durable storage/secret env vars, forces NODE_ENV=test, and
 * then runs tsx's test runner so every suite uses the in-memory OpsStore.
 *
 * When no file paths are passed, it discovers every *.test.ts file under the
 * repo (excluding node_modules) so new suites are included automatically.
 */
import { spawn } from "node:child_process";
import { globSync } from "node:fs";
import { createRequire } from "node:module";

const STRIP_KEYS = [
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "BLOB_READ_WRITE_TOKEN",
  "OPS_SYNC_SECRET",
  "CRON_SECRET",
];

for (const key of STRIP_KEYS) {
  delete process.env[key];
}

process.env.NODE_ENV = "test";
// Never inherit a forced-unavailable seam from the parent shell into the suite.
delete process.env.OPS_STORE_FORCE_UNAVAILABLE;
delete process.env.OPS_STORE_FORCE_UNAVAILABLE_CLASS;

const require = createRequire(import.meta.url);
const tsxCli = require.resolve("tsx/cli");
const rawArgs = process.argv.slice(2);

const flagArgs = [];
const fileArgs = [];
for (const arg of rawArgs) {
  if (arg.startsWith("-")) {
    flagArgs.push(arg);
  } else {
    fileArgs.push(arg);
  }
}

const discovered =
  fileArgs.length > 0
    ? fileArgs
    : globSync("**/*.test.ts", {
        exclude: (path) => path.split(/[\\/]/).includes("node_modules"),
      }).sort();

if (discovered.length === 0) {
  console.error("run-tests.mjs: no test files matched.");
  process.exit(2);
}

const child = spawn(
  process.execPath,
  [tsxCli, "--test", ...flagArgs, ...discovered],
  {
    stdio: "inherit",
    env: process.env,
  },
);

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
