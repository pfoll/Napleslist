import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  FORBIDDEN_PRIVACY_CONTENT_HASH_COUNT,
  FORBIDDEN_PRIVACY_CONTENT_HASHES,
  findForbiddenPrivacyHash,
  normalizePrivacyText,
  privacySha256Hex,
  redactForbiddenPrivacyText,
} from "./privacy-hash";

describe("privacy hash matcher", () => {
  it("normalizes case, spacing, and punctuation before hashing", () => {
    assert.equal(normalizePrivacyText("  Alpha,\nBeta\t "), "alpha beta");
    assert.equal(
      privacySha256Hex("Alpha Beta"),
      privacySha256Hex("  alpha,   beta "),
    );
    assert.equal(
      privacySha256Hex("221B Example Lane"),
      createHash("sha256").update("221b example lane", "utf8").digest("hex"),
    );
  });

  it("catches a planted case and spacing variant in a temp file", () => {
    const digest = privacySha256Hex("221B Example Lane");
    const dir = mkdtempSync(join(tmpdir(), "privacy-hash-"));
    const planted = join(dir, "note.txt");
    writeFileSync(planted, "site note: 221b   EXAMPLE, lane\n", "utf8");
    const text = readFileSync(planted, "utf8");
    assert.equal(findForbiddenPrivacyHash(text, [digest]), digest);
    assert.equal(findForbiddenPrivacyHash("clean napleslist copy", [digest]), null);
  });

  it("redacts a planted case and spacing variant and leaves the rest of the note", () => {
    const digest = privacySha256Hex("221B Example Lane");
    const redacted = redactForbiddenPrivacyText(
      "Meet at 221b   EXAMPLE, lane after lunch",
      [digest],
    );
    assert.equal(redacted, "Meet at [redacted] after lunch");
    assert.equal(
      redactForbiddenPrivacyText("clean napleslist copy", [digest]),
      "clean napleslist copy",
    );
  });

  it("keeps the committed forbidden digest list non-empty at the expected count", () => {
    assert.ok(FORBIDDEN_PRIVACY_CONTENT_HASHES.length > 0);
    assert.equal(
      FORBIDDEN_PRIVACY_CONTENT_HASHES.length,
      FORBIDDEN_PRIVACY_CONTENT_HASH_COUNT,
    );
    for (const digest of FORBIDDEN_PRIVACY_CONTENT_HASHES) {
      assert.match(digest, /^[a-f0-9]{64}$/);
    }
  });
});
