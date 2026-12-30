import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findRenderedCopyViolations,
  isGatingRenderedCopyRule,
  stripEarnedSealBlocks,
} from "./rendered-copy-rules";
import { privacySha256Hex } from "./privacy-hash";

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
});
