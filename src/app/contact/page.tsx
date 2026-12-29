import { LegalDocumentPage, legalMetadata } from "@/components/site/LegalDocumentPage";

export const metadata = legalMetadata("contact", "/contact");

export default function ContactPage() {
  return <LegalDocumentPage slug="contact" />;
}
