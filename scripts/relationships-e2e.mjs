import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3021";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function visible(locator) {
  await locator.waitFor({ state: "visible", timeout: 15000 });
}

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDaysIso(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});

try {
  await page.goto(base + "/admin", { waitUntil: "networkidle", timeout: 45000 });
  let body = await page.locator("body").innerText();
  assert(!body.includes("Studio lock"), "Studio should be unlocked for relationships QA");
  assert(!body.includes("Application error"), "unlocked /admin showed Application error");
  assert(body.toLowerCase().includes("mrr run rate"), "missing MRR Run Rate tile");

  await page.getByRole("link", { name: "Relationships" }).click();
  await page.waitForURL("**/admin/relationships", { timeout: 15000 });
  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "/admin/relationships showed Application error");
  assert(body.includes("Juan Delacruz"), "missing Juan Delacruz");
  assert(body.includes("Grace Electric of SWFL"), "missing Grace Electric of SWFL");
  assert(body.includes("Absolute Air Duct Cleaning"), "missing Absolute Air Duct Cleaning");
  assert(body.includes("Terra Garden Solutions"), "missing Terra Garden Solutions");
  assert(body.toLowerCase().includes("observed"), "missing Observed provenance");

  const seedRows = page.getByTestId("relationships-row");
  assert((await seedRows.count()) >= 3, "expected the 3 seeded contacts");

  const kpis = [
    ["all", "All"],
    ["overdue", "Overdue Follow-Ups"],
    ["inner-active", "Inner Circle / Active"],
    ["warm", "Warm"],
    ["hoa-cam", "HOA / CAM"],
  ];
  for (const [id, label] of kpis) {
    const tile = page.getByTestId(`relationships-kpi-${id}`);
    await tile.click();
    assert(
      (await tile.getAttribute("data-active")) === "true",
      `${label} KPI was not highlighted`,
    );
    if (id !== "all") {
      await visible(page.getByTestId("relationships-filter-pill"));
      const pillText = await page.getByTestId("relationships-filter-pill").innerText();
      assert(pillText.includes(label), `filter pill missing ${label}: ${pillText}`);
    }
    const rows = page.getByTestId("relationships-row");
    const count = await rows.count();
    if (id === "all" || id === "warm") {
      assert(count >= 3, `${label} should include the 3 warm seed contacts`);
    }
    if (id === "overdue") {
      for (let index = 0; index < count; index += 1) {
        assert(
          (await rows.nth(index).getAttribute("data-overdue")) === "true",
          "Overdue filter leaked a contact that is not overdue",
        );
      }
    }
    if (id === "inner-active") {
      for (let index = 0; index < count; index += 1) {
        const warmth = await rows.nth(index).getAttribute("data-warmth");
        assert(
          warmth === "Inner Circle" || warmth === "Active",
          `Inner Circle / Active filter leaked ${warmth}`,
        );
      }
    }
    if (id === "warm") {
      for (let index = 0; index < count; index += 1) {
        assert(
          (await rows.nth(index).getAttribute("data-warmth")) === "Warm",
          "Warm filter leaked a non-Warm contact",
        );
      }
    }
    if (id === "hoa-cam") {
      for (let index = 0; index < count; index += 1) {
        assert(
          (await rows.nth(index).getAttribute("data-role")) === "HOA / CAM",
          "HOA / CAM filter leaked another role",
        );
      }
    }
    if (id !== "all") {
      await page.getByTestId("relationships-filter-reset").click();
      assert(
        (await page.getByTestId("relationships-kpi-all").getAttribute("data-active")) ===
          "true",
        "Reset to All did not restore the All filter",
      );
    }
  }

  await page.getByTestId("relationships-add").click();
  await visible(page.getByTestId("relationships-add-drawer"));
  await page.getByTestId("relationships-add-name").fill("E2E HOA Contact");
  await page.getByTestId("relationships-add-org").fill("E2E Community Association");
  await page.getByTestId("relationships-add-role").selectOption("HOA / CAM");
  await page.getByTestId("relationships-add-warmth").selectOption("Inner Circle");
  await page.getByTestId("relationships-add-note").fill("E2E observed follow-up");
  await page.getByTestId("relationships-add-followup").fill("2026-12-01");
  await page.getByTestId("relationships-add-save").click();
  await page.getByTestId("relationships-add-drawer").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  body = await page.locator("body").innerText();
  assert(body.includes("E2E HOA Contact"), "Add Contact did not render the new row");

  await page.getByTestId("relationships-kpi-hoa-cam").click();
  body = await page.locator("body").innerText();
  assert(body.includes("E2E HOA Contact"), "HOA / CAM filter missed the added contact");
  await page.getByTestId("relationships-filter-reset").click();

  await page.getByTestId("relationships-kpi-inner-active").click();
  body = await page.locator("body").innerText();
  assert(body.includes("E2E HOA Contact"), "Inner Circle / Active filter missed the added contact");
  await page.getByTestId("relationships-filter-reset").click();

  await page.getByTestId("relationships-kpi-overdue").click();
  body = await page.locator("body").innerText();
  assert(body.includes("E2E HOA Contact"), "Overdue filter missed the added contact");
  await page.getByTestId("relationships-filter-reset").click();

  const juan = page.locator('[data-testid="relationships-row"][data-contact-id="rel-juan-delacruz"]');
  await visible(juan);
  await juan.getByTestId("relationships-log-touch").click();
  await visible(page.getByTestId("relationships-touch-editor"));
  await page.getByTestId("relationships-touch-note").fill("Called Juan about a panel check");
  await page.getByTestId("relationships-touch-plus-14").click();
  await page.getByTestId("relationships-touch-save").click();
  await page.getByTestId("relationships-touch-editor").waitFor({ state: "hidden", timeout: 15000 });
  const juanText = await juan.innerText();
  const today = todayIso();
  const followUp = addDaysIso(today, 14);
  assert(juanText.includes("Called Juan about a panel check"), "Log Touch did not update lastNote");
  assert(juanText.includes(`Last touch ${today}`), `Log Touch did not set lastTouchDate to ${today}`);
  assert(juanText.includes(`Follow-up ${followUp}`), `Log Touch did not set nextFollowUpDate to ${followUp}`);

  body = await page.locator("body").innerText();
  assert(!body.includes("Application error"), "relationships session showed Application error");
  assert(errors.length === 0, `relationships e2e errors:\n${errors.join("\n")}`);
  console.log("relationships e2e passed");
} finally {
  await context.close();
  await browser.close();
}
