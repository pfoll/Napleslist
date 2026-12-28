import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCommandPaletteItems,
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

    const draftHits = searchCommandPalette(items, "grace");
    assert.equal(draftHits.length >= 1, true);

    const radarHits = searchCommandPalette(items, "hvac");
    assert.equal(radarHits.some((item) => item.group === "Categories"), true);
  });
});
