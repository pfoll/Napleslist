import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Privacy scanners compare SHA-256 digests of normalized candidates.
 * Forbidden plaintext never belongs in the repo; only these digests do.
 */
export const FORBIDDEN_PRIVACY_CONTENT_HASH_COUNT = 4;

export const FORBIDDEN_PRIVACY_CONTENT_HASHES = [
  // House-number + street-name phrase. Digest only.
  "efe0ac6ac9c5bd1c7864f11a3ca9251b25f564cb4e84257b3adf902c18dca4a7",
  // Street-name + suffix phrase. Digest only.
  "e951cec2ad9552bd379812f7bfb9e315ba8827172c71f9c15d8d10904c898e7e",
  // Personal mailbox. Digest only, after punctuation is stripped.
  "37843e7091d8c092115909292a12de0128b1077e8f6decfe63d24594166713c1",
  // Personal inbox. Digest only, after punctuation is stripped.
  "1ea91cb151d82915a1f8cbef9ea0f1c899311b58b3520d838484d4b1dbcd64b6",
] as const;

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".pdf",
  ".zip",
  ".gz",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".otf",
  ".mp4",
  ".mp3",
  ".wav",
  ".webm",
  ".sqlite",
  ".bin",
]);

const EMAIL_CANDIDATE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

export function normalizePrivacyText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function privacySha256Hex(value: string): string {
  return createHash("sha256")
    .update(normalizePrivacyText(value), "utf8")
    .digest("hex");
}

function collectWordAndEmailCandidates(text: string): string[] {
  const normalized = normalizePrivacyText(text);
  if (!normalized) return [];

  const candidates = new Set<string>();
  candidates.add(normalized);

  for (const match of text.toLowerCase().matchAll(EMAIL_CANDIDATE)) {
    candidates.add(normalizePrivacyText(match[0]!));
  }

  const words = normalized.split(" ").filter(Boolean);
  const maxN = Math.min(8, words.length);
  for (let n = 1; n <= maxN; n += 1) {
    for (let i = 0; i + n <= words.length; i += 1) {
      candidates.add(words.slice(i, i + n).join(" "));
    }
  }

  return [...candidates];
}

export function findForbiddenPrivacyHash(
  text: string,
  hashes: readonly string[] = FORBIDDEN_PRIVACY_CONTENT_HASHES,
): string | null {
  const forbidden = new Set(hashes);
  for (const candidate of collectWordAndEmailCandidates(text)) {
    const digest = privacySha256Hex(candidate);
    if (forbidden.has(digest)) return digest;
  }
  return null;
}

export function isProbablyBinaryPath(relativePath: string): boolean {
  const lower = relativePath.toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot < 0) return false;
  return BINARY_EXTENSIONS.has(lower.slice(dot));
}

export function listTrackedSourceFiles(repoRoot: string): string[] {
  const output = execFileSync("git", ["ls-files", "-z"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return output
    .split("\0")
    .filter(Boolean)
    .filter((relativePath) => !isProbablyBinaryPath(relativePath))
    .map((relativePath) => join(repoRoot, relativePath));
}

export function readTextFileOrNull(path: string): string | null {
  const buffer = readFileSync(path);
  if (buffer.includes(0)) return null;
  return buffer.toString("utf8");
}
