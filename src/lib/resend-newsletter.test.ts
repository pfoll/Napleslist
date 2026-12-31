import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { POST as postNewsletter } from "../app/api/newsletter/route";
import { NEWSLETTER_WELCOME_HTML_TEMPLATE } from "./newsletter-welcome-html";
import { findForbiddenPrivacyHash } from "./privacy-hash";
import { resetRateLimitForTests } from "./rate-limit";
import { listSubscribers } from "./store";
import {
  DISPOSABLE_EMAIL_DOMAINS,
  NEWSLETTER_LIST_UNSUBSCRIBE_HEADER,
  NEWSLETTER_UNSUBSCRIBE_URL,
  NEWSLETTER_WELCOME_HERO_URL,
  NEWSLETTER_WELCOME_PREHEADER,
  NEWSLETTER_WELCOME_SUBJECT,
  RESEND_NEWSLETTER_FROM,
  RESEND_NEWSLETTER_REPLY_TO,
  bindResendFetchForTests,
  buildNewsletterWelcomeEmail,
  isDisposableOrTestEmail,
  newsletterWelcomeEmailCopy,
  resetResendNewsletterForTests,
  shouldSyncNewsletterSignupToResend,
  syncNewsletterSignupToResend,
} from "./resend-newsletter";

const HERO_IMAGE_PATH = new URL(
  "../../public/images/newsletter-welcome-hero.jpg",
  import.meta.url,
);
const WELCOME_HTML_PATH = new URL("./newsletter-welcome.html", import.meta.url);

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("\u2014"), false, `${label} contains an em dash`);
  assert.equal(value.includes("&mdash;"), false, `${label} contains &mdash;`);
}

function assertNoDining(label: string, value: string) {
  const lower = value.toLowerCase();
  assert.equal(lower.includes("dining"), false, `${label} mentions dining`);
  assert.equal(lower.includes("restaurant"), false, `${label} mentions restaurant`);
}

const ORIGINAL_KEY = process.env.RESEND_API_KEY;
const ORIGINAL_SEGMENT = process.env.RESEND_GENERAL_SEGMENT_ID;
const ORIGINAL_WELCOME = process.env.NEWSLETTER_WELCOME_EMAIL_ENABLED;

afterEach(() => {
  resetResendNewsletterForTests();
  resetRateLimitForTests();
  if (ORIGINAL_KEY === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = ORIGINAL_KEY;
  if (ORIGINAL_SEGMENT === undefined) delete process.env.RESEND_GENERAL_SEGMENT_ID;
  else process.env.RESEND_GENERAL_SEGMENT_ID = ORIGINAL_SEGMENT;
  if (ORIGINAL_WELCOME === undefined) delete process.env.NEWSLETTER_WELCOME_EMAIL_ENABLED;
  else process.env.NEWSLETTER_WELCOME_EMAIL_ENABLED = ORIGINAL_WELCOME;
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
  it("ships a non-empty JPEG hero at public/images/newsletter-welcome-hero.jpg", () => {
    const stats = statSync(HERO_IMAGE_PATH);
    assert.equal(stats.isFile(), true);
    assert.equal(stats.size > 0, true);
    const bytes = readFileSync(HERO_IMAGE_PATH);
    assert.equal(bytes.length > 0, true);
    assert.equal(bytes[0], 0xff);
    assert.equal(bytes[1], 0xd8);
    assert.equal(bytes[2], 0xff);
  });

  it("keeps the welcome HTML template aligned with the bundled module", () => {
    const fileHtml = readFileSync(WELCOME_HTML_PATH, "utf8");
    assert.equal(fileHtml, NEWSLETTER_WELCOME_HTML_TEMPLATE);
    assert.equal(fileHtml.includes("{{unsubscribe_url}}"), false);
    assert.equal(fileHtml.includes(NEWSLETTER_UNSUBSCRIBE_URL), true);
    assert.equal(fileHtml.includes(NEWSLETTER_WELCOME_HERO_URL), true);
    assert.equal(fileHtml.includes(NEWSLETTER_WELCOME_PREHEADER), true);
    assertNoEmDash("welcome html file", fileHtml);
    assertNoDining("welcome html file", fileHtml);
  });

  it("renders the visual welcome kit with exact subject, reply-to, and unsubscribe handling", () => {
    const email = buildNewsletterWelcomeEmail({
      email: "homeowner@napleslist.com",
      name: "Avery",
    });
    const copy = newsletterWelcomeEmailCopy(email);
    assert.equal(email.from, "Naples List <hello@napleslist.com>");
    assert.equal(RESEND_NEWSLETTER_FROM, "Naples List <hello@napleslist.com>");
    assert.equal(email.reply_to, "hello@napleslist.com");
    assert.equal(RESEND_NEWSLETTER_REPLY_TO, "hello@napleslist.com");
    assert.equal(email.subject, "You're on the Naples List (your Wednesday preview inside)");
    assert.equal(NEWSLETTER_WELCOME_SUBJECT, email.subject);
    assert.equal(email.html.includes(NEWSLETTER_WELCOME_HERO_URL), true);
    assert.equal(email.html.includes("Hi neighbor, I'm Patrick."), true);
    assert.equal(email.html.includes("Your Day 1 cheat sheet"), true);
    assert.equal(email.html.includes("https://napleslist.com/services"), true);
    assert.equal(email.html.includes("https://napleslist.com/guides/home-watch-cost"), true);
    assert.equal(email.html.includes("https://napleslist.com/guides"), true);
    assert.equal(email.html.includes("01. The Neighbor's Note"), true);
    assert.equal(email.html.includes("02. Listed 239 Pro Spotlight"), true);
    assert.equal(email.html.includes("Hit reply"), true);
    assert.equal(email.html.includes("Patrick"), true);
    assert.equal(email.html.includes("{{unsubscribe_url}}"), false);
    assert.equal(email.html.includes(NEWSLETTER_UNSUBSCRIBE_URL), true);
    assert.equal(email.headers["List-Unsubscribe"], NEWSLETTER_LIST_UNSUBSCRIBE_HEADER);
    assert.equal(
      email.headers["List-Unsubscribe"],
      "<mailto:hello@napleslist.com?subject=Unsubscribe%20from%20Naples%20List>",
    );

    assert.equal(email.text.includes("Hi neighbor, I'm Patrick."), true);
    assert.equal(email.text.includes("https://napleslist.com/services"), true);
    assert.equal(email.text.includes("https://napleslist.com/guides/home-watch-cost"), true);
    assert.equal(email.text.includes("https://napleslist.com/guides"), true);
    assert.equal(email.text.includes("01. The Neighbor's Note"), true);
    assert.equal(email.text.includes("02. Listed 239 Pro Spotlight"), true);
    assert.equal(email.text.includes("03. Collier County Cost and Storm Playbook"), true);
    assert.equal(email.text.includes("Hit reply"), true);
    assert.equal(email.text.includes("Patrick"), true);
    assert.equal(email.text.includes(`Unsubscribe: ${NEWSLETTER_UNSUBSCRIBE_URL}`), true);
    assert.equal(email.text.includes("{{unsubscribe_url}}"), false);

    assertNoEmDash("welcome subject", email.subject);
    assertNoEmDash("welcome text", email.text);
    assertNoEmDash("welcome html", email.html);
    assertNoEmDash("welcome copy", copy);
    assertNoDining("welcome text", email.text);
    assertNoDining("welcome html", email.html);
    assert.equal(findForbiddenPrivacyHash(copy), null);
    assert.equal(copy.includes("gmail.com"), false);
    assert.equal(copy.includes("hey.com"), false);
    assert.equal(copy.includes("{{unsubscribe_url}}"), false);
  });

  it("syncs a new real signup to the General segment and pauses the welcome email", async () => {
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
    assert.equal(result.welcomeSent, false);
    assert.equal(result.reason, "synced");
    assert.equal(result.segmentId, "seg_general_test");

    const contactCall = calls.find((call) => call.url.endsWith("/contacts"));
    assert.ok(contactCall);
    assert.deepEqual((contactCall.body as { segments: Array<{ id: string }> }).segments, [
      { id: "seg_general_test" },
    ]);
    const emailCall = calls.find((call) => call.url.endsWith("/emails"));
    assert.equal(emailCall, undefined);
  });

  it("sends the welcome email only when NEWSLETTER_WELCOME_EMAIL_ENABLED=1", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    process.env.RESEND_GENERAL_SEGMENT_ID = "seg_general_test";
    process.env.NEWSLETTER_WELCOME_EMAIL_ENABLED = "1";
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

    try {
      const result = await syncNewsletterSignupToResend({
        email: "Homeowner@NaplesList.com",
        name: "Avery Homeowner",
        source: "website",
        created: true,
      });
      assert.equal(result.welcomeSent, true);
      const emailCall = calls.find((call) => call.url.endsWith("/emails"));
      assert.ok(emailCall);
    } finally {
      delete process.env.NEWSLETTER_WELCOME_EMAIL_ENABLED;
    }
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
    assert.deepEqual(payload, { ok: true });
    const subscribers = await listSubscribers();
    assert.equal(subscribers.some((item) => item.email === email), true);
  });
});
