import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { founderContactEmail } from "./founder-contact";
import { findForbiddenPrivacyHash } from "./privacy-hash";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ADMIN_APP = join(ROOT, "app", "admin");
const LOCK_SCREEN = join(ROOT, "components", "admin", "StudioLockScreen.tsx");
const MIDDLEWARE = join(ROOT, "middleware.ts");

const ADMIN_DATA_PAGES = [
  "page.tsx",
  "vendors/page.tsx",
  "demand-radar/page.tsx",
  "relationships/page.tsx",
  "ideas/page.tsx",
  "interactions/page.tsx",
  "memory/page.tsx",
  "newsletter/page.tsx",
  "revenue/page.tsx",
] as const;

const LEAK_NEEDLES = [
  founderContactEmail(),
  "patrick@napleslist.com",
  "courtney@anchormanagers.com",
  "pipelineStage",
  "ADMIN_ACCESS_KEY",
] as const;

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walkTsx(full));
    else if (entry.endsWith(".tsx") || entry.endsWith(".ts")) out.push(full);
  }
  return out;
}

describe("admin SSR security gate", () => {
  it("middleware rewrites unauthenticated /admin* to the lock-only route", () => {
    const source = readFileSync(MIDDLEWARE, "utf8");
    assert.equal(source.includes('pathname = "/admin/lock"'), true);
    assert.equal(source.includes("ADMIN_COOKIE"), true);
    assert.equal(source.includes("v0-naples-list.vercel.app"), true);
    assert.equal(source.includes("/admin/lock"), true);
  });

  it("lock screen never names ADMIN_ACCESS_KEY and posts to the session API", () => {
    const source = readFileSync(LOCK_SCREEN, "utf8");
    assert.equal(source.includes("ADMIN_ACCESS_KEY"), false);
    assert.equal(source.includes("/api/admin/session"), true);
    assert.equal(source.includes("router.refresh()"), true);
    assert.equal(source.includes("Studio lock"), true);
  });

  it("admin layout renders StudioLockScreen before any Studio shell when locked", () => {
    const layout = readFileSync(join(ADMIN_APP, "layout.tsx"), "utf8");
    assert.equal(layout.includes("StudioLockScreen"), true);
    assert.equal(layout.includes("isStudioAuthorized"), true);
    assert.equal(
      layout.indexOf("StudioLockScreen") < layout.indexOf("StudioShell") ||
        layout.includes("if (!authorized)"),
      true,
    );
  });

  it("every Studio data page gates with requireStudioPage before fetching", () => {
    for (const relative of ADMIN_DATA_PAGES) {
      const source = readFileSync(join(ADMIN_APP, relative), "utf8");
      assert.equal(
        source.includes("requireStudioPage"),
        true,
        `${relative} must call requireStudioPage`,
      );
      const gateIndex = source.indexOf("requireStudioPage");
      const fetchHints = [
        "listVendors",
        "listRelationships",
        "loadEnrichedDemandRadar",
        "loadDemandRadar",
        "listSubscribers",
        "listExceptions",
        "listIdeas",
        "listInteractions",
        "revenueSummary",
        "listDecisions",
      ] as const;
      for (const hint of fetchHints) {
        const usage = new RegExp(String.raw`(?:await\s+)?${hint}\s*\(`).exec(
          source,
        );
        if (!usage) continue;
        assert.ok(
          gateIndex < usage.index,
          `${relative} must call requireStudioPage before ${hint}`,
        );
      }
    }
  });

  it("lock-only page fetches zero Studio stores", () => {
    const source = readFileSync(join(ADMIN_APP, "lock", "page.tsx"), "utf8");
    for (const needle of [
      "listVendors",
      "listRelationships",
      "loadEnrichedDemandRadar",
      "listSubscribers",
      "pipelineStage",
    ]) {
      assert.equal(source.includes(needle), false, needle);
    }
  });

  it("Studio lock UI sources contain none of the private leak needles", () => {
    const files = [
      LOCK_SCREEN,
      join(ADMIN_APP, "layout.tsx"),
      join(ADMIN_APP, "lock", "page.tsx"),
      MIDDLEWARE,
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      assert.equal(
        findForbiddenPrivacyHash(source),
        null,
        `${file} matches a forbidden privacy content hash`,
      );
      for (const needle of LEAK_NEEDLES) {
        if (needle === "ADMIN_ACCESS_KEY" && file.endsWith("middleware.ts")) {
          continue;
        }
        if (needle === "ADMIN_ACCESS_KEY" && file.endsWith("layout.tsx")) {
          continue;
        }
        assert.equal(
          source.includes(needle),
          false,
          `${file} must not include ${needle}`,
        );
      }
    }
  });

  it("admin lock screen component tree stays free of private emails", () => {
    for (const file of walkTsx(join(ROOT, "components", "admin"))) {
      if (
        !file.endsWith("StudioLockScreen.tsx") &&
        !file.endsWith("AdminGate.tsx")
      ) {
        continue;
      }
      const source = readFileSync(file, "utf8");
      assert.equal(
        findForbiddenPrivacyHash(source),
        null,
        `${file} matches a forbidden privacy content hash`,
      );
      for (const needle of [
        founderContactEmail(),
        "patrick@napleslist.com",
        "courtney@anchormanagers.com",
        "ADMIN_ACCESS_KEY",
      ]) {
        assert.equal(source.includes(needle), false, `${file} :: ${needle}`);
      }
    }
  });
});
