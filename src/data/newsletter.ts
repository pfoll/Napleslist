import type { NewsletterIssue } from "@/lib/types";

export const NEWSLETTER_SITE_URL = "https://napleslist.com";

export const newsletterIssues: NewsletterIssue[] = [
  {
    number: 1,
    slug: "1",
    title: "Snowbird Season Starts Now (And Your House Knows It)",
    dateLabel: "December 30, 2026",
    weekdayDateLabel: "Wednesday, December 30, 2026",
    isoDate: "2026-12-30",
    intro:
      "That week between Christmas and New Year's, when US-41 fills overnight, the lanai sliders finally open, and every Collier County house hands you the list you ignored all summer.",
    description:
      "Issue #1 of the Naples List Wednesday letter: a five-minute homeowner check for dryer vents, shutter tracks, and salt-air stucco, plus the local math on Google Ads clicks and Florida DBPR licenses.",
    opening: [
      "There is a very specific Naples week, and you are standing in it. Christmas is still on the counter in leftover cookie tins. New Year's is close enough to hear. Then US-41 does that overnight trick: the drive that took nine minutes in August suddenly takes twenty-two, and every other car has out-of-state plates and a very determined look.",
      "The humidity finally drops enough that you crack the lanai sliders and remember what outside air feels like. The house notices too. Six months of closed-up summer cooling left a quiet to-do list on the dryer, the shutter tracks, the stucco, and the caulk you meant to look at back in June. Snowbird season does not wait for you to feel ready. It just arrives, parks in the driveway, and asks whether anyone checked the vents.",
    ],
    homeownerCheck: {
      kicker: "The 5-Minute Homeowner Check",
      title: "The 5-Minute New Year Homeowner Check (Naples Edition)",
      intro:
        "Three practical looks. No clipboard required. If something looks off, write it down before the week fills up.",
      items: [
        {
          title: "Dryer vents and AC ducts, after a long cooling season",
          body: [
            "Naples houses run the AC like a second refrigerator from May through October. That long cooling season pulls dust through the returns, and a dryer that never really rested packs lint into a vent that already lives in humid air. After six months of nonstop summer cooling, dryer vents and AC ductwork here trap twice the lint and dust a milder climate would leave behind.",
            "This week, run the quick visual and airflow check. Pull the dryer out a few inches. Look at the hose for a kink, a crushed run, or a lint collar that never quite seals. Then turn the system on and hold a tissue near a supply vent. If the tissue barely lifts, or the dryer is taking two cycles to finish a normal load, the house is telling you something. A look now is cheaper than a January surprise with guests in the spare room.",
          ],
        },
        {
          title: "Hurricane shutter tracks and fasteners, 60 seconds now",
          body: [
            "Spring storms sneak up faster than the calendar suggests, and shutter hardware hates a season of salt air and neglect. Give the tracks and fasteners a 60-second look now, before you need them in a hurry.",
            "Run a finger along the track. If it is gritty, packed with sand, or the fasteners look chalky or loose, clean what you can and note the rest. You are not installing anything today. You are making sure the system you already paid for still moves.",
          ],
        },
        {
          title: "Lanai and exterior stucco, before winter guests arrive",
          body: [
            "Walk the lanai and the exterior walls before winter guests arrive. Southwest Florida salt air chalks paint and stucco, opens hairline gaps in caulk around sliders and windows, and gives mildew a quiet place to start on the shaded side of the house.",
            "Look for powdery residue on your hand after you touch a wall, cracked caulk at the lanai sliders, and dark spotting in corners that stay damp. Catching it in this cooler week is the whole point.",
          ],
        },
      ],
    },
    byTheNumbers: {
      kicker: "By The Numbers",
      title: "The Naples homeowner math nobody puts on a yard sign",
      stats: [
        {
          value: "$36 to $79",
          label: "Typical Naples home-service Google Ads click range",
        },
        {
          value: "5 callers",
          label: "How many random pros a lead-broker form can ping",
        },
        {
          value: "30 seconds",
          label: "Time to check a Florida DBPR license before anyone arrives",
        },
      ],
      body: [
        "Home-service Google Ads clicks in Naples commonly run $36 to $79 per click. Published local PPC ranges for HVAC, plumbing, roofing, and related trades sit in that band, and in-season demand pushes the auction higher. That is why the big lead-broker sites can buy the search, take your phone number, and bounce it to five random callers before you have finished describing the leak. You did not hire a pro. You entered an auction.",
        "Before anyone steps into your driveway, spend 30 seconds on the real Florida DBPR license lookup at myfloridalicense.com. Search the business name or the license number. Confirm the license is current, the name matches the truck, and the trade matches the work. A polished website is not a license. A neighborly voice on the phone is not a license. The state record is.",
      ],
    },
    localProRadar: {
      kicker: "Local Pro Radar",
      title: "A shorter path than another round of paid search",
      body: [
        "If you want a calmer starting point, use the curated Naples Home Services directory. It is a local list for homeowners, not a lead auction. Naples List does not invent reviews, rankings, or vendor claims.",
        "Open the directory, then use the trade guides if you want cost context and a Collier County hiring checklist before you call anyone.",
      ],
      links: [
        {
          href: "/services",
          label: "Naples Home Services directory",
          blurb: "The full curated list of local trades for Collier County homeowners.",
        },
        {
          href: "/services/category/air-duct-dryer-vent-cleaning",
          label: "Air Duct & Dryer Vent Cleaning",
          blurb: "Cost context and a hiring checklist after a long AC season.",
        },
        {
          href: "/services/category/mobile-detailing-ceramic-coating",
          label: "Mobile Detailing & Ceramic Coating",
          blurb: "A local guide for cars that live in salt air and summer sun.",
        },
        {
          href: "/services/category/hurricane-shutters",
          label: "Hurricane Shutters",
          blurb: "What to ask before anyone touches tracks, panels, or motors.",
        },
        {
          href: "/services/category/painting",
          label: "Painting",
          blurb: "Naples painting ranges, prep notes, and what to confirm in writing.",
        },
      ],
    },
  },
];

export const CURRENT_NEWSLETTER_SLUGS = newsletterIssues.map((issue) => issue.slug);

export const LEGACY_NEWSLETTER_SLUGS = ["2", "3", "4", "5", "6", "7", "8"] as const;

export function isCurrentNewsletterSlug(slug: string): boolean {
  return CURRENT_NEWSLETTER_SLUGS.includes(slug);
}

export function newsletterIssuePath(slug: string): string {
  return `/newsletter/${slug}`;
}

export function newsletterIssueUrl(slug: string): string {
  return `${NEWSLETTER_SITE_URL}${newsletterIssuePath(slug)}`;
}

export function newsletterPlainText(issue: NewsletterIssue): string {
  return [
    issue.title,
    issue.dateLabel,
    issue.weekdayDateLabel,
    issue.intro,
    issue.description,
    ...issue.opening,
    issue.homeownerCheck.kicker,
    issue.homeownerCheck.title,
    issue.homeownerCheck.intro,
    ...issue.homeownerCheck.items.flatMap((item) => [item.title, ...item.body]),
    issue.byTheNumbers.kicker,
    issue.byTheNumbers.title,
    ...issue.byTheNumbers.stats.flatMap((stat) => [stat.value, stat.label]),
    ...issue.byTheNumbers.body,
    issue.localProRadar.kicker,
    issue.localProRadar.title,
    ...issue.localProRadar.body,
    ...issue.localProRadar.links.flatMap((link) => [link.label, link.blurb]),
  ].join("\n");
}

export function estimateReadMinutes(issue: NewsletterIssue): number {
  const words = newsletterPlainText(issue).split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.round(words / 200));
}
