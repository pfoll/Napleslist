import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  STUDIO_TOOL_SUITE_IDS,
  buildStudioToolSuite,
} from "./studio-tool-suite";

describe("studio tool suite strip", () => {
  it("always returns all 7 tools with live Realtor Concierge", () => {
    const tools = buildStudioToolSuite({
      mrr: 0,
      paidVendors: 0,
      checkoutLinkCount: 3,
      sitemapUrlCount: 119,
      realtorPartnerCount: 1,
      realtorDemoLive: true,
    });

    assert.equal(tools.length, 7);
    assert.deepEqual(
      tools.map((tool) => tool.id),
      STUDIO_TOOL_SUITE_IDS,
    );

    const realtor = tools.find((tool) => tool.id === "realtor-concierge");
    assert.ok(realtor);
    assert.equal(realtor.connected, true);
    assert.equal(realtor.statusLabel, "Live · /with/demo");
    assert.equal(realtor.href, "/with/demo");
    assert.equal(realtor.statusLabel.includes("Not live"), false);
  });

  it("keeps Stripe honest at $0 MRR and links paid filter", () => {
    const tools = buildStudioToolSuite({ mrr: 0, paidVendors: 0, checkoutLinkCount: 3 });
    const stripe = tools.find((tool) => tool.id === "stripe");
    assert.ok(stripe);
    assert.equal(stripe.href, "/admin/vendors?paid=true");
    assert.equal(stripe.detail.includes("checkout"), true);
  });
});
