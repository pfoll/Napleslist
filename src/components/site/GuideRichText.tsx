import Link from "next/link";

export function GuideRichText({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          return (
            <Link key={`${link[2]}-${index}`} href={link[2]!} className="text-[var(--teal)] underline">
              {link[1]}
            </Link>
          );
        }
        const bold = part.match(/^\*\*([^*]+)\*\*$/);
        if (bold) return <strong key={`${bold[1]}-${index}`}>{bold[1]}</strong>;
        return <span key={`${part}-${index}`}>{part}</span>;
      })}
    </>
  );
}

export function guideVisibleText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}
