import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { foundingEmail, foundingPhoneScript, foundingSms } from "./outreach";
import {
  buildChannelDraft,
  buildComposerSeed,
  buildContactReadiness,
  buildQuoCallBullets,
  buildQuoCallScript,
  buildQuoSmsDraft,
  callHrefFor,
  channelCtaLabel,
  channelSupportsSubject,
  cleanOutreachCopy,
  condenseForSms,
  containsStaleJan2,
  countSmsSegments,
  decisionMakerFromText,
  decisionMakerFromVendor,
  defaultOutreachChannel,
  foundingEmailParts,
  isEmailRecipient,
  isPhoneLike,
  isValidEmail,
  normalizeOpsOutreach,
  normalizeOutreachChannel,
  normalizeOutreachDeliverable,
  resolveContact,
  resolveDecisionMaker,
  sanitizeStaleDeadlineCopy,
  SMS_CHAR_LIMIT,
  splitLicenseNumbers,
  withRelationshipOwners,
} from "./outreach-channel";
import { autonomyFor, listDecisions, listInteractions, listSmsQueue, listVendors, logCallOutcome, queueSmsDraft } from "./store";
import { buildLearningLoopInsights, completedReviewDecisions } from "./studio-learning-loop";
import type { ExceptionItem, Vendor } from "./types";
import { sanitizePublicVendor } from "./vendor-sanitize";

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

  it("keeps SMS drafts <= 320 chars with accurate segment counting and zero em dashes", () => {
    const vendor = phoneOnlyVendor();
    const sms = buildQuoSmsDraft(vendor);
    assert.equal(sms.length <= SMS_CHAR_LIMIT, true);
    assertNoEmDash("sms", sms);
    assert.equal(containsStaleJan2(sms), false);

    const metrics = countSmsSegments(sms);
    assert.equal(metrics.chars, [...sms].length);
    assert.equal(metrics.segments >= 1, true);
    assert.equal(metrics.label.includes("chars"), true);
    assert.equal(metrics.label.includes("SMS segment"), true);

    assert.equal(countSmsSegments("a".repeat(160)).segments, 1);
    assert.equal(countSmsSegments("a".repeat(161)).segments, 2);
    // UCS-2: each emoji is 2 UTF-16 units, so 35 emojis = 70 units = 1 segment.
    assert.equal(countSmsSegments("😀".repeat(35)).segments, 1);
    assert.equal(countSmsSegments("😀".repeat(36)).segments, 2);

    assertNoEmDash("foundingSms", foundingSms(vendor));
    assertNoEmDash("foundingPhone", foundingPhoneScript(vendor));
    assertNoEmDash("foundingEmail", foundingEmail(emailVendor()));
  });

  it("decision-maker badge distinguishes verified vs generic without fabricating names", () => {
    const generic = decisionMakerFromVendor(phoneOnlyVendor());
    assert.equal(generic.verified, false);
    assert.equal(generic.badge, "Generic company line");
    assert.equal(generic.name, null);
    assert.equal(generic.enrichNote, "Enrich owner contact");
    assert.equal(generic.companyPhone, "(239) 777-9563");
    assert.equal(generic.directPhone, null);

    for (const name of ["Unknown", "N/A", "Freeze The Heat", "(239) 777-9563", ""]) {
      assert.equal(decisionMakerFromVendor({ ...phoneOnlyVendor(), decisionMakerName: name }).verified, false);
    }
    const nameOnly = resolveDecisionMaker({ email: "office@example.com", decisionMakerName: "Maria Ruiz" });
    assert.equal(nameOnly.directEmail, null, "a company inbox is not a direct contact");
    assert.deepEqual(decisionMakerFromText("Owner Nathan Manzelli leads every job."), { name: "Nathan Manzelli", title: "Owner" });
    assert.equal(decisionMakerFromText("Family-owned Naples duct cleaning."), null);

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
    assert.equal(verified.directEmail, "maria@example.com");
    assert.equal(verified.directPhone, "(239) 555-9999");
    assert.equal(verified.enrichNote, null);
  });

  it("purges Closes Jan 2 / Jan 2 from generated and normalized drafts", () => {
    const cleaned = cleanOutreachCopy(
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
        file.endsWith("outreach-channel.ts")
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

  it("builds observed contact readiness counts", () => {
    const summary = buildContactReadiness([phoneOnlyVendor(), emailVendor()]);
    assert.equal(summary.provenance, "Observed");
    assert.equal(summary.directEmailReady, 1);
    assert.equal(summary.phoneOnlyQuoReady, 1);
    assert.equal(summary.needsDecisionMaker, 2);
    assert.equal(summary.total, 2);
  });
});

describe("outreach composer and persistence", () => {
  const longEmail = (): string => foundingEmailParts(phoneOnlyVendor()).body;

  it("normalizes persisted ops-state drafts written as emails to phone-only vendors", () => {
    const vendor = phoneOnlyVendor();
    const make = (to: string) =>
      ({
        id: `ex-${to}`,
        type: "founding-pitch",
        entityId: vendor.id,
        title: "Founding seat (Closes Jan 2)",
        why: "Seats close Jan 2.",
        impact: "",
        recommendation: "Reply by Jan 5",
        deliverable: { channel: "email", to, subject: "Founding seat", body: longEmail() },
      }) as ExceptionItem;
    const exceptions = [make("(239) 777-9563"), make("")];
    const decisions = [{ entityId: vendor.id, exceptionType: "founding-pitch", deliverable: exceptions[0]!.deliverable }];
    normalizeOpsOutreach({ vendors: [vendor], exceptions, decisions });
    for (const deliverable of [...exceptions.map((e) => e.deliverable!), decisions[0]!.deliverable!]) {
      assert.equal(deliverable.channel, "sms");
      assert.equal(deliverable.to, "(239) 777-9563");
      assert.equal(deliverable.subject, "");
      assert.equal(countSmsSegments(deliverable.body).overLimit, false);
    }
    assert.equal(/Jan [25]\b/.test(JSON.stringify(exceptions)), false);
  });

  it("keeps saved recipients and unrelated copy intact", () => {
    assert.equal(isEmailRecipient("Front Desk <frontdesk@stoneex.com>"), true);
    assert.equal(isEmailRecipient("a@example.com, b@example.com"), true);
    assert.equal(isEmailRecipient("a@example.com, 239-555-0100"), false);
    const body = "Home show runs through Jan 10.";
    assert.equal(normalizeOutreachDeliverable({ channel: "email", to: "Subscribers", body }, null, false, true).body, body);
    assert.equal(normalizeOutreachDeliverable({ channel: "email", to: "Subscribers", body }).body, body);
    assert.equal(buildComposerSeed(null, { channel: "email", to: "Subscribers", body }, false).drafts.email.to, "Subscribers");
    assert.equal(sanitizeStaleDeadlineCopy("Founded January 5, 2008. Closes Jan 25."), "Founded January 5, 2008. Closes Jan 25.");
    assert.equal(sanitizeStaleDeadlineCopy("Reply by January 9th, 2027."), "Reply by Jan 31.");
  });

  it("builds a draft per channel and honors only locked choices", () => {
    const seed = buildComposerSeed(phoneOnlyVendor(), { channel: "email", to: "(239) 777-9563", subject: "Seat", body: longEmail() });
    assert.equal(seed.channel, "sms");
    assert.equal(seed.drafts.email.to, "");
    assert.equal(callHrefFor(seed.drafts.call, seed.contact), "tel:+12397779563");

    const saved = { channel: "sms" as const, to: "(239) 555-0100", subject: "", body: "Custom text." };
    assert.equal(buildComposerSeed(emailVendor(), saved).channel, "email");
    const locked = buildComposerSeed(emailVendor(), { ...saved, channelLocked: true });
    assert.equal(locked.channel, "sms");
    assert.equal(locked.drafts.sms.body, "Custom text.");
    assert.equal(locked.drafts.email.to, "frontdesk@stoneex.com");

    const vanity = { ...phoneOnlyVendor(), phone: "888-COLD-AIR", phoneHref: "tel:+18882653247" };
    assert.equal(resolveContact(vanity).phoneOnly, true);
    assert.equal(buildComposerSeed(vanity).drafts.sms.to, "888-COLD-AIR");
  });

  it("counts segments exactly and fits every catalog vendor into 320 characters", async () => {
    assert.equal(countSmsSegments("a".repeat(214)).label, "214 chars · 2 SMS segments");
    assert.equal(countSmsSegments("a".repeat(160)).label, "160 chars · 1 SMS segment");
    assert.equal(countSmsSegments("€".repeat(81)).segments, 2);
    assert.equal(countSmsSegments("").segments, 0);
    assert.equal(condenseForSms(longEmail()).length <= SMS_CHAR_LIMIT, true);
    for (const vendor of await listVendors()) {
      const sms = buildQuoSmsDraft(vendor);
      assert.equal(countSmsSegments(sms).overLimit, false, vendor.id);
      assertNoEmDash(vendor.id, sms);
      assert.equal(buildQuoCallBullets(vendor).length, 3);
    }
    assert.notEqual(buildQuoCallBullets(phoneOnlyVendor())[0], buildQuoCallBullets(emailVendor())[0]);
  });

  it("overlays recorded relationship owners only and keeps direct contacts private", () => {
    const vendor = phoneOnlyVendor();
    const [same] = withRelationshipOwners([vendor], [{ name: "Freeze The Heat", org: "Freeze The Heat", role: "Founder / Owner" }]);
    assert.equal(decisionMakerFromVendor(same!).verified, false);
    const [owned] = withRelationshipOwners([vendor], [{ name: "Maria Ruiz", org: "Freeze The Heat LLC", role: "Founder / Owner", email: "maria@example.com" }]);
    assert.equal(decisionMakerFromVendor(owned!).name, "Maria Ruiz");
    assert.equal(buildChannelDraft("email", owned!).to, "maria@example.com");
    assert.equal(JSON.stringify(sanitizePublicVendor(owned!)).includes("maria@example.com"), false);
  });

  it("queues SMS drafts and feeds call outcomes into the learning loop", async () => {
    const vendor = phoneOnlyVendor();
    const input = { vendorId: vendor.id, vendorName: vendor.displayName, to: vendor.phone!, body: "One" };
    await queueSmsDraft(input);
    await queueSmsDraft({ ...input, body: "Two" });
    assert.deepEqual((await listSmsQueue()).filter((d) => d.vendorId === vendor.id).map((d) => d.body), ["Two"]);

    const before = await autonomyFor("founding-pitch");
    const { decision } = await logCallOutcome({
      script: "• Opener",
      to: vendor.phone!,
      interaction: {
        id: "int-test-call",
        vendorId: vendor.id,
        vendorName: vendor.displayName,
        category: vendor.category,
        channel: "phone_call",
        direction: "outbound",
        outcome: "interested",
        summary: "Quo call",
        lessonLearned: "",
        nextStepDate: null,
        createdAt: "2027-01-15T15:00:00.000Z",
      },
    });
    assert.equal((await listDecisions()).some((d) => d.id === decision.id), true);
    assert.equal((await listInteractions()).some((i) => i.id === "int-test-call"), true);
    assert.deepEqual(await autonomyFor("founding-pitch"), before);
    assert.equal(completedReviewDecisions([decision]).length, 0);
    const insights = buildLearningLoopInsights({ exceptions: [], vendors: [vendor], parkedCount: 0, paidVendors: 0, reviewCount: 0, decisions: [decision] });
    assert.match(insights.find((i) => i.id === "call-outcomes")?.detail ?? "", /Freeze The Heat: interested/);
  });
});
