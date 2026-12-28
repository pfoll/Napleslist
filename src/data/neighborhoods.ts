export type NeighborhoodSlug =
  | "pelican-bay"
  | "park-shore"
  | "old-naples"
  | "north-naples"
  | "briarwood"
  | "port-royal";

export type NeighborhoodFocus = "coastal" | "hoa";

export type Neighborhood = {
  slug: NeighborhoodSlug;
  name: string;
  focus: NeighborhoodFocus;
  title: string;
  description: string;
  intro: string;
  context: string[];
  maintenanceNotes: string[];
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
      "Find trusted Pelican Bay home services in Naples, FL. Villa and HOA AC humidity, air duct and dryer vent cleaning, and exterior care from local pros.",
    intro:
      "Pelican Bay homeowners keep high-rise villas and HOA communities running through long cooling seasons. Naples List keeps a short local list for the trades those buildings actually call.",
    context: [
      "Pelican Bay sits on the Gulf side of North Naples, with villa stacks, mid-rise buildings, and HOA rules that shape almost every maintenance visit. Shared mechanical rooms, long AC runtimes, and closed-up summer humidity are the usual starting points.",
      "Owners here often need air duct and dryer vent cleaning after months of continuous cooling, plus exterior care that respects association guidelines. The goal is a quiet, documented visit, not a lead auction.",
    ],
    maintenanceNotes: [
      "Villa and HOA AC humidity: long cooling seasons pull moisture through returns and closets. Ask for a written duct scope before anyone opens a mechanical room.",
      "Air duct and dryer vent cleaning: lint plus Gulf humidity is a fire and moisture issue in stacked laundry rooms.",
      "Exterior care: salt film, mildew on lanai screens, and HOA paint or wash rules matter as much as the crew's schedule.",
    ],
  },
  "park-shore": {
    slug: "park-shore",
    name: "Park Shore",
    focus: "coastal",
    title: "Trusted Home Services in Park Shore, Naples FL | Naples List",
    description:
      "Find trusted Park Shore home services in Naples, FL. Coastal salt-air corrosion, impact windows, and hurricane shutters from local pros who know Gulf-front houses.",
    intro:
      "Park Shore houses live close to the Gulf, where salt air, storm hardware, and window seals do more work than inland neighborhoods. Start with the local pros who already serve this stretch.",
    context: [
      "Park Shore runs along Gulf Shore Drive with beach access, established landscaping, and homes that take salt spray for most of the year. Fasteners, shutter tracks, and window frames show that exposure first.",
      "Homeowners here typically plan impact windows and doors, hurricane shutter service, and exterior washing around storm season. Naples List keeps those trades on a short public list.",
    ],
    maintenanceNotes: [
      "Coastal salt-air corrosion: rinse and inspect exterior hardware, rails, and shutter tracks before fasteners pit or seize.",
      "Impact windows and doors: Gulf-front openings take wind, salt, and sun. Ask for product approval numbers and a written install scope.",
      "Hurricane shutters: tracks collect sand. A 60-second track and fastener check is cheaper than a stuck panel in June.",
    ],
  },
  "old-naples": {
    slug: "old-naples",
    name: "Old Naples",
    focus: "coastal",
    title: "Trusted Home Services in Old Naples, Naples FL | Naples List",
    description:
      "Find trusted Old Naples home services in Naples, FL. Coastal salt-air corrosion, impact windows, hurricane shutters, and exterior care for the original beach-town grid.",
    intro:
      "Old Naples is the original beach-town grid: smaller lots, older shade, and houses that sit close to salt air. Home services here have to respect tight access and coastal wear.",
    context: [
      "South of Fifth, Old Naples mixes historic cottages with rebuilt coastal homes. Crews work around narrow drives, mature trees, and neighbors who notice noise and parking.",
      "The practical list is coastal: impact windows, hurricane shutters, exterior paint, and hardware that survives salt air. Naples List keeps those names public and short.",
    ],
    maintenanceNotes: [
      "Coastal salt-air corrosion: older hardware and newer coastal builds both pit near the Gulf. Inspect rails, hinges, and shutter fasteners each season.",
      "Impact windows and doors: many Old Naples openings have been upgraded. Confirm the remaining original units before storm season.",
      "Hurricane shutters: accordion and panel systems need clean tracks. Sand from beach walks ends up in the hardware.",
    ],
  },
  "north-naples": {
    slug: "north-naples",
    name: "North Naples",
    focus: "hoa",
    title: "Trusted Home Services in North Naples, Naples FL | Naples List",
    description:
      "Find trusted North Naples home services in Naples, FL. Villa and HOA AC humidity, air duct and dryer vent cleaning, lawn care, and exterior maintenance from local pros.",
    intro:
      "North Naples covers a wide run of HOA neighborhoods, villas, and family houses north of downtown. The maintenance rhythm is humidity, cooling, and exterior care more than beach hardware.",
    context: [
      "From Vanderbilt-adjacent streets to inland HOA communities, North Naples homes run AC for most of the year. Ducts, dryer vents, and indoor humidity show up on the same seasonal list as lawn and exterior washing.",
      "Owners here want named local pros, not a bidding war. Naples List keeps Category Anchors first, then Preferred Vendors, then the rest of the public directory.",
    ],
    maintenanceNotes: [
      "Villa and HOA AC humidity: closed summer houses still run cooling. Check returns, condensate lines, and closet humidity before guests arrive.",
      "Air duct and dryer vent cleaning: long AC seasons pack dust and lint. Pair duct work with a dryer vent inspection.",
      "Exterior care: HOA communities often require approved colors, wash schedules, and lawn standards. Hire against those rules, not a generic punch list.",
    ],
  },
  briarwood: {
    slug: "briarwood",
    name: "Briarwood",
    focus: "hoa",
    title: "Trusted Home Services in Briarwood, Naples FL | Naples List",
    description:
      "Find trusted Briarwood home services in Naples, FL. Villa and HOA AC humidity, air duct and dryer vent cleaning, and exterior care for this established Naples community.",
    intro:
      "Briarwood is an established inland Naples neighborhood where HOA standards, AC humidity, and exterior upkeep set the yearly maintenance list.",
    context: [
      "Briarwood homes sit away from the open Gulf, so salt spray is lighter, but closed-up summer cooling is not. Villas and single-family houses both collect duct dust, dryer lint, and mildew on shaded exteriors.",
      "Owners typically call for air duct and dryer vent cleaning, painting, lawn care, and practical handyman work. Naples List keeps those trades easy to compare without lead auctions.",
    ],
    maintenanceNotes: [
      "Villa and HOA AC humidity: inland Naples still runs long cooling seasons. Watch for musty returns and closet moisture after summer.",
      "Air duct and dryer vent cleaning: schedule both after a closed season, especially if the dryer is taking two cycles.",
      "Exterior care: shaded lots hold mildew on stucco, screens, and lanai frames. Ask for a wash and paint scope that names those surfaces.",
    ],
  },
  "port-royal": {
    slug: "port-royal",
    name: "Port Royal",
    focus: "coastal",
    title: "Trusted Home Services in Port Royal, Naples FL | Naples List",
    description:
      "Find trusted Port Royal home services in Naples, FL. Coastal salt-air corrosion, impact windows, hurricane shutters, and estate exterior care from local pros.",
    intro:
      "Port Royal is Naples at its most coastal: deep-water lots, estate houses, and hardware that lives in salt air. Home services here need to be discreet, documented, and storm-ready.",
    context: [
      "Port Royal sits at the south end of Naples with Gulf and bay exposure on many lots. Estate mechanical systems, impact openings, and shutter hardware all take coastal weather.",
      "Homeowners here typically plan impact windows and doors, hurricane shutter service, exterior coatings, and seasonal storm prep. Naples List keeps a short public list of local pros.",
    ],
    maintenanceNotes: [
      "Coastal salt-air corrosion: estate hardware, docks-adjacent metal, and shutter fasteners pit quickly. Inspect and rinse on a set schedule.",
      "Impact windows and doors: large coastal openings need documented product approvals and careful install around finished interiors.",
      "Hurricane shutters: estate systems are larger and easier to neglect. Confirm every track, motor, and panel before hurricane season.",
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
