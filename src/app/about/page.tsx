import { LegalDocumentPage, legalMetadata } from "@/components/site/LegalDocumentPage";

export const metadata = legalMetadata("about", "/about");

export default function AboutPage() {
  return <LegalDocumentPage slug="about" />;
}
