import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ensureFoundingPitchExceptions,
  foundingPitchException,
  foundingPitchStableId,
} from "./founding-pitch-queue";
import type { ExceptionItem, Vendor } from "./types";

function vendor(overrides: Partial<Vendor> = {}): Vendor {
  return {
    id: "v-1798326253597",
    slug: "absolute-air-duct-cleaning",
    name: "Absolute Air Duct Cleaning",
    displayName: "Absolute Air Duct Cleaning",
    category: "Cleaning",
    services: ["Air Duct Cleaning"],
    website: "https://example.com",
    phone: "239-555-0100",
    phoneHref: "tel:+12395550100",
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb: "Naples air duct cleaning.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "founding-pitch",
    mrr: 0,
    verifiedLicense: false,
    ...overrides,
  };
}

function pitch(
  target: Vendor,
  overrides: Partial<ExceptionItem> = {},
): ExceptionItem {
  return {
    ...foundingPitchException(target, [target]),
    ...overrides,
  };
}

function openFoundingPitches(exceptions: ExceptionItem[], vendorId: string) {
  return exceptions.filter(
    (exception) =>
      exception.entityId === vendorId &&
      exception.type === "founding-pitch" &&
      exception.status === "open",
  );
}

describe("ensureFoundingPitchExceptions", () => {
  it("queues a fresh founding-pitch vendor that has no prior exception", () => {
    const target = vendor();
    const state = { vendors: [target], exceptions: [] as ExceptionItem[] };

    assert.equal(ensureFoundingPitchExceptions(state), true);
    assert.equal(state.exceptions.length, 1);
    assert.equal(state.exceptions[0]?.id, foundingPitchStableId(target.slug));
    assert.equal(state.exceptions[0]?.status, "open");
    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 1);
  });

  it("does not respawn after Approve & Draft", () => {
    const target = vendor();
    const approved = pitch(target, {
      status: "approved",
      agentStatus: "working",
    });
    const state = { vendors: [target], exceptions: [approved] };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(state.exceptions.length, 1);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 0);
  });

  it("does not respawn after Reject", () => {
    const target = vendor();
    const rejected = pitch(target, { status: "rejected" });
    const state = { vendors: [target], exceptions: [rejected] };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 0);
  });

  it("does not respawn after Defer", () => {
    const target = vendor();
    const deferred = pitch(target, { status: "deferred" });
    const state = { vendors: [target], exceptions: [deferred] };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 0);
  });

  it("does not respawn after Mark Sent", () => {
    const target = vendor();
    const sent = pitch(target, {
      status: "approved",
      agentStatus: "completed",
    });
    const state = { vendors: [target], exceptions: [sent] };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 0);
  });

  it("cleans the live Absolute Air Duct Cleaning duplicate snapshot on load", () => {
    const target = vendor();
    const stableId = foundingPitchStableId(target.slug);
    const state = {
      vendors: [target],
      exceptions: [
        pitch(target, {
          id: `${stableId}-1798386358704`,
          status: "open",
          agentStatus: "idle",
        }),
        pitch(target, {
          id: `${stableId}-1798327629166`,
          status: "rejected",
        }),
        pitch(target, {
          id: stableId,
          status: "approved",
          agentStatus: "completed",
        }),
      ],
    };

    assert.equal(ensureFoundingPitchExceptions(state), true);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 0);
    assert.equal(
      state.exceptions.find((exception) => exception.id === stableId)?.status,
      "approved",
    );
    assert.equal(
      state.exceptions.find((exception) => exception.id === `${stableId}-1798327629166`)
        ?.status,
      "rejected",
    );
    assert.equal(
      state.exceptions.find((exception) => exception.id === `${stableId}-1798386358704`)
        ?.status,
      "deferred",
    );
    assert.equal(ensureFoundingPitchExceptions(state), false);
  });

  it("closes a respawned open card after Patrick deferred the original pitch", () => {
    const target = vendor();
    const stableId = foundingPitchStableId(target.slug);
    const state = {
      vendors: [target],
      exceptions: [
        pitch(target, { id: `${stableId}-1798386358704`, status: "open" }),
        pitch(target, { id: stableId, status: "deferred" }),
      ],
    };

    assert.equal(ensureFoundingPitchExceptions(state), true);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 0);
    assert.equal(
      state.exceptions.find((exception) => exception.id === stableId)?.status,
      "deferred",
    );
  });

  it("keeps a single open keeper when leftover extras were auto-deferred", () => {
    const target = vendor();
    const stableId = foundingPitchStableId(target.slug);
    const state = {
      vendors: [target],
      exceptions: [
        pitch(target, { id: `${stableId}-1798386358704`, status: "deferred" }),
        pitch(target, { id: stableId, status: "open" }),
      ],
    };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 1);
    assert.equal(openFoundingPitches(state.exceptions, target.id)[0]?.id, stableId);
  });

  it("still queues a vendor promoted into founding-pitch with no prior pitch", () => {
    const target = vendor({ pipelineStage: "researched" });
    const state = { vendors: [target], exceptions: [] as ExceptionItem[] };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    target.pipelineStage = "founding-pitch";
    assert.equal(ensureFoundingPitchExceptions(state), true);
    assert.equal(openFoundingPitches(state.exceptions, target.id).length, 1);
  });

  it("does not queue preferred, demand-radar, or non founding-pitch vendors", () => {
    const preferred = vendor({
      id: "v-preferred",
      slug: "preferred-cleaner",
      listingTier: "preferred",
      preferred: true,
    });
    const radar = vendor({
      id: "v-radar",
      slug: "radar-cleaner",
      demandCategory: "Cleaning",
    });
    const researched = vendor({
      id: "v-researched",
      slug: "researched-cleaner",
      pipelineStage: "researched",
    });
    const state = {
      vendors: [preferred, radar, researched],
      exceptions: [] as ExceptionItem[],
    };

    assert.equal(ensureFoundingPitchExceptions(state), false);
    assert.equal(state.exceptions.length, 0);
  });
});
