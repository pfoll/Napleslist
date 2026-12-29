import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  assertNoRealUpstashInTests,
  getOpsStore,
  setOpsStoreForTests,
  type OpsStore,
} from "@/lib/ops-backend";
import { createMemoryOpsStore } from "@/lib/ops-backend-memory";
import {
  compressOpsPayload,
  decompressOpsPayload,
} from "@/lib/ops-backend-upstash";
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

function configuredMemoryStore(seed: Record<string, string> = {}): OpsStore {
  const inner = createMemoryOpsStore(seed);
  return {
    ...inner,
    id: "memory-test",
    isConfigured: () => true,
    availability: () => ({ configured: true, available: true }),
  };
}

describe("OpsStore backend seam", () => {
  it("keeps the Vercel Blob SDK import in one unused implementation file", () => {
    const libDir = join(process.cwd(), "src/lib");
    const hits = readdirSync(libDir)
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .filter((name) =>
        readFileSync(join(libDir, name), "utf8").includes('from "@vercel/blob"'),
      );
    assert.deepEqual(hits, ["ops-backend-vercel-blob.ts"]);
  });

  it("defaults to memory when Upstash env is absent", () => {
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    const store = getOpsStore();
    assert.equal(store.id, "memory");
    assert.equal(store.isConfigured(), false);
  });

  it("round-trips gzip/base64 payloads", () => {
    const text = JSON.stringify({ vendors: [{ id: "v1" }], decisions: [] });
    const encoded = compressOpsPayload(text);
    assert.notEqual(encoded, text);
    assert.equal(decompressOpsPayload(encoded), text);
  });

  it("reads and writes through an injected store without Blob", async () => {
    setOpsStoreForTests({
      id: "memory-test",
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
      async get(key) {
        if (key === "ops/napleslist-state.json") {
          return {
            kind: "ok",
            text: '{"vendors":[],"decisions":[]}',
            size: 30,
            revision: "rev-seed",
          };
        }
        return { kind: "missing" };
      },
      async mget(keys) {
        const results = await Promise.all(keys.map((key) => this.get(key)));
        return keys.map((key, index) => ({ key, result: results[index]! }));
      },
      async put(key, text) {
        assert.equal(key, "ops/napleslist-state.json");
        assert.match(text, /"v1"/);
      },
      async compareAndSet() {
        return { kind: "ok" as const, revision: "rev-next" };
      },
      async listPrefix() {
        return [];
      },
      async head() {
        return null;
      },
    });

    const read = await readPrivateBlobText("ops/napleslist-state.json");
    assert.equal(read.kind, "ok");

    await writePrivateBlobText(
      "ops/napleslist-state.json",
      '{"vendors":[{"id":"v1"}],"decisions":[]}',
    );
  });

  it("keeps fail-closed writes when the policy latch is down", async () => {
    setOpsStoreForTests(configuredMemoryStore());
    markStorageUnavailable("UpstashError");
    await assert.rejects(
      () => writePrivateBlobText("ops/napleslist-state.json", "{}"),
      StorageUnavailableError,
    );
    assert.equal(getStorageAvailability().available, false);
  });

  it("compareAndSet conflicts on stale revision in memory store", async () => {
    const store = createMemoryOpsStore({ "ops:v1:napleslist-state": "{}" });
    const first = await store.get("ops/napleslist-state.json");
    assert.equal(first.kind, "ok");
    const ok = await store.compareAndSet(
      "ops/napleslist-state.json",
      first.revision,
      '{"v":1}',
    );
    assert.equal(ok.kind, "ok");
    const conflict = await store.compareAndSet(
      "ops/napleslist-state.json",
      first.revision,
      '{"v":2}',
    );
    assert.equal(conflict.kind, "conflict");
  });

  it("refuses real Upstash hosts in tests without an explicit flag", () => {
    assert.throws(
      () =>
        assertNoRealUpstashInTests({
          KV_REST_API_URL: "https://us1-example.upstash.io",
        }),
      /Refusing to run tests/,
    );
    assert.doesNotThrow(() =>
      assertNoRealUpstashInTests({
        KV_REST_API_URL: "https://us1-example.upstash.io",
        NL_ALLOW_REAL_UPSTASH: "1",
      }),
    );
  });
});
