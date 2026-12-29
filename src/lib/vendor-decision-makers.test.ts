import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { GET, POST } from "../app/api/vendors/decision-makers/route";
import {
  buildContactReadinessWithEnrichment,
  decisionMakerCardFromRecord,
  defaultChannelFromDecisionMaker,
  emailTypeBadgeFor,
  findDecisionMakerForVendor,
  firstNameFromContact,
  normalizeCompanyKey,
  parseVendorDecisionMakersPayload,
  resetVendorDecisionMakersMemoryForTests,
  saveVendorDecisionMakers,
  type VendorDecisionMakerRecord,
} from "./vendor-decision-makers";
import type { Vendor } from "./types";

const ORIGINAL_ADMIN = process.env.ADMIN_ACCESS_KEY;
const ADMIN_KEY = "studio-test-key-decision-makers";

afterEach(() => {
  resetVendorDecisionMakersMemoryForTests();
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_ACCESS_KEY;
  else process.env.ADMIN_ACCESS_KEY = ORIGINAL_ADMIN;
});

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("\u2014"), false, label);
  assert.equal(value.includes("&md" + "ash;"), false, label);
}

function sampleVendor(partial: Partial<Vendor> & Pick<Vendor, "slug" | "displayName">): Vendor {
  return {
    id: `v-${partial.slug}`,
    name: partial.displayName,
    category: "HVAC",
    services: ["Service"],
    website: null,
    phone: null,
    phoneHref: null,
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Public directory blurb.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "researched",
    mrr: 0,
    verifiedLicense: false,
    ...partial,
  };
}

const recordsPayload = {
  records: [
    {
      vendorSlug: "acme-cooling",
      companyName: "Acme Cooling",
      contactName: "Alex Rivera",
      contactRole: "Owner",
      email: "alex@acmecooling.example",
      emailType: "direct",
      phone: "(239) 555-0101",
      recommendedChannel: "email",
      personalizationHook: "Local Naples HVAC owner since 2012.",
    },
    {
      vendorSlug: "office-hvac-co",
      companyName: "Office HVAC Co",
      contactName: "Kurt Mills",
      contactRole: "Manager & Qualifier",
      email: "info@officehvac.example",
      emailType: "office",
      phone: "(239) 555-0102",
      recommendedChannel: "email",
      personalizationHook: "FL qualifier on the HVAC license.",
    },
    {
      companyName: "Phone Only Pros",
      contactName: null,
      contactRole: null,
      email: null,
      emailType: "none",
      phone: "(239) 555-0103",
      recommendedChannel: "sms",
      personalizationHook: null,
    },
  ],
};

const vendorsPayload = {
  vendors: [
    {
      slug: "acme-cooling",
      companyName: "Acme Cooling LLC",
      contactName: "Alex Rivera",
      contactRole: "Owner",
      email: "alex@acmecooling.example",
      emailType: "direct",
      phone: "(239) 555-0101",
      recommendedChannel: "email",
      personalizationHook: "Hook A",
    },
  ],
};

describe("private vendor decision makers", () => {
  it("normalizes both { records } and { vendors } schemas", () => {
    const fromRecords = parseVendorDecisionMakersPayload(recordsPayload);
    assert.equal(fromRecords.records.length, 3);
    assert.equal(fromRecords.records[0]?.vendorSlug, "acme-cooling");
    assert.equal(fromRecords.records[0]?.emailType, "direct");
    assert.equal(fromRecords.records[1]?.emailType, "office");
    assert.equal(fromRecords.records[2]?.emailType, "none");
    assert.equal(fromRecords.records[2]?.recommendedChannel, "sms");

    const fromVendors = parseVendorDecisionMakersPayload(vendorsPayload);
    assert.equal(fromVendors.records.length, 1);
    assert.equal(fromVendors.records[0]?.vendorSlug, "acme-cooling");
    assert.equal(fromVendors.records[0]?.companyName, "Acme Cooling LLC");

    assertNoEmDash("records json", JSON.stringify(fromRecords));
    assertNoEmDash("vendors json", JSON.stringify(fromVendors));
  });

  it("matches records to vendors by slug or normalized company name", () => {
    const records = parseVendorDecisionMakersPayload(recordsPayload).records;
    const bySlug = findDecisionMakerForVendor(
      records,
      sampleVendor({ slug: "acme-cooling", displayName: "Different Label" }),
    );
    assert.equal(bySlug?.contactName, "Alex Rivera");

    const byName = findDecisionMakerForVendor(
      records,
      sampleVendor({
        slug: "phone-only-pros-naples",
        displayName: "Phone Only Pros",
        name: "Phone Only Pros of Naples",
      }),
    );
    assert.equal(byName?.emailType, "none");
    assert.equal(byName?.phone, "(239) 555-0103");

    assert.equal(
      normalizeCompanyKey("Acme Cooling LLC"),
      normalizeCompanyKey("Acme Cooling"),
    );
  });

  it("resolves Direct Email vs Office Email vs Phone-only badges and channels", () => {
    const records = parseVendorDecisionMakersPayload(recordsPayload).records;
    const direct = records[0]!;
    const office = records[1]!;
    const phoneOnly = records[2]!;

    assert.equal(emailTypeBadgeFor(direct), "Direct Email");
    assert.equal(emailTypeBadgeFor(office), "Office Email");
    assert.equal(emailTypeBadgeFor(phoneOnly), "Phone-only · Quo");

    assert.equal(defaultChannelFromDecisionMaker(direct), "email");
    assert.equal(defaultChannelFromDecisionMaker(office), "email");
    assert.equal(defaultChannelFromDecisionMaker(phoneOnly), "sms");
    assert.equal(
      defaultChannelFromDecisionMaker({
        ...phoneOnly,
        recommendedChannel: "call",
      }),
      "call",
    );
    assert.notEqual(defaultChannelFromDecisionMaker(phoneOnly), "email");

    const officeCard = decisionMakerCardFromRecord(office);
    assert.equal(officeCard.verified, true);
    assert.equal(officeCard.badge, "Verified decision maker");
    assert.equal(officeCard.name, "Kurt Mills");
    assert.equal(officeCard.title, "Manager & Qualifier");
    assert.equal(officeCard.emailTypeBadge, "Office Email");
    assert.equal(officeCard.personalizationHook, "FL qualifier on the HVAC license.");

    assert.equal(firstNameFromContact("Kurt Mills"), "Kurt");
    assert.equal(firstNameFromContact("Alex Rivera"), "Alex");
  });

  it("builds contact readiness from private enrichment", () => {
    const vendors = [
      sampleVendor({
        slug: "acme-cooling",
        displayName: "Acme Cooling",
        email: null,
        phone: "(239) 555-0101",
      }),
      sampleVendor({
        slug: "office-hvac-co",
        displayName: "Office HVAC Co",
        email: "info@officehvac.example",
      }),
      sampleVendor({
        slug: "phone-only-pros",
        displayName: "Phone Only Pros",
        phone: "(239) 555-0103",
      }),
      sampleVendor({
        slug: "unknown-trade",
        displayName: "Unknown Trade",
        phone: "(239) 555-0199",
      }),
    ];
    const records = parseVendorDecisionMakersPayload(recordsPayload).records;
    const summary = buildContactReadinessWithEnrichment(vendors, records);
    assert.equal(summary.directEmailReady, 1);
    assert.equal(summary.officeEmailReady, 1);
    assert.equal(summary.phoneOnlyQuoReady, 2);
    assert.equal(summary.needsDecisionMaker, 2);
    assert.equal(summary.total, 4);
  });

  it("returns 401 for unauthenticated GET and POST", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;

    const getUnauthorized = await GET(
      new Request("http://napleslist.test/api/vendors/decision-makers"),
    );
    assert.equal(getUnauthorized.status, 401);

    const postUnauthorized = await POST(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recordsPayload),
      }),
    );
    assert.equal(postUnauthorized.status, 401);

    const getOk = await GET(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        headers: { "x-admin-key": ADMIN_KEY },
      }),
    );
    assert.equal(getOk.status, 200);
    const empty = (await getOk.json()) as { records: VendorDecisionMakerRecord[] };
    assert.deepEqual(empty.records, []);

    const postOk = await POST(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
        },
        body: JSON.stringify(vendorsPayload),
      }),
    );
    assert.equal(postOk.status, 200);
    const saved = (await postOk.json()) as { records: VendorDecisionMakerRecord[] };
    assert.equal(saved.records.length, 1);
    assert.equal(saved.records[0]?.vendorSlug, "acme-cooling");
  });

  it("keeps private enrichment helpers and API behind admin auth with zero banned copy", () => {
    const files = [
      "src/lib/vendor-decision-makers.ts",
      "src/lib/vendor-decision-makers.test.ts",
      "src/app/api/vendors/decision-makers/route.ts",
      "src/components/admin/DecisionMakerUploadPanel.tsx",
      "src/components/admin/DecisionMakersProvider.tsx",
      "src/components/admin/DecisionMakerCard.tsx",
    ];
    const privateExportNeedle = ["founding", "18", "decision", "makers"].join("-");
    for (const relative of files) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      assertNoEmDash(relative, source);
      const lower = source.toLowerCase();
      assert.equal(lower.includes("din" + "ing"), false, relative);
      assert.equal(lower.includes("restau" + "rant"), false, relative);
      if (!relative.endsWith(".test.ts")) {
        assert.equal(
          source.includes("Car" + "los A. Nie" + "to"),
          false,
          relative,
        );
        assert.equal(source.includes(privateExportNeedle), false, relative);
      }
    }

    const api = readFileSync(
      join(process.cwd(), "src/app/api/vendors/decision-makers/route.ts"),
      "utf8",
    );
    assert.equal(api.includes("requestHasAdminKey"), true);

    const lib = readFileSync(
      join(process.cwd(), "src/lib/vendor-decision-makers.ts"),
      "utf8",
    );
    assert.equal(lib.includes('VENDOR_DECISION_MAKERS_BLOB_PATH = "ops/vendor-decision-makers.json"'), true);
    assert.equal(lib.includes('access: "private"'), true);
  });

  it("upserts into memory store without requiring Blob", async () => {
    const state = await saveVendorDecisionMakers(recordsPayload);
    assert.equal(state.records.length, 3);
    const again = await saveVendorDecisionMakers({
      records: [
        {
          vendorSlug: "acme-cooling",
          companyName: "Acme Cooling",
          contactName: "Alex Rivera",
          contactRole: "Owner",
          email: "alex@acmecooling.example",
          emailType: "direct",
          phone: "(239) 555-0199",
          recommendedChannel: "email",
          personalizationHook: "Updated hook",
        },
      ],
    });
    assert.equal(again.records.length, 3);
    const acme = again.records.find((item) => item.vendorSlug === "acme-cooling");
    assert.equal(acme?.phone, "(239) 555-0199");
    assert.equal(acme?.personalizationHook, "Updated hook");
  });
});
