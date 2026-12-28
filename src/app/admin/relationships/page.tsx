import { RelationshipsStudio } from "@/components/admin/RelationshipsStudio";
import { listRelationships } from "@/lib/relationships";

export default async function AdminRelationshipsPage() {
  return <RelationshipsStudio initial={await listRelationships()} />;
}
