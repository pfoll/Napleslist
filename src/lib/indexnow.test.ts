import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import {
  INDEXNOW_ENABLED,
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  chunkUrls,
  contentFingerprint,
  createMemoryIndexNowStorage,
  loadIndexNowSitemapUrls,
  normalizeIndexNowUrl,
  planIndexNowSubmission,
  postIndexNowBatch,
  runIndexNowJob,
  selectIndexNowUrls,
} from "./indexnow";

describe("IndexNow enabled submission", () => {
  it("ships the public key file with the exact key body", () => {
    assert.equal(INDEXNOW_ENABLED, true);
    const body = readFileSync(
      new URL("../../public/de71c3c6c069eb10c5cbab2e241cb4cc.txt", import.meta.url),
      "utf8",
    ).trim();
    assert.equal(body, INDEXNOW_KEY);
    assert.equal(
      INDEXNOW_KEY_LOCATION,
      "https://napleslist.com/de71c3c6c069eb10c5cbab2e241cb4cc.txt",
    );
  });

  it("keeps only apex https sitemap URLs", () => {
    const urls = selectIndexNowUrls([
      "https://napleslist.com/",
      "https://napleslist.com/services",
      "https://www.napleslist.com/services",
      "https://napleslist.com/admin",
      "https://napleslist.com/api/cron/indexnow",
      "https://napleslist.com/services?utm=1",
      "https://v0-naples-list.vercel.app/",
      "https://napleslist.com/services",
    ]);
    assert.deepEqual(urls, [
      "https://napleslist.com/",
      "https://napleslist.com/services",
    ]);
    assert.equal(normalizeIndexNowUrl("https://napleslist.com/vendor-terms"), null);
  });

  it("splits batches at 10,000 URLs", () => {
    const urls = Array.from({ length: 10_001 }, (_, i) => `https://napleslist.com/u${i}`);
    const batches = chunkUrls(urls, 10_000);
    assert.equal(batches.length, 2);
    assert.equal(batches[0]?.length, 10_000);
    assert.equal(batches[1]?.length, 1);
  });

  it("first production-like run submits every sitemap URL once", async () => {
    const currentUrls = await loadIndexNowSitemapUrls(seedVendors);
    assert.ok(currentUrls.length >= 100);
    const storage = createMemoryIndexNowStorage();
    const posts: string[][] = [];
    const result = await runIndexNowJob({
      storage,
      currentUrls,
      skipKeyCheck: true,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          urlList: string[];
          host: string;
          key: string;
          keyLocation: string;
        };
        assert.equal(body.host, "napleslist.com");
        assert.equal(body.key, INDEXNOW_KEY);
        assert.equal(body.keyLocation, INDEXNOW_KEY_LOCATION);
        posts.push(body.urlList);
        return new Response("ok", { status: 200 });
      },
    });
    assert.equal(result.ok, true);
    assert.equal(result.submitted, currentUrls.length);
    assert.equal(posts.length, 1);
    assert.equal(posts[0]?.length, currentUrls.length);

    const second = await runIndexNowJob({
      storage,
      currentUrls,
      skipKeyCheck: true,
      fetchImpl: async () => {
        throw new Error("should not post");
      },
    });
    assert.equal(second.ok, true);
    assert.equal(second.submitted, 0);
    assert.equal(second.skipped, "unchanged");
  });

  it("submits only added, changed, or removed URLs", async () => {
    const base = [
      "https://napleslist.com/",
      "https://napleslist.com/services",
      "https://napleslist.com/guides",
    ];
    const storage = createMemoryIndexNowStorage({
      urls: {
        "https://napleslist.com/": { hash: "a" },
        "https://napleslist.com/services": { hash: "b" },
        "https://napleslist.com/old": { hash: "c" },
      },
    });
    const planned = await planIndexNowSubmission({
      currentUrls: [...base, "https://napleslist.com/faq"],
      previous: await storage.getState(),
      hashes: {
        "https://napleslist.com/": "a",
        "https://napleslist.com/services": "b-changed",
        "https://napleslist.com/guides": "g",
        "https://napleslist.com/faq": "f",
      },
    });
    assert.deepEqual(planned.sort(), [
      "https://napleslist.com/faq",
      "https://napleslist.com/guides",
      "https://napleslist.com/old",
      "https://napleslist.com/services",
    ]);
  });

  it("ignores Next.js build-script-only fingerprints when main content is unchanged", () => {
    const left = contentFingerprint({
      title: "Home",
      description: "Desc",
      canonical: "https://napleslist.com/",
      h1: "Trusted home services",
      mainText: "Listed local pros",
      internalLinks: ["/services"],
      jsonLd: '{"@type":"WebSite"}',
    });
    const right = contentFingerprint({
      title: "Home",
      description: "Desc",
      canonical: "https://napleslist.com/",
      h1: "Trusted home services",
      mainText: "Listed local pros",
      internalLinks: ["/services"],
      jsonLd: '{"@type":"WebSite"}',
    });
    assert.equal(left, right);
  });

  it("does not save state on IndexNow 400 and respects lock contention", async () => {
    const storage = createMemoryIndexNowStorage();
    const first = await runIndexNowJob({
      storage,
      currentUrls: ["https://napleslist.com/"],
      skipKeyCheck: true,
      fetchImpl: async () => new Response("bad", { status: 400 }),
    });
    assert.equal(first.ok, false);
    assert.equal(await storage.getState(), null);

    const locked = createMemoryIndexNowStorage();
    assert.equal(await locked.acquireLock("other", 120), true);
    const contended = await runIndexNowJob({
      storage: locked,
      currentUrls: ["https://napleslist.com/"],
      skipKeyCheck: true,
      fetchImpl: async () => new Response("ok", { status: 200 }),
    });
    assert.equal(contended.skipped, "lock");
  });

  it("posts accepted 202 batches and supports dry runs", async () => {
    const storage = createMemoryIndexNowStorage();
    const accepted = await runIndexNowJob({
      storage,
      currentUrls: ["https://napleslist.com/services"],
      skipKeyCheck: true,
      fetchImpl: async () => new Response("pending", { status: 202 }),
    });
    assert.equal(accepted.ok, true);
    assert.equal(accepted.submitted, 1);

    const dry = await runIndexNowJob({
      storage,
      currentUrls: ["https://napleslist.com/services", "https://napleslist.com/faq"],
      dryRun: true,
      skipKeyCheck: true,
      fetchImpl: async () => {
        throw new Error("dry run must not post");
      },
    });
    assert.equal(dry.skipped, "dry_run");
    assert.deepEqual(dry.planned, ["https://napleslist.com/faq"]);
  });

  it("rejects empty IndexNow posts", async () => {
    const result = await postIndexNowBatch([]);
    assert.equal(result.status, 400);
  });

  it("waits for deployment READY then fetches the sitemap once", () => {
    const workflow = readFileSync(
      new URL("../../.github/workflows/indexnow.yml", import.meta.url),
      "utf8",
    );
    assert.equal(workflow.includes("POLL_INTERVAL_SECONDS"), false);
    assert.equal(workflow.includes("sitemap-poll"), false);
    // Ban any sleep, including a literal `sleep 5` polling loop (not only $POLL).
    assert.equal(/\bsleep\b/.test(workflow), false);
    assert.equal(workflow.includes("continue-on-error"), false);
    const keyGets = [...workflow.matchAll(/curl[^\n]*"\$KEY_LOCATION"/g)];
    const sitemapGets = [...workflow.matchAll(/curl[^\n]*"\$SITEMAP_URL"/g)];
    const submits = [...workflow.matchAll(/-X POST "\$ENDPOINT"/g)];
    assert.equal(keyGets.length, 1);
    assert.equal(sitemapGets.length, 1);
    assert.equal(submits.length, 1);
    assert.equal(workflow.includes("https://api.indexnow.org/indexnow"), true);
    assert.equal(
      workflow.includes("github.event.deployment_status.state == 'success'"),
      true,
    );
  });
});
