import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  privacySha256Hex,
  setPrivacyContentHashesForTests,
} from "./privacy-hash";
import {
  addRelationship,
  listRelationships,
  plantRelationshipNoteForTests,
  resetRelationshipsMemoryForTests,
} from "./relationships";
import {
  addInteraction,
  listInteractions,
  mutateNaplesListState,
  ready,
  resetNaplesListStoreMemoryForTests,
} from "./store";
import { resetBlobAccessForTests } from "./blob-access";

const PLACEHOLDER = "221B Example Lane";
const VARIANT = "221b   EXAMPLE, lane";

afterEach(() => {
  setPrivacyContentHashesForTests(null);
  resetRelationshipsMemoryForTests();
  resetNaplesListStoreMemoryForTests();
  resetBlobAccessForTests();
});

describe("note privacy sanitizer", () => {
  it("redacts a relationship note on write and leaves the other fields unchanged", async () => {
    setPrivacyContentHashesForTests([privacySha256Hex(PLACEHOLDER)]);
    const saved = await addRelationship({
      name: "Avery Cole",
      org: "Cole Electric",
      role: "Founder / Owner",
      warmth: "Warm",
      phone: "239-555-0100",
      lastNote: `Call after visiting ${VARIANT}`,
    });

    assert.equal(saved.lastNote, "Call after visiting [redacted]");
    assert.equal(saved.name, "Avery Cole");
    assert.equal(saved.org, "Cole Electric");
    assert.equal(saved.phone, "239-555-0100");
    assert.equal(saved.role, "Founder / Owner");
    assert.equal(saved.warmth, "Warm");
  });

  it("redacts a stored relationship note at render without changing other fields", async () => {
    setPrivacyContentHashesForTests([privacySha256Hex(PLACEHOLDER)]);
    const saved = await addRelationship({
      name: "Avery Cole",
      org: "Cole Electric",
      role: "Founder / Owner",
      warmth: "Warm",
      phone: "239-555-0100",
      lastNote: "Follow up next week",
    });
    plantRelationshipNoteForTests(saved.id, `Gate code near ${VARIANT}`);

    const listed = (await listRelationships()).find((item) => item.id === saved.id);
    assert.ok(listed);
    assert.equal(listed?.lastNote, "Gate code near [redacted]");
    assert.equal(listed?.name, "Avery Cole");
    assert.equal(listed?.org, "Cole Electric");
    assert.equal(listed?.phone, "239-555-0100");
  });

  it("redacts interaction notes on write and leaves the other fields unchanged", async () => {
    setPrivacyContentHashesForTests([privacySha256Hex(PLACEHOLDER)]);
    const saved = await addInteraction({
      id: "int-privacy-write",
      vendorId: "v-privacy",
      vendorName: "Cole Electric",
      category: "Electrical",
      channel: "phone_call",
      direction: "outbound",
      outcome: "interested",
      summary: `Discussed the visit at ${VARIANT}`,
      lessonLearned: `Do not repeat ${VARIANT}`,
      nextStepDate: "2027-01-15",
      createdAt: "2026-12-30T12:00:00.000Z",
    });

    assert.equal(saved.summary, "Discussed the visit at [redacted]");
    assert.equal(saved.lessonLearned, "Do not repeat [redacted]");
    assert.equal(saved.vendorName, "Cole Electric");
    assert.equal(saved.outcome, "interested");
    assert.equal(saved.nextStepDate, "2027-01-15");

    const stored = (await ready()).interactions.find((item) => item.id === saved.id);
    assert.equal(stored?.summary, "Discussed the visit at [redacted]");
    assert.equal(stored?.lessonLearned, "Do not repeat [redacted]");
  });

  it("redacts stored interaction notes at render without changing other fields", async () => {
    setPrivacyContentHashesForTests([privacySha256Hex(PLACEHOLDER)]);
    await mutateNaplesListState((state) => {
      state.interactions.unshift({
        id: "int-privacy-render",
        vendorId: "v-privacy",
        vendorName: "Cole Electric",
        category: "Electrical",
        channel: "email",
        direction: "inbound",
        outcome: "booked_followup",
        summary: `Meet at ${VARIANT}`,
        lessonLearned: `Logged ${VARIANT}`,
        nextStepDate: null,
        createdAt: "2026-12-30T12:00:00.000Z",
      });
    });

    const listed = (await listInteractions()).find(
      (item) => item.id === "int-privacy-render",
    );
    assert.ok(listed);
    assert.equal(listed?.summary, "Meet at [redacted]");
    assert.equal(listed?.lessonLearned, "Logged [redacted]");
    assert.equal(listed?.vendorName, "Cole Electric");
    assert.equal(listed?.channel, "email");
    assert.equal(listed?.outcome, "booked_followup");
  });
});
