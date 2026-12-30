import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FORBIDDEN_PRIVACY_CONTENT_HASHES,
  findForbiddenPrivacyHash,
  normalizePrivacyText,
  privacySha256Hex,
} from "./privacy-hash";

describe("privacy hash matcher", () => {
  it("normalizes case and collapsed whitespace before hashing", () => {
    assert.equal(normalizePrivacyText("  Alpha\nBeta\t "), "alpha beta");
    assert.equal(
      privacySha256Hex("Alpha Beta"),
      privacySha256Hex("  alpha   beta "),
    );
  });

  it("detects a synthetic forbidden phrase by hash without storing plaintext secrets", () => {
    const probe = "synthetic privacy probe phrase";
    const digest = privacySha256Hex(probe);
    const hit = findForbiddenPrivacyHash(`prefix ${probe} suffix`, [digest]);
    assert.equal(hit, digest);
    assert.equal(findForbiddenPrivacyHash("clean napleslist copy", [digest]), null);
  });

  it("keeps committed forbidden digests shaped like sha256 hex", () => {
    assert.ok(FORBIDDEN_PRIVACY_CONTENT_HASHES.length >= 2);
    for (const digest of FORBIDDEN_PRIVACY_CONTENT_HASHES) {
      assert.match(digest, /^[a-f0-9]{64}$/);
    }
  });
});
