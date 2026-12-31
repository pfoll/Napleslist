import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";

function requestFor(host: string, path = "/", search = "") {
  const url = new URL(`https://${host}${path}${search}`);
  return new NextRequest(url, {
    headers: {
      host,
      "x-forwarded-host": host,
    },
  });
}

describe("host canonical middleware", () => {
  it("308 redirects the v0 production alias and www variant to the apex", () => {
    for (const host of [
      "v0-naples-list.vercel.app",
      "www.v0-naples-list.vercel.app",
    ]) {
      const response = middleware(
        requestFor(host, "/services/southern-electric-llc", "?utm=1"),
      );
      assert.equal(response.status, 308, host);
      assert.equal(
        response.headers.get("location"),
        "https://napleslist.com/services/southern-electric-llc?utm=1",
        host,
      );
    }
  });

  it("keeps preview hosts reachable with X-Robots-Tag noindex", () => {
    const response = middleware(
      requestFor(
        "v0-naples-list-git-cursor-traff-328061-patrick-follens-projects.vercel.app",
        "/services",
      ),
    );
    assert.equal(response.status, 200);
    assert.match(
      response.headers.get("x-robots-tag") ?? "",
      /noindex/i,
    );
  });

  it("leaves apex API routes alone without noindex", () => {
    const response = middleware(
      requestFor("napleslist.com", "/api/stripe-webhook"),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-robots-tag"), null);
  });

  it("308 redirects category aliases to the normalized slug and keeps the query", () => {
    const response = middleware(
      requestFor("napleslist.com", "/services/category/Plumbing", "?utm=test"),
    );
    assert.equal(response.status, 308);
    assert.equal(
      response.headers.get("location"),
      "https://napleslist.com/services/category/plumbing?utm=test",
    );
  });

  it("leaves already-normalized category slugs alone", () => {
    const response = middleware(
      requestFor("napleslist.com", "/services/category/plumbing", "?ref=1"),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("location"), null);
  });

  it("still gates Studio paths and no longer uses the admin-only matcher", () => {
    const source = readFileSync(
      new URL("../middleware.ts", import.meta.url),
      "utf8",
    );
    assert.equal(source.includes('pathname = "/admin/lock"'), true);
    assert.equal(source.includes("v0-naples-list.vercel.app"), true);
    assert.equal(source.includes("X-Robots-Tag"), true);
    assert.equal(
      source.includes('matcher: ["/admin", "/admin/:path*"]'),
      false,
    );
  });
});
