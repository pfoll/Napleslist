import { VendorStudio } from "@/components/admin/VendorStudio";
import { requireStudioPage } from "@/lib/admin-auth";
import { loadDemandRadar } from "@/lib/demand-radar";
import { resolveCategoryCpcRows } from "@/lib/roi-receipt";
import { reportingMonthLabel } from "@/lib/studio-dates";
import { loadStudioTodayBatch } from "@/lib/studio-ops-batch";
import {
  listExceptions,
  listInteractions,
  listMetrics,
  listVendorEvents,
  ready,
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
    tab?: string | string[];
    action?: string | string[];
  }>;
}) {
  if (!(await requireStudioPage())) {
    return null;
  }

  const params = await searchParams;
  await loadStudioTodayBatch();
  const radar = await loadDemandRadar();
  const [state, metrics, events, exceptions] = await Promise.all([
    ready(),
    listMetrics(),
    listVendorEvents(),
    listExceptions(),
  ]);

  return (
    <VendorStudio
      vendors={state.vendors}
      metrics={metrics}
      events={events}
      exceptions={exceptions}
      interactions={await listInteractions()}
      decisions={state.decisions}
      applications={state.applications}
      stripePayments={state.stripePayments}
      stripeSubscriptions={state.stripeSubscriptions}
      quoA2pSmsApproved={state.studioSettings?.quoA2pSmsApproved === true}
      vendorDrafts={state.vendorDrafts ?? {}}
      categoryCpc={resolveCategoryCpcRows(radar)}
      reportingMonth={reportingMonthLabel()}
      initialStage={parseVendorStageParam(params.stage)}
      initialPaid={parsePaidParam(params.paid)}
      initialCategory={parseSingleParam(params.category)}
      initialVendor={parseSingleParam(params.vendor)}
      initialTab={parseSingleParam(params.tab) as "overview" | "drafts" | "embed" | "timeline" | null}
      initialAction={parseSingleParam(params.action)}
    />
  );
}
