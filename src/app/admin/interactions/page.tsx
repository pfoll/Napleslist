import { InteractionsLedger } from "@/components/admin/InteractionsLedger";
import { conversionSignals, listInteractions, listVendors } from "@/lib/store";

export default async function InteractionsPage() {
  return (
    <InteractionsLedger
      vendors={await listVendors()}
      initialInteractions={await listInteractions()}
      initialConversion={await conversionSignals()}
    />
  );
}
