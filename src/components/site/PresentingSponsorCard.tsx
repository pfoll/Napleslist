type PresentingSponsorCardProps = {
  kicker?: string;
  title: string;
  body: string;
  cta?: string;
  href?: string;
};

export function PresentingSponsorCard({
  kicker = "Presenting Sponsor",
  title,
  body,
  cta = "Inquire about this placement",
  href = "/for-vendors",
}: PresentingSponsorCardProps) {
  return (
    <aside className="card overflow-hidden border-[#C5A059]/50">
      <div className="border-b border-[var(--border)] bg-[#0E5664] px-6 py-3 text-sm font-semibold tracking-[0.16em] text-[#FBF8F1] uppercase">
        {kicker}
      </div>
      <div className="p-6">
        <h3 className="font-serif text-3xl text-[var(--ink)]">{title}</h3>
        <p className="mt-3 text-[var(--muted)]">{body}</p>
        <a href={href} className="btn btn-gold mt-6">
          {cta}
        </a>
      </div>
    </aside>
  );
}
