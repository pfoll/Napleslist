import { RelationshipsStudio } from "@/components/admin/RelationshipsStudio";
import { listRelationships, todayIsoDate } from "@/lib/relationships";

export default async function AdminRelationshipsPage() {
  const initialTodayIso = todayIsoDate();
  return (
    <RelationshipsStudio
      initial={await listRelationships(initialTodayIso)}
      initialTodayIso={initialTodayIso}
    />
  );
}
