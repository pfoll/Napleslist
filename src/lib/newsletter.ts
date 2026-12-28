import { isCurrentNewsletterSlug, newsletterIssues } from "@/data/newsletter";
import type { NewsletterIssue } from "@/lib/types";

export function getIssue(slug: string): NewsletterIssue | undefined {
  return newsletterIssues.find((issue) => issue.slug === slug);
}

export function latestIssue(): NewsletterIssue {
  return newsletterIssues[newsletterIssues.length - 1]!;
}

export function shouldRedirectNewsletterSlug(slug: string): boolean {
  return !isCurrentNewsletterSlug(slug);
}

export function sanitizeIssueHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "");
}
