import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { foundingEmail, foundingPhoneScript } from "./outreach";
import { PUBLIC_CONTACT_EMAIL } from "./public-contact";
import { rankExceptions } from "./triage-scoring";
import { STUDIO_FOUNDER_FROM } from "./studio-outreach";
import type { ExceptionItem, Vendor } from "./types";

const ROOT = process.cwd();

function readRepo(relative: string) {
  return readFileSync(join(ROOT, relative), "utf8");
}

describe("admin crash and studio sender", () => {
  it("does not read the Open Graph logo while the metadata module loads", () => {
    const source = readRepo("src/app/opengraph-image.tsx");
    assert.equal(source.includes("function loadLogoSrc"), true);
    assert.equal(source.includes("const logoSrc = `data:image/png"), false);
    assert.equal(
      readRepo("next.config.ts").includes("public/brand/naples-list-stacked-dark.png"),
      true,
    );
  });

  it("keeps Safari lookbehind out of the Studio queue renderer", () => {
    const source = readRepo("src/components/admin/TriageQueue.tsx");
    assert.equal(source.includes("(?<="), false);
    assert.equal(source.includes("(?<!"), false);
  });

  it("ranks a legacy exception that is missing scoring, title, and why", () => {
    const legacy = {
      id: "ex-legacy",
      type: "founding-pitch",
      entityId: "v-legacy",
      entityLabel: "Legacy Vendor",
      status: "open",
      reasonCode: "REV_FOUNDING_BATCH",
    } as ExceptionItem;
    const ranked = rankExceptions([legacy]);
    assert.equal(ranked.length, 1);
    assert.equal(Number.isFinite(ranked[0]?.priority.score), true);
  });

  it("sends Studio founder outreach from patrick@napleslist.com and keeps public contact on hello@", () => {
    assert.equal(STUDIO_FOUNDER_FROM, "patrick@napleslist.com");
    assert.equal(PUBLIC_CONTACT_EMAIL, "hello@napleslist.com");
    const vendor = {
      displayName: "Gulf Coast Air",
      category: "HVAC",
      slug: "gulf-coast-air",
    } as Vendor;
    const draft = foundingEmail(vendor);
    assert.equal(draft.startsWith("From: patrick@napleslist.com"), true);
    assert.equal(draft.includes("hello@napleslist.com"), false);
    assert.equal(draft.includes("pfollen@hey.com"), false);
    assert.equal(draft.includes("\u2014"), false);
    assert.equal(foundingPhoneScript(vendor).includes("\u2014"), false);

    const composer = readRepo("src/components/admin/OutreachComposer.tsx");
    assert.equal(composer.includes("STUDIO_FOUNDER_FROM"), true);
    assert.equal(composer.includes("From: {STUDIO_FOUNDER_FROM}"), true);
    const ctaCopy = readRepo("src/lib/outreach-channel.ts");
    assert.equal(ctaCopy.includes("Save to HEY Drafts"), true);
    assert.equal(ctaCopy.includes("Approve Quo SMS Draft"), true);
    assert.equal(composer.includes("Open in Quo"), true);

    const deliverables = readRepo("src/app/api/deliverables/route.ts");
    assert.equal(deliverables.includes("from: STUDIO_FOUNDER_FROM"), true);

    for (const relative of [
      "src/lib/public-contact.ts",
      "src/components/site/SiteFooter.tsx",
      "src/components/site/PublicEmailLink.tsx",
      "src/app/for-vendors/page.tsx",
      "src/app/newsletter/page.tsx",
      "src/app/guides/page.tsx",
      "src/lib/seo.ts",
    ]) {
      const source = readRepo(relative);
      assert.equal(source.includes("patrick@napleslist.com"), false, relative);
      assert.equal(
        source.includes("hello@napleslist.com") ||
          source.includes("PUBLIC_CONTACT") ||
          source.includes("PublicEmailLink"),
        true,
        relative,
      );
    }
  });
});
