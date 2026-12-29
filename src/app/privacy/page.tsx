import { LegalDocumentPage, legalMetadata } from "@/components/site/LegalDocumentPage";

export const metadata = legalMetadata("privacy", "/privacy");

export default function PrivacyPage() {
  return <LegalDocumentPage slug="privacy" />;
}
