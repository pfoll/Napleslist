import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  seedDrawerOutreach,
  seedFocusDrawerOutreach,
  seedVendorsDrawerOutreach,
} from "./drawer-outreach";
import {
  SMS_MAX_SEGMENTS,
  countSmsSegments,
} from "./outreach-channel";
import type { VendorDecisionMakerRecord } from "./vendor-decision-makers";
import { resolveOutreachChannel } from "./vendor-decision-makers";
import type { Vendor } from "./types";

function freezeTheHeat(): Vendor {
  return {
    id: "v-nlc2-freeze-the-heat",
    slug: "freeze-the-heat",
    name: "Freeze The Heat",
    displayName: "Freeze The Heat",
    category: "Air Duct & Dryer Vent Cleaning",
    services: ["Dryer Vent Cleaning"],
    website: "https://freezetheheat.com/",
    phone: "(239) 777-9563",
    phoneHref: "tel:+12397779563",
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
    pipelineStage: "researched",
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
    website: "https://terragardensolutions.com",
    phone: "(239) 529-6305",
    phoneHref: "tel:+12395296305",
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
    pipelineStage: "researched",
    mrr: 0,
    verifiedLicense: false,
  };
}

const freezeDm: VendorDecisionMakerRecord = {
  vendorSlug: "freeze-the-heat",
  companyName: "Freeze The Heat",
  contactName: null,
  contactRole: null,
  email: null,
  emailType: "none",
  phone: "(239) 777-9563",
  recommendedChannel: "sms",
  personalizationHook: null,
};

const terraDm: VendorDecisionMakerRecord = {
  vendorSlug: "terra-garden-solutions",
  companyName: "Terra Garden Solutions",
  contactName: "Terra Office",
  contactRole: "Office",
  email: null,
  emailType: "none",
  officeEmail: "office@terragarden.example",
  phone: "(239) 529-6305",
  recommendedChannel: "sms",
  personalizationHook: null,
};

describe("drawer outreach seed paths", () => {
  it("Focus and Vendors drawer paths share the same default for Freeze The Heat and Terra Garden", () => {
    for (const [vendor, dm, expected] of [
      [freezeTheHeat(), freezeDm, "sms"],
      [terraGarden(), terraDm, "email"],
    ] as const) {
      const focus = seedFocusDrawerOutreach(vendor, dm, null);
      const vendors = seedVendorsDrawerOutreach(vendor, dm);
      assert.equal(focus.channel, expected);
      assert.equal(vendors.channel, expected);
      assert.equal(focus.channel, vendors.channel);
      assert.equal(focus.to, vendors.to);
      assert.equal(focus.keptSavedDraft, false);
      assert.equal(vendors.keptSavedDraft, false);
      // Resolver alone is not enough: both drawer seed helpers must agree.
      assert.equal(resolveOutreachChannel(vendor, dm).channel, focus.channel);
    }
  });

  it("counts an email on a saved draft in the shared resolver for both drawers", () => {
    const vendor = freezeTheHeat();
    const saved = {
      channel: "email" as const,
      to: "hello@freezetheheat.example",
      subject: "Founding seat",
      body: "",
    };
    // Empty body is not operator-saved; draft email still lifts the resolver to email.
    const focus = seedFocusDrawerOutreach(vendor, freezeDm, saved);
    const withDraftEmail = resolveOutreachChannel(vendor, freezeDm, {
      draftEmail: saved.to,
    });
    const vendors = seedVendorsDrawerOutreach(vendor, freezeDm);
    assert.equal(withDraftEmail.channel, "email");
    assert.equal(withDraftEmail.target, saved.to);
    // Vendors has no saved draft, so phone-only stays SMS unless enrichment/email exists.
    assert.equal(vendors.channel, "sms");
    // Focus without operator body still uses resolver-with-draftEmail → email.
    assert.equal(focus.channel, "email");
    assert.equal(focus.to, saved.to);
  });

  it("keeps operator-saved drafts (channel switch + Save Edits) instead of the resolver default", () => {
    const vendor = terraGarden();
    const operatorSms = {
      channel: "sms",
      to: "(239) 529-6305",
      subject: "",
      body: "Hi Terra, Patrick here from Naples List. Founding Preferred seats are open.",
    };
    const focus = seedFocusDrawerOutreach(vendor, terraDm, operatorSms);
    const vendors = seedVendorsDrawerOutreach(vendor, terraDm);
    assert.equal(vendors.channel, "email", "Vendors default stays email via officeEmail");
    assert.equal(focus.channel, "sms");
    assert.equal(focus.body, operatorSms.body);
    assert.equal(focus.keptSavedDraft, true);
    assert.equal(focus.replacedOverLimitSms, false);
  });

  it("keeps non-founding operator drafts and under-limit SMS unchanged", () => {
    const vendor = freezeTheHeat();
    const shortSms = {
      channel: "sms",
      to: "(239) 777-9563",
      subject: "",
      body: "Quick check-in from Naples List about your dryer vent listing.",
      heyDraftUrl: null,
    };
    assert.equal(
      countSmsSegments(shortSms.body).segments <= SMS_MAX_SEGMENTS,
      true,
    );
    const seeded = seedDrawerOutreach({
      vendor,
      decisionMaker: freezeDm,
      savedDraft: shortSms,
    });
    assert.equal(seeded.channel, "sms");
    assert.equal(seeded.body, shortSms.body);
    assert.equal(seeded.replacedOverLimitSms, false);
    assert.equal(seeded.keptSavedDraft, true);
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
      to: "(239) 777-9563",
      subject: "ignored",
      body: longBody,
    });
    assert.equal(seeded.channel, "sms");
    assert.equal(seeded.replacedOverLimitSms, true);
    assert.equal(seeded.keptSavedDraft, true);
    assert.equal(countSmsSegments(seeded.body).segments <= SMS_MAX_SEGMENTS, true);
    assert.equal(seeded.body.includes(longBody.slice(0, 40)), false);
    assert.equal(seeded.subject, "");
  });
});
