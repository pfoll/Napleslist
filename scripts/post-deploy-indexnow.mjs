#!/usr/bin/env node
/**
 * Post-deploy IndexNow hook point.
 *
 * Gated off until INDEXNOW_ENABLED is flipped in src/lib/indexnow.ts and
 * INDEXNOW_API_KEY is provided. Safe to call from Vercel deploy hooks today:
 * it exits 0 with a disabled notice and never submits.
 *
 * Usage (once enabled):
 *   node scripts/post-deploy-indexnow.mjs https://napleslist.com/ https://napleslist.com/services
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

async function main() {
  // Dynamic import via tsx path is unavailable in plain node; keep this script
  // as a no-op gate that mirrors src/lib/indexnow.ts constants.
  const INDEXNOW_ENABLED = false;
  const urls = process.argv.slice(2).filter(Boolean);

  if (!INDEXNOW_ENABLED) {
    console.log(
      JSON.stringify({
        ok: false,
        reason: "disabled",
        message:
          "IndexNow post-deploy hook is gated off. Waiting on SEO & AI Search key handoff.",
        urlsQueued: urls.length,
      }),
    );
    process.exit(0);
  }

  // Reachable only after the module is enabled and wired with a key.
  const { submitIndexNowUrls } = require("../src/lib/indexnow.ts");
  const result = await submitIndexNowUrls(urls);
  console.log(JSON.stringify(result));
  process.exit(result.ok ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
