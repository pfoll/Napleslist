import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyLaunchReadinessToggle,
  buildLaunchReadinessSnapshot,
  dedicatedPlumbingVendors,
  detectLaunchReadinessToolEnv,
  emptyLaunchReadinessState,
  flaggedPhoneVendors,
  launchReadinessOpenCount,
  launchReadinessPillLabel,
  launchReadinessVisibleCopy,
  parseLaunchReadinessState,
  thinBlurbVendors,
} from "./launch-readiness";
import {
  loadLaunchReadinessState,
  resetLaunchReadinessMemoryForTests,
  toggleLaunchReadiness,
} from "./launch-readiness-store";
import type { Vendor } from "./types";

function vendor(overrides: Partial<Vendor> = {}): Vendor {
  return {
    id: "v-plumb-1",
    slug: "naples-plumbing-pros",
    name: "Naples Plumbing Pros",
    displayName: "Naples Plumbing Pros",
    category: "Plumbing",
    services: ["Plumbing"],
    website: "https://example.com",
    phone: "239-262-4512",
    phoneHref: "tel:+12392624512",
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb:
      "A dedicated Naples plumbing company handling drain clearing, fixture repair, and water heater replacement for local homeowners.",
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "researched",
    mrr: 0,
    verifiedLicense: false,
    ...overrides,
  };
}

function longBlurb(label: string): string {
  return `${label} keeps a full editorial note with service area, crew notes, licensing reminders, and homeowner hiring checks written for Naples residents.`;
}

describe("dynamic Launch Readiness directory checks", () => {
  it("keeps plumbing OPEN below 3 dedicated pros and DONE at 3 or more", () => {
    const two = [
      vendor({ id: "p1", slug: "p1", displayName: "Pipe One" }),
      vendor({ id: "p2", slug: "p2", displayName: "Pipe Two" }),
      vendor({
        id: "hvac",
        slug: "hvac",
        displayName: "HVAC Plus Plumbing",
        category: "HVAC",
        services: ["Air Conditioning", "Plumbing"],
        blurb: longBlurb("HVAC Plus Plumbing"),
        phone: "239-262-1000",
        phoneHref: "tel:+12392621000",
      }),
    ];
    assert.equal(dedicatedPlumbingVendors(two).length, 2);
    const openSnapshot = buildLaunchReadinessSnapshot({
      vendors: two,
      env: {},
      today: "2026-12-28",
    });
    const plumbingOpen = openSnapshot.items.find((item) => item.id === "add-plumbing");
    assert.equal(plumbingOpen?.status, "OPEN");
    assert.equal(plumbingOpen?.countLabel, "2 / 3 active plumbing pros");

    const three = [
      ...two,
      vendor({ id: "p3", slug: "p3", displayName: "Pipe Three" }),
    ];
    const doneSnapshot = buildLaunchReadinessSnapshot({
      vendors: three,
      env: {},
      today: "2026-12-28",
    });
    const plumbingDone = doneSnapshot.items.find((item) => item.id === "add-plumbing");
    assert.equal(plumbingDone?.status, "DONE");
    assert.equal(plumbingDone?.countLabel, "3 / 3 active plumbing pros");
  });

  it("counts thin blurbs and auto-resolves when every active vendor meets the threshold", () => {
    const thin = vendor({
      id: "thin",
      slug: "thin",
      displayName: "Thin Blurb Co",
      category: "Cleaning",
      blurb: "A Naples cleaning company.",
      phone: "239-262-1001",
      phoneHref: "tel:+12392621001",
    });
    const full = vendor({
      id: "full",
      slug: "full",
      displayName: "Full Blurb Co",
      category: "Cleaning",
      blurb: longBlurb("Full Blurb Co"),
      phone: "239-262-1002",
      phoneHref: "tel:+12392621002",
    });
    assert.equal(thinBlurbVendors([thin, full]).length, 1);
    const openSnapshot = buildLaunchReadinessSnapshot({
      vendors: [thin, full],
      env: {},
      today: "2026-12-28",
    });
    const blurbsOpen = openSnapshot.items.find((item) => item.id === "enrich-blurbs");
    assert.equal(blurbsOpen?.status, "OPEN");
    assert.equal(blurbsOpen?.countLabel, "1 active vendors below threshold");

    const resolved = buildLaunchReadinessSnapshot({
      vendors: [full],
      env: {},
      today: "2026-12-28",
    });
    const blurbsDone = resolved.items.find((item) => item.id === "enrich-blurbs");
    assert.equal(blurbsDone?.status, "DONE");
    assert.equal(blurbsDone?.countLabel, "0 active vendors below threshold");
  });

  it("flags missing, vanity, placeholder, and mismatched phones and auto-resolves at zero", () => {
    const vanity = vendor({
      id: "vanity",
      slug: "vanity",
      displayName: "Vanity Air",
      category: "HVAC",
      phone: "888-COLD-AIR",
      phoneHref: "tel:+18882653247",
      blurb: longBlurb("Vanity Air"),
    });
    const missing = vendor({
      id: "missing",
      slug: "missing",
      displayName: "No Phone Co",
      category: "Pool",
      phone: null,
      phoneHref: null,
      blurb: longBlurb("No Phone Co"),
    });
    const flagged = vendor({
      id: "nbs",
      slug: "nbs",
      displayName: "NBS Painting Services",
      category: "Painting",
      phone: "774-427-8309",
      phoneHref: "tel:+17744278309",
      blurb: longBlurb("NBS Painting Services"),
    });
    const clean = vendor({
      id: "clean",
      slug: "clean",
      displayName: "Clean Phone Co",
      category: "Electrical",
      phone: "(239) 262-4512",
      phoneHref: "tel:+12392624512",
      blurb: longBlurb("Clean Phone Co"),
    });
    const flaggedVendors = flaggedPhoneVendors([
      vanity,
      missing,
      flagged,
      clean,
    ]);
    assert.deepEqual(
      flaggedVendors.map((item) => item.displayName).sort(),
      ["No Phone Co", "Vanity Air"],
    );

    const openSnapshot = buildLaunchReadinessSnapshot({
      vendors: [vanity, missing, flagged, clean],
      env: {},
      today: "2026-12-28",
    });
    const phonesOpen = openSnapshot.items.find((item) => item.id === "verify-phones");
    assert.equal(phonesOpen?.status, "OPEN");
    assert.equal(phonesOpen?.countLabel, "2 flagged phones");
    assert.equal(phonesOpen?.detail.includes("Vanity Air"), true);

    const resolved = buildLaunchReadinessSnapshot({
      vendors: [clean],
      exceptions: [],
      env: {},
      today: "2026-12-28",
    });
    const phonesDone = resolved.items.find((item) => item.id === "verify-phones");
    assert.equal(phonesDone?.status, "DONE");
    assert.equal(phonesDone?.countLabel, "0 flagged phones");
  });
});

describe("Launch Readiness env detection and persisted toggles", () => {
  it("detects the five named tools and reflects live connected integrations", () => {
    assert.equal(detectLaunchReadinessToolEnv("resend", { RESEND_API_KEY: "rk_test" }), true);
    assert.equal(
      detectLaunchReadinessToolEnv("posthog", { NEXT_PUBLIC_POSTHOG_KEY: "phc_test" }),
      true,
    );
    assert.equal(detectLaunchReadinessToolEnv("quo", {}), false);
    const snapshot = buildLaunchReadinessSnapshot({
      vendors: [
        vendor({
          category: "Cleaning",
          blurb: longBlurb("Clean Phone Co"),
          phone: "239-262-4512",
          phoneHref: "tel:+12392624512",
        }),
      ],
      env: {
        RESEND_API_KEY: "rk_test",
        NEXT_PUBLIC_POSTHOG_KEY: "phc_test",
      },
      today: "2026-12-28",
    });
    const tools = snapshot.items.find((item) => item.id === "connect-tools");
    assert.equal(tools?.title, "Connect 5 tools");
    assert.equal(tools?.countLabel, "5 / 5 tools connected");
    assert.equal(tools?.status, "DONE");
    assert.equal(tools?.tools?.length, 5);
    assert.equal(
      tools?.tools?.map((tool) => tool.name).join(", "),
      "Google Search Console, PostHog, Resend, Quo, Treg",
    );
    assert.equal(tools?.tools?.some((tool) => tool.name === "Buffer"), false);
    assert.equal(tools?.tools?.every((tool) => tool.connected), true);
    assert.equal(tools?.detail.includes("Google Search Console"), true);
    assert.equal(snapshot.items.find((item) => item.id === "stripe-smoke")?.status, "OPEN");
  });

  it("honors a persisted Reopen on a live connected tool", () => {
    const persisted = applyLaunchReadinessToggle(emptyLaunchReadinessState(), {
      action: "reopen",
      gateId: "connect-tools",
      toolId: "quo",
    });
    const snapshot = buildLaunchReadinessSnapshot({
      vendors: [
        vendor({
          category: "Cleaning",
          blurb: longBlurb("Clean Phone Co"),
          phone: "239-262-4512",
          phoneHref: "tel:+12392624512",
        }),
      ],
      persisted,
      env: {},
      today: "2026-12-28",
    });
    const tools = snapshot.items.find((item) => item.id === "connect-tools");
    assert.equal(tools?.countLabel, "4 / 5 tools connected");
    assert.equal(tools?.status, "OPEN");
    assert.equal(tools?.tools?.find((tool) => tool.id === "quo")?.connected, false);
  });

  it("marks tools and the Stripe smoke test done, then reopens them from persisted state", async () => {
    resetLaunchReadinessMemoryForTests();
    let state = emptyLaunchReadinessState();
    for (const toolId of ["google-search-console", "posthog", "resend", "quo", "treg"] as const) {
      state = applyLaunchReadinessToggle(state, {
        action: "mark-done",
        gateId: "connect-tools",
        toolId,
        now: "2026-12-28T17:00:00.000Z",
      });
    }
    state = applyLaunchReadinessToggle(state, {
      action: "mark-done",
      gateId: "stripe-smoke",
      note: "Live checkout completed",
      now: "2026-12-28T17:05:00.000Z",
    });
    const parsed = parseLaunchReadinessState(state);
    const doneSnapshot = buildLaunchReadinessSnapshot({
      vendors: [
        vendor({ id: "p1", slug: "p1" }),
        vendor({ id: "p2", slug: "p2", displayName: "Pipe Two" }),
        vendor({ id: "p3", slug: "p3", displayName: "Pipe Three" }),
      ],
      persisted: parsed,
      env: {},
      today: "2026-12-28",
    });
    assert.equal(doneSnapshot.items.find((item) => item.id === "connect-tools")?.status, "DONE");
    assert.equal(doneSnapshot.items.find((item) => item.id === "stripe-smoke")?.status, "DONE");
    assert.equal(
      doneSnapshot.items.find((item) => item.id === "stripe-smoke")?.completedAt,
      "2026-12-28T17:05:00.000Z",
    );
    assert.equal(
      Boolean(
        doneSnapshot.items
          .find((item) => item.id === "stripe-smoke")
          ?.completedAtDisplay?.includes("2026"),
      ),
      true,
    );

    const reopened = applyLaunchReadinessToggle(parsed, {
      action: "reopen",
      gateId: "stripe-smoke",
    });
    const reopenSnapshot = buildLaunchReadinessSnapshot({
      vendors: [
        vendor({ id: "p1", slug: "p1" }),
        vendor({ id: "p2", slug: "p2", displayName: "Pipe Two" }),
        vendor({ id: "p3", slug: "p3", displayName: "Pipe Three" }),
      ],
      persisted: reopened,
      env: {},
      today: "2026-12-28",
    });
    assert.equal(reopenSnapshot.items.find((item) => item.id === "stripe-smoke")?.status, "OPEN");

    resetLaunchReadinessMemoryForTests();
    const afterToggle = await toggleLaunchReadiness({
      action: "mark-done",
      gateId: "stripe-smoke",
      note: "Memory fallback smoke test",
    });
    assert.equal(afterToggle.items.find((item) => item.id === "stripe-smoke")?.status, "DONE");
    const loaded = await loadLaunchReadinessState();
    assert.equal(loaded.gates["stripe-smoke"]?.done, true);
    const afterReopen = await toggleLaunchReadiness({
      action: "reopen",
      gateId: "stripe-smoke",
    });
    assert.equal(afterReopen.items.find((item) => item.id === "stripe-smoke")?.status, "OPEN");
  });

  it("updates the header badge from the live open count", () => {
    const openSnapshot = buildLaunchReadinessSnapshot({
      vendors: [
        vendor({
          id: "thin",
          category: "Cleaning",
          blurb: "Short.",
          phone: "239-262-4512",
          phoneHref: "tel:+12392624512",
        }),
      ],
      env: {},
      today: "2026-12-28",
    });
    assert.equal(launchReadinessOpenCount(openSnapshot.items) > 0, true);
    assert.equal(
      launchReadinessPillLabel(openSnapshot.items),
      `Launch Readiness · ${openSnapshot.openCount} open`,
    );

    let persisted = emptyLaunchReadinessState();
    persisted = applyLaunchReadinessToggle(persisted, {
      action: "mark-done",
      gateId: "connect-tools",
      now: "2026-12-28T17:00:00.000Z",
    });
    persisted = applyLaunchReadinessToggle(persisted, {
      action: "mark-done",
      gateId: "stripe-smoke",
      now: "2026-12-28T17:00:00.000Z",
    });
    const clearSnapshot = buildLaunchReadinessSnapshot({
      vendors: [
        vendor({ id: "p1", slug: "p1" }),
        vendor({ id: "p2", slug: "p2", displayName: "Pipe Two" }),
        vendor({ id: "p3", slug: "p3", displayName: "Pipe Three" }),
      ],
      persisted,
      env: {},
      today: "2026-12-28",
    });
    assert.equal(clearSnapshot.openCount, 0);
    assert.equal(clearSnapshot.pillLabel, "Launch Readiness · All clear");
    const copy = launchReadinessVisibleCopy(clearSnapshot);
    assert.equal(copy.includes("—"), false);
    assert.equal(copy.includes("&mdash;"), false);
    assert.equal(copy.includes("Observed"), true);
    assert.equal(copy.includes("Calculated"), true);
  });
});
