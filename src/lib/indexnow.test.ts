import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  INDEXNOW_ENABLED,
  isIndexNowConfigured,
  readIndexNowKey,
  submitIndexNowUrls,
} from "./indexnow";

describe("IndexNow gated prep", () => {
  it("stays disabled without a key file or env key", async () => {
    assert.equal(INDEXNOW_ENABLED, false);
    assert.equal(readIndexNowKey({}), "");
    assert.equal(isIndexNowConfigured({ INDEXNOW_API_KEY: "secret" }), false);

    let called = false;
    const result = await submitIndexNowUrls(["https://napleslist.com/"], {
      key: "secret",
      fetchImpl: async () => {
        called = true;
        return new Response("ok", { status: 200 });
      },
    });

    assert.deepEqual(result, { ok: false, reason: "disabled" });
    assert.equal(called, false);
  });
});
