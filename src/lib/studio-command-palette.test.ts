import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCommandPaletteItems,
  commandPaletteActiveItem,
  moveCommandPaletteIndex,
  searchCommandPalette,
} from "./studio-command-palette";
import { buildStudioToolSuite } from "./studio-tool-suite";
import type { ExceptionItem, Vendor } from "./types";

describe("studio command palette indexing", () => {
  it("indexes routes, drafts, vendors, categories, and all 7 tools", () => {
    const tools = buildStudioToolSuite({ mrr: 0, paidVendors: 0 });
    const items = buildCommandPaletteItems({
      exceptions: [
        {
          id: "draft-1",
          entityLabel: "Grace Electric",
          title: "Founding pitch draft",
          type: "founding-pitch",
          status: "open",
          agentStatus: "ready_for_review",
        } as unknown as ExceptionItem,
      ],
      vendors: [
        {
          id: "v1",
          displayName: "Grace Electric of SWFL",
          name: "Grace Electric",
          category: "Electrical",
          pipelineStage: "founding-pitch",
          listingTier: "basic",
        } as unknown as Vendor,
      ],
      categories: [
        {
          category: "HVAC",
          monetizationPlay: "Priority Anchor & Lead Rental",
        } as never,
      ],
      tools,
    });

    assert.equal(items.some((item) => item.group === "Routes"), true);
    assert.equal(items.some((item) => item.group === "Drafts"), true);
    assert.equal(items.some((item) => item.group === "Vendors"), true);
    assert.equal(items.some((item) => item.group === "Categories"), true);
    assert.equal(items.filter((item) => item.group === "Tools").length >= 7, true);

    const stripeHits = searchCommandPalette(items, "stripe");
    assert.equal(stripeHits.some((item) => item.id.includes("stripe")), true);
    assert.equal(stripeHits.some((item) => item.label === "Stripe"), true);
    assert.equal(stripeHits.some((item) => item.label === "stripe"), false);

    const draftHits = searchCommandPalette(items, "grace");
    assert.equal(draftHits.length >= 1, true);

    const radarHits = searchCommandPalette(items, "hvac");
    assert.equal(radarHits.some((item) => item.group === "Categories"), true);
  });

  it("uses proper tool display names even without a live tool snapshot", () => {
    const items = buildCommandPaletteItems();
    const tools = items.filter((item) => item.group === "Tools");
    assert.equal(tools.length >= 7, true);
    for (const expected of [
      "Stripe",
      "Resend",
      "PostHog",
      "GSC",
      "Quo",
      "Treg",
      "Realtor Concierge",
    ]) {
      assert.equal(
        tools.some((item) => item.label === expected),
        true,
        `missing display name ${expected}`,
      );
    }
    assert.equal(tools.some((item) => item.label === "stripe"), false);
    assert.equal(tools.some((item) => item.label === "posthog"), false);
  });

  it("moves ArrowDown / ArrowUp with wrap and selects Enter target", () => {
    const items = buildCommandPaletteItems();
    const results = searchCommandPalette(items, "");
    assert.equal(results.length > 2, true);

    assert.equal(moveCommandPaletteIndex(0, 1, results.length), 1);
    assert.equal(moveCommandPaletteIndex(results.length - 1, 1, results.length), 0);
    assert.equal(moveCommandPaletteIndex(0, -1, results.length), results.length - 1);
    assert.equal(moveCommandPaletteIndex(2, -1, results.length), 1);
    assert.equal(moveCommandPaletteIndex(0, 1, 0), 0);

    const first = commandPaletteActiveItem(results, 0);
    const second = commandPaletteActiveItem(results, 1);
    assert.ok(first);
    assert.ok(second);
    assert.notEqual(first.id, second.id);
    assert.equal(commandPaletteActiveItem(results, 0)?.href, results[0]?.href);

    // Query change resets to index 0; ArrowDown then Enter selects the second hit.
    const filtered = searchCommandPalette(items, "vendor");
    assert.equal(filtered.length >= 1, true);
    let active = 0;
    active = moveCommandPaletteIndex(active, 1, filtered.length);
    const chosen = commandPaletteActiveItem(filtered, active);
    assert.ok(chosen);
    assert.equal(chosen, filtered[Math.min(1, filtered.length - 1)]);
  });
});
