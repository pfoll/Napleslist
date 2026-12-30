import {
  FORBIDDEN_PRIVACY_CONTENT_HASHES,
  findForbiddenPrivacyHash,
} from "./privacy-hash";

const EM_DASH = "\u2014";
const DINING_RE = /\b(restaurant|dining|dinner|lunch|brunch|eat and drink)\b/i;
const RATING_RE =
  /aggregateRating|rated\s+\d(?:\.\d+)?\s+stars|\d+\s+Google reviews/i;
const BRIARWOOD_RE = /\bbriarwood\b/i;
const ASSOCIATION_RE =
  /\b(Patrick|Follen|founder|I live|I'm a|I am a|our home|about me)\b/i;
// Case-sensitive so a lowercase "i" in markup does not count as first person.
const BARE_FIRST_PERSON_RE = /\bI\b/;

export type RenderedCopyViolation = {
  rule: string;
  detail: string;
};

export const REPORT_ONLY_RENDERED_COPY_RULES = ["vetted-outside-seal"] as const;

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

export function pathKind(pathname: string): {
  isBriarwoodHub: boolean;
  isFounderSurface: boolean;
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
  return { isBriarwoodHub, isFounderSurface };
}

function sectionHasAssociation(section: string): boolean {
  return ASSOCIATION_RE.test(section) || BARE_FIRST_PERSON_RE.test(section);
}

export function findRenderedCopyViolations(
  pathname: string,
  html: string,
  privacyHashes: readonly string[] = FORBIDDEN_PRIVACY_CONTENT_HASHES,
): RenderedCopyViolation[] {
  const violations: RenderedCopyViolation[] = [];
  const { isBriarwoodHub, isFounderSurface } = pathKind(pathname);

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
      for (const section of splitRenderableSections(html)) {
        if (!BRIARWOOD_RE.test(section)) continue;
        if (sectionHasAssociation(section)) {
          violations.push({
            rule: "briarwood-association",
            detail:
              "Briarwood appears in the same section as a founder or first-person tie",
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
