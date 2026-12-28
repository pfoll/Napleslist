export type GuideFaq = {
  question: string;
  answer: string;
};

export type GuideRange = {
  label: string;
  range: string;
};

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type HomeownerGuide = {
  slug: string;
  title: string;
  seoTitle?: string;
  summary: string;
  description: string;
  readMinutes: number;
  tags: string[];
  datePublished: string;
  dateModified: string;
  categorySlugs: string[];
  neighborhoodSlugs: string[];
  intro: string;
  quickAnswer?: string;
  ranges?: GuideRange[];
  priceTable?: GuideRange[];
  priceDisclaimer?: string;
  sections: GuideSection[];
  faqs: GuideFaq[];
  relatedGuideSlugs?: string[];
};

const PUBLISHED = "2026-12-28";
const PRICE_DISCLAIMER =
  "These figures are typical Southwest Florida and Naples estimates, not quotes or guarantees. Final cost varies by home size, scope, access, and materials.";

export const HOMEOWNER_GUIDES: HomeownerGuide[] = [
  {
    slug: "air-duct-dryer-vent-cleaning-cost",
    title: "Air Duct and Dryer Vent Cleaning Cost Guide for Naples",
    seoTitle: "Air Duct & Dryer Vent Cleaning Cost in Naples | Naples List",
    summary:
      "Local price ranges, dryer-vent fire risks, and Collier County hiring checks for duct and dryer vent cleaning.",
    description:
      "Naples air duct and dryer vent cleaning cost guide with local price ranges, humidity notes, and a Collier County hiring checklist.",
    readMinutes: 7,
    tags: ["Cost guide", "Indoor air", "HVAC"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["air-duct-dryer-vent-cleaning", "hvac"],
    neighborhoodSlugs: ["pelican-bay", "north-naples", "old-naples"],
    intro:
      "Coastal humidity, long AC seasons, and lint in a hot laundry closet make duct and dryer-vent work a practical Naples maintenance item. Use the ranges below to sanity-check a quote, then hire against a written scope.",
    ranges: [
      { label: "Whole-home air duct cleaning, one system", range: "$300 to $600" },
      { label: "Standalone dryer vent cleaning", range: "$100 to $200" },
      { label: "Duct and dryer vent package", range: "$150 to $450" },
      { label: "Second system or larger estate home", range: "$600 to $1,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Why Naples houses load ducts and dryer vents faster",
        paragraphs: [
          "Closed summer houses still run AC, so returns collect dust even when nobody is home. Dryer closets stay warm and humid, and a crushed vent hose turns a 40-minute dry cycle into a moisture problem.",
          "Condo towers in Pelican Bay and Park Shore add vertical laundry chases. A slow dryer is a fire and humidity warning, not only a machine complaint.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Ask for a written vent count, proof of insurance, and a dryer-vent inspection that opens the termination. If the visit includes AC repair, look up the Florida license on myfloridalicense.com.",
        ],
        bullets: [
          "Name supply vents, returns, the air handler, and the dryer vent run in the scope.",
          "Watch for a low advertised price that becomes a per-vent upsell in the driveway.",
          "Ask how the crew protects registers, furniture, and the lanai from dust.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does air duct cleaning typically cost in Naples?",
        answer:
          "A typical single-system Naples home often lands around $300 to $600 for duct cleaning, with dryer vent cleaning commonly $100 to $200. Larger homes, extra systems, and heavy buildup cost more.",
      },
      {
        question: "Should dryer vent cleaning be part of the same Naples visit?",
        answer:
          "Yes, if the dryer is slow, hot, or rarely cleaned. Ask the crew to show the vent path from the dryer to the exterior cap and to note any crushed or disconnected duct.",
      },
      {
        question: "Does air duct cleaning require a Collier County permit?",
        answer:
          "Routine duct and dryer vent cleaning usually does not need a permit. Repair, replacement, or HVAC equipment work can. If the quote includes mechanical changes, ask who pulls the permit.",
      },
    ],
  },
  {
    slug: "ac-repair-hvac-service-cost",
    title: "AC Repair and HVAC Service Cost Guide for Naples",
    seoTitle: "AC Repair & HVAC Service Cost in Naples | Naples List",
    summary:
      "What Naples AC repair, seasonal tune-ups, and system replacement often cost, plus license and drain-line checks.",
    description:
      "Naples AC repair and HVAC service cost guide covering tune-ups, emergency repair, drain lines, and Collier County hiring checks.",
    readMinutes: 8,
    tags: ["Cost guide", "HVAC", "Humidity"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["hvac", "air-duct-dryer-vent-cleaning"],
    neighborhoodSlugs: ["north-naples", "pelican-bay", "port-royal"],
    intro:
      "Naples houses run cooling most of the year. A useful HVAC quote separates a drain-line clog, a capacitor, and a full replacement, and it names who pulls the Collier County permit if equipment changes.",
    ranges: [
      { label: "Seasonal AC tune-up", range: "$89 to $189" },
      { label: "Diagnostic or service call", range: "$95 to $195" },
      { label: "Common AC repair, capacitor, contactor, or drain line", range: "$150 to $650" },
      { label: "Central system replacement, typical single-family home", range: "$7,500 to $16,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Humidity, drain lines, and closed-house failures",
        paragraphs: [
          "Most summer AC failures in Naples start as a clogged condensate line, a dirty filter, or a frozen coil, not as a dead compressor. Snowbird houses that sit at 80 degrees with the fan off often come back to musty closets.",
          "North Naples family homes often run more than one zone. Ask the technician to test each air handler, each drain, and each return.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Look up the CAC license on myfloridalicense.com, ask for insurance, and get the repair or replacement scope in writing before anyone recovers refrigerant.",
        ],
        bullets: [
          "Confirm the quote includes the permit if the condenser, air handler, or line set is replaced.",
          "Ask whether surge protection and a hard-start kit are included or optional.",
          "For a vacant summer house, set a humidistat plan instead of shutting the system off.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does AC repair typically cost in Naples?",
        answer:
          "A diagnostic visit often runs about $95 to $195. Common repairs such as a capacitor, contactor, or drain-line clearing commonly land around $150 to $650. A full system replacement is a different quote.",
      },
      {
        question: "What humidistat setting should a vacant Naples house use?",
        answer:
          "Many seasonal owners leave cooling on with a humidistat or thermostat around 76 to 78 F and keep the drain line clear. Shutting the system off in a closed Collier County house is a mold risk.",
      },
      {
        question: "Do I need a licensed HVAC contractor in Florida?",
        answer:
          "Yes for repair and replacement of AC equipment. Look up the Florida CAC license yourself on myfloridalicense.com and ask who pulls the Collier County or municipal permit.",
      },
    ],
  },
  {
    slug: "pool-service-repair-cost",
    title: "Pool Service and Repair Cost Guide for Naples",
    seoTitle: "Pool Service & Repair Cost in Naples | Naples List",
    summary:
      "Weekly pool service, green-to-clean recovery, and common equipment repairs for Naples and Collier County homes.",
    description:
      "Naples pool service and repair cost guide with local weekly rates, recovery ranges, and hiring checks for Collier County homeowners.",
    readMinutes: 7,
    tags: ["Cost guide", "Pool", "Lanai"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["pool"],
    neighborhoodSlugs: ["briarwood", "port-royal", "park-shore"],
    intro:
      "Naples pools fight heat, afternoon storms, and summer vacancy. Price weekly service separately from a green-to-clean recovery, a pump replacement, or cage work after a storm.",
    ranges: [
      { label: "Weekly residential pool service", range: "$90 to $160 per month" },
      { label: "Green-to-clean recovery", range: "$250 to $600" },
      { label: "Pump, filter, or salt-cell repair", range: "$180 to $1,200" },
      { label: "Heater service or replacement", range: "$250 to $4,500+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Storm debris, cages, and vacant summer pools",
        paragraphs: [
          "A screened lanai keeps some debris out and traps the rest on the cage roof. After a tropical blow, check the pump basket, the water level, and whether the cage door still latches.",
          "Snowbird houses need a written summer schedule. A pool that sits untested for six weeks in Collier County heat is a recovery job, not a standard visit.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Ask what a weekly visit includes, whether chemicals are billed separately, and who is licensed if the job includes electrical or heater work.",
        ],
        bullets: [
          "Get the visit frequency, chemical policy, and filter-clean interval in writing.",
          "Ask for insurance before anyone works around the cage, deck, and equipment pad.",
          "If the pump or heater circuit is involved, confirm the electrical license.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does weekly pool service typically cost in Naples?",
        answer:
          "Many residential weekly routes land around $90 to $160 per month, depending on pool size, screen enclosure, and whether chemicals are included. Ask what the visit actually covers.",
      },
      {
        question: "What does it cost to recover a green Naples pool?",
        answer:
          "A green-to-clean recovery often runs about $250 to $600, and more if the filter, pump, or surface needs work. Vacant summer pools are the usual cause.",
      },
      {
        question: "Should a snowbird pause pool service for the summer?",
        answer:
          "No. Keep a written summer schedule, confirm the pump run time, and ask the tech to check the water after heavy rain. Restarting a neglected pool costs more than keeping it on route.",
      },
    ],
  },
  {
    slug: "roof-repair-hurricane-inspection-cost",
    title: "Roof Repair and Hurricane Inspection Cost Guide for Naples",
    seoTitle: "Naples Roof Repair & Hurricane Inspection Cost | Naples List",
    summary:
      "Typical Naples roof repair, leak tracing, and pre-storm inspection ranges, plus permit and insurance notes.",
    description:
      "Naples roof repair and hurricane inspection cost guide with local ranges, Collier County permit notes, and hiring checks.",
    readMinutes: 8,
    tags: ["Cost guide", "Roofing", "Hurricane"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["roofing", "hurricane-shutters"],
    neighborhoodSlugs: ["old-naples", "port-royal", "north-naples"],
    intro:
      "A Naples roof quote should separate a leak trace, a tile or shingle repair, and a hurricane inspection. Wind, salt air, and summer storms find the same flashing, valleys, and fastener lines every season.",
    ranges: [
      { label: "Roof leak diagnosis", range: "$150 to $400" },
      { label: "Minor tile, shingle, or flashing repair", range: "$350 to $1,500" },
      { label: "Pre-storm or insurance roof inspection", range: "$150 to $450" },
      { label: "Larger repair after wind or water intrusion", range: "$1,500 to $8,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "What a Naples hurricane roof check should cover",
        paragraphs: [
          "Walk the valleys, pipe boots, ridge, and any solar or satellite penetrations. Look at gutters and downspouts too: a clogged gutter sends water under tile and into soffits.",
          "Estate roofs in Port Royal and older cottages in Old Naples fail in different places. Ask for photos of the actual defects, not a one-line all-clear.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Roof repair and replacement generally need a Florida licensed contractor and a permit. Look up the license on myfloridalicense.com and ask who meets the inspector.",
        ],
        bullets: [
          "Get photos, a written repair map, and the permit plan before work starts.",
          "Ask how the crew protects the pool cage, lanai, and landscaping.",
          "Keep the closed permit and inspection record for insurance and resale.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does a roof inspection typically cost in Naples?",
        answer:
          "A pre-storm or insurance roof inspection often lands around $150 to $450. Leak diagnosis can sit in a similar range. Ask whether photos and a written repair list are included.",
      },
      {
        question: "Do roof repairs need a permit in Collier County?",
        answer:
          "Most roof repair and all replacement work need a permit and a licensed contractor. Ask who pulls the permit and keep the closed inspection record.",
      },
      {
        question: "When should a Naples owner book a hurricane roof inspection?",
        answer:
          "Book before June if you can. After a named storm is already on the forecast, crews are scarce. Pair the roof check with gutter cleaning and shutter or impact-glass checks.",
      },
    ],
  },
  {
    slug: "plumbing-water-heater-cost",
    title: "Plumbing and Water Heater Cost Guide for Naples",
    seoTitle: "Plumbing & Water Heater Cost in Naples | Naples List",
    summary:
      "Local ranges for Naples plumbing calls, water heater replacement, and shutoff planning for seasonal homes.",
    description:
      "Naples plumbing and water heater cost guide with local repair ranges, hard-water notes, and Collier County hiring checks.",
    readMinutes: 7,
    tags: ["Cost guide", "Plumbing", "Snowbird"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["plumbing", "hvac"],
    neighborhoodSlugs: ["north-naples", "old-naples", "briarwood"],
    intro:
      "Hard water, irrigation tie-ins, and vacant summer houses shape most Naples plumbing calls. Separate a drain clear, a fixture repair, and a water heater replacement, and know where the main shutoff lives before you leave town.",
    ranges: [
      { label: "Plumbing service call", range: "$95 to $195" },
      { label: "Drain clearing", range: "$150 to $450" },
      { label: "Fixture, valve, or supply-line repair", range: "$175 to $650" },
      { label: "Tank water heater replacement", range: "$1,200 to $2,800" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Water heaters, shutoffs, and closed houses",
        paragraphs: [
          "A tank water heater in a Naples garage or closet often lasts less than owners expect because of heat and mineral scale. Ask for the age, the anode condition, and whether a drain pan and shutoff are present.",
          "Seasonal owners should know the house main, the water heater valves, and whether irrigation stays live. A small supply-line leak in a closed house becomes a water-damage claim.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Look up the CFC or plumbing license on myfloridalicense.com when the work requires it, and ask who pulls the permit for a water heater replacement.",
        ],
        bullets: [
          "Get the diagnosis, parts, and permit plan in writing.",
          "Ask whether haul-away of the old tank is included.",
          "Confirm the crew will show you the main shutoff before they leave.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does a plumber service call typically cost in Naples?",
        answer:
          "A plumbing service call often runs about $95 to $195. Drain clearing commonly lands around $150 to $450. After-hours emergency rates sit higher.",
      },
      {
        question: "How much does water heater replacement cost in Naples?",
        answer:
          "A tank water heater replacement often lands around $1,200 to $2,800, depending on size, venting, and code updates. Tankless quotes are a different scope.",
      },
      {
        question: "Should a snowbird shut off the water main for the summer?",
        answer:
          "Many seasonal owners shut the house main, leave irrigation on a separate valve if needed, and turn the water heater to vacation or off after draining guidance from a plumber. Confirm the plan for your fixtures and insurance.",
      },
    ],
  },
  {
    slug: "pest-control-termite-cost",
    title: "Pest Control and Termite Cost Guide for Naples",
    seoTitle: "Pest Control & Termite Cost in Naples | Naples List",
    summary:
      "Typical Naples pest routes, termite inspections, and tenting ranges, plus HOA and seasonal-home notes.",
    description:
      "Naples pest control and termite cost guide with local treatment ranges, WDO inspection notes, and Collier County hiring checks.",
    readMinutes: 7,
    tags: ["Cost guide", "Pest", "Termite"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["pest-control", "lawn-landscaping"],
    neighborhoodSlugs: ["briarwood", "north-naples", "old-naples"],
    intro:
      "Naples pest work is a humidity and landscape story: ants after rain, rodents in vacant garages, and subterranean termites in older wood. Price a monthly route separately from a WDO inspection or tenting job.",
    ranges: [
      { label: "Quarterly or monthly pest visit", range: "$40 to $75 per visit" },
      { label: "Termite or WDO inspection", range: "$75 to $175" },
      { label: "Localized termite treatment", range: "$400 to $1,500" },
      { label: "Whole-house tent fumigation", range: "$1,200 to $3,500+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Vacant houses, lanais, and irrigation edges",
        paragraphs: [
          "A closed summer house still needs a pest plan. Rodents use garages, and ants follow irrigation overspray along lanai tracks.",
          "Ask whether the quote covers the interior, the perimeter, and the pool cage. HOA communities may also require notice before tenting.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Look up the pest-control license, ask for the product labels, and get the treatment map in writing. Naples List does not independently verify every claimed credential.",
        ],
        bullets: [
          "Separate a routine route from a termite warranty or tenting contract.",
          "Ask about pet, pollinator, and irrigation precautions.",
          "For a real-estate WDO letter, confirm the form and timing with the closer.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does pest control typically cost in Naples?",
        answer:
          "A routine residential visit often lands around $40 to $75. Startup visits and heavier German-roach or rodent work cost more. Ask what rooms and the perimeter include.",
      },
      {
        question: "How much does termite tenting typically cost in Naples?",
        answer:
          "Whole-house tent fumigation often runs about $1,200 to $3,500 or more, depending on cubic footage and roof complexity. A localized treatment is a different quote.",
      },
      {
        question: "Should a snowbird keep pest service running over the summer?",
        answer:
          "Yes. Vacant houses still attract ants, rodents, and moisture pests. Keep a written summer schedule and ask the tech to check the garage, water heater closet, and lanai.",
      },
    ],
  },
  {
    slug: "water-damage-restoration-cost",
    title: "Water Damage Restoration Cost Guide for Naples",
    seoTitle: "Water Damage Restoration Cost in Naples | Naples List",
    summary:
      "Extraction, drying, and rebuild ranges for Naples water losses, plus insurance and mold-prevention steps.",
    description:
      "Naples water damage restoration cost guide with local drying ranges, Collier County hiring checks, and links to local restoration listings.",
    readMinutes: 8,
    tags: ["Cost guide", "Water damage", "Storm"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["water-damage-restoration", "mold-inspection-remediation", "plumbing"],
    neighborhoodSlugs: ["old-naples", "pelican-bay", "port-royal"],
    intro:
      "Naples water losses come from supply lines, AC drain pans, roof leaks, and storm surge or wind-driven rain. The first job is extraction and drying. Rebuild comes after moisture readings say the structure is dry.",
    ranges: [
      { label: "Emergency water extraction, limited area", range: "$500 to $1,500" },
      { label: "Drying and moisture monitoring, typical room", range: "$1,500 to $4,000" },
      { label: "Larger multi-room mitigation", range: "$4,000 to $12,000+" },
      { label: "Rebuild after drying, finishes only", range: "Varies by materials and scope" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "The first 24 hours in a Naples house",
        paragraphs: [
          "Stop the source if it is safe, photograph the water line, and move what you can without walking through contaminated water. Call the insurer early, then get a written moisture map.",
          "Closed summer houses hide slow leaks. A musty closet or a stained ceiling after a storm is a drying job first, not a paint job.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Ask for daily moisture logs, equipment lists, and a written drying goal. If mold remediation starts, Florida licensing applies. Look up credentials on myfloridalicense.com.",
        ],
        bullets: [
          "Separate emergency mitigation from rebuild pricing.",
          "Ask whether the crew works with your insurer and what you still owe.",
          "Do not close walls until readings are documented.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does water damage restoration typically cost in Naples?",
        answer:
          "A limited extraction can start around $500 to $1,500. Drying a typical room often lands around $1,500 to $4,000. Multi-room storm or supply-line losses run higher.",
      },
      {
        question: "Should I wait for the insurance adjuster before drying?",
        answer:
          "No. Stop the source if it is safe, document the damage, and start mitigation. Waiting for an adjuster in Naples humidity turns a dry-out into a mold job.",
      },
      {
        question: "When does water damage become a mold remediation job?",
        answer:
          "If materials stay wet, or if you already see growth, bring in a Florida-licensed mold assessor for a meaningful inspection. Keep drying and remediation scopes separate when the area is more than a small patch.",
      },
    ],
  },
  {
    slug: "mobile-detailing-ceramic-coating-cost",
    title: "Mobile Detailing and Ceramic Coating Cost Guide for Naples",
    seoTitle: "Naples Mobile Detailing & Ceramic Coating Cost | Naples List",
    summary:
      "Local wash, detail, paint-correction, and ceramic coating ranges for Naples vehicles parked in salt air.",
    description:
      "Naples mobile detailing and ceramic coating cost guide with local ranges, HOA driveway notes, and hiring checks.",
    readMinutes: 6,
    tags: ["Cost guide", "Auto", "Coastal"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["mobile-detailing-ceramic-coating"],
    neighborhoodSlugs: ["park-shore", "port-royal", "pelican-bay"],
    intro:
      "Gulf sun, sprinkler minerals, and afternoon storms are hard on paint and glass. A mobile detailer who works at the house is convenient. A coating job still needs shade, a clean surface, and a written warranty.",
    ranges: [
      { label: "Maintenance wash and interior refresh", range: "$125 to $250" },
      { label: "Full interior and exterior detail", range: "$200 to $450" },
      { label: "Paint correction before coating", range: "$400 to $1,200" },
      { label: "Professional ceramic coating", range: "$800 to $2,300" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Salt air, irrigation spots, and HOA driveways",
        paragraphs: [
          "Park Shore and Port Royal cars collect the same salt film as lanai glass. Ask whether the quote includes decontamination before any coating.",
          "Many associations limit driveway work, water use, and hours. Confirm the HOA rules before the van arrives.",
        ],
      },
      {
        heading: "Hiring checklist",
        paragraphs: [
          "Ask whether the quote is a wash, a full detail, paint correction, or a true ceramic coating. Those are different jobs.",
        ],
        bullets: [
          "Confirm the crew brings water and power, or tell them what the house can provide.",
          "For coating, ask for the product name, layers, cure time, and written warranty.",
          "Request proof of general liability insurance.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does mobile detailing typically cost in Naples?",
        answer:
          "A maintenance visit often runs about $125 to $250. A full interior and exterior detail commonly lands around $200 to $450, depending on vehicle size and condition.",
      },
      {
        question: "What does ceramic coating usually cost in Southwest Florida?",
        answer:
          "Professional ceramic coating commonly falls around $800 to $2,300, and paint correction can add several hundred dollars more. Confirm the product and warranty in writing.",
      },
      {
        question: "Can a mobile detailer work at a Naples condo or HOA home?",
        answer:
          "Often yes, but many associations limit driveway work, water use, and hours. Check the HOA or condo rules first, and ask how they contain runoff.",
      },
    ],
  },
  {
    slug: "mold-inspection-remediation-cost",
    title: "Mold Inspection and Remediation Cost Guide for Naples",
    seoTitle: "Mold Inspection & Remediation Cost in Naples | Naples List",
    summary:
      "Local mold inspection, lab, and remediation ranges, with Florida licensing notes for Collier County homes.",
    description:
      "Naples mold inspection and remediation cost guide covering local ranges, independent assessment, and hiring checks.",
    readMinutes: 7,
    tags: ["Cost guide", "Mold", "Humidity"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["mold-inspection-remediation", "water-damage-restoration", "hvac"],
    neighborhoodSlugs: ["pelican-bay", "old-naples", "north-naples"],
    intro:
      "Collier County humidity, summer vacancies, and AC drain issues make mold a moisture problem first. Separate the inspection from the cleanup, and keep the assessor independent from the remediator when the job is more than a small spot.",
    ranges: [
      { label: "Residential mold inspection", range: "$250 to $700" },
      { label: "Lab samples, when recommended", range: "$250 to $500" },
      { label: "Limited remediation", range: "$1,500 to $3,500" },
      { label: "Larger remediation with containment", range: "$3,500 to $6,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Find the moisture before the cleanup",
        paragraphs: [
          "AC condensate, a roof leak, a plumbing drip, or a house closed up for the summer are the usual Naples sources. Cleanup without drying is a repeat visit.",
        ],
      },
      {
        heading: "Florida licensing checklist",
        paragraphs: [
          "Hire a Florida-licensed mold assessor for the inspection and a Florida-licensed mold remediator for the cleanup. Look both up on myfloridalicense.com.",
        ],
        bullets: [
          "Keep assessment and remediation as separate contracts when the area is more than a small patch.",
          "Ask for moisture readings, photos, and a written protocol before demolition starts.",
          "Request proof of insurance and workers compensation.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does a mold inspection typically cost in Naples?",
        answer:
          "A residential mold inspection in the Naples area often lands around $250 to $700. Lab samples, if recommended, commonly add about $250 to $500.",
      },
      {
        question: "Do I need a licensed mold assessor in Florida?",
        answer:
          "Florida licenses mold assessors and mold remediators. Look up the MRSA or MRSR credential on myfloridalicense.com and ask for the license number in writing.",
      },
      {
        question: "Should the same company inspect and remediate?",
        answer:
          "For a small, obvious spot some owners keep one vendor. For a larger job, an independent assessment protects you. Ask who is measuring moisture and who is clearing the work.",
      },
    ],
  },
  {
    slug: "hurricane-shutters-cost",
    title: "Hurricane Shutter Cost Guide for Naples",
    seoTitle: "Hurricane Shutter Cost in Naples | Naples List",
    summary:
      "Installed shutter ranges, permit notes, and HOA review checks for Naples storm protection.",
    description:
      "Naples hurricane shutter cost guide with local installed ranges, Collier County permit notes, and hiring checks.",
    readMinutes: 7,
    tags: ["Cost guide", "Hurricane", "Shutters"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["hurricane-shutters", "impact-windows-doors"],
    neighborhoodSlugs: ["park-shore", "port-royal", "old-naples"],
    intro:
      "Shutters are a storm plan, an insurance conversation, and often an HOA review. Compare systems by opening size, motorization, and who will actually deploy them when you are out of town.",
    ranges: [
      { label: "Storm panels, installed", range: "$10 to $20 per sq ft" },
      { label: "Accordion shutters, installed", range: "$15 to $35 per sq ft" },
      { label: "Roll-down shutters, installed", range: "$25 to $65 per sq ft" },
      { label: "Whole-house shutter package", range: "$5,000 to $25,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Deployment when the house is empty",
        paragraphs: [
          "Snowbird owners need a named person who can close shutters if a storm forms while they are away. Motors fail when tracks pack with sand and salt.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Ask for Florida Product Approval numbers, a permit plan, and HOA or ARC approval before fabrication.",
        ],
        bullets: [
          "Get an opening-by-opening quote, not a single per-square-foot teaser.",
          "Confirm salt-air hardware and motor service after the sale.",
          "Look up any required Florida license on myfloridalicense.com.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much do hurricane shutters typically cost in Naples?",
        answer:
          "Installed accordion shutters often run about $15 to $35 per square foot, roll-downs about $25 to $65, and storm panels less. A whole-house package commonly lands around $5,000 to $25,000 or more.",
      },
      {
        question: "Do hurricane shutters need a permit in Collier County?",
        answer:
          "Permanent shutter systems generally need a permit and must meet Florida product approval. Ask the installer to pull the permit and schedule the inspection.",
      },
      {
        question: "Will my HOA have to approve shutters?",
        answer:
          "Many Naples associations review shutter color, housings, and tracks through the ARC. Get that approval in writing before fabrication.",
      },
    ],
  },
  {
    slug: "lawn-landscaping-cost",
    title: "Lawn and Landscaping Cost Guide for Naples",
    seoTitle: "Lawn & Landscaping Cost in Naples | Naples List",
    summary:
      "Weekly lawn visits, irrigation calls, and landscape refresh ranges for Naples and Collier County yards.",
    description:
      "Naples lawn and landscaping cost guide with local maintenance ranges, irrigation notes, and HOA hiring checks.",
    readMinutes: 6,
    tags: ["Cost guide", "Lawn", "Irrigation"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["lawn-landscaping", "tree-services"],
    neighborhoodSlugs: ["briarwood", "north-naples", "pelican-bay"],
    intro:
      "Sandy soil, irrigation clocks, and HOA landscape standards shape most Naples yards. Price the weekly visit separately from design, drainage, and plant replacement after a hard summer.",
    ranges: [
      { label: "Weekly or biweekly mowing visit", range: "$40 to $75" },
      { label: "Monthly lawn maintenance", range: "$130 to $250" },
      { label: "Irrigation service call", range: "$95 to $250" },
      { label: "Landscape refresh or bed renovation", range: "$1,500 to $8,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Irrigation, HOA beds, and summer vacancy",
        paragraphs: [
          "Many Naples lawn problems are clock, valve, or coverage problems. A crew that scalps turf and ignores a stuck zone will cost you water and sod.",
          "Snowbird houses still need a summer mow and irrigation check. Brown turf and stuck heads are visible from the street.",
        ],
      },
      {
        heading: "Hiring checklist",
        paragraphs: [
          "Ask what a visit includes, confirm irrigation knowledge, and check ARC rules before changing hedges or palms.",
        ],
        bullets: [
          "Get mow, edge, blow, hedge, beds, and haul-away named in the visit.",
          "Request proof of insurance before crews work around pools and parked cars.",
          "For larger installs, get plant lists and a watering plan in writing.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does lawn service typically cost in Naples?",
        answer:
          "A standard mowing visit often runs about $40 to $75. Monthly maintenance commonly lands around $130 to $250, depending on lot size, hedging, and whether beds are included.",
      },
      {
        question: "Should irrigation be part of the landscaping quote?",
        answer:
          "Yes, at least as a check. Ask the crew to flag stuck zones and dry corners rather than only cutting what is already stressed.",
      },
      {
        question: "Do I need HOA approval to change landscaping?",
        answer:
          "Often yes, especially for street-facing hedges, palms, and bed redesigns. Read the ARC rules before plants are ordered.",
      },
    ],
  },
  {
    slug: "impact-windows-doors-cost",
    title: "Impact Windows and Doors Cost Guide for Naples",
    seoTitle: "Impact Windows & Doors Cost in Naples | Naples List",
    summary:
      "Installed impact opening ranges, permit notes, and HOA checks for Naples homes.",
    description:
      "Naples impact windows and doors cost guide with local installed ranges, product-approval notes, and hiring checks.",
    readMinutes: 7,
    tags: ["Cost guide", "Impact glass", "Hurricane"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["impact-windows-doors", "hurricane-shutters"],
    neighborhoodSlugs: ["park-shore", "port-royal", "old-naples"],
    intro:
      "Impact openings are a product-approval, permit, and installation job. In Naples the quote should also cover HOA review, salt-air hardware, and how the crew protects floors and lanais during a whole-house replacement.",
    ranges: [
      { label: "Impact window, installed", range: "$800 to $2,000 per opening" },
      { label: "Impact sliding glass door, installed", range: "$2,500 to $6,500" },
      { label: "Whole-house window replacement", range: "$12,000 to $40,000+" },
      { label: "Larger estate or custom openings", range: "$40,000 to $60,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Salt air, sliders, and insurance paperwork",
        paragraphs: [
          "Gulf-front sliders take wind, salt, and UV. Ask for product-approval numbers and a written opening schedule.",
          "Keep the closed permit for insurance wind-mitigation credits and resale.",
        ],
      },
      {
        heading: "Hiring checklist",
        paragraphs: [
          "Confirm the contractor will pull the permit, look up the Florida license, and secure HOA approval for color and grid pattern.",
        ],
        bullets: [
          "Get sizes, frame color, glass package, and hardware in writing.",
          "Ask how they handle stucco repair, buck condition, and water testing.",
          "Request proof of insurance before the old units come out.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much do impact windows typically cost in Naples?",
        answer:
          "Installed impact windows often run about $800 to $2,000 per opening. Many whole-house projects land around $12,000 to $40,000, with larger or custom homes higher.",
      },
      {
        question: "Do impact windows require a permit in Collier County?",
        answer:
          "Yes. Replacement impact windows and doors generally need a permit, Florida product approval, and an inspection. The contractor should pull the permit.",
      },
      {
        question: "Will impact windows lower my insurance?",
        answer:
          "They can help with wind-mitigation credits, but savings depend on the carrier and the rest of the house. Ask your agent what documentation they need after the permit is closed.",
      },
    ],
  },
  {
    slug: "painting-cost",
    title: "Painting Cost Guide for Naples Homes",
    seoTitle: "Painting Cost Guide for Naples | Naples List",
    summary:
      "Interior, exterior, and cabinet painting ranges for Naples houses, with prep and HOA color notes.",
    description:
      "Naples painting cost guide with local interior and exterior ranges, coastal prep notes, and Collier County hiring checks.",
    readMinutes: 6,
    tags: ["Cost guide", "Painting", "Coastal"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["painting"],
    neighborhoodSlugs: ["old-naples", "north-naples", "park-shore"],
    intro:
      "Sun, salt air, and afternoon storms shorten paint life on Naples exteriors. Interior work is more about prep, ceiling height, and furniture. Either way, the quote should name products, coats, and who moves the patio furniture.",
    ranges: [
      { label: "Interior repaint, typical single-story home", range: "$5,500 to $9,500" },
      { label: "Interior painting", range: "$3 to $7 per sq ft of painted surface" },
      { label: "Exterior repaint, typical single-family home", range: "$6,500 to $15,000" },
      { label: "Cabinet painting or refinishing", range: "$3,000 to $8,000" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Coastal prep is the job",
        paragraphs: [
          "Chalky stucco, mildew, and irrigation overspray have to come off before coating. A cheaper one-coat refresh fails first on west walls.",
        ],
      },
      {
        heading: "Hiring checklist",
        paragraphs: [
          "Ask for the paint brand, product line, number of coats, and HOA color approval before the crew starts.",
        ],
        bullets: [
          "Get rooms or elevations, ceilings, trim, and drywall repair in the scope.",
          "Request proof of insurance before ladders go up.",
          "Ask how they protect pavers, pool cages, and landscaping.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does it typically cost to paint a house in Naples?",
        answer:
          "A typical single-story interior repaint often lands around $5,500 to $9,500. Exterior work commonly runs about $6,500 to $15,000, depending on size, stories, and prep.",
      },
      {
        question: "Do painters need a Florida state license?",
        answer:
          "Painting-only work is not licensed by the state the way electrical or HVAC work is. Still collect insurance certificates, a written scope, and a local business tax receipt.",
      },
      {
        question: "Do I need HOA approval to repaint in Naples?",
        answer:
          "Many associations require ARC approval for exterior colors. Get that approval before the crew starts. Interior work usually does not need HOA review.",
      },
    ],
  },
  {
    slug: "naples-hurricane-season-prep-checklist",
    title: "Naples Hurricane-Season Prep Checklist",
    seoTitle: "Naples Hurricane-Season Prep Checklist | Naples List",
    summary:
      "Pre-storm, 72-hour, and post-storm steps for Naples and Collier County homes, including shutters, generators, roofs, and flood readiness.",
    description:
      "Naples hurricane-season prep checklist with pre-storm, 72-hour, and post-storm steps for Collier County homes.",
    readMinutes: 9,
    tags: ["Checklist", "Hurricane", "Storm"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: [
      "hurricane-shutters",
      "impact-windows-doors",
      "roofing",
      "water-damage-restoration",
      "hvac",
      "plumbing",
      "tree-services",
      "lawn-landscaping",
      "pool",
    ],
    neighborhoodSlugs: ["port-royal", "park-shore", "old-naples", "pelican-bay"],
    intro:
      "Hurricane season in Naples is a house plan, not a grocery run. Use this checklist for impact glass or shutters, generator and surge protection, roof and gutter inspection, flood readiness, and lanai or pool prep. Collier County alerts still control evacuation. This list is home prep, not official emergency instruction.",
    sections: [
      {
        heading: "Before the season starts",
        paragraphs: [
          "Do the slow work in spring, while crews still have calendar space. Photograph the house, store digital copies of insurance papers, and name who can enter if you are out of town.",
        ],
        bullets: [
          "Cycle every shutter, confirm motors, and clear sand from tracks. If openings are unprotected, price impact glass or a shutter plan.",
          "Book a roof and gutter inspection. Clear valleys, boots, and downspouts.",
          "Test the generator, store fuel safely, and add surge protection at the panel and for the AC.",
          "Know the water-main shutoff, and photograph the electrical panel and water heater.",
          "Trim trees away from the roof and pool cage, and plan lanai furniture storage.",
        ],
      },
      {
        heading: "72 hours before landfall",
        paragraphs: [
          "When Collier County or the National Hurricane Center puts Naples in a watch or warning, finish the house list before roads and stores fill.",
        ],
        bullets: [
          "Deploy shutters or confirm impact openings are locked. Bring in lanai furniture, planters, and pool toys.",
          "Fill the cars, charge battery packs, and set the refrigerator colder.",
          "Move valuables and documents off the floor in flood-prone rooms.",
          "If you evacuate, shut the water main if a plumber has shown you the valve, and leave the AC on a modest cooling set point unless officials say otherwise.",
          "Confirm the pool pump schedule and clear the cage roof drains if it is safe to do so.",
        ],
      },
      {
        heading: "After the storm",
        paragraphs: [
          "Wait for official all-clear before driving. Photograph damage before cleanup, and treat standing water as a drying job.",
        ],
        bullets: [
          "Check the roof, soffits, and ceilings for leaks. Call a restoration crew if water entered.",
          "Do not run a wet AC or generator indoors. Have HVAC and electrical checked if power surged.",
          "Look for downed lines and damaged trees before walking the yard.",
          "Keep receipts, photos, and moisture logs for the insurer.",
        ],
      },
    ],
    faqs: [
      {
        question: "When should Naples homeowners start hurricane prep?",
        answer:
          "Start in spring. Shutter service, roof inspections, and generator work book up once a storm is named. Use June through November as the active window, and keep a 72-hour list on the refrigerator.",
      },
      {
        question: "Should a vacant Naples house keep the AC on during hurricane season?",
        answer:
          "Yes for humidity, unless you are shutting the house for a different reason. Pair cooling with a clear drain line. After a storm, do not restart a wet system until it is checked.",
      },
      {
        question: "Who should deploy shutters if I am out of town?",
        answer:
          "Name a local contact or home-watch service in writing, and leave keys or codes they already use. Motors and tracks should be cycled before you leave, not for the first time in a watch.",
      },
      {
        question: "What should I do first if water entered the house?",
        answer:
          "If it is safe, stop the source, photograph the damage, and call a water-damage restoration crew for extraction and drying. Waiting in Naples humidity turns a dry-out into mold work.",
      },
    ],
  },
  {
    slug: "snowbird-house-closing-checklist",
    title: "Snowbird House-Closing Checklist for Naples",
    seoTitle: "Snowbird House-Closing Checklist | Naples List",
    summary:
      "A summer closing list for seasonal Naples owners: AC humidistat, water shutoff, shutters, pool, lawn, pest, and home-watch visits.",
    description:
      "Snowbird house-closing checklist for seasonal Naples homeowners leaving for summer, with AC, water, storm, pool, and home-watch steps.",
    readMinutes: 8,
    tags: ["Checklist", "Snowbird", "Summer"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: [
      "hvac",
      "plumbing",
      "hurricane-shutters",
      "pool",
      "lawn-landscaping",
      "pest-control",
      "cleaning",
    ],
    neighborhoodSlugs: ["pelican-bay", "park-shore", "north-naples", "old-naples"],
    intro:
      "Seasonal Naples owners leave in spring and come back to humidity, irrigation, and hurricane season. Close the house with a written plan: AC on a humidistat, water and water-heater decisions, shutter and lanai prep, and named vendors for pool, lawn, pest, and home-watch visits.",
    sections: [
      {
        heading: "AC, humidity, and drain lines",
        paragraphs: [
          "Set cooling around 76 to 78 F with a humidistat if the system has one. Clear the condensate drain line before you leave, and change the filter. A closed Collier County house with the AC off is a mold invitation.",
        ],
        bullets: [
          "Confirm the thermostat or humidistat set point in writing with whoever holds keys.",
          "Ask the HVAC tech to check the drain line, pan, and float switch.",
          "Leave interior doors open so air can move through closets.",
        ],
      },
      {
        heading: "Water, water heater, and leak risk",
        paragraphs: [
          "Know the house main shutoff. Many owners shut the domestic main, leave irrigation on its own valve, and set the water heater to vacation or off after a plumber confirms the procedure for that tank.",
        ],
        bullets: [
          "Photograph the main, the water heater valves, and the irrigation clock.",
          "Run a final leak check under sinks and at supply lines.",
          "Ask home-watch to look for ceiling stains and musty closets on each visit.",
        ],
      },
      {
        heading: "Storm, lanai, pool, lawn, pest, and vehicles",
        paragraphs: [
          "Hurricane season overlaps the empty months. Leave a shutter plan, store lanai furniture, and keep pool, lawn, and pest routes active.",
        ],
        bullets: [
          "Cycle shutters or confirm impact openings, and name who will deploy protection.",
          "Store lanai cushions and loose furniture, and check the cage door latches.",
          "Keep pool service on a summer schedule, not a pause.",
          "Keep lawn and irrigation visits, and leave pest service running.",
          "Check the garage: battery tenders, tire pressure, and a dry floor. Unplug what you can.",
          "Book home-watch visits on a written calendar, with photo notes after storms.",
        ],
      },
    ],
    faqs: [
      {
        question: "What AC setting should a snowbird leave in a Naples house?",
        answer:
          "Many seasonal owners leave cooling around 76 to 78 F, use a humidistat if available, and clear the drain line before departure. Confirm the set point with your HVAC tech and home-watch contact.",
      },
      {
        question: "Should I shut off the water main when I leave Naples for the summer?",
        answer:
          "Many owners shut the domestic main to limit leak damage, while keeping irrigation on a separate valve. Have a plumber show you the valves, and tell home-watch what stays live.",
      },
      {
        question: "Do I still need pool, lawn, and pest service if the house is empty?",
        answer:
          "Yes. Summer heat, rain, and vacancy are exactly when pools turn, lawns fail HOA standards, and pests move into garages. Keep written schedules and a local contact.",
      },
      {
        question: "How often should home-watch visit a closed Naples house?",
        answer:
          "A common pattern is a visit every one to two weeks, plus an extra check after heavy rain or a named storm. Ask for photos of the AC thermostat, ceilings, and any water on the floor.",
      },
    ],
  },
  {
    slug: "home-watch-cost",
    title: "Home Watch Cost Guide for Naples",
    seoTitle: "Home Watch Cost Guide for Naples | Naples List",
    summary:
      "Local per-visit home watch rates, storm check pricing, and Collier County hiring checks for seasonal Naples homeowners.",
    description:
      "Naples home watch cost guide with local per-visit rates, storm check pricing, and Collier County hiring checks for seasonal homeowners.",
    readMinutes: 6,
    tags: ["Cost guide", "Home Watch", "Snowbird"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["home-watch", "hvac", "pool", "hurricane-shutters", "pest-control"],
    neighborhoodSlugs: ["pelican-bay", "park-shore", "north-naples", "port-royal"],
    intro:
      "Seasonal Naples homes sit empty through the humid summer and hurricane season. Price a standard visit separately from storm checks and vendor waits, and confirm who holds your keys before you leave.",
    quickAnswer:
      "Naples and Collier County home watch typically costs about $30 to $75 per visit, with some plans reaching about $130 for larger homes. Most seasonal owners book weekly or biweekly visits. Florida has no state home watch license, so verify NHWA accreditation, bonding, and general liability insurance before handing over keys.",
    priceTable: [
      { label: "Standard visit, condo", range: "About $30 to $60 per visit" },
      { label: "Standard visit, single-family home", range: "About $50 to $75 per visit" },
      { label: "Larger homes, up to about 5,000 sq ft", range: "Up to about $90 to $130 per visit" },
      { label: "Weekly schedule (about 4 visits per month)", range: "About $120 to $360 per month" },
      { label: "Biweekly schedule (about 2 visits per month)", range: "About $60 to $190 per month" },
      { label: "Emergency or hurricane visit", range: "Often double the basic visit rate" },
      { label: "Hurricane package, pre-storm and post-storm visits", range: "About $450 to $600 per storm, by home size" },
      { label: "Vendor, contractor, or delivery wait (key holder)", range: "About $40 to $70 per hour, often with a one-hour minimum" },
    ],
    priceDisclaimer:
      "These figures are typical Naples and Collier County market ranges based on published local provider price lists, not quotes or guarantees. Final cost varies by home size, visit frequency, and scope.",
    sections: [
      {
        heading: "Why Naples and Collier County homes need scheduled checks",
        paragraphs: [
          "Cooling runs most of the year in Naples, and indoor humidity climbs quickly if the AC stops or the condensate drain clogs. Mold can start in closets and on drywall before anyone notices, and a slow leak can run for weeks in an empty home.",
          "Insurance is the second reason. Florida has no statewide vacancy rule that applies to every policy. Many HO-3 forms, including the Citizens Property Insurance HO-3, exclude theft and vandalism after a dwelling has been vacant for more than 30 consecutive days. Other carriers use 30 to 60 days, and some add inspection duties for empty homes. A furnished snowbird home is often treated as unoccupied rather than vacant, but your policy's definitions decide. Read the vacancy language and keep dated photo reports.",
          "Storm season is the third reason. Atlantic hurricane season runs June 1 to November 30, overlapping the months many seasonal owners are away. Lanai furniture, pool cages, and shutters need a look before and after a named storm.",
          "Seasonal owners often leave in spring and return in late fall, so set visits before departure.",
        ],
      },
      {
        heading: "What a standard home watch inspection covers",
        paragraphs: [
          "Ask for the written checklist before signing.",
        ],
        bullets: [
          "Interior: AC operation, thermostat or humidistat setting, and humidity reading.",
          "Interior: condensate drain line and signs of water around the air handler.",
          "Interior: water heater, under-sink supply lines, toilets, and visible plumbing.",
          "Interior: ceilings, walls, and floors for stains or moisture.",
          "Interior: breaker panel and smoke or CO detectors where accessible.",
          "Interior: pest activity, unusual odors, and door, window, and alarm security.",
          "Exterior: roof edges, gutters, and visible storm damage from the ground.",
          "Exterior: lanai, pool cage, screens, and cage door latches.",
          "Exterior: pool water level and equipment, if the home has a pool.",
          "Exterior: landscaping, irrigation, and HOA appearance standards.",
          "Exterior: mail, packages, and flyers that signal an empty home.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Florida issues no state license for home watch, so these checks replace a license lookup.",
        ],
        bullets: [
          "NHWA accreditation. NHWA says accredited members pass background checks on company principals, carry liability insurance, hold proper bonding, and commit to its Code of Ethics. Confirm on the NHWA directory.",
          "Active Florida LLC on Sunbiz. Confirm the business is active on sunbiz.org and the principals match your contact.",
          "General liability insurance and a surety bond. Ask for a certificate and confirm it with the insurer. Bonding is voluntary, which makes it a useful signal.",
          "Local business tax receipt. Ask for the current Collier County or city receipt.",
          "Timestamped photo reports. Require a report after every visit, with photos of the thermostat, ceilings, and any problem.",
          "Hurricane and vendor-access protocol. Get the storm plan, shutter and lanai duties, and storm check fees in writing. Confirm gate access, key storage, and how contractors are let in.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does home watch cost in Naples?",
        answer:
          "Typical Naples and Collier County market ranges run about $30 to $75 per visit, and some plans for larger homes reach about $90 to $130 per visit. Weekly service often lands around $120 to $360 per month, and biweekly around $60 to $190 per month. Price depends on home size, visit frequency, and whether the home has a pool.",
      },
      {
        question: "How often should a home watch service visit my Naples home?",
        answer:
          "Most seasonal owners choose weekly or biweekly visits, plus an extra check after heavy rain or a named storm. Weekly visits find a failed AC or a slow leak sooner, which matters most in summer humidity. Check your insurance policy for any inspection requirement before you pick a schedule.",
      },
      {
        question: "Does Florida require a license for home watch companies?",
        answer:
          "No. Florida has no state home watch license. Verify NHWA accreditation, an active Florida business on Sunbiz, general liability insurance, and a surety bond, and ask for timestamped photo reports after every visit.",
      },
      {
        question: "Does homeowners insurance require home watch visits in Florida?",
        answer:
          "It depends on the policy. Florida has no statewide vacancy rule. Many HO-3 forms, including Citizens, exclude theft and vandalism after more than 30 consecutive vacant days, and other carriers use 30 to 60 days or set their own inspection duties. Read your policy and ask your agent what documentation they expect.",
      },
    ],
    relatedGuideSlugs: [
      "snowbird-house-closing-checklist",
      "naples-hurricane-season-prep-checklist",
      "ac-repair-hvac-service-cost",
      "mold-inspection-remediation-cost",
    ],
  },
];

export function listHomeownerGuides(): HomeownerGuide[] {
  return HOMEOWNER_GUIDES;
}

export function getHomeownerGuide(slug: string): HomeownerGuide | undefined {
  return HOMEOWNER_GUIDES.find((guide) => guide.slug === slug);
}

export function homeownerGuideSlugs(): string[] {
  return HOMEOWNER_GUIDES.map((guide) => guide.slug);
}
