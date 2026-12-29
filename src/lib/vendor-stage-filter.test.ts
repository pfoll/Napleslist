import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { foundingPitchException } from "./founding-pitch-queue";
import type { Vendor } from "./types";
import {
  PIPELINE_STAGES,
  containsRawStageSlug,
  filterVendorsByStage,
  humanizeStageSlugsInCopy,
  mrrRunRateVendorHref,
  parseVendorStageParam,
  vendorStageHref,
  vendorStageLabel,
} from "./vendor-stage-filter";

function vendor(id: string, pipelineStage: Vendor["pipelineStage"]): Vendor {
  return {
    id,
    slug: id,
    name: id,
    displayName: id,
    category: "HVAC",
    services: ["HVAC"],
    website: null,
    phone: null,
    phoneHref: null,
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Local HVAC.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage,
    mrr: 0,
    verifiedLicense: false,
  };
}

describe("vendor stage URL filter", () => {
  it("parses a valid stage query and ignores unknown values", () => {
    assert.equal(parseVendorStageParam("founding-pitch"), "founding-pitch");
    assert.equal(parseVendorStageParam("ACTIVE-PREFERRED"), "active-preferred");
    assert.equal(parseVendorStageParam(["spotted"]), "spotted");
    assert.equal(parseVendorStageParam("not-a-stage"), null);
    assert.equal(parseVendorStageParam(""), null);
    assert.equal(parseVendorStageParam(undefined), null);
  });

  it("filters vendors to the selected pipeline stage", () => {
    const vendors = [
      vendor("a", "spotted"),
      vendor("b", "founding-pitch"),
      vendor("c", "founding-pitch"),
      vendor("d", "researched"),
    ];
    assert.deepEqual(
      filterVendorsByStage(vendors, "founding-pitch").map((item) => item.id),
      ["b", "c"],
    );
    assert.equal(filterVendorsByStage(vendors, "spotted").length, 1);
    assert.equal(filterVendorsByStage(vendors, null).length, 4);
  });

  it("builds MRR and Active Paid Pros drills to the paid filter, never founding-pitch", () => {
    assert.equal(mrrRunRateVendorHref(0), "/admin/vendors?paid=true");
    assert.equal(mrrRunRateVendorHref(1), "/admin/vendors?paid=true");
    assert.equal(mrrRunRateVendorHref(0).includes("founding-pitch"), false);
    assert.equal(vendorStageHref(null), "/admin/vendors");
    assert.equal(vendorStageHref("renewal-due"), "/admin/vendors?stage=renewal-due");
  });

  it("formats human-readable stage labels for all 6 stages", () => {
    assert.equal(vendorStageLabel("spotted"), "Spotted");
    assert.equal(vendorStageLabel("researched"), "Researched");
    assert.equal(vendorStageLabel("outreach-sent"), "Outreach Sent");
    assert.equal(vendorStageLabel("founding-pitch"), "Founding Pitch");
    assert.equal(vendorStageLabel("active-preferred"), "Active Paid");
    assert.equal(vendorStageLabel("renewal-due"), "Renewal Due");
    for (const stage of PIPELINE_STAGES) {
      const label = vendorStageLabel(stage);
      assert.equal(/OUTREACH-SENT|FOUNDING-PITCH|ACTIVE-PREFERRED/i.test(label), false);
      assert.equal(label.includes("-"), false);
    }
  });

  it("humanizes raw stage slugs in operator-facing Studio copy", () => {
    const raw =
      "Basic listing in the founding-pitch pipeline with outreach-sent follow-up.";
    const humanized = humanizeStageSlugsInCopy(raw);
    assert.equal(containsRawStageSlug(humanized), false);
    assert.equal(humanized.includes("Founding Pitch"), true);
    assert.equal(humanized.includes("Outreach Sent"), true);
    assert.equal(humanized.includes("founding-pitch"), false);
    assert.equal(containsRawStageSlug(raw), true);
  });

  it("fails if rendered Studio labels/copy still expose raw stage or exception-type slugs", () => {
    const root = join(process.cwd(), "src");
    const surfaces = [
      "lib/founding-pitch-queue.ts",
      "components/admin/VendorStudio.tsx",
      "components/admin/TriageQueue.tsx",
      "components/admin/StandingRuleForm.tsx",
      "app/admin/memory/page.tsx",
    ];
    for (const relative of surfaces) {
      const source = readFileSync(join(root, relative), "utf8");
      // Option values may keep slugs; visible option children and Why copy must not.
      assert.equal(
        /<option[^>]*>\s*founding-pitch\s*<\/option>/i.test(source),
        false,
        `${relative} still renders raw founding-pitch option text`,
      );
      assert.equal(
        /in the founding-pitch pipeline/i.test(source),
        false,
        `${relative} still has founding-pitch pipeline copy`,
      );
    }

    const triageSource = readFileSync(
      join(root, "components/admin/TriageQueue.tsx"),
      "utf8",
    );
    assert.equal(
      /oneLine\(exception\.why\)/.test(triageSource) &&
        !/readableOperatorCopy|humanizeStageSlugsInCopy/.test(triageSource),
      false,
      "Priority Queue preview must route why through the readable label map",
    );
    assert.equal(
      /humanizeStageSlugsInCopy|readableOperatorCopy/.test(triageSource),
      true,
      "Priority Queue preview missing stage slug humanization",
    );

    const memorySource = readFileSync(
      join(root, "app/admin/memory/page.tsx"),
      "utf8",
    );
    assert.equal(
      /exceptionTypeLabel\(/.test(memorySource),
      true,
      "/admin/memory must route exception types through exceptionTypeLabel",
    );
    assert.equal(
      /\{decision\.exceptionType\}/.test(memorySource),
      false,
      "/admin/memory still renders raw decision.exceptionType",
    );
    assert.equal(
      /\{rule\.exceptionType\}/.test(memorySource),
      false,
      "/admin/memory still renders raw rule.exceptionType",
    );

    const sample = foundingPitchException(
      {
        id: "v-fixture",
        slug: "fixture-vendor",
        name: "Fixture Vendor",
        displayName: "Fixture Vendor",
        category: "HVAC",
        services: [],
        website: null,
        phone: null,
        phoneHref: null,
        email: null,
        address: null,
        serviceArea: null,
        hours: null,
        founded: null,
        license: null,
        blurb: "",
        listingTier: "basic",
        preferred: false,
        claimed: false,
        pipelineStage: "founding-pitch",
        mrr: 0,
        verifiedLicense: false,
      },
      [],
    );
    assert.equal(containsRawStageSlug(sample.why), false);
    assert.equal(sample.why.includes("Founding Pitch"), true);
    for (const stage of PIPELINE_STAGES) {
      assert.equal(containsRawStageSlug(vendorStageLabel(stage)), false);
    }
  });
});
