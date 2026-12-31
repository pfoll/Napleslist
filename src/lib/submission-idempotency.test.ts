import assert from "node:assert/strict";
import { createServer } from "node:http";
import { afterEach, describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { POST as postApplication } from "../app/api/applications/route";
import {
  bindLeadAlertFetchForTests,
  resetLeadAlertsForTests,
} from "./lead-alerts";
import { resetRateLimitForTests } from "./rate-limit";
import { resetBlobAccessForTests } from "./blob-access";
import {
  addApplication,
  createStoreInstanceForTests,
  listApplications,
  ready,
  resetNaplesListStoreMemoryForTests,
  runWithStoreInstanceForTests,
  setMutateCasRetryForTests,
} from "./store";
import { createMemoryOpsStore } from "./ops-backend-memory";
import { setOpsStoreForTests } from "./ops-backend";
import {
  SUBMISSION_IDEMPOTENCY_TTL_SECONDS,
  createMemorySubmissionIdempotencyStore,
  resetSubmissionIdempotencyMemoryForTests,
  setSubmissionIdempotencyNowForTests,
  setSubmissionIdempotencyStoreForTests,
} from "./submission-idempotency";

afterEach(() => {
  resetLeadAlertsForTests();
  resetRateLimitForTests();
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  resetSubmissionIdempotencyMemoryForTests();
  setSubmissionIdempotencyStoreForTests(null);
  setSubmissionIdempotencyNowForTests(null);
  setOpsStoreForTests(null);
  setMutateCasRetryForTests(true);
  delete process.env.RESEND_API_KEY;
  delete process.env.LEAD_SUBMITTER_EMAIL_ENABLED;
});

async function withWebhookServer(
  run: () => Promise<void>,
): Promise<unknown[]> {
  const received: unknown[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk) => chunks.push(chunk as Buffer));
    request.on("end", () => {
      received.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Webhook test server failed to bind");
  }
  const previousUrl = process.env.GROK_WEBHOOK_URL;
  const previousSecret = process.env.GROK_WEBHOOK_SECRET;
  process.env.GROK_WEBHOOK_URL = `http://127.0.0.1:${address.port}/webhook`;
  process.env.GROK_WEBHOOK_SECRET = "test-secret";
  try {
    await run();
    return received;
  } finally {
    process.env.GROK_WEBHOOK_URL = previousUrl;
    process.env.GROK_WEBHOOK_SECRET = previousSecret;
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

function quoteBody(clientSubmissionId: string) {
  return {
    kind: "quote-request",
    name: "Avery Homeowner",
    email: "avery-idempotent@example.com",
    phone: "239-555-0199",
    vendorSlug: "catalyst-air-conditioning",
    message: "Need a spring AC check.",
    clientSubmissionId,
  };
}

describe("application submission idempotency", () => {
  it("mints a clientSubmissionId on application and quote form mounts", () => {
    const applicationForm = readFileSync(
      new URL("../components/site/VendorApplicationForm.tsx", import.meta.url),
      "utf8",
    );
    const quoteForm = readFileSync(
      new URL("../components/site/QuoteModal.tsx", import.meta.url),
      "utf8",
    );
    for (const source of [applicationForm, quoteForm]) {
      assert.equal(source.includes("crypto.randomUUID()"), true);
      assert.equal(source.includes("clientSubmissionId"), true);
    }
  });

  it("documents a finite TTL bound for separate idempotency keys", () => {
    assert.equal(SUBMISSION_IDEMPOTENCY_TTL_SECONDS, 7 * 24 * 60 * 60);
    const source = readFileSync(
      new URL("./submission-idempotency.ts", import.meta.url),
      "utf8",
    );
    assert.equal(source.includes("SUBMISSION_IDEMPOTENCY_TTL_SECONDS"), true);
    assert.equal(source.includes("ops:v1:submission:id:"), true);
  });

  it("expires memory idempotency keys after the TTL bound", async () => {
    let now = 1_000_000;
    setSubmissionIdempotencyNowForTests(() => now);
    const store = createMemorySubmissionIdempotencyStore(60);
    setSubmissionIdempotencyStoreForTests(store);

    assert.equal(await store.setNx("sub-ttl", "app-1"), true);
    assert.equal(await store.get("sub-ttl"), "app-1");
    assert.equal(await store.setNx("sub-ttl", "app-2"), false);

    now += 61_000;
    assert.equal(await store.get("sub-ttl"), null);
    assert.equal(await store.setNx("sub-ttl", "app-3"), true);
    assert.equal(await store.get("sub-ttl"), "app-3");
  });

  it("replays from the separate key store without scanning for a matching row first", async () => {
    const store = createMemorySubmissionIdempotencyStore();
    setSubmissionIdempotencyStoreForTests(store);
    const clientSubmissionId = crypto.randomUUID();

    const first = await addApplication({
      id: "app-key-1",
      createdAt: new Date().toISOString(),
      kind: "quote-request",
      name: "Avery Homeowner",
      email: "avery-key@example.com",
      phone: "239-555-0100",
      vendorSlug: "catalyst-air-conditioning",
      message: "Key-store replay",
      clientSubmissionId,
    });
    assert.equal(first.created, true);
    assert.equal(await store.get(clientSubmissionId), first.application.id);

    const second = await addApplication({
      id: "app-key-2",
      createdAt: new Date().toISOString(),
      kind: "quote-request",
      name: "Avery Homeowner",
      email: "avery-key@example.com",
      phone: "239-555-0100",
      vendorSlug: "catalyst-air-conditioning",
      message: "Key-store replay again",
      clientSubmissionId,
    });
    assert.equal(second.created, false);
    assert.equal(second.application.id, first.application.id);
    assert.equal(
      (await listApplications()).filter(
        (item) => item.clientSubmissionId === clientSubmissionId,
      ).length,
      1,
    );
  });

  it("returns the original application on repeated POSTs without re-notifying", async () => {
    const clientSubmissionId = crypto.randomUUID();
    const alertCalls: unknown[] = [];
    process.env.RESEND_API_KEY = "re_test_mock";
    process.env.LEAD_SUBMITTER_EMAIL_ENABLED = "1";
    bindLeadAlertFetchForTests(async (_input, init) => {
      alertCalls.push(init?.body ? JSON.parse(String(init.body)) : null);
      return new Response(JSON.stringify({ id: "email_ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const received = await withWebhookServer(async () => {
      const first = await postApplication(
        new Request("http://napleslist.test/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(quoteBody(clientSubmissionId)),
        }),
      );
      assert.equal(first.status, 200);
      const firstPayload = await first.json();
      assert.equal(firstPayload.ok, true);
      assert.equal(firstPayload.created, true);

      const second = await postApplication(
        new Request("http://napleslist.test/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(quoteBody(clientSubmissionId)),
        }),
      );
      assert.equal(second.status, 200);
      const secondPayload = await second.json();
      assert.equal(secondPayload.ok, true);
      assert.equal(secondPayload.created, false);
      assert.equal(secondPayload.id, firstPayload.id);
    });

    assert.equal(received.length, 1);
    assert.equal(alertCalls.length >= 1, true);
    const stored = await listApplications();
    const matches = stored.filter(
      (item) => item.clientSubmissionId === clientSubmissionId,
    );
    assert.equal(matches.length, 1);
  });

  it("lets only one concurrent POST with the same clientSubmissionId create and notify", async () => {
    const clientSubmissionId = crypto.randomUUID();
    const received = await withWebhookServer(async () => {
      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          postApplication(
            new Request("http://napleslist.test/api/applications", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(quoteBody(clientSubmissionId)),
            }),
          ),
        ),
      );
      const payloads = await Promise.all(responses.map((response) => response.json()));
      assert.equal(
        payloads.every((payload) => payload.ok === true),
        true,
      );
      const ids = new Set(payloads.map((payload) => payload.id));
      assert.equal(ids.size, 1);
      assert.equal(
        payloads.filter((payload) => payload.created === true).length,
        1,
      );
      assert.equal(
        payloads.filter((payload) => payload.created === false).length,
        4,
      );
    });

    assert.equal(received.length, 1);
    const stored = await listApplications();
    assert.equal(
      stored.filter((item) => item.clientSubmissionId === clientSubmissionId)
        .length,
      1,
    );
  });

  it("two store instances keep one row via loaded-revision CAS", async () => {
    const seeded = await ready();
    const inner = createMemoryOpsStore();
    await inner.put("ops/napleslist-state.json", JSON.stringify(seeded));

    let releaseStaleWrite!: () => void;
    const staleWriteHeld = new Promise<void>((resolve) => {
      releaseStaleWrite = resolve;
    });
    let staleWriteEntered = false;
    let holdNextCompareAndSet = false;
    const compareAndSet = inner.compareAndSet.bind(inner);
    setOpsStoreForTests({
      ...inner,
      id: "memory-test",
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
      compareAndSet: async (key, expectedRevision, text) => {
        if (holdNextCompareAndSet) {
          holdNextCompareAndSet = false;
          staleWriteEntered = true;
          await staleWriteHeld;
        }
        return compareAndSet(key, expectedRevision, text);
      },
    });
    resetNaplesListStoreMemoryForTests();

    const clientSubmissionId = crypto.randomUUID();
    const stale = createStoreInstanceForTests();
    const writer = createStoreInstanceForTests();
    await runWithStoreInstanceForTests(stale, () => ready());

    holdNextCompareAndSet = true;
    const staleRun = runWithStoreInstanceForTests(stale, () =>
      addApplication({
        id: "app-stale-cas",
        createdAt: new Date().toISOString(),
        kind: "quote-request",
        name: "Stale Instance",
        email: "stale-cas@example.com",
        message: "stale concurrent insert",
        clientSubmissionId,
      }),
    );
    const started = Date.now();
    while (!staleWriteEntered) {
      if (Date.now() - started > 5000) {
        throw new Error("stale addApplication did not reach persist CAS");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const writerResult = await runWithStoreInstanceForTests(writer, () =>
      addApplication({
        id: "app-writer-cas",
        createdAt: new Date().toISOString(),
        kind: "quote-request",
        name: "Writer Instance",
        email: "writer-cas@example.com",
        message: "writer concurrent insert",
        clientSubmissionId,
      }),
    );
    releaseStaleWrite();
    const staleResult = await staleRun;

    assert.equal(writerResult.created, true);
    assert.equal(staleResult.created, false);
    assert.equal(staleResult.application.id, writerResult.application.id);

    const reader = createStoreInstanceForTests();
    const stored = await runWithStoreInstanceForTests(reader, () =>
      listApplications(),
    );
    const matches = stored.filter(
      (item) => item.clientSubmissionId === clientSubmissionId,
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.id, writerResult.application.id);
  });
});
