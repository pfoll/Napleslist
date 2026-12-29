import { chromium, request as apiRequest } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

// Run against a fresh local server: this seeds drafts and records test outcomes.
const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const artifactDir = process.env.E2E_ARTIFACT_DIR ?? "/opt/cursor/artifacts";
mkdirSync(artifactDir, { recursive: true });
assert.match(new URL(base).hostname, /^(127\.0\.0\.1|localhost)$/, "outreach E2E writes state and only runs locally");

const routes = ["/admin", "/admin/vendors", "/admin/demand-radar", "/admin/relationships"];
const STALE = /\bJan(?:uary)?\.?\s*2(?!\d)/i;

const ok = (condition, message) => assert.ok(condition, message);
const visit = (page, path) => page.goto(base + path, { waitUntil: "networkidle", timeout: 60000 });

function assertClean(text, label) {
  ok(!text.includes("\u2014"), `${label} contains an em dash`);
  ok(!STALE.test(text), `${label} contains a stale Jan 2 date`);
}

async function post(api, path, data) {
  const response = await api.post(base + path, { data });
  ok(response.ok(), `${path} returned ${response.status()}: ${await response.text()}`);
  return response.json();
}

async function seedDraft(api, exceptionId, deliverable, agentStatus = "ready_for_review") {
  await post(api, "/api/decisions", { exceptionId, patrickDecision: "approve", reason: "E2E seed" });
  if (deliverable) {
    await post(api, "/api/agent-callback", { exceptionId, agentStatus, agentSummary: "Draft ready", deliverable });
  }
}

async function newPage(browser, viewport) {
  const context = await browser.newContext({ viewport, timezoneId: "America/New_York" });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  const posthog = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/Failed to load resource:.*404/.test(message.text())) {
      errors.push(`console: ${message.text()}`);
    }
  });
  page.on("request", (request) => {
    if (/posthog/i.test(request.url())) posthog.push(request.url());
  });
  // Stub HEY so the flow is deterministic and never dispatches outside the test.
  const hey = [];
  await page.route("**/api/actions/hey-draft", async (route) => {
    hey.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true, draftOnly: true, heyDraftUrl: "https://app.hey.com/topics/e2e" } });
  });
  return { context, page, errors, posthog, hey };
}

async function noOverflow(page, label) {
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('[role="dialog"], [role="dialog"] .overflow-y-auto')]
      .map((node) => node.scrollWidth - node.clientWidth),
  );
  ok(overflow.every((value) => value <= 1), `${label} overflows horizontally: ${overflow}`);
}

const composer = (page, prefix) => (name) => page.getByTestId(`${prefix}-outreach-${name}`);

async function expectSms(c, phone, cta) {
  await c("sms-counter").waitFor();
  assert.equal(await c("channel-sms").getAttribute("aria-selected"), "true");
  assert.equal(await c("from").innerText(), "From: Quo (239) 276-6060");
  assert.equal(await c("to").innerText(), `To: ${phone}`);
  assert.equal(await c("subject").count(), 0);
  ok(!/Subject|HEY Drafts/.test(await c("composer").innerText()), "SMS shows email controls");
  const body = await c("body").inputValue();
  ok(body.length > 0 && body.length <= 320, `SMS length ${body.length}`);
  assertClean(body, "SMS body");
  const segments = body.length <= 160 ? 1 : Math.ceil(body.length / 153);
  assert.equal(await c("sms-counter").innerText(), `${body.length} chars · ${segments} SMS segment${segments === 1 ? "" : "s"}`);
  ok((await c("sms-note").innerText()).includes("A2P 10DLC unlocks Jan 4 · Outreach opens Jan 15"), "missing A2P note");
  assert.equal(await c("approve-sms").innerText(), cta);
}

async function expectCall(page, c, phone, href) {
  await c("channel-call").click();
  assert.equal(await c("from").innerText(), "From: Quo (239) 276-6060");
  assert.equal(await c("to").innerText(), `To: ${phone}`);
  assert.equal(await c("subject").count(), 0);
  assert.equal(await c("call-script").locator("li").count(), 3);
  assert.equal(await c("open-quo").getAttribute("href"), href);
  assert.equal(await c("log-call").innerText(), "Log Call Outcome");
  await noOverflow(page, "call mode");
}

async function expectEmail(c, email) {
  await c("subject").waitFor();
  assert.equal(await c("from").innerText(), "From: patrick@napleslist.com");
  assert.equal(await c("to").innerText(), `To: ${email}`);
  assert.equal(await c("save-hey").innerText(), "Save to HEY Drafts");
  ok(await c("save-hey").isEnabled(), "HEY CTA disabled for an email vendor");
  assertClean(`${await c("subject").inputValue()} ${await c("body").inputValue()}`, "email draft");
}

async function expectNoEmail(c) {
  await c("channel-email").click();
  await c("email-empty").waitFor();
  assert.equal(await c("to").count(), 0, "empty email still has a recipient");
  ok(await c("save-hey").isDisabled(), "HEY CTA enabled without an email");
}

async function openVendor(page, name) {
  await visit(page, "/admin/vendors");
  await page.getByTestId("vendor-search").fill(name);
  await page.getByTestId("vendor-list-item").filter({ hasText: name }).first().getByTestId("vendor-open-drawer").click();
  await page.getByTestId("vendor-decision-maker-card").waitFor();
  await page.getByTestId("vendor-drawer-tab-drafts").click();
  await page.getByTestId("vendor-drafts-decision-maker-card").waitFor();
  return composer(page, "vendor");
}

async function runViewport(browser, viewport) {
  const desktop = viewport.width >= 1400;
  const { context, page, errors, posthog, hey } = await newPage(browser, viewport);

  for (const route of routes) {
    const response = await visit(page, route);
    assert.equal(response.status(), 200, route);
    const body = await page.locator("body").innerText();
    ok(!/Application error|Studio lock/.test(body), `${route} did not load`);
    assertClean(body, route);
    await noOverflow(page, route);
  }

  // Pipeline Distribution
  await visit(page, "/admin");
  const card = page.getByTestId("pipeline-distribution-card");
  const legend = card.getByTestId("pipeline-distribution-legend");
  const columns = await legend.locator("a").evaluateAll((nodes) => new Set(nodes.map((n) => Math.round(n.getBoundingClientRect().left))).size);
  assert.equal(columns, 2, "stage breakdown should use two columns");
  const clipped = await legend.locator("span").evaluateAll((nodes) => nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent));
  assert.deepEqual(clipped, [], "clipped stage labels");
  const readiness = card.getByTestId("pipeline-contact-readiness");
  for (const label of ["Contact Readiness", "Observed", "Direct email ready", "Phone-only · Quo ready", "Needs decision maker"]) {
    ok((await readiness.innerText()).toLowerCase().includes(label.toLowerCase()), `missing ${label}`);
  }
  for (const key of ["email", "phone", "dm"]) {
    ok(Number(await page.getByTestId(`readiness-${key}`).innerText()) > 0, `readiness ${key} is empty`);
  }
  if (desktop) {
    const funnelBox = await page.getByTestId("conversion-funnel-card").boundingBox();
    const cardBox = await card.boundingBox();
    const legendBox = await legend.boundingBox();
    const readyBox = await readiness.boundingBox();
    console.log(`funnel ${funnelBox.height}px, pipeline ${cardBox.height}px, gap ${readyBox.y - legendBox.y - legendBox.height}px`);
    await card.locator("xpath=..").screenshot({ path: `${artifactDir}/pipeline_contact_readiness.png` });
  }
  await legend.locator("a").first().click();
  await page.waitForURL(/\/admin\/vendors\?/);

  // Multi-license pills
  if (desktop) {
    await visit(page, "/admin/vendors");
    await page.getByTestId("vendor-search").fill("Conditioned Air");
    const row = page.getByTestId("vendor-list-item").filter({ hasText: "Conditioned Air" }).first();
    const pills = row.getByTestId("vendor-license-pills").locator("span");
    assert.deepEqual(await pills.allInnerTexts(), ["FL CAC1822020", "FL CFC1433227", "FL CPC1461192"]);
    const fits = await pills.evaluateAll((nodes) =>
      nodes.every((node) => {
        const cell = node.closest("td").getBoundingClientRect();
        const box = node.getBoundingClientRect();
        return node.scrollWidth <= node.clientWidth + 1 && box.right <= cell.right + 1;
      }),
    );
    ok(fits, "a license pill is clipped");
    await row.screenshot({ path: `${artifactDir}/vendor_license_pills.png` });
  }

  // Vendor drawer, phone-only
  let c = await openVendor(page, "Freeze The Heat");
  const badge = () => page.getByTestId("vendor-drafts-decision-maker-card");
  assert.equal(await badge().getByTestId("decision-maker-badge").innerText(), "Generic company line");
  await expectSms(c, "(239) 777-9563", "Queue for Quo SMS");
  await noOverflow(page, "sms mode");
  if (desktop) await page.screenshot({ path: `${artifactDir}/drawer_phone_only_quo_sms.png` });
  await c("body").fill("a".repeat(214));
  assert.equal(await c("sms-counter").innerText(), "214 chars · 2 SMS segments");
  await expectNoEmail(c);
  await expectCall(page, c, "(239) 777-9563", "tel:+12397779563");
  await c("channel-sms").click();
  assert.equal((await c("body").inputValue()).length, 214, "switching channels lost the edit");
  await page.getByTestId("vendor-drawer-tab-embed").click();

  // Vendor drawer, email
  c = await openVendor(page, "StoneEXpress");
  await expectEmail(c, "frontdesk@stoneex.com");
  await noOverflow(page, "email mode");
  if (desktop) await page.screenshot({ path: `${artifactDir}/drawer_email_vendor.png` });
  await c("channel-sms").click();
  await expectSms(c, "(239) 213-0555", "Queue for Quo SMS");
  await c("channel-email").click();
  await c("save-hey").click();
  await c("composer").getByRole("link", { name: /Open Draft in HEY/ }).waitFor();
  assert.equal(hey[0].to, "frontdesk@stoneex.com");
  assert.equal(hey[0].source, "vendor-outreach");

  // Recorded owner
  await openVendor(page, "Grace Electric");
  assert.equal(await badge().getByTestId("decision-maker-badge").innerText(), "Verified decision maker");
  ok((await badge().innerText()).includes("Juan Delacruz"), "missing recorded owner");

  // Focus drawer
  c = composer(page, "focus");
  await visit(page, "/admin?draft=ex-hansen-pitch");
  await page.getByTestId("focus-decision-maker-card").waitFor();
  await expectSms(c, "(239) 262-8611", "Approve Quo SMS Draft");
  assertClean(await page.getByTestId("focus-work-drawer").innerText(), "focus drawer");
  await noOverflow(page, "focus sms");
  if (desktop) await page.screenshot({ path: `${artifactDir}/focus_drawer_quo_sms.png` });
  await expectNoEmail(c);
  await expectCall(page, c, "(239) 262-8611", "tel:+12392628611");

  await visit(page, "/admin?draft=ex-stone-pitch");
  await expectEmail(c, "frontdesk@stoneex.com");
  ok((await c("subject").inputValue()).includes("Founding Class opens Jan 15"), "stale subject was not rewritten");
  await noOverflow(page, "focus email");
  await c("channel-sms").click();
  await expectSms(c, "(239) 213-0555", "Approve Quo SMS Draft");

  await visit(page, "/admin?draft=ex-newsletter-signoff");
  await c("subject").waitFor();
  assert.equal(await c("to").inputValue(), "All subscribers");
  ok(await c("save-hey").isEnabled(), "newsletter draft lost its HEY action");
  await page.getByTestId("focus-drawer-close").click();

  assert.deepEqual(posthog, [], "PostHog requests on /admin");
  assert.deepEqual(errors, []);
  await context.close();
}

async function logCall(c, note) {
  await c("channel-call").click();
  await c("log-call").click();
  await c("call-logger").getByLabel("Call outcome").selectOption("interested");
  await c("call-logger").getByLabel("Call notes").fill(note);
  await c("call-logger").getByRole("button", { name: "Save outcome" }).click();
  await c("status").filter({ hasText: "Call outcome logged" }).waitFor();
}

async function runMutations(browser, api) {
  const { context, page, errors } = await newPage(browser, { width: 1440, height: 900 });
  await visit(page, "/admin");
  const needsBefore = Number(await page.getByTestId("readiness-dm").innerText());

  await visit(page, "/admin/vendors?vendor=v-nlc2-freeze-the-heat");
  await page.getByTestId("vendor-drawer-tab-drafts").click();
  let c = composer(page, "vendor");
  await c("body").fill("Hi, Patrick with Naples List. Can I send details?");
  await c("approve-sms").click();
  await c("sms-queued").waitFor();
  await logCall(c, "E2E vendor call note");

  const card = page.getByTestId("vendor-drafts-decision-maker-card");
  await card.getByRole("button", { name: "Enrich owner contact" }).click();
  await card.getByLabel("Owner name").fill("Maria Testowner");
  await card.getByLabel("Owner title").fill("Owner");
  await card.getByLabel("Direct email").fill("maria@example.com");
  await card.getByRole("button", { name: "Save contact" }).click();
  await card.getByText("Verified decision maker").waitFor();
  await c("channel-email").click();
  await expectEmail(c, "maria@example.com");

  c = await openVendor(page, "Freeze The Heat");
  await expectEmail(c, "maria@example.com");
  await c("channel-sms").click();
  await c("sms-queued").waitFor();
  assert.equal(await c("body").inputValue(), "Hi, Patrick with Naples List. Can I send details?");

  const publicVendors = await (await api.get(`${base}/api/vendors`)).text();
  ok(!publicVendors.includes("maria@example.com"), "direct contact leaked publicly");
  const rejected = await api.post(`${base}/api/deliverables`, {
    data: { exceptionId: "ex-hansen-pitch", action: "save_hey_draft", deliverable: { channel: "email", to: "(239) 262-8611", subject: "x", body: "x" } },
  });
  assert.equal(rejected.status(), 400);
  await (await api.patch(`${base}/api/vendors`, {
    data: { id: "v-nlc2-freeze-the-heat", patch: { decisionMakerName: null, decisionMakerTitle: null, decisionMakerEmail: null, decisionMakerPhone: null } },
  })).json();

  // Focus mutations, including the fallback after a failed Grok dispatch.
  c = composer(page, "focus");
  await visit(page, "/admin?draft=ex-cordova-pitch");
  assert.equal(Number(await page.getByTestId("readiness-dm").innerText()), needsBefore);
  await c("subject").fill("Edited subject");
  await c("composer").getByRole("button", { name: "Save Edits" }).click();
  await c("status").filter({ hasText: "Edits saved" }).waitFor();
  await c("channel-sms").click();
  await c("approve-sms").click();
  await c("sms-queued").waitFor();
  await visit(page, "/admin?draft=ex-cordova-pitch");
  await c("sms-queued").waitFor();
  await logCall(c, "E2E focus call note");
  assert.match(await page.locator("body").textContent(), /2 calls logged/);

  const { decisions } = await (await api.get(`${base}/api/decisions`)).json();
  const logged = decisions.filter((d) => d.callOutcome).map((d) => d.reason).join("\n");
  ok(logged.includes("E2E vendor call note") && logged.includes("E2E focus call note"), "call outcomes missing from decisions");

  assert.deepEqual(errors, []);
  await context.close();
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const api = await apiRequest.newContext();
try {
  const email = `Hi there,\n\n${"Naples List is a quiet local guide for homeowners. ".repeat(8)}\n\nPatrick`;
  await seedDraft(api, "ex-hansen-pitch", { channel: "email", to: "(239) 262-8611", subject: "Founding seat (Closes Jan 2)", body: email });
  await seedDraft(api, "ex-stone-pitch", {
    channel: "email",
    to: "frontdesk@stoneex.com",
    subject: "StoneEXpress founding seat (Closes Jan 2)",
    body: "Hi StoneEXpress team,\n\nYour profile is live on Naples List. We hold a few founding seats in Stone & Countertops. Founding Preferred is $99/mo, locked for 12 months.\n\nWould you like the details?\n\nPatrick\nNaples List",
  });
  await seedDraft(api, "ex-newsletter-signoff", { channel: "email", to: "All subscribers", subject: "This week", body: "Weekend picks." });
  await seedDraft(api, "ex-cordova-pitch", null);
  await runViewport(browser, { width: 1440, height: 900 });
  await runViewport(browser, { width: 390, height: 844 });
  await runMutations(browser, api);
  console.log("outreach channel E2E passed");
} finally {
  await api.dispose();
  await browser.close();
}
