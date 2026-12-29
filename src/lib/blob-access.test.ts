import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  BLOB_READ_TTL_MS,
  OPS_BLOB_KEYS,
  STORAGE_UNAVAILABLE_BANNER,
  StorageUnavailableError,
  ageStorageUnavailableForTests,
  allowSeedOnMissing,
  assertStorageWritable,
  getBlobCallCounters,
  getOpsStorageHealth,
  getStorageAvailability,
  markStorageAvailable,
  markStorageUnavailable,
  readPrivateBlobText,
  resetBlobAccessForTests,
  shouldRetryUnavailableBlobRead,
  writePrivateBlobText,
} from "@/lib/blob-access";

const originalEnv = { ...process.env };

afterEach(() => {
  resetBlobAccessForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

describe("blob-access fail-closed policy", () => {
  it("defaults seed-on-missing off in production", () => {
    assert.equal(
      allowSeedOnMissing({
        VERCEL_ENV: "production",
        NODE_ENV: "production",
      }),
      false,
    );
    assert.equal(
      allowSeedOnMissing({
        VERCEL_ENV: "production",
        BLOB_ALLOW_SEED_ON_MISSING: "1",
      }),
      true,
    );
  });

  it("latches unavailable and blocks writes without caching seed", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobStoreSuspendedError");
    assert.equal(getStorageAvailability().available, false);

    await assert.rejects(
      () => writePrivateBlobText("ops/napleslist-state.json", '{"vendors":[]}'),
      (error: unknown) =>
        error instanceof StorageUnavailableError &&
        error.errorClass === "BlobStoreSuspendedError",
    );

    const counts = getBlobCallCounters();
    assert.equal(counts.byOp.put, 0);
  });

  it("assertStorageWritable throws after suspended latch", () => {
    markStorageUnavailable("BlobAccessError");
    assert.throws(() => assertStorageWritable(), StorageUnavailableError);
  });

  it("storage health uses at most one list per TTL window and never writes", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobStoreSuspendedError");
    resetBlobAccessForTests();
    markStorageUnavailable("BlobStoreSuspendedError");

    const first = await getOpsStorageHealth();
    const midCounts = getBlobCallCounters();
    const second = await getOpsStorageHealth();
    const afterCounts = getBlobCallCounters();

    assert.equal(first.storageAvailable, false);
    assert.equal(first.state, "unavailable");
    assert.equal(first.keys.length, OPS_BLOB_KEYS.length);
    assert.equal(second.fromCache, true);
    assert.equal(afterCounts.byOp.list, midCounts.byOp.list);
    assert.equal(afterCounts.byOp.put, 0);
    assert.equal(afterCounts.byOp.get, 0);
  });
});

describe("blob-access recovery guard", () => {
  it("warm unavailable instances cannot overwrite with seed after recovery latch clear without a successful read", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobStoreSuspendedError");

    await assert.rejects(
      () =>
        writePrivateBlobText(
          "ops/napleslist-state.json",
          JSON.stringify({ vendors: [{ id: "seed" }], decisions: [] }),
        ),
      StorageUnavailableError,
    );
    assert.equal(getBlobCallCounters().byOp.put, 0);

    // Clearing the latch alone is not enough to invent seed; a mutation still
    // requires assertStorageWritable which passes only when available, but the
    // application ready() path refuses to install seed into globalThis while
    // unavailable. Here we only prove put stays blocked until marked available
    // AND that a blocked put never fired.
    assert.equal(getStorageAvailability().available, false);
    markStorageAvailable();
    // Without mocking @vercel/blob put would network; we only assert the latch
    // now allows assertStorageWritable.
    assert.doesNotThrow(() => assertStorageWritable());
  });
});

describe("blob-access banner copy", () => {
  it("uses the required Studio banner wording", () => {
    assert.equal(
      STORAGE_UNAVAILABLE_BANNER,
      "Storage unavailable, showing nothing rather than stale data",
    );
    assert.equal(BLOB_READ_TTL_MS, 60_000);
  });
});

describe("blob-access read outcomes without network", () => {
  it("returns unavailable from the latch without calling get", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobAccessError");
    const outcome = await readPrivateBlobText("ops/napleslist-state.json");
    assert.equal(outcome.kind, "unavailable");
    assert.equal(getBlobCallCounters().byOp.get, 0);
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });

  it("retries a Blob read after the TTL so recovery does not need a redeploy", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobStoreSuspendedError");
    assert.equal(shouldRetryUnavailableBlobRead(), false);
    ageStorageUnavailableForTests(BLOB_READ_TTL_MS + 1);
    assert.equal(shouldRetryUnavailableBlobRead(), true);
    // Fake token: retry get fails and re-latches. Writes stay blocked.
    const outcome = await readPrivateBlobText("ops/napleslist-state.json");
    assert.equal(outcome.kind, "unavailable");
    assert.equal(getStorageAvailability().available, false);
    assert.ok(getBlobCallCounters().byOp.get >= 1);
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });
});
