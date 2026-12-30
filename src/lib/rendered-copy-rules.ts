import {
  FORBIDDEN_PRIVACY_CONTENT_HASHES,
  findForbiddenPrivacyHash,
} from "./privacy-hash";

const EM_DASH = "\u2014";
const DINING_RE = /\b(restaurant|dining|dinner|lunch|brunch|eat and drink)\b/i;
const RATING_RE =
  /aggregateRating|rated\s+\d(?:\.\d+)?\s+stars|\d+\s+Google reviews/i;
const BRIARWOOD_RE = /\bbriarwood\b/i;
/** Main HTML matcher: Patrick matches even inside Patrick's / Patrick’s. */
const ASSOCIATION_RE =
  /\b(Patrick|Follen|founder|I live|I'm a|I am a|our home|about me)\b/i;
// Case-sensitive so a lowercase "i" in markup does not count as first person.
const BARE_FIRST_PERSON_RE = /\bI\b/;
/**
 * Plain-text-only exemption: the exact vendor business name (ASCII or curly
 * apostrophe), matched as a whole token — not a prefix.
 */
const PLAIN_TEXT_VENDOR_PATRICK_RE =
  /\bPatrick(?:'|’)s Remodeling And More LLC\b/gi;

export type RenderedCopyViolation = {
  rule: string;
  detail: string;
};

export const REPORT_ONLY_RENDERED_COPY_RULES = ["vetted-outside-seal"] as const;

export const EXTRA_RENDERED_COPY_PATHS = ["/llms.txt", "/llms-full.txt"] as const;

export function stripEarnedSealBlocks(html: string): string {
  // Allow "vetted" only inside the earned Founding Partner seal copy.
  return html
    .replace(
      /Paid member seal:\s*Naples List VETTED FOUNDING PARTNER[\s\S]*?<\/p>/gi,
      "",
    )
    .replace(/Naples List VETTED FOUNDING PARTNER 20\d{2}/gi, "");
}

export function stripScriptTags(html: string): string {
  // Flight payloads repeat page text and use `I[` module rows. Those are not
  // rendered sections, so association checks run on markup with scripts removed.
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");
}

export function splitRenderableSections(html: string): string[] {
  const parts = stripScriptTags(html).split(
    /<\/?(?:section|article|footer|header|aside|main)(?:\s[^>]*)?>/i,
  );
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Plain-text proximity windows: each non-empty paragraph and each line. */
export function splitPlainTextProximityWindows(text: string): string[] {
  const windows: string[] = [];
  for (const paragraph of text.split(/\n\s*\n/)) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;
    windows.push(trimmed);
    for (const line of trimmed.split("\n")) {
      const lineTrimmed = line.trim();
      if (lineTrimmed) windows.push(lineTrimmed);
    }
  }
  return windows;
}

export function pathKind(pathname: string): {
  isBriarwoodHub: boolean;
  isFounderSurface: boolean;
  isPlainText: boolean;
} {
  const path = pathname.toLowerCase();
  const isBriarwoodHub =
    path === "/neighborhoods/briarwood" ||
    path.startsWith("/neighborhoods/briarwood?");
  const isFounderSurface =
    path === "/about" ||
    path.startsWith("/about/") ||
    path === "/newsletter" ||
    path.startsWith("/newsletter/") ||
    path.includes("founder") ||
    path.includes("bio");
  const isPlainText =
    path === "/llms.txt" ||
    path === "/llms-full.txt" ||
    path.endsWith(".txt");
  return { isBriarwoodHub, isFounderSurface, isPlainText };
}

/** Main HTML association matcher — same as main. */
export function sectionHasAssociation(section: string): boolean {
  return ASSOCIATION_RE.test(section) || BARE_FIRST_PERSON_RE.test(section);
}

/**
 * Plain-text association: scrub the exact vendor business name, then apply
 * the same HTML matcher. Prefixes such as "Patrick's home" or
 * "Patrick's Remodeling And More LLCx" are not exempt.
 */
export function plainTextSectionHasAssociation(section: string): boolean {
  const scrubbed = section.replace(PLAIN_TEXT_VENDOR_PATRICK_RE, " ");
  return sectionHasAssociation(scrubbed);
}

function briarwoodAssociationWindows(
  body: string,
  isPlainText: boolean,
): string[] {
  if (isPlainText) return splitPlainTextProximityWindows(body);
  return splitRenderableSections(body);
}

function windowHasAssociation(window: string, isPlainText: boolean): boolean {
  return isPlainText
    ? plainTextSectionHasAssociation(window)
    : sectionHasAssociation(window);
}

export function findRenderedCopyViolations(
  pathname: string,
  html: string,
  privacyHashes: readonly string[] = FORBIDDEN_PRIVACY_CONTENT_HASHES,
): RenderedCopyViolation[] {
  const violations: RenderedCopyViolation[] = [];
  const { isBriarwoodHub, isFounderSurface, isPlainText } = pathKind(pathname);

  if (html.includes(EM_DASH)) {
    violations.push({ rule: "em-dash", detail: "contains an em dash" });
  }
  if (DINING_RE.test(html)) {
    violations.push({
      rule: "dining",
      detail: "contains restaurant/dining copy",
    });
  }
  if (RATING_RE.test(html)) {
    violations.push({
      rule: "ratings",
      detail: "contains ratings or aggregateRating",
    });
  }

  const privacyHit = findForbiddenPrivacyHash(html, privacyHashes);
  if (privacyHit) {
    violations.push({
      rule: "privacy-hash",
      detail: `matches forbidden privacy digest ${privacyHit.slice(0, 12)}`,
    });
  }

  const withoutSeal = stripEarnedSealBlocks(html);
  if (/\bvetted\b/i.test(withoutSeal)) {
    violations.push({
      rule: "vetted-outside-seal",
      detail: 'contains "vetted" outside the earned seal block',
    });
  }

  if (BRIARWOOD_RE.test(html)) {
    if (isFounderSurface && !isBriarwoodHub) {
      violations.push({
        rule: "briarwood-founder-surface",
        detail: "Briarwood appears on a founder/about/newsletter surface",
      });
    }
    if (!isBriarwoodHub) {
      for (const window of briarwoodAssociationWindows(html, isPlainText)) {
        if (!BRIARWOOD_RE.test(window)) continue;
        if (windowHasAssociation(window, isPlainText)) {
          violations.push({
            rule: "briarwood-association",
            detail: isPlainText
              ? "Briarwood appears on the same line or paragraph as a founder or first-person tie"
              : "Briarwood appears in the same section as a founder or first-person tie",
          });
          break;
        }
      }
    }
  }

  return violations;
}

export function isGatingRenderedCopyRule(
  rule: string,
  gateVetted = process.env.RENDERED_COPY_GATE_VETTED === "1",
): boolean {
  if (rule === "vetted-outside-seal") return gateVetted;
  return true;
}
