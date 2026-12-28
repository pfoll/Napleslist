import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  RELATIONSHIP_KPI_IDS,
  RELATIONSHIP_KPI_LABELS,
  applyRelationshipView,
  ensureSeededRelationships,
  filterRelationshipsByKpi,
  mergeSeedRelationshipContacts,
  relationshipHeyDraft,
  relationshipKpiCounts,
  relationshipsVisibleCopy,
  seedRelationshipContacts,
  sortRelationships,
  todayIsoDate,
  type RelationshipContact,
} from "./relationships";
import { formatCalendarDate, todayIso } from "./studio-dates";
import {
  DEFAULT_RELATIONSHIPS_WEBHOOK_URL,
  buildRelationshipWebhookPayload,
  relationshipsWebhookHeaders,
  relationshipsWebhookUrl,
  sendRelationshipsWebhook,
} from "./relationships-webhook";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("\u2014"), false, label);
  assert.equal(value.includes("&md" + "ash;"), false, label);
}

function contact(
  partial: Partial<RelationshipContact> & Pick<RelationshipContact, "id" | "name">,
): RelationshipContact {
  return {
    org: partial.org ?? partial.name,
    role: partial.role ?? "Founder / Owner",
    warmth: partial.warmth ?? "Warm",
    lastNote: partial.lastNote ?? "Observed note",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...partial,
  };
}

describe("Studio relationships CRM", () => {
  it("seeds Patrick's trusted Naples contractors, including Briarwood referrals", () => {
    const seed = seedRelationshipContacts();
    assert.equal(seed.length, 5);
    assert.deepEqual(
      seed.map((item) => item.name),
      [
        "Juan Delacruz",
        "Absolute Air Duct Cleaning",
        "Terra Garden Solutions",
        "Aztec Plumbing & Drains",
        "Fredy Cruz Lopez",
      ],
    );
    assert.equal(seed[0]?.org, "Grace Electric of SWFL");
    assert.equal(seed[0]?.role, "Founder / Owner");
    assert.equal(seed[0]?.phone, "239-707-7915");
    assert.equal(seed[0]?.email, "");
    assert.equal(seed[0]?.warmth, "Warm");
    assert.equal(
      seed[0]?.lastNote,
      "Trusted personal electrician; FL license EC13012808",
    );
    assert.equal(seed[1]?.org, "Absolute Air Duct Cleaning");
    assert.equal(seed[1]?.phone, "239-688-3700");
    assert.equal(
      seed[1]?.lastNote,
      "Trusted personal air duct pro; founding pitch drafted",
    );
    assert.equal(seed[2]?.org, "Terra Garden Solutions");
    assert.equal(seed[2]?.phone, "239-529-6305");
    assert.equal(
      seed[2]?.lastNote,
      "Trusted personal lawn/turf pro; terragardensolutions.com",
    );
    assert.equal(seed[3]?.org, "Aztec Plumbing & Drains");
    assert.equal(seed[3]?.role, "Founder / Owner");
    assert.equal(seed[3]?.warmth, "Warm");
    assert.equal(seed[3]?.phone, "(239) 309-1373");
    assert.equal(seed[3]?.nextFollowUpDate, "2027-01-15");
    assert.equal(
      seed[3]?.lastNote,
      "Patrick personally used and liked Aztec Plumbing at his Briarwood home.",
    );
    assert.equal(seed[4]?.org, "Cruz Drywall Stucco Corp.");
    assert.equal(seed[4]?.role, "Founder / Owner");
    assert.equal(seed[4]?.warmth, "Warm");
    assert.equal(seed[4]?.phone, "(239) 290-1661");
    assert.equal(seed[4]?.nextFollowUpDate, "2027-01-15");
    assert.equal(
      seed[4]?.lastNote,
      "Patrick personally hired Fredy Cruz Lopez at 1446 Vintage Lane to repair flaking exterior stucco and interior trim work at a very good price; strong generalist for multiple home tasks.",
    );
    const blob = JSON.stringify(seed).toLowerCase();
    assert.equal(blob.includes("fake"), false);
    assert.equal(blob.includes("sample contact"), false);
    assert.equal(blob.includes("acme"), false);
    assertNoEmDash("seed json", JSON.stringify(seed));
    assertNoEmDash("visible copy", relationshipsVisibleCopy());
  });

  it("idempotently merges missing seed contacts into an existing blob list", () => {
    const existing = seedRelationshipContacts().slice(0, 3).map((contact) => ({
      ...contact,
      lastNote: `${contact.lastNote} edited`,
    }));
    const merged = mergeSeedRelationshipContacts(existing);
    assert.equal(merged.length, 5);
    assert.equal(merged[0]?.lastNote.includes("edited"), true);
    assert.equal(merged.some((item) => item.id === "rel-aztec-plumbing-drains"), true);
    assert.equal(merged.some((item) => item.id === "rel-cruz-drywall-stucco-corp"), true);
    const again = mergeSeedRelationshipContacts(merged);
    assert.equal(again.length, 5);
    const hydrated = ensureSeededRelationships({ contacts: existing, seeded: true });
    assert.equal(hydrated.contacts.length, 5);
    assert.equal(hydrated.contacts[1]?.lastNote.includes("edited"), true);
  });

  it("sorts overdue follow-ups first, then soonest upcoming, then name", () => {
    const today = "2026-12-28";
    const rows = sortRelationships(
      [
        contact({ id: "c", name: "Zed No Date" }),
        contact({
          id: "d",
          name: "Soon Upcoming",
          nextFollowUpDate: "2026-12-30",
        }),
        contact({
          id: "a",
          name: "Oldest Overdue",
          nextFollowUpDate: "2026-12-01",
        }),
        contact({ id: "e", name: "Amy No Date" }),
        contact({
          id: "b",
          name: "Newer Overdue",
          nextFollowUpDate: "2026-12-20",
        }),
        contact({
          id: "f",
          name: "Later Upcoming",
          nextFollowUpDate: "2027-01-15",
        }),
      ],
      today,
    );
    assert.deepEqual(
      rows.map((item) => item.id),
      ["a", "b", "d", "f", "e", "c"],
    );
  });

  it("filters all 5 Observed KPI pills from live contact fields", () => {
    const today = "2026-12-28";
    const rows = [
      contact({
        id: "overdue-hoa",
        name: "Overdue HOA",
        role: "HOA / CAM",
        warmth: "Cold",
        nextFollowUpDate: "2026-12-10",
      }),
      contact({
        id: "inner",
        name: "Inner Person",
        warmth: "Inner Circle",
        nextFollowUpDate: "2027-01-04",
      }),
      contact({
        id: "active",
        name: "Active Person",
        warmth: "Active",
      }),
      contact({
        id: "warm",
        name: "Warm Person",
        warmth: "Warm",
      }),
      contact({
        id: "hoa-warm",
        name: "Warm HOA",
        role: "HOA / CAM",
        warmth: "Warm",
      }),
    ];

    assert.deepEqual(RELATIONSHIP_KPI_IDS, [
      "all",
      "overdue",
      "inner-active",
      "warm",
      "hoa-cam",
    ]);
    assert.equal(RELATIONSHIP_KPI_LABELS.all, "All");
    assert.equal(RELATIONSHIP_KPI_LABELS.overdue, "Overdue Follow-Ups");
    assert.equal(RELATIONSHIP_KPI_LABELS["inner-active"], "Inner Circle / Active");
    assert.equal(RELATIONSHIP_KPI_LABELS.warm, "Warm");
    assert.equal(RELATIONSHIP_KPI_LABELS["hoa-cam"], "HOA / CAM");

    assert.equal(filterRelationshipsByKpi(rows, "all", today).length, 5);
    assert.deepEqual(
      filterRelationshipsByKpi(rows, "overdue", today).map((item) => item.id),
      ["overdue-hoa"],
    );
    assert.deepEqual(
      filterRelationshipsByKpi(rows, "inner-active", today)
        .map((item) => item.id)
        .sort(),
      ["active", "inner"],
    );
    assert.deepEqual(
      filterRelationshipsByKpi(rows, "warm", today)
        .map((item) => item.id)
        .sort(),
      ["hoa-warm", "warm"],
    );
    assert.deepEqual(
      filterRelationshipsByKpi(rows, "hoa-cam", today)
        .map((item) => item.id)
        .sort(),
      ["hoa-warm", "overdue-hoa"],
    );

    const counts = relationshipKpiCounts(rows, today);
    assert.equal(counts.all, 5);
    assert.equal(counts.overdue, 1);
    assert.equal(counts["inner-active"], 2);
    assert.equal(counts.warm, 2);
    assert.equal(counts["hoa-cam"], 2);

    const overdueView = applyRelationshipView(rows, "overdue", today);
    assert.equal(overdueView[0]?.id, "overdue-hoa");
  });

  it("formats Relationship Manager webhook payloads and Bearer headers", async () => {
    const sample = seedRelationshipContacts()[0]!;
    for (const eventType of [
      "contact_added",
      "touch_logged",
      "followup_requested",
    ] as const) {
      const payload = buildRelationshipWebhookPayload(
        eventType,
        sample,
        "2026-12-28T15:00:00.000Z",
      );
      assert.equal(payload.eventType, eventType);
      assert.equal(payload.timestamp, "2026-12-28T15:00:00.000Z");
      assert.equal(payload.contact.id, "rel-juan-delacruz");
      assert.equal(payload.contact.name, "Juan Delacruz");
      assertNoEmDash(eventType, JSON.stringify(payload));
    }

    const headers = relationshipsWebhookHeaders("test-relationship-secret");
    assert.equal(headers["Content-Type"], "application/json");
    assert.equal(headers.Authorization, "Bearer test-relationship-secret");
    assert.equal(
      relationshipsWebhookHeaders("").Authorization,
      undefined,
    );
    assert.equal(
      relationshipsWebhookUrl({}),
      DEFAULT_RELATIONSHIPS_WEBHOOK_URL,
    );
    assert.equal(
      relationshipsWebhookUrl({
        RELATIONSHIPS_WEBHOOK_URL: "https://example.test/relationships",
      }),
      "https://example.test/relationships",
    );

    const calls: Array<{ url: string; headers: HeadersInit | undefined; body: string }> =
      [];
    const result = await sendRelationshipsWebhook("touch_logged", sample, {
      env: {
        RELATIONSHIPS_WEBHOOK_URL: "https://example.test/relationships",
        RELATIONSHIPS_WEBHOOK_SECRET: "test-relationship-secret",
      },
      fetchImpl: (async (url, init) => {
        calls.push({
          url: String(url),
          headers: init?.headers,
          body: String(init?.body ?? ""),
        });
        return new Response("ok", { status: 200 });
      }) as typeof fetch,
    });
    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "https://example.test/relationships");
    const sentHeaders = calls[0]?.headers as Record<string, string>;
    assert.equal(sentHeaders.Authorization, "Bearer test-relationship-secret");
    assert.equal(sentHeaders["Content-Type"], "application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as {
      eventType: string;
      contact: { id: string };
    };
    assert.equal(sent.eventType, "touch_logged");
    assert.equal(sent.contact.id, sample.id);
  });

  it("keeps relationships private, wires Studio nav, and drafts HEY without sending", () => {
    const files = [
      "src/lib/relationships.ts",
      "src/lib/relationships-webhook.ts",
      "src/lib/relationships.test.ts",
      "src/app/api/relationships/route.ts",
      "src/app/api/actions/hey-draft/route.ts",
      "src/app/admin/relationships/page.tsx",
      "src/components/admin/RelationshipsStudio.tsx",
      "src/components/admin/StudioShell.tsx",
      "src/lib/studio-dates.ts",
      "src/lib/studio-dates.test.ts",
      "scripts/hydration-e2e.mjs",
    ];
    for (const relative of files) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      assertNoEmDash(relative, source);
      const lower = source.toLowerCase();
      assert.equal(lower.includes("din" + "ing"), false, relative);
      assert.equal(lower.includes("restau" + "rant"), false, relative);
    }

    const api = readFileSync(
      join(process.cwd(), "src/app/api/relationships/route.ts"),
      "utf8",
    );
    assert.equal(api.includes("requestHasAdminKey"), true);
    assert.equal(api.includes("contact_added"), true);
    assert.equal(api.includes("touch_logged"), true);
    assert.equal(api.includes("followup_requested"), true);

    const hey = readFileSync(
      join(process.cwd(), "src/app/api/actions/hey-draft/route.ts"),
      "utf8",
    );
    assert.equal(hey.includes("save_hey_draft"), true);
    assert.equal(hey.includes("STUDIO_FOUNDER_FROM"), true);
    assert.equal(hey.includes("920196"), true);
    assert.equal(hey.includes("sendRelationshipsWebhook"), false);

    const shell = readFileSync(
      join(process.cwd(), "src/components/admin/StudioShell.tsx"),
      "utf8",
    );
    assert.equal(shell.includes("/admin/relationships"), true);
    assert.equal(shell.includes("Relationships"), true);

    const page = readFileSync(
      join(process.cwd(), "src/app/admin/relationships/page.tsx"),
      "utf8",
    );
    const studio = readFileSync(
      join(process.cwd(), "src/components/admin/RelationshipsStudio.tsx"),
      "utf8",
    );
    assert.equal(page.includes("initialTodayIso"), true);
    assert.equal(page.includes("todayIsoDate()"), true);
    assert.equal(studio.includes("initialTodayIso"), true);
    assert.equal(studio.includes("useState(initialTodayIso)"), true);
    assert.equal(studio.includes("formatCalendarDate"), true);
    assert.equal(studio.includes("toLocaleDateString"), false);
    assert.equal(studio.includes("const today = todayIsoDate()"), false);
    assert.equal(todayIsoDate(new Date("2026-12-29T02:30:00.000Z")), "2026-12-28");
    assert.equal(todayIso(new Date("2026-12-29T02:30:00.000Z")), "2026-12-28");
    assert.equal(formatCalendarDate("2026-12-28"), "2026-12-28");

    const draft = relationshipHeyDraft(seedRelationshipContacts()[0]!);
    assert.equal(draft.from, "patrick@napleslist.com");
    assert.equal(draft.account, "920196");
    assert.equal(draft.to, "");
    assertNoEmDash("hey draft", `${draft.subject}\n${draft.body}`);
  });
});
