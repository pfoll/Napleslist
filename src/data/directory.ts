import type { DirectoryCategory, DirectoryPick } from "@/lib/types";

export const directoryMeta: Record<
  DirectoryCategory,
  { title: string; eyebrow: string; intro: string; sponsorHint: string }
> = {
  "eat-drink": {
    title: "Eat & Drink",
    eyebrow: "Tables worth the reservation",
    intro:
      "A short list of Naples rooms locals actually send friends to — Gulf seafood, Third Street evenings, and the places that still feel like the town.",
    sponsorHint: "A restaurant group, wine merchant, or private dining club.",
  },
  play: {
    title: "Play",
    eyebrow: "Water, gardens, and the long Gulf afternoon",
    intro:
      "Beaches, gardens, and the outdoor institutions that make a Naples week feel unhurried. No invented event dates — just the places that hold up.",
    sponsorHint: "A yacht club, golf club, or outdoor outfitter.",
  },
  stay: {
    title: "Stay",
    eyebrow: "Where to put up guests",
    intro:
      "Beach resorts and in-town inns that make visiting family easy. These are established Naples properties, not a booking engine.",
    sponsorHint: "A luxury realtor or private residence club.",
  },
  live: {
    title: "Live",
    eyebrow: "The practical side of a Naples household",
    intro:
      "Home watch, design, and the services snowbirds actually need when the house sits empty for a season.",
    sponsorHint: "A wealth advisor, private bank, or home-watch firm.",
  },
  shop: {
    title: "Shop",
    eyebrow: "Fifth Avenue, Third Street, and the open-air rooms",
    intro:
      "The shopping districts worth an unhurried afternoon. Start with the streets locals already know.",
    sponsorHint: "A jeweler, gallery, or Fifth Avenue merchant.",
  },
  events: {
    title: "Events",
    eyebrow: "Season, not a fake calendar",
    intro:
      "Naples List does not invent openings or event dates. Use the Wednesday archive for sourced weekly notes, and treat the institutions below as the standing cultural rooms of town.",
    sponsorHint: "Artis—Naples, a gala committee, or a private club season.",
  },
};

export const directoryPicks: Record<DirectoryCategory, DirectoryPick[]> = {
  "eat-drink": [
    {
      name: "The Turtle Club",
      neighborhood: "Vanderbilt Beach",
      blurb:
        "Toes-in-the-sand dining on Vanderbilt Beach. Book the sunset seating if you can get it.",
      meta: "Seafood · Gulf front",
      website: "https://www.turtleclubnaples.com",
    },
    {
      name: "Campiello",
      neighborhood: "Third Street South",
      blurb:
        "The Third Street room people still use when out-of-town guests want Naples to feel like Naples.",
      meta: "Italian · Courtyard",
      website: "https://www.campiello.damico.com",
    },
    {
      name: "Sea Salt",
      neighborhood: "Naples Bay",
      blurb:
        "A polished Naples seafood room when the night should feel dressed without becoming a scene.",
      meta: "Seafood · Special occasion",
    },
    {
      name: "The Continental",
      neighborhood: "Mercato",
      blurb:
        "A reliable Mercato table for a later dinner after shopping, with enough energy to feel like evening.",
      meta: "American · Mercato",
    },
    {
      name: "Ridgway Bar & Grill",
      neighborhood: "Old Naples",
      blurb:
        "A long-running local grill when you want a straightforward Naples dinner and a seat that does not require a campaign.",
      meta: "Grill · Neighborhood",
    },
    {
      name: "Jane's on Third",
      neighborhood: "Third Street South",
      blurb:
        "Garden-cafe lunch on Third Street. Easy, bright, and useful when the day is already full.",
      meta: "Cafe · Lunch",
    },
  ],
  play: [
    {
      name: "Naples Pier",
      neighborhood: "12th Avenue South",
      blurb:
        "The town's front porch. Go early, stay for the light, and leave before the parking argument starts.",
      meta: "Beach · Landmark",
    },
    {
      name: "Naples Botanical Garden",
      neighborhood: "Bayshore Drive",
      blurb:
        "The garden that makes a hot afternoon feel intentional. Check their own calendar before you go.",
      meta: "Garden · Conservatory",
      website: "https://www.naplesgarden.org",
    },
    {
      name: "Naples Zoo at Caribbean Gardens",
      neighborhood: "Goodlette-Frank Road",
      blurb:
        "A shaded morning with visiting grandchildren, set inside the old Caribbean Gardens landscape.",
      meta: "Zoo · Family",
      website: "https://www.napleszoo.org",
    },
    {
      name: "Delnor-Wiggins Pass State Park",
      neighborhood: "North Naples",
      blurb:
        "The beach day when you want the Gulf without the Fifth Avenue crowd. Arrive early in season.",
      meta: "Beach · State park",
    },
    {
      name: "Corkscrew Swamp Sanctuary",
      neighborhood: "East of Naples",
      blurb:
        "The boardwalk through old-growth cypress. A different Naples, and worth the drive.",
      meta: "Sanctuary · Boardwalk",
      website: "https://www.audubon.org/corkscrew",
    },
    {
      name: "Tin City",
      neighborhood: "Naples Bay",
      blurb:
        "The waterfront dock district for a boat day, a casual lunch, and a look at the working bay.",
      meta: "Waterfront · Boating",
    },
  ],
  stay: [
    {
      name: "The Ritz-Carlton, Naples",
      neighborhood: "Vanderbilt Beach",
      blurb:
        "The beach resort guests already know by name. Useful when the visit should feel effortless.",
      meta: "Resort · Beach",
      website: "https://www.ritzcarlton.com/en/hotels/naprz-the-ritz-carlton-naples/overview/",
    },
    {
      name: "Inn on Fifth",
      neighborhood: "Fifth Avenue South",
      blurb:
        "Stay in town, walk to dinner, and skip the car for the evening.",
      meta: "Inn · Fifth Avenue",
    },
    {
      name: "LaPlaya Beach & Golf Resort",
      neighborhood: "Gulf Shore Boulevard",
      blurb:
        "A quieter Gulf-front stay on the north end, with the beach doing most of the work.",
      meta: "Resort · Gulf front",
    },
    {
      name: "Naples Grande Beach Resort",
      neighborhood: "Gulf Shore Boulevard",
      blurb:
        "A full beach-resort campus when the group wants pools, sand, and a short ride into town.",
      meta: "Resort · Beach",
    },
    {
      name: "Edgewater Beach Hotel",
      neighborhood: "Gulf Shore Boulevard",
      blurb:
        "All-suite beachfront when visiting family needs room to spread out.",
      meta: "Hotel · Suites",
    },
  ],
  live: [
    {
      name: "Home watch for seasonal houses",
      neighborhood: "Naples & Marco Island",
      blurb:
        "If the house sits empty from May to November, a weekly set of eyes is the unglamorous service that prevents expensive surprises.",
      meta: "Home watch · Snowbird essential",
    },
    {
      name: "Fifth Avenue South district living",
      neighborhood: "Downtown Naples",
      blurb:
        "Walkable evenings, shorter drives, and the version of Naples that does not require a car for dinner.",
      meta: "Neighborhood · Walkable",
    },
    {
      name: "Park Shore & Pelican Bay",
      neighborhood: "North Naples",
      blurb:
        "Beach access, established landscaping, and the quieter residential rhythm many seasonal owners prefer.",
      meta: "Neighborhood · Gulf side",
    },
    {
      name: "Old Naples",
      neighborhood: "South of Fifth",
      blurb:
        "The original beach town grid. Smaller lots, older shade, and a short walk to the Pier.",
      meta: "Neighborhood · Historic",
    },
    {
      name: "Trusted home services list",
      neighborhood: "Collier County",
      blurb:
        "When the AC, pool, or roof needs a name, start with the Naples List services directory rather than a lead auction.",
      meta: "Home services · Directory",
    },
  ],
  shop: [
    {
      name: "Fifth Avenue South",
      neighborhood: "Downtown Naples",
      blurb:
        "The evening street. Dinner, a walk, and the shops that still make downtown feel dressed.",
      meta: "District · Evening",
    },
    {
      name: "Third Street South",
      neighborhood: "Old Naples",
      blurb:
        "A calmer shopping street with galleries, lunch rooms, and the Saturday market when it is in season.",
      meta: "District · Daytime",
    },
    {
      name: "Waterside Shops",
      neighborhood: "North Naples",
      blurb:
        "The open-air luxury center when the list is specific and the afternoon should stay cool.",
      meta: "Center · Luxury",
      website: "https://www.watersideshops.com",
    },
    {
      name: "Mercato",
      neighborhood: "North Naples",
      blurb:
        "Shops, dinner, and a fountain evening when North Naples does not want to drive downtown.",
      meta: "District · Mixed use",
    },
    {
      name: "Venetian Village",
      neighborhood: "Venetian Bay",
      blurb:
        "A smaller waterfront village for a short stroll and a coffee that does not become an expedition.",
      meta: "Village · Waterfront",
    },
  ],
  events: [
    {
      name: "Artis—Naples",
      neighborhood: "Goodlette-Frank Road",
      blurb:
        "The Baker Museum and Hayes Hall remain the town's formal arts address. Confirm dates on their calendar.",
      meta: "Arts · Standing institution",
      website: "https://www.artisnaples.org",
    },
    {
      name: "Naples Botanical Garden programs",
      neighborhood: "Bayshore Drive",
      blurb:
        "Seasonal garden programming lives on the Garden's own calendar. Naples List will not invent a date here.",
      meta: "Garden · Check source",
      website: "https://www.naplesgarden.org",
    },
    {
      name: "Third Street South Farmers Market",
      neighborhood: "Third Street South",
      blurb:
        "A long-running Saturday market in season. Confirm the current season dates before you go.",
      meta: "Market · Seasonal",
    },
    {
      name: "Wednesday newsletter archive",
      neighborhood: "Naples List",
      blurb:
        "Sourced weekly notes from Issues 1–5, 7, and 8. Issue 6 was not recovered. This is the honest events record we have.",
      meta: "Archive · Sourced issues",
    },
  ],
};

export const DIRECTORY_CATEGORIES = Object.keys(directoryMeta) as DirectoryCategory[];
