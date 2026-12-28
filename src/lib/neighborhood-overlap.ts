const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "from",
  "this",
  "your",
  "you",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "not",
  "but",
  "they",
  "their",
  "them",
  "then",
  "than",
  "into",
  "onto",
  "over",
  "after",
  "before",
  "about",
  "also",
  "just",
  "more",
  "most",
  "some",
  "any",
  "all",
  "can",
  "will",
  "should",
  "would",
  "could",
  "does",
  "did",
  "done",
  "its",
  "it's",
  "a",
  "an",
  "of",
  "to",
  "in",
  "on",
  "or",
  "as",
  "at",
  "by",
  "is",
  "be",
  "if",
  "it",
  "we",
  "our",
  "who",
  "what",
  "when",
  "why",
  "how",
  "naples",
  "list",
  "home",
  "homes",
  "homeowner",
  "homeowners",
  "service",
  "services",
]);

export function neighborhoodContentWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word)),
  );
}

export function neighborhoodWordOverlap(left: string, right: string): number {
  const a = neighborhoodContentWords(left);
  const b = neighborhoodContentWords(right);
  if (a.size === 0 && b.size === 0) return 0;
  let shared = 0;
  for (const word of a) {
    if (b.has(word)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}
