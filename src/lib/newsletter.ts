import { isCurrentNewsletterSlug, newsletterIssues } from "@/data/newsletter";
import type { NewsletterIssue } from "@/lib/types";

export function todayEtDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

export function publishedNewsletterIssues(): NewsletterIssue[] {
  const today = todayEtDate();
  return newsletterIssues.filter((issue) => issue.isoDate <= today);
}

export function getIssue(slug: string): NewsletterIssue | undefined {
  return publishedNewsletterIssues().find((issue) => issue.slug === slug);
}

export function latestIssue(): NewsletterIssue {
  const published = publishedNewsletterIssues();
  return published[published.length - 1] ?? newsletterIssues[0]!;
}

export function shouldRedirectNewsletterSlug(slug: string): boolean {
  if (!isCurrentNewsletterSlug(slug)) return true;
  return !getIssue(slug);
}

export function sanitizeIssueHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "");
}
