import type { NewsletterIssue } from "@/lib/types";

export const newsletterIssues: NewsletterIssue[] = [
  {
    number: 1,
    slug: "1",
    dateLabel: "June 1, 2026",
    intro:
      "Welcome to the first edition. Hurricane season officially started today — a quieter, slower stretch in town, but a few real openings, one notable closing, and a Michelin reveal worth knowing about.",
    filename: "issue_1.html",
  },
  {
    number: 2,
    slug: "2",
    dateLabel: "June 3, 2026",
    intro:
      "We're in that early-summer groove: warm mornings, pop-up storms later, and plenty of reasons to keep plans flexible.",
    filename: "issue_2.html",
  },
  {
    number: 3,
    slug: "3",
    dateLabel: "June 10, 2026",
    intro:
      "June in Naples means the afternoons get a little dramatic: sunshine, then pop-up storms.",
    filename: "issue_3.html",
  },
  {
    number: 4,
    slug: "4",
    dateLabel: "June 17, 2026",
    intro:
      "A scorcher of a week ahead — heat index pushing 108° midweek, then a long holiday weekend with Juneteenth and Father's Day back-to-back.",
    filename: "issue_4.html",
  },
  {
    number: 5,
    slug: "5",
    dateLabel: "June 24, 2026",
    intro:
      "We're in that classic early-summer rhythm: hot mornings, pop-up storms later, and plenty of reasons to do your errands early and your dinners late.",
    filename: "issue_5.html",
  },
  {
    number: 7,
    slug: "7",
    dateLabel: "July 8, 2026",
    intro:
      "Mid-summer Naples mode: warm Gulf air, pop-up thunderstorms, and plenty going on if you plan around the heat.",
    filename: "issue_7.html",
  },
  {
    number: 8,
    slug: "8",
    dateLabel: "July 15, 2026",
    intro:
      "Mid-July in Naples means two things: serious heat and a little summer breathing room on the calendar.",
    filename: "issue_8.html",
  },
];

export const missingIssueNote =
  "Issue 6 (July 1, 2026) was not recovered in the export. Check the original inbox before treating the archive as complete.";
