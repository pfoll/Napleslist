import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { NEWSLETTER_WELCOME_HTML_TEMPLATE } from "./newsletter-welcome-html";
import {
  findForbiddenPrivacyFragmentHash,
  findForbiddenPrivacyHash,
  listTrackedSourceFiles,
  readTextFileOrNull,
} from "./privacy-hash";
import {
  NEWSLETTER_WELCOME_PREHEADER,
  NEWSLETTER_WELCOME_SUBJECT,
  buildNewsletterWelcomeEmail,
  buildNewsletterWelcomeText,
  renderNewsletterWelcomeHtml,
} from "./resend-newsletter";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WELCOME_HTML_PATH = new URL("./newsletter-welcome.html", import.meta.url);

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
      assert.equal(
        findForbiddenPrivacyHash(value),
        null,
        `${label} matches a forbidden privacy content hash`,
      );
      assert.equal(
        findForbiddenPrivacyFragmentHash(value),
        null,
        `${label} matches a forbidden privacy fragment hash`,
      );
      assert.equal(
        value.toLowerCase().includes("briarwood"),
        false,
        `${label} contains Briarwood`,
      );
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

  it("keeps hashed home-address and personal-Gmail digests out of all tracked files", () => {
    const files = listTrackedSourceFiles(REPO_ROOT);
    assert.ok(files.length > 10);
    for (const file of files) {
      const source = readTextFileOrNull(file);
      if (source === null) continue;
      const label = relative(REPO_ROOT, file);
      assert.equal(
        findForbiddenPrivacyHash(source),
        null,
        `${label} matches a forbidden privacy content hash`,
      );
    }
  });
});
