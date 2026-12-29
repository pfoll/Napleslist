import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Vendor } from "./types";
import {
  PIPELINE_STAGES,
  filterVendorsByStage,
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
});
