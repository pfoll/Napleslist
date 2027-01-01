import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import net from "node:net";
import { after, afterEach, before, describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { POST as postApplication } from "../app/api/applications/route";
import {
  bindLeadAlertFetchForTests,
  resetLeadAlertsForTests,
} from "./lead-alerts";
import { submitApplication } from "./leads";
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
  setPendingWebhookRetryForTests,
  setWebhookStateGateForTests,
} from "./store";
import {
  resetSubmissionDeliveryClaimMemoryForTests,
  setDeliveryClaimEnabledForTests,
  setSubmissionDeliveryClaimStoreForTests,
} from "./submission-delivery-claim";
import { createMemoryOpsStore } from "./ops-backend-memory";
import { setOpsStoreForTests } from "./ops-backend";
import {
  SUBMISSION_IDEMPOTENCY_TTL_SECONDS,
  createMemorySubmissionIdempotencyStore,
  createRedisSubmissionIdempotencyStore,
  resetSubmissionIdempotencyMemoryForTests,
  setSubmissionIdempotencyBinding,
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
  setWebhookStateGateForTests(true);
  setPendingWebhookRetryForTests(true);
  setDeliveryClaimEnabledForTests(true);
  resetSubmissionDeliveryClaimMemoryForTests();
  setSubmissionDeliveryClaimStoreForTests(null);
  delete process.env.RESEND_API_KEY;
  delete process.env.LEAD_SUBMITTER_EMAIL_ENABLED;
});

async function withWebhookServer(
  run: () => Promise<void>,
  options?: {
    statusForRequest?: (index: number) => number;
    beforeRespond?: (index: number) => Promise<void>;
  },
): Promise<unknown[]> {
  const received: unknown[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk) => chunks.push(chunk as Buffer));
    request.on("end", () => {
      const index = received.length;
      received.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      const status = options?.statusForRequest?.(index) ?? 200;
      const respond = () => {
        response.writeHead(status, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ ok: status >= 200 && status < 300 }));
      };
      const pending = options?.beforeRespond?.(index);
      if (pending) {
        void pending.then(respond, respond);
        return;
      }
      respond();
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

  it("mints distinct application ids when Date.now is pinned and replays the first by clientSubmissionId", async () => {
    const pinned = 1_700_000_000_000;
    const originalNow = Date.now;
    Date.now = () => pinned;
    try {
      const firstId = crypto.randomUUID();
      const secondId = crypto.randomUUID();
      const first = await submitApplication({
        kind: "quote-request",
        name: "Pinned First",
        email: "pinned-first@example.com",
        phone: "239-555-0101",
        vendorSlug: "catalyst-air-conditioning",
        message: "First pinned submission",
        clientSubmissionId: firstId,
      });
      const second = await submitApplication({
        kind: "quote-request",
        name: "Pinned Second",
        email: "pinned-second@example.com",
        phone: "239-555-0102",
        vendorSlug: "catalyst-air-conditioning",
        message: "Second pinned submission",
        clientSubmissionId: secondId,
      });
      assert.equal(first.created, true);
      assert.equal(second.created, true);
      assert.notEqual(first.application.id, second.application.id);
      assert.match(first.application.id, /^app-[0-9a-f-]{36}$/i);

      const replay = await submitApplication({
        kind: "quote-request",
        name: "Pinned First Replay",
        email: "pinned-first@example.com",
        phone: "239-555-0101",
        vendorSlug: "catalyst-air-conditioning",
        message: "Replay of first",
        clientSubmissionId: firstId,
      });
      assert.equal(replay.created, false);
      assert.equal(replay.application.id, first.application.id);
      assert.equal(replay.application.name, "Pinned First");
    } finally {
      Date.now = originalNow;
    }
  });

  it("sends exactly one webhook when retry recovers after an idempotency key write failure", async () => {
    const clientSubmissionId = crypto.randomUUID();
    const inner = createMemorySubmissionIdempotencyStore();
    let setNxCalls = 0;
    setSubmissionIdempotencyStoreForTests({
      get: (id) => inner.get(id),
      setNx: async (id, applicationId) => {
        setNxCalls += 1;
        if (setNxCalls === 1) {
          throw new Error("forced key write failure");
        }
        return inner.setNx(id, applicationId);
      },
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
    assert.equal(
      (received[0] as { clientSubmissionId?: string }).clientSubmissionId,
      clientSubmissionId,
    );
    const matches = (await listApplications()).filter(
      (item) => item.clientSubmissionId === clientSubmissionId,
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.webhookState, "sent");
    assert.equal(typeof matches[0]?.webhookSentAt, "string");
  });

  it("does not send a second webhook on replay after the idempotency key TTL expires", async () => {
    let now = 1_000_000;
    setSubmissionIdempotencyNowForTests(() => now);
    const store = createMemorySubmissionIdempotencyStore(60);
    setSubmissionIdempotencyStoreForTests(store);
    const clientSubmissionId = crypto.randomUUID();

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
      assert.equal(await store.get(clientSubmissionId), firstPayload.id);

      now += 61_000;
      assert.equal(await store.get(clientSubmissionId), null);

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
      assert.equal(await store.get(clientSubmissionId), firstPayload.id);
    });

    assert.equal(received.length, 1);
    const matches = (await listApplications()).filter(
      (item) => item.clientSubmissionId === clientSubmissionId,
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.webhookState, "sent");
  });

  it("retries a pending webhook on replay after the webhook returns 500", async () => {
    const clientSubmissionId = crypto.randomUUID();
    const received = await withWebhookServer(
      async () => {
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

        const pending = (await listApplications()).filter(
          (item) => item.clientSubmissionId === clientSubmissionId,
        );
        assert.equal(pending.length, 1);
        assert.equal(pending[0]?.webhookState, "pending");

        const replay = await postApplication(
          new Request("http://napleslist.test/api/applications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(quoteBody(clientSubmissionId)),
          }),
        );
        assert.equal(replay.status, 200);
        const replayPayload = await replay.json();
        assert.equal(replayPayload.ok, true);
        assert.equal(replayPayload.created, false);
        assert.equal(replayPayload.id, firstPayload.id);
      },
      { statusForRequest: (index) => (index === 0 ? 500 : 200) },
    );

    assert.equal(received.length, 2);
    const matches = (await listApplications()).filter(
      (item) => item.clientSubmissionId === clientSubmissionId,
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.webhookState, "sent");
    assert.equal(typeof matches[0]?.webhookSentAt, "string");
  });

  it("lets only one concurrent replay of a pending record send the webhook", async () => {
    const clientSubmissionId = crypto.randomUUID();
    let webhookHits = 0;
    let releaseReplay!: () => void;
    const replayHeld = new Promise<void>((resolve) => {
      releaseReplay = resolve;
    });

    const received = await withWebhookServer(
      async () => {
        const first = await postApplication(
          new Request("http://napleslist.test/api/applications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(quoteBody(clientSubmissionId)),
          }),
        );
        assert.equal(first.status, 200);
        assert.equal((await first.json()).created, true);
        const pending = (await listApplications()).filter(
          (item) => item.clientSubmissionId === clientSubmissionId,
        );
        assert.equal(pending[0]?.webhookState, "pending");

        const replays = Promise.all(
          Array.from({ length: 2 }, () =>
            postApplication(
              new Request("http://napleslist.test/api/applications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(quoteBody(clientSubmissionId)),
              }),
            ),
          ),
        );
        const started = Date.now();
        while (webhookHits < 2) {
          if (Date.now() - started > 5000) {
            throw new Error("pending replay did not reach the webhook");
          }
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        await new Promise((resolve) => setTimeout(resolve, 150));
        releaseReplay();
        const responses = await replays;
        const payloads = await Promise.all(responses.map((response) => response.json()));
        assert.equal(
          payloads.every((payload) => payload.ok === true),
          true,
        );
        assert.equal(
          payloads.every((payload) => payload.created === false),
          true,
        );
      },
      {
        statusForRequest: (index) => (index === 0 ? 500 : 200),
        beforeRespond: async (index) => {
          webhookHits += 1;
          if (index === 0) return;
          await replayHeld;
        },
      },
    );

    assert.equal(received.length, 2);
    const matches = (await listApplications()).filter(
      (item) => item.clientSubmissionId === clientSubmissionId,
    );
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.webhookState, "sent");
  });

  it("mutation: dropping the webhookState gate re-sends after key-write recovery", async () => {
    setWebhookStateGateForTests(false);
    const clientSubmissionId = crypto.randomUUID();
    const inner = createMemorySubmissionIdempotencyStore();
    let setNxCalls = 0;
    setSubmissionIdempotencyStoreForTests({
      get: (id) => inner.get(id),
      setNx: async (id, applicationId) => {
        setNxCalls += 1;
        if (setNxCalls === 1) {
          throw new Error("forced key write failure");
        }
        return inner.setNx(id, applicationId);
      },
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
      assert.equal((await first.json()).created, true);

      const second = await postApplication(
        new Request("http://napleslist.test/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(quoteBody(clientSubmissionId)),
        }),
      );
      assert.equal(second.status, 200);
      assert.equal((await second.json()).created, false);
    });

    assert.equal(
      received.length,
      2,
      "without the webhookState gate, key-repair recovery must send a duplicate",
    );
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

type RespValue = string | number | null;

/** Minimal RESP client. Talks Redis over TCP; same pattern as stripe-billing-claim.test.ts. */
class RedisTcpClient {
  private socket: net.Socket;
  private buffer = Buffer.alloc(0);
  private pending: Array<{
    resolve: (value: RespValue) => void;
    reject: (error: Error) => void;
  }> = [];

  private constructor(socket: net.Socket) {
    this.socket = socket;
    socket.on("data", (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.drain();
    });
    socket.on("error", (error) => {
      const pending = this.pending.splice(0);
      for (const waiter of pending) waiter.reject(error);
    });
  }

  static connect(host: string, port: number, timeoutMs = 1500): Promise<RedisTcpClient> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host, port });
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error(`Redis TCP connect timed out for ${host}:${port}`));
      }, timeoutMs);
      socket.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      socket.once("connect", () => {
        clearTimeout(timer);
        resolve(new RedisTcpClient(socket));
      });
    });
  }

  command(...args: string[]): Promise<RespValue> {
    const parts = [`*${args.length}\r\n`];
    for (const arg of args) {
      const bytes = Buffer.byteLength(arg);
      parts.push(`$${bytes}\r\n${arg}\r\n`);
    }
    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });
      this.socket.write(parts.join(""));
    });
  }

  async close(): Promise<void> {
    this.socket.end();
  }

  private drain(): void {
    while (this.pending.length > 0) {
      const parsed = parseResp(this.buffer);
      if (!parsed) return;
      this.buffer = this.buffer.subarray(parsed.offset);
      const waiter = this.pending.shift()!;
      if (parsed.error) waiter.reject(new Error(parsed.error));
      else waiter.resolve(parsed.value);
    }
  }
}

function parseResp(
  buffer: Buffer,
): { value: RespValue; offset: number; error?: string } | null {
  if (buffer.length === 0) return null;
  const type = String.fromCharCode(buffer[0]!);
  const lineEnd = buffer.indexOf("\r\n");
  if (lineEnd < 0) return null;
  const line = buffer.subarray(1, lineEnd).toString("utf8");
  if (type === "+") return { value: line, offset: lineEnd + 2 };
  if (type === "-") return { value: null, offset: lineEnd + 2, error: line };
  if (type === ":") return { value: Number(line), offset: lineEnd + 2 };
  if (type === "$") {
    const len = Number(line);
    if (len < 0) return { value: null, offset: lineEnd + 2 };
    const start = lineEnd + 2;
    const end = start + len;
    if (buffer.length < end + 2) return null;
    return { value: buffer.subarray(start, end).toString("utf8"), offset: end + 2 };
  }
  throw new Error(`Unsupported RESP type ${type}`);
}

function redisEndpointFromEnv(): { host: string; port: number } | null {
  const raw = process.env.BILLING_LUA_REDIS_URL?.trim();
  if (!raw) return null;
  const url = new URL(raw);
  return { host: url.hostname || "127.0.0.1", port: Number(url.port || 6379) };
}

function createProductionRedisAdapter(client: RedisTcpClient) {
  return {
    async set(
      key: string,
      value: string,
      opts: { nx?: true; ex: number },
    ): Promise<"OK" | null> {
      const args = ["SET", key, value];
      if (opts.nx) args.push("NX");
      args.push("EX", String(opts.ex));
      const result = await client.command(...args);
      return result === "OK" ? "OK" : null;
    },
    async get(key: string): Promise<string | null> {
      const value = await client.command("GET", key);
      return value == null ? null : String(value);
    },
  };
}

describe("production submission idempotency Redis adapter", () => {
  let redisProc: ChildProcess | null = null;
  let client: RedisTcpClient | null = null;
  const ciExpectsRedis = Boolean(process.env.BILLING_LUA_REDIS_URL?.trim());

  async function ping(target: RedisTcpClient): Promise<boolean> {
    try {
      return (await target.command("PING")) === "PONG";
    } catch {
      return false;
    }
  }

  async function connectRequired(): Promise<RedisTcpClient> {
    const endpoint = redisEndpointFromEnv();
    if (!endpoint) {
      throw new Error("BILLING_LUA_REDIS_URL is set but could not be parsed");
    }
    const connected = await RedisTcpClient.connect(endpoint.host, endpoint.port);
    if (!(await ping(connected))) {
      await connected.close();
      throw new Error(
        `BILLING_LUA_REDIS_URL is set but Redis at ${endpoint.host}:${endpoint.port} did not answer PING`,
      );
    }
    return connected;
  }

  async function connectOptionalLocal(): Promise<RedisTcpClient | null> {
    try {
      const existing = await RedisTcpClient.connect("127.0.0.1", 6379, 400);
      if (await ping(existing)) return existing;
      await existing.close();
    } catch {
      // No listener on the default port.
    }

    const port = 6400 + Math.floor(Math.random() * 200);
    redisProc = spawn(
      "redis-server",
      [
        "--port",
        String(port),
        "--save",
        "",
        "--appendonly",
        "no",
        "--dir",
        "/tmp",
        "--dbfilename",
        `naples-submission-${port}.rdb`,
      ],
      { stdio: "ignore" },
    );
    redisProc.on("error", () => {
      redisProc = null;
    });
    for (let i = 0; i < 40; i += 1) {
      try {
        const candidate = await RedisTcpClient.connect("127.0.0.1", port, 200);
        if (await ping(candidate)) return candidate;
        await candidate.close();
      } catch {
        // redis-server may still be starting, or may be absent.
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (redisProc) {
      redisProc.kill("SIGTERM");
      redisProc = null;
    }
    return null;
  }

  before(async () => {
    client = ciExpectsRedis
      ? await connectRequired()
      : await connectOptionalLocal();
  });

  after(async () => {
    if (client) await client.close();
    if (redisProc) redisProc.kill("SIGTERM");
  });

  it("production SET NX EX: second writer loses and TTL is positive", async (t) => {
    if (!client) {
      if (ciExpectsRedis) {
        throw new Error("CI Redis was required but unavailable");
      }
      t.skip("redis-server unavailable locally");
      return;
    }

    const redis = createProductionRedisAdapter(client);
    const store = createRedisSubmissionIdempotencyStore({
      setNxEx: (key, value, exSeconds) =>
        setSubmissionIdempotencyBinding(redis, key, value, exSeconds),
      get: (key) => redis.get(key),
    });

    const clientSubmissionId = crypto.randomUUID();
    const first = await store.setNx(clientSubmissionId, "app-winner");
    const second = await store.setNx(clientSubmissionId, "app-loser");
    assert.equal(first, true);
    assert.equal(second, false);
    assert.equal(await store.get(clientSubmissionId), "app-winner");

    const ttl = await client.command(
      "TTL",
      `ops:v1:submission:id:${clientSubmissionId}`,
    );
    assert.equal(typeof ttl === "number" && ttl > 0, true);
    assert.equal(
      typeof ttl === "number" && ttl <= SUBMISSION_IDEMPOTENCY_TTL_SECONDS,
      true,
    );
  });
});
