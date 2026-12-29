import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import {
  markStorageUnavailable,
  resetBlobAccessForTests,
} from "@/lib/blob-access";

const originalEnv = { ...process.env };
const routeUrl = pathToFileURL(
  join(process.cwd(), "src/app/api/admin/storage-health/route.ts"),
).href;

afterEach(() => {
  resetBlobAccessForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

describe("GET /api/admin/storage-health", () => {
  it("returns 401 when logged out", async () => {
    delete process.env.ADMIN_ACCESS_KEY;
    process.env.ADMIN_ACCESS_KEY = "test-admin-key";
    const { GET } = await import(routeUrl);
    const response = await GET(new Request("http://localhost/api/admin/storage-health"));
    assert.equal(response.status, 401);
  });

  it("reports unavailable without writing when the latch is down", async () => {
    process.env.ADMIN_ACCESS_KEY = "test-admin-key";
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    markStorageUnavailable("BlobStoreSuspendedError");
    const { GET } = await import(routeUrl);
    const response = await GET(
      new Request("http://localhost/api/admin/storage-health", {
        headers: { "x-admin-key": "test-admin-key" },
      }),
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      storageAvailable: boolean;
      state: string;
      lastErrorClass: string | null;
      keys: unknown[];
    };
    assert.equal(body.storageAvailable, false);
    assert.equal(body.state, "unavailable");
    assert.equal(body.lastErrorClass, "BlobStoreSuspendedError");
    assert.equal(body.keys.length, 5);
  });
});
