import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as fc from "fast-check";
import {
  findRenderedCopyViolations,
  isGatingRenderedCopyRule,
  plainTextSectionHasAssociation,
  sectionHasAssociation,
  splitRenderableSections,
  stripEarnedSealBlocks,
} from "./rendered-copy-rules";
import { privacySha256Hex } from "./privacy-hash";

/** Frozen main HTML association oracle (must stay bit-identical to main). */
const MAIN_ASSOCIATION_RE =
  /\b(Patrick|Follen|founder|I live|I'm a|I am a|our home|about me)\b/i;
const MAIN_BARE_FIRST_PERSON_RE = /\bI\b/;
const MAIN_BRIARWOOD_RE = /\bbriarwood\b/i;

function mainSectionHasAssociation(section: string): boolean {
  return (
    MAIN_ASSOCIATION_RE.test(section) || MAIN_BARE_FIRST_PERSON_RE.test(section)
  );
}

function mainHtmlHasBriarwoodAssociation(html: string): boolean {
  for (const section of splitRenderableSections(html)) {
    if (!MAIN_BRIARWOOD_RE.test(section)) continue;
    if (mainSectionHasAssociation(section)) return true;
  }
  return false;
}

describe("rendered copy rules", () => {
  it("allows vetted only inside the earned seal block", () => {
    const sealed = `
      <section>
        <p>Paid member seal: Naples List VETTED FOUNDING PARTNER 2027. Founding Partners pay a membership fee.</p>
      </section>
    `;
    assert.equal(findRenderedCopyViolations("/services/acme", sealed).length, 0);
    assert.equal(/\bvetted\b/i.test(stripEarnedSealBlocks(sealed)), false);

    const generic = `<section><p>Browse our vetted Naples pros.</p></section>`;
    const hits = findRenderedCopyViolations("/services", generic);
    assert.equal(
      hits.some((hit) => hit.rule === "vetted-outside-seal"),
      true,
    );
  });

  it("keeps the vetted rule report-only until the gate flag is set", () => {
    assert.equal(isGatingRenderedCopyRule("vetted-outside-seal", false), false);
    assert.equal(isGatingRenderedCopyRule("vetted-outside-seal", true), true);
    assert.equal(isGatingRenderedCopyRule("briarwood-association", false), true);
    assert.equal(isGatingRenderedCopyRule("privacy-hash", false), true);
  });

  it("fails em dashes, dining copy, and ratings", () => {
    assert.equal(
      findRenderedCopyViolations("/", "<p>Hello — world</p>").some(
        (hit) => hit.rule === "em-dash",
      ),
      true,
    );
    assert.equal(
      findRenderedCopyViolations("/", "<p>Best dining in Naples</p>").some(
        (hit) => hit.rule === "dining",
      ),
      true,
    );
    assert.equal(
      findRenderedCopyViolations(
        "/",
        '<script type="application/ld+json">{"aggregateRating":{"ratingValue":5}}</script>',
      ).some((hit) => hit.rule === "ratings"),
      true,
    );
  });

  it("flags a planted privacy digest and reports only the digest prefix", () => {
    const digest = privacySha256Hex("221B Example Lane");
    const hits = findRenderedCopyViolations(
      "/services",
      "<section><p>Meet at 221b Example Lane.</p></section>",
      [digest],
    );
    const privacy = hits.find((hit) => hit.rule === "privacy-hash");
    assert.ok(privacy);
    assert.equal(privacy?.detail.includes("221"), false);
    assert.equal(privacy?.detail.includes(digest.slice(0, 12)), true);
  });

  it("allows the Briarwood neighborhood hub and flags founder association elsewhere", () => {
    const hub = `<section><h1>Briarwood</h1><p>Local home services notes.</p></section>`;
    assert.equal(
      findRenderedCopyViolations("/neighborhoods/briarwood", hub).length,
      0,
    );

    const associated = `<section><p>I live near Briarwood with our home.</p></section>`;
    assert.equal(
      findRenderedCopyViolations("/about", associated).some(
        (hit) =>
          hit.rule === "briarwood-association" ||
          hit.rule === "briarwood-founder-surface",
      ),
      true,
    );
  });

  it("flags a bare first-person I in the same section as Briarwood", () => {
    const sameSection = `<main><p>Briarwood notes. I called a plumber.</p></main>`;
    assert.equal(
      findRenderedCopyViolations("/services", sameSection).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      true,
    );

    const split = `<section><p>Briarwood notes.</p></section><section><p>I called a plumber.</p></section>`;
    assert.equal(
      findRenderedCopyViolations("/services", split).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      false,
    );
  });

  it("ignores React flight import markers when checking a bare first-person I", () => {
    const html = `
      <main><article><p>Briarwood notes.</p></article></main>
      <script>self.__next_f.push([1,"4:I[1577,[],\\"default\\"]\\nBriarwood"])</script>
    `;
    assert.equal(
      findRenderedCopyViolations("/neighborhoods", html).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      false,
    );
  });

  it("HTML gate flags Patrick's home near Briarwood (main matcher)", () => {
    const planted = `<section><p>Briarwood is shown here. Patrick's home is nearby.</p></section>`;
    assert.equal(
      findRenderedCopyViolations("/services", planted).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      true,
    );
    assert.equal(mainHtmlHasBriarwoodAssociation(planted), true);
    assert.equal(sectionHasAssociation("Patrick's home is nearby."), true);
    assert.equal(mainSectionHasAssociation("Patrick's home is nearby."), true);
  });

  it("HTML briarwood-association verdict matches the main matcher oracle", () => {
    const fragmentArb = fc.constantFrom(
      "notes",
      "Patrick",
      "Patrick's home",
      "Patrick’s home",
      "Patrick's Remodeling And More LLC",
      "Patrick’s Remodeling And More LLC",
      "Patrick's Remodeling And More LLCx",
      "Follen",
      "founder",
      "I live nearby",
      "our home",
      "about me",
      "I called",
      "safe copy",
      "Can I get a rebate",
    );
    const htmlArb = fc
      .tuple(fragmentArb, fragmentArb, fc.boolean())
      .map(([a, b, sameSection]) => {
        const briarwood = "Briarwood is listed.";
        if (sameSection) {
          return `<section><p>${briarwood} ${a} ${b}</p></section>`;
        }
        return `<section><p>${briarwood}</p></section><section><p>${a} ${b}</p></section>`;
      });

    fc.assert(
      fc.property(htmlArb, (html) => {
        const verdict = findRenderedCopyViolations("/services", html).some(
          (hit) => hit.rule === "briarwood-association",
        );
        const oracle = mainHtmlHasBriarwoodAssociation(html);
        // Never looser than main: verdict must equal the frozen main oracle.
        assert.equal(verdict, oracle);
      }),
      { numRuns: 256 },
    );
  });

  it("plain-text mode allows a neutral Briarwood neighborhood list", () => {
    const body = [
      "## Neighborhood hubs",
      "",
      "- [Naples area neighborhoods](https://example.test/neighborhoods)",
      "- [Pelican Bay](https://example.test/neighborhoods/pelican-bay)",
      "- [Briarwood](https://example.test/neighborhoods/briarwood)",
      "- [Port Royal](https://example.test/neighborhoods/port-royal)",
      "",
    ].join("\n");
    assert.equal(
      findRenderedCopyViolations("/llms.txt", body).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      false,
    );
  });

  it("plain-text mode allows FAQ Can I lines away from Briarwood", () => {
    const body = [
      "## Quick answers",
      "",
      "### Can I get a rebate for impact windows in Florida?",
      "Some Naples homeowners can get help paying for impact windows.",
      "",
      "## Neighborhood hubs",
      "",
      "- [Briarwood](https://example.test/neighborhoods/briarwood)",
      "",
    ].join("\n");
    assert.equal(
      findRenderedCopyViolations("/llms.txt", body).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      false,
    );
  });

  it("plain-text mode exempts only the exact Patrick's Remodeling And More LLC token", () => {
    const asciiVendor =
      "Patrick's Remodeling And More LLC serves Briarwood clients.";
    const curlyVendor =
      "Patrick’s Remodeling And More LLC serves Briarwood clients.";
    assert.equal(plainTextSectionHasAssociation(asciiVendor), false);
    assert.equal(plainTextSectionHasAssociation(curlyVendor), false);
    assert.equal(
      findRenderedCopyViolations("/llms-full.txt", asciiVendor).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      false,
    );
    assert.equal(
      findRenderedCopyViolations("/llms-full.txt", curlyVendor).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      false,
    );

    // Prefix / non-exact forms are not exempt on plain text.
    assert.equal(
      plainTextSectionHasAssociation(
        "Patrick's Remodeling And More LLCx near Briarwood.",
      ),
      true,
    );
    assert.equal(
      plainTextSectionHasAssociation("Patrick's home is near Briarwood."),
      true,
    );
    assert.equal(
      findRenderedCopyViolations(
        "/llms.txt",
        "Briarwood. Patrick's home is nearby.",
      ).some((hit) => hit.rule === "briarwood-association"),
      true,
    );
  });

  it("mutation: plain-text same-paragraph founder tie with Briarwood must fail", () => {
    const planted = [
      "## Notes",
      "",
      "Briarwood is listed here. I live nearby and our home is in the gate.",
      "",
    ].join("\n");
    assert.equal(
      findRenderedCopyViolations("/llms.txt", planted).some(
        (hit) => hit.rule === "briarwood-association",
      ),
      true,
    );
  });
});
