import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type HttpMethod = (typeof HTTP_METHODS)[number];
type Classification = "admin" | "public";

/**
 * Every exported method on every src/app/api route.ts file must appear here.
 * Adding a route without classifying it fails the walk test below.
 */
const ROUTE_CLASSIFICATION: Record<
  string,
  Partial<Record<HttpMethod, Classification>>
> = {
  "src/app/api/actions/hey-draft/route.ts": { POST: "admin" },
  "src/app/api/admin/launch-readiness/route.ts": {
    GET: "admin",
    POST: "admin",
  },
  "src/app/api/admin/session/route.ts": { POST: "public" },
  "src/app/api/agent-callback/route.ts": { POST: "admin" },
  "src/app/api/applications/route.ts": { POST: "public" },
  "src/app/api/decisions/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/deliverables/route.ts": { POST: "admin" },
  "src/app/api/demand-radar/promote/route.ts": { POST: "admin" },
  "src/app/api/demand-radar/route.ts": { GET: "admin", POST: "admin" },
  "src/app/api/exceptions/route.ts": { GET: "admin" },
  "src/app/api/health/route.ts": { GET: "admin" },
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
  "pfollen@hey.com",
  "patrick@napleslist.com",
  "courtney@",
  "@gmail.com",
  "decisionMakerEmail",
  "decisionMakerName",
  "decisionMakerPhone",
  "decisionMakerTitle",
  "pipelineStage",
  "hey draft",
  "outreach draft",
  "draftBody",
  "draft_body",
] as const;

const ADMIN_KEY = "studio-test-key-api-route-auth";
const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;
const ORIGINAL_STRIPE = process.env.STRIPE_WEBHOOK_SECRET;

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

function exportedMethods(source: string): HttpMethod[] {
  const found = new Set<HttpMethod>();
  for (const method of HTTP_METHODS) {
    const pattern = new RegExp(
      `export\\s+async\\s+function\\s+${method}\\s*\\(`,
    );
    if (pattern.test(source)) found.add(method);
  }
  return HTTP_METHODS.filter((method) => found.has(method));
}

function routeUrl(relativePath: string): string {
  const apiPath = relativePath
    .replace(/^src\/app/, "")
    .replace(/\/route\.(ts|js)$/, "");
  return `http://napleslist.test${apiPath}`;
}

function probeRequest(relativePath: string, method: HttpMethod): Request {
  const url = routeUrl(relativePath);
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
  for (const needle of PRIVATE_NEEDLES) {
    assert.equal(
      lower.includes(needle.toLowerCase()),
      false,
      `${label} leaked ${needle}`,
    );
  }
}

afterEach(() => {
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
  if (ORIGINAL_STRIPE === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = ORIGINAL_STRIPE;
});

describe("API route auth classification", () => {
  it("classifies every route file method as admin or public", () => {
    const files = walkRouteFiles(apiRoot);
    assert.ok(files.length > 0, "expected API route files");

    const seen = new Set<string>();
    for (const file of files) {
      const relativePath = relative(repoRoot, file).replaceAll("\\", "/");
      seen.add(relativePath);
      const source = readFileSync(file, "utf8");
      const methods = exportedMethods(source);
      assert.ok(
        methods.length > 0,
        `${relativePath} exports no HTTP handlers`,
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
        assert.equal(
          source.includes("requestHasAdminKey"),
          true,
          `${relativePath} has admin methods but does not use requestHasAdminKey`,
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

    const files = walkRouteFiles(apiRoot);
    for (const file of files) {
      const relativePath = relative(repoRoot, file).replaceAll("\\", "/");
      const classified = ROUTE_CLASSIFICATION[relativePath];
      assert.ok(classified, relativePath);

      const moduleUrl = pathToFileURL(file).href;
      const handlers = (await import(moduleUrl)) as Partial<
        Record<HttpMethod, (request: Request) => Promise<Response>>
      >;

      for (const method of HTTP_METHODS) {
        const kind = classified[method];
        if (!kind) continue;
        const handler = handlers[method];
        assert.ok(handler, `${relativePath} missing ${method} export`);

        const response = await handler(probeRequest(relativePath, method));
        const body = await response.text();
        const label = `${method} ${relativePath}`;

        if (kind === "admin") {
          assert.equal(
            response.status,
            401,
            `${label} should return 401 unauthenticated (got ${response.status}: ${body.slice(0, 200)})`,
          );
        }

        assertNoPrivateData(label, body);
      }
    }
  });
});
