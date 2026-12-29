import { LegalDocumentPage, legalMetadata } from "@/components/site/LegalDocumentPage";

export const metadata = legalMetadata("how-we-vet", "/how-we-vet");

export default function HowWeVetPage() {
  return <LegalDocumentPage slug="how-we-vet" />;
}
