export type CategoryPageUpgrade = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  /** Optional H1 override. When omitted, the page uses the default category heading. */
  h1?: string;
  quickAnswer: string;
  faqs: Array<{ question: string; answer: string }>;
  relatedGuides: Array<{ label: string; href: string }>;
  neighborhoods: Array<{ label: string; href: string }>;
  compareSection?: {
    heading: string;
    intro: string;
    steps: string[];
    closing: string;
  };
};

export const CATEGORY_PAGE_UPGRADES: Record<string, CategoryPageUpgrade> = {
  pool: {
    slug: "pool",
    title: "Pool Repairs & Maintenance in Naples, FL | Naples List",
    description:
      "Find Naples pool repairs and pool maintenance listings. Compare weekly service, green-to-clean recovery, and equipment repairs for Collier County homes.",
    h1: "Pool Repairs and Maintenance in Naples, FL",
    intro:
      "Naples pool repairs and pool maintenance keep heat, afternoon storms, and summer vacancy from turning a weekly route into a green recovery. Compare weekly service separately from equipment repairs, heater work, and cage issues. Ask what a visit includes, whether chemicals are billed separately, and keep a written summer schedule if the house sits empty.",
    quickAnswer:
      "Weekly residential pool service in Naples often lands around $90 to $160 per month, depending on pool size, screen enclosure, and whether chemicals are included. A green-to-clean recovery commonly runs about $250 to $600, and pump, filter, or salt-cell repair is listed at $180 to $1,200. Keep summer service running if the house sits empty.",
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
          "No. Keep a written summer schedule, confirm the pump run time, and ask the tech to check the water after heavy rain. Restarting a neglected pool costs more than keeping it on route.",
      },
    ],
    relatedGuides: [
      {
        label: "pool service and repair cost",
        href: "/guides/pool-service-repair-cost",
      },
      {
        label: "Naples Home Price Index: median declared pool permit values",
        href: "/price-index#pool-new-construction",
      },
      {
        label: "Snowbird house-closing checklist",
        href: "/guides/snowbird-house-closing-checklist",
      },
      {
        label: "Naples hurricane-season prep checklist",
        href: "/guides/naples-hurricane-season-prep-checklist",
      },
      {
        label: "Naples Home Price Index: New pool construction in Central and coastal Naples",
        href: "/price-index/central-naples/new-pool",
      },
      {
        label: "Naples Home Price Index: New pool construction in East Naples",
        href: "/price-index/east-naples/new-pool",
      },
      {
        label: "Naples Home Price Index: New pool construction in Golden Gate Estates",
        href: "/price-index/golden-gate-estates/new-pool",
      },
      {
        label: "Naples Home Price Index: New pool construction in Immokalee and Ave Maria",
        href: "/price-index/immokalee-ave-maria/new-pool",
      },
      {
        label: "Naples Home Price Index: New pool construction in North Naples",
        href: "/price-index/north-naples/new-pool",
      },
      {
        label: "Naples Home Price Index: Pool resurfacing in North Naples",
        href: "/price-index/north-naples/pool-resurfacing",
      },
    ],
    neighborhoods: [
      { label: "Pelican Bay", href: "/neighborhoods/pelican-bay" },
      { label: "Park Shore", href: "/neighborhoods/park-shore" },
      { label: "North Naples", href: "/neighborhoods/north-naples" },
      { label: "Marco Island", href: "/neighborhoods/marco-island" },
    ],
  },
  "plumbing": {
    "slug": "plumbing",
    "title": "Plumbers in Naples, FL: Costs & Licenses | Naples List",
    "description": "Compare 9 Naples plumbing listings, typical service call and water heater prices, Florida CFC license checks, and Collier County permit notes.",
    "intro": "Naples plumbing calls usually start with a service call fee and end with a flat repair quote, so compare the written total, not the hourly rate. Mineral scale, slab leaks in older copper lines, and summer shutoffs for seasonal homes are common local issues. The listings below include companies that publish a Florida plumbing license number, which you can check on myfloridalicense.com.",
    "quickAnswer": "A plumbing service call in Naples often runs about $95 to $195, and drain clearing about $150 to $450. Tank water heater replacement commonly lands around $1,200 to $2,800. Match the Florida plumbing license number (CFC or RF) on myfloridalicense.com, and ask who pulls the permit for a water heater replacement.",
    "faqs": [
      {
        "question": "How much does a plumber service call typically cost in Naples?",
        "answer": "A plumbing service call often runs about $95 to $195. Drain clearing commonly lands around $150 to $450. After-hours calls sit higher."
      },
      {
        "question": "How much does water heater replacement cost in Naples?",
        "answer": "A tank water heater replacement often lands around $1,200 to $2,800, depending on size, venting, and code updates. Tankless quotes are a different scope."
      },
      {
        "question": "How do I check a plumber's Florida license?",
        "answer": "Look up the CFC or RF license number on myfloridalicense.com. Confirm it is active and that the name matches the company you are hiring."
      },
      {
        "question": "Should a snowbird shut off the water main for the summer?",
        "answer": "Many seasonal owners shut the house main and leave irrigation on a separate valve. Confirm the plan for your fixtures and insurance."
      }
    ],
    "relatedGuides": [
      {
        "label": "Naples plumber cost and license guide",
        "href": "/guides/plumber-cost-naples-florida"
      },
      {
        "label": "Plumbing and water heater cost guide",
        "href": "/guides/plumbing-water-heater-cost"
      },
      {
        "label": "Naples Home Price Index: median declared water heater permit values",
        "href": "/price-index#water-heater-replacement"
      },
      {
        "label": "Water damage restoration cost guide",
        "href": "/guides/water-damage-restoration-cost"
      },
      {
        "label": "Snowbird house-closing checklist",
        "href": "/guides/snowbird-house-closing-checklist"
      },
      {
        "label": "Naples Home Price Index: Water heater replacement in Central and coastal Naples",
        "href": "/price-index/central-naples/water-heater-replacement"
      },
      {
        "label": "Naples Home Price Index: Water heater replacement in East Naples",
        "href": "/price-index/east-naples/water-heater-replacement"
      },
      {
        "label": "Naples Home Price Index: Water heater replacement in Golden Gate Estates",
        "href": "/price-index/golden-gate-estates/water-heater-replacement"
      },
      {
        "label": "Naples Home Price Index: Water heater replacement in North Naples",
        "href": "/price-index/north-naples/water-heater-replacement"
      },
    ],
    "neighborhoods": [
      {
        "label": "North Naples",
        "href": "/neighborhoods/north-naples"
      },
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      },
      {
        "label": "Golden Gate Estates",
        "href": "/neighborhoods/golden-gate-estates"
      }
    ]
  },
  "painting": {
    "slug": "painting",
    "title": "Painters in Naples, FL: Cost & Hiring Checks | Naples List",
    "description": "Compare 8 Naples painting listings, typical interior and exterior repaint prices, coastal prep checks, and HOA color approval notes for Collier County.",
    "intro": "Sun, salt air, and afternoon storms shorten paint life on Naples exteriors, so prep decides how long a paint job lasts. Chalky stucco, mildew, and irrigation overspray need to come off before coating. Many associations require ARC approval for exterior colors. Compare written scopes that name the paint brand, product line, number of coats, and prep.",
    "quickAnswer": "A typical single-story interior repaint in Naples often lands around $5,500 to $9,500, and an exterior repaint for a typical single-family home commonly runs about $6,500 to $15,000. Cabinet painting or refinishing is listed at $3,000 to $8,000. Florida does not license painting-only work, so collect insurance certificates and a written scope.",
    "faqs": [
      {
        "question": "How much does it typically cost to paint a house in Naples?",
        "answer": "A typical single-story interior repaint often lands around $5,500 to $9,500. Exterior work commonly runs about $6,500 to $15,000, depending on size, stories, and prep."
      },
      {
        "question": "Do painters need a Florida state license?",
        "answer": "Painting-only work is not licensed by the state the way electrical or HVAC work is. Still collect insurance certificates, a written scope, and a local business tax receipt."
      },
      {
        "question": "Do I need HOA approval to repaint in Naples?",
        "answer": "Many associations require ARC approval for exterior colors. Get that approval before the crew starts. Interior work usually does not need HOA review."
      }
    ],
    "relatedGuides": [
      {
        "label": "exterior painting cost in Naples",
        "href": "/guides/painting-cost"
      },
      {
        "label": "Exterior painting in North Naples",
        "href": "/guides/exterior-painting-north-naples"
      },
      {
        "label": "Roof repair and hurricane inspection cost guide",
        "href": "/guides/roof-repair-hurricane-inspection-cost"
      }
    ],
    "neighborhoods": [
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "North Naples",
        "href": "/neighborhoods/north-naples"
      },
      {
        "label": "Park Shore",
        "href": "/neighborhoods/park-shore"
      }
    ]
  },
  "air-duct-dryer-vent-cleaning": {
    "slug": "air-duct-dryer-vent-cleaning",
    "title": "Air Duct & Dryer Vent Cleaning Naples FL | Naples List",
    "description": "Compare 6 Naples air duct and dryer vent cleaning listings, typical prices for duct and dryer vent service, and hiring checks for Collier County homes.",
    "intro": "Coastal humidity, long AC seasons, and lint in warm laundry closets make duct and dryer vent cleaning a practical Naples maintenance item. Closed summer houses still run AC, so returns collect dust even when nobody is home. Ask for a written vent count, and be wary of a low advertised price that becomes a per-vent upsell in the driveway.",
    "quickAnswer": "Whole-home air duct cleaning for a typical single-system Naples home often lands around $300 to $600, and standalone dryer vent cleaning commonly runs $100 to $200. A duct and dryer vent package is listed at $350 to $750. Ask for a written vent count before booking.",
    "faqs": [
      {
        "question": "How much does air duct cleaning typically cost in Naples?",
        "answer": "A typical single-system Naples home often lands around $300 to $600 for duct cleaning, with dryer vent cleaning commonly $100 to $200. Larger homes, extra systems, and heavy buildup cost more."
      },
      {
        "question": "Should dryer vent cleaning be part of the same Naples visit?",
        "answer": "Yes, if the dryer is slow, hot, or rarely cleaned. Ask the crew to show the vent path from the dryer to the exterior cap and to note any crushed or disconnected duct."
      },
      {
        "question": "Does air duct cleaning require a Collier County permit?",
        "answer": "Routine duct and dryer vent cleaning usually does not need a permit. Repair, replacement, or HVAC equipment work can. If the quote includes mechanical changes, ask who pulls the permit."
      }
    ],
    "relatedGuides": [
      {
        "label": "Air duct and dryer vent cleaning cost guide",
        "href": "/guides/air-duct-dryer-vent-cleaning-cost"
      },
      {
        "label": "AC repair and HVAC service cost guide",
        "href": "/guides/ac-repair-hvac-service-cost"
      },
      {
        "label": "Mold inspection and remediation cost guide",
        "href": "/guides/mold-inspection-remediation-cost"
      }
    ],
    "neighborhoods": [
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      },
      {
        "label": "North Naples",
        "href": "/neighborhoods/north-naples"
      },
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      }
    ]
  },
  "hurricane-shutters": {
    "slug": "hurricane-shutters",
    "title": "Hurricane Shutters Naples FL: Cost & Permits | Naples List",
    "description": "Compare 6 Naples hurricane shutter listings, typical installed prices for panels, accordion, and roll-down shutters, plus permit and HOA approval notes.",
    "intro": "Shutters are a storm plan, an insurance conversation, and often an HOA review. Compare systems by opening size, motorization, and who will deploy them when you are out of town. Sand and salt pack shutter tracks, so motors and tracks need service. Ask for Florida Product Approval numbers, a permit plan, and HOA or ARC approval before fabrication.",
    "quickAnswer": "Installed storm panels in Naples are listed at $10 to $20 per square foot, accordion shutters at $15 to $35, and roll-down shutters at $25 to $65. A whole-house shutter package commonly lands around $5,000 to $25,000 or more. Permanent systems generally need a permit and Florida product approval.",
    "faqs": [
      {
        "question": "How much do hurricane shutters typically cost in Naples?",
        "answer": "Installed accordion shutters often run about $15 to $35 per square foot, roll-downs about $25 to $65, and storm panels less. A whole-house package commonly lands around $5,000 to $25,000 or more."
      },
      {
        "question": "Do hurricane shutters need a permit in Collier County?",
        "answer": "Permanent shutter systems generally need a permit and must meet Florida product approval. Ask the installer to pull the permit and schedule the inspection."
      },
      {
        "question": "Will my HOA have to approve shutters?",
        "answer": "Many Naples associations review shutter color, housings, and tracks through the ARC. Get that approval in writing before fabrication."
      },
      {
        "question": "How do I choose a hurricane shutter installer in Naples?",
        "answer": "Compare installers by asking for Florida Product Approval or Miami-Dade NOA numbers, confirming in writing that the installer pulls the Collier County permit, and requesting an opening-by-opening quote rather than a per-square-foot teaser. Get written HOA or ARC approval before fabrication, ask who handles post-sale track and motor service, and verify any displayed Florida license number on myfloridalicense.com."
      }
    ],
    "relatedGuides": [
      {
        "label": "Hurricane shutter cost guide",
        "href": "/guides/hurricane-shutters-cost"
      },
      {
        "label": "Impact windows and doors cost guide",
        "href": "/guides/impact-windows-doors-cost"
      },
      {
        "label": "Naples Home Price Index: median declared shutter permit values",
        "href": "/price-index#shutters-storm-protection"
      },
      {
        "label": "Naples hurricane-season prep checklist",
        "href": "/guides/naples-hurricane-season-prep-checklist"
      },
      {
        "label": "Hurricane shutters on Marco Island",
        "href": "/guides/hurricane-shutters-marco-island"
      },
      {
        "label": "Naples Home Price Index: Hurricane shutters in Central and coastal Naples",
        "href": "/price-index/central-naples/hurricane-shutters"
      },
      {
        "label": "Naples Home Price Index: Hurricane shutters in East Naples",
        "href": "/price-index/east-naples/hurricane-shutters"
      },
      {
        "label": "Naples Home Price Index: Hurricane shutters in Golden Gate Estates",
        "href": "/price-index/golden-gate-estates/hurricane-shutters"
      },
      {
        "label": "Naples Home Price Index: Hurricane shutters in Immokalee and Ave Maria",
        "href": "/price-index/immokalee-ave-maria/hurricane-shutters"
      },
      {
        "label": "Naples Home Price Index: Hurricane shutters in North Naples",
        "href": "/price-index/north-naples/hurricane-shutters"
      },
    ],
    "compareSection": {
      "heading": "How to compare hurricane shutter installers in Naples",
      "intro": "Comparing hurricane shutter quotes in Collier County works better when every installer prices the same hardware, permitting, and service details. Use these six checks before signing a deposit:",
      "steps": [
        "**Compare by shutter type offered:** Confirm whether the company fabricates, installs, and services the specific system you want, whether that is removable storm panels ($10 to $20 per sq ft typical), hand-closed accordion shutters ($15 to $35 per sq ft), or manual and motorized roll-down shutters ($25 to $65 per sq ft). If you are weighing permanent shutters against impact glass, compare both on our [Impact Windows and Doors directory](/services/category/impact-windows-doors).",
        "**Ask for Florida Product Approval numbers and the permit plan:** Collier County sits in Florida's Wind-Borne Debris Region under the Florida Building Code (distinct from the High-Velocity Hurricane Zone of Miami-Dade and Broward). Collier County's Windows, Doors, and Shutters (PRSD) permit checklist requires an index sheet listing Florida Product Approval or Miami-Dade NOA numbers for every opening. Confirm in writing that the installer pulls the permit and schedules the final inspection.",
        "**Require an opening-by-opening quote:** Skip single per-square-foot teaser pricing. A solid quote lists each window, door, and lanai span by dimensions, shutter style, housing color, lock type, motor or manual override, and two-story access fees.",
        "**Secure HOA or ARC approval before fabrication:** Many Naples HOAs and condo associations review shutter style, housing box color, and track placement through the Architectural Review Committee. Never authorize custom fabrication until you hold written HOA approval.",
        "**Check salt-air hardware and motor service after the sale:** Coastal sand and salt pack into accordion and roll-down tracks and wear out tubular motors. Ask what fasteners and finishes are used, who services motors if one jams before a storm, and how to maintain tracks between seasons (clear grit, rinse, dry, and use dry silicone or dry PTFE spray rather than WD-40, oil, grease, or a pressure washer).",
        "**Verify any license shown on myfloridalicense.com:** When a shutter company displays a Florida contractor license (such as a CGC or specialty license), look up the exact license number on myfloridalicense.com and request current proof of general liability and workers compensation insurance."
      ],
      "closing": "For full cost breakdowns and deployment planning for seasonal owners, read our [Naples Hurricane Shutter Cost Guide](/guides/hurricane-shutters-cost) or our [Marco Island Hurricane Shutters Guide](/guides/hurricane-shutters-marco-island)."
    },
    "neighborhoods": [
      {
        "label": "Park Shore",
        "href": "/neighborhoods/park-shore"
      },
      {
        "label": "Port Royal",
        "href": "/neighborhoods/port-royal"
      },
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "Marco Island",
        "href": "/neighborhoods/marco-island"
      }
    ]
  },
  "lawn-landscaping": {
    "slug": "lawn-landscaping",
    "title": "Lawn & Landscaping Naples FL: Cost & HOA | Naples List",
    "description": "Compare 6 Naples lawn care and landscaping listings, typical mowing, maintenance, and irrigation prices, and HOA landscape approval notes.",
    "intro": "Sandy soil, irrigation clocks, and HOA landscape standards shape most Naples yards. Many lawn problems are clock, valve, or coverage problems, so ask the crew to flag stuck zones and dry corners. Snowbird houses still need a summer mow and irrigation check. Price the weekly visit separately from design, drainage, and plant replacement.",
    "quickAnswer": "A weekly or biweekly mowing visit in Naples often runs about $40 to $75, and monthly lawn maintenance commonly lands around $130 to $250. An irrigation service call is listed at $95 to $250. Many HOAs require ARC approval before changing street-facing hedges, palms, or beds.",
    "faqs": [
      {
        "question": "How much does lawn service typically cost in Naples?",
        "answer": "A standard mowing visit often runs about $40 to $75. Monthly maintenance commonly lands around $130 to $250, depending on lot size, hedging, and whether beds are included."
      },
      {
        "question": "Should irrigation be part of the landscaping quote?",
        "answer": "Yes, at least as a check. Ask the crew to flag stuck zones and dry corners rather than only cutting what is already stressed."
      },
      {
        "question": "Do I need HOA approval to change landscaping?",
        "answer": "Often yes, especially for street-facing hedges, palms, and bed redesigns. Read the ARC rules before plants are ordered."
      }
    ],
    "relatedGuides": [
      {
        "label": "Lawn and landscaping cost guide",
        "href": "/guides/lawn-landscaping-cost"
      },
      {
        "label": "Pest control and termite cost guide",
        "href": "/guides/pest-control-termite-cost"
      },
      {
        "label": "Snowbird house-closing checklist",
        "href": "/guides/snowbird-house-closing-checklist"
      }
    ],
    "neighborhoods": [
      {
        "label": "North Naples",
        "href": "/neighborhoods/north-naples"
      },
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      },
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "Golden Gate Estates",
        "href": "/neighborhoods/golden-gate-estates"
      }
    ]
  },
  "mobile-detailing-ceramic-coating": {
    "slug": "mobile-detailing-ceramic-coating",
    "title": "Mobile Detailing Naples FL: Cost & Checks | Naples List",
    "description": "Compare 6 Naples mobile detailing and ceramic coating listings, typical wash, detail, paint correction, and coating prices, and HOA driveway rules.",
    "intro": "Gulf sun, sprinkler minerals, and afternoon storms are hard on paint and glass. A mobile detailer who works at the house is convenient, but a coating job still needs shade, a clean surface, and a written warranty. Ask whether the quote is a wash, a full detail, paint correction, or a true ceramic coating, because those are different jobs. Many associations limit driveway work, water use, and hours.",
    "quickAnswer": "A mobile maintenance wash and interior refresh in Naples often runs about $125 to $250, and a full interior and exterior detail commonly lands around $200 to $450. Paint correction is listed at $400 to $1,200, and professional ceramic coating at $800 to $2,300. Ask for the coating product, layers, and written warranty.",
    "faqs": [
      {
        "question": "How much does mobile detailing typically cost in Naples?",
        "answer": "A maintenance visit often runs about $125 to $250. A full interior and exterior detail commonly lands around $200 to $450, depending on vehicle size and condition."
      },
      {
        "question": "What does ceramic coating usually cost in Southwest Florida?",
        "answer": "Professional ceramic coating commonly falls around $800 to $2,300, and paint correction can add several hundred dollars more. Confirm the product and warranty in writing."
      },
      {
        "question": "Can a mobile detailer work at a Naples condo or HOA home?",
        "answer": "Often yes, but many associations limit driveway work, water use, and hours. Check the HOA or condo rules first, and ask how they contain runoff."
      }
    ],
    "relatedGuides": [
      {
        "label": "Mobile detailing and ceramic coating cost guide",
        "href": "/guides/mobile-detailing-ceramic-coating-cost"
      },
      {
        "label": "Snowbird house-closing checklist",
        "href": "/guides/snowbird-house-closing-checklist"
      }
    ],
    "neighborhoods": [
      {
        "label": "Park Shore",
        "href": "/neighborhoods/park-shore"
      },
      {
        "label": "Port Royal",
        "href": "/neighborhoods/port-royal"
      },
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      }
    ]
  },
  "mold-inspection-remediation": {
    "slug": "mold-inspection-remediation",
    "title": "Mold Inspection & Remediation Naples FL | Naples List",
    "description": "Compare 5 Naples mold inspection and remediation listings, typical inspection and remediation prices, and Florida mold license checks.",
    "intro": "Collier County humidity, summer vacancies, and AC drain issues make mold a moisture problem first. Separate the inspection from the cleanup, and keep the assessor independent from the remediator when the job is more than a small spot. AC condensate, a roof leak, a plumbing drip, or a house closed up for the summer are the usual Naples sources. Cleanup without drying is a repeat visit.",
    "quickAnswer": "A residential mold inspection in the Naples area often lands around $250 to $700, and lab samples, if recommended, commonly add about $250 to $500. Limited remediation is listed at $1,500 to $3,500, and larger remediation with containment at $3,500 to $6,000 or more. Use a Florida-licensed mold assessor and remediator.",
    "faqs": [
      {
        "question": "How much does a mold inspection typically cost in Naples?",
        "answer": "A residential mold inspection in the Naples area often lands around $250 to $700. Lab samples, if recommended, commonly add about $250 to $500."
      },
      {
        "question": "Do I need a licensed mold assessor in Florida?",
        "answer": "Florida licenses mold assessors and mold remediators. Look up the MRSA or MRSR credential on myfloridalicense.com and ask for the license number in writing."
      },
      {
        "question": "Should the same company inspect and remediate?",
        "answer": "For a small, obvious spot some owners keep one vendor. For a larger job, an independent assessment protects you. Ask who is measuring moisture and who is clearing the work."
      }
    ],
    "relatedGuides": [
      {
        "label": "mold remediation cost in Naples",
        "href": "/guides/mold-inspection-remediation-cost"
      },
      {
        "label": "Mold remediation on Marco Island",
        "href": "/guides/mold-remediation-marco-island"
      },
      {
        "label": "Water damage restoration cost guide",
        "href": "/guides/water-damage-restoration-cost"
      },
      {
        "label": "AC repair and HVAC service cost guide",
        "href": "/guides/ac-repair-hvac-service-cost"
      }
    ],
    "neighborhoods": [
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      },
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "North Naples",
        "href": "/neighborhoods/north-naples"
      }
    ]
  },
  "water-damage-restoration": {
    "slug": "water-damage-restoration",
    "title": "Water Damage Restoration Naples FL: Cost | Naples List",
    "description": "Compare 5 Naples water damage restoration listings, typical extraction and drying prices, and the first steps after a leak or storm.",
    "intro": "Naples water losses come from supply lines, AC drain pans, roof leaks, and storm surge or wind-driven rain. The first job is extraction and drying, and rebuild comes after moisture readings say the structure is dry. Closed summer houses hide slow leaks. Ask for daily moisture logs, equipment lists, and a written drying goal.",
    "quickAnswer": "Limited emergency water extraction in Naples can start around $500 to $1,500, and drying and moisture monitoring for a typical room often lands around $1,500 to $4,000. Larger multi-room mitigation is listed at $4,000 to $12,000 or more. Start drying promptly, because Naples humidity can turn a dry-out into mold work.",
    "faqs": [
      {
        "question": "How much does water damage restoration typically cost in Naples?",
        "answer": "A limited extraction can start around $500 to $1,500. Drying a typical room often lands around $1,500 to $4,000. Multi-room storm or supply-line losses run higher."
      },
      {
        "question": "Should I wait for the insurance adjuster before drying?",
        "answer": "No. Stop the source if it is safe, document the damage, and start mitigation. Waiting for an adjuster in Naples humidity turns a dry-out into a mold job."
      },
      {
        "question": "When does water damage become a mold remediation job?",
        "answer": "If materials stay wet, or if you already see growth, bring in a Florida-licensed mold assessor for a meaningful inspection. Keep drying and remediation scopes separate when the area is more than a small patch."
      }
    ],
    "relatedGuides": [
      {
        "label": "water damage restoration cost in Naples",
        "href": "/guides/water-damage-restoration-cost"
      },
      {
        "label": "Emergency water damage in Naples",
        "href": "/guides/emergency-water-damage-naples-florida"
      },
      {
        "label": "Mold inspection and remediation cost guide",
        "href": "/guides/mold-inspection-remediation-cost"
      },
      {
        "label": "Plumbing and water heater cost guide",
        "href": "/guides/plumbing-water-heater-cost"
      }
    ],
    "neighborhoods": [
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      },
      {
        "label": "Port Royal",
        "href": "/neighborhoods/port-royal"
      },
      {
        "label": "East Naples",
        "href": "/neighborhoods/east-naples"
      }
    ]
  },
  "impact-windows-doors": {
    "slug": "impact-windows-doors",
    "title": "Impact Windows & Doors Naples FL: Cost | Naples List",
    "description": "Compare 4 Naples impact window and door listings, typical installed prices, permit and product approval notes, and Florida rebate guidance.",
    "intro": "Impact openings are a product approval, permit, and installation job. In Naples the quote should also cover HOA review, salt-air hardware, and how the crew protects floors and lanais during a whole-house replacement. Ask for product approval numbers and a written opening schedule, and keep the closed permit for insurance wind-mitigation credits and resale.",
    "quickAnswer": "Installed impact windows in Naples often run about $800 to $2,000 per opening, and an impact sliding glass door about $2,500 to $6,500. Many whole-house replacements land around $12,000 to $40,000 or more. Replacement generally needs a permit, Florida product approval, and an inspection.",
    "faqs": [
      {
        "question": "How much do impact windows typically cost in Naples?",
        "answer": "Installed impact windows often run about $800 to $2,000 per opening. Many whole-house projects land around $12,000 to $40,000, with larger or custom homes higher."
      },
      {
        "question": "Do impact windows require a permit in Collier County?",
        "answer": "Yes. Replacement impact windows and doors generally need a permit, Florida product approval, and an inspection. The contractor should pull the permit."
      },
      {
        "question": "Will impact windows lower my insurance?",
        "answer": "They can help with wind-mitigation credits, but savings depend on the carrier and the rest of the house. Ask your agent what documentation they need after the permit is closed."
      }
    ],
    "relatedGuides": [
      {
        "label": "impact windows cost in Naples",
        "href": "/guides/impact-windows-doors-cost"
      },
      {
        "label": "Florida impact window rebates guide",
        "href": "/guides/impact-window-rebates-naples-florida"
      },
      {
        "label": "Naples Home Price Index: median declared window and door permit values",
        "href": "/price-index#windows-doors-only"
      },
      {
        "label": "Hurricane shutter cost guide",
        "href": "/guides/hurricane-shutters-cost"
      },
      {
        "label": "Naples Home Price Index: Windows and doors in Bonita Springs (Collier portion)",
        "href": "/price-index/bonita-springs/windows-doors"
      },
      {
        "label": "Naples Home Price Index: Windows and doors in Central and coastal Naples",
        "href": "/price-index/central-naples/windows-doors"
      },
      {
        "label": "Naples Home Price Index: Windows and doors in East Naples",
        "href": "/price-index/east-naples/windows-doors"
      },
      {
        "label": "Naples Home Price Index: Windows and doors in Golden Gate Estates",
        "href": "/price-index/golden-gate-estates/windows-doors"
      },
      {
        "label": "Naples Home Price Index: Windows and doors in Immokalee and Ave Maria",
        "href": "/price-index/immokalee-ave-maria/windows-doors"
      },
      {
        "label": "Naples Home Price Index: Windows and doors in North Naples",
        "href": "/price-index/north-naples/windows-doors"
      },
    ],
    "neighborhoods": [
      {
        "label": "Park Shore",
        "href": "/neighborhoods/park-shore"
      },
      {
        "label": "Port Royal",
        "href": "/neighborhoods/port-royal"
      },
      {
        "label": "Old Naples",
        "href": "/neighborhoods/old-naples"
      },
      {
        "label": "Marco Island",
        "href": "/neighborhoods/marco-island"
      }
    ]
  },
  "hvac": {
    "slug": "hvac",
    "title": "AC Repair & HVAC Naples FL: Cost & Licenses | Naples List",
    "description": "Compare 3 Naples HVAC listings, typical AC tune-up, repair, and replacement prices, Florida CAC license checks, and permit notes.",
    "intro": "Naples houses run cooling most of the year. A useful HVAC quote separates a drain-line clog, a capacitor, and a full replacement, and it names who pulls the permit if equipment changes. Most summer AC failures start as a clogged condensate line, a dirty filter, or a frozen coil. For a vacant summer house, set a humidistat plan instead of shutting the system off.",
    "quickAnswer": "A Naples AC diagnostic or service call often runs about $95 to $195, and common repairs such as a capacitor, contactor, or drain-line clearing commonly land around $150 to $650. Central system replacement for a typical single-family home is listed at $7,500 to $16,000 or more. Look up the Florida CAC license before hiring.",
    "faqs": [
      {
        "question": "How much does AC repair typically cost in Naples?",
        "answer": "A diagnostic visit often runs about $95 to $195. Common repairs such as a capacitor, contactor, or drain-line clearing commonly land around $150 to $650. A full system replacement is a different quote."
      },
      {
        "question": "What humidistat setting should a vacant Naples house use?",
        "answer": "Many seasonal owners leave cooling on with a humidistat or thermostat around 76 to 78 F and keep the drain line clear. Shutting the system off in a closed Collier County house is a mold risk."
      },
      {
        "question": "Do I need a licensed HVAC contractor in Florida?",
        "answer": "Yes for repair and replacement of AC equipment. Look up the Florida CAC license yourself on myfloridalicense.com and ask who pulls the Collier County or municipal permit."
      }
    ],
    "relatedGuides": [
      {
        "label": "AC repair and HVAC service cost guide",
        "href": "/guides/ac-repair-hvac-service-cost"
      },
      {
        "label": "The $5,000 AC rule guide",
        "href": "/guides/5000-ac-rule-naples-florida"
      },
      {
        "label": "Naples Home Price Index: median declared AC changeout permit values",
        "href": "/price-index#ac-replacement"
      },
      {
        "label": "Air duct and dryer vent cleaning cost guide",
        "href": "/guides/air-duct-dryer-vent-cleaning-cost"
      },
      {
        "label": "Mold inspection and remediation cost guide",
        "href": "/guides/mold-inspection-remediation-cost"
      },
      {
        "label": "AC repair in Golden Gate Estates",
        "href": "/guides/ac-repair-golden-gate-estates"
      },
      {
        "label": "Naples Home Price Index: AC changeout in Bonita Springs (Collier portion)",
        "href": "/price-index/bonita-springs/ac-changeout"
      },
      {
        "label": "Naples Home Price Index: AC changeout in Central and coastal Naples",
        "href": "/price-index/central-naples/ac-changeout"
      },
      {
        "label": "Naples Home Price Index: AC changeout in East Naples",
        "href": "/price-index/east-naples/ac-changeout"
      },
      {
        "label": "Naples Home Price Index: AC changeout in Golden Gate Estates",
        "href": "/price-index/golden-gate-estates/ac-changeout"
      },
      {
        "label": "Naples Home Price Index: AC changeout in Immokalee and Ave Maria",
        "href": "/price-index/immokalee-ave-maria/ac-changeout"
      },
      {
        "label": "Naples Home Price Index: AC changeout in North Naples",
        "href": "/price-index/north-naples/ac-changeout"
      },
    ],
    "neighborhoods": [
      {
        "label": "North Naples",
        "href": "/neighborhoods/north-naples"
      },
      {
        "label": "Pelican Bay",
        "href": "/neighborhoods/pelican-bay"
      },
      {
        "label": "Port Royal",
        "href": "/neighborhoods/port-royal"
      },
      {
        "label": "Golden Gate Estates",
        "href": "/neighborhoods/golden-gate-estates"
      }
    ]
  },
  roofing: {
    slug: "roofing",
    title: "Roofing Contractors in Naples, FL | Naples List",
    description:
      "Find Naples roofing contractors for repair, replacement, and hurricane inspections. Compare Florida license checks and Collier County permit notes.",
    h1: "Roofing in Naples, FL",
    intro:
      "Naples roof work usually starts with a leak trace or a pre-storm inspection, then moves to tile, shingle, or flashing repair when the photos show a clear defect. Salt air, afternoon storms, and estate-scale roofs change the scope. Ask who pulls the permit for replacement work, and keep the closed inspection record for insurance and resale.",
    quickAnswer:
      "A pre-storm or insurance roof inspection in Naples often lands around $150 to $450, and roof leak diagnosis about $150 to $400. Minor tile, shingle, or flashing repair commonly runs $350 to $1,500. Most roof repair and all replacement work need a permit and a licensed contractor.",
    faqs: [
      {
        question: "How much does a roof inspection typically cost in Naples?",
        answer:
          "A pre-storm or insurance roof inspection often lands around $150 to $450. Ask whether photos and a written repair list are included.",
      },
      {
        question: "Do roof repairs need a permit in Collier County?",
        answer:
          "Most roof repair and all replacement work need a permit and a licensed contractor. Ask who pulls the permit and keep the closed inspection record.",
      },
      {
        question: "Where can I see neighborhood roof replacement permit values?",
        answer:
          "The Naples Home Price Index publishes median declared values for roof replacement permits in unincorporated Collier County, including neighborhood pages when the sample is large enough.",
      },
    ],
    relatedGuides: [
      {
        label: "Roof repair and hurricane inspection cost guide",
        href: "/guides/roof-repair-hurricane-inspection-cost",
      },
      {
        label: "Naples Home Price Index: median declared roof permit values",
        href: "/price-index#roof-replacement",
      },
      {
        label: "Naples hurricane-season prep checklist",
        href: "/guides/naples-hurricane-season-prep-checklist",
      },
      {
        label: "Naples Home Price Index: Roof replacement in Central and coastal Naples",
        href: "/price-index/central-naples/roof-replacement",
      },
      {
        label: "Naples Home Price Index: Roof replacement in East Naples",
        href: "/price-index/east-naples/roof-replacement",
      },
      {
        label: "Naples Home Price Index: Roof replacement in Golden Gate Estates",
        href: "/price-index/golden-gate-estates/roof-replacement",
      },
      {
        label: "Naples Home Price Index: Roof replacement in Immokalee and Ave Maria",
        href: "/price-index/immokalee-ave-maria/roof-replacement",
      },
      {
        label: "Naples Home Price Index: Roof replacement in North Naples",
        href: "/price-index/north-naples/roof-replacement",
      },
    ],
    neighborhoods: [
      { label: "North Naples", href: "/neighborhoods/north-naples" },
      { label: "East Naples", href: "/neighborhoods/east-naples" },
      { label: "Golden Gate Estates", href: "/neighborhoods/golden-gate-estates" },
      { label: "Marco Island", href: "/neighborhoods/marco-island" },
    ],
  },
};

export function getCategoryPageUpgrade(slug: string): CategoryPageUpgrade | undefined {
  return CATEGORY_PAGE_UPGRADES[slug];
}
