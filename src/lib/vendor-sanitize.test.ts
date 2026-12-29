import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import {
  hasRealFlLicense,
  MOBILE_DETAILING_CATEGORY,
  normalizeVendorRecord,
  sanitizePublicVendor,
  SPLIT_DETAILING_CATEGORY,
} from "./vendor-sanitize";
import type { Vendor } from "./types";

function dirtyVendor(overrides: Partial<Vendor> = {}): Vendor {
  return {
    ...seedVendors[0]!,
    ...overrides,
  };
}

describe("normalizeVendorRecord and sanitizePublicVendor", () => {
  it("strips research notes, negative reviews, and Demand Radar blurbs", () => {
    const vicky = normalizeVendorRecord(
      dirtyVendor({
        slug: "vicky-cleaning",
        name: "Vicky Cleaning and Handyman Services (directory listing name; no Sunbiz entity confirmed)",
        blurb:
          "A Naples cleaning and handyman outfit whose van turns up around the neighborhood, reachable at (239) 285-6103. Public reviews are mixed, so ask for references and proof of insurance before booking.",
        services: ["Handyman Services (per directory listings)"],
        address: "6475 College Park Cir, Naples, FL 34113 (directory listing address)",
        hours: "Listed as open 24 hours (Yahoo Local)",
        serviceArea: "Naples (no published service area found)",
      }),
    );
    assert.equal(vicky.name, "Vicky Cleaning");
    assert.equal(vicky.blurb.includes("Public reviews are mixed"), false);
    assert.deepEqual(vicky.services, [
      "Residential Cleaning",
      "House Cleaning",
      "Maid Service",
    ]);
    assert.equal(vicky.address, "6475 College Park Cir, Naples, FL 34113");

    const nassau = normalizeVendorRecord(
      dirtyVendor({
        slug: "nassau-pools-inc",
        displayName: "Nassau Pools Inc.",
        blurb:
          "A Naples pool service, maintenance, and repair company on J and C Blvd, incorporated back in 1962. It is separate from Nassau Pools Construction, and recent public reviews are mixed to poor.",
      }),
    );
    assert.equal(nassau.blurb.includes("mixed to poor"), false);

    const jackrabbit = normalizeVendorRecord(
      dirtyVendor({
        slug: "jackrabbit-air-conditioning",
        displayName: "JackRabbit Air Conditioning",
        blurb:
          "A Florida HVAC and plumbing company with a Fort Myers office, offering AC repair, installs, and maintenance. Public reviews are mixed.",
      }),
    );
    assert.equal(jackrabbit.blurb.includes("Public reviews are mixed"), false);

    const maritime = normalizeVendorRecord(
      dirtyVendor({
        slug: "maritime-shine-detailing",
        displayName: "Maritime Shine Detailing",
        category: SPLIT_DETAILING_CATEGORY,
        services: [SPLIT_DETAILING_CATEGORY],
        blurb:
          "Maritime Shine Detailing is a Naples Luxury car mobile detailing / ceramic coating operator identified by Demand Radar as a sweet-spot prospect (5.0★, 24 reviews).",
        demandCategory: SPLIT_DETAILING_CATEGORY,
        pipelineStage: "founding-pitch",
        mrr: 0,
      }),
    );
    assert.equal(maritime.category, MOBILE_DETAILING_CATEGORY);
    assert.deepEqual(maritime.services, [SPLIT_DETAILING_CATEGORY]);
    assert.equal(maritime.blurb.includes("Demand Radar"), false);
    assert.equal(maritime.blurb.includes("sweet-spot prospect"), false);

    const mejia = normalizeVendorRecord(
      dirtyVendor({
        slug: "mejia-tree-services",
        name: "Possibly Mejia Tree Service L.L.C (Naples) — not confirmed as the same business",
        displayName: "Mejia Tree Services",
        license: "Card says 'Licensed & Insured'; no license number shown or found",
      }),
    );
    assert.equal(mejia.name, "Mejia Tree Services");
    assert.equal(mejia.license, null);
  });

  it("strips internal CRM fields from the public vendor payload", () => {
    const publicVendor = sanitizePublicVendor(
      dirtyVendor({
        slug: "maritime-shine-detailing",
        name: "Maritime Shine Detailing",
        displayName: "Maritime Shine Detailing",
        category: SPLIT_DETAILING_CATEGORY,
        services: [SPLIT_DETAILING_CATEGORY],
        blurb:
          "Maritime Shine Detailing is a Naples Luxury car mobile detailing / ceramic coating operator identified by Demand Radar as a sweet-spot prospect (5.0★, 24 reviews).",
        pipelineStage: "founding-pitch",
        mrr: 99,
        demandCategory: SPLIT_DETAILING_CATEGORY,
      }),
    );
    assert.equal("pipelineStage" in publicVendor, false);
    assert.equal("mrr" in publicVendor, false);
    assert.equal("demandCategory" in publicVendor, false);
    assert.equal(publicVendor.category, MOBILE_DETAILING_CATEGORY);
    assert.equal(
      JSON.stringify(publicVendor).includes("Luxury car mobile detailing"),
      false,
    );
    assert.equal(JSON.stringify(publicVendor).includes("Demand Radar"), false);
  });

  it("rejects license text that has no real Florida license number", () => {
    assert.equal(
      hasRealFlLicense({
        license: "Website states 'Licensed & Insured'; no license number found",
      }),
      false,
    );
    assert.equal(
      hasRealFlLicense({
        license: "Website states 'Licensed & insured'; no number found",
      }),
      false,
    );
    assert.equal(
      hasRealFlLicense({
        license:
          "Van shows '#EC13004853' (read from zoomed photo). Not independently verified with DBPR.",
      }),
      false,
    );
    assert.equal(
      hasRealFlLicense({
        license:
          "Website lists License CRC1335435 (Certified Residential Contractor format); not independently verified with DBPR",
      }),
      false,
    );
    assert.equal(hasRealFlLicense({ license: "CAC1822020, CFC1433227" }), true);
    assert.equal(hasRealFlLicense({ license: "ER13016525" }), true);
    assert.equal(
      hasRealFlLicense(
        normalizeVendorRecord(
          dirtyVendor({
            slug: "hansen-painting-hansen-painting-inc",
            license: "Website states 'Licensed & Insured'; no license number found",
          }),
        ),
      ),
      false,
    );
  });

  it("clears verifiedLicense when the stored license is not a verified number", () => {
    const lighting = normalizeVendorRecord(
      dirtyVendor({
        slug: "outdoor-lighting-perspectives-olp-naples",
        license:
          "Van shows '#EC13004853' (read from zoomed photo). Not independently verified with DBPR.",
        verifiedLicense: true,
      }),
    );
    const bath = normalizeVendorRecord(
      dirtyVendor({
        slug: "master-bath-remodeling",
        license:
          "Website lists License CRC1335435 (Certified Residential Contractor format); not independently verified with DBPR",
        verifiedLicense: true,
      }),
    );
    assert.equal(lighting.verifiedLicense, false);
    assert.equal(bath.verifiedLicense, false);
  });

  it("applies Hansen SLUG_OVERRIDES over Blob-stored duplicate display names", () => {
    const blobStyle = dirtyVendor({
      slug: "hansen-painting-hansen-painting-inc",
      name: "Hansen Painting (Hansen Painting Inc.)",
      displayName: "Hansen Painting (Hansen Painting Inc.)",
      license: "Website states 'Licensed & Insured'; no license number found",
    });
    const normalized = normalizeVendorRecord(blobStyle);
    assert.equal(normalized.name, "Hansen Painting Inc.");
    assert.equal(normalized.displayName, "Hansen Painting Inc.");
    assert.equal(normalized.slug, "hansen-painting-hansen-painting-inc");

    const publicVendor = sanitizePublicVendor(blobStyle);
    assert.equal(publicVendor.name, "Hansen Painting Inc.");
    assert.equal(publicVendor.displayName, "Hansen Painting Inc.");
    assert.equal(publicVendor.slug, "hansen-painting-hansen-painting-inc");
  });

  it("applies other SLUG_OVERRIDES name fields over stale Blob labels", () => {
    const jackrabbit = normalizeVendorRecord(
      dirtyVendor({
        slug: "jackrabbit-air-conditioning",
        name: "JackRabbit Air Conditioning (stale Blob label)",
        displayName: "JackRabbit Air Conditioning",
      }),
    );
    assert.equal(jackrabbit.name, "JackRabbit Air Conditioning");

    const mejia = normalizeVendorRecord(
      dirtyVendor({
        slug: "mejia-tree-services",
        name: "Possibly Mejia Tree Service L.L.C (Naples) — not confirmed",
        displayName: "Mejia Tree Services",
      }),
    );
    assert.equal(mejia.name, "Mejia Tree Services");

    const olp = normalizeVendorRecord(
      dirtyVendor({
        slug: "outdoor-lighting-perspectives-olp-naples",
        name: "Outdoor Lighting Perspectives (OLP) Naples",
        displayName: "Outdoor Lighting Perspectives (OLP) Naples",
      }),
    );
    assert.equal(olp.name, "Outdoor Lighting Perspectives of Naples");

    const bath = normalizeVendorRecord(
      dirtyVendor({
        slug: "master-bath-remodeling",
        name: "Master Bath Remodeling (directory listing)",
        displayName: "Master Bath Remodeling",
      }),
    );
    assert.equal(bath.name, "Master Bath Remodeling");
  });
});
