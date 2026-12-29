import { ENRICHED_VENDOR_BLURBS } from "@/lib/directory-upgrade";
import { formatPublicPhone } from "@/lib/phone-format";
import type { Vendor } from "@/lib/types";
import { resolvePublicPlacement } from "@/lib/vendor-placement";

export const MOBILE_DETAILING_CATEGORY = "Mobile Detailing & Ceramic Coating";
export const SPLIT_DETAILING_CATEGORY =
  "Luxury car mobile detailing / ceramic coating";

export type PublicVendor = Pick<
  Vendor,
  | "id"
  | "slug"
  | "name"
  | "displayName"
  | "category"
  | "services"
  | "website"
  | "phone"
  | "phoneHref"
  | "email"
  | "address"
  | "serviceArea"
  | "hours"
  | "founded"
  | "license"
  | "blurb"
  | "listingTier"
  | "preferred"
  | "claimed"
  | "verifiedLicense"
  | "licenseVerifiedAt"
  | "sealIssued"
  | "rating"
  | "reviewCount"
  | "updatedAt"
>;

const LICENSE_NUMBER =
  /\b(?:CAC|CFC|CMC|EC|ER|CGC|CBC|CRC|CPC|CCC|SCC|MRSA|MRSR|RG|RP|RB|RA|LCC|CUC|CF|JB)\s*#?\s*[A-Z]?\d{5,}\b/gi;
const LICENSE_NUMBER_TEST =
  /\b(?:CAC|CFC|CMC|EC|ER|CGC|CBC|CRC|CPC|CCC|SCC|MRSA|MRSR|RG|RP|RB|RA|LCC|CUC|CF|JB)\s*#?\s*[A-Z]?\d{5,}\b/i;

const LICENSE_DISQUALIFIER =
  /\b(?:no license|no number|not verified|not independently verified|could be)\b/i;

const SOURCE_MARKERS = [
  "sunbiz",
  "yahoo local",
  "allbiz",
  "aquatics connect",
  "localitybiz",
  "blue book",
  "bbb profile",
  "google business profile",
  "angi profile",
  "facebook lists",
  "per facebook",
  "company website",
  "website and sunbiz",
  "directory listing",
  "directory listings",
  "per directory listings",
  "assumed from card context",
  "not published",
  "no published service area",
  "not independently verified",
  "no license number",
  "no number found",
  "no license number shown or found",
  "active when last checked",
  "earlier address",
  "some directories list estero",
  "van shows",
  "read from zoomed photo",
  "confirms the truck",
  "corporation filed",
  "llc filed",
  "naples not specifically listed",
  "dbpr",
  "buildzoom",
  "bisprofiles",
  "franchise website",
  "about page",
  "van and website",
  "reviews mention",
  "no formal service area",
  "entity filed",
  "registered name spells",
  "legal entity not confirmed",
  "franchisee entity not confirmed",
  "successor entity not identified",
  "website footer",
  "angi lists",
  "angi reviews",
];

const SLUG_OVERRIDES: Record<
  string,
  Partial<
    Pick<
      Vendor,
      | "name"
      | "displayName"
      | "blurb"
      | "services"
      | "address"
      | "serviceArea"
      | "hours"
      | "founded"
      | "license"
      | "category"
    >
  >
> = {
  "vicky-cleaning": {
    name: "Vicky Cleaning",
    services: [
      "Residential Cleaning",
      "House Cleaning",
      "Maid Service",
    ],
    blurb:
      "A Naples residential cleaning company on College Park Circle, with reviews describing house cleaning for local homes, vacation homes, and rentals between guests. Listings also tie the business to handyman services.",
    address: "6475 College Park Cir, Naples, FL 34113",
    serviceArea: "Naples, FL",
    hours: "Open 24 hours",
  },
  "jackrabbit-air-conditioning": {
    name: "JackRabbit Air Conditioning",
    blurb:
      "A Florida HVAC and plumbing company with a Fort Myers office, offering AC repair, installs, and maintenance across Central and Southwest Florida.",
    serviceArea: "Central and Southwest Florida",
  },
  "maritime-shine-detailing": {
    category: MOBILE_DETAILING_CATEGORY,
    blurb:
      "A husband-and-wife mobile marine detailing company based in Naples, working dockside across Southwest Florida. Services include marine ceramic coating, oxidation removal, teak restoration, and auto detailing.",
  },
  "mejia-tree-services": {
    name: "Mejia Tree Services",
    serviceArea: "Naples, FL",
    license: null,
  },
  "hansen-painting-hansen-painting-inc": {
    name: "Hansen Painting Inc.",
    displayName: "Hansen Painting Inc.",
    license: null,
  },
  stoneexpress: {
    license: null,
  },
  "outdoor-lighting-perspectives-olp-naples": {
    name: "Outdoor Lighting Perspectives of Naples",
    founded: "Serving Naples for more than 20 years",
    license: null,
  },
  "master-bath-remodeling": {
    name: "Master Bath Remodeling",
    founded: "15+ years of experience",
    license: null,
  },
  "south-point-pool": {
    serviceArea: "Naples and Marco Island",
  },
  "cordova-cleaning-services": {
    founded: "Serving Southwest Florida since 2002",
  },
  "nassau-pools-inc": {
    blurb:
      "A Naples pool service company on J and C Blvd handling pool service, maintenance, repair, and cleaning for local homeowners. It holds an active Florida certified pool and spa contractor license.",
    founded: "Since 1962",
  },
  "a1-services-construction-and-renovation": {
    blurb:
      "A Naples general contractor serving residential and commercial clients across Southwest Florida. Work includes kitchen and bath renovations, room additions, cabinetry, countertops, flooring, tile, and office buildouts.",
    founded: "24 years of experience",
    serviceArea: "Southwest Florida",
  },
  "bastos-pavers": {
    address: "Showroom: 3251 Old Metro Pkwy, Fort Myers, FL 33916",
    founded: "Founded 2001",
    license: null,
  },
  "grace-electric-of-swfl": {
    serviceArea: "Southwest Florida, including Bonita Springs",
    founded: "Since 2018",
  },
  "catalyst-air-conditioning": {
    name: "Catalyst Air Conditioning and Plumbing LLC",
    founded: "23+ years of team experience",
    blurb:
      "Southwest Florida HVAC and plumbing contractor serving Naples and Collier, Lee, and Charlotte counties, handling central AC replacements, ductless mini-splits, emergency repairs, indoor air quality, and full residential plumbing with straightforward pricing.",
  },
  "patricks-remodeling-and-more-llc-p-r-a-m": {
    serviceArea: "Lee County and Naples",
    founded: "Since 2022",
    address: "Fort Myers, FL 33907",
  },
  "nbs-painting-services": {
    name: "NBS Painting Services",
    blurb:
      "A Fort Myers painting company serving residential and commercial clients in Naples, Bonita Springs, Estero, and Sanibel. Services include interior and exterior painting, door painting, drywall, and handyman repairs.",
    founded: "Since 2022",
  },
  "mr-handyman-naples-neighborly-franchise": {
    name: "Mr. Handyman of Naples",
  },
};

function hasSourceMarker(value: string): boolean {
  const lower = value.toLowerCase();
  return SOURCE_MARKERS.some((marker) => lower.includes(marker));
}

export function stripEmDashes(value: string): string {
  return value.replace(/\s*—\s*/g, ", ").replace(/—/g, ", ");
}

/** Public copy must not publish star ratings or review counts. */
export function stripPublicRatingCopy(value: string): string {
  return collapseWhitespace(
    value
      .replace(
        /,?\s*rated\s+\d(?:\.\d+)?\s+stars(?:\s+across\s+\d+\s+Google reviews|\s+on Google)?\.?/gi,
        ".",
      )
      .replace(/\b\d(?:\.\d+)?\s+stars?\b/gi, "")
      .replace(/\b\d+\s+Google reviews\b/gi, "")
      .replace(/\.\s*\./g, "."),
  );
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\s+,/g, ",").replace(/,+/g, ",").trim();
}

function stripParentheticalNotes(value: string): string {
  return value.replace(/\(([^)]*)\)/g, (full, inner: string) => {
    if (hasSourceMarker(inner) || /not confirmed|not verified|directory|listing|sunbiz|profile/i.test(inner)) {
      return "";
    }
    return full;
  });
}

function stripInlineNotes(value: string): string {
  return value
    .replace(/;?\s*some directories list Estero,?\s*FL\s*\d{5}/gi, "")
    .replace(/\.?\s*Earlier address:[^.]*\.?/gi, "")
    .replace(/\.?\s*Naples not specifically listed on homepage\.?/gi, "")
    .replace(/\bSunbiz principal address:\s*/gi, "")
    .replace(/\bFort Myers office:\s*/gi, "")
    .replace(/\s*;\s*mailing PO Box[^,]*,[^,]*,\s*FL\s*\d{5}/gi, "")
    .replace(/\s*\(as of \d{4}-\d{2}-\d{2}\)/gi, "")
    .replace(/,?\s*renamed [^()]+/gi, "")
    .replace(/;?\s*legal entity not confirmed/gi, "")
    .replace(/\s*,?\s*['']s ['']3251 Old Me\.\.\.[''] is Old Metro Pkwy/gi, "")
    .replace(/\s*—\s*confirms the truck's[^.]*\.?/gi, "")
    .replace(/\s*confirms the truck's[^.]*\.?/gi, "")
    .replace(/\bVan says serving SWFL since (\d{4});?\s*/gi, "Serving Southwest Florida since $1")
    .replace(/\bVan says[^.]*\.?/gi, "")
    .replace(/\bWebsite claims\s*/gi, "")
    .replace(/\bWebsite says\s*/gi, "")
    .replace(/\bSays call anytime,?\s*/gi, "Call anytime, ")
    .replace(/;?\s*office hours not listed/gi, "")
    .replace(/\bListed as\s+/gi, "")
    .replace(/\bcorporation filed \d{4}/gi, "")
    .replace(/\bLLC filed \d{4}/gi, "")
    .replace(/\bIncorporated \d{4}/gi, "")
    .replace(/\bentity filed\b/gi, "")
    .replace(/\bSunbiz and directories\b/gi, "")
    .replace(/\bSunbiz and DBPR\b/gi, "")
    .replace(/\bwebsite and Sunbiz filing\b/gi, "")
    .replace(/\bcompany About page\b/gi, "")
    .replace(/\bBlue Book listing since \d{4};?\s*/gi, "")
    .replace(/\bLLC number suggests \d{4} filing\b/gi, "")
    .replace(/\bAngi lists \d+ years of experience\b/gi, "")
    .replace(/\bAngi profile\b/gi, "")
    .replace(/\bper Facebook\b/gi, "")
    .replace(/\bFacebook lists [^,)]+/gi, "")
    .replace(/\bBuildZoom lists\s*/gi, "")
    .replace(/,?\s*active when last checked(?:\s*\([^)]*\))?/gi, "")
    .replace(/\bDBPR:\s*/gi, "")
    .replace(/\bheld by [^;]+;?\s*/gi, "")
    .replace(/\bCurrent, Active;?\s*/gi, "")
    .replace(/\bexpires \d{2}\/\d{2}\/\d{4}\.?/gi, "")
    .replace(/\bVan shows[^.]*\.?/gi, "")
    .replace(/\bread from zoomed photo\b/gi, "")
    .replace(/\bNot independently verified with DBPR\.?/gi, "")
    .replace(/\bnot independently verified with DBPR\.?/gi, "")
    .replace(/\bno license number(?: shown or)? found\b/gi, "")
    .replace(/\bno number found\b/gi, "")
    .replace(/\bWebsite states[^.]*\.?/gi, "")
    .replace(/\bCard says[^.]*\.?/gi, "")
    .replace(/\bFully Licensed & Insured\b/gi, "")
    .replace(/\bLicensed & [Ii]nsured\b/gi, "");
}

function tidyField(value: string | null | undefined): string | null {
  if (value == null) return null;
  let next = stripEmDashes(value);
  next = stripParentheticalNotes(next);
  next = stripInlineNotes(next);
  next = next
    .replace(/\s*[;,:]\s*$/g, "")
    .replace(/^\s*[;,:]\s*/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+\./g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+,/g, ",")
    .trim();
  if (!next || /^not published$/i.test(next) || hasSourceMarker(next)) {
    const cleaned = collapseWhitespace(
      next
        .replace(/\([^)]*\)/g, "")
        .replace(new RegExp(SOURCE_MARKERS.join("|"), "gi"), "")
        .replace(/[()]/g, ""),
    );
    if (!cleaned || /^not published$/i.test(cleaned) || hasSourceMarker(cleaned)) {
      return cleaned && !hasSourceMarker(cleaned) && cleaned.length > 2 ? cleaned : null;
    }
    return cleaned;
  }
  return next;
}

function cleanName(vendor: Vendor): string {
  const override = SLUG_OVERRIDES[vendor.slug]?.name;
  if (override) return override;
  const cleaned = tidyField(vendor.name) ?? vendor.displayName;
  if (
    /possibly|not confirmed|not identified|directory listing|sunbiz|no sunbiz/i.test(
      vendor.name,
    ) ||
    cleaned !== vendor.displayName && /llc|inc|corp/i.test(cleaned) === false && cleaned.length > 80
  ) {
    return vendor.displayName;
  }
  if (/possibly|not confirmed as the same/i.test(cleaned)) {
    return vendor.displayName;
  }
  return cleaned || vendor.displayName;
}

function cleanLicense(license: string | null | undefined, slug: string): string | null {
  if (SLUG_OVERRIDES[slug] && "license" in SLUG_OVERRIDES[slug]!) {
    return SLUG_OVERRIDES[slug]!.license ?? null;
  }
  if (!license?.trim()) return null;
  if (LICENSE_DISQUALIFIER.test(license) && !LICENSE_NUMBER_TEST.test(license)) {
    return null;
  }
  if (
    /not independently verified|no license number|no number found|no license number shown/i.test(
      license,
    )
  ) {
    return null;
  }
  const matches = license.match(LICENSE_NUMBER) ?? [];
  const unique = [...new Set(matches.map((item) => item.replace(/[#\s]/g, "").toUpperCase()))];
  if (!unique.length) return null;
  if (/could be/i.test(license) && unique.length > 1) {
    return unique.filter((item) => !item.startsWith("LCC")).join(", ") || unique[0]!;
  }
  return unique.join(", ");
}

export function hasRealFlLicense(
  vendor: Pick<Vendor, "license"> | string | null | undefined,
): boolean {
  const license = typeof vendor === "string" || vendor == null ? vendor : vendor.license;
  if (!license?.trim()) return false;
  if (LICENSE_DISQUALIFIER.test(license)) return false;
  return LICENSE_NUMBER_TEST.test(license);
}

function cleanServices(vendor: Vendor): string[] {
  const override = SLUG_OVERRIDES[vendor.slug]?.services;
  if (override) return [...override];
  return vendor.services
    .map((service) => tidyField(service) ?? "")
    .map((service) => service.replace(/\s*\([^)]*\)\s*/g, " ").trim())
    .filter(Boolean);
}

function cleanBlurb(vendor: Vendor): string {
  const enriched = ENRICHED_VENDOR_BLURBS[vendor.slug];
  if (enriched) return stripPublicRatingCopy(stripEmDashes(enriched));
  const override = SLUG_OVERRIDES[vendor.slug]?.blurb;
  if (override) return stripPublicRatingCopy(stripEmDashes(override));
  let blurb = vendor.blurb ?? "";
  blurb = blurb
    .replace(
      /\s*Public reviews are mixed, so ask for references and proof of insurance before booking\.?/gi,
      "",
    )
    .replace(/\s*Public reviews are mixed\.?/gi, "")
    .replace(/,?\s*and recent public reviews are mixed to poor\.?/gi, "")
    .replace(/\s*recent public reviews are mixed to poor\.?/gi, "")
    .replace(/\s*with strong Angi reviews and an active state contractor license\.?/gi, ".")
    .replace(
      /\s*identified by Demand Radar as a sweet-spot prospect(?:\s*\([^)]*\))?\.?/gi,
      "",
    )
    .replace(/\s*Demand Radar[^.]*\.?/gi, "");
  if (/sweet-spot prospect|Demand Radar/i.test(vendor.blurb)) {
    return `${vendor.displayName} provides ${normalizeCategory(vendor.category)} in Naples, FL.`;
  }
  const cleaned = tidyField(blurb) ?? `${vendor.displayName} serves Naples, FL.`;
  return stripPublicRatingCopy(stripEmDashes(cleaned));
}

export function normalizeCategory(category: string): string {
  const trimmed = category.trim();
  if (
    trimmed.toLowerCase() === SPLIT_DETAILING_CATEGORY.toLowerCase() ||
    trimmed.toLowerCase() === "luxury car mobile detailing / ceramic coating"
  ) {
    return MOBILE_DETAILING_CATEGORY;
  }
  return trimmed;
}

function cleanOptional(
  value: string | null | undefined,
  fallback: string | null = null,
): string | null {
  const cleaned = tidyField(value);
  if (!cleaned) return fallback;
  if (/^naples$/i.test(cleaned)) return "Naples, FL";
  return cleaned;
}

export function normalizeVendorRecord(vendor: Vendor): Vendor {
  const override = SLUG_OVERRIDES[vendor.slug] ?? {};
  const category = normalizeCategory(override.category ?? vendor.category);
  const license = cleanLicense(
    override.license !== undefined ? override.license : vendor.license,
    vendor.slug,
  );
  const verifiedLicense =
    vendor.studioLicenseChecked === true || hasRealFlLicense(license);
  // SLUG_OVERRIDES win over Blob-stored name/displayName so seed corrections
  // still apply when ops/napleslist-state.json holds a stale label.
  const displayNameRaw = override.displayName ?? vendor.displayName;
  const displayName =
    stripEmDashes(displayNameRaw).trim() || displayNameRaw;
  const nameRaw =
    override.name !== undefined
      ? override.name
      : cleanName({ ...vendor, displayName });
  const name = stripEmDashes(nameRaw).trim() || displayName;
  const next: Vendor = {
    ...vendor,
    name,
    displayName,
    category,
    services:
      vendor.slug === "maritime-shine-detailing"
        ? [...vendor.services]
        : cleanServices(vendor),
    address:
      override.address !== undefined
        ? override.address
        : cleanOptional(vendor.address),
    serviceArea:
      override.serviceArea !== undefined
        ? override.serviceArea
        : cleanOptional(vendor.serviceArea, "Naples, FL"),
    hours:
      override.hours !== undefined ? override.hours : cleanOptional(vendor.hours),
    founded:
      override.founded !== undefined
        ? override.founded
        : cleanOptional(vendor.founded),
    license,
    blurb: cleanBlurb({ ...vendor, displayName, category }),
    verifiedLicense,
    licenseVerifiedAt:
      vendor.licenseVerifiedAt && /^\d{4}-\d{2}-\d{2}/.test(vendor.licenseVerifiedAt)
        ? vendor.licenseVerifiedAt.slice(0, 10)
        : verifiedLicense && vendor.studioLicenseChecked
          ? vendor.updatedAt && /^\d{4}-\d{2}-\d{2}/.test(vendor.updatedAt)
            ? vendor.updatedAt.slice(0, 10)
            : null
          : vendor.licenseVerifiedAt ?? null,
    doNotContact: vendor.doNotContact === true,
    decisionMakerName: vendor.decisionMakerName?.trim() || null,
    decisionMakerTitle: vendor.decisionMakerTitle?.trim() || null,
    decisionMakerEmail: vendor.decisionMakerEmail?.trim() || null,
    decisionMakerPhone: vendor.decisionMakerPhone?.trim() || null,
    updatedAt:
      vendor.updatedAt && /^\d{4}-\d{2}-\d{2}/.test(vendor.updatedAt)
        ? vendor.updatedAt.slice(0, 10)
        : "2026-12-28",
  };
  if (vendor.slug === "maritime-shine-detailing") {
    next.services = [...vendor.services];
    next.category = MOBILE_DETAILING_CATEGORY;
  }
  next.blurb = stripEmDashes(next.blurb);
  next.name = stripEmDashes(next.name);
  next.displayName = stripEmDashes(next.displayName);
  return next;
}

export function sanitizePublicVendor(vendor: Vendor): PublicVendor {
  const normalized = normalizeVendorRecord(vendor);
  const publicName =
    /possibly|not confirmed|sunbiz|directory listing|demand radar/i.test(
      vendor.name,
    ) || normalized.name !== normalized.displayName
      ? normalized.displayName
      : normalized.name;
  const placed = resolvePublicPlacement(normalized);
  return {
    id: normalized.id,
    slug: normalized.slug,
    name: publicName,
    displayName: normalized.displayName,
    category: normalized.category,
    services: normalized.services.map((service) =>
      service.toLowerCase() === SPLIT_DETAILING_CATEGORY.toLowerCase()
        ? "Luxury mobile detailing and ceramic coating"
        : service,
    ),
    website: normalized.website,
    phone: formatPublicPhone(normalized.phone) || normalized.phone,
    phoneHref: normalized.phoneHref,
    email: normalized.email,
    address: normalized.address,
    serviceArea: normalized.serviceArea,
    hours: normalized.hours,
    founded: normalized.founded,
    license: hasRealFlLicense(normalized) ? normalized.license : null,
    blurb: stripPublicRatingCopy(normalized.blurb),
    listingTier: placed.listingTier,
    preferred: placed.preferred,
    claimed: normalized.claimed,
    verifiedLicense: hasRealFlLicense(normalized),
    licenseVerifiedAt: normalized.licenseVerifiedAt ?? null,
    sealIssued: normalized.sealIssued === true,
    rating: null,
    reviewCount: null,
    updatedAt: normalized.updatedAt,
  };
}

export function vendorsChanged(before: Vendor[], after: Vendor[]): boolean {
  return JSON.stringify(before) !== JSON.stringify(after);
}

export function publicFieldHasResearchNotes(vendor: PublicVendor | Vendor): boolean {
  const blob = [
    vendor.name,
    vendor.displayName,
    vendor.blurb,
    vendor.address ?? "",
    vendor.hours ?? "",
    vendor.founded ?? "",
    vendor.serviceArea ?? "",
    vendor.license ?? "",
    vendor.category,
    ...vendor.services,
  ]
    .join(" ")
    .toLowerCase();
  return (
    SOURCE_MARKERS.some((marker) => blob.includes(marker)) ||
    /demand radar|sweet-spot prospect|public reviews are mixed|mixed to poor|possibly mejia|luxury car mobile detailing/i.test(
      blob,
    )
  );
}
