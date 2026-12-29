import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST as unlockPost } from "@/app/api/admin/session/route";
import {
  isStudioAuthorized,
  requestHasAdminKey,
} from "@/lib/admin-auth";
import {
  ADMIN_COOKIE,
  adminCookieSecure,
  adminKeyConfigured,
  adminKeysMatch,
  cookieValueFromHeader,
  parseCookieHeader,
} from "@/lib/admin-key";
import {
  ADMIN_LOGIN_LIMIT,
  resetAdminLoginThrottleForTests,
} from "@/lib/login-throttle";
import { middleware } from "@/middleware";

const ORIGINAL_ENV = { ...process.env };
const ADMIN_KEY = "studio-admin-auth-test-key";
const env = process.env as Record<string, string | undefined>;

afterEach(() => {
  resetAdminLoginThrottleForTests();
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
  env.NODE_ENV = "test";
});

function restoreNodeEnv(value: string | undefined) {
  if (value === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = value;
}

describe("admin auth fail-closed", () => {
  it("treats unset or empty ADMIN_ACCESS_KEY as unconfigured", () => {
    delete process.env.ADMIN_ACCESS_KEY;
    assert.equal(adminKeyConfigured(), false);
    process.env.ADMIN_ACCESS_KEY = "   ";
    assert.equal(adminKeyConfigured(), false);
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    assert.equal(adminKeyConfigured(), true);
  });

  it("fails open only when NODE_ENV=test and the key is missing", async () => {
    delete process.env.ADMIN_ACCESS_KEY;
    env.NODE_ENV = "test";
    assert.equal(
      requestHasAdminKey(new Request("http://localhost/api/health")),
      true,
    );
    assert.equal(await isStudioAuthorized(), true);

    const preview = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: "anything" }),
      }),
    );
    assert.equal(preview.status, 200);
    assert.deepEqual(await preview.json(), { ok: true, preview: true });
  });

  it("fails closed in non-test env when ADMIN_ACCESS_KEY is missing", async () => {
    delete process.env.ADMIN_ACCESS_KEY;
    env.NODE_ENV = "production";

    assert.equal(
      requestHasAdminKey(new Request("http://localhost/api/health")),
      false,
    );
    assert.equal(await isStudioAuthorized(), false);

    const unlock = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.10",
        },
        body: JSON.stringify({ key: "anything" }),
      }),
    );
    assert.equal(unlock.status, 503);

    const gated = middleware(
      new NextRequest("http://localhost/admin/vendors"),
    );
    assert.equal(gated.headers.get("x-middleware-rewrite")?.includes("/admin/lock"), true);

    restoreNodeEnv("test");
  });

  it("compares keys with timing-safe equal-length buffers", () => {
    assert.equal(adminKeysMatch(ADMIN_KEY, ADMIN_KEY), true);
    assert.equal(adminKeysMatch("studio-admin-auth-test-kez", ADMIN_KEY), false);
    assert.equal(adminKeysMatch("short", ADMIN_KEY), false);
    assert.equal(adminKeysMatch("", ADMIN_KEY), false);
    assert.equal(adminKeysMatch(null, ADMIN_KEY), false);
  });

  it("parses cookies by name instead of substring includes", () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    const parsed = parseCookieHeader(
      `other=1; ${ADMIN_COOKIE}=${ADMIN_KEY}; theme=dark`,
    );
    assert.equal(parsed[ADMIN_COOKIE], ADMIN_KEY);
    assert.equal(
      cookieValueFromHeader(`x${ADMIN_COOKIE}=${ADMIN_KEY}`, ADMIN_COOKIE),
      null,
    );

    const substringAttack = new Request("http://localhost/api/health", {
      headers: { cookie: `x${ADMIN_COOKIE}=${ADMIN_KEY}` },
    });
    assert.equal(requestHasAdminKey(substringAttack), false);

    const nestedValue = new Request("http://localhost/api/health", {
      headers: { cookie: `session=${ADMIN_COOKIE}=${ADMIN_KEY}` },
    });
    assert.equal(requestHasAdminKey(nestedValue), false);

    const realCookie = new Request("http://localhost/api/health", {
      headers: { cookie: `theme=dark; ${ADMIN_COOKIE}=${ADMIN_KEY}` },
    });
    assert.equal(requestHasAdminKey(realCookie), true);
  });

  it("accepts header, bearer, and cookie credentials with timing-safe compares", () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    assert.equal(
      requestHasAdminKey(
        new Request("http://localhost/api/health", {
          headers: { "x-admin-key": ADMIN_KEY },
        }),
      ),
      true,
    );
    assert.equal(
      requestHasAdminKey(
        new Request("http://localhost/api/health", {
          headers: { authorization: `Bearer ${ADMIN_KEY}` },
        }),
      ),
      true,
    );
    assert.equal(
      requestHasAdminKey(
        new Request("http://localhost/api/health", {
          headers: { "x-admin-key": "wrong-key-wrong-key-wrong" },
        }),
      ),
      false,
    );
  });

  it("middleware uses the request cookie API and locks when the key mismatches", () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    const locked = middleware(new NextRequest("http://localhost/admin"));
    assert.equal(
      locked.headers.get("x-middleware-rewrite")?.includes("/admin/lock"),
      true,
    );

    const unlocked = middleware(
      new NextRequest("http://localhost/admin", {
        headers: { cookie: `${ADMIN_COOKIE}=${ADMIN_KEY}` },
      }),
    );
    assert.equal(unlocked.headers.get("x-middleware-rewrite"), null);

    const lockPage = middleware(new NextRequest("http://localhost/admin/lock"));
    assert.equal(lockPage.headers.get("x-middleware-rewrite"), null);
  });

  it("sets httpOnly SameSite=Lax path=/ unlock cookies and Secure in production", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    env.NODE_ENV = "test";
    delete process.env.VERCEL_ENV;
    assert.equal(adminCookieSecure(), false);

    const local = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.20",
        },
        body: JSON.stringify({ key: ADMIN_KEY }),
      }),
    );
    assert.equal(local.status, 200);
    const localCookie = local.headers.get("set-cookie") ?? "";
    assert.match(localCookie, new RegExp(`${ADMIN_COOKIE}=${ADMIN_KEY}`));
    assert.match(localCookie, /HttpOnly/i);
    assert.match(localCookie, /SameSite=Lax/i);
    assert.match(localCookie, /Path=\//i);
    assert.equal(/;\s*Secure/i.test(localCookie), false);

    env.NODE_ENV = "production";
    process.env.VERCEL_ENV = "preview";
    assert.equal(adminCookieSecure(), true);
    const preview = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.21",
        },
        body: JSON.stringify({ key: ADMIN_KEY }),
      }),
    );
    const previewCookie = preview.headers.get("set-cookie") ?? "";
    assert.match(previewCookie, /Secure/i);
    restoreNodeEnv("test");
  });

  it("rejects an invalid unlock key", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    const response = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.30",
        },
        body: JSON.stringify({ key: "not-the-admin-key-value" }),
      }),
    );
    assert.equal(response.status, 401);
  });

  it("throttles POST /api/admin/session to 10 attempts per IP per window", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    const ip = "198.51.100.44";
    for (let i = 0; i < ADMIN_LOGIN_LIMIT; i += 1) {
      const response = await unlockPost(
        new Request("http://localhost/api/admin/session", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({
            key: i % 2 === 0 ? "wrong-admin-key-value!!" : ADMIN_KEY,
          }),
        }),
      );
      assert.notEqual(response.status, 429, `attempt ${i + 1} should not 429`);
    }
    const blocked = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({ key: ADMIN_KEY }),
      }),
    );
    assert.equal(blocked.status, 429);

    const otherIp = await unlockPost(
      new Request("http://localhost/api/admin/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.45",
        },
        body: JSON.stringify({ key: ADMIN_KEY }),
      }),
    );
    assert.equal(otherIp.status, 200);
  });
});
