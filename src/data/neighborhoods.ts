export type NeighborhoodSlug =
  | "pelican-bay"
  | "park-shore"
  | "old-naples"
  | "north-naples"
  | "briarwood"
  | "port-royal"
  | "golden-gate-estates"
  | "east-naples"
  | "marco-island";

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
  relatedGuideSlugs: string[];
  /** Defaults to `${name}, Naples, FL` in schema and vendor copy. */
  areaServed?: string;
  /** Defaults to Trusted Home Services in {name}, Naples FL */
  pageHeadline?: string;
  faqs: NeighborhoodFaq[];
};

export const NEIGHBORHOOD_SLUGS = [
  "pelican-bay",
  "park-shore",
  "old-naples",
  "north-naples",
  "briarwood",
  "port-royal",
  "golden-gate-estates",
  "east-naples",
  "marco-island",
] as const satisfies readonly NeighborhoodSlug[];

export const NEIGHBORHOODS: Record<NeighborhoodSlug, Neighborhood> = {
  "pelican-bay": {
    slug: "pelican-bay",
    name: "Pelican Bay",
    focus: "hoa",
    title: "Home Services in Pelican Bay, Naples FL | Naples List",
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
      "Indoor air quality: musty closets, sweating registers, and a stale lobby usually mean humidity is winning. Ask for a written duct and drain-line scope.",
    ],
    priorityCategories: [
      "HVAC",
      "Air Duct & Dryer Vent Cleaning",
      "Mold Inspection & Remediation",
      "Cleaning",
      "Handyman",
      "Impact Windows & Doors",
    ],
    relatedGuideSlugs: [
      "air-duct-dryer-vent-cleaning-cost",
      "ac-repair-hvac-service-cost",
      "mold-inspection-remediation-cost",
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
    title: "Home Services in Park Shore, Naples FL | Naples List",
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
      "Condo and tower access: ask the building manager about vendor insurance certificates, elevator reservations, and work hours before scheduling.",
    ],
    priorityCategories: [
      "Impact Windows & Doors",
      "Hurricane Shutters",
      "Painting",
      "Mobile Detailing & Ceramic Coating",
      "Pool",
      "Outdoor Lighting",
    ],
    relatedGuideSlugs: [
      "impact-windows-doors-cost",
      "hurricane-shutters-cost",
      "mobile-detailing-ceramic-coating-cost",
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
    title: "Home Services in Old Naples, Naples FL | Naples List",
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
      "Flood zone check: look up the parcel on the 2024 FEMA flood maps before planning a rebuild, addition, or equipment relocation.",
    ],
    priorityCategories: [
      "Painting",
      "Hurricane Shutters",
      "Mold Inspection & Remediation",
      "Air Duct & Dryer Vent Cleaning",
      "Handyman",
      "Impact Windows & Doors",
    ],
    relatedGuideSlugs: [
      "painting-cost",
      "hurricane-shutters-cost",
      "mold-inspection-remediation-cost",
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
    title: "Home Services in North Naples, Naples FL | Naples List",
    description:
      "North Naples family community home services off Immokalee Road and Vanderbilt Beach Road. Multi-zone HVAC, duct cleaning, exterior painting, and trees.",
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
      "HOA calendars: many communities set work hours and vendor gate rules. Confirm them before booking a multi-day job.",
    ],
    priorityCategories: [
      "HVAC",
      "Air Duct & Dryer Vent Cleaning",
      "Painting",
      "Tree Services",
      "Remodeling",
      "Lawn & Landscaping",
    ],
    relatedGuideSlugs: [
      "ac-repair-hvac-service-cost",
      "5000-ac-rule-naples-florida",
      "painting-cost",
      "exterior-painting-north-naples",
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
    title: "Home Services in Briarwood, Naples FL | Naples List",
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
    relatedGuideSlugs: [
      "pool-service-repair-cost",
      "lawn-landscaping-cost",
      "painting-cost",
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
    title: "Home Services in Port Royal, Naples FL | Naples List",
    description:
      "Port Royal waterfront estate home services in Naples, FL. Bayfront salt-air corrosion, hurricane shutters, impact glass, and whole-home humidity control.",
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
      "Hurricane Shutters",
      "Impact Windows & Doors",
      "Outdoor Lighting",
      "Pool",
      "Painting",
      "HVAC",
    ],
    relatedGuideSlugs: [
      "hurricane-shutters-cost",
      "impact-windows-doors-cost",
      "naples-hurricane-season-prep-checklist",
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
  "golden-gate-estates": {
    slug: "golden-gate-estates",
    name: "Golden Gate Estates",
    focus: "hoa",
    title: "Home Services in Golden Gate Estates, Naples | Naples List",
    description:
      "Golden Gate Estates home services in Naples, FL. Well and septic care, large-lot tree and lawn work, storm prep, and Collier County permit notes.",
    intro:
      "Golden Gate Estates is acreage country east of the Tamiami Trail, with lots that commonly run from just over an acre to five acres or more. Many homes here draw water from a private well and treat wastewater with a septic system, which changes the plumbing, water treatment, and landscape list.",
    context: [
      "Most Golden Gate Estates parcels draw their water from a private well, and iron and sulfur are common in some local wells. Those minerals can stain pools, fixtures, and driveways if the treatment system is not maintained. A home on a well usually treats its own wastewater with a septic tank and drain field.",
      "There is generally no homeowners association to approve a plan, but Collier County permits and inspects homes, pools, barns, and guest houses. Large lots bring more tree canopy, longer driveways, and more irrigation lines than a typical subdivision lot.",
    ],
    maintenanceNotes: [
      "Well water treatment: ask for the age of the pump, pressure tank, and treatment system, and test a private well regularly. Florida health officials encourage owners to test a private well every year.",
      "Septic awareness: know where the tank and drain field sit before adding a pool, barn, or guest house. Keep heavy equipment off the drain field.",
      "Tree and storm prep: large lots often carry mature trees near roofs, pool cages, and driveways. Book trimming before hurricane season, not after a storm is named.",
      "Permits: homes here are in unincorporated Collier County, so permits go through the county. Ask the contractor who pulls the permit.",
    ],
    priorityCategories: [
      "Plumbing",
      "Tree Services",
      "Lawn & Landscaping",
      "Pool",
      "Electrical",
      "Pest Control",
    ],
    relatedGuideSlugs: [
      "plumbing-water-heater-cost",
      "naples-hurricane-season-prep-checklist",
      "lawn-landscaping-cost",
      "pool-service-repair-cost",
      "ac-repair-golden-gate-estates",
    ],
    faqs: [
      {
        question: "Do Golden Gate Estates homes use well water?",
        answer:
          "Most Golden Gate Estates parcels, and many homes in nearby estate neighborhoods, draw their water from a private well. Some parcels on the western edge can connect to county water or sewer. Confirm the setup for the specific property.",
      },
      {
        question: "Why does well water stain fixtures and pool surfaces?",
        answer:
          "Iron and sulfur are common in some local wells, and they can stain pools, fixtures, and driveways if the treatment system is not maintained.",
      },
      {
        question: "Who issues building permits in Golden Gate Estates?",
        answer:
          "Golden Gate Estates is in unincorporated Collier County, so Collier County permits and inspects homes, pools, barns, and guest houses. Ask the contractor who pulls the permit.",
      },
    ],
  },
  "east-naples": {
    slug: "east-naples",
    name: "East Naples",
    focus: "coastal",
    title: "Home Services in East Naples, Naples FL | Naples List",
    description:
      "East Naples home services for canal, golf, and inland communities. Flood zone checks, storm water cleanup, AC humidity, lawn and pool care.",
    intro:
      "East Naples covers a wide mix of communities south and east of downtown Naples, including canal neighborhoods, golf communities, and inland subdivisions. Home service needs vary by flood zone, home age, and whether the property sits on a canal, so start with the parcel, not the neighborhood name.",
    context: [
      "Flood risk differs from street to street. The 2024 FEMA flood maps, now in effect for construction and insurance in Collier County and the City of Naples, replaced the 2012 maps. Look up the property on the current map before planning repairs after a storm or moving mechanical equipment.",
      "After heavy rain or a storm surge, water that enters a house is a drying job first. Extraction and drying should start promptly, because Naples humidity can turn a dry-out into mold work.",
    ],
    maintenanceNotes: [
      "Flood zone check: confirm the current FEMA zone for the address on the 2024 maps, and keep elevation and insurance documents with the house records.",
      "Storm water cleanup: photograph damage before cleanup, and call a restoration crew for extraction and drying if water entered.",
      "AC and humidity: long cooling seasons load ducts and drain lines. Keep the condensate drain clear, especially in homes that sit empty in summer.",
      "Lawn, irrigation, and pool: keep written service schedules through the summer, and check irrigation coverage after heavy rain.",
    ],
    priorityCategories: [
      "Water Damage Restoration",
      "HVAC",
      "Roofing",
      "Lawn & Landscaping",
      "Pool",
      "Plumbing",
    ],
    relatedGuideSlugs: [
      "water-damage-restoration-cost",
      "mold-inspection-remediation-cost",
      "roof-repair-hurricane-inspection-cost",
      "naples-hurricane-season-prep-checklist",
      "emergency-water-damage-naples-florida",
    ],
    faqs: [
      {
        question: "How do I find the flood zone for an East Naples home?",
        answer:
          "Use the current 2024 FEMA flood maps adopted for Collier County and the City of Naples, which replaced the 2012 maps. Check the specific parcel, because flood zones can change from street to street.",
      },
      {
        question: "What should I do first if water entered my East Naples home?",
        answer:
          "If it is safe, stop the source, photograph the damage, and call a water damage restoration crew for extraction and drying. Waiting in Naples humidity turns a dry-out into mold work.",
      },
      {
        question: "Which permits apply in East Naples?",
        answer:
          "It depends on the address. Homes inside the City of Naples go through the city, and homes in unincorporated Collier County go through the county. Ask the contractor which office issues the permit.",
      },
    ],
  },
  "marco-island": {
    slug: "marco-island",
    name: "Marco Island",
    focus: "coastal",
    title: "Home Services on Marco Island, FL | Naples List",
    description:
      "Marco Island home services for canal, beach, and condo properties. Salt air, storm exposure, City of Marco Island permits, and flood zone checks.",
    areaServed: "Marco Island, FL",
    pageHeadline: "Trusted Home Services on Marco Island, FL",
    intro:
      "Marco Island is a separate city south of Naples, with canal homes, beachfront condos, and Gulf exposure on most sides. Salt air, storm surge risk, and a city building department of its own shape the home service list here.",
    context: [
      "Because Marco Island is surrounded by water, salt air reaches hardware, shutters, railings, and outdoor AC equipment across much of the island. Rinse schedules and marine-grade finishes matter for metal and fasteners.",
      "Marco Island has its own Building Services department for permits, separate from Collier County and the City of Naples. Ask any contractor who pulls the permit and confirm it is issued by the City of Marco Island.",
    ],
    maintenanceNotes: [
      "Salt-air corrosion: rinse and inspect shutter tracks, railings, sliders, and AC condenser coils on a set calendar.",
      "Permits: Marco Island permits go through City of Marco Island Building Services. Keep the closed permit for insurance and resale.",
      "Flood zone check: look up the parcel on the current FEMA flood map before planning repairs, equipment relocation, or a rebuild.",
      "Storm prep: name who will deploy shutters or confirm impact openings if the owner is away, and plan for water extraction if water enters.",
    ],
    priorityCategories: [
      "Hurricane Shutters",
      "Impact Windows & Doors",
      "HVAC",
      "Pool",
      "Water Damage Restoration",
      "Painting",
    ],
    relatedGuideSlugs: [
      "hurricane-shutters-cost",
      "impact-windows-doors-cost",
      "naples-hurricane-season-prep-checklist",
      "water-damage-restoration-cost",
      "mold-remediation-marco-island",
      "hurricane-shutters-marco-island",
    ],
    faqs: [
      {
        question: "Who issues building permits on Marco Island?",
        answer:
          "The City of Marco Island has its own Building Services department. Permits on Marco Island go through the city, not Collier County or the City of Naples.",
      },
      {
        question: "Why does salt air matter for Marco Island homes?",
        answer:
          "Salt air corrodes metal hardware, shutter tracks, railings, and outdoor AC coils. Regular rinsing and marine-grade finishes slow that damage.",
      },
      {
        question: "How do I check flood risk for a Marco Island property?",
        answer:
          "Look up the parcel on the current FEMA flood map. Coastal high hazard zones (VE) and other special flood hazard areas carry mandatory flood insurance purchase rules for federally backed mortgages.",
      },
    ],
  },
};

export function neighborhoodAreaServed(neighborhood: Neighborhood): string {
  return neighborhood.areaServed ?? `${neighborhood.name}, Naples, FL`;
}

export function neighborhoodPageHeadline(neighborhood: Neighborhood): string {
  return (
    neighborhood.pageHeadline ??
    `Trusted Home Services in ${neighborhood.name}, Naples FL`
  );
}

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

/** Hub slug kept on its own page and the neighborhoods index, not on shared cross-links. */
export const CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG = "briarwood" as const;

export function listCrossLinkNeighborhoods(): Neighborhood[] {
  return listNeighborhoods().filter(
    (neighborhood) => neighborhood.slug !== CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG,
  );
}

export function otherNeighborhoods(slug: NeighborhoodSlug): Neighborhood[] {
  return listCrossLinkNeighborhoods().filter(
    (neighborhood) => neighborhood.slug !== slug,
  );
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
