import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST as postApplication } from "../app/api/applications/route";
import {
  bindLeadAlertFetchForTests,
  leadSubmitterEmailEnabled,
  resetLeadAlertsForTests,
  sendLeadAlert,
  sendSubmitterConfirmation,
} from "./lead-alerts";
import { resetRateLimitForTests } from "./rate-limit";
import {
  markStorageUnavailable,
  resetBlobAccessForTests,
} from "./blob-access";
import { createUnavailableOpsStore, setOpsStoreForTests } from "./ops-backend";
import {
  listApplications,
  listExceptions,
  resetNaplesListStoreMemoryForTests,
} from "./store";
import type { Application } from "./types";

const ORIGINAL_KEY = process.env.RESEND_API_KEY;
const ORIGINAL_FLAG = process.env.LEAD_SUBMITTER_EMAIL_ENABLED;

afterEach(() => {
  resetLeadAlertsForTests();
  resetRateLimitForTests();
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  setOpsStoreForTests(null);
  delete process.env.OPS_STORE_FORCE_UNAVAILABLE;
  if (ORIGINAL_KEY === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = ORIGINAL_KEY;
  if (ORIGINAL_FLAG === undefined) delete process.env.LEAD_SUBMITTER_EMAIL_ENABLED;
  else process.env.LEAD_SUBMITTER_EMAIL_ENABLED = ORIGINAL_FLAG;
});

function sampleApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: `app-test-${Date.now()}`,
    kind: "quote-request",
    name: "Avery Homeowner",
    email: "avery@example.com",
    phone: "239-555-0199",
    vendorSlug: "catalyst-air-conditioning",
    category: "HVAC",
    message: "Need a spring AC check.",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("lead alerts", () => {
  it("keeps submitter confirmation emails off unless LEAD_SUBMITTER_EMAIL_ENABLED=1", async () => {
    assert.equal(leadSubmitterEmailEnabled({}), false);
    assert.equal(leadSubmitterEmailEnabled({ LEAD_SUBMITTER_EMAIL_ENABLED: "0" }), false);
    assert.equal(leadSubmitterEmailEnabled({ LEAD_SUBMITTER_EMAIL_ENABLED: "1" }), true);

    process.env.RESEND_API_KEY = "re_test_mock";
    delete process.env.LEAD_SUBMITTER_EMAIL_ENABLED;
    const calls: Array<{ to: string[] }> = [];
    bindLeadAlertFetchForTests(async (_input, init) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      calls.push({ to: body.to ?? [] });
      return jsonResponse(200, { id: "email_ok" });
    });

    const skipped = await sendSubmitterConfirmation(sampleApplication());
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.reason, "flag-off");
    assert.equal(calls.length, 0);
  });

  it("sends an internal Resend alert to hello@napleslist.com and never emails the vendor", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    delete process.env.LEAD_SUBMITTER_EMAIL_ENABLED;
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    bindLeadAlertFetchForTests(async (input, init) => {
      calls.push({
        url: String(input),
        body: init?.body ? JSON.parse(String(init.body)) : {},
      });
      return jsonResponse(200, { id: "email_alert" });
    });

    const application = sampleApplication();
    const result = await sendLeadAlert(application, {
      id: "v19",
      displayName: "Catalyst Air Conditioning",
      email: "vendor@catalyst.example",
    } as never);
    assert.equal(result.sent, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url.endsWith("/emails"), true);
    assert.deepEqual(calls[0]?.body.to, ["hello@napleslist.com"]);
    assert.equal(String(calls[0]?.body.from).includes("hello@napleslist.com"), true);
    assert.equal(JSON.stringify(calls[0]?.body.to).includes("vendor@catalyst.example"), false);
    assert.equal(JSON.stringify(calls[0]?.body.to).includes("avery@example.com"), false);
    assert.equal(String(calls[0]?.body.text).includes("Need a spring AC check."), true);
  });

  it("stores a Studio-visible exception when the internal Resend alert fails", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    bindLeadAlertFetchForTests(async () => jsonResponse(500, { message: "nope" }));
    const application = sampleApplication({
      id: `app-fail-${Date.now()}`,
      businessName: "Gulf Coast Air",
      vendorSlug: undefined,
    });
    const beforeCount = (await listExceptions()).length;
    const result = await sendLeadAlert(application, null);
    assert.equal(result.sent, false);
    const after = await listExceptions();
    const stored = after.find((item) => item.id === `ex-lead-alert-${application.id}`);
    assert.ok(stored);
    assert.equal(stored.type, "lead-alert");
    assert.equal(stored.entityLabel, "Gulf Coast Air");
    assert.equal(stored.status, "open");
    assert.equal(after.length, beforeCount + 1);
  });

  it("persists a quote request and returns only ok plus id", async () => {
    const email = `quote-${Date.now()}@example.com`;
    const response = await postApplication(
      new Request("http://napleslist.test/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "quote-request",
          name: "Avery Homeowner",
          email,
          phone: "239-555-0199",
          vendorSlug: "catalyst-air-conditioning",
          message: "Need a spring AC check.",
        }),
      }),
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.ok, true);
    assert.equal(typeof payload.id, "string");
    assert.equal("application" in payload, false);
    assert.equal("email" in payload, false);
    assert.equal("name" in payload, false);
    const stored = await listApplications();
    assert.equal(
      stored.some((item) => item.id === payload.id && item.email === email),
      true,
    );
  });

  it("returns 503 when application storage is unavailable", async () => {
    process.env.OPS_STORE_FORCE_UNAVAILABLE = "1";
    setOpsStoreForTests(createUnavailableOpsStore());
    resetNaplesListStoreMemoryForTests();
    markStorageUnavailable("UpstashError");

    const response = await postApplication(
      new Request("http://napleslist.test/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "claim-listing",
          name: "Jordan Vendor",
          email: "jordan@example.com",
          businessName: "Jordan HVAC",
          message: "Please claim this listing.",
        }),
      }),
    );
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.equal(payload.storageAvailable, false);
  });
});
