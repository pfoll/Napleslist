import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { PATCH } from "@/app/api/vendors/route";
import { findOldCpcRange } from "@/lib/cpc-range-guard";
import { referralCountLabel } from "@/lib/referral-labels";
import { REFERRAL_COUNT_KEYS } from "@/lib/referral-snapshot";
import {
  getVendorById,
  resetNaplesListStoreMemoryForTests,
  upsertVendor,
} from "@/lib/store";
import { resetBlobAccessForTests } from "@/lib/blob-access";
import type { Vendor } from "@/lib/types";
import { canIssueSeal } from "@/lib/vendor-vetting";
import { sanitizePublicVendor } from "@/lib/vendor-sanitize";
import { OPS_BUNDLE_VERSION, parseOpsBundle } from "@/lib/ops-sync";

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  delete process.env.ADMIN_ACCESS_KEY;
});

function vettedVendor(overrides: Partial<Vendor> = {}): Vendor {
  return {
    id: "v-vet-1",
    slug: "vetting-fixture",
    name: "Vetting Fixture",
    displayName: "Vetting Fixture",
    category: "HVAC",
    services: [],
    website: null,
    phone: null,
    phoneHref: null,
    email: "owner@fixture.test",
    address: null,
    serviceArea: null,
    hours: null,
    founded: null,
    license: "CAC1822946",
    blurb: "Fixture",
    listingTier: "preferred",
    preferred: true,
    claimed: true,
    pipelineStage: "active-preferred",
    mrr: 99,
    verifiedLicense: true,
    licenseVerifiedAt: "2026-12-01",
    licenseExpiresAt: "2027-12-01",
    licenseCheckNotes: "DBPR extract matched.",
    coiCarrier: "Sample Mutual",
    coiExpiresAt: "2027-06-01",
    coiVerifiedAt: "2026-12-01",
    coiNotes: "COI names Naples List as certificate holder.",
    reviewScanDone: true,
    reviewScanAt: "2026-12-02",
    reviewScanNotes: "Public reviews scanned.",
    sealIssued: false,
    ...overrides,
  };
}

describe("release 2b vendor journey", () => {
  it("uses human labels on the Vendor Value Report", () => {
    assert.deepEqual(
      REFERRAL_COUNT_KEYS.map((key) => referralCountLabel(key)),
      [
        "Profile views",
        "Calls",
        "Website visits",
        "Quote requests",
        "Texts",
        "Newsletter clicks",
      ],
    );
    const page = readFileSync(
      new URL("../app/admin/referrals/report/[vendorId]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(page.includes("referralCountLabel"), true);
    assert.equal(page.includes("profile_view:"), false);
    const index = readFileSync(
      new URL("../app/admin/referrals/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(index.includes("referralCountLabel"), true);
    assert.equal(index.includes("{key}</th>"), false);
  });

  it("links /for-vendors pricing and payment buttons to noindex vendor terms", () => {
    const vendorsPage = readFileSync(
      new URL("../app/for-vendors/page.tsx", import.meta.url),
      "utf8",
    );
    const termsPage = readFileSync(
      new URL("../app/vendor-terms/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(vendorsPage.includes('href="/vendor-terms"'), true);
    assert.equal(
      vendorsPage.includes(
        "Payment received, bank transfers take 3-5 business days to clear.",
      ),
      true,
    );
    assert.equal(termsPage.includes("index: false"), true);
    assert.equal(termsPage.includes("follow: false"), true);
    assert.equal(vendorsPage.includes("—"), false);
  });

  it("rejects seal issuance until all three vetting checks pass", async () => {
    const incomplete = vettedVendor({ reviewScanDone: false, reviewScanAt: null });
    assert.equal(canIssueSeal(incomplete, "2026-12-29"), false);
    await assert.rejects(
      () => upsertVendor({ ...incomplete, sealIssued: true }),
      /review scan/i,
    );

    const ready = vettedVendor();
    assert.equal(canIssueSeal(ready, "2026-12-29"), true);
    const issued = await upsertVendor({ ...ready, sealIssued: true });
    assert.equal(issued.sealIssued, true);

    const lapsed = vettedVendor({
      id: "v-vet-2",
      slug: "vetting-lapsed",
      coiExpiresAt: "2026-12-01",
    });
    assert.equal(canIssueSeal(lapsed, "2026-12-29"), false);
  });

  it("rejects a seal PATCH when vetting is incomplete, and paid status does not issue it", async () => {
    process.env.ADMIN_ACCESS_KEY = "test-admin-key";
    await upsertVendor(vettedVendor({ reviewScanDone: false, mrr: 99, billingStatus: "active" }));
    const response = await PATCH(
      new Request("http://localhost/api/vendors", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-admin-key": "test-admin-key",
        },
        body: JSON.stringify({
          id: "v-vet-1",
          patch: { sealIssued: true },
        }),
      }),
    );
    assert.equal(response.status, 400);
    const saved = await getVendorById("v-vet-1");
    assert.equal(saved?.sealIssued, false);
    assert.equal(saved?.mrr, 99);
  });

  it("keeps vetting notes off the public vendor record", () => {
    const publicVendor = sanitizePublicVendor(
      vettedVendor({ sealIssued: true, coiNotes: "private carrier note" }),
    );
    assert.equal(publicVendor.sealIssued, true);
    assert.equal("coiNotes" in publicVendor, false);
    assert.equal("licenseCheckNotes" in publicVendor, false);
    assert.equal("reviewScanNotes" in publicVendor, false);
  });

  it("detects the old Collier click range and keeps backup version 1", () => {
    const oldRange = ["$", "49", " to ", "$", "140"].join("");
    assert.equal(findOldCpcRange(`clicks cost ${oldRange}`), oldRange);
    assert.equal(findOldCpcRange("HVAC is $49.37 and mold is $79.04"), null);
    assert.equal(findOldCpcRange("generator click is $140.69"), null);
    assert.equal(OPS_BUNDLE_VERSION, 1);
    const parsed = parseOpsBundle({ version: 1, keys: {} });
    assert.equal(parsed.error, null);
  });
});
