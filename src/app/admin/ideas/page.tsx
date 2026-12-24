import { IdeasVault } from "@/components/admin/IdeasVault";
import { listIdeas } from "@/lib/store";

export default async function IdeasPage() {
  return <IdeasVault initialIdeas={await listIdeas()} />;
}
