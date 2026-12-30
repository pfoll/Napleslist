import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Privacy scanners compare SHA-256 digests of normalized candidates.
 * Forbidden plaintext never belongs in the repo; only these digests do.
 */
export const FORBIDDEN_PRIVACY_CONTENT_HASHES = [
  // Home street-address phrase previously assembled in privacy-guard tests.
  "efe0ac6ac9c5bd1c7864f11a3ca9251b25f564cb4e84257b3adf902c18dca4a7",
  // Personal Gmail previously assembled in privacy-guard tests / deterministic-checks.
  "136f552d5f69b139c326d2d66cf967316e9b78607dcdd48c1c393e15e38c45ad",
] as const;

/** Extra fragment digests for narrow surfaces such as the welcome email. */
export const FORBIDDEN_PRIVACY_FRAGMENT_HASHES = [
  "ad608cd856711cb405d7dc74818f9b8c26ae7a4d82268f05c57e2612cdf9f808",
  "887d814b066634a8b8ba0b65c506b5352df0e23a5c9ea98628e463cdc392dbc6",
  "591bfe88c880df9685d3e298cac2271681a78e017441426ae3d5bd6c73cd3db7",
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
  return value.toLowerCase().replace(/\s+/g, " ").trim();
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

  for (const match of normalized.matchAll(EMAIL_CANDIDATE)) {
    candidates.add(match[0]!);
  }

  const words = normalized.split(" ").filter(Boolean);
  const maxN = Math.min(4, words.length);
  for (let n = 1; n <= maxN; n += 1) {
    for (let i = 0; i + n <= words.length; i += 1) {
      candidates.add(words.slice(i, i + n).join(" "));
    }
  }

  return [...candidates];
}

function collectFragmentCandidates(text: string): string[] {
  const normalized = normalizePrivacyText(text);
  if (!normalized) return [];

  const candidates = new Set(collectWordAndEmailCandidates(text));
  for (const match of normalized.matchAll(EMAIL_CANDIDATE)) {
    const email = match[0]!;
    const at = email.indexOf("@");
    if (at > 0) {
      candidates.add(email.slice(0, at));
      candidates.add(email.slice(at + 1));
    }
  }

  // Short surfaces only: character windows for fragment needles.
  for (const length of [4, 7, 9]) {
    if (normalized.length < length) continue;
    for (let i = 0; i + length <= normalized.length; i += 1) {
      candidates.add(normalized.slice(i, i + length));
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

export function findForbiddenPrivacyFragmentHash(
  text: string,
  hashes: readonly string[] = FORBIDDEN_PRIVACY_FRAGMENT_HASHES,
): string | null {
  const forbidden = new Set(hashes);
  for (const candidate of collectFragmentCandidates(text)) {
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
