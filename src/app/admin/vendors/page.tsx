import { Suspense } from "react";
import { VendorStudio } from "@/components/admin/VendorStudio";
import { loadDemandRadar } from "@/lib/demand-radar";
import { resolveCategoryCpcRows } from "@/lib/roi-receipt";
import { reportingMonthLabel } from "@/lib/studio-dates";
import { listMetrics, listVendorEvents, listVendors } from "@/lib/store";
import { parseVendorStageParam } from "@/lib/vendor-stage-filter";

export default async function AdminVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string | string[] }>;
}) {
  const params = await searchParams;
  const radar = await loadDemandRadar();
  return (
    <Suspense fallback={<p className="text-sm text-[#8aa0a8]">Loading vendors.</p>}>
      <VendorStudio
        vendors={await listVendors()}
        metrics={await listMetrics()}
        events={await listVendorEvents()}
        categoryCpc={resolveCategoryCpcRows(radar)}
        reportingMonth={reportingMonthLabel()}
        initialStage={parseVendorStageParam(params.stage)}
      />
    </Suspense>
  );
}
