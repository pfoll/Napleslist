import {
  FORBIDDEN_PRIVACY_CONTENT_HASHES,
  findForbiddenPrivacyHash,
} from "@/lib/privacy-hash";

const EM_DASH = "\u2014";
const DINING_RE = /\b(restaurant|dining|dinner|lunch|brunch|eat and drink)\b/i;
const RATING_RE =
  /aggregateRating|rated\s+\d(?:\.\d+)?\s+stars|\d+\s+Google reviews/i;
const BRIARWOOD_RE = /\bbriarwood\b/i;
const ASSOCIATION_RE =
  /\b(Patrick|Follen|founder|I live|I'm a|I am a|our home|about me)\b/i;

export type RenderedCopyViolation = {
  rule: string;
  detail: string;
};

export function stripEarnedSealBlocks(html: string): string {
  // Allow "vetted" only inside the earned Founding Partner seal copy.
  return html
    .replace(
      /Paid member seal:\s*Naples List VETTED FOUNDING PARTNER[\s\S]*?<\/p>/gi,
      "",
    )
    .replace(
      /Naples List VETTED FOUNDING PARTNER 20\d{2}/gi,
      "",
    );
}

export function splitRenderableSections(html: string): string[] {
  const parts = html.split(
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

export function findRenderedCopyViolations(
  pathname: string,
  html: string,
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

  const privacyHit = findForbiddenPrivacyHash(
    html,
    FORBIDDEN_PRIVACY_CONTENT_HASHES,
  );
  if (privacyHit) {
    violations.push({
      rule: "privacy-hash",
      detail: `matches forbidden privacy digest ${privacyHit.slice(0, 12)}…`,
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
        if (ASSOCIATION_RE.test(section)) {
          violations.push({
            rule: "briarwood-association",
            detail:
              "Briarwood appears in the same section as Patrick/founder/I/our home",
          });
          break;
        }
      }
    }
  }

  return violations;
}
