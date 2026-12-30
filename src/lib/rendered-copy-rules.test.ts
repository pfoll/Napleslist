import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findRenderedCopyViolations,
  stripEarnedSealBlocks,
} from "./rendered-copy-rules";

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
});
