import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { PATCH as relationshipsPatch, POST as relationshipsPost } from "@/app/api/relationships/route";
import { POST as followUpsPost } from "@/app/api/admin/follow-ups/route";
import { resetBlobAccessForTests } from "@/lib/blob-access";
import { createMemoryOpsStore } from "@/lib/ops-backend-memory";
import { setOpsStoreForTests, type OpsStore } from "@/lib/ops-backend";
import {
  RELATIONSHIPS_BLOB_PATH,
  RelationshipsCompareAndSetConflictError,
  parseRelationshipsState,
  resetRelationshipsMemoryForTests,
  updateRelationship,
  type RelationshipContact,
  type RelationshipsState,
} from "@/lib/relationships";

const ADMIN_KEY = "studio-test-key-relationships-cas";
const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;

const CONTACT_A: RelationshipContact = {
  id: "rel-writer-a",
  name: "Writer A",
  org: "Writer A Org",
  role: "Founder / Owner",
  warmth: "Warm",
  lastNote: "Original A",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const CONTACT_B: RelationshipContact = {
  id: "rel-writer-b",
  name: "Writer B",
  org: "Writer B Org",
  role: "HOA / CAM",
  warmth: "Active",
  lastNote: "Original B",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

function configuredStore(inner: OpsStore): OpsStore {
  return {
    ...inner,
    id: "memory-test",
    isConfigured: () => true,
    availability: () => ({ configured: true, available: true }),
  };
}

function seedState(): RelationshipsState {
  return { contacts: [CONTACT_A, CONTACT_B], seeded: true };
}

async function readStoredContacts(store: OpsStore): Promise<RelationshipContact[]> {
  const stored = await store.get(RELATIONSHIPS_BLOB_PATH);
  assert.equal(stored.kind, "ok");
  if (stored.kind !== "ok") return [];
  return parseRelationshipsState(JSON.parse(stored.text) as unknown).contacts;
}

function noteFor(contacts: RelationshipContact[], id: string): string | undefined {
  return contacts.find((contact) => contact.id === id)?.lastNote;
}

beforeEach(() => {
  process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
  resetBlobAccessForTests();
  resetRelationshipsMemoryForTests();
});

afterEach(() => {
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
  resetBlobAccessForTests();
  resetRelationshipsMemoryForTests();
  setOpsStoreForTests(null);
});

describe("relationships loaded-revision CAS", () => {
  it("keeps both writers when a stale persist races a later relationships update", async () => {
    const inner = createMemoryOpsStore();
    await inner.put(RELATIONSHIPS_BLOB_PATH, JSON.stringify(seedState()));

    let releaseStaleWrite!: () => void;
    const staleWriteHeld = new Promise<void>((resolve) => {
      releaseStaleWrite = resolve;
    });
    let staleWriteEntered = false;
    let holdNextWrite = false;

    async function holdIfNeeded(key: string): Promise<void> {
      if (!holdNextWrite) return;
      if (key !== RELATIONSHIPS_BLOB_PATH && !key.endsWith("relationships")) return;
      holdNextWrite = false;
      staleWriteEntered = true;
      await staleWriteHeld;
    }

    const compareAndSet = inner.compareAndSet.bind(inner);
    const put = inner.put.bind(inner);
    setOpsStoreForTests(
      configuredStore({
        ...inner,
        put: async (key, text) => {
          await holdIfNeeded(key);
          return put(key, text);
        },
        compareAndSet: async (key, expectedRevision, text) => {
          await holdIfNeeded(key);
          return compareAndSet(key, expectedRevision, text);
        },
      }),
    );
    resetRelationshipsMemoryForTests();

    holdNextWrite = true;
    const staleRun = updateRelationship(CONTACT_A.id, { lastNote: "Stale writer A" });

    const started = Date.now();
    while (!staleWriteEntered) {
      if (Date.now() - started > 2000) {
        throw new Error("stale writer never reached persist");
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    const winner = await updateRelationship(CONTACT_B.id, {
      lastNote: "Winner writer B",
    });
    assert.equal(winner?.lastNote, "Winner writer B");

    releaseStaleWrite();
    const stale = await staleRun;
    assert.equal(stale?.lastNote, "Stale writer A");

    const contacts = await readStoredContacts(inner);
    assert.equal(
      noteFor(contacts, CONTACT_A.id),
      "Stale writer A",
      "stale writer should retry onto the winner snapshot",
    );
    assert.equal(
      noteFor(contacts, CONTACT_B.id),
      "Winner writer B",
      "winner write must survive the stale persist",
    );
  });

  it("throws a 409 conflict after bounded CAS retries are exhausted", async () => {
    const inner = createMemoryOpsStore();
    await inner.put(RELATIONSHIPS_BLOB_PATH, JSON.stringify(seedState()));
    setOpsStoreForTests(
      configuredStore({
        ...inner,
        compareAndSet: async () => ({ kind: "conflict" }),
      }),
    );
    resetRelationshipsMemoryForTests();

    await assert.rejects(
      () => updateRelationship(CONTACT_A.id, { lastNote: "Never lands" }),
      (error: unknown) => {
        assert.ok(error instanceof RelationshipsCompareAndSetConflictError);
        assert.equal(error.status, 409);
        return true;
      },
    );

    const contacts = await readStoredContacts(inner);
    assert.equal(noteFor(contacts, CONTACT_A.id), "Original A");
  });

  it("returns 409 from PATCH /api/relationships after retries are exhausted", async () => {
    const inner = createMemoryOpsStore();
    await inner.put(RELATIONSHIPS_BLOB_PATH, JSON.stringify(seedState()));
    setOpsStoreForTests(
      configuredStore({
        ...inner,
        compareAndSet: async () => ({ kind: "conflict" }),
      }),
    );
    resetRelationshipsMemoryForTests();

    const response = await relationshipsPatch(
      new Request("http://localhost/api/relationships", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({
          id: CONTACT_A.id,
          lastNote: "Never lands",
        }),
      }),
    );
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: "Conflict" });
  });

  it("returns 409 from POST /api/relationships create after retries are exhausted", async () => {
    const inner = createMemoryOpsStore();
    await inner.put(RELATIONSHIPS_BLOB_PATH, JSON.stringify(seedState()));
    setOpsStoreForTests(
      configuredStore({
        ...inner,
        compareAndSet: async () => ({ kind: "conflict" }),
      }),
    );
    resetRelationshipsMemoryForTests();

    const response = await relationshipsPost(
      new Request("http://localhost/api/relationships", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({
          name: "New Contact",
          org: "New Org",
          role: "Sponsor",
          warmth: "Cold",
        }),
      }),
    );
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: "Conflict" });
  });

  it("returns 409 from the follow-ups relationship branch after retries are exhausted", async () => {
    const inner = createMemoryOpsStore();
    await inner.put(RELATIONSHIPS_BLOB_PATH, JSON.stringify(seedState()));
    setOpsStoreForTests(
      configuredStore({
        ...inner,
        compareAndSet: async () => ({ kind: "conflict" }),
      }),
    );
    resetRelationshipsMemoryForTests();

    const response = await followUpsPost(
      new Request("http://localhost/api/admin/follow-ups", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({
          relationshipId: CONTACT_A.id,
          submissionId: "sub-cas",
          action: "complete",
        }),
      }),
    );
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: "Conflict" });
  });
});
