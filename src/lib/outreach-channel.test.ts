import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { foundingEmail, foundingPhoneScript, foundingSms } from "./outreach";
import {
  QUO_SMS_STATUS_NOTE,
  SMS_CHAR_LIMIT,
  buildChannelDraft,
  buildContactReadiness,
  buildFoundingEmailFields,
  buildQuoCallScript,
  buildQuoSmsDraft,
  channelCtaLabel,
  channelSupportsSubject,
  containsStaleJan2,
  countSmsSegments,
  decisionMakerFromVendor,
  defaultOutreachChannel,
  isPhoneLike,
  isValidEmail,
  normalizeOutreachChannel,
  normalizeOutreachDeliverable,
  vendorOutreachSuppressed,
  quoSmsStatusNote,
  resolveDecisionMaker,
  sanitizeStaleDeadlineCopy,
  splitLicenseNumbers,
} from "./outreach-channel";
import type { Vendor } from "./types";

const SRC_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("\u2014"), false, `${label} has em dash`);
  assert.equal(value.includes("&mdash;"), false, `${label} has &mdash;`);
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function phoneOnlyVendor(): Vendor {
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

function emailVendor(): Vendor {
  return {
    id: "v10",
    slug: "stoneexpress",
    name: "Stone Express, Inc.",
    displayName: "StoneEXpress",
    category: "Stone & Countertops",
    services: ["Quartz"],
    website: "https://stoneex.com",
    phone: "(239) 555-0100",
    phoneHref: "tel:+12395550100",
    email: "frontdesk@stoneex.com",
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: "CGC1528802",
    blurb: "Stone countertops.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: true,
  };
}

describe("outreach channel resolution", () => {
  it("defaults to email when a valid email exists, and sms when phone-only", () => {
    assert.equal(isValidEmail("frontdesk@stoneex.com"), true);
    assert.equal(isValidEmail("(239) 777-9563"), false);
    assert.equal(isPhoneLike("(239) 777-9563"), true);
    assert.equal(isPhoneLike("frontdesk@stoneex.com"), false);

    assert.equal(defaultOutreachChannel(emailVendor()), "email");
    assert.equal(defaultOutreachChannel(phoneOnlyVendor()), "sms");
  });

  it("never types a phone number in `to` as email", () => {
    const normalized = normalizeOutreachDeliverable({
      channel: "email",
      to: "(239) 777-9563",
      subject: "Founding seat (Closes Jan 2)",
      body: "Hello — seat closes Jan 2.",
    });
    assert.equal(normalized.channel, "sms");
    assert.equal(normalized.to, "(239) 777-9563");
    assert.equal(normalized.subject, "");
    assert.equal(containsStaleJan2(normalized.body), false);
    assert.equal(normalized.body.includes("\u2014"), false);

    assert.equal(normalizeOutreachChannel("email", "(239) 777-9563"), "sms");
    assert.equal(normalizeOutreachChannel("sms_call", "(239) 777-9563"), "sms");
    assert.equal(normalizeOutreachChannel("call", "(239) 777-9563"), "call");
  });

  it("sms and call drafts never produce an email Subject or HEY Drafts CTA", () => {
    const vendor = phoneOnlyVendor();
    const sms = buildChannelDraft("sms", vendor);
    const call = buildChannelDraft("call", vendor);

    assert.equal(sms.subject, "");
    assert.equal(call.subject, "");
    assert.equal(channelSupportsSubject("sms"), false);
    assert.equal(channelSupportsSubject("call"), false);
    assert.equal(channelSupportsSubject("email"), true);
    assert.equal(channelCtaLabel("sms"), "Approve Quo SMS Draft");
    assert.equal(channelCtaLabel("call"), "Log Call Outcome");
    assert.equal(channelCtaLabel("email"), "Save to HEY Drafts");
    assert.equal(sms.from.startsWith("Quo"), true);
    assert.equal(call.from.startsWith("Quo"), true);
    assert.equal(sms.to, "(239) 777-9563");
  });

  it("keeps SMS drafts to 2 segments or fewer with accurate GSM-7/UCS-2 counting", () => {
    const vendor = phoneOnlyVendor();
    const sms = buildQuoSmsDraft(vendor);
    assert.equal(sms.length <= SMS_CHAR_LIMIT, true);
    assertNoEmDash("sms", sms);
    assert.equal(containsStaleJan2(sms), false);

    const metrics = countSmsSegments(sms);
    assert.equal(metrics.chars, [...sms].length);
    assert.equal(metrics.segments >= 1, true);
    assert.equal(metrics.segments <= 2, true);
    assert.equal(metrics.overLimit, false);
    assert.equal(metrics.label.includes("chars"), true);
    assert.equal(metrics.label.includes("SMS segment"), true);

    assert.equal(countSmsSegments("a".repeat(160)).segments, 1);
    assert.equal(countSmsSegments("a".repeat(161)).segments, 2);
    assert.equal(countSmsSegments("a".repeat(306)).segments, 2);
    assert.equal(countSmsSegments("a".repeat(307)).segments, 3);
    assert.equal(countSmsSegments("a".repeat(307)).overLimit, true);
    // UCS-2: each emoji is 2 UTF-16 units, so 35 emojis = 70 units = 1 segment.
    assert.equal(countSmsSegments("😀".repeat(35)).segments, 1);
    assert.equal(countSmsSegments("😀".repeat(36)).segments, 2);

    // Long display names still stay within 2 segments.
    const longName = buildQuoSmsDraft({
      ...vendor,
      displayName: "Southwest Florida Premium Air Duct And Dryer Vent Specialists LLC",
      category: "Air Duct & Dryer Vent Cleaning",
    });
    assert.equal(countSmsSegments(longName).segments <= 2, true);

    assertNoEmDash("foundingSms", foundingSms(vendor));
    assertNoEmDash("foundingPhone", foundingPhoneScript(vendor));
    assertNoEmDash("foundingEmail", foundingEmail(emailVendor()));
  });

  it("shows a neutral Sending opens label that disappears after the outreach date", () => {
    assert.equal(quoSmsStatusNote("2026-12-28"), "Sending opens Jan 15");
    assert.equal(quoSmsStatusNote("2027-01-14"), "Sending opens Jan 15");
    assert.equal(quoSmsStatusNote("2027-01-15"), null);
    assert.equal(quoSmsStatusNote("2027-01-16"), null);
    assert.equal(QUO_SMS_STATUS_NOTE.includes("A2P"), false);
    assert.equal(QUO_SMS_STATUS_NOTE.includes("Jan 4"), false);
  });

  it("email drafts greet a named decision maker by first name", () => {
    const vendor = emailVendor();
    const withName = buildFoundingEmailFields(vendor, { greetFirstName: "George" });
    assert.equal(withName.body.startsWith("Hi George,"), true);
    assert.equal(withName.body.includes("StoneEXpress,"), false);
    assertNoEmDash("named greeting", withName.body);

    const withoutName = buildFoundingEmailFields(vendor);
    assert.equal(withoutName.body.startsWith("StoneEXpress,"), true);
  });

  it("decision-maker badge distinguishes verified vs generic without fabricating names", () => {
    const generic = decisionMakerFromVendor(phoneOnlyVendor());
    assert.equal(generic.verified, false);
    assert.equal(generic.badge, "Generic company line");
    assert.equal(generic.name, null);
    assert.equal(generic.enrichNote, "Enrich owner contact");
    assert.equal(generic.phone, "(239) 777-9563");

    const verified = resolveDecisionMaker({
      email: "office@example.com",
      phone: "(239) 555-1212",
      decisionMakerName: "Maria Ruiz",
      decisionMakerTitle: "Qualifier",
      decisionMakerEmail: "maria@example.com",
      decisionMakerPhone: "(239) 555-9999",
    });
    assert.equal(verified.verified, true);
    assert.equal(verified.badge, "Verified decision maker");
    assert.equal(verified.name, "Maria Ruiz");
    assert.equal(verified.title, "Qualifier");
    assert.equal(verified.email, "maria@example.com");
    assert.equal(verified.phone, "(239) 555-9999");
    assert.equal(verified.enrichNote, null);
  });

  it("purges Closes Jan 2 / Jan 2 from generated and normalized drafts", () => {
    const cleaned = sanitizeStaleDeadlineCopy(
      "Founding seat (Closes Jan 2) — reply before January 2, 2027. Closes Jan 2.",
    );
    assert.equal(containsStaleJan2(cleaned), false);
    assert.equal(cleaned.includes("Closes Jan 2"), false);
    assert.equal(cleaned.includes("Jan 2"), false);
    assert.equal(cleaned.includes("\u2014"), false);
    assert.equal(cleaned.includes("Jan 15"), true);

    for (const vendor of [phoneOnlyVendor(), emailVendor()]) {
      assert.equal(containsStaleJan2(foundingEmail(vendor)), false);
      assert.equal(containsStaleJan2(foundingSms(vendor)), false);
      assert.equal(containsStaleJan2(foundingPhoneScript(vendor)), false);
      assert.equal(containsStaleJan2(buildQuoCallScript(vendor)), false);
    }

    const srcFiles = walk(SRC_ROOT).filter((file) =>
      /\.(ts|tsx|js|mjs|md|json)$/.test(file),
    );
    for (const file of srcFiles) {
      if (
        file.endsWith("outreach-channel.test.ts") ||
        file.endsWith("outreach-channel.ts") ||
        file.includes("/content/legal/")
      ) {
        continue;
      }
      const text = readFileSync(file, "utf8");
      assert.equal(
        text.includes("Closes Jan 2"),
        false,
        `${file} still contains Closes Jan 2`,
      );
      assert.equal(
        /\bJanuary\s+2(?:,\s*202[6-7])?\b/.test(text),
        false,
        `${file} still contains January 2 deadline copy`,
      );
    }
  });

  it("splits multi-license strings into non-truncated pills", () => {
    assert.deepEqual(splitLicenseNumbers("CAC1822020, CFC1433227, CPC1461192"), [
      "FL CAC1822020",
      "FL CFC1433227",
      "FL CPC1461192",
    ]);
    assert.deepEqual(splitLicenseNumbers(null), []);
  });

  it("suppresses Studio outreach when Do-Not-Contact is on", () => {
    assert.equal(vendorOutreachSuppressed({ doNotContact: true }), true);
    assert.equal(vendorOutreachSuppressed({ doNotContact: false }), false);
    assert.equal(vendorOutreachSuppressed({}), false);
    assert.equal(vendorOutreachSuppressed(null), false);
  });

  it("builds observed contact readiness counts", () => {
    const summary = buildContactReadiness([phoneOnlyVendor(), emailVendor()]);
    assert.equal(summary.provenance, "Observed");
    assert.equal(summary.directEmailReady, 0);
    assert.equal(summary.officeEmailReady, 1);
    assert.equal(summary.phoneOnlyQuoReady, 1);
    assert.equal(summary.needsDecisionMaker, 2);
    assert.equal(summary.total, 2);
  });
});
