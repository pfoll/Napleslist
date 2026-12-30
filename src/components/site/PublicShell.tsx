import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SkipLinkFocus } from "@/components/site/SkipLinkFocus";

export function PublicShell({
  children,
  hideNeighborhoodLinks = false,
}: {
  children: React.ReactNode;
  hideNeighborhoodLinks?: boolean;
}) {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SkipLinkFocus />
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter hideNeighborhoodLinks={hideNeighborhoodLinks} />
    </>
  );
}
