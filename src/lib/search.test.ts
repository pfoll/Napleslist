import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import {
  NAPLES_NEIGHBORHOODS,
  SEARCH_PLACEHOLDER_QUERIES,
  searchVendors,
} from "./search";
import { normalizeVendorRecord } from "./vendor-sanitize";
import type { Vendor } from "./types";

const vendors = seedVendors.map(normalizeVendorRecord);

function extra(overrides: Partial<Vendor>): Vendor {
  return normalizeVendorRecord({
    ...vendors[0]!,
    ...overrides,
  });
}

const catalog = [
  ...vendors,
  extra({
    id: "v-detail",
    slug: "garcia-mobile-detailing",
    name: "Garcia Mobile Detailing",
    displayName: "Garcia Mobile Detailing",
    category: "Mobile Detailing & Ceramic Coating",
    services: ["Mobile Car Detailing", "Ceramic Coating"],
    blurb: "A Naples mobile car detailing service.",
    serviceArea: "Naples, FL",
  }),
  extra({
    id: "v-duct",
    slug: "absolute-air-duct-cleaning",
    name: "Absolute Air Duct Cleaning",
    displayName: "Absolute Air Duct Cleaning",
    category: "Air Duct & Dryer Vent Cleaning",
    services: ["Air Duct Cleaning", "Dryer Vent Cleaning"],
    blurb: "Air duct and dryer vent cleaning serving Naples.",
    serviceArea: "Naples, FL",
  }),
  extra({
    id: "v-lawn",
    slug: "rm-gardens-landscaping",
    name: "RM Gardens Landscaping",
    displayName: "RM Gardens Landscaping",
    category: "Lawn & Landscaping",
    services: ["Lawn Care", "Landscaping"],
    blurb: "A Naples lawn and landscaping company.",
    serviceArea: "Naples, FL",
  }),
  extra({
    id: "v-shutter",
    slug: "castle-services-of-southwest-florida",
    name: "Castle Services of Southwest Florida",
    displayName: "Castle Services of Southwest Florida",
    category: "Hurricane Shutters",
    services: ["Hurricane Shutters"],
    blurb: "A Naples hurricane shutter company.",
    serviceArea: "Naples, FL",
  }),
  extra({
    id: "v-window",
    slug: "naples-windows",
    name: "Naples Windows",
    displayName: "Naples Windows",
    category: "Impact Windows & Doors",
    services: ["Impact Windows"],
    blurb: "A Naples impact window installer.",
    serviceArea: "Naples, FL",
  }),
  extra({
    id: "v-mold",
    slug: "dryzone-inc",
    name: "DryZone Inc",
    displayName: "DryZone Inc",
    category: "Mold Inspection & Remediation",
    services: ["Mold Remediation"],
    blurb: "A Naples mold remediation company.",
    serviceArea: "Naples, FL",
  }),
];

function slugsFor(query: string): string[] {
  return searchVendors(catalog, query)
    .map((vendor) => vendor.slug)
    .sort();
}

describe("homeowner vendor search", () => {
  it("returns Naples vendors for neighborhood queries", () => {
    for (const neighborhood of [
      "Pelican Bay",
      "Park Shore",
      "North Naples",
      "Old Naples",
      "Briarwood",
    ]) {
      const hits = searchVendors(catalog, neighborhood);
      assert.ok(hits.length > 0, `${neighborhood} should match Naples vendors`);
    }
    for (const neighborhood of NAPLES_NEIGHBORHOODS) {
      assert.ok(searchVendors(catalog, neighborhood).length > 0);
    }
  });

  it("returns non-zero matches for every placeholder query and trade synonym", () => {
    for (const query of SEARCH_PLACEHOLDER_QUERIES) {
      assert.ok(
        searchVendors(catalog, query).length > 0,
        `${query} should return vendors`,
      );
    }
    for (const query of [
      "ac",
      "air conditioning",
      "hvac",
      "duct",
      "dryer vent",
      "paint",
      "painter",
      "electric",
      "electrician",
      "lawn",
      "landscape",
      "clean",
      "maid",
      "remodel",
      "bath",
      "kitchen",
      "paver",
      "tree",
      "handyman",
      "lighting",
      "detail",
      "ceramic",
      "shutter",
      "window",
      "mold",
    ]) {
      assert.ok(
        searchVendors(catalog, query).length > 0,
        `${query} should return vendors`,
      );
    }
  });

  it("stems agent nouns and plurals to the same trade matches", () => {
    const pairs: Array<[string, string]> = [
      ["plumbers", "plumbing"],
      ["plumber", "plumbing"],
      ["painters", "painting"],
      ["painter", "painting"],
      ["electricians", "electrical"],
      ["electrician", "electrical"],
      ["landscapers", "landscaping"],
      ["landscaper", "landscaping"],
      ["cleaners", "cleaning"],
      ["cleaner", "cleaning"],
      ["detailers", "detailing"],
      ["detailer", "detailing"],
      ["shutters", "hurricane shutters"],
      ["shutter", "hurricane shutters"],
    ];

    for (const [query, canonical] of pairs) {
      const queryHits = slugsFor(query);
      const canonicalHits = slugsFor(canonical);
      assert.ok(queryHits.length > 0, `${query} should return vendors`);
      assert.deepEqual(
        queryHits,
        canonicalHits,
        `${query} should match the same vendors as ${canonical}`,
      );
    }
  });

  it("returns the same plumbing-capable vendors for plumbers and plumbing", () => {
    const plumbing = slugsFor("plumbing");
    const plumbers = slugsFor("plumbers");
    assert.equal(plumbing.length >= 6, true);
    assert.deepEqual(plumbers, plumbing);
    for (const slug of [
      "catalyst-air-conditioning",
      "conditioned-air",
      "jackrabbit-air-conditioning",
      "coastal-plumbing-mechanical-corporation",
      "charlies-angels-plumbing",
      "bob-hill-plumbing",
      "r-acres-plumbing-co-llc",
      "hancock-plumbing",
      "aztec-plumbing-drains",
    ]) {
      assert.equal(plumbing.includes(slug), true, slug);
    }
  });
});
