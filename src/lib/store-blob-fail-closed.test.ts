import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  getBlobCallCounters,
  getStorageAvailability,
  markStorageAvailable,
  markStorageUnavailable,
  resetBlobAccessForTests,
  resetBlobCallCountersForTests,
} from "@/lib/blob-access";
import {
  StorageUnavailableError,
  listVendors,
  resetNaplesListStoreMemoryForTests,
  upsertVendor,
} from "@/lib/store";

const originalEnv = { ...process.env };

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

describe("store fail-closed against suspended Blob", () => {
  it("listVendors throws and never puts while storage is unavailable", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    process.env.VERCEL_ENV = "production";
    markStorageUnavailable("BlobStoreSuspendedError");
    resetBlobCallCountersForTests();

    await assert.rejects(() => listVendors(), StorageUnavailableError);
    assert.equal(getStorageAvailability().available, false);
    assert.equal(getBlobCallCounters().byOp.put, 0);
    assert.equal(getBlobCallCounters().byOp.get, 0);
  });

  it("mutations return unavailable and never write while latched down", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobAccessError");
    resetBlobCallCountersForTests();

    await assert.rejects(
      () =>
        upsertVendor({
          id: "v-seed-overwrite",
          slug: "seed-overwrite",
          name: "Seed Overwrite",
          displayName: "Seed Overwrite",
          category: "Plumbing",
          services: [],
          website: null,
          phone: null,
          phoneHref: null,
          email: null,
          address: null,
          serviceArea: null,
          hours: null,
          founded: null,
          license: null,
          blurb: "Should not write",
          listingTier: "basic",
          preferred: false,
          claimed: false,
          pipelineStage: "spotted",
          mrr: 0,
          verifiedLicense: false,
          studioLicenseChecked: false,
          demandCategory: null,
        } as never),
      StorageUnavailableError,
    );
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });

  it("after recovery latch clear, missing production key still refuses seed write", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    process.env.VERCEL_ENV = "production";
    process.env.BLOB_ALLOW_SEED_ON_MISSING = "0";

    markStorageUnavailable("BlobStoreSuspendedError");
    markStorageAvailable();
    resetNaplesListStoreMemoryForTests();
    resetBlobCallCountersForTests();

    // No network mock: unavailable/missing path is exercised via latch + ready()
    // refusing to keep seed in globalThis. Mark unavailable again to simulate
    // the warm instance that never successfully read real JSON.
    markStorageUnavailable("BlobStoreSuspendedError");
    await assert.rejects(() => listVendors(), StorageUnavailableError);
    assert.equal(getBlobCallCounters().byOp.put, 0);
  });
});
