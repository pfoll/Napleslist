import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  getOpsStore,
  setOpsStoreForTests,
  type OpsStore,
} from "@/lib/ops-backend";
import {
  getStorageAvailability,
  markStorageUnavailable,
  readPrivateBlobText,
  resetBlobAccessForTests,
  writePrivateBlobText,
  StorageUnavailableError,
} from "@/lib/blob-access";

const originalEnv = { ...process.env };

afterEach(() => {
  resetBlobAccessForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

function memoryStore(seed: Record<string, string> = {}): OpsStore {
  const data = new Map(Object.entries(seed));
  return {
    id: "memory-test",
    isConfigured: () => true,
    availability: () => ({ configured: true, available: true }),
    async get(key) {
      const text = data.get(key);
      if (text == null) return { kind: "missing" };
      return { kind: "ok", text, size: Buffer.byteLength(text, "utf8") };
    },
    async put(key, text) {
      data.set(key, text);
    },
    async listPrefix(prefix) {
      return [...data.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([pathname, text]) => ({
          pathname,
          size: Buffer.byteLength(text, "utf8"),
        }));
    },
    async head(key) {
      const text = data.get(key);
      if (text == null) return null;
      return { pathname: key, size: Buffer.byteLength(text, "utf8") };
    },
  };
}

describe("OpsStore backend seam", () => {
  it("keeps the Vercel Blob SDK import in one implementation file", () => {
    const libDir = join(process.cwd(), "src/lib");
    const hits = readdirSync(libDir)
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .filter((name) =>
        readFileSync(join(libDir, name), "utf8").includes('from "@vercel/blob"'),
      );
    assert.deepEqual(hits, ["ops-backend-vercel-blob.ts"]);
  });

  it("defaults to the Vercel Blob implementation", () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    const store = getOpsStore();
    assert.equal(store.id, "vercel-blob");
    assert.equal(store.isConfigured(), true);
    assert.equal(store.availability().configured, true);
  });

  it("reads and writes through an injected store without Blob", async () => {
    const store = memoryStore({
      "ops/napleslist-state.json": '{"vendors":[],"decisions":[]}',
    });
    setOpsStoreForTests(store);

    const read = await readPrivateBlobText("ops/napleslist-state.json");
    assert.equal(read.kind, "ok");
    if (read.kind === "ok") {
      assert.equal(read.text, '{"vendors":[],"decisions":[]}');
    }

    await writePrivateBlobText(
      "ops/napleslist-state.json",
      '{"vendors":[{"id":"v1"}],"decisions":[]}',
    );
    const again = await store.get("ops/napleslist-state.json");
    assert.equal(again.kind, "ok");
    if (again.kind === "ok") {
      assert.match(again.text, /"v1"/);
    }
  });

  it("keeps fail-closed writes when the policy latch is down", async () => {
    setOpsStoreForTests(memoryStore());
    markStorageUnavailable("BlobStoreSuspendedError");
    await assert.rejects(
      () => writePrivateBlobText("ops/napleslist-state.json", "{}"),
      StorageUnavailableError,
    );
    assert.equal(getStorageAvailability().available, false);
  });
});
