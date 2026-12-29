import { InteractionsLedger } from "@/components/admin/InteractionsLedger";
import { requireStudioPage } from "@/lib/admin-auth";
import { conversionSignals, listInteractions, listVendors } from "@/lib/store";

export default async function InteractionsPage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  return (
    <InteractionsLedger
      vendors={await listVendors()}
      initialInteractions={await listInteractions()}
      initialConversion={await conversionSignals()}
    />
  );
}
