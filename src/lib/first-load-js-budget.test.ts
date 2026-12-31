import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FIRST_LOAD_JS_BASELINE_BYTES,
  appRouterManifestKey,
  allowMissingFirstLoadManifests,
  firstLoadJsBudgetCap,
  isCiEnvironment,
  measureAppRouterFirstLoadBytes,
} from "./first-load-js-budget";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("first-load JS budget helpers", () => {
  it("maps App Router routes to app-build-manifest page keys", () => {
    assert.equal(appRouterManifestKey("/"), "/page");
    assert.equal(appRouterManifestKey("/services"), "/services/page");
  });

  it("applies a +10% cap on the baseline bytes", () => {
    assert.equal(
      firstLoadJsBudgetCap("/"),
      Math.ceil(FIRST_LOAD_JS_BASELINE_BYTES["/"] * 1.1),
    );
  });

  it("allows missing first-load manifests only when the prebuild flag is set", () => {
    assert.equal(
      allowMissingFirstLoadManifests({
        ...process.env,
        FIRST_LOAD_JS_PREBUILD: "1",
      }),
      true,
    );
    assert.equal(allowMissingFirstLoadManifests({ ...process.env, CI: "true" }), false);
    const withoutFlag = { ...process.env };
    delete withoutFlag.FIRST_LOAD_JS_PREBUILD;
    assert.equal(allowMissingFirstLoadManifests(withoutFlag), false);
  });

  it("treats CI=true and CI=1 as CI environments", () => {
    assert.equal(isCiEnvironment({ ...process.env, CI: "true" }), true);
    assert.equal(isCiEnvironment({ ...process.env, CI: "1" }), true);
    assert.equal(isCiEnvironment({ ...process.env, CI: "false" }), false);
    const withoutCi = { ...process.env };
    delete withoutCi.CI;
    assert.equal(isCiEnvironment(withoutCi), false);
  });

  it("returns a positive App Router measurement when .next manifests exist", () => {
    if (!existsSync(join(ROOT, ".next/app-build-manifest.json"))) {
      assert.ok(true);
      return;
    }
    const home = measureAppRouterFirstLoadBytes(ROOT, "/");
    const services = measureAppRouterFirstLoadBytes(ROOT, "/services");
    assert.ok(home.files.some((file) => file.includes("main-app")));
    assert.ok(home.files.some((file) => file.includes("app/page")));
    assert.ok(home.bytes > 0);
    assert.ok(services.bytes > 0);
    assert.deepEqual(home.missingFiles, []);
    assert.deepEqual(services.missingFiles, []);
    // Must count more than shared root chunks alone.
    assert.ok(home.files.length >= 5);
  });
});
