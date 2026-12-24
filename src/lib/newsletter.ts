import { readFile } from "node:fs/promises";
import path from "node:path";
import { newsletterIssues } from "@/data/newsletter-meta";
import type { NewsletterIssue } from "@/lib/types";

export function getIssue(slug: string): NewsletterIssue | undefined {
  return newsletterIssues.find((issue) => issue.slug === slug);
}

export async function readIssueHtml(issue: NewsletterIssue): Promise<string> {
  const filePath = path.join(process.cwd(), "newsletter", issue.filename);
  const raw = await readFile(filePath, "utf8");
  return sanitizeIssueHtml(raw);
}

export function sanitizeIssueHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "");
}

export function latestIssue(): NewsletterIssue {
  return newsletterIssues[newsletterIssues.length - 1]!;
}
