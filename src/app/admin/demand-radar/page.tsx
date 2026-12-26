import { DemandRadarStudio } from "@/components/admin/DemandRadarStudio";
import { loadEnrichedDemandRadar } from "@/lib/demand-radar-ops";

export default async function DemandRadarPage() {
  return <DemandRadarStudio initial={await loadEnrichedDemandRadar()} />;
}
