import { VendorStudio } from "@/components/admin/VendorStudio";
import { listMetrics, listVendors } from "@/lib/store";

export default async function AdminVendorsPage() {
  return <VendorStudio vendors={await listVendors()} metrics={await listMetrics()} />;
}
