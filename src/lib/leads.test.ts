import assert from "node:assert/strict";
import { createServer } from "node:http";
import { afterEach, describe, it } from "node:test";
import { POST as postApplication } from "../app/api/applications/route";
import { POST as postNewsletter } from "../app/api/newsletter/route";
import {
  bindResendFetchForTests,
  resetResendNewsletterForTests,
} from "./resend-newsletter";
import { resetRateLimitForTests } from "./rate-limit";
import {
  getVendorBySlug,
  getVendorEvents,
  listApplications,
  listSubscribers,
} from "./store";

async function withWebhookServer(
  handler: (body: unknown) => void,
  run: () => Promise<void>,
) {
  const received: unknown[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk) => chunks.push(chunk as Buffer));
    request.on("end", () => {
      const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      received.push(parsed);
      handler(parsed);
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

afterEach(() => {
  resetResendNewsletterForTests();
  resetRateLimitForTests();
});

describe("lead and newsletter webhook routing", () => {
  it("saves a quote request, increments quote_requests, and dispatches the webhook", async () => {
    const vendor = await getVendorBySlug("catalyst-air-conditioning");
    assert.ok(vendor);
    const before = await getVendorEvents(vendor.id);

    const received = await withWebhookServer(
      () => undefined,
      async () => {
        const response = await postApplication(
          new Request("http://napleslist.test/api/applications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: "quote-request",
              name: "Avery Homeowner",
              email: "avery@example.com",
              phone: "239-555-0199",
              vendorSlug: "catalyst-air-conditioning",
              message: "Need a spring AC check.",
            }),
          }),
        );
        assert.equal(response.status, 200);
        const payload = await response.json();
        assert.equal(payload.ok, true);
        assert.equal("webhook" in payload, false);
        assert.equal("application" in payload, false);
        assert.equal(typeof payload.id, "string");
      },
    );

    const after = await getVendorEvents(vendor.id);
    assert.equal(after.quote_requests, before.quote_requests + 1);
    const stored = await listApplications();
    assert.equal(
      stored.some(
        (item) =>
          item.kind === "quote-request" &&
          item.email === "avery@example.com" &&
          item.vendorSlug === "catalyst-air-conditioning",
      ),
      true,
    );
    const event = received[0] as Record<string, unknown>;
    assert.equal(event.eventType, "quote_request");
    assert.equal(event.kind, "quote-request");
    assert.equal(event.name, "Avery Homeowner");
    assert.equal(event.email, "avery@example.com");
    assert.equal(event.vendorSlug, "catalyst-air-conditioning");
    assert.equal(event.vendorName, "Catalyst Air Conditioning");
    assert.equal(event.vendorPhone, vendor.phone);
    assert.equal(event.serviceCategory, "HVAC");
  });

  it("still returns 200 for a quote when the webhook is unset", async () => {
    const previousUrl = process.env.GROK_WEBHOOK_URL;
    const previousSecret = process.env.GROK_WEBHOOK_SECRET;
    delete process.env.GROK_WEBHOOK_URL;
    delete process.env.GROK_WEBHOOK_SECRET;
    try {
      const response = await postApplication(
        new Request("http://napleslist.test/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "vendor-application",
            name: "Jordan Vendor",
            email: "jordan@example.com",
            businessName: "Jordan HVAC",
            category: "HVAC",
            message: "Please review our listing.",
          }),
        }),
      );
      assert.equal(response.status, 200);
      const payload = await response.json();
      assert.equal(payload.ok, true);
      assert.equal("webhook" in payload, false);
      assert.equal("application" in payload, false);
      assert.equal(typeof payload.id, "string");
    } finally {
      process.env.GROK_WEBHOOK_URL = previousUrl;
      process.env.GROK_WEBHOOK_SECRET = previousSecret;
    }
  });

  it("saves a newsletter signup and dispatches newsletter_signup", async () => {
    const email = `reader-${Date.now()}@example.com`;
    const resendCalls: string[] = [];
    bindResendFetchForTests(async (input) => {
      resendCalls.push(String(input));
      throw new Error("Resend fetch must stay mocked in tests");
    });
    const received = await withWebhookServer(
      () => undefined,
      async () => {
        const response = await postNewsletter(
          new Request("http://napleslist.test/api/newsletter", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              name: "Wednesday Reader",
              source: "archive",
            }),
          }),
        );
        assert.equal(response.status, 200);
        const payload = await response.json();
        assert.deepEqual(payload, { ok: true });
      },
    );

    const subscribers = await listSubscribers();
    assert.ok(subscribers.some((item) => item.email === email));
    const event = received[0] as Record<string, unknown>;
    assert.equal(event.eventType, "newsletter_signup");
    assert.equal(event.email, email);
    assert.equal(event.name, "Wednesday Reader");
    assert.equal(event.source, "archive");
    assert.equal(typeof event.totalSubscribers, "number");
    assert.equal(resendCalls.length, 0);

    const again = await postNewsletter(
      new Request("http://napleslist.test/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name: "Wednesday Reader",
          source: "archive",
        }),
      }),
    );
    assert.equal(again.status, 200);
    assert.deepEqual(await again.json(), { ok: true });
  });
});
