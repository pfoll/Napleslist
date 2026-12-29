import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedExceptions } from "../data/exceptions";
import { seedVendors } from "../data/vendors";
import { vendorsInCategory } from "./category-slug";
import {
  DIRECTORY_UPGRADE_VENDOR_SLUGS,
  ENRICHED_VENDOR_BLURBS,
  FLAGGED_PHONE_UPDATES,
  VERIFIED_PLUMBER_SLUGS,
  applyDirectoryCatalogUpgrade,
  directoryUpgradeCopy,
} from "./directory-upgrade";
import {
  buildLaunchReadinessSnapshot,
  dedicatedPlumbingVendors,
  flaggedPhoneVendors,
  thinBlurbVendors,
} from "./launch-readiness";
import { buildLlmsFullTxt } from "./llms";
import { listPublicVendors } from "./store";
import { sanitizePublicVendor } from "./vendor-sanitize";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("\u2014"), false, label);
  assert.equal(value.includes("&md" + "ash;"), false, label);
}

describe("verified directory upgrade bundle", () => {
  it("adds six dedicated plumbing pros and Cruz Drywall with verified public fields", () => {
    const plumbing = vendorsInCategory(seedVendors, "Plumbing").filter(
      (vendor) => vendor.category === "Plumbing",
    );
    assert.equal(dedicatedPlumbingVendors(seedVendors).length >= 6, true);
    for (const slug of VERIFIED_PLUMBER_SLUGS) {
      const vendor = seedVendors.find((item) => item.slug === slug);
      assert.ok(vendor, slug);
      assert.equal(vendor?.category, "Plumbing");
      assert.equal(vendor?.claimed, false);
      assert.equal(vendor?.preferred, false);
      assert.equal(Boolean(vendor?.phone), true, slug);
      assert.equal((vendor?.blurb ?? "").length >= 120, true, slug);
      assertNoEmDash(slug, vendor?.blurb ?? "");
    }
    const coastal = seedVendors.find(
      (item) => item.slug === "coastal-plumbing-mechanical-corporation",
    );
    assert.equal(coastal?.phone, "239-643-3278");
    assert.equal(coastal?.license, "CFC1428902");
    const charlie = seedVendors.find((item) => item.slug === "charlies-angels-plumbing");
    assert.equal(charlie?.license, "CFC1430132");
    const acres = seedVendors.find((item) => item.slug === "r-acres-plumbing-co-llc");
    assert.equal(acres?.license, "CFC1425770");
    const aztec = seedVendors.find((item) => item.slug === "aztec-plumbing-drains");
    assert.equal(aztec?.phone, "(239) 309-1373");
    assert.equal(aztec?.address, "5700 Taylor Rd #A-3, Naples, FL 34109");
    assert.equal(aztec?.website, "https://www.aztecplumbing.net/service-area/naples-fl/");
    const cruz = seedVendors.find((item) => item.slug === "cruz-drywall-stucco-corp");
    assert.equal(cruz?.category, "Handyman");
    assert.equal(cruz?.phone, "(239) 290-1661");
    assert.equal(cruz?.website, null);
    assert.equal(cruz?.preferred, false);
    assert.equal(cruz?.claimed, false);
    assert.equal(
      plumbing.map((item) => item.slug).includes("cruz-drywall-stucco-corp"),
      false,
    );
  });

  it("updates the 3 flagged phones and clears thin blurbs plus phone flags", () => {
    for (const [slug, update] of Object.entries(FLAGGED_PHONE_UPDATES)) {
      const vendor = seedVendors.find((item) => item.slug === slug);
      assert.equal(vendor?.phone, update.phone, slug);
      assert.equal(vendor?.phoneHref, update.phoneHref, slug);
    }
    assert.equal(Object.keys(ENRICHED_VENDOR_BLURBS).length, 19);
    for (const [slug, blurb] of Object.entries(ENRICHED_VENDOR_BLURBS)) {
      const vendor = seedVendors.find((item) => item.slug === slug);
      assert.ok(vendor, slug);
      assert.equal(vendor?.blurb, blurb, slug);
      assert.equal(blurb.length >= 120, true, slug);
      assertNoEmDash(slug, blurb);
    }
    assert.equal(thinBlurbVendors(seedVendors).length, 0);
    const snapshot = buildLaunchReadinessSnapshot({
      vendors: seedVendors,
      exceptions: seedExceptions,
      env: {},
      today: "2026-12-28",
    });
    assert.equal(snapshot.items.find((item) => item.id === "add-plumbing")?.status, "DONE");
    assert.equal(snapshot.items.find((item) => item.id === "enrich-blurbs")?.status, "DONE");
    assert.equal(snapshot.items.find((item) => item.id === "verify-phones")?.status, "DONE");
    assert.equal(snapshot.items.find((item) => item.id === "connect-tools")?.status, "DONE");
    assert.equal(snapshot.items.find((item) => item.id === "connect-tools")?.countLabel, "5 / 5 tools connected");
    assert.equal(snapshot.items.find((item) => item.id === "stripe-smoke")?.status, "OPEN");
    assert.equal(snapshot.openCount, 1);
    assert.equal(snapshot.pillLabel, "Launch Readiness · 1 open");
  });

  it("restores Absolute Air Duct Cleaning and strips the unrelated Garcia domain", () => {
    const absolute = seedVendors.find((item) => item.slug === "absolute-air-duct-cleaning");
    assert.equal(absolute?.phone, "(239) 688-3700");
    assert.equal(absolute?.address, "505 Soleado Way, Fort Myers, FL 33966");
    assert.equal(absolute?.category, "Air Duct & Dryer Vent Cleaning");
    assert.deepEqual(absolute?.services, ["Air Duct Cleaning", "Dryer Vent Cleaning"]);
    assert.equal(absolute?.blurb.includes("Vicky"), false);
    assert.equal(JSON.stringify(absolute).includes("285-6103"), false);
    assert.equal(JSON.stringify(absolute).includes("College Park"), false);
    assert.equal(JSON.stringify(absolute).includes("Maid Service"), false);

    const garcia = seedVendors.find((item) => item.slug === "garcia-mobile-detailing");
    assert.equal(JSON.stringify(garcia).toLowerCase().includes("garciamobiledetail.com"), false);

    const dirtyGarcia = applyDirectoryCatalogUpgrade([
      {
        ...seedVendors[0]!,
        id: "v-nlc2-garcia-mobile-detailing",
        slug: "garcia-mobile-detailing",
        name: "Garcia Mobile Detailing",
        displayName: "Garcia Mobile Detailing",
        website: "https://garciamobiledetail.com",
        email: "hello@garciamobiledetail.com",
      },
    ]).find((item) => item.slug === "garcia-mobile-detailing");
    assert.equal(dirtyGarcia?.website, null);
    assert.equal(dirtyGarcia?.email, null);
  });

  it("publishes the upgraded catalog on llms-full.txt with zero em dashes", async () => {
    const vendors = await listPublicVendors();
    const text = buildLlmsFullTxt(vendors);
    for (const slug of DIRECTORY_UPGRADE_VENDOR_SLUGS) {
      const vendor = vendors.find((item) => item.slug === slug);
      assert.ok(vendor, slug);
      assert.equal(text.includes(vendor!.displayName), true, slug);
      assert.equal(text.includes(`https://napleslist.com/services/${slug}`), true, slug);
    }
    assert.equal(text.includes("Phone: (239) 643-2445"), true);
    assert.equal(text.includes("Phone: (239) 970-9554"), true);
    assert.equal(text.includes("Phone: (239) 467-4331"), true);
    assert.equal(text.includes("Phone: (844) 843-7222"), true);
    assert.equal(text.includes("Phone: (239) 688-3700"), true);
    assert.equal(text.includes("505 Soleado Way, Fort Myers, FL 33966") || text.includes("Absolute Air Duct Cleaning"), true);
    assert.equal(text.includes(ENRICHED_VENDOR_BLURBS["absolute-air-duct-cleaning"]!), true);
    assert.equal(text.includes("888-COLD-AIR"), false);
    assert.equal(text.includes("239-263-9975"), false);
    assert.equal(text.includes("844-The-Rabbit"), false);
    assert.equal(text.includes("garciamobiledetail.com"), false);
    assert.equal(text.includes("Maid Service"), false);
    assertNoEmDash("llms-full upgrade", text);
    assertNoEmDash("upgrade copy", directoryUpgradeCopy());
    const preferred = vendors.filter((vendor) => vendor.preferred);
    assert.equal(preferred.length, 0);
    for (const vendor of vendors) {
      const sanitized = sanitizePublicVendor({
        ...vendor,
        pipelineStage: "researched",
        mrr: 0,
      });
      assert.equal(sanitized.preferred, false, vendor.slug);
    }
  });

  it("keeps flagged phone count at zero against the live catalog", () => {
    assert.deepEqual(
      flaggedPhoneVendors(seedVendors).map((item) => item.slug),
      [],
    );
  });
});
