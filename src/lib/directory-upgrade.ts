import type { Vendor } from "@/lib/types";

export const VERIFIED_PLUMBER_SLUGS = [
  "coastal-plumbing-mechanical-corporation",
  "charlies-angels-plumbing",
  "bob-hill-plumbing",
  "r-acres-plumbing-co-llc",
  "hancock-plumbing",
  "aztec-plumbing-drains",
] as const;

export const DIRECTORY_UPGRADE_VENDOR_SLUGS = [
  ...VERIFIED_PLUMBER_SLUGS,
  "cruz-drywall-stucco-corp",
] as const;

export const FLAGGED_PHONE_UPDATES: Record<
  string,
  { phone: string; phoneHref: string }
> = {
  "conditioned-air": {
    phone: "239-643-2445",
    phoneHref: "tel:+12396432445",
  },
  "outdoor-lighting-perspectives-olp-naples": {
    phone: "(239) 970-9554",
    phoneHref: "tel:+12399709554",
  },
  "mr-handyman-naples-neighborly-franchise": {
    phone: "(239) 467-4331",
    phoneHref: "tel:+12394674331",
  },
  "jackrabbit-air-conditioning": {
    phone: "844-843-7222",
    phoneHref: "tel:+18448437222",
  },
};

export const ENRICHED_VENDOR_BLURBS: Record<string, string> = {
  "absolute-air-duct-cleaning":
    "A Fort Myers company handling air duct and dryer vent cleaning for homes in Naples and Fort Myers. Its listed duct service includes a camera inspection, airflow check, and attic insulation check.",
  "aim-to-please-landscapes":
    "A full-service Naples landscape and tree company serving homes and businesses from Marco Island to Sanibel and Captiva. Work includes landscape design, maintenance, irrigation, tree care, and retaining walls.",
  "soaknomore-water-damage-repair-naples":
    "A downtown Naples company on 13th Ave S handling water damage repair and mold remediation. Customer reviews describe storm leak repairs, water extraction and drying, ceiling repairs, and bathroom mold cleanup.",
  "garcia-mobile-detailing":
    "A mobile van detailing service based in Naples that serves Naples and Marco Island, bringing car detailing to the customer's home. The company describes its work as using professional-grade detailing products.",
  "nathan-manzelli-painting-llc":
    "Interior and exterior home painting in Naples, Marco Island, Bonita Springs, and surrounding areas. Owner Nathan Manzelli says he is on site for every project and consults with clients on colors and textures.",
  "vicky-cleaning":
    "A Naples residential cleaning company on College Park Circle, with reviews describing house cleaning for local homes, vacation homes, and rentals between guests. Listings also tie the business to handyman services.",
  "m-g-construction-swf-inc":
    "A Naples home maintenance company on 2nd Ave SE handling handyman jobs, home maintenance, and flooring work. The company was incorporated in Florida in March 2023 and serves homeowners in the Naples area.",
  "naples-air-duct-cleaning-pros":
    "An air duct and dryer vent cleaning service listed at 91 9th St S in downtown Naples. Directory listings show the business as open 24 hours for Naples homeowners who need duct or dryer vent cleaning.",
  "911-restoration-of-naples":
    "24/7 water damage restoration, mold remediation, fire and smoke cleanup, and sewage cleanup for Naples homes and businesses. Its IICRC-certified team also serves North Naples, Marco Island, Golden Gate, and Lely Resort.",
  "nassau-pools-inc":
    "A Naples pool service company on J and C Blvd handling pool service, maintenance, repair, and cleaning for local homeowners. It holds an active Florida certified pool and spa contractor license.",
  "a1-services-construction-and-renovation":
    "A Naples general contractor serving residential and commercial clients across Southwest Florida. Work includes kitchen and bath renovations, room additions, cabinetry, countertops, flooring, tile, and office buildouts.",
  "love-s-landscape":
    "A licensed and insured landscape company on Livingston Road in Naples, serving greater Naples and Collier County. It handles landscape design and installation, landscape maintenance, and pavers and retaining walls.",
  "clearair-solutions":
    "A Naples company offering air duct cleaning, dryer vent cleaning, and chimney cleaning, and it says it is available 24/7 to schedule. Its cleaning targets dust, allergens, mold, and lint buildup.",
  "south-point-pool":
    "A family owned Naples pool company on Progress Ave, established in 2003, serving Naples and Marco Island. It offers weekly maintenance, renovations, and repairs covering leak detection, pumps, filters, and salt systems.",
  "maritime-shine-detailing":
    "A husband-and-wife mobile marine detailing company based in Naples, working dockside across Southwest Florida. Services include marine ceramic coating, oxidation removal, wet and dry sanding, teak restoration, surface correction, and auto and interior detailing.",
  "naples-windows":
    "Replacement impact windows and patio doors for homes in Naples and Marco Island, with brands such as PGT and JELD-WEN. A licensed Florida certified building contractor, it handles the permit and final inspection.",
  "nbs-painting-services":
    "A Fort Myers painting company serving residential and commercial clients in Naples, Bonita Springs, Estero, and Sanibel. Services include interior and exterior painting, door painting, drywall, and handyman repairs.",
  "patricks-remodeling-and-more-llc-p-r-a-m":
    "A Fort Myers remodeling company that serves Lee County and the Naples area. Its listed work includes remodeling, drywall, carpentry, painting, and building maintenance for residential properties.",
  "architectural-design-shutters":
    "A Naples shutter and window covering business, known as AD Shutters, offering custom interior and exterior shutters, storm protection, blinds, shades, and awnings. It also offers motorized shutter and shade controls.",
};

const GARCIA_UNRELATED_DOMAIN = "garciamobiledetail.com";

function listingDefaults(
  vendor: Omit<
    Vendor,
    | "listingTier"
    | "preferred"
    | "claimed"
    | "pipelineStage"
    | "mrr"
    | "email"
  > &
    Partial<Vendor>,
): Vendor {
  return {
    email: null,
    listingTier: "basic",
    preferred: false,
    claimed: false,
    pipelineStage: "researched",
    mrr: 0,
    ...vendor,
  };
}

export const DIRECTORY_UPGRADE_VENDORS: Vendor[] = [
  listingDefaults({
    id: "v-plumb-coastal-plumbing-mechanical-corporation",
    slug: "coastal-plumbing-mechanical-corporation",
    name: "Coastal Plumbing & Mechanical Corporation",
    displayName: "Coastal Plumbing & Mechanical Corporation",
    category: "Plumbing",
    services: [
      "Residential Plumbing",
      "Commercial Plumbing",
      "Remodels",
      "24-Hour Emergency Service",
    ],
    website: "https://coastalplumbing.com/",
    phone: "239-643-3278",
    phoneHref: "tel:+12396433278",
    address: "950 Commercial Blvd, Naples, FL 34104",
    serviceArea: "Collier, Lee, and Charlotte counties",
    hours: "24-hour emergency service",
    founded: "Since 1984",
    license: "CFC1428902",
    blurb:
      "Naples plumbing contractor at 950 Commercial Blvd, serving Collier, Lee, and Charlotte counties since 1984. Handles residential and commercial plumbing, remodels, and 24-hour emergency service.",
    verifiedLicense: true,
  }),
  listingDefaults({
    id: "v-plumb-charlies-angels-plumbing",
    slug: "charlies-angels-plumbing",
    name: "Charlie's Angels Plumbing",
    displayName: "Charlie's Angels Plumbing",
    category: "Plumbing",
    services: [
      "Water Heater Repair",
      "Water Heater Replacement",
      "House and Condo Repiping",
      "Drain Clearing",
      "Drain Camera Service",
    ],
    website: "https://www.charliesangelsplumbing.com/",
    phone: "(239) 434-7586",
    phoneHref: "tel:+12394347586",
    address: "739 Hadley Place West, Naples, FL 34104",
    serviceArea: "Naples and nearby areas",
    hours: null,
    founded: "Since 1978",
    license: "CFC1430132",
    blurb:
      "Family-owned Naples plumbing company serving Naples and nearby areas since 1978. Handles water heater repair and replacement, house and condo repiping, drain clearing, and drain camera service.",
    verifiedLicense: true,
  }),
  listingDefaults({
    id: "v-plumb-bob-hill-plumbing",
    slug: "bob-hill-plumbing",
    name: "Bob Hill Plumbing",
    displayName: "Bob Hill Plumbing",
    category: "Plumbing",
    services: [
      "Water Heater Repair",
      "Water Heater Installation",
      "Faucet Repair",
      "Toilet Repair",
      "Water Filtration",
    ],
    website: "https://bobhillplumbing.com/",
    phone: "(239) 262-6119",
    phoneHref: "tel:+12392626119",
    address: "985 1st Ave S, Naples, FL 34102",
    serviceArea: "Naples and Collier County",
    hours: null,
    founded: "Since 1951",
    license: null,
    blurb:
      "Naples plumbing company at 985 1st Ave S, serving Naples and Collier County homes and businesses since 1951. Handles water heater repair and installation, faucet and toilet repair, and water filtration.",
    verifiedLicense: false,
  }),
  listingDefaults({
    id: "v-plumb-r-acres-plumbing-co-llc",
    slug: "r-acres-plumbing-co-llc",
    name: "R Acres Plumbing Co LLC",
    displayName: "R Acres Plumbing Co LLC",
    category: "Plumbing",
    services: [
      "Leak Detection",
      "Whole-Home Repiping",
      "Water Heaters",
      "Drain Cleaning",
      "24/7 Emergency Service",
    ],
    website: "https://www.acresplumbing.com/",
    phone: "(239) 598-0800",
    phoneHref: "tel:+12395980800",
    address: "5701 Houchin St, Naples, FL 34109",
    serviceArea: "Collier and Lee counties",
    hours: "24/7 emergency service",
    founded: "Since 1974",
    license: "CFC1425770",
    blurb:
      "Family-owned Naples plumbing company at 5701 Houchin St, serving Collier and Lee counties since 1974. Offers leak detection, whole-home repiping, water heaters, drain cleaning, and 24/7 emergency service.",
    verifiedLicense: true,
  }),
  listingDefaults({
    id: "v-plumb-hancock-plumbing",
    slug: "hancock-plumbing",
    name: "Hancock Plumbing",
    displayName: "Hancock Plumbing",
    category: "Plumbing",
    services: ["Service Plumbing", "Repair Plumbing", "Remodel Plumbing"],
    website: "https://hancockplumbing.com/",
    phone: "239-352-1853",
    phoneHref: "tel:+12393521853",
    address: "4573 Exchange Avenue, Naples, Florida 34104, United States",
    serviceArea: "Naples, Marco Island, Bonita Springs, and Fort Myers",
    hours: null,
    founded: "20+ years",
    license: null,
    blurb:
      "Naples plumbing contractor at 4573 Exchange Avenue, serving Naples, Marco Island, Bonita Springs, and Fort Myers for 20+ years. Handles service, repair, and remodel plumbing across Collier County.",
    verifiedLicense: false,
  }),
  listingDefaults({
    id: "v-plumb-aztec-plumbing-drains",
    slug: "aztec-plumbing-drains",
    name: "Aztec Plumbing & Drains",
    displayName: "Aztec Plumbing & Drains",
    category: "Plumbing",
    services: [
      "24/7 Emergency Repairs",
      "Drain Cleaning",
      "Leak Detection",
      "Water Heater Service",
      "Repiping",
    ],
    website: "https://www.aztecplumbing.net/service-area/naples-fl/",
    phone: "(239) 309-1373",
    phoneHref: "tel:+12393091373",
    address: "5700 Taylor Rd #A-3, Naples, FL 34109",
    serviceArea: "Naples and Collier County",
    hours: "24/7 emergency repairs",
    founded: null,
    license: null,
    blurb:
      "Naples plumbing company offering 24/7 emergency repairs, drain cleaning, leak detection, water heater service, and repiping across Collier County. Works regularly with single-family homes, condos, and Naples HOAs.",
    verifiedLicense: false,
  }),
  listingDefaults({
    id: "v-cruz-drywall-stucco-corp",
    slug: "cruz-drywall-stucco-corp",
    name: "Cruz Drywall Stucco Corp.",
    displayName: "Cruz Drywall Stucco Corp.",
    category: "Handyman",
    services: [
      "Exterior Stucco Repair",
      "Level 5 Drywall Finishing",
      "Interior Trim Work",
      "Painting",
      "General Home Repairs",
    ],
    website: null,
    phone: "(239) 290-1661",
    phoneHref: "tel:+12392901661",
    address: "18165 Matanzas Rd, San Carlos, FL 33967",
    serviceArea: "Naples and Collier County",
    hours: null,
    founded: null,
    license: null,
    blurb:
      "Family-owned Southwest Florida contractor handling exterior stucco repair, Level 5 drywall finishing, interior trim work, painting, and general home repairs across Naples and Collier County. Known locally for fair pricing and reliable residential work.",
    verifiedLicense: false,
  }),
];

function stripUnrelatedGarciaDomain(value: string | null | undefined): string | null {
  if (!value) return value ?? null;
  return value.toLowerCase().includes(GARCIA_UNRELATED_DOMAIN) ? null : value;
}

function patchVendor(vendor: Vendor): Vendor {
  let next = { ...vendor };
  const phoneUpdate = FLAGGED_PHONE_UPDATES[next.slug];
  if (phoneUpdate) {
    next.phone = phoneUpdate.phone;
    next.phoneHref = phoneUpdate.phoneHref;
  }
  const blurb = ENRICHED_VENDOR_BLURBS[next.slug];
  if (blurb) next.blurb = blurb;
  if (next.slug === "absolute-air-duct-cleaning") {
    next = {
      ...next,
      category: "Air Duct & Dryer Vent Cleaning",
      services: ["Air Duct Cleaning", "Dryer Vent Cleaning"],
      phone: "(239) 688-3700",
      phoneHref: "tel:+12396883700",
      address: "505 Soleado Way, Fort Myers, FL 33966",
      serviceArea: "Naples and Collier County",
      hours: null,
      blurb: ENRICHED_VENDOR_BLURBS["absolute-air-duct-cleaning"]!,
      preferred: false,
      claimed: false,
      listingTier: "basic",
    };
  }
  if (next.slug === "garcia-mobile-detailing") {
    next.website = stripUnrelatedGarciaDomain(next.website);
    next.email = stripUnrelatedGarciaDomain(next.email);
  }
  return next;
}

export function applyDirectoryCatalogUpgrade(vendors: Vendor[]): Vendor[] {
  const patched = vendors.map(patchVendor);
  const seen = new Set(patched.map((vendor) => vendor.slug));
  for (const vendor of DIRECTORY_UPGRADE_VENDORS) {
    if (seen.has(vendor.slug)) continue;
    patched.push({ ...vendor });
    seen.add(vendor.slug);
  }
  return patched;
}

export function directoryUpgradeCopy(): string {
  return [
    ...Object.values(ENRICHED_VENDOR_BLURBS),
    ...Object.values(FLAGGED_PHONE_UPDATES).flatMap((item) => [item.phone, item.phoneHref]),
    ...DIRECTORY_UPGRADE_VENDORS.flatMap((vendor) => [
      vendor.displayName,
      vendor.blurb,
      vendor.phone ?? "",
      vendor.address ?? "",
      vendor.website ?? "",
    ]),
  ].join("\n");
}
