import { LegalDocumentPage, legalMetadata } from "@/components/site/LegalDocumentPage";

export const metadata = legalMetadata("terms", "/terms");

export default function TermsPage() {
  return <LegalDocumentPage slug="terms" />;
}
