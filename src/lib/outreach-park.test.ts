import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DETAILING_OUTREACH_PARK_UNTIL,
  PARKED_DETAILING_PITCH_NAMES,
  activeFocusExceptions,
  applyDetailingOutreachPark,
  isOutreachParked,
  parkedDetailingPitchCount,
} from "./outreach-park";
import { foundingPitchException } from "./founding-pitch-queue";
import type { ExceptionItem, Vendor } from "./types";

function detailingVendor(name: string, slug: string): Vendor {
  return {
    id: `v-${slug}`,
    slug,
    name,
    displayName: name,
    category: "Mobile Detailing & Ceramic Coating",
    services: ["Mobile Detailing"],
    website: "https://example.com",
    phone: "239-555-0199",
    phoneHref: "tel:+12395550199",
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: `${name} provides mobile detailing for Naples homeowners who want a careful finish at the house.`,
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: false,
    demandCategory: "Luxury car mobile detailing / ceramic coating",
  };
}

function pitchFor(vendor: Vendor): ExceptionItem {
  return {
    ...foundingPitchException(vendor, [vendor]),
    id: `ex-radar-${vendor.slug}`,
    entityLabel: vendor.displayName,
    title: `${vendor.displayName} is a Demand Radar outreach prospect`,
    reasonCode: "DEMAND_RADAR_PROSPECT",
    status: "open",
  };
}

function airDuctVendor(): Vendor {
  return {
    ...detailingVendor("Absolute Air Duct Cleaning", "absolute-air-duct-cleaning"),
    category: "Air Duct & Dryer Vent Cleaning",
    services: ["Air Duct Cleaning"],
    demandCategory: null,
  };
}

describe("date-driven parking of Luxury Car Mobile Detailing pitches", () => {
  const vendors = [
    detailingVendor("Garcia Mobile Detailing", "garcia-mobile-detailing"),
    detailingVendor("Maritime Shine Detailing", "maritime-shine-detailing"),
    detailingVendor("Marquise Diamond Mobile Detail", "marquise-diamond-mobile-detail"),
    detailingVendor("Simply The Best Mobile Detailing", "simply-the-best-mobile-detailing"),
    detailingVendor("Vellari Luxe", "vellari-luxe"),
    airDuctVendor(),
  ];

  it("parks the 5 detailing pitches before 2027-01-15 and keeps Air Duct active", () => {
    const exceptions = vendors.map((vendor) =>
      vendor.slug === "absolute-air-duct-cleaning"
        ? foundingPitchException(vendor, vendors)
        : pitchFor(vendor),
    );
    const state = { vendors, exceptions };
    assert.equal(applyDetailingOutreachPark(state, "2026-12-28"), true);
    assert.equal(
      state.exceptions
        .filter((item) => PARKED_DETAILING_PITCH_NAMES.includes(item.entityLabel as (typeof PARKED_DETAILING_PITCH_NAMES)[number]))
        .every((item) => item.snoozedUntil === DETAILING_OUTREACH_PARK_UNTIL),
      true,
    );
    const airDuct = state.exceptions.find(
      (item) => item.entityLabel === "Absolute Air Duct Cleaning",
    );
    assert.equal(airDuct?.snoozedUntil ?? null, null);
    assert.equal(parkedDetailingPitchCount(state.exceptions, vendors, "2026-12-28"), 5);
    const active = activeFocusExceptions(state.exceptions, vendors, "2026-12-28");
    for (const name of PARKED_DETAILING_PITCH_NAMES) {
      assert.equal(
        active.some((item) => item.entityLabel === name),
        false,
        name,
      );
    }
    assert.equal(
      active.some((item) => item.entityLabel === "Absolute Air Duct Cleaning"),
      true,
    );
    assert.equal(state.exceptions.length, 6);
  });

  it("parks unsnoozed persisted blob items on read and resurfaces them on 2027-01-15", () => {
    const exceptions = vendors
      .filter((vendor) => vendor.slug !== "absolute-air-duct-cleaning")
      .map(pitchFor);
    const state = { vendors, exceptions };
    assert.equal(
      exceptions.every((item) => !item.snoozedUntil),
      true,
    );
    applyDetailingOutreachPark(state, "2027-01-14");
    assert.equal(parkedDetailingPitchCount(state.exceptions, vendors, "2027-01-14"), 5);
    assert.equal(
      activeFocusExceptions(state.exceptions, vendors, "2027-01-14").length,
      0,
    );

    applyDetailingOutreachPark(state, "2027-01-15");
    assert.equal(
      state.exceptions.every((item) => item.snoozedUntil == null),
      true,
    );
    assert.equal(parkedDetailingPitchCount(state.exceptions, vendors, "2027-01-15"), 0);
    const resurfaced = activeFocusExceptions(state.exceptions, vendors, "2027-01-15");
    assert.equal(resurfaced.length, 5);
    for (const name of PARKED_DETAILING_PITCH_NAMES) {
      assert.equal(
        resurfaced.some((item) => item.entityLabel === name && item.status === "open"),
        true,
        name,
      );
    }
    assert.equal(isOutreachParked({ status: "open", snoozedUntil: "2027-01-15" }, "2027-01-15"), false);
  });
});
