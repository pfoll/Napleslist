import { DemandRadarStudio } from "@/components/admin/DemandRadarStudio";
import { requireStudioPage } from "@/lib/admin-auth";
import { loadEnrichedDemandRadar } from "@/lib/demand-radar-ops";

export default async function DemandRadarPage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  return <DemandRadarStudio initial={await loadEnrichedDemandRadar()} />;
}
