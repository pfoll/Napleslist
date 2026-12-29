import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { DELETE, POST } from "../app/api/newsletter/route";
import { resetRateLimitForTests } from "./rate-limit";
import { bindResendFetchForTests, resetResendNewsletterForTests } from "./resend-newsletter";
import { addSubscriber, listSubscribers } from "./store";

const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;
const ORIGINAL_RESEND = process.env.RESEND_API_KEY;
const ADMIN_KEY = "studio-test-key-newsletter";

afterEach(() => {
  resetResendNewsletterForTests();
  resetRateLimitForTests();
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
  if (ORIGINAL_RESEND === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = ORIGINAL_RESEND;
});

async function seedSubscriber(email: string) {
  await addSubscriber({
    id: `sub-${email}-${Date.now()}`,
    email,
    source: "website",
    createdAt: new Date().toISOString(),
  });
}

describe("admin DELETE /api/newsletter", () => {
  it("returns 401 when the admin key is missing or wrong", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    const unauthorized = await DELETE(
      new Request("http://napleslist.test/api/newsletter", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domains: ["example.com"] }),
      }),
    );
    assert.equal(unauthorized.status, 401);

    const wrong = await DELETE(
      new Request("http://napleslist.test/api/newsletter", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer wrong-key",
        },
        body: JSON.stringify({ domains: ["example.com"] }),
      }),
    );
    assert.equal(wrong.status, 401);
  });

  it("deletes by emails and domains while preserving valid subscribers", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    process.env.RESEND_API_KEY = "re_test_mock";
    const resendCalls: string[] = [];
    bindResendFetchForTests(async (input) => {
      resendCalls.push(String(input));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const stamp = Date.now();
    const keep = `keep-${stamp}@napleslist.com`;
    const exampleEmail = `Cleanup-${stamp}@Example.com`;
    const mailchuweeEmail = `qa-${stamp}@mailchuwee.com`;
    const extraExample = `other-${stamp}@example.com`;
    await seedSubscriber(keep);
    await seedSubscriber(exampleEmail.toLowerCase());
    await seedSubscriber(mailchuweeEmail);
    await seedSubscriber(extraExample);

    const byEmail = await DELETE(
      new Request("http://napleslist.test/api/newsletter", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({ emails: [exampleEmail] }),
      }),
    );
    assert.equal(byEmail.status, 200);
    const emailPayload = await byEmail.json();
    assert.equal(emailPayload.ok, true);
    assert.equal(emailPayload.removedCount, 1);
    assert.equal(
      emailPayload.removedEmails.map((value: string) => value.toLowerCase()).includes(
        exampleEmail.toLowerCase(),
      ),
      true,
    );

    const byDomain = await DELETE(
      new Request("http://napleslist.test/api/newsletter", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
          cookie: `nl_studio=${ADMIN_KEY}`,
        },
        body: JSON.stringify({ domains: ["EXAMPLE.COM", "mailchuwee.com"] }),
      }),
    );
    assert.equal(byDomain.status, 200);
    const domainPayload = await byDomain.json();
    assert.equal(domainPayload.ok, true);
    assert.equal(domainPayload.removedCount >= 2, true);
    assert.equal(
      domainPayload.removedEmails.some((value: string) =>
        value.toLowerCase().endsWith("@mailchuwee.com"),
      ),
      true,
    );

    const remaining = await listSubscribers();
    assert.equal(remaining.some((item) => item.email === keep), true);
    assert.equal(
      remaining.some((item) => item.email.endsWith("@example.com")),
      false,
    );
    assert.equal(
      remaining.some((item) => item.email.endsWith("@mailchuwee.com")),
      false,
    );
    assert.equal(domainPayload.remainingCount, remaining.length);
    assert.equal(resendCalls.length, 0);
  });

  it("still accepts a public POST without sending mail for disposable addresses", async () => {
    process.env.RESEND_API_KEY = "re_test_mock";
    const calls: string[] = [];
    bindResendFetchForTests(async (input) => {
      calls.push(String(input));
      return new Response("{}", { status: 200 });
    });
    const email = `guard-${Date.now()}@example.com`;
    const response = await POST(
      new Request("http://napleslist.test/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(calls.length, 0);
  });
});
