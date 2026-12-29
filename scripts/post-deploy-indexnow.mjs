#!/usr/bin/env node
/**
 * Local/manual IndexNow helper. Production submissions run from
 * `.github/workflows/indexnow.yml` (deployment_status + daily cron) and
 * `/api/cron/indexnow` (Vercel Hobby daily cron). This script stays a
 * no-network dry helper unless INDEXNOW_FORCE=1.
 */

const KEY = "de71c3c6c069eb10c5cbab2e241cb4cc";

async function main() {
  const urls = process.argv.slice(2).filter(Boolean);
  if (process.env.INDEXNOW_FORCE !== "1") {
    console.log(
      JSON.stringify({
        ok: true,
        skipped: "manual_helper",
        message:
          "Use the GitHub Actions IndexNow workflow or /api/cron/indexnow in production.",
        key: KEY,
        urlsQueued: urls.length,
      }),
    );
    process.exit(0);
  }

  const payload = {
    host: "napleslist.com",
    key: KEY,
    keyLocation: `https://napleslist.com/${KEY}.txt`,
    urlList: urls,
  };
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  console.log(
    JSON.stringify({
      ok: response.ok,
      status: response.status,
      body: await response.text(),
    }),
  );
  process.exit(response.ok ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
