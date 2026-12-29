import { Suspense } from "react";
import { VendorStudio } from "@/components/admin/VendorStudio";
import { loadDemandRadar } from "@/lib/demand-radar";
import { resolveCategoryCpcRows } from "@/lib/roi-receipt";
import { reportingMonthLabel } from "@/lib/studio-dates";
import { withRelationshipOwners } from "@/lib/outreach-channel";
import { listRelationships } from "@/lib/relationships";
import { listMetrics, listSmsQueue, listVendorEvents, listVendors } from "@/lib/store";
import {
  parsePaidParam,
  parseSingleParam,
  parseVendorStageParam,
} from "@/lib/vendor-stage-filter";

export default async function AdminVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    stage?: string | string[];
    paid?: string | string[];
    category?: string | string[];
    vendor?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const radar = await loadDemandRadar();
  return (
    <Suspense fallback={<p className="studio-muted text-sm">Loading vendors.</p>}>
      <VendorStudio
        vendors={withRelationshipOwners(await listVendors(), await listRelationships().catch(() => []))}
        queuedSms={await listSmsQueue()}
        metrics={await listMetrics()}
        events={await listVendorEvents()}
        categoryCpc={resolveCategoryCpcRows(radar)}
        reportingMonth={reportingMonthLabel()}
        initialStage={parseVendorStageParam(params.stage)}
        initialPaid={parsePaidParam(params.paid)}
        initialCategory={parseSingleParam(params.category)}
        initialVendor={parseSingleParam(params.vendor)}
      />
    </Suspense>
  );
}
