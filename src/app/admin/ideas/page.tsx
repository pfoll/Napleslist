import { IdeasVault } from "@/components/admin/IdeasVault";
import { requireStudioPage } from "@/lib/admin-auth";
import { listIdeas } from "@/lib/store";

export default async function IdeasPage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  return <IdeasVault initialIdeas={await listIdeas()} />;
}
