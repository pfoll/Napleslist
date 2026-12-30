import { redirect } from "next/navigation";
import { isStudioAuthorized } from "@/lib/admin-auth";

/**
 * Lock-only Studio route. Middleware rewrites unauthenticated /admin* here
 * so no Studio data loaders ever run for locked requests.
 * Unauthorized UI comes from admin/layout.tsx (StudioLockScreen).
 */
export default async function AdminLockPage() {
  if (await isStudioAuthorized()) {
    redirect("/admin");
  }
  return null;
}
