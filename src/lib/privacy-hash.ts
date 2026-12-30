import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Privacy scanners compare SHA-256 digests of normalized candidates.
 * Forbidden plaintext never belongs in the repo; only these digests do.
 */
export const FORBIDDEN_PRIVACY_CONTENT_HASH_COUNT = 2;

export const FORBIDDEN_PRIVACY_CONTENT_HASHES = [
  // Street-address phrase. Digest only.
  "efe0ac6ac9c5bd1c7864f11a3ca9251b25f564cb4e84257b3adf902c18dca4a7",
  // Personal mailbox. Digest only, after punctuation is stripped.
  "37843e7091d8c092115909292a12de0128b1077e8f6decfe63d24594166713c1",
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

let privacyHashOverrideForTests: readonly string[] | null = null;

/** Test seam: inject a synthetic digest list. Null restores the committed list. */
export function setPrivacyContentHashesForTests(
  hashes: readonly string[] | null,
): void {
  privacyHashOverrideForTests = hashes;
}

function activePrivacyHashes(
  hashes?: readonly string[],
): readonly string[] {
  return hashes ?? privacyHashOverrideForTests ?? FORBIDDEN_PRIVACY_CONTENT_HASHES;
}

export function findForbiddenPrivacyHash(
  text: string,
  hashes?: readonly string[],
): string | null {
  const forbidden = new Set(activePrivacyHashes(hashes));
  for (const candidate of collectWordAndEmailCandidates(text)) {
    const digest = privacySha256Hex(candidate);
    if (forbidden.has(digest)) return digest;
  }
  return null;
}

const WORD_SPAN = /[\p{L}\p{N}]+/gu;

/**
 * Replace forbidden address and mailbox spans with [redacted].
 * Matching uses the same normalized SHA-256 digests as the scanner.
 */
export function redactForbiddenPrivacyText(
  text: string,
  hashes?: readonly string[],
): string {
  if (!text) return text;
  const forbidden = new Set(activePrivacyHashes(hashes));
  const spans: Array<{ start: number; end: number }> = [];

  for (const match of text.matchAll(EMAIL_CANDIDATE)) {
    const start = match.index ?? 0;
    const digest = privacySha256Hex(match[0] ?? "");
    if (forbidden.has(digest)) {
      spans.push({ start, end: start + (match[0]?.length ?? 0) });
    }
  }

  const words = [...text.matchAll(WORD_SPAN)].map((match) => ({
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
    word: match[0].toLowerCase(),
  }));
  const maxN = Math.min(8, words.length);
  for (let n = 1; n <= maxN; n += 1) {
    for (let i = 0; i + n <= words.length; i += 1) {
      const slice = words.slice(i, i + n);
      const digest = privacySha256Hex(slice.map((item) => item.word).join(" "));
      if (!forbidden.has(digest)) continue;
      spans.push({ start: slice[0]!.start, end: slice[n - 1]!.end });
    }
  }

  if (spans.length === 0) return text;
  spans.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Array<{ start: number; end: number }> = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
    } else {
      merged.push({ ...span });
    }
  }

  let output = "";
  let cursor = 0;
  for (const span of merged) {
    output += text.slice(cursor, span.start);
    output += "[redacted]";
    cursor = span.end;
  }
  output += text.slice(cursor);
  return output;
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
