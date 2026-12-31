import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { PATCH, POST } from "@/app/api/vendors/route";
import { getVendorBySlug, resetNaplesListStoreMemoryForTests } from "@/lib/store";
import { resetBlobAccessForTests } from "@/lib/blob-access";

const ADMIN_KEY = "studio-test-key-dm-persist";
const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;

function adminPost(body: unknown) {
  return POST(
    new Request("http://localhost/api/vendors", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-admin-key": ADMIN_KEY,
      },
      body: JSON.stringify(body),
    }),
  );
}

function adminPatch(id: string, patch: Record<string, unknown>) {
  return PATCH(
    new Request("http://localhost/api/vendors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-admin-key": ADMIN_KEY,
      },
      body: JSON.stringify({ id, patch }),
    }),
  );
}

async function seedVendorId() {
  const response = await adminPost(vendorBody());
  assert.equal(response.status, 200);
  const saved = await getVendorBySlug("dm-persist-fixture");
  assert.ok(saved?.id);
  return saved.id;
}

function vendorBody(overrides: Record<string, unknown> = {}) {
  return {
    slug: "dm-persist-fixture",
    name: "DM Persist Fixture",
    displayName: "DM Persist Fixture",
    category: "HVAC",
    services: [],
    blurb: "Fixture vendor for decision maker persistence.",
    ...overrides,
  };
}

beforeEach(() => {
  process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
});

afterEach(() => {
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
});

describe("vendor decision maker persistence", () => {
  it("persists decisionMaker fields from vendors POST", async () => {
    const response = await adminPost(
      vendorBody({
        decisionMakerName: "Alex Rivera",
        decisionMakerTitle: "Owner",
        decisionMakerEmail: "alex@example.com",
        decisionMakerPhone: "(239) 555-0199",
      }),
    );
    assert.equal(response.status, 200);
    const saved = await getVendorBySlug("dm-persist-fixture");
    assert.equal(saved?.decisionMakerName, "Alex Rivera");
    assert.equal(saved?.decisionMakerTitle, "Owner");
    assert.equal(saved?.decisionMakerEmail, "alex@example.com");
    assert.equal(saved?.decisionMakerPhone, "(239) 555-0199");
  });

  it("rejects decisionMaker fields longer than 160 characters", async () => {
    // Format-valid long values so only the length cap can reject them.
    const overLimit = {
      decisionMakerName: "n".repeat(161),
      decisionMakerTitle: "t".repeat(161),
      decisionMakerEmail: `${"a".repeat(150)}@example.com`,
      decisionMakerPhone: "2".repeat(161),
    };
    for (const [field, value] of Object.entries(overLimit)) {
      const response = await adminPost(vendorBody({ [field]: value }));
      assert.equal(response.status, 400, field);
    }
  });

  it("rejects a malformed decision maker email", async () => {
    const response = await adminPost(
      vendorBody({ decisionMakerEmail: "alex@" }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /valid email/i);
  });

  it("rejects a malformed decision maker phone", async () => {
    const response = await adminPost(
      vendorBody({ decisionMakerPhone: "123" }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /phone number/i);
  });

  it("rejects a malformed decision maker email on PATCH", async () => {
    const id = await seedVendorId();
    const response = await adminPatch(id, { decisionMakerEmail: "alex@" });
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.equal(
      payload.error,
      "Decision maker email needs a valid email address",
    );
  });

  it("rejects a malformed decision maker phone on PATCH", async () => {
    const id = await seedVendorId();
    const response = await adminPatch(id, { decisionMakerPhone: "123" });
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.equal(payload.error, "Decision maker phone needs a phone number");
  });
});
