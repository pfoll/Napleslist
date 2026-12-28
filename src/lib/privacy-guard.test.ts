import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { NEWSLETTER_WELCOME_HTML_TEMPLATE } from "./newsletter-welcome-html";
import {
  NEWSLETTER_WELCOME_PREHEADER,
  NEWSLETTER_WELCOME_SUBJECT,
  buildNewsletterWelcomeEmail,
  buildNewsletterWelcomeText,
  renderNewsletterWelcomeHtml,
} from "./resend-newsletter";

const SRC_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WELCOME_HTML_PATH = new URL("./newsletter-welcome.html", import.meta.url);

const WELCOME_PRIVACY_NEEDLES = ["Briarwood", "1446", "Vintage", "gmail.com"] as const;
const SRC_HOME_ADDRESS = ["1446", "Vintage"].join(" ");
const SRC_PERSONAL_GMAIL = ["pfollen", "gmail.com"].join("@");

function countInsensitive(haystack: string, needle: string): number {
  const source = haystack.toLowerCase();
  const target = needle.toLowerCase();
  if (!target) return 0;
  let count = 0;
  let from = 0;
  while (from <= source.length) {
    const index = source.indexOf(target, from);
    if (index < 0) break;
    count += 1;
    from = index + target.length;
  }
  return count;
}

function srcFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...srcFiles(full));
    else files.push(full);
  }
  return files;
}

describe("personal privacy guard", () => {
  it("keeps welcome email HTML, subject, preheader, and plain text free of home-location identifiers", () => {
    const email = buildNewsletterWelcomeEmail({
      email: "homeowner@napleslist.com",
      name: "Avery",
    });
    const fileHtml = readFileSync(WELCOME_HTML_PATH, "utf8");
    const surfaces = {
      "welcome html file": fileHtml,
      "welcome html template": NEWSLETTER_WELCOME_HTML_TEMPLATE,
      "welcome html rendered": renderNewsletterWelcomeHtml(),
      "welcome html email": email.html,
      "welcome subject": NEWSLETTER_WELCOME_SUBJECT,
      "welcome email subject": email.subject,
      "welcome preheader": NEWSLETTER_WELCOME_PREHEADER,
      "welcome plain text": buildNewsletterWelcomeText(),
      "welcome email text": email.text,
    };

    for (const [label, value] of Object.entries(surfaces)) {
      for (const needle of WELCOME_PRIVACY_NEEDLES) {
        assert.equal(
          countInsensitive(value, needle),
          0,
          `${label} contains ${needle}`,
        );
      }
    }

    assert.equal(fileHtml.includes("Naples, FL"), true);
    assert.equal(NEWSLETTER_WELCOME_HTML_TEMPLATE.includes("Naples, FL"), true);
    assert.equal(email.html.includes("Naples, FL"), true);
    assert.equal(buildNewsletterWelcomeText().includes("Naples, FL"), true);
    assert.equal(email.text.includes("Naples, FL"), true);
    assert.equal(email.html.includes("I'm a homeowner here in Naples"), true);
    assert.equal(email.text.includes("I'm a homeowner here in Naples"), true);
    assert.equal(email.html.includes("Founder, Naples List &middot; Naples, FL"), true);
    assert.equal(email.text.includes("Founder, Naples List, Naples, FL"), true);
  });

  it("keeps the home street address and personal Gmail out of src/", () => {
    const files = srcFiles(SRC_ROOT);
    assert.ok(files.length > 10);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const label = relative(SRC_ROOT, file);
      assert.equal(
        countInsensitive(source, SRC_HOME_ADDRESS),
        0,
        `${label} contains the home street address`,
      );
      assert.equal(
        countInsensitive(source, SRC_PERSONAL_GMAIL),
        0,
        `${label} contains the personal Gmail address`,
      );
    }
  });
});
