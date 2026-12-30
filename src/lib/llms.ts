import { listCategoryGuides } from "@/data/category-guides";
import { listNeighborhoods } from "@/data/neighborhoods";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorBelongsToCategory,
  vendorsInCategory,
} from "@/lib/category-slug";
import { listHomeownerGuides } from "@/lib/guides";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import {
  absoluteUrl,
  catalogLastUpdated,
  HOME_PAGE_URL,
  verifiedPublicWebsiteUrl,
} from "@/lib/seo";
import {
  hasRealFlLicense,
  stripEmDashes,
  type PublicVendor,
} from "@/lib/vendor-sanitize";

export const LLMS_PAGE_TITLE = "Naples List";
export const LLMS_SUMMARY =
  "Vetted home services directory and Wednesday homeowner newsletter for Naples and Collier County, Florida.";

export const LLMS_TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
} as const;

function cleanCopy(value: string): string {
  return stripEmDashes(value).replace(/&mdash;/gi, ", ").replace(/\s+/g, " ").trim();
}

function published(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || /^not published$/i.test(trimmed)) return null;
  return cleanCopy(trimmed);
}

export function publicLlmsCategories(
  vendors: Array<Pick<PublicVendor, "category">>,
): string[] {
  const names = [
    ...activeServiceCategories(vendors),
    ...listCategoryGuides().map((guide) => guide.category),
  ];
  const seen = new Set<string>();
  const categories: string[] = [];
  for (const category of names) {
    const trimmed = category.trim();
    const slug = categoryToSlug(trimmed);
    if (!trimmed || !slug || seen.has(slug)) continue;
    seen.add(slug);
    categories.push(trimmed);
  }
  return categories;
}

export function llmsTextResponse(body: string, lastUpdated?: string): Response {
  const headers: Record<string, string> = { ...LLMS_TEXT_HEADERS };
  if (lastUpdated) {
    headers["Last-Modified"] = new Date(`${lastUpdated}T00:00:00.000Z`).toUTCString();
  }
  return new Response(body, {
    status: 200,
    headers,
  });
}

function startHereLines(): string[] {
  return [
    "## Start here",
    "",
    `- [Naples List home](${HOME_PAGE_URL})`,
    `- [Home services](${absoluteUrl("/services")})`,
    `- [Wednesday newsletter](${absoluteUrl("/newsletter")})`,
    `- [Issue #1](${absoluteUrl("/newsletter/1")})`,
    `- [Issue #2](${absoluteUrl("/newsletter/2")})`,
    "",
  ];
}

function cheatSheetLines(): string[] {
  return [
    "## Homeowner cheat sheet",
    "",
    ...LLMS_CHEAT_SHEET_ENTRIES.map(
      (entry) =>
        `- [${entry.label}](${absoluteUrl(entry.path)}): ${cleanCopy(entry.description)}`,
    ),
    "",
  ];
}

function priceIndexLines(includeTable: boolean): string[] {
  const lines = [
    "## Naples Home Price Index",
    "",
    ...LLMS_PRICE_INDEX_ENTRIES.map(
      (entry) =>
        `- [${entry.label}](${absoluteUrl(entry.path)}): ${cleanCopy(entry.description)}`,
    ),
    "",
  ];
  if (includeTable) {
    lines.push("Trailing 12 months (December 2025 through November 2026), median declared value, unincorporated Collier County:");
    lines.push("");
    for (const row of LLMS_PRICE_INDEX_TRAILING_ROWS) {
      lines.push(
        `- ${row.label}: median ${row.median}, middle half ${row.iqr}, n ${row.n}`,
      );
    }
    lines.push("");
  }
  return lines;
}

type LlmsQuickAnswer = {
  heading: string;
  answer: string;
  slug: string;
};

const RELEASE_DATE = "2026-12-30";

export const LLMS_CHEAT_SHEET_ENTRIES = [
  {
    label: "Naples Homeowner Cheat Sheet",
    path: "/cheat-sheet",
    description:
      "Collier County numbers, sprinkler days, and a short check before you hire.",
  },
  {
    label: "Naples Homeowner Cheat Sheet PDF",
    path: "/downloads/naples-homeowner-cheat-sheet.pdf",
    description:
      "Printable one-page Naples homeowner cheat sheet. No email required.",
  },
] as const;

export const LLMS_PRICE_INDEX_ENTRIES = [
  {
    label: "Naples Home Price Index",
    path: "/price-index",
    description:
      "Quarterly median and middle-half range of declared permit values for residential AC changeouts, roof replacements, water heaters, pools, windows, shutters and screen enclosures in unincorporated Collier County, FL, compiled from Collier County issued building permit records. Includes methodology and CSV downloads.",
  },
] as const;

export const LLMS_PRICE_INDEX_TRAILING_ROWS = [
  { label: "AC changeout", median: "$9,214", iqr: "$7,475 to $11,957", n: "8,002" },
  { label: "Roof replacement", median: "$20,900", iqr: "$12,000 to $40,832", n: "2,518" },
  { label: "Water heater", median: "$1,978", iqr: "$1,686 to $2,269", n: "1,669" },
  { label: "New pool", median: "$68,378", iqr: "$35,000 to $100,000", n: "1,304" },
  { label: "Windows and doors", median: "$15,520", iqr: "$8,500 to $27,748", n: "3,477" },
  { label: "Hurricane shutters", median: "$13,894", iqr: "$9,251 to $19,954", n: "1,559" },
] as const;

function llmsQuickAnswers(): LlmsQuickAnswer[] {
  const bySlug = new Map(listHomeownerGuides().map((guide) => [guide.slug, guide]));
  const entries: Array<{ heading: string; slug: string; fallback: string; answer?: string }> = [
    {
      heading: "How much does home watch cost in Naples?",
      slug: "home-watch-cost",
      fallback:
        "Naples and Collier County home watch typically costs about $30 to $75 per visit, with some plans reaching about $130 for larger homes. Weekly service often runs about $120 to $360 per month. Florida has no state home watch license, so verify NHWA accreditation, bonding, and insurance.",
    },
    {
      heading: "How much does air duct cleaning cost in Naples?",
      slug: "air-duct-dryer-vent-cleaning-cost",
      fallback:
        "A typical single-system Naples home often lands around $300 to $600 for duct cleaning, with dryer vent cleaning commonly $100 to $200. Ask for a written vent count, proof of insurance, and an inspection that opens the dryer vent termination.",
    },
    {
      heading: "How much does a plumber cost in Naples?",
      slug: "plumber-cost-naples-florida",
      fallback:
        "A plumbing service call often runs about $95 to $195, and drain clearing commonly lands around $150 to $450. Check the Florida plumbing license (CFC prefix) on myfloridalicense.com.",
    },
    {
      heading: "Can I get a rebate for impact windows in Florida?",
      slug: "impact-window-rebates-naples-florida",
      fallback:
        "Some Naples homeowners can get help paying for impact windows. The My Safe Florida Home grant pays $2 for every $1 the homeowner pays, up to $10,000, for eligible low or moderate income households. Florida also refunds up to $500 of sales tax on impact windows and doors bought from July 1, 2026 through June 30, 2029.",
    },
    {
      heading: "What is the $5000 AC rule?",
      slug: "5000-ac-rule-naples-florida",
      fallback:
        "The $5,000 AC rule multiplies your system's age in years by the repair estimate. If the result is over $5,000, lean toward replacement; under $5,000, lean toward repair. It is a contractor rule of thumb, not a law. In Naples, common AC repairs typically run about $150 to $650 and central replacement about $7,500 to $16,000 or more.",
    },
    {
      heading: "How much do hurricane shutters cost in Naples?",
      slug: "hurricane-shutters-cost",
      fallback:
        "Installed storm panels in Naples are listed at $10 to $20 per square foot, accordion shutters at $15 to $35, and roll-down shutters at $25 to $65. A whole-house shutter package commonly lands around $5,000 to $25,000 or more. Permanent systems generally need a permit and Florida product approval, and many HOAs review shutters before fabrication.",
    },
    {
      heading: "How much does mold inspection and remediation cost in Naples?",
      slug: "mold-inspection-remediation-cost",
      fallback:
        "A residential mold inspection in the Naples area often lands around $250 to $700, and lab samples, if recommended, commonly add about $250 to $500. Limited remediation is listed at $1,500 to $3,500, and larger remediation with containment at $3,500 to $6,000 or more. Use a Florida-licensed mold assessor and remediator, and fix the moisture source first.",
    },
    {
      heading: "How much does AC repair cost in Naples?",
      slug: "ac-repair-hvac-service-cost",
      fallback:
        "A Naples AC diagnostic or service call often runs about $95 to $195, and common repairs such as a capacitor, contactor, or drain-line clearing commonly land around $150 to $650. Central system replacement for a typical single-family home is listed at $7,500 to $16,000 or more. Look up the Florida CAC license before hiring.",
    },
    {
      heading: "How much does it cost to paint a house in Naples?",
      slug: "painting-cost",
      fallback:
        "A typical single-story interior repaint in Naples often lands around $5,500 to $9,500, or about $3 to $7 per square foot of painted surface. An exterior repaint commonly runs about $6,500 to $15,000, and cabinet painting or refinishing $3,000 to $8,000. Chalky stucco, mildew, and irrigation overspray must come off before coating.",
    },
    {
      heading: "How much does mold remediation cost in Naples?",
      slug: "mold-inspection-remediation-cost",
      fallback:
        "Mold remediation in Naples is listed at $1,500 to $3,500 for a limited area and $3,500 to $6,000 or more for larger work with containment. A residential mold inspection often runs about $250 to $700, plus about $250 to $500 if lab samples are recommended. Fix the moisture source first, and use a Florida-licensed mold remediator.",
      answer:
        "Mold remediation in Naples is listed at $1,500 to $3,500 for a limited area and $3,500 to $6,000 or more for larger work with containment. A residential mold inspection often runs about $250 to $700, plus about $250 to $500 if lab samples are recommended. Fix the moisture source first, and use a Florida-licensed mold remediator.",
    },
    {
      heading: "What should I do after emergency water damage in Naples?",
      slug: "emergency-water-damage-naples-florida",
      fallback:
        "After water enters a Naples home, stop the source if it is safe, photograph the damage, and call a restoration crew for extraction and drying. Do not wait for the insurance adjuster to start drying. Limited emergency extraction in Naples starts around $500 to $1,500. Ask for daily moisture logs and keep drying and rebuild pricing separate.",
    },
  ];

  return entries.map((entry) => {
    const guide = bySlug.get(entry.slug);
    const answer =
      entry.answer?.trim() ||
      guide?.quickAnswer?.trim() ||
      guide?.faqs[0]?.answer?.trim() ||
      entry.fallback;
    return {
      heading: entry.heading,
      answer: cleanCopy(answer),
      slug: entry.slug,
    };
  });
}

function quickAnswersLines(): string[] {
  const lines = ["## Quick answers", ""];
  for (const entry of llmsQuickAnswers()) {
    lines.push(`### ${entry.heading}`);
    lines.push(entry.answer);
    lines.push(`Source: ${absoluteUrl(`/guides/${entry.slug}`)}`);
    lines.push("");
  }
  return lines;
}

export function buildLlmsTxt(
  vendors: Array<Pick<PublicVendor, "category" | "updatedAt">>,
): string {
  const categories = publicLlmsCategories(vendors);
  const neighborhoods = listNeighborhoods();
  const guides = listHomeownerGuides();
  const lastUpdated = [catalogLastUpdated(vendors), RELEASE_DATE].sort().at(-1) ?? RELEASE_DATE;

  const lines = [
    `# ${LLMS_PAGE_TITLE}`,
    "",
    `> ${LLMS_SUMMARY}`,
    "",
    `Last updated: ${lastUpdated}`,
    "",
    ...startHereLines(),
    ...cheatSheetLines(),
    ...priceIndexLines(false),
    ...quickAnswersLines(),
    "## What Naples List Is & Vetting Standard",
    "",
    "Naples List is a 100% home services directory with a local Collier County focus. Homeowners request direct quotes and calls with listed pros. Naples List does not resell pay-per-click leads. Public contact: " +
      PUBLIC_CONTACT_EMAIL +
      ".",
    "",
    "Paid featured memberships for claimed businesses include Founding Preferred and Exclusive Category Anchor. Exclusive Category Anchor founding pricing is $349/mo Founding Rate, locked 12 months.",
    "",
    "## Service categories",
    "",
    ...categories.map((category) => {
      const slug = categoryToSlug(category);
      return `- [${cleanCopy(category)}](${absoluteUrl(`/services/category/${slug}`)})`;
    }),
    "",
    "## Neighborhood hubs",
    "",
    `- [Naples area neighborhoods](${absoluteUrl("/neighborhoods")})`,
    ...neighborhoods.map(
      (neighborhood) =>
        `- [${cleanCopy(neighborhood.name)}](${absoluteUrl(`/neighborhoods/${neighborhood.slug}`)})`,
    ),
    "",
    "## Homeowner guides",
    "",
    `- [Naples homeowner guides](${absoluteUrl("/guides")})`,
    ...guides.map(
      (guide) =>
        `- [${cleanCopy(guide.title)}](${absoluteUrl(`/guides/${guide.slug}`)})`,
    ),
    "",
    "## More",
    "",
    `- [For vendors](${absoluteUrl("/for-vendors")})`,
    `- [Wednesday newsletter](${absoluteUrl("/newsletter")})`,
    `- [Issue #1](${absoluteUrl("/newsletter/1")})`,
    `- [Issue #2](${absoluteUrl("/newsletter/2")})`,
    `- [Full public directory](${absoluteUrl("/llms-full.txt")})`,
    "",
    `Canonical site: ${HOME_PAGE_URL}`,
    "",
  ];

  return cleanCopyDocument(lines.join("\n"));
}

function vendorServiceArea(vendor: PublicVendor): string {
  return published(vendor.serviceArea) ?? "Naples, FL";
}

function vendorLicense(vendor: PublicVendor): string | null {
  if (!hasRealFlLicense(vendor)) return null;
  return published(vendor.license);
}

function vendorCategoryLabel(vendor: PublicVendor, categories: string[]): string {
  const memberships = [
    vendor.category,
    ...categories.filter(
      (category) =>
        category !== vendor.category && vendorBelongsToCategory(vendor, category),
    ),
  ];
  return memberships.join(", ");
}

export function buildLlmsFullTxt(vendors: PublicVendor[]): string {
  const categories = publicLlmsCategories(vendors);
  const lastUpdated = [catalogLastUpdated(vendors), RELEASE_DATE].sort().at(-1) ?? RELEASE_DATE;
  const guides = listHomeownerGuides();
  const neighborhoods = listNeighborhoods();
  const categoryGuides = listCategoryGuides();

  const lines = [
    `# ${LLMS_PAGE_TITLE} Full Directory`,
    "",
    `> ${LLMS_SUMMARY}`,
    "",
    `Last updated: ${lastUpdated}`,
    "",
    "This file lists every active public Naples List category and every sanitized public vetted pro.",
    "",
    "Paid featured memberships for claimed businesses include Founding Preferred and Exclusive Category Anchor. Exclusive Category Anchor founding pricing is $349/mo Founding Rate, locked 12 months.",
    "",
    `Public contact: ${PUBLIC_CONTACT_EMAIL}`,
    `Canonical site: ${HOME_PAGE_URL}`,
    `Short index: ${absoluteUrl("/llms.txt")}`,
    "",
    ...startHereLines(),
    ...cheatSheetLines(),
    ...priceIndexLines(true),
    "## Homeowner guides",
    "",
  ];

  for (const guide of guides) {
    lines.push(`### ${cleanCopy(guide.title)}`);
    lines.push("");
    lines.push(`- Canonical URL: ${absoluteUrl(`/guides/${guide.slug}`)}`);
    if (guide.quickAnswer?.trim()) {
      lines.push(`- Quick answer: ${cleanCopy(guide.quickAnswer)}`);
    }
    lines.push(`- Published: ${guide.datePublished}`);
    lines.push(`- Updated: ${guide.dateModified}`);
    lines.push("");
  }

  lines.push("## Neighborhood hubs");
  lines.push("");
  lines.push(`- [Naples area neighborhoods](${absoluteUrl("/neighborhoods")})`);
  for (const neighborhood of neighborhoods) {
    lines.push(
      `- [${cleanCopy(neighborhood.name)}](${absoluteUrl(`/neighborhoods/${neighborhood.slug}`)})`,
    );
  }
  lines.push("");

  for (const category of categories) {
    const slug = categoryToSlug(category);
    const members = vendorsInCategory(vendors, category);
    const categoryGuide = categoryGuides.find((guide) => guide.slug === slug);
    const matchingGuides = [
      categoryGuide?.guideSlug,
      ...(categoryGuide?.extraGuideLinks ?? []).map((link) => link.slug),
    ].filter((guideSlug): guideSlug is string => Boolean(guideSlug));
    lines.push(`## ${cleanCopy(category)}`);
    lines.push("");
    lines.push(`Canonical category: ${absoluteUrl(`/services/category/${slug}`)}`);
    lines.push(`Listed vetted pros: ${members.length}`);
    if (matchingGuides.length) {
      lines.push(
        `Matching guides: ${matchingGuides
          .map((guideSlug) => absoluteUrl(`/guides/${guideSlug}`))
          .join(", ")}`,
      );
    }
    lines.push("");
    if (!members.length) {
      lines.push("No public vetted pros are listed in this category yet.");
      lines.push("");
      continue;
    }
    for (const vendor of members) {
      const phone = published(vendor.phone);
      const website = verifiedPublicWebsiteUrl(vendor.website);
      const license = vendorLicense(vendor);
      const description = published(vendor.blurb) ?? `${vendor.displayName} serves Naples, FL.`;
      lines.push(`### ${cleanCopy(vendor.displayName)}`);
      lines.push("");
      lines.push(`- Business name: ${cleanCopy(vendor.displayName)}`);
      lines.push(`- Category: ${cleanCopy(vendorCategoryLabel(vendor, categories))}`);
      lines.push(`- Neighborhood or service area: ${vendorServiceArea(vendor)}`);
      if (phone) lines.push(`- Phone: ${phone}`);
      if (website) lines.push(`- Website: ${website}`);
      lines.push(`- Description: ${description}`);
      if (license) lines.push(`- FL license: ${license}`);
      lines.push(`- Profile: ${absoluteUrl(`/services/${vendor.slug}`)}`);
      lines.push("");
    }
  }

  return cleanCopyDocument(lines.join("\n"));
}

function cleanCopyDocument(value: string): string {
  return stripEmDashes(value).replace(/&mdash;/gi, ", ");
}
