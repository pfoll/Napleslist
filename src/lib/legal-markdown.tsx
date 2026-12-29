import Link from "next/link";
import React, { type ReactNode } from "react";

function linkNode(key: number, label: string, href: string): ReactNode {
  return href.startsWith("/") ? (
    <Link key={key} href={href} className="text-[var(--teal)] underline">
      {label}
    </Link>
  ) : (
    <a key={key} href={href} className="text-[var(--teal)] underline">
      {label}
    </a>
  );
}

function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Bold can wrap a link and nearby punctuation, as in **[email](mailto:...):**.
  const pattern = /\*\*([\s\S]+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (match[1]) {
      nodes.push(<strong key={key}>{inline(match[1])}</strong>);
    } else if (match[2] && match[3]) {
      nodes.push(linkNode(key, match[2], match[3]));
    }
    key += 1;
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function legalPageMeta(markdown: string, fallbackTitle: string): {
  title: string;
  description: string;
} {
  const title = markdown.match(/\*\*Page title:\*\*\s*(.+)/)?.[1]?.trim() || fallbackTitle;
  const description =
    markdown.match(/\*\*Meta description:\*\*\s*(.+)/)?.[1]?.trim() ||
    `${fallbackTitle}. Naples List home services in Naples and Collier County.`;
  return { title, description };
}

export function renderLegalMarkdown(markdown: string): ReactNode {
  const lines = markdown
    .split("\n")
    .filter((line) => !/^\*\*(Route|Page title|Meta description):\*\*/.test(line.trim()));
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let key = 0;

  function flushList() {
    if (!list.length) return;
    blocks.push(
      <ul key={key} className="mt-4 list-disc space-y-2 pl-6 text-[var(--muted)]">
        {list.map((item) => (
          <li key={item}>{inline(item)}</li>
        ))}
      </ul>,
    );
    key += 1;
    list = [];
  }

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushList();
      continue;
    }
    if (line.startsWith("# ")) {
      flushList();
      blocks.push(
        <h1 key={key} className="mt-2 font-serif text-5xl md:text-6xl">
          {line.slice(2)}
        </h1>,
      );
      key += 1;
      continue;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push(
        <h2 key={key} className="mt-10 font-serif text-3xl">
          {line.slice(3)}
        </h2>,
      );
      key += 1;
      continue;
    }
    if (line.startsWith("### ")) {
      flushList();
      blocks.push(
        <h3 key={key} className="mt-6 font-serif text-2xl">
          {line.slice(4)}
        </h3>,
      );
      key += 1;
      continue;
    }
    if (line.startsWith("* ") || line.startsWith("- ")) {
      list.push(line.slice(2));
      continue;
    }
    flushList();
    blocks.push(
      <p key={key} className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
        {inline(line)}
      </p>,
    );
    key += 1;
  }
  flushList();
  return blocks;
}
