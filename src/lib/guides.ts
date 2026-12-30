import { LONGTAIL_10_GUIDES } from "./longtail-10-guides";

export type GuideFaq = {
  question: string;
  answer: string;
};

export type GuideRange = {
  label: string;
  range: string;
};

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  blocks?: GuideBlock[];
};

export type GuideHowToStep = {
  name: string;
  text: string;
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
  eyebrow?: string;
  aboutPlace?: string;
  howToSteps?: GuideHowToStep[];
  listedProsCategory?: string;
};

const PUBLISHED = "2026-12-28";
const SHIPPED = "2026-12-29";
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
    dateModified: SHIPPED,
    categorySlugs: ["air-duct-dryer-vent-cleaning", "hvac"],
    neighborhoodSlugs: ["pelican-bay", "north-naples", "old-naples"],
    intro:
      "Coastal humidity, long AC seasons, and lint in a hot laundry closet make duct and dryer-vent work a practical Naples maintenance item. Use the ranges below to sanity-check a quote, then hire against a written scope.",
    quickAnswer:
      "Whole-home air duct cleaning for a typical single-system Naples home often lands around $300 to $600, and standalone dryer vent cleaning commonly runs $100 to $200. A duct and dryer vent package is listed at $350 to $750. Larger homes, a second system, and heavy buildup cost more.",
    ranges: [
      { label: "Whole-home air duct cleaning, one system", range: "$300 to $600" },
      { label: "Standalone dryer vent cleaning", range: "$100 to $200" },
      { label: "Duct and dryer vent package", range: "$350 to $750" },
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
    relatedGuideSlugs: [
      "ac-repair-hvac-service-cost",
      "mold-inspection-remediation-cost",
      "5000-ac-rule-naples-florida",
      "snowbird-house-closing-checklist",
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
    dateModified: SHIPPED,
    categorySlugs: ["hvac", "air-duct-dryer-vent-cleaning"],
    neighborhoodSlugs: ["north-naples", "pelican-bay", "port-royal"],
    intro:
      "Naples houses run cooling most of the year. A useful HVAC quote separates a drain-line clog, a capacitor, and a full replacement, and it names who pulls the Collier County permit if equipment changes.",
    quickAnswer:
      "A Naples AC diagnostic or service call often runs about $95 to $195, and common repairs such as a capacitor, contactor, or drain-line clearing commonly land around $150 to $650. Central system replacement for a typical single-family home is listed at $7,500 to $16,000 or more. Look up the Florida CAC license before hiring.",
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
          "See what AC changeout permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#ac-replacement).",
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
    relatedGuideSlugs: [
      "5000-ac-rule-naples-florida",
      "air-duct-dryer-vent-cleaning-cost",
      "mold-inspection-remediation-cost",
      "snowbird-house-closing-checklist",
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
    dateModified: SHIPPED,
    categorySlugs: ["pool"],
    neighborhoodSlugs: ["briarwood", "port-royal", "park-shore"],
    intro:
      "Naples pools fight heat, afternoon storms, and summer vacancy. Price weekly service separately from a green-to-clean recovery, a pump replacement, or cage work after a storm.",
    quickAnswer:
      "Weekly residential pool service in Naples often lands around $90 to $160 per month, depending on pool size, screen enclosure, and whether chemicals are included. A green-to-clean recovery commonly runs about $250 to $600, and pump, filter, or salt-cell repair is listed at $180 to $1,200. Keep summer service running if the house sits empty.",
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
          "See what new-pool permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#pool-new-construction).",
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
    relatedGuideSlugs: [
      "snowbird-house-closing-checklist",
      "naples-hurricane-season-prep-checklist",
      "home-watch-cost",
      "lawn-landscaping-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["roofing", "hurricane-shutters"],
    neighborhoodSlugs: ["old-naples", "port-royal", "north-naples"],
    intro:
      "A Naples roof quote should separate a leak trace, a tile or shingle repair, and a hurricane inspection. Wind, salt air, and summer storms find the same flashing, valleys, and fastener lines every season.",
    quickAnswer:
      "A pre-storm or insurance roof inspection in Naples often lands around $150 to $450, and roof leak diagnosis about $150 to $400. Minor tile, shingle, or flashing repair commonly runs $350 to $1,500, and larger repairs after wind or water intrusion are listed at $1,500 to $8,000 or more. Most roof repair needs a permit and a licensed contractor.",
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
          "See what roof replacement permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#roof-replacement).",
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
    relatedGuideSlugs: [
      "naples-hurricane-season-prep-checklist",
      "hurricane-shutters-cost",
      "impact-windows-doors-cost",
      "water-damage-restoration-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["plumbing", "hvac"],
    neighborhoodSlugs: ["north-naples", "old-naples", "briarwood", "golden-gate-estates"],
    intro:
      "Hard water, irrigation tie-ins, and vacant summer houses shape most Naples plumbing calls. Separate a drain clear, a fixture repair, and a water heater replacement, and know where the main shutoff lives before you leave town. For hourly rates, license checks, slab leaks, and repiping, see the [Naples plumber cost and license guide](/guides/plumber-cost-naples-florida).",
    quickAnswer:
      "A plumbing service call in Naples often runs about $95 to $195, and drain clearing commonly lands around $150 to $450. Fixture, valve, or supply-line repair is listed at $175 to $650, and tank water heater replacement often lands around $1,200 to $2,800. Look up the Florida CFC or RF plumbing license and ask who pulls the water heater permit.",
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
          "See what water heater permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#water-heater-replacement).",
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
    relatedGuideSlugs: [
      "plumber-cost-naples-florida",
      "snowbird-house-closing-checklist",
      "water-damage-restoration-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["pest-control", "lawn-landscaping"],
    neighborhoodSlugs: ["briarwood", "north-naples", "old-naples"],
    intro:
      "Naples pest work is a humidity and landscape story: ants after rain, rodents in vacant garages, and subterranean termites in older wood. Price a monthly route separately from a WDO inspection or tenting job.",
    quickAnswer:
      "A routine pest visit in Naples often lands around $40 to $75. A termite or WDO inspection commonly runs $75 to $175, and localized termite treatment about $400 to $1,500. Whole-house tent fumigation often runs about $1,200 to $3,500 or more. Look up the pest-control license and keep summer service running if the house sits empty.",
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
    relatedGuideSlugs: [
      "lawn-landscaping-cost",
      "snowbird-house-closing-checklist",
      "home-watch-cost",
      "mold-inspection-remediation-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["water-damage-restoration", "mold-inspection-remediation", "plumbing"],
    neighborhoodSlugs: ["old-naples", "pelican-bay", "port-royal", "east-naples"],
    intro:
      "Naples water losses come from supply lines, AC drain pans, roof leaks, and storm surge or wind-driven rain. The first job is extraction and drying. Rebuild comes after moisture readings say the structure is dry.",
    quickAnswer:
      "Limited emergency water extraction in Naples can start around $500 to $1,500, and drying and moisture monitoring for a typical room often lands around $1,500 to $4,000. Larger multi-room mitigation is listed at $4,000 to $12,000 or more. Start drying promptly, because Naples humidity can turn a dry-out into mold work.",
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
          "Stop the source if it is safe, photograph the water line, and move what you can without walking through contaminated water. Call the insurer early, then get a written moisture map. For the first-hour sequence, see [Emergency Water Damage in Naples: What to Do First](/guides/emergency-water-damage-naples-florida).",
          "Closed summer houses hide slow leaks. A musty closet or a stained ceiling after a storm is a drying job first, not a paint job.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Ask for daily moisture logs, equipment lists, and a written drying goal. If mold remediation starts, Florida licensing applies. Look up credentials on myfloridalicense.com. See the [Mold Inspection and Remediation Cost Guide](/guides/mold-inspection-remediation-cost).",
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
      {
        question: "What affects water damage restoration cost in Naples?",
        answer:
          "Five main factors move a Naples water restoration bill: the size of the affected area, the category of water involved, how long materials stayed wet before extraction started, how many days dehumidifiers and air movers must run to hit dry readings, and the separate rebuild scope for drywall, flooring, or cabinetry. Typical local ranges start around $500 to $1,500 for limited extraction, $1,500 to $4,000 for drying and moisture monitoring in a typical room, and $4,000 to $12,000 or more for larger multi-room mitigation.",
      },
    ],
    relatedGuideSlugs: [
      "emergency-water-damage-naples-florida",
      "mold-inspection-remediation-cost",
      "plumbing-water-heater-cost",
      "roof-repair-hurricane-inspection-cost",
      "naples-hurricane-season-prep-checklist",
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
    dateModified: SHIPPED,
    categorySlugs: ["mobile-detailing-ceramic-coating"],
    neighborhoodSlugs: ["park-shore", "port-royal", "pelican-bay"],
    intro:
      "Gulf sun, sprinkler minerals, and afternoon storms are hard on paint and glass. A mobile detailer who works at the house is convenient. A coating job still needs shade, a clean surface, and a written warranty.",
    quickAnswer:
      "A mobile maintenance wash and interior refresh in Naples often runs about $125 to $250, and a full interior and exterior detail commonly lands around $200 to $450. Paint correction is listed at $400 to $1,200, and professional ceramic coating at $800 to $2,300. Ask for the coating product, layers, and written warranty.",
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
    relatedGuideSlugs: [
      "snowbird-house-closing-checklist",
      "home-watch-cost",
      "painting-cost",
      "pool-service-repair-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["mold-inspection-remediation", "water-damage-restoration", "hvac"],
    neighborhoodSlugs: ["pelican-bay", "old-naples", "north-naples"],
    intro:
      "Collier County humidity, summer vacancies, and AC drain issues make mold a moisture problem first. Separate the inspection from the cleanup, and keep the assessor independent from the remediator when the job is more than a small spot.",
    quickAnswer:
      "A residential mold inspection in the Naples area often lands around $250 to $700, and lab samples, if recommended, commonly add about $250 to $500. Limited remediation is listed at $1,500 to $3,500, and larger remediation with containment at $3,500 to $6,000 or more. Use a Florida-licensed mold assessor and remediator, and fix the moisture source first.",
    ranges: [
      { label: "Residential mold inspection", range: "$250 to $700" },
      { label: "Lab samples, when recommended", range: "$250 to $500" },
      { label: "Limited remediation", range: "$1,500 to $3,500" },
      { label: "Larger remediation with containment", range: "$3,500 to $6,000+" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "What mold remediation costs in Naples",
        paragraphs: [
          "In Naples, typical mold remediation ranges fall into two broad bands. Limited remediation for a contained area such as a closet wall, a single vanity cabinet, or a small section around an AC air handler commonly runs about $1,500 to $3,500. Larger remediation with full plastic containment, negative air machines, HEPA scrubbing, and multi-room material removal often runs $3,500 to $6,000 or more. A residential mold inspection before cleanup typically costs $250 to $700, with lab samples adding $250 to $500 when recommended.",
          "Several site conditions push a Naples quote from the lower band to the higher band:",
        ],
        bullets: [
          "**Hidden moisture behind drywall or cabinets:** A small surface spot on a bathroom wall or behind a kitchen base cabinet often hides wet framing or insulation that expands the cut-out area.",
          "**HVAC air handler or ductwork involvement:** When spores or condensation reach the air handler closet, plenum, or supply ducts, the crew must clean and isolate the mechanical system alongside the living space.",
          "**Containment and equipment days:** Larger jobs require sealed poly barriers, air scrubbers, and commercial dehumidifiers running for several days until moisture meter readings return to dry baseline.",
          "**Drywall and finish rebuild:** Remediation estimates usually cover containment, removal of damaged porous material, HEPA vacuuming, cleaning, and drying. Replacing drywall, baseboards, tile, cabinetry, and paint is normally priced separately.",
        ],
        blocks: [
          {
            type: "p",
            text: "In Naples, typical mold remediation ranges fall into two broad bands. Limited remediation for a contained area such as a closet wall, a single vanity cabinet, or a small section around an AC air handler commonly runs about $1,500 to $3,500. Larger remediation with full plastic containment, negative air machines, HEPA scrubbing, and multi-room material removal often runs $3,500 to $6,000 or more. A residential mold inspection before cleanup typically costs $250 to $700, with lab samples adding $250 to $500 when recommended.",
          },
          { type: "p", text: "Several site conditions push a Naples quote from the lower band to the higher band:" },
          {
            type: "ul",
            items: [
              "**Hidden moisture behind drywall or cabinets:** A small surface spot on a bathroom wall or behind a kitchen base cabinet often hides wet framing or insulation that expands the cut-out area.",
              "**HVAC air handler or ductwork involvement:** When spores or condensation reach the air handler closet, plenum, or supply ducts, the crew must clean and isolate the mechanical system alongside the living space.",
              "**Containment and equipment days:** Larger jobs require sealed poly barriers, air scrubbers, and commercial dehumidifiers running for several days until moisture meter readings return to dry baseline.",
              "**Drywall and finish rebuild:** Remediation estimates usually cover containment, removal of damaged porous material, HEPA vacuuming, cleaning, and drying. Replacing drywall, baseboards, tile, cabinetry, and paint is normally priced separately.",
            ],
          },
          {
            type: "p",
            text: "Always fix the moisture source before cleanup begins. In Collier County homes, the usual triggers are a clogged AC condensate drain, a slow roof or stucco leak, a plumbing drip, or a seasonal home closed up for the summer without humidity control. Cleaning visible growth while wet framing or an active leak remains leads straight to a repeat job. If standing water or an active leak is part of the problem, start with our [Water Damage Restoration Cost Guide for Naples](/guides/water-damage-restoration-cost).",
          },
          {
            type: "p",
            text: "Before signing a contract, verify Florida licensing on myfloridalicense.com. Under Chapter 468, Part XVI, Florida Statutes (s. 468.8411), Florida defines mold assessment and mold remediation around mold growth of greater than 10 square feet and licenses mold assessors (MRSA) and mold remediators (MRSR) through the Department of Business and Professional Regulation (DBPR). Under s. 468.8419(1)(d), a mold assessor is barred from performing or offering mold remediation on a structure that the assessor or the assessor's company assessed within the last 12 months, with a statutory exception for certified Division I contractors under s. 489.105(3). Keeping the inspection and cleanup separate protects your scope and your clearance check. You can compare local companies on our [Mold Inspection and Remediation directory](/services/category/mold-inspection-remediation).",
          },
        ],
      },
      {
        heading: "Find the moisture before the cleanup",
        paragraphs: [
          "AC condensate, a roof leak, a plumbing drip, or a house closed up for the summer are the usual Naples sources. Cleanup without drying is a repeat visit.",
        ],
      },
      {
        heading: "What the inspection report should include",
        paragraphs: [
          "Ask for moisture meter readings by room, photos of each affected area, and a note on the likely moisture source, such as an AC condensate line, a roof leak, a plumbing drip, or a house closed up for the summer. If lab samples are recommended, ask what each sample is meant to confirm. For remediation, ask for a written protocol that names containment, removal, cleaning, drying, and the clearance check, and ask who confirms the area is dry before walls are closed.",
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
      {
        question: "How much does mold remediation cost in Naples?",
        answer:
          "Typical mold remediation in Naples runs about $1,500 to $3,500 for a limited area and $3,500 to $6,000 or more for larger work with containment. Those figures are typical local ranges, not quotes, and hidden moisture, HVAC involvement, or drywall and finish rebuild work can push the total higher.",
      },
    ],
    relatedGuideSlugs: [
      "water-damage-restoration-cost",
      "ac-repair-hvac-service-cost",
      "air-duct-dryer-vent-cleaning-cost",
      "snowbird-house-closing-checklist",
      "mold-remediation-marco-island",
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
    dateModified: SHIPPED,
    categorySlugs: ["hurricane-shutters", "impact-windows-doors"],
    neighborhoodSlugs: ["park-shore", "port-royal", "old-naples", "marco-island"],
    intro:
      "Shutters are a storm plan, an insurance conversation, and often an HOA review. Compare systems by opening size, motorization, and who will actually deploy them when you are out of town.",
    quickAnswer:
      "Installed storm panels in Naples are listed at $10 to $20 per square foot, accordion shutters at $15 to $35, and roll-down shutters at $25 to $65. A whole-house shutter package commonly lands around $5,000 to $25,000 or more. Permanent systems generally need a permit and Florida product approval, and many HOAs review shutters before fabrication.",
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
        heading: "Shutter type and who closes them",
        paragraphs: [
          "Storm panels are the lowest installed cost per square foot, but someone has to lift and bolt each panel before a storm. Accordion shutters stay mounted beside the opening and close by hand. Roll-down shutters can be motorized, which helps when the owner is away, but the motor, switch, and tracks need service. Price the deployment plan with the hardware: name who closes the shutters, where the panel hardware is stored, and how that person gets in if you are out of town.",
        ],
      },
      {
        heading: "Collier County hiring checklist",
        paragraphs: [
          "Ask for Florida Product Approval numbers, a permit plan, and HOA or ARC approval before fabrication. Compare [hurricane shutter installers in Naples](/services/category/hurricane-shutters).",
          "See what shutter and storm-protection permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#shutters-storm-protection).",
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
    relatedGuideSlugs: [
      "impact-windows-doors-cost",
      "impact-window-rebates-naples-florida",
      "naples-hurricane-season-prep-checklist",
      "roof-repair-hurricane-inspection-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["lawn-landscaping", "tree-services"],
    neighborhoodSlugs: ["briarwood", "north-naples", "pelican-bay", "golden-gate-estates"],
    intro:
      "Sandy soil, irrigation clocks, and HOA landscape standards shape most Naples yards. Price the weekly visit separately from design, drainage, and plant replacement after a hard summer.",
    quickAnswer:
      "A weekly or biweekly mowing visit in Naples often runs about $40 to $75, and monthly lawn maintenance commonly lands around $130 to $250. An irrigation service call is listed at $95 to $250, and a landscape refresh or bed renovation at $1,500 to $8,000 or more. Many HOAs require ARC approval before changing street-facing hedges, palms, or beds.",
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
    relatedGuideSlugs: [
      "pest-control-termite-cost",
      "snowbird-house-closing-checklist",
      "pool-service-repair-cost",
      "home-watch-cost",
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
    dateModified: SHIPPED,
    categorySlugs: ["impact-windows-doors", "hurricane-shutters"],
    neighborhoodSlugs: ["park-shore", "port-royal", "old-naples"],
    intro:
      "Impact openings are a product-approval, permit, and installation job. In Naples the quote should also cover HOA review, salt-air hardware, and how the crew protects floors and lanais during a whole-house replacement.",
    quickAnswer:
      "Installed impact windows in Naples often run about $800 to $2,000 per opening, and an impact sliding glass door about $2,500 to $6,500. Many whole-house replacements land around $12,000 to $40,000 or more, with larger or custom homes higher. Replacement generally needs a permit, Florida product approval, and an inspection.",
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
          "Keep the closed permit for insurance wind-mitigation credits and resale. See [Florida Impact Window Rebates, Insurance Credits & ROI in Naples](/guides/impact-window-rebates-naples-florida) and the [Hurricane Shutter Cost Guide for Naples](/guides/hurricane-shutters-cost).",
        ],
      },
      {
        heading: "Hiring checklist",
        paragraphs: [
          "Confirm the contractor will pull the permit, look up the Florida license, and secure HOA approval for color and grid pattern. The Collier County PRSD permit checklist requires Florida Product Approval or Miami-Dade NOA numbers. Confirm an active Florida contractor license under s. 489.105 on myfloridalicense.com.",
          "See what window and door permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#windows-doors-only).",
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
      {
        question: "What affects impact window cost in Naples?",
        answer:
          "Impact window and door pricing in Naples is driven by frame material (vinyl versus thermally broken or coastal aluminum), the laminated glass and Low-E tint package, opening size and design-pressure rating, any structural buck or stucco repair needed during removal, and the mix of standard windows versus large impact sliding glass doors ($2,500 to $6,500 typical per slider compared with $800 to $2,000 per window opening). For current grant eligibility under My Safe Florida Home (limited to low-income or moderate-income households since the 2026 law change, with the new portal accepting applications per the December 22, 2026 update), the up-to-$500 Florida sales tax refund (July 1, 2026 through June 30, 2029), and confirmation that the federal Section 25C window tax credit expired after December 31, 2025, see our [Florida Impact Window Rebates Guide](/guides/impact-window-rebates-naples-florida).",
      },
    ],
    relatedGuideSlugs: [
      "impact-window-rebates-naples-florida",
      "hurricane-shutters-cost",
      "naples-hurricane-season-prep-checklist",
      "roof-repair-hurricane-inspection-cost",
      "hurricane-shutters-marco-island",
    ],
  },
  {
    slug: "painting-cost",
    title: "Painting Cost Guide for Naples Homes",
    seoTitle: "Exterior Painting Cost in Naples, FL | Naples List",
    summary:
      "Interior, exterior, and cabinet painting ranges for Naples houses, with prep and HOA color notes.",
    description:
      "Exterior painting cost in Naples: typical repaint range, stucco and mildew prep, HOA color approval, hiring checks, and 8 listed Naples painting pros.",
    readMinutes: 6,
    tags: ["Cost guide", "Painting", "Coastal"],
    datePublished: PUBLISHED,
    dateModified: SHIPPED,
    categorySlugs: ["painting"],
    neighborhoodSlugs: ["old-naples", "north-naples", "park-shore"],
    intro:
      "Sun, salt air, and afternoon storms shorten paint life on Naples exteriors. Interior work is more about prep, ceiling height, and furniture. Either way, the quote should name products, coats, and who moves the patio furniture.",
    quickAnswer:
      "A typical single-story interior repaint in Naples often lands around $5,500 to $9,500, or about $3 to $7 per square foot of painted surface. An exterior repaint commonly runs about $6,500 to $15,000, and cabinet painting or refinishing $3,000 to $8,000. Chalky stucco, mildew, and irrigation overspray must come off before coating.",
    ranges: [
      { label: "Interior repaint, typical single-story home", range: "$5,500 to $9,500" },
      { label: "Interior painting", range: "$3 to $7 per sq ft of painted surface" },
      { label: "Exterior repaint, typical single-family home", range: "$6,500 to $15,000" },
      { label: "Cabinet painting or refinishing", range: "$3,000 to $8,000" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "Exterior painting cost in Naples",
        paragraphs: [
          "An exterior repaint for a typical single-family home in Naples commonly runs about $6,500 to $15,000. Where a house lands in that range depends on square footage, whether it is one or two stories, how much stucco repair and surface prep is required, whether elastomeric coatings are used on stucco walls, and any HOA color or finish requirements. Larger two-story homes, heavy trim detail, or extensive fascia and soffit work push quotes toward the upper end.",
        ],
        blocks: [
          {
            type: "p",
            text: "An exterior repaint for a typical single-family home in Naples commonly runs about $6,500 to $15,000. Where a house lands in that range depends on square footage, whether it is one or two stories, how much stucco repair and surface prep is required, whether elastomeric coatings are used on stucco walls, and any HOA color or finish requirements. Larger two-story homes, heavy trim detail, or extensive fascia and soffit work push quotes toward the upper end.",
          },
          {
            type: "p",
            text: "Coastal prep determines how long a Naples exterior coat lasts. Afternoon sun, high UV, salt air, and daily irrigation punish exterior stucco, especially on west-facing walls and garage elevations. Before any primer or topcoat goes on, the crew must wash off chalky oxidized stucco, algae and mildew, and mineral staining from irrigation overspray. Skipping thorough washing or trying to stretch a single finish coat saves money up front but usually peels or fades early on sun-baked elevations.",
          },
          { type: "p", text: "Before hiring, ask for a written scope that spells out each step:" },
          {
            type: "ul",
            items: [
              "**Pressure wash and mildew treatment** for all stucco walls, soffits, and trim.",
              "**Stucco crack repair and caulking** around windows, doors, sliders, and trim joints.",
              "**Sealer or primer specification** matched to chalky stucco surfaces.",
              "**Exact paint brand, product line, sheen, and number of finish coats.**",
              "**Protection plan** for pavers, pool cages, lanais, and plantings.",
            ],
          },
          {
            type: "p",
            text: "Florida does not issue a state license for painting-only work the way it does for HVAC or electrical trades. To protect your home, verify active general liability and workers compensation insurance certificates, ask for a local Collier County business tax receipt (issued through the Collier County Tax Collector), and secure written HOA Architectural Review Committee (ARC) color approval before the crew stages ladders. You can browse local crews on our [Naples Painting directory](/services/category/painting), or read our [North Naples Exterior Painting Guide](/guides/exterior-painting-north-naples) for inland community and HOA scheduling notes.",
          },
        ],
      },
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
      {
        question: "How much does exterior painting cost in Naples?",
        answer:
          "An exterior repaint for a typical single-family home in Naples commonly runs about $6,500 to $15,000. Final pricing varies with home size, number of stories, stucco crack repair and prep, coating system, and HOA color requirements.",
      },
    ],
    relatedGuideSlugs: [
      "exterior-painting-north-naples",
      "roof-repair-hurricane-inspection-cost",
      "impact-windows-doors-cost",
      "water-damage-restoration-cost",
      "mold-inspection-remediation-cost",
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
    dateModified: SHIPPED,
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
    neighborhoodSlugs: [
      "port-royal",
      "park-shore",
      "old-naples",
      "pelican-bay",
      "east-naples",
      "marco-island",
    ],
    intro:
      "Hurricane season in Naples is a house plan, not a grocery run. Use this checklist for impact glass or shutters, generator and surge protection, roof and gutter inspection, flood readiness, and lanai or pool prep. Collier County alerts still control evacuation. This list is home prep, not official emergency instruction.",
    quickAnswer:
      "Start Naples hurricane prep in spring, before shutter, roof, and generator work books up. Hurricane season runs June 1 through November 30. Before a storm, deploy shutters or confirm impact openings and store lanai furniture. If water enters, photograph the damage and start drying. Collier County alerts control evacuation.",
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
          "If it is safe, stop the source, photograph the damage, and call a water-damage restoration crew for extraction and drying. Waiting in Naples humidity turns a dry-out into mold work. See [Emergency Water Damage in Naples: What to Do First](/guides/emergency-water-damage-naples-florida).",
      },
    ],
    relatedGuideSlugs: [
      "hurricane-shutters-cost",
      "impact-windows-doors-cost",
      "roof-repair-hurricane-inspection-cost",
      "snowbird-house-closing-checklist",
      "emergency-water-damage-naples-florida",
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
    dateModified: SHIPPED,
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
    quickAnswer:
      "Before leaving a Naples house for the summer, set cooling around 76 to 78 F and clear the condensate drain line. Many owners shut the domestic water main and leave irrigation on a separate valve. Keep pool, lawn, and pest service running. Home watch commonly visits every one to two weeks, plus after heavy rain or a named storm.",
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
    relatedGuideSlugs: [
      "home-watch-cost",
      "naples-hurricane-season-prep-checklist",
      "pool-service-repair-cost",
      "plumbing-water-heater-cost",
      "plumber-cost-naples-florida",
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
  {
    slug: "impact-window-rebates-naples-florida",
    title: "Florida Impact Window Rebates, Insurance Credits & ROI in Naples",
    seoTitle: "Impact Windows Rebates Naples Florida | Naples List",
    summary:
      "My Safe Florida Home grant status, the $500 sales tax refund, wind mitigation credits, and honest Naples impact-window ROI math.",
    description:
      "Can you get a rebate for impact windows in Florida? Naples 2026 guide: My Safe Florida Home grants, $500 sales tax refund, wind credits, and ROI.",
    readMinutes: 12,
    tags: ["Rebates", "Impact glass", "Hurricane"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["impact-windows-doors", "hurricane-shutters"],
    neighborhoodSlugs: ["park-shore", "port-royal", "old-naples", "pelican-bay"],
    intro:
      "Naples homeowners weighing impact windows need more than a product quote. This guide covers the 2026 My Safe Florida Home grant rules, the Florida sales tax refund, wind mitigation credits, local installed ranges, and Collier County permitting.",
    quickAnswer:
      "Yes, but only for some homeowners. The main Florida rebate is the My Safe Florida Home grant: the state pays $2 for every $1 the homeowner pays, up to $10,000, and low-income homeowners can get up to $10,000 with no match. Since the 2026 law change, grants go only to low-income or moderate-income households. Florida also refunds up to $500 of sales tax on impact windows and doors bought from July 1, 2026 through June 30, 2029. The federal window tax credit ended for windows placed in service after December 31, 2025.",
    ranges: [
      { label: "Impact window, installed", range: "$800 to $2,000 per opening" },
      { label: "Impact sliding glass door, installed", range: "$2,500 to $6,500" },
      { label: "Whole-house window replacement", range: "$12,000 to $40,000+" },
      { label: "My Safe Florida Home grant, state share", range: "Up to $10,000" },
      { label: "Florida sales tax refund", range: "Up to $500" },
      { label: "Standalone wind mitigation inspection", range: "About $100 to $150" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "My Safe Florida Home Program: 2026 status, funding, and who qualifies",
        paragraphs: [
          "My Safe Florida Home is run by the Florida Department of Financial Services. It has two parts: a free hurricane mitigation inspection, and a grant that helps pay for improvements the inspection recommends. The free inspection does not guarantee a grant.",
          "The applicant portal closed on November 10, 2026 for a system upgrade, and new grant applications were not accepted during that stretch. The new portal went live on December 4, 2026. As of December 28, 2026, the official homepage still reads that the new portal is live, and the official support article updated December 22, 2026 says the program is accepting applications.",
          "On funding, the 2026-27 General Appropriations Act (HB 5001-E, Chapter 2026-232, signed July 1, 2026) did not add new money. Section 157 carried forward unspent balances: $342,597,333 for grants, $19,611,525 for inspections, $16,000,000 for operations, and $127,340 for outreach, or $378,336,198 in total. The law says the program is not an entitlement and depends on available funds, so an open portal does not promise money for every applicant. Check mysafeflhome.com before you plan a project around a grant.",
          "Under the 2026 statute, the home must be site-built and owner-occupied, a single-family unit on its own parcel either detached or attached and no more than three stories, and covered by a homestead exemption under chapter 196. Retirement homes, mobile and manufactured homes, and second homes, vacation homes, and rental properties are not eligible for the free inspection. That matters in Naples, where many homes are seasonal.",
          "A grant adds these tests (Fla. Stat. 215.5586(2), 2026): the household must be low-income or moderate-income as defined in Fla. Stat. 420.0004; the home's insured value must be $700,000 or less; the home must have been built before January 1, 2008; the home must have had a program inspection within the 24 months before the grant application; and the application must name the contractor and give the contractor's state license number.",
          "For Collier County, the 2026 median household income is $121,000 (HUD, effective May 1, 2026). Low-income (80 percent) limits include $67,750 for 1 person, $77,450 for 2, $87,100 for 3, and $96,800 for 4. Moderate-income (120 percent) limits include $101,640 for 1 person, $116,160 for 2, $130,680 for 3, and $145,200 for 4.",
          "Matching grants pay $2 from the state for every $1 from the homeowner, up to $10,000 from the state. Low-income grants can pay up to $10,000 with no match required. Do not start work early. Funding for projects completed before grant approval will be denied. Program help line: 850-427-2559.",
        ],
        bullets: [
          "Only recommended openings count. If compliant hurricane shutters already protect an opening, the grant will not pay to swap them for impact windows.",
          "You do not have to replace every opening to get grant money, as long as the openings are listed in your inspection report.",
          "Finish within 18 months after grant approval, and answer program requests within 60 days or the application is deemed abandoned.",
        ],
      },
      {
        heading: "Florida wind mitigation insurance credits and the every-opening rule",
        paragraphs: [
          "Unlike the grant, insurance credits have no income test, no build-year test, and no homestead test. If your home has documented wind-resistant features, Florida law requires insurers to offer actuarially reasonable discounts on the windstorm part of your premium (Fla. Stat. 627.0629).",
          "The discounts are documented on the Uniform Mitigation Verification Inspection Form, OIR-B1-1802. The Office of Insurance Regulation approved a revised form that must be used for inspections on or after April 1, 2026. A completed form is valid for five years, as long as no material changes are made to the house and no errors are found on the form.",
          "Opening protection is question 9 on the form. Credit is based on the weakest form of protection. One unprotected window, door, skylight, or garage door can eliminate the credit. Outside the High-Velocity Hurricane Zone, the top tier (Class A) has three levels based on how completely openings are large-missile impact rated or otherwise verified.",
          "There is no single statewide percentage. Discounts apply only to the windstorm portion of the premium, they vary by carrier, and credits are generally combined rather than simply added together. The Department of Financial Services says completed My Safe Florida Home inspections are earning homeowners average annual insurance discounts of $848, which reflects all mitigation features, not impact windows alone. Ask your agent for a quote based on the wind mitigation form before and after the project.",
        ],
      },
      {
        heading: "Other incentives: federal 25C ended, Florida sales tax refund up to $500",
        paragraphs: [
          "The federal Energy Efficient Home Improvement Credit (Section 25C) is not allowed for windows placed in service after December 31, 2025. Impact windows installed in 2026 do not qualify. Be wary of any ad that still promises a federal window tax credit.",
          "A new Florida sales tax refund started July 1, 2026. Under Florida Department of Revenue TIP 26A01-09, it covers impact-resistant windows, doors, and garage doors bought at retail from July 1, 2026 through June 30, 2029. It is a refund of sales tax already paid, not a discount at the register, capped at $500, and each owner may claim it for only one eligible homesteaded property with a just value of $700,000 or less.",
          "Claims are filed from July 1, 2026 through September 30, 2029 using Form DR-26S and Form DR-26HH, with receipts showing Florida sales tax paid. If a contractor bought the windows for a lump-sum installation contract, the owner can still claim the refund, but needs the receipt showing the sales tax the contractor paid. We did not find a current utility rebate for impact windows in the Naples area as of December 2026.",
        ],
      },
      {
        heading: "What impact windows actually cost in Naples, and honest ROI math",
        paragraphs: [
          "These are typical Southwest Florida and Naples estimates from the Naples List cost guide, not quotes: impact windows installed about $800 to $2,000 per opening; impact sliding glass doors about $2,500 to $6,500; whole-house window replacement about $12,000 to $40,000+; larger estate or custom openings about $40,000 to $60,000+.",
          "Worked example: a $25,000 whole-house project. A moderate-income homeowner who qualifies for the grant gets $10,000 back, leaving $15,000. After a $500 sales tax refund, about $14,500 remains. If wind mitigation savings are about $850 a year, payback is about 17 years. Without a grant, about $24,500 remains after the sales tax refund, or roughly 29 years at $850 a year.",
          "If payback from insurance alone is the test, impact windows rarely pay for themselves quickly. The broader case includes always-on protection when nobody is home, no storm scramble to put up shutters, comfort from laminated glass and Low-E coatings, and resale value from documented opening protection. Compare against shutters too. Whole-house shutter packages often run about $5,000 to $25,000+.",
        ],
      },
      {
        heading: "Permitting, Florida Building Code, and checking the DBPR license in Collier County",
        paragraphs: [
          "Replacement windows and doors generally need a building permit in Collier County. The permit checklist asks for a floor plan showing each replacement, an index sheet listing the Florida Product Approval or Miami-Dade NOA number for every product, and a design pressure table showing that each new product's design pressure exceeds the existing opening's design pressure.",
          "Collier County is not in the High-Velocity Hurricane Zone, but it is still a high-wind area. A February 10, 2026 formal interpretation from the Collier County Chief Building Official says the minimum design wind speed for a Category II structure in Collier County is 150 mph, and that some regions reach 170 mph. In practice, Naples homes fall in the wind-borne debris region, so replacement openings need impact-rated products or approved protection.",
          "Look up the contractor at myfloridalicense.com before you sign. Window work in Florida is commonly done by a certified general contractor (CGC), building contractor (CBC), or residential contractor (CRC). Confirm the license is active, matches the business name on the contract, and that the company carries general liability and workers' compensation insurance. Also get HOA or architectural review approval for frame color and grid pattern before the order is placed.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I get a rebate for impact windows in Florida?",
        answer:
          "Yes, in some cases. As of December 2026, the main rebate is the My Safe Florida Home grant, which pays $2 for every $1 you pay, up to $10,000, but only for low-income or moderate-income households in homesteaded homes built before 2008 and insured for $700,000 or less. Florida also refunds up to $500 of sales tax on impact windows and doors bought from July 1, 2026 through June 30, 2029.",
      },
      {
        question: "Are impact windows really worth it?",
        answer:
          "Often yes, but usually not because of fast payback. Insurance savings alone can take well over a decade to cover a whole-house project, especially without a grant. The stronger reasons are protection that works when nobody is home, no shutters to put up, less noise and heat, and documented opening protection for insurance and resale.",
      },
      {
        question: "What is the average cost of impact windows in Florida?",
        answer:
          "In Naples, installed impact windows typically run about $800 to $2,000 per opening, and other December 2026 Naples pricing pages show roughly $800 to $2,400 per window. Whole-house projects commonly run about $12,000 to $40,000, with larger or custom homes higher. These are typical ranges, not quotes.",
      },
      {
        question: "What is the average cost of an impact window?",
        answer:
          "One installed impact window in Naples typically costs about $800 to $2,000, depending on size, style, frame, glass package, and design pressure. A fixed picture window sits toward the low end, while large or custom openings cost more. An impact sliding glass door typically runs $2,500 to $6,500 installed.",
      },
      {
        question: "Do I qualify for My Safe Florida Home if my Naples home is a second home?",
        answer:
          "No. The program requires the home to be owner-occupied with a homestead exemption, and it lists second homes, vacation homes, and rental properties as not eligible. Seasonal owners can still get wind mitigation insurance credits by documenting opening protection on form OIR-B1-1802.",
      },
      {
        question: "Is there a federal tax credit for impact windows in 2026?",
        answer:
          "No. The federal Energy Efficient Home Improvement Credit (Section 25C) is not allowed for windows placed in service after December 31, 2025. The Florida sales tax refund of up to $500 is the current tax break for impact products.",
      },
      {
        question: "Will impact windows lower my insurance if I only replace some of them?",
        answer:
          "Probably not fully. Opening protection credit on the wind mitigation form is based on the weakest opening, and one unprotected window, door, skylight, or garage door can eliminate the credit. Protect every opening, then get a new wind mitigation inspection.",
      },
      {
        question: "Do impact window replacements need a Collier County permit?",
        answer:
          "Yes. Replacement impact windows and doors generally need a permit, Florida Product Approval documentation, design pressure information, and an inspection. Your contractor should pull the permit, and you should keep the closed permit for insurance and resale.",
      },
    ],
    relatedGuideSlugs: [
      "impact-windows-doors-cost",
      "hurricane-shutters-cost",
      "naples-hurricane-season-prep-checklist",
      "snowbird-house-closing-checklist",
      "roof-repair-hurricane-inspection-cost",
    ],
  },
  {
    slug: "5000-ac-rule-naples-florida",
    title: "The $5,000 AC Rule and Florida AC Lifespan in Naples",
    seoTitle: "$5,000 AC Rule Naples Florida | Naples List",
    summary:
      "What the $5,000 AC rule means, why Naples systems often last 8 to 12 years, real 2026 repair ranges, and how to vet a licensed HVAC pro.",
    description:
      "What the $5,000 AC rule means for Naples homeowners, why local systems often last 8 to 12 years, and how to vet a licensed HVAC pro.",
    readMinutes: 11,
    tags: ["HVAC", "Repair or replace", "Cost guide"],
    datePublished: PUBLISHED,
    dateModified: PUBLISHED,
    categorySlugs: ["hvac"],
    neighborhoodSlugs: ["north-naples", "pelican-bay", "port-royal", "old-naples"],
    intro:
      "When a Naples AC fails in the middle of a long cooling season, the first question is usually repair or replace. The $5,000 AC rule is a fast starting point. This guide shows how to run the math, why Florida lifespan is shorter than the national average, and how to check a licensed Collier County HVAC contractor.",
    quickAnswer:
      "Multiply the system's age in years by the repair estimate in dollars. Over $5,000, lean toward replacement. Under $5,000, lean toward repair. It is a contractor rule of thumb, not a law. Naples systems often last about 8 to 12 years because of heavy runtime, humidity, and salt air. The Naples List AC cost guide lists a diagnostic visit at $95 to $195, common repairs at $150 to $650, and central system replacement at $7,500 to $16,000+.",
    ranges: [
      { label: "Seasonal AC tune-up", range: "$89 to $189" },
      { label: "Diagnostic or service call", range: "$95 to $195" },
      { label: "Common repair (capacitor, contactor, drain line)", range: "$150 to $650" },
      { label: "Central system replacement, typical home", range: "$7,500 to $16,000+" },
      { label: "FPL instant rebate (qualifying SEER2 15.2+)", range: "$200" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "What is the $5,000 AC rule, and how to run the math in 30 seconds",
        paragraphs: [
          "The $5,000 AC rule is a quick way to decide whether to repair or replace an air conditioner. Take the age of the system in years, multiply it by the full repair estimate, and compare the result with $5,000. If your number is over $5,000, lean toward replacement. If it is under $5,000, lean toward repair. If it lands close to $5,000, treat it as a tie and look at warranty, repair history, and a second written quote.",
          "Example: a 12-year-old outdoor unit with a $600 repair quote equals $7,200, so the rule says start pricing a replacement. The same $600 repair on a 6-year-old system equals $3,600, so the rule says fix it.",
          "No regulator, manufacturer, or trade association publishes the $5,000 rule. It spread through contractor advice and homeowner forums. Some shops use the age-times-cost formula. Others compare the repair with a share of the replacement price, often somewhere between one third and one half. None of these is a standard. Use the rule to know roughly where you stand, then let the diagnosis, the warranty paperwork, and a second written quote finish the decision.",
        ],
      },
      {
        heading: "Why Naples AC systems last 8 to 12 years instead of 15 to 20",
        paragraphs: [
          "Ask a national cost site how long an AC lasts and you will usually hear 15 to 20 years. That number describes a system that rests most of the year. A Naples system does not get that rest.",
          "InterNACHI's Florida life expectancy chart lists a central air conditioner at 5 to 12 years. Southwest Florida contractors commonly describe inland Lee and Collier systems lasting about 10 to 14 years, and systems in coastal salt-air zones lasting about 7 to 10 years. Put together, a planning range of about 8 to 12 years is reasonable for many Naples homes.",
          "FPL's own rebate FAQ uses a South Florida average of about 2,800 cooling hours a year. In plain terms, a Naples system can log in 10 years the running hours a northern system logs in 15 or more. Humidity keeps the system dehumidifying on warm days, and clogged condensate lines are one of the most common reasons a Naples system shuts itself off. Near the Gulf, salt spray pits aluminum condenser fins and speeds corrosion on capacitors and contactors.",
        ],
        bullets: [
          "Change or clean filters regularly, and check them monthly during the long cooling season.",
          "Keep the condensate drain line clear, and rinse the outdoor coil with a garden hose a couple of times a year.",
          "Book a seasonal tune-up. The Naples List guide lists seasonal AC tune-ups at $89 to $189.",
          "For a vacant summer house, keep cooling on with a humidistat or thermostat around 76 to 78 F rather than shutting the system off.",
        ],
      },
      {
        heading: "Real Naples repair vs. replace math and common repair costs",
        paragraphs: [
          "From the Naples List AC cost guide: seasonal tune-ups $89 to $189, diagnostic visits $95 to $195, common repairs $150 to $650, and central system replacement $7,500 to $16,000+. Larger national 2026 ranges put blower motors around $500 to $2,300, evaporator coils around $600 to $2,500, and compressors around $800 to $2,300.",
          "Worked example A: a 13-year-old system needs a capacitor and contactor for $450. 13 x $450 = $5,850, so the age rule leans toward replacement. Against an $11,000 replacement quote, $450 is about 4 percent, so repairing wear parts is usually reasonable unless failures are stacking up.",
          "Worked example B: a 9-year-old system needs a compressor for $1,900. 9 x $1,900 = $17,100. Check the warranty first. If the compressor is covered, the homeowner may owe mostly labor and refrigerant. If it is out of warranty, compare $1,900 with the replacement quote and ask about coil condition and salt corrosion.",
          "Worked example C: an 11-year-old coastal system needs an evaporator coil for $1,800. 11 x $1,800 = $19,800. Age against the Naples lifespan range, prior leak history, and cooling performance decide the tie. Worked example D: a 5-year-old system needs a $1,100 blower motor. The age formula lands slightly over $5,000, which is a poor fit for a young system. Check the warranty and treat one failed part as a repair.",
          "Because the $5,000 rule multiplies by years, almost any four-figure repair on a system past about 5 years old crosses $5,000. Read it next to the 50 percent test, the warranty, and the repair history, not alone.",
        ],
      },
      {
        heading: "When to break the $5,000 rule: warranties, refrigerants, and SEER2",
        paragraphs: [
          "Many manufacturers offer a base limited parts warranty, often around five years, and a longer registered warranty, often up to 10 years, when the equipment is registered soon after installation. These warranties usually cover the part, not the labor. Find the installation date, confirm registration, and ask what labor will cost before you accept a repair-or-replace recommendation.",
          "One repair is bad luck. Several repairs in a short span are a pattern and deserve as much weight as the formula.",
          "Under the AIM Act, new systems sold today generally use R-454B or R-32. Existing R-410A systems can still be serviced and repaired. Nothing in the EPA rules requires replacing a working R-410A system. R-454B or R-32 cannot be added to an R-410A system. EPA's May 2026 reconsideration rule, effective July 27, 2026, allows residential and light commercial AC and heat pump equipment manufactured or imported before January 1, 2025 to continue to be installed.",
          "Since January 1, 2023, split-system air conditioners installed in the Southeast region, which includes Florida, must meet at least 14.3 SEER2 for systems under 3.5 tons and 13.8 SEER2 for systems of 3.5 tons or more. Ask for the SEER2 rating in writing on any replacement quote. If a technician recommends full replacement without naming the failed part, ask for the diagnosis in writing and get a second written opinion.",
        ],
      },
      {
        heading: "Permits, rebates, and vetting a FL DBPR-licensed HVAC contractor in Collier County",
        paragraphs: [
          "Florida licenses air conditioning contractors through DBPR. A Class A air conditioning contractor is unlimited in system size. A Class B air conditioning contractor is limited to 25 tons of cooling and 500,000 Btu of heating in any one system, which covers typical residential work. Look up the license on myfloridalicense.com, confirm it is current and active, and ask for proof of insurance.",
          "A full AC changeout needs a mechanical permit. In unincorporated Collier County, a like-for-like replacement of 5 tons or less in a single-family home can be self-issued on the county portal as an A/C Replacement permit (PRAR). Homes inside City of Naples limits are permitted by the city, which also requires mechanical equipment to be screened from view to the full height of the equipment.",
          "See what AC changeout permits in unincorporated Collier County were declared to cost in the [Naples Home Price Index](/price-index#ac-replacement).",
          "The federal Section 25C Energy Efficient Home Improvement Credit ended for equipment placed in service after December 31, 2025, so a 2026 replacement does not qualify. FPL lists a $200 instant rebate for FPL residential customers who replace both indoor and outdoor units with a system rated SEER2 15.2 or higher, installed by an FPL Participating Independent Contractor. Some Collier County communities, including Marco Island and Immokalee, are served by LCEC, so check your electric bill.",
        ],
        bullets: [
          "What exactly failed, and can I see it?",
          "What is the full repair price, including parts, labor, and refrigerant?",
          "Is the failed part under warranty?",
          "What would a replacement cost, with the SEER2 rating, permit, and haul-away included?",
          "What is your Florida license number, and who pulls the permit?",
          "Will you put both the repair option and the replacement option in writing?",
        ],
      },
    ],
    faqs: [
      {
        question: "What is the $5000 AC rule?",
        answer:
          "Multiply the age of your AC in years by the repair estimate in dollars. If the result is over $5,000, the rule leans toward replacement; if it is under $5,000, it leans toward repair. It is a contractor rule of thumb, not a law, so check it against the warranty, repair history, and a second written quote.",
      },
      {
        question: "How much should I expect to pay for AC repair?",
        answer:
          "In Naples, a diagnostic visit typically runs about $95 to $195, and common repairs such as a capacitor, contactor, or drain line clearing commonly run about $150 to $650. Larger repairs cost more: national 2026 ranges put blower motors around $500 to $2,300, evaporator coils around $600 to $2,500, and compressors around $800 to $2,300. These are typical ranges, not quotes.",
      },
      {
        question: "What is the average lifespan of an air conditioner in Florida?",
        answer:
          "Shorter than the national average of about 15 to 20 years. InterNACHI's Florida chart lists central AC at 5 to 12 years, and Southwest Florida contractors commonly cite about 10 to 14 years inland and 7 to 10 years near salt water. For many Naples homes, planning around roughly 8 to 12 years is reasonable.",
      },
      {
        question: "What is the most common AC repair?",
        answer:
          "The run capacitor is widely cited as the most common AC repair, and it is usually one of the least expensive. In Naples, clogged condensate drain lines are also a frequent cause of summer shutdowns. A failing capacitor can strain the compressor, so fixing it early helps protect the most expensive part in the system.",
      },
      {
        question: "Is it worth repairing a 10-year-old AC in Naples?",
        answer:
          "Often yes, if the failed part is minor, the system is otherwise in good shape, and the repair is well under half the cost of replacement. At 10 years, many Naples systems are in the later part of their local lifespan, so compare a written repair quote with a written replacement quote before deciding.",
      },
      {
        question: "Do I have to replace my R-410A air conditioner?",
        answer:
          "No. EPA rules on new equipment do not require replacing a working R-410A system, and existing systems can still be serviced and repaired. New systems generally use R-454B or R-32, which cannot be added to an R-410A system.",
      },
      {
        question: "Is there a federal tax credit for a new AC in 2026?",
        answer:
          "No. The IRS states the Section 25C Energy Efficient Home Improvement Credit applies to property placed in service before December 31, 2025, so systems installed in 2026 do not qualify. FPL customers may still qualify for FPL's $200 instant AC rebate if the new system meets its requirements.",
      },
      {
        question: "Do I need a permit to replace my AC in Collier County?",
        answer:
          "Yes. A full AC replacement requires a mechanical permit, issued by Collier County in unincorporated areas or by the City of Naples inside city limits. Your licensed contractor should pull the permit and include it in the written quote.",
      },
    ],
    relatedGuideSlugs: [
      "ac-repair-hvac-service-cost",
      "air-duct-dryer-vent-cleaning-cost",
      "snowbird-house-closing-checklist",
      "mold-inspection-remediation-cost",
    ],
  },
  {
    slug: "plumber-cost-naples-florida",
    title: "Naples Plumber Cost and How to Vet a Licensed Florida Plumber",
    seoTitle: "Naples Plumber Cost and License Checks | Naples List",
    summary:
      "Naples plumber rates, water heater and slab leak ranges, CFC license checks, and Collier County permit rules for homeowners.",
    description:
      "Naples plumber cost guide: Florida hourly rates, service calls, water heater prices, CFC license checks, and Collier County permits.",
    readMinutes: 12,
    tags: ["Cost guide", "Plumbing", "License check"],
    datePublished: PUBLISHED,
    dateModified: SHIPPED,
    categorySlugs: ["plumbing"],
    neighborhoodSlugs: ["north-naples", "old-naples", "briarwood", "pelican-bay"],
    intro:
      "Most Naples plumbing bills start with a service call, then a flat repair quote. Use the local ranges below to sanity-check a price, confirm the Florida CFC or RF license, and ask who pulls the Collier County or City of Naples permit when the job needs one.",
    quickAnswer:
      "A plumbing service call in Naples often runs about $95 to $195, and drain clearing about $150 to $450. Published Florida daytime plumber labor is about $45 to $150 per hour. Before hiring, match the Florida plumbing license number (CFC or RF) on myfloridalicense.com and ask who pulls the permit for a water heater replacement.",
    priceTable: [
      { label: "Plumbing service call", range: "$95 to $195" },
      { label: "Drain clearing", range: "$150 to $450" },
      { label: "Fixture, valve, or supply-line repair", range: "$175 to $650" },
      { label: "Tank water heater replacement", range: "$1,200 to $2,800" },
      { label: "Florida daytime plumber labor (published guides)", range: "About $45 to $150 per hour" },
      { label: "Emergency, night, or weekend labor (published guides)", range: "About $125 to $300 per hour" },
      { label: "Naples emergency plumbing job (published range)", range: "About $95 to $694" },
      { label: "Hydro jetting a main sewer line", range: "About $310 to $1,250" },
      { label: "Typical slab leak repair overall", range: "About $1,450 to $7,600" },
      { label: "Whole-home repipe (common Southwest Florida jobs)", range: "About $9,300 to $13,450" },
    ],
    priceDisclaimer: PRICE_DISCLAIMER,
    sections: [
      {
        heading: "How much a plumber charges in Naples and Florida",
        paragraphs: [
          "Most Naples homeowners do not pay a plumber by the hour the way they pay a handyman. Many companies charge a service call or diagnostic fee, then quote the repair as a flat price. Others bill hourly after the trip fee. Either way, the number that matters is the written total for the job, not the hourly rate alone.",
          "Published 2026 Florida guides put standard daytime plumber labor at about $45 to $150 per hour, with some guides running up to $200. Emergency, night, weekend, and holiday labor is commonly listed at about $125 to $300 per hour. Trip or service call fees often land around $65 to $200 per visit.",
          "The live Naples List plumbing category and plumbing cost guide list a typical plumbing service call at $95 to $195, drain clearing at $150 to $450, fixture or supply-line repair at $175 to $650, and tank water heater replacement at $1,200 to $2,800. After-hours calls sit higher.",
          "Ask one question either way: is this the full price, including the trip fee, parts, and permit if one is needed? Get the answer in writing.",
        ],
      },
      {
        heading: "Realistic Naples plumbing job costs",
        paragraphs: [
          "Drain clearing commonly runs $150 to $450 for a standard clear. Hydro jetting a main sewer line is heavier work; a September 2026 Florida cost page lists about $310 to $1,250, with many jobs near $620. A camera inspection may be included or billed separately.",
          "Tank water heater replacement on Naples List runs about $1,200 to $2,800, depending on size, venting, and code updates. One Southwest Florida contractor reported that half of its standard 30 to 50 gallon electric tank jobs from November 2025 to October 2026 cost $2,250 to $2,900. Hybrid heat pump, gas, propane, and tankless installs are separate scopes and usually cost more.",
          "National 2026 slab leak pricing is a useful comparison, not a Naples quote: leak detection about $150 to $600, spot repair through the slab about $500 to $3,000 before floor restoration, reroute through walls or attic about $1,300 to $7,000, and typical overall repair about $1,450 to $7,600. Ask whether the detection fee is credited toward the repair.",
          "Whole-home repiping is the conversation when leaks keep returning, copper is pitting, or the home still has polybutylene pipe. One Southwest Florida contractor reported that half of its whole-home repipe jobs from November 2025 to October 2026 cost about $9,300 to $13,450, including drywall repair and the permit where those were billed.",
        ],
      },
      {
        heading: "Four Naples plumbing realities",
        paragraphs: [
          "Southwest Florida groundwater starts mineral-heavy, but the City of Naples and Collier County both soften delivered water. Collier County's 2024 report shows hardness of 42 to 94 mg/L, averaging 67 mg/L. The City of Naples 2024 report shows 58 to 102 mg/L, averaging 67 mg/L, or about 3.91 grains per gallon. Both place the average in the moderately hard band. Moderately hard water can still leave scale in tanks and on fixtures.",
          "Almost every house in Lee and Collier County sits on a concrete slab. Supply lines, often copper in homes built from the 1960s into the 1980s, were commonly laid under that slab. Warning signs include a warm floor patch, the sound of water with every fixture off, a meter that keeps moving, damp baseboards, and an unexplained jump in the water bill.",
          "Naples water heaters often live in a garage, closet, or attic. Garages here run hot. Florida lifespan guides commonly put a standard tank at about 8 to 12 years. The federal Section 25C credit is not allowed for property placed in service after December 31, 2025, so a heat pump water heater installed in 2026 does not qualify. FPL's residential programs page, checked December 28, 2026, lists AC and ceiling insulation rebates and no water heater rebate.",
          "Many seasonal owners shut the house main for the summer and leave irrigation on a separate valve if needed. Before you leave, know the house main, the water heater valves, and whether a neighbor or home watch visit will look for water on the floor.",
        ],
        bullets: [
          "A warm patch on tile or flooring, especially one you notice barefoot",
          "The sound of running water with every fixture off",
          "A water meter that keeps moving when nothing in the house is using water",
          "Damp baseboards, dark grout, or a musty smell with no visible source",
        ],
      },
      {
        heading: "How to vet a licensed Florida plumber",
        paragraphs: [
          "Florida Statute 489.105 defines a certified contractor as one who may contract anywhere in the state, and a registered contractor as one who may contract only in the jurisdiction where the registration was issued. For plumbing, those show up as CFC (certified) and RF (registered) license numbers. Check either one at myfloridalicense.com before you book.",
          "Three Naples List plumbing profiles publish a CFC number on the live listing: Charlie's Angels Plumbing (CFC1430132), Coastal Plumbing & Mechanical Corporation (CFC1428902), and R Acres Plumbing Co LLC (CFC1425770). A published number is a starting point, not a substitute for looking it up yourself.",
          "Florida does not issue a handyman license. Statute 489.103(9) exempts casual, minor work under $2,500, with limits. A water heater replacement, a repipe, or a sewer line replacement is licensed plumbing work and generally needs a permit.",
        ],
        bullets: [
          "What is your CFC or RF license number, and is it active on myfloridalicense.com?",
          "Can you send proof of liability insurance, and do you carry workers' compensation?",
          "Is this quote hourly or flat rate, and is the service call fee included?",
          "Who pulls the permit, and is the permit fee a separate line?",
          "What warranty do you give on parts and on labor, and for how long?",
          "If this is a leak, will you show me the detection result before recommending a spot repair, a reroute, or a repipe?",
        ],
      },
      {
        heading: "Collier County and City of Naples plumbing permits",
        paragraphs: [
          "Permits are issued by the building department for the address. Homes inside the City of Naples go through the city. Homes in unincorporated Collier County go through the county. Marco Island has its own building department.",
          "Collier County lists water heater replacement as permit type PRWH and offers it as a self-issuing permit on the portal for a like-for-like swap, unless the type, size, or location changes, or the work is owner-builder or commercial. A repipe, sewer or drain line replacement, and a change of water heater type or location belong in the permitted category.",
          "The City of Naples water heater checklist, dated October 1, 2026, lists a $40 fee for a direct like-for-like water heater replacement, plus a 6 percent electronic surcharge and $60 per required inspection. Applications go through the City of Naples public portal.",
          "A closed permit is the record that the work was inspected. That record can come up when you sell, when an insurer asks about a water heater or a repipe, and when a later plumber needs to know what was changed. Ask for the permit number, and check that it was closed after inspection.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does a plumber charge per hour in Florida?",
        answer:
          "Published 2026 Florida guides put standard daytime plumber labor at about $45 to $150 per hour, with some guides listing up to $200. Emergency, night, and weekend labor is commonly listed at about $125 to $300 per hour. Many companies also charge a service call fee, often listed around $65 to $200, so ask for the full job price in writing.",
      },
      {
        question: "What does a good plumber charge per hour?",
        answer:
          "A good plumber is not defined by the lowest hourly rate. Published Florida daytime rates cluster around $45 to $150 per hour, and emergency rates run higher. Judge the written total, the license status, the permit plan, and the warranty. A cheap hourly rate with a long clock, or a quote that skips the permit, is not a bargain.",
      },
      {
        question: "What is the best way to find a good plumber?",
        answer:
          "Verify the license at myfloridalicense.com, ask for insurance, and get the diagnosis and price in writing before work starts. For a larger job, compare two written quotes and check that each one says who pulls the permit. You can start with the Naples plumbing listings on Naples List and call the company directly.",
      },
      {
        question: "How much does an emergency plumber cost in Naples?",
        answer:
          "homeyou's Naples emergency plumbing page, updated December 1, 2026, lists a typical range of $95 to $694. Naples List lists a typical plumbing service call at $95 to $195, and notes that after-hours calls sit higher. Shut off the house main first if water is actively leaking.",
      },
      {
        question: "Do I need a permit to replace a water heater in Collier County?",
        answer:
          "Yes. Collier County has a water heater replacement permit and offers it as a self-issuing permit on the portal when the replacement is like for like. Changing the type, size, or location, or applying as an owner-builder, moves the job into standard review. In the City of Naples, a like-for-like water heater replacement permit fee is $40, plus a 6 percent electronic surcharge and $60 per required inspection.",
      },
      {
        question: "What are the signs of a slab leak?",
        answer:
          "Watch for a warm spot on the floor, the sound of water with everything off, a meter that moves when no fixture is on, damp baseboards, and a water bill that jumps without a clear reason. One sign can have another cause. Two or three together are worth a detection visit.",
      },
      {
        question: "Can a handyman do plumbing work in Florida?",
        answer:
          "Florida has no handyman license. Statute 489.103(9) exempts casual, minor work under $2,500, with limits. A water heater replacement, a repipe, or a sewer line replacement is licensed plumbing work and generally needs a permit. Use a licensed plumbing contractor for those jobs.",
      },
      {
        question: "How long does a water heater last in Florida?",
        answer:
          "Florida guides commonly put a standard tank water heater at about 8 to 12 years, a heat pump model at about 10 to 15 years, and a tankless unit at about 15 to 20 years with regular flushing. Heat, humidity, garage placement, and sediment can shorten a tank's life.",
      },
      {
        question: "Is there a tax credit for a heat pump water heater in 2026?",
        answer:
          "No. The IRS says the Section 25C Energy Efficient Home Improvement Credit will not be allowed for property placed in service after December 31, 2025. FPL's residential programs page, checked December 28, 2026, does not list a water heater rebate.",
      },
    ],
    relatedGuideSlugs: [
      "plumbing-water-heater-cost",
      "snowbird-house-closing-checklist",
      "water-damage-restoration-cost",
      "home-watch-cost",
    ],
  },
  ...(LONGTAIL_10_GUIDES as HomeownerGuide[]),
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
