import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  LAUNCH_READINESS_TOOLS,
  buildLaunchReadinessSnapshot,
  launchReadinessVisibleCopy,
} from "./launch-readiness";
import { seedExceptions } from "../data/exceptions";
import { seedVendors } from "../data/vendors";
import {
  STUDIO_PROVENANCE,
  provenanceVisibleCopy,
} from "./studio-provenance";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, label);
  assert.equal(value.includes("&mdash;"), false, label);
}

function readRepo(relative: string) {
  return readFileSync(join(process.cwd(), relative), "utf8");
}

describe("Studio provenance tags and Launch Readiness gap list", () => {
  it("labels Observed, Calculated, and Modeled metrics with formula tooltips", () => {
    assert.equal(STUDIO_PROVENANCE.mrrRunRate.kind, "Calculated");
    assert.equal(
      STUDIO_PROVENANCE.mrrRunRate.title.includes("Calculated: Active paid MRR"),
      true,
    );
    assert.equal(STUDIO_PROVENANCE.openActions.kind, "Observed");
    assert.equal(STUDIO_PROVENANCE.readyForReview.kind, "Observed");
    assert.equal(STUDIO_PROVENANCE.activePaidPros.kind, "Observed");
    assert.equal(STUDIO_PROVENANCE.vendorStageCounts.kind, "Observed");
    assert.equal(STUDIO_PROVENANCE.liveQuoteRequests.kind, "Observed");
    assert.equal(STUDIO_PROVENANCE.mismatchScore.kind, "Calculated");
    assert.equal(
      STUDIO_PROVENANCE.mismatchScore.title.includes(
        "Calculated from demand volume, local CPC, and vetted Naples supply gap",
      ),
      true,
    );
    assert.equal(STUDIO_PROVENANCE.mismatchScore.title.includes("65% mismatch"), true);
    assert.equal(STUDIO_PROVENANCE.monthlyCommercialValue.kind, "Modeled");
    assert.equal(
      STUDIO_PROVENANCE.monthlyCommercialValue.title,
      "Modeled: Local Searches x Google Ads CPC (DataForSEO snapshot 2026-12-26)",
    );

    for (const tag of Object.values(STUDIO_PROVENANCE)) {
      assertNoEmDash(tag.kind, provenanceVisibleCopy(tag));
    }
  });

  it("lists the 5 remaining pre-launch gap items with zero em dashes", () => {
    const snapshot = buildLaunchReadinessSnapshot({
      vendors: seedVendors,
      exceptions: seedExceptions,
      env: {},
      today: "2026-12-28",
    });
    assert.equal(snapshot.items.length, 5);
    assert.equal(snapshot.items.every((item) => item.status === "OPEN" || item.status === "DONE"), true);
    const copy = launchReadinessVisibleCopy(snapshot);
    for (const snippet of [
      "Connect 5 tools",
      "Resend",
      "Google Search Console",
      "PostHog",
      "Quo",
      "Treg",
      "Verify flagged vendor phone numbers",
      "Add dedicated Naples plumbing companies",
      "Enrich thin vendor blurbs",
      "Complete live Stripe checkout smoke test",
    ]) {
      assert.equal(copy.includes(snippet), true, snippet);
    }
    assert.equal(LAUNCH_READINESS_TOOLS.map((tool) => tool.name).join(", "), "Google Search Console, PostHog, Resend, Quo, Treg");
    assert.equal(copy.includes("Buffer"), false);
    assertNoEmDash("launch readiness copy", copy);
  });

  it("wires drillable tiles, provenance pills, and the gap list into Studio", () => {
    const files = [
      "src/app/admin/page.tsx",
      "src/app/admin/vendors/page.tsx",
      "src/components/admin/FocusStudio.tsx",
      "src/components/admin/MrrRunRateTile.tsx",
      "src/components/admin/VendorStudio.tsx",
      "src/components/admin/DemandRadarStudio.tsx",
      "src/components/admin/LaunchReadinessDrawer.tsx",
      "src/components/admin/StudioShell.tsx",
      "src/components/admin/ProvenancePill.tsx",
      "src/lib/launch-readiness.ts",
      "src/lib/studio-provenance.ts",
      "src/lib/vendor-stage-filter.ts",
      "src/lib/demand-radar-kpi.ts",
      "src/lib/ready-for-review-trade.ts",
      "src/lib/studio-visual-summaries.ts",
      "src/lib/studio-command-palette.ts",
    ];
    for (const relative of files) {
      assertNoEmDash(relative, readRepo(relative));
    }
    assert.equal(readRepo("src/app/admin/vendors/page.tsx").includes("parseVendorStageParam"), true);
    assert.equal(readRepo("src/components/admin/VendorStudio.tsx").includes("vendor-stage-"), true);
    assert.equal(readRepo("src/components/admin/DemandRadarStudio.tsx").includes("demand-radar-kpi-"), true);
    assert.equal(readRepo("src/components/admin/StudioShell.tsx").includes("LaunchReadinessDrawer"), true);
    assert.equal(readRepo("src/components/admin/FocusStudio.tsx").includes("open-actions-tile"), true);
    assert.equal(readRepo("src/components/admin/MrrRunRateTile.tsx").includes("ProvenancePill"), true);
  });
});
