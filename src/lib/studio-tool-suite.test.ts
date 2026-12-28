import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  STUDIO_TOOL_SUITE_IDS,
  buildStudioToolSuite,
} from "./studio-tool-suite";

describe("studio tool suite strip", () => {
  it("always returns all 7 tools with crisp short labels and live Realtor Concierge", () => {
    const tools = buildStudioToolSuite({
      mrr: 0,
      paidVendors: 0,
      checkoutLinkCount: 3,
      sitemapUrlCount: 119,
      realtorPartnerCount: 1,
      realtorDemoLive: true,
      launchReadiness: {
        items: [
          {
            id: "connect-tools",
            tools: [
              { id: "resend", connected: true },
              { id: "posthog", connected: true },
              { id: "google-search-console", connected: true },
              { id: "quo", connected: true },
              { id: "treg", connected: true },
            ],
          },
        ],
      } as never,
    });

    assert.equal(tools.length, 7);
    assert.deepEqual(
      tools.map((tool) => tool.id),
      STUDIO_TOOL_SUITE_IDS,
    );

    const byId = Object.fromEntries(tools.map((tool) => [tool.id, tool]));
    assert.equal(byId.stripe.name, "Stripe");
    assert.equal(byId.stripe.detail, "$0 MRR · review");
    assert.equal(byId.resend.name, "Resend");
    assert.equal(byId.resend.detail, "Signups verified");
    assert.equal(byId.posthog.name, "PostHog");
    assert.equal(byId.posthog.detail, "Public events only");
    assert.equal(byId["google-search-console"].name, "GSC");
    assert.equal(byId["google-search-console"].detail, "119 sitemap URLs");
    assert.equal(byId.quo.name, "Quo");
    assert.equal(byId.quo.detail, "(239) 276-6060");
    assert.equal(byId.treg.name, "Treg");
    assert.equal(byId.treg.detail, "$1.00 prepaid");

    const realtor = byId["realtor-concierge"];
    assert.ok(realtor);
    assert.equal(realtor.connected, true);
    assert.equal(realtor.name, "Realtor Concierge");
    assert.equal(realtor.detail, "Live · /with/demo");
    assert.equal(realtor.href, "/with/demo");
    assert.equal(realtor.statusLabel.includes("Not live"), false);

    for (const tool of tools) {
      assert.equal(tool.name.includes("..."), false, tool.id);
      assert.equal(tool.detail.includes("..."), false, tool.id);
      assert.equal(tool.name.split(/\s+/).length <= 2, true, `${tool.id} name word count`);
    }
  });

  it("keeps Stripe honest at $0 MRR and links paid filter", () => {
    const tools = buildStudioToolSuite({ mrr: 0, paidVendors: 0, checkoutLinkCount: 3 });
    const stripe = tools.find((tool) => tool.id === "stripe");
    assert.ok(stripe);
    assert.equal(stripe.href, "/admin/vendors?paid=true");
    assert.equal(stripe.detail.includes("$0 MRR"), true);
  });
});
