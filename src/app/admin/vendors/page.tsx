import { Suspense } from "react";
import { VendorStudio } from "@/components/admin/VendorStudio";
import { listMetrics, listVendorEvents, listVendors } from "@/lib/store";
import { parseVendorStageParam } from "@/lib/vendor-stage-filter";

export default async function AdminVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <Suspense fallback={<p className="text-sm text-[#8aa0a8]">Loading vendors.</p>}>
      <VendorStudio
        vendors={await listVendors()}
        metrics={await listMetrics()}
        events={await listVendorEvents()}
        initialStage={parseVendorStageParam(params.stage)}
      />
    </Suspense>
  );
}
