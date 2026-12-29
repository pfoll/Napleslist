import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { seedVendors } from "@/data/vendors";
import {
  markStorageUnavailable,
  resetBlobAccessForTests,
} from "@/lib/blob-access";
import {
  getCachedPublicVendorBySlug,
  getCachedPublicVendors,
  publishedSeedPublicVendors,
} from "@/lib/public-vendors";
import {
  StorageUnavailableError,
  listPublicVendors,
  listVendors,
  resetNaplesListStoreMemoryForTests,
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

describe("public vendor fallback while Blob is suspended", () => {
  it("keeps the published seed catalog sanitized and non-empty", () => {
    const published = publishedSeedPublicVendors();
    assert.ok(published.length > 0);
    assert.equal(published.length, seedVendors.length);
    assert.equal(
      Object.prototype.hasOwnProperty.call(published[0], "researchNotes"),
      false,
    );
  });

  it("strict store public reads throw; cached public helpers fall back outside cache", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    process.env.VERCEL_ENV = "production";
    markStorageUnavailable("BlobStoreSuspendedError");

    await assert.rejects(() => listVendors(), StorageUnavailableError);
    await assert.rejects(() => listPublicVendors(), StorageUnavailableError);

    const vendors = await getCachedPublicVendors();
    assert.ok(vendors.length > 0);
    const slug = vendors[0]?.slug;
    assert.ok(slug);
    const one = await getCachedPublicVendorBySlug(slug!);
    assert.equal(one?.slug, slug);
  });

  it("does not store the public fallback inside the cached loader", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/public-vendors.ts"),
      "utf8",
    );
    assert.equal(source.includes("listPublicVendors()"), true);
    assert.equal(source.includes("publishedSeedPublicVendors()"), true);
    const cacheBlock = source.slice(
      source.indexOf("async function withNextDataCache"),
      source.indexOf("export async function getCachedPublicVendors"),
    );
    assert.equal(cacheBlock.includes("publishedSeedPublicVendors"), false);
    const getter = source.slice(source.indexOf("export async function getCachedPublicVendors"));
    assert.equal(getter.includes("publishedSeedPublicVendors()"), true);
  });
});
