import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { founderContactEmail } from "./founder-contact";
import { findForbiddenPrivacyHash } from "./privacy-hash";
import { resetRateLimitForTests } from "./rate-limit";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type HttpMethod = (typeof HTTP_METHODS)[number];
type Classification = "admin" | "public";
type RouteHandler = (request: Request) => Promise<Response>;

/**
 * Every exported method on every src/app/api route.ts file must appear here.
 * Adding a route without classifying it fails the walk test below.
 */
const ROUTE_CLASSIFICATION: Record<
  string,
  Partial<Record<HttpMethod, Classification>>
> = {
  "src/app/api/actions/hey-draft/route.ts": { POST: "admin" },
  "src/app/api/admin/client-errors/route.ts": { POST: "admin" },
  "src/app/api/admin/follow-ups/route.ts": { POST: "admin" },
  "src/app/api/admin/interactions/route.ts": { DELETE: "admin" },
  "src/app/api/admin/studio-settings/route.ts": { POST: "admin" },
  "src/app/api/admin/vendor-drafts/route.ts": { POST: "admin" },
  "src/app/api/admin/launch-readiness/route.ts": {
    GET: "admin",
    POST: "admin",
  },
  "src/app/api/admin/session/route.ts": { POST: "public" },
  "src/app/api/admin/ops-export/route.ts": { GET: "admin" },
  "src/app/api/admin/ops-import/route.ts": { POST: "admin" },
  "src/app/api/admin/referral-snapshot/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/admin/storage-health/route.ts": { GET: "admin" },
  "src/app/api/agent-callback/route.ts": { POST: "admin" },
  "src/app/api/cron/stripe-reconcile/route.ts": { GET: "admin" },
  "src/app/api/cron/indexnow/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/applications/route.ts": { POST: "public" },
  "src/app/api/decisions/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/deliverables/route.ts": { POST: "admin" },
  "src/app/api/demand-radar/promote/route.ts": { POST: "admin" },
  "src/app/api/demand-radar/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/exceptions/route.ts": { GET: "admin" },
  "src/app/api/health/route.ts": { GET: "admin" },
  "src/app/api/ping/route.ts": { GET: "public" },
  "src/app/api/ideas/route.ts": { GET: "admin", POST: "admin", PATCH: "admin" },
  "src/app/api/interactions/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/newsletter/route.ts": {
    GET: "admin",
    POST: "public",
    DELETE: "admin",
  },
  "src/app/api/relationships/route.ts": {
    GET: "admin",
    POST: "admin",
    PATCH: "admin",
  },
  "src/app/api/rules/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/stripe-webhook/route.ts": { POST: "public" },
  "src/app/api/vendor-events/route.ts": { POST: "public" },
  "src/app/api/vendors/decision-makers/route.ts": {
    GET: "admin",
    POST: "admin",
    PUT: "admin",
  },
  "src/app/api/vendors/route.ts": {
    GET: "admin",
    POST: "admin",
    PATCH: "admin",
    DELETE: "admin",
  },
  "src/app/api/webhook-test/route.ts": { POST: "admin" },
  "src/app/api/weights/route.ts": { GET: "admin", POST: "admin" },
};

const PRIVATE_NEEDLES = [
  founderContactEmail(),
  "patrick@napleslist.com",
  "courtney@",
  "@gmail.com",
  "decisionMakerEmail",
  "decisionMakerName",
  "decisionMakerPhone",
  "decisionMakerTitle",
  "decisionMakerStatus",
  "contactName",
  "contactRole",
  "officeEmail",
  "officePhone",
  "emailType",
  "recommendedChannel",
  "personalizationHook",
  "sourceNote",
  "sourceUrls",
  "pipelineStage",
  "deliverable",
  "heyDraftUrl",
  "heyDraftId",
  '"body"',
  "subscribers",
  "totalSubscribers",
  '"subscriber"',
] as const;

const ADMIN_KEY = "studio-test-key-api-route-auth";
const SYNC_SECRET = "a".repeat(64);
const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;
const ORIGINAL_STRIPE = process.env.STRIPE_WEBHOOK_SECRET;
const ORIGINAL_SYNC = process.env.OPS_SYNC_SECRET;
const ORIGINAL_CRON = process.env.CRON_SECRET;
const SYNC_OR_CRON_ROUTES = new Set([
  "src/app/api/admin/ops-export/route.ts",
  "src/app/api/admin/ops-import/route.ts",
  "src/app/api/cron/stripe-reconcile/route.ts",
  "src/app/api/cron/indexnow/route.ts",
]);

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const apiRoot = join(repoRoot, "src", "app", "api");

function walkRouteFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...walkRouteFiles(full));
    else if (entry === "route.ts" || entry === "route.js") files.push(full);
  }
  return files.sort();
}

function exportedMethodsFromModule(
  handlers: Record<string, unknown>,
): HttpMethod[] {
  return HTTP_METHODS.filter((method) => typeof handlers[method] === "function");
}

function routeUrl(relativePath: string): string {
  const apiPath = relativePath
    .replace(/^src\/app/, "")
    .replace(/\/route\.(ts|js)$/, "");
  return `http://napleslist.test${apiPath}`;
}

function probeRequest(relativePath: string, method: HttpMethod): Request {
  const url = routeUrl(relativePath);
  const stamp = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

  if (relativePath.endsWith("newsletter/route.ts") && method === "POST") {
    return new Request(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `auth-probe-${stamp}@example.com`,
        source: "api-route-auth-test",
      }),
    });
  }

  if (relativePath.endsWith("applications/route.ts") && method === "POST") {
    return new Request(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "quote-request",
        name: "Auth Probe",
        email: `auth-probe-${stamp}@example.com`,
        message: "Need a callback for AC service.",
      }),
    });
  }

  if (relativePath.endsWith("vendor-events/route.ts") && method === "POST") {
    return new Request(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorSlug: "vicky-cleaning",
        eventType: "profile_views",
      }),
    });
  }

  if (method === "GET" || method === "DELETE") {
    return new Request(url, { method });
  }

  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
}

function assertNoPrivateData(label: string, body: string) {
  const lower = body.toLowerCase();
  assert.equal(
    findForbiddenPrivacyHash(body),
    null,
    `${label} matches a forbidden privacy content hash`,
  );
  for (const needle of PRIVATE_NEEDLES) {
    assert.equal(
      lower.includes(needle.toLowerCase()),
      false,
      `${label} leaked ${needle}`,
    );
  }
  assert.equal(
    lower.includes("deliverable.body") || /"deliverable"\s*:\s*\{[^}]*"body"/i.test(body),
    false,
    `${label} leaked deliverable.body`,
  );
}

function expectsSuccessfulPublicProbe(relativePath: string, method: HttpMethod) {
  return (
    (method === "GET" && relativePath.endsWith("ping/route.ts")) ||
    (method === "POST" &&
      (relativePath.endsWith("newsletter/route.ts") ||
        relativePath.endsWith("applications/route.ts") ||
        false))
  );
}

afterEach(() => {
  resetRateLimitForTests();
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
  if (ORIGINAL_STRIPE === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = ORIGINAL_STRIPE;
  if (ORIGINAL_SYNC === undefined) delete process.env.OPS_SYNC_SECRET;
  else process.env.OPS_SYNC_SECRET = ORIGINAL_SYNC;
  if (ORIGINAL_CRON === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = ORIGINAL_CRON;
});

describe("API route auth classification", () => {
  it("classifies every route file method as admin or public", async () => {
    const files = walkRouteFiles(apiRoot);
    assert.ok(files.length > 0, "expected API route files");

    const seen = new Set<string>();
    for (const file of files) {
      const relativePath = relative(repoRoot, file).replaceAll("\\", "/");
      seen.add(relativePath);
      const source = readFileSync(file, "utf8");
      const handlers = (await import(pathToFileURL(file).href)) as Record<
        string,
        unknown
      >;
      const methods = exportedMethodsFromModule(handlers);
      assert.ok(
        methods.length > 0,
        `${relativePath} exports no HTTP handlers (checked module exports, including export const)`,
      );
      const classified = ROUTE_CLASSIFICATION[relativePath];
      assert.ok(
        classified,
        `${relativePath} is missing from ROUTE_CLASSIFICATION`,
      );
      for (const method of methods) {
        assert.ok(
          classified[method],
          `${relativePath} ${method} is not classified as admin or public`,
        );
      }
      for (const method of Object.keys(classified) as HttpMethod[]) {
        assert.ok(
          methods.includes(method),
          `${relativePath} classifies ${method} but does not export it`,
        );
      }
      if (Object.values(classified).includes("admin")) {
        const usesAdminKey = source.includes("requestHasAdminKey");
        const usesSyncSecret =
          source.includes("authorizeOpsSync") ||
          source.includes("authorizeCronOrSync");
        assert.equal(
          usesAdminKey || usesSyncSecret,
          true,
          `${relativePath} has admin methods but does not use requestHasAdminKey or sync/cron auth`,
        );
      }
    }

    for (const relativePath of Object.keys(ROUTE_CLASSIFICATION)) {
      assert.ok(
        seen.has(relativePath),
        `ROUTE_CLASSIFICATION lists missing file ${relativePath}`,
      );
    }
  });

  it("returns 401 for unauthenticated admin routes and keeps public responses private-data-free", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_api_route_auth";
    process.env.OPS_SYNC_SECRET = SYNC_SECRET;
    process.env.CRON_SECRET = SYNC_SECRET;
    process.env.REFERRAL_SNAPSHOT_SECRET = "referral-snapshot-test-secret";

    const files = walkRouteFiles(apiRoot);
    for (const file of files) {
      const relativePath = relative(repoRoot, file).replaceAll("\\", "/");
      const classified = ROUTE_CLASSIFICATION[relativePath];
      assert.ok(classified, relativePath);

      const handlers = (await import(pathToFileURL(file).href)) as Partial<
        Record<HttpMethod, RouteHandler>
      >;
      const methods = exportedMethodsFromModule(
        handlers as Record<string, unknown>,
      );

      for (const method of methods) {
        const kind = classified[method];
        assert.ok(kind, `${relativePath} ${method} unclassified`);
        const handler = handlers[method];
        assert.ok(handler, `${relativePath} missing ${method} export`);

        const response = await handler(probeRequest(relativePath, method));
        const body = await response.text();
        const label = `${method} ${relativePath}`;

        if (kind === "admin") {
          // Sync/cron routes use Bearer secrets (not the Studio cookie) and
          // return 401 when the secret is configured but the probe has none.
          assert.equal(
            response.status,
            401,
            `${label} should return 401 unauthenticated (got ${response.status}: ${body.slice(0, 200)})`,
          );
          if (SYNC_OR_CRON_ROUTES.has(relativePath)) {
            assert.match(body, /Unauthorized/i, label);
          }
        }

        if (expectsSuccessfulPublicProbe(relativePath, method)) {
          assert.equal(
            response.status,
            200,
            `${label} should succeed unauthenticated (got ${response.status}: ${body.slice(0, 200)})`,
          );
          const payload = JSON.parse(body) as Record<string, unknown>;
          assert.equal(payload.ok, true, label);

          if (relativePath.endsWith("newsletter/route.ts")) {
            assert.deepEqual(payload, { ok: true }, label);
            assert.equal("subscriber" in payload, false, label);
            assert.equal("subscribers" in payload, false, label);
            assert.equal("totalSubscribers" in payload, false, label);
            assert.equal("created" in payload, false, label);
            assert.equal("webhook" in payload, false, label);
          }

          if (relativePath.endsWith("applications/route.ts")) {
            assert.equal("webhook" in payload, false, label);
          }

          if (relativePath.endsWith("vendor-events/route.ts")) {
            assert.equal(response.status, 204, label);
          }

          if (relativePath.endsWith("ping/route.ts")) {
            assert.deepEqual(payload, { ok: true }, label);
          }
        }

        assertNoPrivateData(label, body);
      }
    }
  });
});
