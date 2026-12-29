import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST as postApplication } from "../app/api/applications/route";
import { POST as postNewsletter } from "../app/api/newsletter/route";
import { POST as postVendorEvent } from "../app/api/vendor-events/route";
import {
  clientIpFromRequest,
  guardPublicPost,
  honeypotFilled,
  publicPostOriginAllowed,
} from "./public-post-guard";
import {
  consumeFixedWindow,
  resetRateLimitForTests,
  setRateLimitNowForTests,
} from "./rate-limit";
import { listApplications, listSubscribers } from "./store";
import { peekOpsUsagePending, resetOpsUsageForTests } from "./ops-usage";

afterEach(() => {
  resetRateLimitForTests();
  resetOpsUsageForTests();
});

function jsonRequest(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("public POST origin, honeypot, and rate limit", () => {
  it("allows napleslist.com Origin and Referer, plus localhost outside production", () => {
    const production = { NODE_ENV: "production" };
    assert.equal(
      publicPostOriginAllowed(
        jsonRequest("https://napleslist.com/api/newsletter", { email: "a@b.c" }, {
          Origin: "https://napleslist.com",
        }),
        production,
      ),
      true,
    );
    assert.equal(
      publicPostOriginAllowed(
        jsonRequest("https://napleslist.com/api/newsletter", { email: "a@b.c" }, {
          Referer: "https://www.napleslist.com/newsletter",
        }),
        production,
      ),
      true,
    );
    assert.equal(
      publicPostOriginAllowed(
        jsonRequest("https://napleslist.com/api/newsletter", { email: "a@b.c" }, {
          Origin: "https://evil.example",
        }),
        production,
      ),
      false,
    );
    assert.equal(
      publicPostOriginAllowed(
        jsonRequest("https://napleslist.com/api/newsletter", { email: "a@b.c" }, {
          Origin: "http://localhost:3000",
        }),
        production,
      ),
      false,
    );

    const development = { NODE_ENV: "development" };
    assert.equal(
      publicPostOriginAllowed(
        jsonRequest("http://localhost:3000/api/newsletter", { email: "a@b.c" }, {
          Origin: "http://localhost:3000",
        }),
        development,
      ),
      true,
    );
    assert.equal(
      publicPostOriginAllowed(
        jsonRequest("http://127.0.0.1:3000/api/newsletter", { email: "a@b.c" }, {
          Referer: "http://127.0.0.1:3000/",
        }),
        development,
      ),
      true,
    );
  });

  it("allows missing Origin and Referer only in NODE_ENV=test", () => {
    const request = jsonRequest("http://napleslist.test/api/newsletter", {
      email: "a@b.c",
    });
    assert.equal(publicPostOriginAllowed(request, { NODE_ENV: "test" }), true);
    assert.equal(publicPostOriginAllowed(request, { NODE_ENV: "production" }), false);
  });

  it("treats company_website and website_url as honeypot fields", () => {
    assert.equal(honeypotFilled({ email: "a@b.c" }), false);
    assert.equal(honeypotFilled({ company_website: "" }), false);
    assert.equal(honeypotFilled({ company_website: "https://spam.test" }), true);
    assert.equal(honeypotFilled({ website_url: "https://spam.test" }), true);
  });

  it("reads the first x-forwarded-for hop as the client IP", () => {
    const request = jsonRequest(
      "http://napleslist.test/api/newsletter",
      { email: "a@b.c" },
      { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    );
    assert.equal(clientIpFromRequest(request), "203.0.113.9");
  });

  it("uses 1 command after the first window hit and 2 on the first hit", async () => {
    resetOpsUsageForTests();
    const first = await consumeFixedWindow({
      bucket: "applications",
      id: "198.51.100.10",
      limit: 20,
    });
    assert.equal(first.allowed, true);
    assert.equal(first.count, 1);
    assert.equal(first.commands, 2);
    const second = await consumeFixedWindow({
      bucket: "applications",
      id: "198.51.100.10",
      limit: 20,
    });
    assert.equal(second.count, 2);
    assert.equal(second.commands, 1);
    assert.equal(peekOpsUsagePending() >= 3, true);
  });

  it("rejects the 21st public POST in the hour with 429", async () => {
    const ip = "198.51.100.20";
    for (let i = 0; i < 20; i += 1) {
      const allowed = await guardPublicPost(
        jsonRequest(
          "http://napleslist.test/api/newsletter",
          { email: `reader-${i}@napleslist.com` },
          { "x-forwarded-for": ip },
        ),
        { bucket: "newsletter" },
      );
      assert.equal(allowed.allowed, true);
    }
    const blocked = await guardPublicPost(
      jsonRequest(
        "http://napleslist.test/api/newsletter",
        { email: "reader-overflow@napleslist.com" },
        { "x-forwarded-for": ip },
      ),
      { bucket: "newsletter" },
    );
    assert.equal(blocked.allowed, false);
    if (!blocked.allowed) {
      assert.equal(blocked.response.status, 429);
    }
  });

  it("resets the fixed window after an hour", async () => {
    let now = Date.parse("2026-12-29T15:00:00.000Z");
    setRateLimitNowForTests(() => now);
    const first = await consumeFixedWindow({
      bucket: "newsletter",
      id: "198.51.100.30",
      limit: 1,
    });
    assert.equal(first.allowed, true);
    const blocked = await consumeFixedWindow({
      bucket: "newsletter",
      id: "198.51.100.30",
      limit: 1,
    });
    assert.equal(blocked.allowed, false);
    now += 60 * 60 * 1000;
    const nextWindow = await consumeFixedWindow({
      bucket: "newsletter",
      id: "198.51.100.30",
      limit: 1,
    });
    assert.equal(nextWindow.allowed, true);
    assert.equal(nextWindow.count, 1);
  });

  it("returns 403 for a foreign Origin on applications, newsletter, and vendor-events", async () => {
    const headers = { Origin: "https://evil.example" };
    const application = await postApplication(
      jsonRequest(
        "https://napleslist.com/api/applications",
        {
          kind: "quote-request",
          name: "Avery Homeowner",
          email: "avery@example.com",
          message: "Need AC help.",
        },
        headers,
      ),
    );
    const newsletter = await postNewsletter(
      jsonRequest(
        "https://napleslist.com/api/newsletter",
        { email: "reader@napleslist.com" },
        headers,
      ),
    );
    const vendorEvent = await postVendorEvent(
      jsonRequest(
        "https://napleslist.com/api/vendor-events",
        {
          vendorSlug: "catalyst-air-conditioning",
          eventType: "profile_views",
        },
        headers,
      ),
    );
    assert.equal(application.status, 403);
    assert.equal(newsletter.status, 403);
    assert.equal(vendorEvent.status, 403);
  });

  it("silently accepts a filled honeypot without storing the application or subscriber", async () => {
    const email = `bot-${Date.now()}@napleslist.com`;
    const beforeApps = await listApplications();
    const beforeSubs = await listSubscribers();

    const application = await postApplication(
      jsonRequest("http://napleslist.test/api/applications", {
        kind: "quote-request",
        name: "Bot",
        email,
        message: "spam",
        company_website: "https://spam.test",
      }),
    );
    assert.equal(application.status, 200);
    assert.deepEqual(await application.json(), { ok: true });

    const newsletter = await postNewsletter(
      jsonRequest("http://napleslist.test/api/newsletter", {
        email,
        website_url: "https://spam.test",
      }),
    );
    assert.equal(newsletter.status, 200);
    assert.deepEqual(await newsletter.json(), { ok: true });

    const afterApps = await listApplications();
    const afterSubs = await listSubscribers();
    assert.equal(afterApps.length, beforeApps.length);
    assert.equal(afterSubs.some((item) => item.email === email), false);
    assert.equal(beforeSubs.some((item) => item.email === email), false);
  });
});
