import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  STUDIO_CLIENT_ERROR_MAX_PER_LOAD,
  buildStudioClientErrorPayload,
  classifyStudioClientErrorMessage,
  isStudioHydrationOrRecoverableMessage,
  shouldReportStudioClientError,
} from "./studio-client-errors";

describe("studio client error payload builder", () => {
  it("builds a structured Studio-only payload from a hydration message", () => {
    const payload = buildStudioClientErrorPayload(
      {
        message: "Minified React error #418; visit https://react.dev/errors/418?args[]=HTML",
        digest: "abc123",
        componentStack: "at VendorStudio",
        url: "https://napleslist.com/admin/vendors",
        viewport: { width: 390, height: 844 },
        timezone: "America/New_York",
        locale: "en-US",
        userAgent: "Mozilla/5.0",
      },
      new Date("2026-12-29T05:00:00.000Z"),
    );

    assert.equal(payload.source, "studio-client");
    assert.equal(payload.kind, "hydration");
    assert.match(payload.message, /#418/);
    assert.equal(payload.digest, "abc123");
    assert.equal(payload.componentStack, "at VendorStudio");
    assert.equal(payload.url, "https://napleslist.com/admin/vendors");
    assert.deepEqual(payload.viewport, { width: 390, height: 844 });
    assert.equal(payload.timezone, "America/New_York");
    assert.equal(payload.locale, "en-US");
    assert.equal(payload.userAgent, "Mozilla/5.0");
    assert.equal(payload.reportedAt, "2026-12-29T05:00:00.000Z");
    assert.equal("posthog" in payload, false);
  });

  it("classifies hydration and recoverable messages", () => {
    assert.equal(isStudioHydrationOrRecoverableMessage("Hydration failed"), true);
    assert.equal(isStudioHydrationOrRecoverableMessage("Minified React error #418"), true);
    assert.equal(classifyStudioClientErrorMessage("Text content does not match"), "hydration");
    assert.equal(classifyStudioClientErrorMessage("A recoverable error happened"), "recoverable");
    assert.equal(classifyStudioClientErrorMessage("plain boom"), "page");
  });

  it("rate-limits to five reports per page load", () => {
    assert.equal(STUDIO_CLIENT_ERROR_MAX_PER_LOAD, 5);
    assert.equal(shouldReportStudioClientError("Hydration failed #418", 0), true);
    assert.equal(shouldReportStudioClientError("Hydration failed #418", 4), true);
    assert.equal(shouldReportStudioClientError("Hydration failed #418", 5), false);
    assert.equal(shouldReportStudioClientError("unrelated noise", 0), false);
  });

  it("keeps the reporter and endpoint free of PostHog", () => {
    for (const relative of [
      "src/lib/studio-client-errors.ts",
      "src/components/admin/StudioClientErrorReporter.tsx",
      "src/app/api/admin/client-errors/route.ts",
    ]) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      assert.equal(source.toLowerCase().includes("posthog"), false, relative);
    }
    assert.equal(
      readFileSync(
        join(process.cwd(), "src/components/admin/StudioShell.tsx"),
        "utf8",
      ).includes("StudioClientErrorReporter"),
      true,
    );
  });
});
