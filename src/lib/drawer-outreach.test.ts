import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DraftReviewCard } from "../components/admin/AgentWorkDrawer";
import { DecisionMakerCard } from "../components/admin/DecisionMakerCard";
import { DecisionMakersProvider } from "../components/admin/DecisionMakersProvider";
import { OutreachComposer } from "../components/admin/OutreachComposer";
import {
  draftEmailFromSaved,
  isOperatorSavedDraft,
  pickVendorOutreachDraft,
  resolveVendorDrawerOutreach,
  seedFocusDrawerOutreach,
  seedVendorsDrawerOutreach,
} from "./drawer-outreach";
import {
  SMS_MAX_SEGMENTS,
  countSmsSegments,
} from "./outreach-channel";
import { resolveFoundingWhyNow } from "./ready-for-review-trade";
import {
  parseVendorDecisionMakersPayload,
  resolveOutreachChannel,
  type VendorDecisionMakerRecord,
} from "./vendor-decision-makers";
import type { AgentDeliverable, ExceptionItem, Vendor } from "./types";

function freezeTheHeat(): Vendor {
  return {
    id: "v-nlc2-freeze-the-heat",
    slug: "freeze-the-heat",
    name: "Freeze The Heat",
    displayName: "Freeze The Heat",
    category: "Air Duct & Dryer Vent Cleaning",
    services: ["Dryer Vent Cleaning"],
    website: "https://freezetheheat.example/",
    phone: "(239) 555-1001",
    phoneHref: "tel:+12395551001",
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Family-owned Naples duct cleaning.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: false,
  };
}

function terraGarden(): Vendor {
  return {
    id: "v-1798326579065",
    slug: "terra-garden-solutions",
    name: "Terra Garden Solutions",
    displayName: "Terra Garden Solutions",
    category: "Lawn & Landscaping",
    services: ["Lawn Care"],
    website: "https://terragarden.example",
    phone: "(239) 555-1002",
    phoneHref: "tel:+12395551002",
    email: null,
    address: null,
    serviceArea: "Bonita Springs and Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Southwest Florida lawn care.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: false,
  };
}

function phoneOnlyVendor(slug: string, name: string, id: string): Vendor {
  return {
    id,
    slug,
    name,
    displayName: name,
    category: "Air Duct & Dryer Vent Cleaning",
    services: ["Dryer Vent Cleaning"],
    website: null,
    phone: "(239) 555-1099",
    phoneHref: "tel:+12395551099",
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Fixture phone-only vendor.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: false,
  };
}

const freezeDm: VendorDecisionMakerRecord = {
  vendorSlug: "freeze-the-heat",
  companyName: "Freeze The Heat",
  contactName: "Avery Fixture",
  contactRole: "Owner",
  email: "contact@freezetheheat.example",
  emailType: "office",
  officeEmail: "contact@freezetheheat.example",
  phone: "(239) 555-1001",
  recommendedChannel: "sms",
  personalizationHook: null,
  decisionMakerStatus: "verified",
};

const terraDm: VendorDecisionMakerRecord = {
  vendorSlug: "terra-garden-solutions",
  companyName: "Terra Garden Solutions",
  contactName: "Terra Fixture",
  contactRole: "Owner",
  email: "office@terragarden.example",
  emailType: "office",
  officeEmail: "office@terragarden.example",
  phone: "(239) 555-1002",
  recommendedChannel: "call",
  personalizationHook: null,
  decisionMakerStatus: "verified",
};

const phoneDm = (
  slug: string,
  name: string,
): VendorDecisionMakerRecord => ({
  vendorSlug: slug,
  companyName: name,
  contactName: null,
  contactRole: null,
  email: null,
  emailType: "none",
  phone: "(239) 555-1099",
  recommendedChannel: "call",
  personalizationHook: null,
  decisionMakerStatus: "generic",
});

describe("drawer outreach seed paths", () => {
  it("Focus and Vendors share Email for Freeze/Terra and Call for phone-only pre-A2P", () => {
    const clearAir = phoneOnlyVendor(
      "clearair-solutions",
      "ClearAir Solutions",
      "v-nlc2-clearair-solutions",
    );
    for (const [vendor, dm, expected] of [
      [freezeTheHeat(), freezeDm, "email"],
      [terraGarden(), terraDm, "email"],
      [clearAir, phoneDm(clearAir.slug, clearAir.displayName), "call"],
    ] as const) {
      const focus = seedFocusDrawerOutreach(vendor, dm, null);
      const vendors = seedVendorsDrawerOutreach(vendor, dm, null);
      assert.equal(focus.channel, expected);
      assert.equal(vendors.channel, expected);
      assert.equal(focus.channel, vendors.channel);
      assert.equal(focus.to, vendors.to);
      assert.equal(focus.body, vendors.body);
      assert.equal(focus.keptSavedDraft, false);
      assert.equal(resolveOutreachChannel(vendor, dm).channel, focus.channel);
    }
  });

  it("stale auto SMS draft does not override Email for Freeze The Heat", () => {
    const vendor = freezeTheHeat();
    const staleSms = {
      channel: "sms",
      to: "(239) 555-1001",
      subject: "",
      body: "Patrick, Naples List. Freeze The Heat is live. Founding Preferred $99/mo opens Jan 15.",
      operatorSaved: false,
      updatedAt: "2026-12-27T17:00:00.000Z",
    };
    const focus = seedFocusDrawerOutreach(vendor, freezeDm, staleSms);
    const vendors = seedVendorsDrawerOutreach(vendor, freezeDm, staleSms);
    assert.equal(focus.channel, "email");
    assert.equal(vendors.channel, "email");
    assert.equal(focus.keptSavedDraft, false);
    assert.equal(vendors.keptSavedDraft, false);
    assert.equal(focus.body, vendors.body);
    assert.match(focus.to, /contact@freezetheheat\.example/i);
  });

  it("counts an email on a saved draft in the shared resolver for both drawers", () => {
    const vendor = phoneOnlyVendor(
      "fixture-draft-email",
      "Fixture Draft Email Co",
      "v-fixture-draft-email",
    );
    const dm = phoneDm(vendor.slug, vendor.displayName);
    const saved = {
      channel: "email" as const,
      to: "hello@fixture-draft.example",
      subject: "Founding seat",
      body: "",
      operatorSaved: false,
    };
    const focus = seedFocusDrawerOutreach(vendor, dm, saved);
    const vendors = seedVendorsDrawerOutreach(vendor, dm, saved);
    const withDraftEmail = resolveOutreachChannel(vendor, dm, {
      draftEmail: saved.to,
    });
    assert.equal(withDraftEmail.channel, "email");
    assert.equal(withDraftEmail.readinessLabel, "Office Email");
    assert.equal(focus.channel, "email");
    assert.equal(vendors.channel, "email");
    assert.equal(focus.to, saved.to);
    assert.equal(vendors.to, saved.to);
  });

  it("keeps operator-saved drafts in both drawers with the same body", () => {
    const vendor = phoneOnlyVendor(
      "absolute-air-duct-cleaning",
      "Absolute Air Duct Cleaning",
      "v-1798326253597",
    );
    const dm = phoneDm(vendor.slug, vendor.displayName);
    const operatorSms = {
      channel: "sms",
      to: "(239) 555-1099",
      subject: "",
      body: "Hi Absolute, Patrick here from Naples List. Founding Preferred seats are open.",
      heyDraftUrl: "https://app.hey.com/drafts/fixture-absolute",
      operatorSaved: true,
      updatedAt: "2026-12-26T23:27:00.000Z",
    };
    const focus = seedFocusDrawerOutreach(vendor, dm, operatorSms);
    const vendors = seedVendorsDrawerOutreach(vendor, dm, operatorSms);
    assert.equal(focus.channel, "sms");
    assert.equal(vendors.channel, "sms");
    assert.equal(focus.body, operatorSms.body);
    assert.equal(vendors.body, operatorSms.body);
    assert.equal(focus.keptSavedDraft, true);
    assert.equal(vendors.keptSavedDraft, true);
    assert.equal(isOperatorSavedDraft(operatorSms), true);
  });

  it("ignores older auto email drafts so both drawers show the generated default", () => {
    const vendor = freezeTheHeat();
    const oldAuto = {
      channel: "email",
      to: "contact@freezetheheat.example",
      subject: "2 Founding Air Duct Spots on Naples List (Founding Class opens Jan 15): Freeze",
      body: "Hi, this is Patrick Follen from Naples List with a long founding pitch. ".repeat(20),
      operatorSaved: false,
      updatedAt: "2026-12-20T12:00:00.000Z",
    };
    assert.equal(oldAuto.body.length > 1000, true);
    const focus = seedFocusDrawerOutreach(vendor, freezeDm, oldAuto);
    const vendors = seedVendorsDrawerOutreach(vendor, freezeDm, oldAuto);
    assert.equal(focus.channel, "email");
    assert.equal(vendors.channel, "email");
    assert.equal(focus.keptSavedDraft, false);
    assert.equal(focus.body, vendors.body);
    assert.equal(focus.body.includes("Hi, this is Patrick Follen"), false);
    assert.match(focus.body, /^Hi Avery,/);
  });

  it("phone-only defaults to Call until Quo A2P SMS is approved", () => {
    const vendor = phoneOnlyVendor(
      "grace-electric-of-swfl",
      "Grace Electric of SWFL",
      "v18",
    );
    const dm = phoneDm(vendor.slug, vendor.displayName);
    assert.equal(dm.recommendedChannel, "call");
    const resolved = resolveOutreachChannel(vendor, dm);
    assert.equal(resolved.channel, "call");
    assert.equal(resolved.readinessLabel, "Phone-only · Quo");
    const focus = seedFocusDrawerOutreach(vendor, dm, null);
    const vendors = seedVendorsDrawerOutreach(vendor, dm, null);
    assert.equal(focus.channel, "call");
    assert.equal(vendors.channel, "call");
    const smsReady = resolveOutreachChannel(vendor, dm, { smsApproved: true });
    assert.equal(smsReady.channel, "sms");
  });

  it("pickVendorOutreachDraft prefers newest operator-saved over older auto drafts", () => {
    const vendor = phoneOnlyVendor(
      "lint-out-dryer-vent-air-duct-cleaning",
      "Lint Out Dryer Vent & Air Duct Cleaning",
      "v-nlc2-lint-out-dryer-vent-air-duct-cleaning",
    );
    const exceptions: ExceptionItem[] = [
      {
        id: "ex-founding-lint-out-dryer-vent-air-duct-cleaning",
        type: "founding-pitch",
        entityId: vendor.id,
        entityLabel: vendor.displayName,
        title: "Lint Out is ready for a founding pitch",
        why: "Fixture why",
        confidence: 0.9,
        evidence: [],
        impact: "Founding",
        revenueImpact: 99,
        recommendation: "Approve",
        status: "open",
        reasonCode: "REV_FOUNDING_BATCH",
        scoring: {
          mrrAtStake: 99,
          dealKind: "preferred",
          inactiveEntity: false,
          wrongContact: false,
          parkedUrl: false,
          lowReview: false,
          preferredListing: false,
          hoursToDeadline: 72,
          ownerOperated: true,
          liveProfile: true,
          unverified: false,
          anchorsOpen: 1,
          preferredOpen: 3,
          lastPreferredSeat: false,
          effortMinutes: 15,
          listingTier: "basic",
        },
        deliverable: {
          channel: "email",
          to: "info@lintout.example",
          subject: "Old long pitch",
          body: "Hi, this is Patrick Follen with the old long pitch.",
          updatedAt: "2026-12-20T12:00:00.000Z",
        },
      },
      {
        id: "ex-founding-lint-out-dryer-vent-air-duct-cleaning-2",
        type: "founding-pitch",
        entityId: vendor.id,
        entityLabel: vendor.displayName,
        title: "Lint Out follow-up",
        why: "Fixture why",
        confidence: 0.9,
        evidence: [],
        impact: "Founding",
        revenueImpact: 99,
        recommendation: "Approve",
        status: "open",
        reasonCode: "REV_FOUNDING_BATCH",
        scoring: {
          mrrAtStake: 99,
          dealKind: "preferred",
          inactiveEntity: false,
          wrongContact: false,
          parkedUrl: false,
          lowReview: false,
          preferredListing: false,
          hoursToDeadline: 72,
          ownerOperated: true,
          liveProfile: true,
          unverified: false,
          anchorsOpen: 1,
          preferredOpen: 3,
          lastPreferredSeat: false,
          effortMinutes: 15,
          listingTier: "basic",
        },
        deliverable: {
          channel: "email",
          to: "info@lintout.example",
          subject: "A quieter way for Lint Out",
          body: "Hi Morgan,\n\nNaples List founding note.",
          operatorSaved: true,
          updatedAt: "2026-12-28T18:00:00.000Z",
        },
      },
    ];
    const picked = pickVendorOutreachDraft(vendor, exceptions);
    assert.equal(picked?.operatorSaved, true);
    assert.match(String(picked?.body ?? ""), /^Hi Morgan,/);
    assert.equal(draftEmailFromSaved(picked), "info@lintout.example");
  });

  it("replaces over-limit saved SMS with the short template and keeps approve enabled", () => {
    const vendor = freezeTheHeat();
    const longBody = "Hi there. ".repeat(80);
    assert.equal(
      countSmsSegments(longBody).segments > SMS_MAX_SEGMENTS,
      true,
    );
    const seeded = seedFocusDrawerOutreach(vendor, freezeDm, {
      channel: "sms",
      to: "(239) 555-1001",
      subject: "ignored",
      body: longBody,
      operatorSaved: true,
    });
    assert.equal(seeded.channel, "sms");
    assert.equal(seeded.replacedOverLimitSms, true);
    assert.equal(seeded.keptSavedDraft, true);
    assert.equal(countSmsSegments(seeded.body).segments <= SMS_MAX_SEGMENTS, true);
    assert.equal(seeded.body.includes(longBody.slice(0, 40)), false);
    assert.equal(seeded.subject, "");
  });

  it("treats empty-body drafts without HEY as not operator-saved", () => {
    assert.equal(
      isOperatorSavedDraft({
        channel: "sms",
        to: "(239) 555-1001",
        body: "  ",
        heyDraftUrl: null,
      }),
      false,
    );
    assert.equal(
      isOperatorSavedDraft({
        channel: "sms",
        body: "Saved copy",
        heyDraftUrl: "https://app.hey.com/drafts/x",
      }),
      true,
    );
  });
});

function importedDm(
  vendor: Vendor,
  contactName: string | null,
  annotatedEmail: string,
): VendorDecisionMakerRecord {
  const record = parseVendorDecisionMakersPayload({
    vendors: [
      {
        company_name: vendor.displayName,
        studio_display_name: vendor.displayName,
        decision_maker_name: contactName,
        decision_maker_role: contactName ? "Owner" : null,
        decision_maker_status: contactName ? "verified" : "generic",
        email_status: "generic_only",
        generic_or_office_email: annotatedEmail,
        direct_or_mobile_phone: vendor.phone,
        recommended_first_channel: "Quo Call",
      },
    ],
  }).records[0]!;
  return { ...record, vendorSlug: vendor.slug };
}

function draftException(
  vendor: Vendor,
  deliverable: AgentDeliverable | undefined,
  overrides: Partial<ExceptionItem> = {},
): ExceptionItem {
  return {
    id: `ex-founding-${vendor.slug}`,
    type: "founding-pitch",
    entityId: vendor.id,
    entityLabel: vendor.displayName,
    title: "Fixture",
    why: "Fixture why",
    confidence: 0.9,
    evidence: [],
    impact: "Founding outreach",
    revenueImpact: 99,
    recommendation: "Approve",
    status: "approved",
    reasonCode: "REV_FOUNDING_BATCH",
    scoring: {} as ExceptionItem["scoring"],
    agentStatus: "ready_for_review",
    deliverable,
    ...overrides,
  };
}

function testIdText(html: string, testId: string): string | null {
  return html.match(new RegExp(`data-testid="${testId}"[^>]*>([^<]*)<`))?.[1] ?? null;
}

function selectedChannel(html: string, prefix: string): string | null {
  const tag = (html.match(/<button[^>]*aria-selected="true"[^>]*>/) ?? [""])[0];
  return tag.match(new RegExp(`data-testid="${prefix}-channel-(\\w+)"`))?.[1] ?? null;
}

function graceElectric(): Vendor {
  return {
    ...phoneOnlyVendor("grace-electric-of-swfl", "Grace Electric of SWFL", "v18"),
    category: "Electrical",
  };
}

describe("saved draft decides the card and both drawers", () => {
  (globalThis as { React?: typeof React }).React = React;
  const vendor = graceElectric();
  const dm = importedDm(
    vendor,
    "Robin Fixture",
    "sparks@fixture-electric.example (as published on a company page)",
  );
  const email = "sparks@fixture-electric.example";
  const sms: AgentDeliverable = {
    channel: "sms",
    to: "(239) 555-1099",
    subject: "",
    body: "Saved fixture SMS from Patrick at Naples List.",
    updatedAt: "2026-12-27T12:00:00.000Z",
  };

  it("Grace-shaped: saved SMS wins over an annotated email and the card still lists it", () => {
    assert.equal(resolveOutreachChannel(vendor, dm).channel, "email");
    for (const exception of [
      draftException(vendor, { ...sms, operatorSaved: true }),
      draftException(vendor, { ...sms, heyDraftId: "fixture-1" }),
      // Production shape before the operatorSaved flag existed.
      draftException(vendor, sms, { agentStatus: "completed" }),
    ]) {
      const vendors = resolveVendorDrawerOutreach(vendor, dm, [exception]);
      assert.equal(vendors.channel, "sms");
      assert.equal(vendors.body, sms.body);
      assert.equal(vendors.card.channel, "sms");
      assert.equal(vendors.card.savedDraftLabel, "Saved draft · Quo SMS");
      assert.equal(vendors.card.email, email);

      const focusHtml = renderToStaticMarkup(
        React.createElement(
          DecisionMakersProvider as React.FC<{ initialRecords: VendorDecisionMakerRecord[] }>,
          { initialRecords: [dm] },
          React.createElement(DraftReviewCard, {
            exception,
            vendor,
            onExceptionUpdate: () => undefined,
          }),
        ),
      );
      const vendorsHtml =
        renderToStaticMarkup(React.createElement(DecisionMakerCard, { model: vendors.card })) +
        renderToStaticMarkup(
          React.createElement(OutreachComposer, {
            vendor,
            resolved: vendors,
            testIdPrefix: "vendor-outreach",
          }),
        );
      for (const [html, prefix] of [
        [focusHtml, "focus-outreach"],
        [vendorsHtml, "vendor-outreach"],
      ] as const) {
        assert.equal(testIdText(html, "decision-maker-email-type"), "Saved draft · Quo SMS");
        assert.equal(testIdText(html, "decision-maker-email"), email);
        assert.match(html, /Office email/);
        assert.equal(selectedChannel(html, prefix), "sms");
        assert.equal(testIdText(html, `${prefix}-saved-draft-badge`), "Saved draft");
        assert.ok(html.includes(sms.body));
      }
    }
  });

  it("labels saved Email and Call drafts and falls back without one", () => {
    for (const [channel, to, label] of [
      ["email", email, "Saved draft · Email"],
      ["call", "(239) 555-1099", "Saved draft · Quo Call"],
    ] as const) {
      const result = resolveVendorDrawerOutreach(vendor, dm, [
        draftException(vendor, { ...sms, channel, to, operatorSaved: true }),
      ]);
      assert.equal(result.channel, channel);
      assert.equal(result.card.savedDraftLabel, label);
    }
    const auto = resolveVendorDrawerOutreach(vendor, dm, [draftException(vendor, sms)]);
    assert.equal(auto.channel, "email");
    assert.equal(auto.channelLabel, "Office Email");
    assert.equal(auto.card.savedDraftLabel, null);
  });

  it("picks the same draft regardless of queue order and without enrichment", () => {
    const a = draftException(vendor, { ...sms, operatorSaved: true });
    const b = draftException(
      vendor,
      { ...sms, channel: "email", to: email, operatorSaved: true },
      { id: "ex-other" },
    );
    assert.deepEqual(
      resolveVendorDrawerOutreach(vendor, null, [a, b]),
      resolveVendorDrawerOutreach(vendor, null, [b, a]),
    );
    const bare = resolveVendorDrawerOutreach(vendor, null, [
      a,
      draftException(vendor, { ...sms, channel: "email", to: email }, { id: "ex-auto" }),
    ]);
    assert.equal(bare.card.savedDraftLabel, "Saved draft · Quo SMS");
    assert.equal(bare.card.email, email);
  });

  it("every card and composer surface uses the shared resolver", () => {
    for (const file of ["TriageQueue", "AgentWorkDrawer", "VendorStudio"]) {
      const source = readFileSync(`src/components/admin/${file}.tsx`, "utf8");
      assert.match(source, /resolveVendorDrawerOutreach\(/);
      assert.doesNotMatch(source, /decisionMakerCardFromRecord|decisionMakerFromVendor|resolveOutreachChannel/);
    }
    assert.doesNotMatch(
      readFileSync("src/components/admin/OutreachComposer.tsx", "utf8"),
      /resolveOutreachChannel|seedDrawerOutreach/,
    );
  });

  it("Why now on an approved pitch uses the live category", () => {
    const exception = {
      type: "founding-pitch" as const,
      why: "Lawn Co is a basic Tree Services listing in the Founding Pitch pipeline. Tree Services still has 1 Anchor.",
    };
    assert.equal(
      resolveFoundingWhyNow(exception, { category: "Lawn & Landscaping" }),
      "Lawn Co is a basic Lawn & Landscaping listing in the Founding Pitch pipeline. Lawn & Landscaping still has 1 Anchor.",
    );
  });
});

describe("production-shaped drawer agreement fixture (fake data only)", () => {
  it("card label, Focus, and Vendors agree for the eight QA vendors", () => {
    const rows: Array<{
      vendor: Vendor;
      dm: VendorDecisionMakerRecord | null;
      draft: (Omit<AgentDeliverable, "subject"> & { subject?: string }) | null;
      agentStatus?: ExceptionItem["agentStatus"];
      expectChannel: "email" | "sms" | "call";
      expectLabel: string;
      expectKept: boolean;
    }> = [
      {
        vendor: freezeTheHeat(),
        dm: freezeDm,
        draft: {
          channel: "sms",
          to: "(239) 555-1001",
          body: "Stale auto SMS for Freeze The Heat.",
          operatorSaved: false,
          updatedAt: "2026-12-27T17:03:00.000Z",
        },
        expectChannel: "email",
        expectLabel: "Office Email",
        expectKept: false,
      },
      {
        vendor: terraGarden(),
        dm: importedDm(terraGarden(), "Terra Fixture", "office@terragarden.example (site structured data)"),
        draft: {
          channel: "email",
          to: "office@terragarden.example",
          subject: "Founding",
          body: "Hi Terra,\n\nAuto email draft.",
          operatorSaved: false,
          updatedAt: "2026-12-27T17:03:00.000Z",
        },
        expectChannel: "email",
        expectLabel: "Office Email",
        expectKept: false,
      },
      {
        vendor: phoneOnlyVendor(
          "clearair-solutions",
          "ClearAir Solutions",
          "v-nlc2-clearair-solutions",
        ),
        dm: importedDm(phoneOnlyVendor("clearair-solutions", "ClearAir Solutions", "x"), null, "info@clearair.example (archived homepage)"),
        draft: {
          channel: "sms",
          to: "(239) 555-1099",
          body: "Auto SMS ClearAir",
          operatorSaved: false,
        },
        expectChannel: "email",
        expectLabel: "Office Email",
        expectKept: false,
      },
      {
        vendor: phoneOnlyVendor(
          "jack-air-duct-dryer-vent-cleaning",
          "Jack Air Duct & Dryer Vent Cleaning",
          "v-nlc2-jack-air-duct-dryer-vent-cleaning",
        ),
        dm: importedDm(phoneOnlyVendor("jack-air-duct-dryer-vent-cleaning", "Jack Air Duct & Dryer Vent Cleaning", "x"), null, "info@jackair.example (archived contact page)"),
        draft: {
          channel: "call",
          to: "(239) 555-1099",
          body: "Call script auto",
          operatorSaved: false,
        },
        expectChannel: "email",
        expectLabel: "Office Email",
        expectKept: false,
      },
      {
        vendor: phoneOnlyVendor(
          "naples-air-duct-cleaning-pros",
          "Naples Air Duct Cleaning Pros",
          "v-nlc2-naples-air-duct-cleaning-pros",
        ),
        dm: phoneDm(
          "naples-air-duct-cleaning-pros",
          "Naples Air Duct Cleaning Pros",
        ),
        draft: null,
        expectChannel: "call",
        expectLabel: "Phone-only · Quo",
        expectKept: false,
      },
      {
        vendor: graceElectric(),
        dm: importedDm(graceElectric(), "Robin Fixture", "sparks@fixture-electric.example (as published on a company page)"),
        agentStatus: "completed",
        draft: {
          channel: "sms",
          to: "(239) 555-1099",
          body: "Saved Grace SMS under 2 segments.",
        },
        expectChannel: "sms",
        expectLabel: "Saved draft · Quo SMS",
        expectKept: true,
      },
      {
        vendor: {
          ...phoneOnlyVendor(
            "lint-out-dryer-vent-air-duct-cleaning",
            "Lint Out Dryer Vent & Air Duct Cleaning",
            "v-nlc2-lint-out-dryer-vent-air-duct-cleaning",
          ),
        },
        dm: {
          vendorSlug: "lint-out-dryer-vent-air-duct-cleaning",
          companyName: "Lint Out",
          contactName: "Morgan Fixture",
          contactRole: "Owner",
          email: "info@lintout.example",
          emailType: "office",
          officeEmail: "info@lintout.example",
          phone: "(239) 555-1088",
          recommendedChannel: "call",
          personalizationHook: null,
          decisionMakerStatus: "verified",
        },
        draft: {
          channel: "email",
          to: "info@lintout.example",
          subject: "Old long",
          body: "Hi, this is Patrick Follen with the old 1460-char pitch. ".repeat(25),
          operatorSaved: false,
          updatedAt: "2026-12-20T12:00:00.000Z",
        },
        expectChannel: "email",
        expectLabel: "Office Email",
        expectKept: false,
      },
      {
        vendor: phoneOnlyVendor(
          "absolute-air-duct-cleaning",
          "Absolute Air Duct Cleaning",
          "v-1798326253597",
        ),
        dm: null,
        draft: {
          channel: "sms",
          to: "(239) 555-1099",
          body: "Saved Absolute SMS for HEY Drafts fixture.",
          heyDraftUrl: "https://app.hey.com/drafts/fixture-absolute",
          operatorSaved: true,
        },
        expectChannel: "sms",
        expectLabel: "Saved draft · Quo SMS",
        expectKept: true,
      },
    ];

    const exceptions = rows.map((row) =>
      draftException(
        row.vendor,
        row.draft ? { subject: "", ...row.draft } : undefined,
        { agentStatus: row.agentStatus ?? "ready_for_review" },
      ),
    );
    for (const row of rows) {
      const focus = resolveVendorDrawerOutreach(row.vendor, row.dm, [...exceptions].reverse());
      const vendors = resolveVendorDrawerOutreach(row.vendor, row.dm, exceptions);
      assert.deepEqual(focus, vendors, `${row.vendor.displayName} parity`);
      assert.equal(focus.card.channel, focus.channel);
      assert.equal(
        focus.card.savedDraftLabel ?? focus.card.emailTypeBadge,
        row.expectLabel,
        `${row.vendor.displayName} card label`,
      );
      assert.equal(focus.channel, row.expectChannel, `${row.vendor.displayName} Focus`);
      assert.equal(
        vendors.channel,
        row.expectChannel,
        `${row.vendor.displayName} Vendors`,
      );
      assert.equal(focus.channel, vendors.channel);
      assert.equal(focus.body, vendors.body, `${row.vendor.displayName} draft body`);
      assert.equal(focus.keptSavedDraft, row.expectKept);
      assert.equal(vendors.keptSavedDraft, row.expectKept);
      if (row.expectKept) {
        assert.equal(focus.body, row.draft?.body);
      } else if (row.expectChannel === "email") {
        assert.equal(focus.body.includes("Patrick Follen"), false);
      }
    }
  });
});
