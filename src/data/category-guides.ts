export type CategoryGuideFaq = {
  question: string;
  answer: string;
};

export type CategoryGuideRange = {
  label: string;
  range: string;
};

export type CategoryGuideLink = {
  slug: string;
  linkLabel: string;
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
  guideSlug?: string;
  linkLabel?: string;
  extraGuideLinks?: CategoryGuideLink[];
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
    guideSlug: "air-duct-dryer-vent-cleaning-cost",
    linkLabel: "air duct and dryer vent cleaning cost",
    title: "Naples air duct and dryer vent cost guide",
    intro:
      "Coastal humidity, long AC seasons, and lint in a hot laundry closet make duct and dryer-vent work a practical Naples maintenance item. Use the ranges below to sanity-check a quote, then hire against a written scope.",
    priceIntro:
      "Typical local estimates for a single-system Naples home. Larger houses, extra air handlers, and heavy debris sit at the high end.",
    ranges: [
      { label: "Whole-home air duct cleaning, one system", range: "$300 to $600" },
      { label: "Standalone dryer vent cleaning", range: "$100 to $200" },
      { label: "Duct and dryer vent package", range: "$350 to $750" },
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
    guideSlug: "mobile-detailing-ceramic-coating-cost",
    linkLabel: "mobile detailing and ceramic coating cost",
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
    guideSlug: "mold-inspection-remediation-cost",
    linkLabel: "mold inspection and remediation cost",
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
    guideSlug: "hurricane-shutters-cost",
    linkLabel: "hurricane shutter cost",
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
    guideSlug: "lawn-landscaping-cost",
    linkLabel: "lawn and landscaping cost",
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
    guideSlug: "impact-windows-doors-cost",
    linkLabel: "impact windows and doors cost",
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
    guideSlug: "painting-cost",
    linkLabel: "painting cost",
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

export const EXTRA_CATEGORY_GUIDES: Record<string, CategoryGuide> = {
  "water-damage-restoration": {
    slug: "water-damage-restoration",
    category: "Water Damage Restoration",
    guideSlug: "water-damage-restoration-cost",
    linkLabel: "water damage restoration cost",
    title: "Naples water damage restoration cost guide",
    intro:
      "Naples water losses come from supply lines, AC drain pans, roof leaks, and wind-driven rain. Extraction and drying come first. Rebuild waits until moisture readings say the structure is dry.",
    priceIntro:
      "Typical Naples and Southwest Florida estimates. Category 3 water, multi-room losses, and rebuild work sit above mitigation.",
    ranges: [
      { label: "Emergency water extraction, limited area", range: "$500 to $1,500" },
      { label: "Drying and moisture monitoring, typical room", range: "$1,500 to $4,000" },
      { label: "Larger multi-room mitigation", range: "$4,000 to $12,000+" },
      { label: "Rebuild after drying", range: "Varies by materials and scope" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask for a written moisture map, daily drying logs, and an equipment list before demolition starts.",
      "Separate emergency mitigation from rebuild pricing, and ask what the insurer still needs from you.",
      "Request proof of general liability insurance and workers compensation. Water losses are not a cash side job.",
      "If mold remediation begins, hire Florida-licensed assessors and remediators and look them up on myfloridalicense.com. Naples List does not independently verify every license.",
      "Do not close walls until moisture readings are documented.",
      "Ask whether Collier County permits apply if drywall, flooring, or electrical components will be opened or replaced.",
    ],
    faqs: [
      {
        question: "How much does water damage restoration typically cost in Naples?",
        answer:
          "A limited extraction can start around $500 to $1,500. Drying a typical room often lands around $1,500 to $4,000. Multi-room storm or supply-line losses run higher. Treat any figure as a local estimate, then compare written scopes.",
      },
      {
        question: "Should I wait for the insurance adjuster before drying a Naples house?",
        answer:
          "No. Stop the source if it is safe, photograph the damage, and start mitigation. Waiting in Collier County humidity turns a dry-out into a mold job.",
      },
      {
        question: "When does water damage become mold remediation in Florida?",
        answer:
          "If materials stay wet, or if you already see growth, bring in a Florida-licensed mold assessor for a meaningful inspection. Keep drying and remediation scopes separate when the area is more than a small patch.",
      },
      {
        question: "What should a Naples homeowner ask a restoration company?",
        answer:
          "Ask for moisture readings, photos, insurance experience, and a written drying goal. Confirm who is on call after hours, and do not authorize rebuild until the structure is dry.",
      },
    ],
  },
  hvac: {
    slug: "hvac",
    category: "HVAC",
    guideSlug: "ac-repair-hvac-service-cost",
    linkLabel: "AC repair and HVAC service cost",
    title: "Naples AC repair and HVAC cost guide",
    intro:
      "Naples houses run cooling most of the year. A useful HVAC quote separates a drain-line clog, a capacitor, and a full replacement, and it names who pulls the permit if equipment changes.",
    priceIntro:
      "Typical local estimates. After-hours calls, multi-zone homes, and full replacements sit higher.",
    ranges: [
      { label: "Seasonal AC tune-up", range: "$89 to $189" },
      { label: "Diagnostic or service call", range: "$95 to $195" },
      { label: "Common AC repair", range: "$150 to $650" },
      { label: "Central system replacement", range: "$7,500 to $16,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Look up the Florida CAC license on myfloridalicense.com. Naples List does not independently verify every license.",
      "Ask for insurance certificates before anyone opens the air handler or recovers refrigerant.",
      "Confirm the quote includes the permit if the condenser, air handler, or line set is replaced.",
      "For a vacant summer house, set a humidistat plan around 76 to 78 F instead of shutting the system off.",
      "Ask the technician to test each zone, drain line, and return on multi-system homes.",
    ],
    faqs: [
      {
        question: "How much does AC repair typically cost in Naples?",
        answer:
          "A diagnostic visit often runs about $95 to $195. Common repairs such as a capacitor or drain-line clearing commonly land around $150 to $650.",
      },
      {
        question: "Do I need a licensed HVAC contractor in Florida?",
        answer:
          "Yes for repair and replacement of AC equipment. Look up the Florida CAC license yourself on myfloridalicense.com.",
      },
      {
        question: "What humidistat setting should a vacant Naples house use?",
        answer:
          "Many seasonal owners leave cooling on around 76 to 78 F and keep the drain line clear. Shutting the system off in a closed house is a mold risk.",
      },
    ],
  },
  pool: {
    slug: "pool",
    category: "Pool",
    guideSlug: "pool-service-repair-cost",
    linkLabel: "pool service and repair cost",
    title: "Naples pool service and repair cost guide",
    intro:
      "Naples pools fight heat, afternoon storms, and summer vacancy. Price weekly service separately from a green-to-clean recovery or equipment repair.",
    priceIntro:
      "Typical Naples estimates for a residential pool. Larger estates, heaters, and storm recovery cost more.",
    ranges: [
      { label: "Weekly residential pool service", range: "$90 to $160 per month" },
      { label: "Green-to-clean recovery", range: "$250 to $600" },
      { label: "Pump, filter, or salt-cell repair", range: "$180 to $1,200" },
      { label: "Heater service or replacement", range: "$250 to $4,500+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Ask what a weekly visit includes and whether chemicals are billed separately.",
      "Request proof of insurance before anyone works around the cage, deck, and equipment pad.",
      "If the pump or heater circuit is involved, confirm the electrical license on myfloridalicense.com.",
      "Get the visit frequency and filter-clean interval in writing.",
      "Keep a summer schedule if the house sits empty. A neglected pool is a recovery job.",
    ],
    faqs: [
      {
        question: "How much does weekly pool service typically cost in Naples?",
        answer:
          "Many residential weekly routes land around $90 to $160 per month, depending on pool size, screen enclosure, and whether chemicals are included.",
      },
      {
        question: "What does it cost to recover a green Naples pool?",
        answer:
          "A green-to-clean recovery often runs about $250 to $600, and more if the filter, pump, or surface needs work.",
      },
      {
        question: "Should a snowbird pause pool service for the summer?",
        answer:
          "No. Keep a written summer schedule and ask the tech to check the water after heavy rain.",
      },
    ],
  },
  plumbing: {
    slug: "plumbing",
    category: "Plumbing",
    guideSlug: "plumbing-water-heater-cost",
    linkLabel: "plumbing and water heater cost",
    extraGuideLinks: [
      {
        slug: "plumber-cost-naples-florida",
        linkLabel: "Naples plumber cost and license",
      },
    ],
    title: "Naples water heater and seasonal shutoff guide",
    intro:
      "Hard water, irrigation tie-ins, and vacant summer houses shape most Naples plumbing calls. Know where the main shutoff lives before you leave town.",
    priceIntro:
      "Typical local estimates. After-hours calls and water heater replacements sit higher.",
    ranges: [
      { label: "Plumbing service call", range: "$95 to $195" },
      { label: "Drain clearing", range: "$150 to $450" },
      { label: "Fixture or supply-line repair", range: "$175 to $650" },
      { label: "Tank water heater replacement", range: "$1,200 to $2,800" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Look up the Florida plumbing license on myfloridalicense.com when the work requires it.",
      "Ask who pulls the permit for a water heater replacement.",
      "Get the diagnosis, parts, and haul-away plan in writing.",
      "Ask the plumber to show you the house main shutoff.",
      "Request proof of insurance before walls or slabs are opened.",
    ],
    faqs: [
      {
        question: "How much does a plumber service call typically cost in Naples?",
        answer:
          "A plumbing service call often runs about $95 to $195. Drain clearing commonly lands around $150 to $450.",
      },
      {
        question: "How much does water heater replacement cost in Naples?",
        answer:
          "A tank water heater replacement often lands around $1,200 to $2,800, depending on size, venting, and code updates.",
      },
      {
        question: "Should a snowbird shut off the water main for the summer?",
        answer:
          "Many seasonal owners shut the house main and leave irrigation on a separate valve. Confirm the plan for your fixtures and insurance.",
      },
    ],
  },
  roofing: {
    slug: "roofing",
    category: "Roofing",
    guideSlug: "roof-repair-hurricane-inspection-cost",
    linkLabel: "roof repair and hurricane inspection cost",
    title: "Naples roof repair and hurricane inspection cost guide",
    intro:
      "A Naples roof quote should separate a leak trace, a tile or shingle repair, and a hurricane inspection. Wind and summer storms find flashing, valleys, and fastener lines.",
    priceIntro:
      "Typical local estimates. Tile roofs, two-story access, and storm damage sit higher.",
    ranges: [
      { label: "Roof leak diagnosis", range: "$150 to $400" },
      { label: "Minor repair", range: "$350 to $1,500" },
      { label: "Pre-storm roof inspection", range: "$150 to $450" },
      { label: "Larger repair after wind or water", range: "$1,500 to $8,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Look up the Florida roofing or contractor license on myfloridalicense.com.",
      "Ask who pulls the Collier County or municipal permit and meets the inspector.",
      "Get photos and a written repair map before work starts.",
      "Ask how the crew protects the pool cage, lanai, and landscaping.",
      "Keep the closed permit for insurance and resale.",
    ],
    faqs: [
      {
        question: "How much does a roof inspection typically cost in Naples?",
        answer:
          "A pre-storm or insurance roof inspection often lands around $150 to $450. Ask whether photos and a written repair list are included.",
      },
      {
        question: "Do roof repairs need a permit in Collier County?",
        answer:
          "Most roof repair and all replacement work need a permit and a licensed contractor. Keep the closed inspection record.",
      },
      {
        question: "When should a Naples owner book a hurricane roof inspection?",
        answer:
          "Book before June if you can. Pair the roof check with gutter cleaning and shutter or impact-glass checks.",
      },
    ],
  },
  "pest-control": {
    slug: "pest-control",
    category: "Pest Control",
    guideSlug: "pest-control-termite-cost",
    linkLabel: "pest control and termite cost",
    title: "Naples pest control and termite cost guide",
    intro:
      "Naples pest work is a humidity and landscape story: ants after rain, rodents in vacant garages, and subterranean termites in older wood.",
    priceIntro:
      "Typical local estimates. Tenting, warranties, and heavy rodent work sit higher.",
    ranges: [
      { label: "Routine pest visit", range: "$40 to $75 per visit" },
      { label: "Termite or WDO inspection", range: "$75 to $175" },
      { label: "Localized termite treatment", range: "$400 to $1,500" },
      { label: "Whole-house tent fumigation", range: "$1,200 to $3,500+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Look up the pest-control license and ask for product labels.",
      "Separate a routine route from a termite warranty or tenting contract.",
      "Ask about pet, pollinator, and irrigation precautions.",
      "Keep summer service running if the house sits empty.",
      "Naples List does not independently verify every claimed credential.",
    ],
    faqs: [
      {
        question: "How much does pest control typically cost in Naples?",
        answer:
          "A routine residential visit often lands around $40 to $75. Startup visits and heavier rodent work cost more.",
      },
      {
        question: "How much does termite tenting typically cost in Naples?",
        answer:
          "Whole-house tent fumigation often runs about $1,200 to $3,500 or more, depending on cubic footage and roof complexity.",
      },
      {
        question: "Should a snowbird keep pest service running over the summer?",
        answer:
          "Yes. Vacant houses still attract ants, rodents, and moisture pests. Keep a written summer schedule.",
      },
    ],
  },
  "home-watch": {
    slug: "home-watch",
    category: "Home Watch",
    title: "Naples Home Watch hiring guide",
    intro:
      "Seasonal Naples homes sit empty through humidity and hurricane season. Home Watch is the scheduled visit that checks cooling, water, security, and storm prep while you are away. Naples List will not invent companies to fill this page.",
    priceIntro:
      "Typical Naples and Collier County visit ranges. Larger homes, weekly plans, and storm checks sit higher. See the full cost guide for the complete table.",
    ranges: [
      { label: "Standard visit, condo", range: "About $30 to $60 per visit" },
      { label: "Standard visit, single-family home", range: "About $50 to $75 per visit" },
      { label: "Weekly schedule", range: "About $120 to $360 per month" },
      { label: "Hurricane package, pre-storm and post-storm", range: "About $450 to $600 per storm" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    hiringChecklist: [
      "Florida issues no state Home Watch license. Confirm NHWA accreditation on the NHWA directory when a company claims it.",
      "Ask for general liability insurance and a surety bond, then confirm the certificate with the insurer. Bonding is voluntary, which makes it a useful signal.",
      "Confirm the business is active on Sunbiz and that the principals match your contact.",
      "Require a timestamped photo report after every visit, with the thermostat, ceilings, and any problem in the pictures.",
      "Get the storm plan, shutter and lanai duties, and storm-check fees in writing before hurricane season.",
      "Confirm gate access, key storage, and how contractors are let in. Naples List does not independently verify every claimed credential.",
    ],
    faqs: [
      {
        question: "What does Naples List require before listing a Home Watch pro?",
        answer:
          "A public Home Watch listing needs a real Collier County business, a reachable phone or website, and editorial review. NHWA accreditation, bonding, and general liability insurance are the hiring checks homeowners should still run themselves. Naples List does not invent companies to fill an empty category.",
      },
      {
        question: "How often should Home Watch visit a seasonal Naples house?",
        answer:
          "Most seasonal owners book weekly or biweekly visits, plus an extra check after heavy rain or a named storm. Weekly visits find a failed AC or a slow leak sooner in summer humidity.",
      },
      {
        question: "What should a Home Watch visit cover after a Naples storm?",
        answer:
          "Ask for a written storm checklist: roof edges and gutters from the ground, lanai and pool-cage damage, standing water, AC operation, and photos. Pre-storm and post-storm visits are often priced separately from the regular route.",
      },
      {
        question: "Why does an empty Collier County house need scheduled Home Watch?",
        answer:
          "Cooling runs most of the year, and indoor humidity climbs quickly if the AC stops or a drain clogs. A slow leak can run for weeks in an empty home. Insurance vacancy language also varies by policy, so dated visit reports matter.",
      },
    ],
  },
};

export function getCategoryGuide(slug: string): CategoryGuide | undefined {
  if (slug in CATEGORY_GUIDES) {
    return CATEGORY_GUIDES[slug as TopCategoryGuideSlug];
  }
  return EXTRA_CATEGORY_GUIDES[slug];
}

export function listCategoryGuides(): CategoryGuide[] {
  return [
    ...TOP_CATEGORY_GUIDE_SLUGS.map((slug) => CATEGORY_GUIDES[slug]),
    ...Object.values(EXTRA_CATEGORY_GUIDES),
  ];
}
