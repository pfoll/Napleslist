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
  extractEmailAddress,
  findDecisionMakerForVendor,
  firstNameFromContact,
  importVendorDecisionMakers,
  matchDecisionMakersToVendors,
  normalizeCompanyKey,
  parseVendorDecisionMakersPayload,
  planVendorDecisionMakerImport,
  resetVendorDecisionMakersMemoryForTests,
  resolveOutreachChannel,
  saveVendorDecisionMakers,
  scoreCompanyMatch,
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

const studioVendors = [
  sampleVendor({
    slug: "harbor-breeze-hvac",
    displayName: "Harbor Breeze HVAC",
    name: "Harbor Breeze HVAC LLC",
  }),
  sampleVendor({
    slug: "cypress-pool-care",
    displayName: "Cypress Pool Care",
    name: "Cypress Pool Care, Inc.",
  }),
  sampleVendor({
    slug: "lantern-lighting-co",
    displayName: "Lantern Lighting Co",
    name: "Lantern Lighting Company",
  }),
];

/** Fake founding export: exact snake_case shape, invented companies only. */
const snakeCaseFoundingPayload = {
  vendors: [
    {
      company_name: "Harbor Breeze HVAC, LLC",
      studio_display_name: "Harbor Breeze HVAC",
      decision_maker_name: "Jordan Lee",
      decision_maker_role: "Owner / Qualifier",
      decision_maker_status: "verified",
      direct_work_email: "jordan@harborbreeze.example",
      email_status: "direct",
      generic_or_office_email: "office@harborbreeze.example",
      direct_or_mobile_phone: "(239) 555-1001",
      main_office_phone: "(239) 555-1000",
      source_urls: ["https://example.com/harbor-breeze"],
      recommended_first_channel: "email",
      personalization_hook: "Local HVAC qualifier on the FL license.",
      gaps: "No SMS preference noted",
    },
    {
      company_name: "Cypress Pool Care Inc",
      studio_display_name: "Cypress Pool Care",
      decision_maker_name: "Riley Chen",
      decision_maker_role: "Manager",
      decision_maker_status: "verified",
      direct_work_email: null,
      email_status: "office",
      generic_or_office_email: "hello@cypresspool.example",
      direct_or_mobile_phone: null,
      main_office_phone: "(239) 555-2000",
      source_urls: ["https://example.com/cypress"],
      recommended_first_channel: "email",
      personalization_hook: "Family-run pool route in North Naples.",
      gaps: null,
    },
    {
      company_name: "Lantern Lighting Company",
      studio_display_name: "Lantern Lighting Co",
      decision_maker_name: null,
      decision_maker_role: null,
      decision_maker_status: "generic",
      direct_work_email: null,
      email_status: "none",
      generic_or_office_email: null,
      direct_or_mobile_phone: "(239) 555-3001",
      main_office_phone: "(239) 555-3000",
      source_urls: [],
      recommended_first_channel: "sms",
      personalization_hook: null,
      gaps: "No named decision maker",
    },
    {
      company_name: "Unlisted Roof Pros LLC",
      studio_display_name: "Unlisted Roof Pros",
      decision_maker_name: "Sam Ortiz",
      decision_maker_role: "Owner",
      decision_maker_status: "verified",
      direct_work_email: "sam@unlistedroof.example",
      email_status: "direct",
      generic_or_office_email: null,
      direct_or_mobile_phone: "(239) 555-4001",
      main_office_phone: null,
      source_urls: [],
      recommended_first_channel: "email",
      personalization_hook: "Invented unmatched company for tests.",
      gaps: null,
    },
  ],
};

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

describe("private vendor decision makers", () => {
  it("normalizes both { records } and snake_case { vendors } schemas", () => {
    const fromRecords = parseVendorDecisionMakersPayload(recordsPayload);
    assert.equal(fromRecords.records.length, 3);
    assert.equal(fromRecords.records[0]?.vendorSlug, "acme-cooling");
    assert.equal(fromRecords.records[0]?.emailType, "direct");
    assert.equal(fromRecords.records[1]?.emailType, "office");
    assert.equal(fromRecords.records[2]?.emailType, "none");
    assert.equal(fromRecords.records[2]?.recommendedChannel, "sms");

    const fromSnake = parseVendorDecisionMakersPayload(snakeCaseFoundingPayload);
    assert.equal(fromSnake.records.length, 4);
    assert.equal(fromSnake.records[0]?.companyName, "Harbor Breeze HVAC, LLC");
    assert.equal(fromSnake.records[0]?.studioDisplayName, "Harbor Breeze HVAC");
    assert.equal(fromSnake.records[0]?.contactName, "Jordan Lee");
    assert.equal(fromSnake.records[0]?.contactRole, "Owner / Qualifier");
    assert.equal(fromSnake.records[0]?.decisionMakerStatus, "verified");
    assert.equal(fromSnake.records[0]?.email, "jordan@harborbreeze.example");
    assert.equal(fromSnake.records[0]?.emailType, "direct");
    assert.equal(fromSnake.records[0]?.officeEmail, "office@harborbreeze.example");
    assert.equal(fromSnake.records[0]?.phone, "(239) 555-1001");
    assert.equal(fromSnake.records[0]?.officePhone, "(239) 555-1000");
    assert.deepEqual(fromSnake.records[0]?.sourceUrls, [
      "https://example.com/harbor-breeze",
    ]);
    assert.equal(
      fromSnake.records[0]?.personalizationHook,
      "Local HVAC qualifier on the FL license.",
    );

    assert.equal(fromSnake.records[1]?.emailType, "office");
    assert.equal(fromSnake.records[1]?.email, "hello@cypresspool.example");
    assert.equal(fromSnake.records[2]?.emailType, "none");
    assert.equal(fromSnake.records[2]?.recommendedChannel, "sms");
    assert.equal(fromSnake.records[2]?.decisionMakerStatus, "generic");

    assertNoEmDash("records json", JSON.stringify(fromRecords));
    assertNoEmDash("snake json", JSON.stringify(fromSnake));
  });

  it("fuzzy-matches suffix and punctuation differences without double-assigning vendors", () => {
    assert.equal(
      normalizeCompanyKey("Harbor Breeze HVAC, LLC"),
      normalizeCompanyKey("Harbor Breeze HVAC"),
    );
    assert.ok(scoreCompanyMatch("Cypress Pool Care Inc", "Cypress Pool Care") >= 0.9);
    assert.ok(
      scoreCompanyMatch("Lantern Lighting Company", "Lantern Lighting Co") >= 0.8,
    );

    const parsed = parseVendorDecisionMakersPayload(snakeCaseFoundingPayload).records;
    const { matched, unmatched } = matchDecisionMakersToVendors(parsed, studioVendors);
    assert.equal(matched.length, 3);
    assert.equal(unmatched.length, 1);
    assert.equal(unmatched[0]?.companyName, "Unlisted Roof Pros LLC");

    const slugs = matched.map((item) => item.vendorSlug).sort();
    assert.deepEqual(slugs, [
      "cypress-pool-care",
      "harbor-breeze-hvac",
      "lantern-lighting-co",
    ]);
    assert.equal(new Set(slugs).size, 3);

    const harbor = findDecisionMakerForVendor(
      matched.map((item) => item.record),
      studioVendors[0]!,
    );
    assert.equal(harbor?.contactName, "Jordan Lee");
  });

  it("reports unmatched names and refuses zero-write imports", async () => {
    const plan = planVendorDecisionMakerImport(
      snakeCaseFoundingPayload,
      studioVendors,
    );
    assert.equal(plan.recognized, true);
    assert.equal(plan.matched, 3);
    assert.equal(plan.unmatched, 1);
    assert.equal(plan.written, 3);
    assert.deepEqual(plan.unmatchedNames, ["Unlisted Roof Pros"]);

    const imported = await importVendorDecisionMakers(
      snakeCaseFoundingPayload,
      studioVendors,
    );
    assert.equal(imported.written, 3);
    assert.equal(imported.records.filter((item) => item.vendorSlug).length >= 3, true);

    const zeroPlan = planVendorDecisionMakerImport(
      {
        vendors: [
          {
            company_name: "Completely Unknown Trade Co",
            studio_display_name: "Completely Unknown Trade",
            decision_maker_name: "Pat Example",
            decision_maker_role: "Owner",
            decision_maker_status: "verified",
            direct_work_email: "pat@unknown.example",
            email_status: "direct",
            generic_or_office_email: null,
            direct_or_mobile_phone: "(239) 555-9999",
            main_office_phone: null,
            source_urls: [],
            recommended_first_channel: "email",
            personalization_hook: null,
            gaps: null,
          },
        ],
      },
      studioVendors,
    );
    assert.equal(zeroPlan.written, 0);
    assert.equal(zeroPlan.unmatchedNames.includes("Completely Unknown Trade"), true);

    const badShape = planVendorDecisionMakerImport({ hello: true }, studioVendors);
    assert.equal(badShape.recognized, false);
    assert.equal(badShape.written, 0);
  });

  it("extracts bare emails from annotated founding JSON values", () => {
    assert.equal(
      extractEmailAddress("office@terragarden.example (company site structured data)"),
      "office@terragarden.example",
    );
    assert.equal(
      extractEmailAddress("info@clearair.example (archived homepage, August 2026)"),
      "info@clearair.example",
    );
    assert.equal(extractEmailAddress("contact@freezetheheat.example"), "contact@freezetheheat.example");
    assert.equal(extractEmailAddress("not an email"), null);

    const annotated = parseVendorDecisionMakersPayload({
      vendors: [
        {
          company_name: "Terra Garden Fixture Inc",
          studio_display_name: "Terra Garden Fixture",
          decision_maker_name: "Pat Fixture",
          decision_maker_role: "Owner",
          decision_maker_status: "verified",
          email_status: "generic_only",
          generic_or_office_email:
            "office@terragarden-fixture.example (company site structured data)",
          direct_or_mobile_phone: "(239) 555-6305",
          recommended_first_channel: "Quo Call",
        },
      ],
    }).records[0]!;
    assert.equal(annotated.emailType, "office");
    assert.equal(annotated.email, "office@terragarden-fixture.example");
    assert.equal(annotated.officeEmail, "office@terragarden-fixture.example");
    assert.equal(annotated.recommendedChannel, "email");
  });

  it("phone-only defaults to Quo Call until A2P SMS is approved", () => {
    const vendor = sampleVendor({
      slug: "call-preferred-phone-only",
      displayName: "Call Preferred Phone Only",
      phone: "(239) 555-7777",
      email: null,
    });
    const dm: VendorDecisionMakerRecord = {
      vendorSlug: "call-preferred-phone-only",
      companyName: "Call Preferred Phone Only",
      contactName: null,
      contactRole: null,
      email: null,
      emailType: "none",
      phone: "(239) 555-7777",
      recommendedChannel: "call",
      personalizationHook: null,
    };
    const resolved = resolveOutreachChannel(vendor, dm);
    assert.equal(resolved.channel, "call");
    assert.equal(resolved.readinessLabel, "Phone-only · Quo");
    assert.equal(defaultChannelFromDecisionMaker(dm, vendor), "call");
    assert.equal(resolveOutreachChannel(vendor, dm, { smsApproved: true }).channel, "sms");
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
    assert.equal(defaultChannelFromDecisionMaker(phoneOnly), "call");
    assert.notEqual(defaultChannelFromDecisionMaker(phoneOnly), "email");

    const officeCard = decisionMakerCardFromRecord(office);
    assert.equal(officeCard.verified, true);
    assert.equal(officeCard.badge, "Verified decision maker");
    assert.equal(officeCard.name, "Kurt Mills");
    assert.equal(firstNameFromContact("Kurt Mills"), "Kurt");
  });

  it("counts saved-draft emails in resolveOutreachChannel for both drawers", () => {
    const phoneOnly = sampleVendor({
      slug: "fixture-draft-email",
      displayName: "Fixture Draft Email Co",
      phone: "(239) 555-9444",
      email: null,
    });
    const phoneDm: VendorDecisionMakerRecord = {
      vendorSlug: "fixture-draft-email",
      companyName: "Fixture Draft Email Co",
      contactName: null,
      contactRole: null,
      email: null,
      emailType: "none",
      phone: "(239) 555-9444",
      recommendedChannel: "sms",
      personalizationHook: null,
    };
    const withoutDraft = resolveOutreachChannel(phoneOnly, phoneDm);
    const withDraft = resolveOutreachChannel(phoneOnly, phoneDm, {
      draftEmail: "saved@fixture-draft.example",
    });
    assert.equal(withoutDraft.channel, "call");
    assert.equal(
      resolveOutreachChannel(phoneOnly, phoneDm, { smsApproved: true }).channel,
      "sms",
    );
    assert.equal(withDraft.channel, "email");
    assert.equal(withDraft.target, "saved@fixture-draft.example");
    assert.equal(withDraft.readinessLabel, "Office Email");
  });

  it("uses one resolveOutreachChannel path for Focus, Vendors, and readiness", () => {
    const directVendor = sampleVendor({
      slug: "fixture-direct-email",
      displayName: "Fixture Direct Email Co",
      phone: "(239) 555-9001",
      email: null,
    });
    const officeOnlyVendor = sampleVendor({
      slug: "fixture-office-email",
      displayName: "Fixture Office Email Co",
      phone: "(239) 555-9002",
      email: null,
    });
    const phoneOnlyVendor = sampleVendor({
      slug: "fixture-phone-only",
      displayName: "Fixture Phone Only Co",
      phone: "(239) 555-9003",
      email: null,
    });

    const directDm: VendorDecisionMakerRecord = {
      vendorSlug: "fixture-direct-email",
      companyName: "Fixture Direct Email Co",
      contactName: "Casey Direct",
      contactRole: "Owner",
      email: "casey@fixture-direct.example",
      emailType: "direct",
      phone: "(239) 555-9001",
      recommendedChannel: "email",
      personalizationHook: null,
    };
    const officeDm: VendorDecisionMakerRecord = {
      vendorSlug: "fixture-office-email",
      companyName: "Fixture Office Email Co",
      contactName: "George Office",
      contactRole: "Director",
      email: null,
      emailType: "none",
      officeEmail: "office@fixture-office.example",
      phone: "(239) 555-9002",
      recommendedChannel: "sms",
      personalizationHook: null,
    };
    const phoneDm: VendorDecisionMakerRecord = {
      vendorSlug: "fixture-phone-only",
      companyName: "Fixture Phone Only Co",
      contactName: null,
      contactRole: null,
      email: null,
      emailType: "none",
      phone: "(239) 555-9003",
      recommendedChannel: "sms",
      personalizationHook: null,
    };

    for (const [vendor, dm] of [
      [directVendor, directDm],
      [officeOnlyVendor, officeDm],
      [phoneOnlyVendor, phoneDm],
    ] as const) {
      const focus = resolveOutreachChannel(vendor, dm);
      const vendorsDrawer = resolveOutreachChannel(vendor, dm);
      assert.deepEqual(focus, vendorsDrawer);
      assert.equal(defaultChannelFromDecisionMaker(dm, vendor), focus.channel);
      assert.equal(
        decisionMakerCardFromRecord(dm, vendor).emailTypeBadge,
        focus.readinessLabel,
      );
      assert.equal(emailTypeBadgeFor(dm, null, vendor), focus.readinessLabel);
    }

    const direct = resolveOutreachChannel(directVendor, directDm);
    assert.equal(direct.channel, "email");
    assert.equal(direct.target, "casey@fixture-direct.example");
    assert.equal(direct.greetingName, "Casey");
    assert.equal(direct.readinessLabel, "Direct Email");

    const officeResolved = resolveOutreachChannel(officeOnlyVendor, officeDm);
    assert.equal(officeResolved.channel, "email");
    assert.equal(officeResolved.target, "office@fixture-office.example");
    assert.equal(officeResolved.greetingName, "George");
    assert.equal(officeResolved.readinessLabel, "Office Email");
    assert.equal(
      decisionMakerCardFromRecord(officeDm, officeOnlyVendor).email,
      "office@fixture-office.example",
    );

    const phone = resolveOutreachChannel(phoneOnlyVendor, phoneDm);
    assert.equal(phone.channel, "call");
    assert.equal(
      resolveOutreachChannel(phoneOnlyVendor, phoneDm, { smsApproved: true }).channel,
      "sms",
    );
    assert.equal(phone.target, "(239) 555-9003");
    assert.equal(phone.readinessLabel, "Phone-only · Quo");

    const readiness = buildContactReadinessWithEnrichment(
      [directVendor, officeOnlyVendor, phoneOnlyVendor],
      [directDm, officeDm, phoneDm],
    );
    assert.equal(readiness.directEmailReady, 1);
    assert.equal(readiness.officeEmailReady, 1);
    assert.equal(readiness.phoneOnlyQuoReady, 1);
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

  it("returns 401 unauthenticated and 422 when zero records would be written", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;

    const getUnauthorized = await GET(
      new Request("http://napleslist.test/api/vendors/decision-makers"),
    );
    assert.equal(getUnauthorized.status, 401);

    const postUnauthorized = await POST(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snakeCaseFoundingPayload),
      }),
    );
    assert.equal(postUnauthorized.status, 401);

    const unmatchedOnly = {
      vendors: [
        {
          company_name: "Ghost Vendor LLC",
          studio_display_name: "Ghost Vendor",
          decision_maker_name: "Casey Example",
          decision_maker_role: "Owner",
          decision_maker_status: "verified",
          direct_work_email: "casey@ghost.example",
          email_status: "direct",
          generic_or_office_email: null,
          direct_or_mobile_phone: "(239) 555-7777",
          main_office_phone: null,
          source_urls: [],
          recommended_first_channel: "email",
          personalization_hook: null,
          gaps: null,
        },
      ],
    };

    const zeroWrite = await POST(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify(unmatchedOnly),
      }),
    );
    assert.equal(zeroWrite.status, 422);
    const zeroBody = (await zeroWrite.json()) as {
      written: number;
      unmatchedNames: string[];
      records: VendorDecisionMakerRecord[];
    };
    assert.equal(zeroBody.written, 0);
    assert.equal(zeroBody.unmatchedNames.includes("Ghost Vendor"), true);
    assert.deepEqual(zeroBody.records, []);

    const badShape = await POST(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
        },
        body: JSON.stringify({ nope: true }),
      }),
    );
    assert.equal(badShape.status, 422);
  });

  it("authenticated import of snake_case fixture writes matched Studio vendors", async () => {
    process.env.ADMIN_ACCESS_KEY = ADMIN_KEY;
    // Use invented vendors via direct import helper (API uses live listVendors).
    const result = await importVendorDecisionMakers(
      snakeCaseFoundingPayload,
      studioVendors,
    );
    assert.equal(result.matched, 3);
    assert.equal(result.written, 3);
    assert.equal(result.unmatched, 1);

    // Seed-catalog path: match a real seed display name through the API.
    const seedPayload = {
      vendors: [
        {
          company_name: "South Point Pool Service, Inc",
          studio_display_name: "South Point Pool",
          decision_maker_name: "Taylor Example",
          decision_maker_role: "Owner",
          decision_maker_status: "verified",
          direct_work_email: "taylor@southpoint.example",
          email_status: "direct",
          generic_or_office_email: "info@southpoint.example",
          direct_or_mobile_phone: "(239) 555-2624",
          main_office_phone: "(239) 555-2620",
          source_urls: ["https://example.com/south-point"],
          recommended_first_channel: "email",
          personalization_hook: "Invented seed-match fixture only.",
          gaps: null,
        },
      ],
    };
    const response = await POST(
      new Request("http://napleslist.test/api/vendors/decision-makers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify(seedPayload),
      }),
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      written: number;
      matched: number;
      unmatched: number;
      records: VendorDecisionMakerRecord[];
    };
    assert.equal(body.written, 1);
    assert.equal(body.matched, 1);
    assert.equal(body.unmatched, 0);
    assert.equal(
      body.records.some((item) => item.vendorSlug === "south-point-pool"),
      true,
    );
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
    assert.equal(api.includes("422"), true);
    assert.equal(api.includes("unmatchedNames"), true);

    const lib = readFileSync(
      join(process.cwd(), "src/lib/vendor-decision-makers.ts"),
      "utf8",
    );
    assert.equal(
      lib.includes('VENDOR_DECISION_MAKERS_BLOB_PATH = "ops/vendor-decision-makers.json"'),
      true,
    );
    const blobAccess = readFileSync(
      join(process.cwd(), "src/lib/ops-backend-vercel-blob.ts"),
      "utf8",
    );
    assert.equal(blobAccess.includes('access: "private"'), true);
    assert.equal(lib.includes("company_name"), true);
    assert.equal(lib.includes("studio_display_name"), true);
  });

  it("upserts camelCase records into memory store without requiring Blob", async () => {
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
