import { VendorStudio } from "@/components/admin/VendorStudio";
import { requireStudioPage } from "@/lib/admin-auth";
import { loadDemandRadar } from "@/lib/demand-radar";
import { resolveCategoryCpcRows } from "@/lib/roi-receipt";
import { reportingMonthLabel } from "@/lib/studio-dates";
import {
  listExceptions,
  listMetrics,
  listVendorEvents,
  listVendors,
} from "@/lib/store";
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
  if (!(await requireStudioPage())) {
    return null;
  }

  const params = await searchParams;
  const radar = await loadDemandRadar();
  // No Suspense/useSearchParams: the old "Loading vendors." fallback raced the
  // streamed VendorStudio tree and caused intermittent React hydration #418 on
  // mobile (server HTML was <p>Loading vendors.</p>, client expected the table/cards).
  return (
    <VendorStudio
      vendors={await listVendors()}
      metrics={await listMetrics()}
      events={await listVendorEvents()}
      exceptions={await listExceptions()}
      categoryCpc={resolveCategoryCpcRows(radar)}
      reportingMonth={reportingMonthLabel()}
      initialStage={parseVendorStageParam(params.stage)}
      initialPaid={parsePaidParam(params.paid)}
      initialCategory={parseSingleParam(params.category)}
      initialVendor={parseSingleParam(params.vendor)}
    />
  );
}
