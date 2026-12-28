export type NeighborhoodSlug =
  | "pelican-bay"
  | "park-shore"
  | "old-naples"
  | "north-naples"
  | "briarwood"
  | "port-royal";

export type NeighborhoodFocus = "coastal" | "hoa";

export type NeighborhoodFaq = {
  question: string;
  answer: string;
};

export type Neighborhood = {
  slug: NeighborhoodSlug;
  name: string;
  focus: NeighborhoodFocus;
  title: string;
  description: string;
  intro: string;
  context: string[];
  maintenanceNotes: string[];
  priorityCategories: string[];
  faqs: NeighborhoodFaq[];
};

export const NEIGHBORHOOD_SLUGS = [
  "pelican-bay",
  "park-shore",
  "old-naples",
  "north-naples",
  "briarwood",
  "port-royal",
] as const satisfies readonly NeighborhoodSlug[];

export const NEIGHBORHOODS: Record<NeighborhoodSlug, Neighborhood> = {
  "pelican-bay": {
    slug: "pelican-bay",
    name: "Pelican Bay",
    focus: "hoa",
    title: "Trusted Home Services in Pelican Bay, Naples FL | Naples List",
    description:
      "Pelican Bay condo, coach-home, and villa vendors in Naples, FL. HOA certificate rules, summer AC duct work, dryer vents, and indoor air quality.",
    intro:
      "Pelican Bay is a stack of high-rise residences, coach homes, and villa associations west of US-41. Most service calls here start with a gate list, an ARC packet, or a mechanical-room key, not a driveway.",
    context: [
      "Towers along the tram loop keep windows shut for months, so indoor air quality, condensate pans, and shared laundry rooms matter more than curb appeal. Coach-home owners often share a wall and a dryer chase with a neighbor, which is why lint and humidity travel farther than people expect.",
      "Villa associations publish vendor certificate rules: insurance limits, after-hours access, and which balconies can hold a ladder. A crew that already knows those packets finishes the visit. A crew that learns them at the lobby wastes the morning.",
    ],
    maintenanceNotes: [
      "HOA and ARC vendor certificates: keep the association packet current before anyone rolls a cart through the lobby or stages equipment on a coach-home pad.",
      "Nonstop summer AC ducts: closed towers run cooling almost year-round. Dust in returns and supply boots shows up as weak airflow in bedrooms that never get a cross-breeze.",
      "Dryer vent stacks: vertical laundry chases in mid-rise buildings pack lint. Slow dry times are a fire and moisture warning, not a machine problem.",
      "Indoor air quality: musty closets, sweating registers, and a stale tram-level lobby usually mean humidity is winning. Ask for a written duct and drain-line scope.",
    ],
    priorityCategories: [
      "HVAC",
      "Cleaning",
      "Electrical",
      "Handyman",
      "Painting",
      "Outdoor Lighting",
    ],
    faqs: [
      {
        question: "Do Pelican Bay vendors need an HOA or ARC certificate before they start?",
        answer:
          "Usually yes. High-rise, coach-home, and villa associations often require a current certificate of insurance, a named contact, and sometimes an ARC notice before work begins. Ask the manager which packet applies to your building, then hire a crew that can produce it the same day.",
      },
      {
        question: "Why do Pelican Bay dryer vents and AC ducts need summer attention?",
        answer:
          "Towers and coach homes stay closed through the long cooling season. Continuous AC runtime loads ducts with dust, and stacked laundry rooms push lint into shared or vertical vents. If a dryer needs two cycles or a bedroom register barely moves a tissue, schedule both inspections before guests arrive.",
      },
      {
        question: "How should a Pelican Bay owner think about indoor air quality?",
        answer:
          "Start with humidity, not fragrance. Check closet corners, the air-handler closet, and any musty return. A written scope should name the ducts, the drain line, and whether the association must unlock a mechanical room. Naples List does not invent indoor-air claims for any listing.",
      },
    ],
  },
  "park-shore": {
    slug: "park-shore",
    name: "Park Shore",
    focus: "coastal",
    title: "Trusted Home Services in Park Shore, Naples FL | Naples List",
    description:
      "Park Shore Gulf-front and Venetian Bay home services in Naples, FL. Salt spray, impact windows and doors, shutter tracks, and mobile auto detailing.",
    intro:
      "Park Shore sits between the Gulf beach and Venetian Bay, so houses and high-rises take salt spray from two directions. Hardware, glass, and daily drivers all show that exposure first.",
    context: [
      "Gulf Shore Drive towers and single-family coastal homes share the same weather: wind-driven salt, bright sun on west glass, and sand that migrates into shutter tracks after a beach walk. Venetian Bay adds a second salt source on the east side of many lots, which is why inland-facing rails still pit.",
      "Owners here typically book impact windows and doors, shutter-track servicing, and a rinse schedule for exterior metal. Luxury mobile auto detailing belongs on the same list because cars parked in open Gulf air collect the same film as the lanai sliders.",
    ],
    maintenanceNotes: [
      "Venetian Bay salt spray: rinse rails, sliders, and garage hardware on the bay side, not only the Gulf elevation. Pitting starts where the film sits overnight.",
      "Impact windows and doors: Gulf-front openings take wind, salt, and UV. Ask for product-approval numbers and a written install scope before anyone pulls a frame.",
      "Shutter track servicing: sand packs the lower track. A short clean-and-cycle visit is cheaper than a stuck panel when a June squall is already on radar.",
      "Luxury mobile auto detailing: open parking and salt air dull clear coat. A mobile detailer who works Park Shore buildings can treat the car where it sits.",
    ],
    priorityCategories: [
      "Painting",
      "Outdoor Lighting",
      "Pool",
      "HVAC",
      "Cleaning",
      "Pavers",
    ],
    faqs: [
      {
        question: "How does Venetian Bay salt spray change Park Shore maintenance?",
        answer:
          "Park Shore is not only a beach neighborhood. Many homes and towers also face Venetian Bay, so salt film lands on east and west hardware. Rinse rails, sliders, and shutter fasteners on both exposures, and do not assume the bay side stays dry.",
      },
      {
        question: "What should Park Shore owners ask before impact window or shutter work?",
        answer:
          "Ask for product-approval numbers, a written opening schedule, and how the crew will protect finished interiors in a high-rise or Gulf-front house. For shutters, ask them to cycle every panel and clear sand from the tracks, not just wipe the face.",
      },
      {
        question: "Why is mobile auto detailing on a Park Shore home-service list?",
        answer:
          "Cars that live in open Gulf or bay air collect the same salt film as lanai glass. A luxury mobile detailer can wash, decontaminate, and coat a vehicle in the building garage or driveway without a shop drop-off. Confirm they carry insurance that the association will accept.",
      },
    ],
  },
  "old-naples": {
    slug: "old-naples",
    name: "Old Naples",
    focus: "coastal",
    title: "Trusted Home Services in Old Naples, Naples FL | Naples List",
    description:
      "Old Naples cottage and custom-home services near Fifth Avenue and Third Street South. Coastal stucco painting, older duct mold, and storm-shutter retrofits.",
    intro:
      "Old Naples is the original beach-town grid: historic coastal cottages, rebuilt custom houses, and tight lots a short walk from Fifth Avenue and Third Street South.",
    context: [
      "Crews here work around narrow drives, mature shade, and neighbors who notice noise and parking. A cottage that still has original stucco needs a different paint and wash plan than a new custom build two doors down.",
      "Older ductwork in closed cottages is a mold-prevention job as much as an airflow job. Many openings still need storm-shutter retrofits, especially on houses that kept smaller windows when the rest of the block went to impact glass.",
    ],
    maintenanceNotes: [
      "Coastal exterior stucco painting: salt and shade chalk the original cottage walls. Ask for a wash, crack repair, and coating system named in writing, not a one-coat refresh.",
      "Mold prevention in older ductwork: cramped attic runs and long closed seasons hold moisture. Inspect returns and the air handler before anyone talks about a remodel.",
      "Storm-shutter retrofits: cottages with mixed original and updated openings need a shutter plan that fits the remaining frames. Confirm track clearance on tight side yards.",
      "Fifth Avenue and Third Street South access: schedule deliveries around the beach-town grid. Crews that know the parking rules keep the visit quiet.",
    ],
    priorityCategories: [
      "Painting",
      "Handyman",
      "Cleaning",
      "HVAC",
      "Electrical",
      "Remodeling",
    ],
    faqs: [
      {
        question: "What is different about painting a historic Old Naples cottage?",
        answer:
          "Older stucco near the Gulf chalks, holds hairline cracks, and sits close to neighboring walls. A proper scope names the wash, the crack repair, the coating, and how the crew will stage on a narrow lot near Fifth Avenue or Third Street South.",
      },
      {
        question: "Why check older Old Naples ductwork for mold risk?",
        answer:
          "Cottages that stayed closed through summer can hold moisture in original duct runs and air-handler closets. Look for musty returns, stained boots, and a system that never quite dries the small rooms. Ask for photos before anyone seals or replaces a run.",
      },
      {
        question: "Do Old Naples homes still need storm-shutter retrofits?",
        answer:
          "Many do. Some cottages kept original openings, and some custom rebuilds mixed impact glass with older wings. Walk every elevation, note which openings already have rated protection, and get a retrofit plan for the rest before storm season.",
      },
    ],
  },
  "north-naples": {
    slug: "north-naples",
    name: "North Naples",
    focus: "hoa",
    title: "Trusted Home Services in North Naples, Naples FL | Naples List",
    description:
      "North Naples family-home services off Immokalee Road and Vanderbilt Beach Road. Multi-zone HVAC, duct cleaning, painting, trees, landscape, and remodeling.",
    intro:
      "North Naples is a run of growing family communities off Immokalee Road and Vanderbilt Beach Road. The houses are larger, the AC is often multi-zone, and the yearly list is cooling, paint, trees, and remodel work.",
    context: [
      "These neighborhoods sit inland from the open Gulf, so salt spray is lighter than Park Shore, but afternoon heat and irrigation overspray still punish stucco and landscape beds. Two-story family houses commonly run more than one air handler, which is why a single-zone tune-up misses half the complaint.",
      "Owners here call for multi-zone HVAC, air duct cleaning, exterior house painting, tree and landscape upkeep, and kitchen or bath remodeling. The useful list is named local crews who can work an HOA calendar without turning the job into a bidding war.",
    ],
    maintenanceNotes: [
      "Multi-zone HVAC: map every thermostat and air handler before a service visit. A warm upstairs zone is often a damper, drain, or duct issue, not a reason to replace the whole system.",
      "Air duct cleaning: long cooling seasons in family houses pack returns with dust. Pair duct work with a filter and drain-line check on each zone.",
      "Exterior house painting: west walls and garage elevations fade first. Ask for a written prep plan that includes mildew wash and caulk at the sliders.",
      "Tree, landscape, and remodeling: canopy work, irrigation coverage, and interior remodel dust should be sequenced so a paint crew is not washing pollen off a fresh coat.",
    ],
    priorityCategories: [
      "HVAC",
      "Painting",
      "Tree Services",
      "Remodeling",
      "Pavers",
      "Electrical",
    ],
    faqs: [
      {
        question: "Why do North Naples family houses need multi-zone HVAC attention?",
        answer:
          "Many homes off Immokalee Road and Vanderbilt Beach Road run two or more zones. A single thermostat reading does not describe the upstairs, the bonus room, or a closed guest wing. Ask the technician to test each zone, each drain line, and each return.",
      },
      {
        question: "When should a North Naples owner schedule duct cleaning and exterior painting?",
        answer:
          "Duct cleaning fits after a long cooling season, especially if filters load quickly. Exterior painting fits when the west wall chalks or mildew returns after a wash. Do not paint over a dirty wall, and do not ignore weak airflow while the crew is already on site.",
      },
      {
        question: "How should tree work and remodeling be sequenced in North Naples?",
        answer:
          "Trim canopy and check irrigation before exterior paint so sap and overspray do not stain a fresh coat. Keep interior remodeling dust contained if anyone is also cleaning ducts. Get each trade's scope in writing so the HOA calendar stays intact.",
      },
    ],
  },
  briarwood: {
    slug: "briarwood",
    name: "Briarwood",
    focus: "hoa",
    title: "Trusted Home Services in Briarwood, Naples FL | Naples List",
    description:
      "Briarwood gated single-family home services in East and Central Naples. Screened lanais, pool cages, paver driveways, lawn care, and irrigation upkeep.",
    intro:
      "Briarwood is a gated pocket of single-family homes in East and Central Naples. The daily maintenance picture is the screened lanai, the pool cage, the paver driveway, and the lawn that irrigation either saves or floods.",
    context: [
      "These lots sit away from open beach spray, so the wear pattern is shade, pollen, and summer storms rather than Gulf salt. Screened lanais collect oak debris. Pool cages stain at the fasteners. Paver driveways settle where irrigation lines leak under the edge.",
      "Owners typically call for pool service, paver reset or sealing, lawn and irrigation repair, tree work, and practical painting or handyman visits. A gated entry means the crew needs the current guest list, not a hopeful stop at the call box.",
    ],
    maintenanceNotes: [
      "Screened lanais: rinse pollen and oak debris off the screen and the cage frame. Torn panels let in the insects the enclosure was built to keep out.",
      "Pool cages: check fasteners, door sweeps, and stained aluminum after summer storms. A cage that racks in wind is a safety item, not a cosmetic one.",
      "Paver driveways: look for rocking units, sand washout, and irrigation overspray that keeps one edge wet. Reset and reseal before the base fails.",
      "Lawn and irrigation upkeep: East and Central Naples lawns burn in dry weeks and fungus in wet ones. Walk the heads, then mow to the height the grass actually wants.",
    ],
    priorityCategories: [
      "Pool",
      "Pavers",
      "Tree Services",
      "Painting",
      "Handyman",
      "Cleaning",
    ],
    faqs: [
      {
        question: "What should a Briarwood owner inspect on a screened lanai and pool cage?",
        answer:
          "Walk the enclosure after storms. Look for torn screen, loose fasteners, a door that no longer latches, and staining where irrigation hits the aluminum. Clean debris off the cage roof so water can leave instead of sitting on the frame.",
      },
      {
        question: "Why do Briarwood paver driveways and irrigation belong on the same visit?",
        answer:
          "A leaking head or a broken lateral often shows up as a sunken paver edge or a constantly wet joint. Resetting stone without fixing the water source wastes the repair. Ask the crew to run the zones, then decide whether the driveway needs sand, reset, or sealer.",
      },
      {
        question: "How does gated access change Briarwood vendor visits?",
        answer:
          "Give the gate the crew name, vehicle, and arrival window before the truck arrives. Pool, lawn, and paver visits often need hose access and a place to stage materials. A clear guest list keeps the appointment from dying at the call box.",
      },
    ],
  },
  "port-royal": {
    slug: "port-royal",
    name: "Port Royal",
    focus: "coastal",
    title: "Trusted Home Services in Port Royal, Naples FL | Naples List",
    description:
      "Port Royal waterfront estate services in Naples, FL. Bayfront salt-air corrosion, hurricane shutters, impact glass, marine-grade finishes, and humidity control.",
    intro:
      "Port Royal is Naples waterfront estate country: deep-water lots, bayfront exposure, and houses whose metal, glass, and millwork live in salt air.",
    context: [
      "Many estates face the bay, a canal, or both, so corrosion is not limited to the Gulf elevation. Hurricane shutters, impact glass, dock-adjacent hardware, and exterior lighting all pit if the rinse schedule slips. Marine-grade exterior finishes are the practical baseline, not an upgrade pitch.",
      "Large volumes of glass and long closed seasons also make whole-home humidity control a standing item. An estate that looks dry in the foyer can still sweat in a wine room, a lower gallery, or a mechanical closet that never sees a cross-breeze.",
    ],
    maintenanceNotes: [
      "Bayfront salt-air corrosion: rinse and inspect shutter fasteners, rail shoes, and dock-adjacent metal on a set calendar. Chalky white residue is the early warning.",
      "Hurricane shutters and impact glass: estate openings are large and easy to neglect. Cycle every panel, confirm motors, and check impact seals before storm season.",
      "Marine-grade exterior finishes: specify coatings, fasteners, and lighting hardware rated for salt air. Inland products fail early on a waterfront lot.",
      "Whole-home humidity control: log indoor humidity in closed wings, not only the main rooms. Pair dehumidification with duct and drain-line checks on every air handler.",
    ],
    priorityCategories: [
      "Outdoor Lighting",
      "Pool",
      "Painting",
      "Stone & Countertops",
      "HVAC",
      "Cleaning",
    ],
    faqs: [
      {
        question: "How does bayfront exposure change Port Royal shutter and glass care?",
        answer:
          "Waterfront estates take salt from the bay and canals, not only from the Gulf. Hurricane shutter tracks, motors, and impact-glass seals need a rinse and cycle schedule. Ask the crew to document every opening, including those that face the water.",
      },
      {
        question: "What does marine-grade mean for a Port Royal exterior finish?",
        answer:
          "It means fasteners, lighting, rail hardware, and coatings chosen for salt air, plus a written rinse plan. A finish that lasts inland can chalk or pit on a bayfront wall in a single wet summer. Confirm the product rating before anyone opens a can.",
      },
      {
        question: "Why is whole-home humidity control a Port Royal estate issue?",
        answer:
          "Large houses with many closed rooms can hide moisture away from the rooms people use every day. Log humidity in galleries, storage, and mechanical closets. If readings stay high, inspect ducts, drain lines, and dehumidification on each air handler before guests arrive.",
      },
    ],
  },
};

export function isNeighborhoodSlug(value: string): value is NeighborhoodSlug {
  return (NEIGHBORHOOD_SLUGS as readonly string[]).includes(value);
}

export function getNeighborhood(slug: string): Neighborhood | undefined {
  if (!isNeighborhoodSlug(slug)) return undefined;
  return NEIGHBORHOODS[slug];
}

export function listNeighborhoods(): Neighborhood[] {
  return NEIGHBORHOOD_SLUGS.map((slug) => NEIGHBORHOODS[slug]);
}

export function otherNeighborhoods(slug: NeighborhoodSlug): Neighborhood[] {
  return listNeighborhoods().filter((neighborhood) => neighborhood.slug !== slug);
}

export function neighborhoodCopyText(neighborhood: Neighborhood): string {
  return [
    neighborhood.title,
    neighborhood.description,
    neighborhood.intro,
    ...neighborhood.context,
    ...neighborhood.maintenanceNotes,
    ...neighborhood.faqs.flatMap((faq) => [faq.question, faq.answer]),
  ].join(" ");
}
