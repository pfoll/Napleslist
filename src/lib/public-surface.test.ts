import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GET } from "../app/api/vendors/route";

describe("public admin exposure", () => {
  it("marks every admin page noindex, nofollow", () => {
    const layout = readFileSync(
      new URL("../app/admin/layout.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(layout.includes("index: false"), true);
    assert.equal(layout.includes("follow: false"), true);
  });

  it("keeps the public footer free of Studio and /admin links", () => {
    const footer = readFileSync(
      new URL("../components/site/SiteFooter.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(footer.includes("/admin"), false);
    assert.equal(footer.includes("Studio"), false);
  });
});

describe("public vendors API", () => {
  it("strips CRM fields and research notes for unauthenticated requests", async () => {
    const response = await GET(new Request("http://localhost/api/vendors"));
    const payload = (await response.json()) as { vendors: Array<Record<string, unknown>> };
    const blob = JSON.stringify(payload).toLowerCase();
    assert.ok(payload.vendors.length > 0);
    for (const vendor of payload.vendors) {
      assert.equal("pipelineStage" in vendor, false);
      assert.equal("mrr" in vendor, false);
      assert.equal("demandCategory" in vendor, false);
    }
    for (const needle of [
      "sunbiz",
      "yahoo local",
      "not independently verified",
      "demand radar",
      "mixed to poor",
      "public reviews are mixed",
      "luxury car mobile detailing",
    ]) {
      assert.equal(blob.includes(needle), false, needle);
    }
  });
});
