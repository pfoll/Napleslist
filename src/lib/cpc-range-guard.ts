/** Old Collier click-price range that must not return in copy, docs, or Studio scripts. */
export const OLD_CPC_RANGE_PATTERNS: RegExp[] = [
  /\$49\s*(?:to|–|-|—)\s*\$?140\b/i,
  /\b49\s*(?:to|–|-|—)\s*140\b/i,
  /\$49\.00\s*(?:to|–|-|—)\s*\$?140(?:\.00)?\b/i,
];

export function findOldCpcRange(text: string): string | null {
  for (const pattern of OLD_CPC_RANGE_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}
