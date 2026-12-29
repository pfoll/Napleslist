import { LegalDocumentPage, legalMetadata } from "@/components/site/LegalDocumentPage";

export const metadata = legalMetadata("faq", "/faq");

export default function FaqPage() {
  return <LegalDocumentPage slug="faq" />;
}
