import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  FOUNDING_CLASS_DATE,
  addCalendarDays,
  calendarDaysBetween,
  daysUntilFoundingClass,
  followUpRelativeLabel,
  formatCalendarDate,
  formatStudioLedgerDateTime,
  formatStudioNumber,
  formatStudioUsd,
  reportingMonthLabel,
  todayIso,
} from "./studio-dates";

const FROZEN_EVENING_ET = "2026-12-29T02:30:00.000Z";
const requireFromRepo = createRequire(join(process.cwd(), "package.json"));
const TSX_LOADER = requireFromRepo.resolve("tsx/esm");
const STUDIO_DATES_URL = pathToFileURL(
  join(process.cwd(), "src/lib/studio-dates.ts"),
).href;

function runDateProbe(timeZone: string) {
  // Node 22.21 does not expose named exports from a .ts module when the importer
  // is `node -e`. A real module file imports formatCalendarDate correctly.
  const dir = mkdtempSync(join(tmpdir(), "studio-dates-"));
  const probe = join(dir, "probe.mjs");
  writeFileSync(
    probe,
    `
    import {
      formatCalendarDate,
      todayIso,
    } from ${JSON.stringify(STUDIO_DATES_URL)};
    const frozen = new Date(${JSON.stringify(FROZEN_EVENING_ET)});
    const naive = new Date("2026-12-28").toLocaleDateString("en-US");
    process.stdout.write(JSON.stringify({
      tz: process.env.TZ ?? "",
      today: todayIso(frozen),
      formatted: formatCalendarDate("2026-12-28"),
      naive,
    }));
  `,
    "utf8",
  );
  const result = spawnSync(
    process.execPath,
    ["--import", TSX_LOADER, probe],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      env: { ...process.env, TZ: timeZone },
    },
  );
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout) as {
    tz: string;
    today: string;
    formatted: string;
    naive: string;
  };
}

describe("Studio calendar dates", () => {
  it("keeps YYYY-MM-DD formatting identical in UTC and America/New_York", () => {
    const utc = runDateProbe("UTC");
    const eastern = runDateProbe("America/New_York");

    assert.equal(utc.today, "2026-12-28");
    assert.equal(eastern.today, "2026-12-28");
    assert.equal(utc.today, eastern.today);
    assert.equal(utc.formatted, "2026-12-28");
    assert.equal(eastern.formatted, "2026-12-28");
    assert.equal(utc.formatted, eastern.formatted);
    assert.equal(utc.naive, "12/28/2026");
    assert.equal(eastern.naive, "12/27/2026");
    assert.notEqual(utc.naive, eastern.naive);
  });

  it("computes Naples today from America/New_York even when the process clock is UTC", () => {
    const frozen = new Date(FROZEN_EVENING_ET);
    assert.equal(frozen.toISOString().slice(0, 10), "2026-12-29");
    assert.equal(todayIso(frozen), "2026-12-28");
    assert.equal(formatCalendarDate("2026-12-28"), "2026-12-28");
    assert.equal(formatCalendarDate(undefined), "none");
    assert.equal(formatCalendarDate(""), "none");
    assert.equal(addCalendarDays("2026-12-28", 14), "2027-01-11");
    assert.equal(calendarDaysBetween("2026-12-01", "2026-12-28"), 27);
    assert.equal(followUpRelativeLabel("2026-12-28", "2026-12-28"), "Due today");
    assert.equal(followUpRelativeLabel("2026-12-27", "2026-12-28"), "1 day overdue");
    assert.equal(followUpRelativeLabel("2026-12-01", "2026-12-28"), "27 days overdue");
    assert.equal(formatStudioNumber(1234567), "1,234,567");
    assert.equal(formatStudioUsd(68.42), "$68.42");
    assert.equal(reportingMonthLabel(new Date("2027-01-01T04:30:00.000Z")), "December 2026");
    assert.equal(reportingMonthLabel(new Date("2026-12-28T17:00:00.000Z")), "December 2026");
  });

  it("counts days until the 2027-01-15 Founding Class in America/New_York", () => {
    assert.equal(FOUNDING_CLASS_DATE, "2027-01-15");
    assert.equal(daysUntilFoundingClass("2026-12-28"), 18);
    assert.equal(daysUntilFoundingClass("2027-01-14"), 1);
    assert.equal(daysUntilFoundingClass("2027-01-15"), 0);
    assert.equal(daysUntilFoundingClass("2027-01-16"), 0);
    assert.equal(daysUntilFoundingClass("2026-01-15"), 365);
  });

  it("formats ledger timestamps from the real UTC instant in America/New_York", () => {
    assert.equal(
      formatStudioLedgerDateTime("2026-12-29T03:00:00Z"),
      "Dec 28, 10:00 PM ET",
    );
    assert.equal(
      formatStudioLedgerDateTime("2026-12-28T17:03:00.000Z"),
      "Dec 28, 12:03 PM ET",
    );
  });

  it("keeps Studio date helpers free of em dashes and restricted copy", () => {
    for (const relative of [
      "src/lib/studio-dates.ts",
      "src/lib/studio-dates.test.ts",
      "src/app/admin/relationships/page.tsx",
      "src/components/admin/RelationshipsStudio.tsx",
      "scripts/hydration-e2e.mjs",
    ]) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      assert.equal(source.includes("\u2014"), false, relative);
      const lower = source.toLowerCase();
      assert.equal(lower.includes("din" + "ing"), false, relative);
      assert.equal(lower.includes("restau" + "rant"), false, relative);
    }
  });
});
