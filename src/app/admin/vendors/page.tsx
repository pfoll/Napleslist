import { VendorStudio } from "@/components/admin/VendorStudio";
import { listMetrics, listVendors } from "@/lib/store";

export default function AdminVendorsPage() {
  return <VendorStudio vendors={listVendors()} metrics={listMetrics()} />;
}
