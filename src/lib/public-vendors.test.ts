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
import { setOpsStoreForTests, type OpsStore } from "@/lib/ops-backend";

const originalEnv = { ...process.env };

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

describe("public vendors use published seed with zero storage calls", () => {
  it("keeps the published seed catalog sanitized and non-empty", () => {
    const published = publishedSeedPublicVendors();
    assert.ok(published.length > 0);
    assert.equal(published.length, seedVendors.length);
    assert.equal(
      Object.prototype.hasOwnProperty.call(published[0], "researchNotes"),
      false,
    );
  });

  it("serves cached public helpers from seed while Studio store stays fail-closed", async () => {
    const store: OpsStore = {
      id: "memory-test",
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
      async get() {
        return {
          kind: "unavailable",
          errorClass: "UpstashError",
          message: "down",
        };
      },
      async mget(keys) {
        return keys.map((key) => ({
          key,
          result: {
            kind: "unavailable" as const,
            errorClass: "UpstashError",
            message: "down",
          },
        }));
      },
      async put() {
        throw new Error("no writes");
      },
      async compareAndSet() {
        return {
          kind: "unavailable" as const,
          errorClass: "UpstashError",
          message: "down",
        };
      },
      async listPrefix() {
        return [];
      },
      async head() {
        return null;
      },
    };
    setOpsStoreForTests(store);
    markStorageUnavailable("UpstashError");

    await assert.rejects(() => listVendors(), StorageUnavailableError);
    await assert.rejects(() => listPublicVendors(), StorageUnavailableError);

    const vendors = await getCachedPublicVendors();
    assert.ok(vendors.length > 0);
    const slug = vendors[0]?.slug;
    assert.ok(slug);
    const one = await getCachedPublicVendorBySlug(slug!);
    assert.equal(one?.slug, slug);
  });

  it("never imports the Studio store into public-vendors", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/public-vendors.ts"),
      "utf8",
    );
    assert.equal(source.includes('from "@/lib/store"'), false);
    assert.equal(source.includes("publishedSeedPublicVendors()"), true);
    assert.equal(source.includes("listPublicVendors"), false);
  });
});
