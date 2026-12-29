import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  NL_STUDIO_EARLY_CAPTURE_FLAG,
  NL_STUDIO_ERROR_QUEUE_KEY,
  NL_STUDIO_FORCE_HYDRATION_ENV,
  STUDIO_EARLY_ERROR_CAPTURE_SCRIPT,
  shouldForceStudioHydrationMismatch,
} from "./studio-early-error-queue";

describe("studio early error queue", () => {
  it("blocks the hydration probe on Vercel production even when the flag is set", () => {
    assert.equal(
      shouldForceStudioHydrationMismatch({
        VERCEL_ENV: "production",
        [NL_STUDIO_FORCE_HYDRATION_ENV]: "1",
      }),
      false,
    );
    assert.equal(
      shouldForceStudioHydrationMismatch({
        NEXT_PUBLIC_VERCEL_ENV: "production",
        [NL_STUDIO_FORCE_HYDRATION_ENV]: "1",
      }),
      false,
    );
    assert.equal(
      shouldForceStudioHydrationMismatch({
        [NL_STUDIO_FORCE_HYDRATION_ENV]: "1",
      }),
      true,
    );
    assert.equal(shouldForceStudioHydrationMismatch({}), false);
  });

  it("ships an inline early-capture script that queues hydration errors only", () => {
    assert.match(STUDIO_EARLY_ERROR_CAPTURE_SCRIPT, new RegExp(NL_STUDIO_ERROR_QUEUE_KEY));
    assert.match(STUDIO_EARLY_ERROR_CAPTURE_SCRIPT, new RegExp(NL_STUDIO_EARLY_CAPTURE_FLAG));
    assert.match(STUDIO_EARLY_ERROR_CAPTURE_SCRIPT, /#418/);
    assert.match(STUDIO_EARLY_ERROR_CAPTURE_SCRIPT, /addEventListener\("error"/);
    assert.equal(STUDIO_EARLY_ERROR_CAPTURE_SCRIPT.toLowerCase().includes("posthog"), false);
  });

  it("keeps the early-capture script and probe free of PostHog and admin-only", () => {
    for (const relative of [
      "src/lib/studio-early-error-queue.ts",
      "src/components/admin/StudioHydrationMismatchProbe.tsx",
      "src/components/admin/StudioHydrationMismatchProbeClient.tsx",
      "src/components/admin/StudioClientErrorReporter.tsx",
      "src/middleware.ts",
    ]) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      assert.equal(source.toLowerCase().includes("posthog"), false, relative);
    }

    const layout = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    assert.match(layout, /x-nl-studio-route/);
    assert.match(layout, /beforeInteractive/);
    assert.match(layout, /STUDIO_EARLY_ERROR_CAPTURE_SCRIPT/);
    // Public PostHog provider stays in root layout; the Studio script tag must not mention it.
    const scriptStart = layout.indexOf('id="nl-studio-early-error-capture"');
    assert.notEqual(scriptStart, -1);
    const scriptBlock = layout.slice(scriptStart, scriptStart + 280);
    assert.equal(scriptBlock.toLowerCase().includes("posthog"), false);

    const middleware = readFileSync(join(process.cwd(), "src/middleware.ts"), "utf8");
    assert.match(middleware, /x-nl-studio-route/);
  });
});
