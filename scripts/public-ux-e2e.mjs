/**
 * Public UX checks for P1/P2/P3 after the security fix.
 */
import { chromium } from "playwright";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3019";

function luminance(rgb) {
  const [r, g, b] = rgb.match(/\d+/g).map(Number).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg, bg) {
  const L1 = luminance(fg);
  const L2 = luminance(bg);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

async function withPage(viewport, fn) {
  const context = await browser.newContext({
    viewport,
    timezoneId: "America/New_York",
    isMobile: viewport.width < 500,
    hasTouch: viewport.width < 500,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  try {
    await fn(page, errors);
  } finally {
    await context.close();
  }
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
}

try {
  await withPage({ width: 1440, height: 900 }, async (page) => {
    await page.goto(base + "/", { waitUntil: "networkidle", timeout: 60000 });
    const website = page.locator("a.btn-ghost-on-dark").first();
    await website.scrollIntoViewIfNeeded();
    const colors = await website.evaluate((el) => {
      const style = getComputedStyle(el);
      const section = el.closest("section");
      const background = section
        ? getComputedStyle(section).backgroundColor
        : "rgb(11, 63, 74)";
      return { color: style.color, background, className: el.className };
    });
    if (!colors.className.includes("btn-ghost-on-dark")) {
      throw new Error("dark Website link missing btn-ghost-on-dark");
    }
    if (colors.color !== "rgb(253, 251, 247)") {
      throw new Error(`expected Warm Sand #FDFBF7, got ${colors.color}`);
    }
    const ratio = contrast(colors.color, colors.background);
    if (ratio < 7) {
      throw new Error(
        `Website link contrast ${ratio.toFixed(2)}:1 on ${colors.background} (color ${colors.color})`,
      );
    }
    console.log(`ok dark Website contrast ${ratio.toFixed(2)}:1`);
  });

  await withPage({ width: 1440, height: 900 }, async (page) => {
    await page.goto(base + "/for-vendors?claim=coastal-plumbing-mechanical-corporation", {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    await page.waitForTimeout(400);
    const pill = page.getByTestId("claiming-pill");
    await pill.waitFor({ state: "visible", timeout: 10000 });
    const pillText = await pill.innerText();
    if (!pillText.includes("Claiming:")) {
      throw new Error(`missing Claiming pill: ${pillText}`);
    }
    const business = await page.locator('input[name="businessName"]').inputValue();
    if (!/coastal plumbing/i.test(business)) {
      throw new Error(`businessName not prefilled: ${business}`);
    }
    console.log(`ok claim flow prefill + pill (${business})`);
  });

  await withPage({ width: 1440, height: 900 }, async (page) => {
    await page.goto(base + "/services", { waitUntil: "networkidle", timeout: 60000 });
    await page.locator('input[placeholder*="Search"]').fill("plumb");
    await page.waitForTimeout(300);
    const text = await page.locator("body").innerText();
    if (!/Coastal Plumbing|Charlie's Angels Plumbing|Bob Hill Plumbing/i.test(text)) {
      throw new Error("plumb search missing plumbing vendors");
    }
    for (const hvac of ["Catalyst Air Conditioning", "Conditioned Air", "JackRabbit"]) {
      if (text.includes(hvac)) {
        throw new Error(`plumb search still includes HVAC ${hvac}`);
      }
    }
    console.log("ok plumb search returns plumbing only");
  });

  await withPage({ width: 390, height: 844 }, async (page) => {
    await page.goto(base + "/", { waitUntil: "networkidle", timeout: 60000 });
    await page.getByRole("button", { name: "Menu" }).click();
    const expanded = await page.getByRole("button", { name: "Menu" }).getAttribute("aria-expanded");
    if (expanded !== "true") throw new Error("menu did not open");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
    const closed = await page.getByRole("button", { name: "Menu" }).getAttribute("aria-expanded");
    if (closed !== "false") throw new Error("Escape did not close mobile menu");
    const placeholder = await page.locator("#home-search").getAttribute("placeholder");
    if (!placeholder || placeholder.length > 24 || /Pelic$/i.test(placeholder)) {
      throw new Error(`mobile placeholder still too long: ${placeholder}`);
    }
    console.log("ok Escape closes menu + short placeholder");
  });

  console.log("public UX e2e passed");
} finally {
  await browser.close();
}
