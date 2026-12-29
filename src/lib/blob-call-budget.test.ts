import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  BLOB_READ_TTL_MS,
  getBlobCallCounters,
  readPrivateBlobText,
  resetBlobAccessForTests,
  resetBlobCallCountersForTests,
  seedBlobTextCacheForTests,
} from "@/lib/blob-access";

afterEach(() => {
  resetBlobAccessForTests();
  delete process.env.OPS_STORE_FORCE_UNAVAILABLE;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
});

describe("Blob call budgets", () => {
  it("cache hit does 0 Blob gets for a public-style read within the TTL window", async () => {
    process.env.OPS_STORE_FORCE_UNAVAILABLE = "1";
    seedBlobTextCacheForTests(
      "ops/napleslist-state.json",
      JSON.stringify({ vendors: [], exceptions: [], decisions: [] }),
      BLOB_READ_TTL_MS,
    );
    resetBlobCallCountersForTests();

    const first = await readPrivateBlobText("ops/napleslist-state.json");
    const second = await readPrivateBlobText("ops/napleslist-state.json");
    assert.equal(first.kind, "ok");
    assert.equal(second.kind, "ok");
    if (first.kind === "ok") assert.equal(first.fromCache, true);
    if (second.kind === "ok") assert.equal(second.fromCache, true);
    assert.equal(getBlobCallCounters().byOp.get, 0);
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });

  it("Studio-style repeated reads stay at 0 origin gets per resource inside TTL", async () => {
    process.env.OPS_STORE_FORCE_UNAVAILABLE = "1";
    for (const key of [
      "ops/napleslist-state.json",
      "ops/vendor-decision-makers.json",
      "ops/demand-radar.json",
      "ops/relationships.json",
      "ops/launch-readiness.json",
    ]) {
      seedBlobTextCacheForTests(key, "{}", BLOB_READ_TTL_MS);
    }
    resetBlobCallCountersForTests();

    for (const key of [
      "ops/napleslist-state.json",
      "ops/vendor-decision-makers.json",
      "ops/demand-radar.json",
      "ops/relationships.json",
      "ops/launch-readiness.json",
    ]) {
      const once = await readPrivateBlobText(key);
      const twice = await readPrivateBlobText(key);
      assert.equal(once.kind, "ok");
      assert.equal(twice.kind, "ok");
    }

    assert.equal(getBlobCallCounters().byOp.get, 0);
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });
});
