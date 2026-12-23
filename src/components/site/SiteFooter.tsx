import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-[#0E5664] text-[#FBF8F1]">
      <div className="container-nl grid gap-10 py-14 md:grid-cols-3">
        <div>
          <div className="inline-flex rounded-2xl bg-[#FF6B6B] p-2">
            <BrandLogo variant="dark" href="/" />
          </div>
          <p className="mt-4 max-w-xs text-[#FBF8F1]/90">
            The locals&apos; guide to Naples, Florida. Curated, calm, and free to browse.
          </p>
        </div>
        <div>
          <h2 className="font-serif text-2xl">Explore</h2>
          <ul className="mt-4 space-y-2">
            <li><Link href="/services">Home services</Link></li>
            <li><Link href="/directory/eat-drink">Eat & Drink</Link></li>
            <li><Link href="/directory/play">Play</Link></li>
            <li><Link href="/directory/stay">Stay</Link></li>
            <li><Link href="/newsletter">Wednesday newsletter</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-serif text-2xl">Naples List</h2>
          <ul className="mt-4 space-y-2">
            <li><Link href="/for-vendors">For vendors</Link></li>
            <li><Link href="/admin">Studio</Link></li>
            <li><a href="mailto:hello@napleslist.com">hello@napleslist.com</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="container-nl flex flex-col gap-2 py-5 text-sm text-[#FBF8F1]/80 md:flex-row md:justify-between">
          <span>© 2026 Naples List. All rights reserved.</span>
          <span>Made on the Gulf Coast.</span>
        </div>
      </div>
    </footer>
  );
}
