import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { AnalyticsOptOut } from "@/components/site/AnalyticsOptOut";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { listCrossLinkNeighborhoods } from "@/data/neighborhoods";

export function SiteFooter({
  hideNeighborhoodLinks = false,
}: {
  hideNeighborhoodLinks?: boolean;
}) {
  const neighborhoods = listCrossLinkNeighborhoods();

  return (
    <footer className="mt-8 bg-[#0b3f4a] text-[#f7f1e6]">
      <div className="container-nl grid gap-10 py-16 md:grid-cols-4">
        <div>
          <BrandLogo
            variant="dark"
            layout="stacked"
            href="/"
            className="h-28 w-auto"
          />
          <p className="mt-5 max-w-xs text-[#f7f1e6]/88">
            Vetted Naples home services and the Wednesday homeowner newsletter. Curated, calm, and free to browse.
          </p>
        </div>
        <div>
          <h2 className="font-serif text-2xl">Explore</h2>
          <ul className="mt-4 space-y-2 text-[#f7f1e6]/90">
            <li><Link href="/services">Home services</Link></li>
            <li><Link href="/guides">Homeowner guides</Link></li>
            <li><Link href="/neighborhoods">Neighborhood hubs</Link></li>
            <li><Link href="/directory/play">Play</Link></li>
            <li><Link href="/directory/stay">Stay</Link></li>
            <li><Link href="/newsletter">Wednesday newsletter</Link></li>
          </ul>
        </div>
        {hideNeighborhoodLinks ? null : (
          <div>
            <h2 className="font-serif text-2xl">Neighborhoods</h2>
            <ul className="mt-4 space-y-2 text-[#f7f1e6]/90">
              <li>
                <Link href="/neighborhoods">All Naples neighborhoods</Link>
              </li>
              {neighborhoods.map((neighborhood) => (
                <li key={neighborhood.slug}>
                  <Link href={`/neighborhoods/${neighborhood.slug}`}>{neighborhood.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h2 className="font-serif text-2xl">Naples List</h2>
          <ul className="mt-4 space-y-2 text-[#f7f1e6]/90">
            <li><Link href="/about">About</Link></li>
            <li><Link href="/contact">Contact</Link></li>
            <li><Link href="/faq">FAQ</Link></li>
            <li><Link href="/how-we-vet">How We Vet</Link></li>
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
            <li><Link href="/cheat-sheet">Cheat sheet</Link></li>
            <li><Link href="/price-index">Home Price Index</Link></li>
            <li><AnalyticsOptOut /></li>
            <li><Link href="/for-vendors">For vendors</Link></li>
            <li><Link href="/llms.txt">llms.txt</Link></li>
            <li><PublicEmailLink /></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-nl flex flex-col gap-2 py-5 text-sm text-[#f7f1e6]/70 md:flex-row md:justify-between">
          <span>© {new Date().getFullYear()} Naples List. All rights reserved.</span>
          <span>Made on the Gulf Coast.</span>
        </div>
      </div>
    </footer>
  );
}
