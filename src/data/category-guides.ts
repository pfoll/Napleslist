export type CategoryGuideFaq = {
  question: string;
  answer: string;
};

export type CategoryGuideRange = {
  label: string;
  range: string;
};

export type CategoryGuide = {
  slug: string;
  category: string;
  title: string;
  intro: string;
  priceIntro: string;
  ranges: CategoryGuideRange[];
  priceDisclaimer: string;
  hiringChecklist: string[];
  faqs: CategoryGuideFaq[];
};

export const TOP_CATEGORY_GUIDE_SLUGS = [
  "air-duct-dryer-vent-cleaning",
  "mobile-detailing-ceramic-coating",
  "mold-inspection-remediation",
  "hurricane-shutters",
  "lawn-landscaping",
  "impact-windows-doors",
  "painting",
] as const;

export type TopCategoryGuideSlug = (typeof TOP_CATEGORY_GUIDE_SLUGS)[number];

const PRICE_DISCLAIMER =
  "These figures are typical Southwest Florida and Naples estimates, not quotes or guarantees. Final cost varies by home size, scope, access, and materials.";

export const CATEGORY_GUIDES: Record<TopCategoryGuideSlug, CategoryGuide> = {
  "air-duct-dryer-vent-cleaning": {
    slug: "air-duct-dryer-vent-cleaning",
    category: "Air Duct & Dryer Vent Cleaning",
    title: "Naples air duct and dryer vent cost guide",
    intro:
      "Coastal humidity, long AC seasons, and lint in a hot laundry closet make duct and dryer-vent work a practical Naples maintenance item. Use the ranges below to sanity-check a quote, then hire against a written scope.",
    priceIntro:
      "Typical local estimates for a single-system Naples home. Larger houses, extra air handlers, and heavy debris sit at the high end.",
    ranges: [
      { label: "Whole-home air duct cleaning, one system", range: "$300 to $600" },
      { label: "Standalone dryer vent cleaning", range: "$100 to $200" },
      { label: "Duct and dryer vent package", range: "$150 to $450" },
      { label: "Second system or larger estate home", range: "$600 to $1,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask for a written scope that names supply vents, returns, the air handler, and the dryer vent run, not a vague whole-house special.",
      "Confirm the crew will open and inspect the dryer vent termination. Coastal lint plus humidity is a fire and moisture issue, not a cosmetic one.",
      "Request proof of general liability insurance and workers' compensation before anyone enters the attic or mechanical closet.",
      "If the visit includes AC repair or equipment work, look up the Florida license on myfloridalicense.com. Naples List does not independently verify every license on a public listing.",
      "Get an itemized quote. Watch for a low advertised price that becomes a per-vent upsell once the truck is in the driveway.",
      "Ask how they protect registers, furniture, and the lanai. Salt air and sandy entries are normal here, and a careful crew plans for both.",
    ],
    faqs: [
      {
        question: "How much does air duct cleaning typically cost in Naples?",
        answer:
          "A typical single-system Naples home often lands around $300 to $600 for duct cleaning, with dryer vent cleaning commonly $100 to $200. Larger homes, extra systems, and heavy buildup cost more. Treat any figure as a local estimate, then compare itemized quotes.",
      },
      {
        question: "Should dryer vent cleaning be part of the same visit?",
        answer:
          "Yes, if the dryer is slow, hot, or rarely cleaned. Naples humidity and lint are a poor mix. Ask the crew to show the vent path from the dryer to the exterior cap and to note any crushed or disconnected duct.",
      },
      {
        question: "Does air duct cleaning require a Collier County permit?",
        answer:
          "Routine duct and dryer vent cleaning usually does not need a permit. Repair, replacement, or HVAC equipment work can. If the quote includes mechanical changes, ask who pulls the permit and confirm the contractor license.",
      },
      {
        question: "What should a Naples homeowner ask before hiring?",
        answer:
          "Ask for insurance certificates, a written vent count, before-and-after access to the air handler, and a clear price for the dryer vent. If AC work is included, look up the Florida license yourself on myfloridalicense.com.",
      },
    ],
  },
  "mobile-detailing-ceramic-coating": {
    slug: "mobile-detailing-ceramic-coating",
    category: "Mobile Detailing & Ceramic Coating",
    title: "Naples mobile detailing and ceramic coating cost guide",
    intro:
      "Gulf sun, sprinkler minerals, and afternoon storms are hard on paint and glass. A mobile detailer who works at the house is convenient. A coating job still needs shade, a clean surface, and a written warranty.",
    priceIntro:
      "Typical local estimates for a daily driver in Naples. Vehicle size, paint condition, and coating tier move the number.",
    ranges: [
      { label: "Maintenance wash and interior refresh", range: "$125 to $250" },
      { label: "Full interior and exterior detail", range: "$200 to $450" },
      { label: "Paint correction before coating", range: "$400 to $1,200" },
      { label: "Professional ceramic coating", range: "$800 to $2,300" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask whether the quote is a wash, a full detail, paint correction, or a true ceramic coating. Those are different jobs.",
      "Confirm the crew brings its own water and power, or tell them what the house can provide. Many Naples HOAs restrict driveway work and runoff.",
      "Request proof of general liability insurance. A mobile operator is working around paint, glass, and garage finishes.",
      "For ceramic coating, ask for the product name, coating layers, cure time, and written warranty. A spray wax is not a coating.",
      "Get the price in writing, including SUV or third-row upcharges, pet hair, and heavy water-spot removal from irrigation.",
      "Check HOA or condo rules before booking a driveway detail in Pelican Bay, Park Shore, or another managed community.",
    ],
    faqs: [
      {
        question: "How much does mobile detailing typically cost in Naples?",
        answer:
          "A maintenance visit often runs about $125 to $250. A full interior and exterior detail commonly lands around $200 to $450, depending on vehicle size and condition. Ask for an itemized quote before the van arrives.",
      },
      {
        question: "What does ceramic coating usually cost in Southwest Florida?",
        answer:
          "Professional ceramic coating commonly falls around $800 to $2,300, and paint correction can add several hundred dollars more. Sun, salt air, and irrigation spotting make prep work part of the price. Confirm the product and warranty in writing.",
      },
      {
        question: "Can a mobile detailer work at a Naples condo or HOA home?",
        answer:
          "Often yes, but many associations limit driveway work, water use, and hours. Check the HOA or condo rules first, and ask the detailer how they contain runoff.",
      },
      {
        question: "What should I check before hiring a detailer?",
        answer:
          "Ask for insurance, recent local work, and a written scope. For coating, confirm paint correction, cure time, and aftercare. Naples List listings are a starting point, not a substitute for your own questions.",
      },
    ],
  },
  "mold-inspection-remediation": {
    slug: "mold-inspection-remediation",
    category: "Mold Inspection & Remediation",
    title: "Naples mold inspection and remediation cost guide",
    intro:
      "Collier County humidity, summer vacancies, and AC drain issues make mold a moisture problem first. Separate the inspection from the cleanup, and keep the assessor independent from the remediator when the job is more than a small spot.",
    priceIntro:
      "Typical Florida and Naples estimates. Hidden moisture, HVAC involvement, and rebuild work can move a job well above the cleanup range.",
    ranges: [
      { label: "Residential mold inspection", range: "$250 to $700" },
      { label: "Lab samples, when recommended", range: "$250 to $500" },
      { label: "Limited remediation", range: "$1,500 to $3,500" },
      { label: "Larger remediation with containment", range: "$3,500 to $6,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Hire a Florida-licensed mold assessor for the inspection and a Florida-licensed mold remediator for the cleanup. Look both up on myfloridalicense.com. Naples List does not independently verify every license.",
      "Keep assessment and remediation as separate contracts when the affected area is more than a small, obvious patch.",
      "Ask for moisture readings, photos, and a written protocol before demolition starts.",
      "Request proof of general liability insurance and workers' compensation. Containment work is not a cash side job.",
      "Find the moisture source: AC condensate, a roof leak, a plumbing drip, or a house closed up for the summer. Cleanup without drying is a repeat visit.",
      "Ask whether Collier County permits or HOA notice apply if drywall, flooring, or HVAC components will be opened or replaced.",
    ],
    faqs: [
      {
        question: "How much does a mold inspection typically cost in Naples?",
        answer:
          "A residential mold inspection in the Naples area often lands around $250 to $700. Lab samples, if recommended, commonly add about $250 to $500. Larger or vacant seasonal homes can cost more to inspect thoroughly.",
      },
      {
        question: "What does mold remediation usually cost in Florida?",
        answer:
          "Many residential remediation jobs fall around $1,500 to $6,000, with limited work at the low end and containment, HVAC, or rebuild work above that. Price follows the moisture map, not a flat online coupon.",
      },
      {
        question: "Do I need a licensed mold assessor in Florida?",
        answer:
          "Florida licenses mold assessors and mold remediators. For a meaningful inspection, look up the MRSA or MRSR credential on myfloridalicense.com and ask for the license number in writing. Naples List does not independently verify every public listing.",
      },
      {
        question: "Should the same company inspect and remediate?",
        answer:
          "For a small, obvious spot some owners keep one vendor. For a larger job, an independent assessment protects you. Ask who is measuring moisture, who is writing the protocol, and who is clearing the work when it is done.",
      },
    ],
  },
  "hurricane-shutters": {
    slug: "hurricane-shutters",
    category: "Hurricane Shutters",
    title: "Naples hurricane shutter cost guide",
    intro:
      "Shutters are a storm plan, an insurance conversation, and often an HOA review. Compare systems by opening size, motorization, and who will actually deploy them when you are out of town.",
    priceIntro:
      "Typical installed Southwest Florida estimates. Opening count, two-story access, motors, and coastal hardware change the total.",
    ranges: [
      { label: "Storm panels, installed", range: "$10 to $20 per sq ft" },
      { label: "Accordion shutters, installed", range: "$15 to $35 per sq ft" },
      { label: "Roll-down shutters, installed", range: "$25 to $65 per sq ft" },
      { label: "Whole-house shutter package", range: "$5,000 to $25,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask for Florida Product Approval numbers for the exact shutter system, not a brochure nickname.",
      "Look up the contractor on myfloridalicense.com when the work requires a Florida license. Naples List does not independently verify every license on a listing.",
      "Request proof of general liability insurance and workers' compensation before installation starts.",
      "Get an opening-by-opening quote. A single per-square-foot number hides sliders, two-story work, and motor upgrades.",
      "Confirm who pulls the Collier County or municipal permit, and whether HOA or ARC approval is required for color, housing boxes, or tracks.",
      "Ask about salt-air hardware, motor service, and a deployment plan if the house sits empty in season.",
    ],
    faqs: [
      {
        question: "How much do hurricane shutters typically cost in Naples?",
        answer:
          "Installed accordion shutters often run about $15 to $35 per square foot, roll-downs about $25 to $65, and storm panels less. A whole-house package commonly lands around $5,000 to $25,000 or more, depending on openings and motors.",
      },
      {
        question: "Do hurricane shutters need a permit in Collier County?",
        answer:
          "Permanent shutter systems generally need a permit and must meet Florida product approval. Ask the installer to pull the permit and to schedule the inspection. Do not assume a cash install is complete without paperwork.",
      },
      {
        question: "Will my HOA have to approve shutters?",
        answer:
          "Many Naples associations review shutter color, housings, and tracks through the ARC. Get that approval in writing before fabrication, especially in Pelican Bay, Grey Oaks, and other managed communities.",
      },
      {
        question: "What should I check before hiring a shutter company?",
        answer:
          "Ask for product approval numbers, insurance, a permit plan, and an itemized opening schedule. If motors are included, ask who services them after the sale. Look up any required Florida license yourself on myfloridalicense.com.",
      },
    ],
  },
  "lawn-landscaping": {
    slug: "lawn-landscaping",
    category: "Lawn & Landscaping",
    title: "Naples lawn and landscaping cost guide",
    intro:
      "Sandy soil, irrigation clocks, and HOA landscape standards shape most Naples yards. Price the weekly visit separately from design, drainage, and plant replacement after a hard summer.",
    priceIntro:
      "Typical Naples estimates for a standard residential lot. Corner lots, heavy hedging, irrigation repair, and estate grounds cost more.",
    ranges: [
      { label: "Weekly or biweekly mowing visit", range: "$40 to $75" },
      { label: "Monthly lawn maintenance", range: "$130 to $250" },
      { label: "Irrigation service call", range: "$95 to $250" },
      { label: "Landscape refresh or bed renovation", range: "$1,500 to $8,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask what a visit includes: mow, edge, blow, hedge, beds, and haul-away. Naples HOAs notice the details.",
      "Confirm irrigation knowledge. A crew that scalps turf and ignores a stuck zone will cost you water and sod.",
      "Request proof of general liability insurance and workers' compensation. Landscape crews work around pools, glass, and parked cars.",
      "If the job includes irrigation, lighting, or structural hardscape, ask whether a Florida license or Collier County permit applies, and look up any claimed license on myfloridalicense.com.",
      "Get plant lists, quantities, and a watering plan in writing. Salt air and reflected heat from pavers punish the wrong material.",
      "Check HOA or ARC rules before changing hedges, palms, or street-facing beds.",
    ],
    faqs: [
      {
        question: "How much does lawn service typically cost in Naples?",
        answer:
          "A standard mowing visit often runs about $40 to $75. Monthly maintenance commonly lands around $130 to $250, depending on lot size, hedging, and whether beds are included. Ask what is in the visit before you compare prices.",
      },
      {
        question: "Should irrigation be part of the landscaping quote?",
        answer:
          "Yes, at least as a check. Many Naples lawn problems are clock, valve, or coverage problems. Ask the crew to flag stuck zones and dry corners rather than only cutting what is already stressed.",
      },
      {
        question: "Do I need HOA approval to change landscaping?",
        answer:
          "Often yes, especially for street-facing hedges, palms, and bed redesigns. Read the ARC rules before plants are ordered. A cheaper install that fails review is not cheaper.",
      },
      {
        question: "What should I check before hiring a Naples landscaper?",
        answer:
          "Ask for insurance, a written visit scope, irrigation awareness, and HOA familiarity. For larger installs, get quantities and a watering plan in writing. Naples List does not independently verify every claimed credential.",
      },
    ],
  },
  "impact-windows-doors": {
    slug: "impact-windows-doors",
    category: "Impact Windows & Doors",
    title: "Naples impact windows and doors cost guide",
    intro:
      "Impact openings are a product-approval, permit, and installation job. In Naples the quote should also cover HOA review, salt-air hardware, and how the crew protects floors and lanais during a whole-house replacement.",
    priceIntro:
      "Typical Florida and Naples installed estimates. Frame material, glass package, opening size, and structural changes move the total.",
    ranges: [
      { label: "Impact window, installed", range: "$800 to $2,000 per opening" },
      { label: "Impact sliding glass door, installed", range: "$2,500 to $6,500" },
      { label: "Whole-house window replacement", range: "$12,000 to $40,000+" },
      { label: "Larger estate or custom openings", range: "$40,000 to $60,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask for Florida Product Approval numbers for each window and door series in the quote.",
      "Confirm the contractor will pull the permit and meet the inspector. Look up the Florida license on myfloridalicense.com. Naples List does not independently verify every license.",
      "Request proof of general liability insurance and workers' compensation before the old units come out.",
      "Get an opening schedule with sizes, frame color, glass package, and hardware. A single lump sum is hard to compare.",
      "Ask how they handle stucco repair, buck condition, and water testing. Coastal homes hide old leaks behind trim.",
      "Secure HOA or ARC approval for color and grid pattern before the order is placed.",
    ],
    faqs: [
      {
        question: "How much do impact windows typically cost in Naples?",
        answer:
          "Installed impact windows often run about $800 to $2,000 per opening. Many whole-house projects land around $12,000 to $40,000, with larger or custom homes higher. Compare opening schedules, not a single advertised starting price.",
      },
      {
        question: "Do impact windows require a permit in Collier County?",
        answer:
          "Yes. Replacement impact windows and doors generally need a permit, Florida product approval, and an inspection. The contractor should pull the permit. Keep the paperwork for insurance and resale.",
      },
      {
        question: "Will impact windows lower my insurance?",
        answer:
          "They can help with wind-mitigation credits, but savings depend on the carrier and the rest of the house. Ask your agent what documentation they need after the permit is closed.",
      },
      {
        question: "What should I check before hiring an impact window installer?",
        answer:
          "Ask for license lookup, insurance, product approval numbers, a permit plan, and HOA approval. Get the opening schedule in writing, including sliders and entry doors. Naples List listings are a starting point for those questions.",
      },
    ],
  },
  painting: {
    slug: "painting",
    category: "Painting",
    title: "Naples painting cost guide",
    intro:
      "Sun, salt air, and afternoon storms shorten paint life on Naples exteriors. Interior work is more about prep, ceiling height, and furniture. Either way, the quote should name products, coats, and who moves the patio furniture.",
    priceIntro:
      "Typical Naples estimates. High ceilings, heavy trim, elastomeric coatings, and HOA color rules change the number.",
    ranges: [
      { label: "Interior repaint, typical single-story home", range: "$5,500 to $9,500" },
      { label: "Interior painting", range: "$3 to $7 per sq ft of painted surface" },
      { label: "Exterior repaint, typical single-family home", range: "$6,500 to $15,000" },
      { label: "Cabinet painting or refinishing", range: "$3,000 to $8,000" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask for the paint brand, product line, number of coats, and how chalky or mildewed surfaces will be washed. Coastal exteriors fail from poor prep, not from the last gallon.",
      "Florida does not issue a statewide painting-only license the way it licenses electrical or HVAC work. Still ask for a local business tax receipt, and look up any claimed contractor license on myfloridalicense.com. Naples List does not independently verify every credential.",
      "Request proof of general liability insurance and workers' compensation before ladders go up.",
      "Get a written scope: rooms or elevations, ceilings, trim, doors, drywall repair, and who moves furniture.",
      "Confirm HOA or ARC color approval before the crew starts, especially for exterior body, trim, and front door colors.",
      "Ask how they protect pavers, pool cages, and landscaping. Salt residue and irrigation overspray should be cleaned before coating.",
    ],
    faqs: [
      {
        question: "How much does it typically cost to paint a house in Naples?",
        answer:
          "A typical single-story interior repaint often lands around $5,500 to $9,500. Exterior work commonly runs about $6,500 to $15,000, depending on size, stories, and prep. High-end finishes and heavy trim sit higher.",
      },
      {
        question: "Do painters need a Florida state license?",
        answer:
          "Painting-only work is not licensed by the state the way electrical or HVAC work is. You should still collect insurance certificates, a written scope, and a local business tax receipt. If the job includes stucco repair or other contracting, look up that license on myfloridalicense.com.",
      },
      {
        question: "Do I need HOA approval to repaint in Naples?",
        answer:
          "Many associations require ARC approval for exterior colors, even when you stay close to the current palette. Get that approval before the crew starts. Interior work usually does not need HOA review.",
      },
      {
        question: "What should I check before hiring a Naples painter?",
        answer:
          "Ask for insurance, product names, coat counts, prep details, and an itemized quote. For exteriors, confirm mildew wash, caulk, and HOA color rules. Compare scopes, not just the bottom line.",
      },
    ],
  },
};

export function getCategoryGuide(slug: string): CategoryGuide | undefined {
  if (slug in CATEGORY_GUIDES) {
    return CATEGORY_GUIDES[slug as TopCategoryGuideSlug];
  }
  return undefined;
}

export function listCategoryGuides(): CategoryGuide[] {
  return TOP_CATEGORY_GUIDE_SLUGS.map((slug) => CATEGORY_GUIDES[slug]);
}
