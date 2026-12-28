import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST as postNewsletter } from "../app/api/newsletter/route";
import { listSubscribers } from "./store";
import {
  DISPOSABLE_EMAIL_DOMAINS,
  RESEND_NEWSLETTER_FROM,
  bindResendFetchForTests,
  buildNewsletterWelcomeEmail,
  isDisposableOrTestEmail,
  newsletterWelcomeEmailCopy,
  resetResendNewsletterForTests,
  shouldSyncNewsletterSignupToResend,
  syncNewsletterSignupToResend,
} from "./resend-newsletter";

const ORIGINAL_KEY = process.env.RESEND_API_KEY;
const ORIGINAL_SEGMENT = process.env.RESEND_GENERAL_SEGMENT_ID;

afterEach(() => {
  resetResendNewsletterForTests();
  if (ORIGINAL_KEY === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = ORIGINAL_KEY;
  if (ORIGINAL_SEGMENT === undefined) delete process.env.RESEND_GENERAL_SEGMENT_ID;
  else process.env.RESEND_GENERAL_SEGMENT_ID = ORIGINAL_SEGMENT;
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("disposable and test email guard", () => {
  it("rejects example, mailinator, mailchuwee, and other throwaway domains", () => {
    for (const domain of [
      "example.com",
      "example.org",
      "example.net",
      "test.com",
      "mailinator.com",
      "guerrillamail.com",
      "tempmail.com",
      "10minutemail.com",
      "yopmail.com",
      "sharklasers.com",
      "trashmail.com",
      "throwaway.email",
      "mailchuwee.com",
    ]) {
      assert.equal(isDisposableOrTestEmail(`homeowner@${domain}`), true, domain);
    }
    assert.equal(isDisposableOrTestEmail("homeowner@napleslist.com"), false);
    assert.equal(isDisposableOrTestEmail("reader@collierhomes.net"), false);
    assert.equal(DISPOSABLE_EMAIL_DOMAINS.includes("mailchuwee.com"), true);
  });

  it("skips Resend when the key is unset, the signup is a duplicate, or the email is disposable", () => {
    assert.deepEqual(
      shouldSyncNewsletterSignupToResend({
        email: "homeowner@napleslist.com",
        created: true,
        apiKey: "",
      }),
      { ok: false, reason: "missing-api-key" },
    );
    assert.deepEqual(
      shouldSyncNewsletterSignupToResend({
        email: "homeowner@napleslist.com",
        created: false,
        apiKey: "re_test_mock",
      }),
      { ok: false, reason: "not-new-signup" },
    );
    assert.deepEqual(
      shouldSyncNewsletterSignupToResend({
        email: "homeowner@example.com",
        created: true,
        apiKey: "re_test_mock",
      }),
      { ok: false, reason: "disposable-or-test-email" },
    );
    assert.deepEqual(
      shouldSyncNewsletterSignupToResend({
        email: "qa@mailchuwee.com",
        created: true,
        apiKey: "re_test_mock",
      }),
      { ok: false, reason: "disposable-or-test-email" },
    );
    assert.deepEqual(
      shouldSyncNewsletterSignupToResend({
        email: "homeowner@napleslist.com",
        created: true,
        source: "bulk-import",
        apiKey: "re_test_mock",
      }),
      { ok: false, reason: "bulk-or-historical" },
    );
  });
});

describe("Resend newsletter sync and welcome email", () => {
  it("keeps welcome copy free of em dashes and sends from hello@napleslist.com", () => {
    const email = buildNewsletterWelcomeEmail({
      email: "homeowner@napleslist.com",
      name: "Avery",
    });
    const copy = newsletterWelcomeEmailCopy(email);
    assert.equal(email.from, "Naples List <hello@napleslist.com>");
    assert.equal(RESEND_NEWSLETTER_FROM, "Naples List <hello@napleslist.com>");
    assert.equal(copy.includes("https://napleslist.com/services"), true);
    assert.equal(copy.includes("https://napleslist.com/guides"), true);
    assert.equal(copy.includes("Wednesday Naples List"), true);
    assert.equal(copy.includes("—"), false);
    assert.equal(copy.includes("&mdash;"), false);
    assert.equal(copy.includes("gmail.com"), false);
    assert.equal(copy.includes("hey.com"), false);
  });

  it("syncs a new real signup to the General segment and sends the welcome email", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    process.env.RESEND_GENERAL_SEGMENT_ID = "seg_general_test";
    const calls: Array<{ url: string; method: string; body: unknown }> = [];
    bindResendFetchForTests(async (input, init) => {
      const url = String(input);
      const method = String(init?.method ?? "GET");
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url, method, body });
      if (url.endsWith("/contacts") && method === "POST") {
        return jsonResponse(200, { object: "contact", id: "con_123" });
      }
      if (url.includes("/segments/seg_general_test")) {
        return jsonResponse(200, { id: "seg_general_test" });
      }
      if (url.endsWith("/emails") && method === "POST") {
        return jsonResponse(200, { id: "email_123" });
      }
      return jsonResponse(404, { message: "unexpected" });
    });

    const result = await syncNewsletterSignupToResend({
      email: "Homeowner@NaplesList.com",
      name: "Avery Homeowner",
      source: "website",
      created: true,
    });
    assert.equal(result.attempted, true);
    assert.equal(result.contactSynced, true);
    assert.equal(result.welcomeSent, true);
    assert.equal(result.segmentId, "seg_general_test");

    const contactCall = calls.find((call) => call.url.endsWith("/contacts"));
    assert.ok(contactCall);
    assert.deepEqual((contactCall.body as { segments: Array<{ id: string }> }).segments, [
      { id: "seg_general_test" },
    ]);
    const emailCall = calls.find((call) => call.url.endsWith("/emails"));
    assert.ok(emailCall);
    const payload = emailCall.body as {
      from: string;
      to: string[];
      subject: string;
      text: string;
      html: string;
    };
    assert.equal(payload.from, "Naples List <hello@napleslist.com>");
    assert.deepEqual(payload.to, ["homeowner@napleslist.com"]);
    assert.equal(payload.text.includes("—"), false);
    assert.equal(payload.html.includes("—"), false);
    assert.equal(JSON.stringify(payload).includes("re_test_mock"), false);
  });

  it("looks up the General segment when RESEND_GENERAL_SEGMENT_ID is unset", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    delete process.env.RESEND_GENERAL_SEGMENT_ID;
    const calls: string[] = [];
    bindResendFetchForTests(async (input, init) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.includes("/segments")) {
        return jsonResponse(200, {
          object: "list",
          data: [{ id: "seg_looked_up", name: "General" }],
        });
      }
      if (url.endsWith("/contacts")) {
        return jsonResponse(200, { id: "con_456" });
      }
      if (url.includes("/segments/seg_looked_up")) {
        return jsonResponse(200, { id: "seg_looked_up" });
      }
      if (url.endsWith("/emails")) {
        return jsonResponse(200, { id: "email_456" });
      }
      return jsonResponse(404, { message: "unexpected" });
    });

    const result = await syncNewsletterSignupToResend({
      email: "reader@collierhomes.net",
      created: true,
      source: "newsletter",
    });
    assert.equal(result.segmentId, "seg_looked_up");
    assert.equal(calls.some((call) => call.includes("/segments")), true);
  });

  it("does not call Resend for duplicates, disposable emails, or a missing API key", async () => {
    const calls: string[] = [];
    bindResendFetchForTests(async (input) => {
      calls.push(String(input));
      return jsonResponse(500, { message: "should not run" });
    });

    process.env.RESEND_API_KEY = "re_test_mock";
    const duplicate = await syncNewsletterSignupToResend({
      email: "homeowner@napleslist.com",
      created: false,
    });
    const disposable = await syncNewsletterSignupToResend({
      email: "qa@mailinator.com",
      created: true,
    });
    delete process.env.RESEND_API_KEY;
    const missingKey = await syncNewsletterSignupToResend({
      email: "homeowner@napleslist.com",
      created: true,
    });

    assert.equal(duplicate.skipped, true);
    assert.equal(disposable.skipped, true);
    assert.equal(missingKey.skipped, true);
    assert.equal(calls.length, 0);
  });

  it("keeps the Blob signup when Resend returns an error", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    process.env.RESEND_GENERAL_SEGMENT_ID = "seg_general_test";
    bindResendFetchForTests(async () => jsonResponse(500, { message: "nope" }));
    const email = `keep-${Date.now()}@napleslist.com`;
    const response = await postNewsletter(
      new Request("http://napleslist.test/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "website" }),
      }),
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.ok, true);
    assert.equal(payload.created, true);
    const subscribers = await listSubscribers();
    assert.equal(subscribers.some((item) => item.email === email), true);
  });
});
