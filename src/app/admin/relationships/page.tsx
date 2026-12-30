import { RelationshipsStudio } from "@/components/admin/RelationshipsStudio";
import { requireStudioPage } from "@/lib/admin-auth";
import { listRelationships, todayIsoDate } from "@/lib/relationships";

export default async function AdminRelationshipsPage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  const initialTodayIso = todayIsoDate();
  return (
    <RelationshipsStudio
      initial={await listRelationships(initialTodayIso)}
      initialTodayIso={initialTodayIso}
    />
  );
}
