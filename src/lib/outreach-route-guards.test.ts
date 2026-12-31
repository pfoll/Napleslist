import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { POST as heyDraftPost } from "@/app/api/actions/hey-draft/route";
import { POST as deliverablesPost } from "@/app/api/deliverables/route";
import {
  emailRecipientAddress,
  isPhoneLike,
  isValidEmail,
} from "@/lib/outreach-channel";
import { resetNaplesListStoreMemoryForTests } from "@/lib/store";

const ADMIN_KEY = "studio-test-key-outreach-guards";
const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;
const ORIGINAL_WEBHOOK_URL = process.env.GROK_WEBHOOK_URL;
const ORIGINAL_WEBHOOK_SECRET = process.env.GROK_WEBHOOK_SECRET;

function adminRequest(url: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-admin-key": ADMIN_KEY,
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
  delete process.env.GROK_WEBHOOK_URL;
  delete process.env.GROK_WEBHOOK_SECRET;
  resetNaplesListStoreMemoryForTests();
});

afterEach(() => {
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
  if (ORIGINAL_WEBHOOK_URL === undefined) delete process.env.GROK_WEBHOOK_URL;
  else process.env.GROK_WEBHOOK_URL = ORIGINAL_WEBHOOK_URL;
  if (ORIGINAL_WEBHOOK_SECRET === undefined) delete process.env.GROK_WEBHOOK_SECRET;
  else process.env.GROK_WEBHOOK_SECRET = ORIGINAL_WEBHOOK_SECRET;
  resetNaplesListStoreMemoryForTests();
});

describe("outreach email and phone format", () => {
  it("accepts a mailbox and a display-name recipient, and rejects a phone", () => {
    assert.equal(isValidEmail("desk@example.com"), true);
    assert.equal(isValidEmail("(239) 555-0100"), false);
    assert.equal(isPhoneLike("(239) 555-0100"), true);
    assert.equal(isPhoneLike("desk@example.com"), false);
    assert.equal(emailRecipientAddress("desk@example.com"), "desk@example.com");
    assert.equal(
      emailRecipientAddress("Front Desk <desk@example.com>"),
      "desk@example.com",
    );
    assert.equal(emailRecipientAddress("(239) 555-0100"), null);
    assert.equal(emailRecipientAddress("not-an-email"), null);
  });

  it("rejects malformed email shapes", () => {
    for (const value of [
      "desk@",
      "@example.com",
      "desk@example",
      "desk example.com",
      "desk@@example.com",
      "Front Desk <desk@>",
      "not-an-email",
    ]) {
      assert.equal(isValidEmail(value), false, value);
      assert.equal(emailRecipientAddress(value), null, value);
    }
  });

  it("rejects malformed phone shapes", () => {
    for (const value of ["123", "ext", "N/A", "abc-defg", "12-34"]) {
      assert.equal(isPhoneLike(value), false, value);
    }
  });
});

describe("HEY draft recipient guard", () => {
  it("rejects a phone number in the email recipient field", async () => {
    const response = await heyDraftPost(
      adminRequest("http://localhost/api/actions/hey-draft", {
        to: "(239) 555-0100",
        subject: "Founding seat",
        body: "Hello",
      }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /valid email/i);
  });

  it("rejects a malformed email recipient", async () => {
    const response = await heyDraftPost(
      adminRequest("http://localhost/api/actions/hey-draft", {
        to: "desk@",
        subject: "Founding seat",
        body: "Hello",
      }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /valid email/i);
  });

  it("lets a valid mailbox past the recipient guard", async () => {
    const response = await heyDraftPost(
      adminRequest("http://localhost/api/actions/hey-draft", {
        to: "desk@example.com",
        subject: "Founding seat",
        body: "Hello",
      }),
    );
    assert.notEqual(response.status, 400);
    const payload = (await response.json()) as { to?: string; draftOnly?: boolean };
    assert.equal(payload.to, "desk@example.com");
    assert.equal(payload.draftOnly, true);
  });
});

describe("deliverable channel guard", () => {
  const exceptionId = "ex-nbs-phone";

  it("rejects a phone number on an email draft", async () => {
    const response = await deliverablesPost(
      adminRequest("http://localhost/api/deliverables", {
        exceptionId,
        action: "save_edits",
        deliverable: {
          channel: "email",
          to: "(239) 555-0100",
          subject: "Draft",
          body: "Hello",
        },
      }),
    );
    assert.equal(response.status, 400);
  });

  it("rejects a malformed email on an email draft", async () => {
    const response = await deliverablesPost(
      adminRequest("http://localhost/api/deliverables", {
        exceptionId,
        action: "save_edits",
        deliverable: {
          channel: "email",
          to: "desk@",
          subject: "Draft",
          body: "Hello",
        },
      }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /valid email/i);
  });

  it("rejects saving a non-email draft to HEY", async () => {
    // Empty `to` so format checks do not mask the channel guard: without it,
    // an SMS save_hey_draft would return 200.
    const response = await deliverablesPost(
      adminRequest("http://localhost/api/deliverables", {
        exceptionId,
        action: "save_hey_draft",
        deliverable: {
          channel: "sms",
          to: "",
          subject: "",
          body: "Hello",
        },
      }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /Only email drafts/i);
  });

  it("rejects an email address on an SMS draft", async () => {
    const response = await deliverablesPost(
      adminRequest("http://localhost/api/deliverables", {
        exceptionId,
        action: "save_edits",
        deliverable: {
          channel: "sms",
          to: "desk@example.com",
          subject: "",
          body: "Hello",
        },
      }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /phone number/i);
  });

  it("rejects a malformed phone on an SMS draft", async () => {
    const response = await deliverablesPost(
      adminRequest("http://localhost/api/deliverables", {
        exceptionId,
        action: "save_edits",
        deliverable: {
          channel: "sms",
          to: "123",
          subject: "",
          body: "Hello",
        },
      }),
    );
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error?: string };
    assert.match(payload.error ?? "", /phone number/i);
  });
});
