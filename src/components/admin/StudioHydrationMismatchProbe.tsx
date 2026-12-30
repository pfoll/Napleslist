import { shouldForceStudioHydrationMismatch } from "@/lib/studio-early-error-queue";
import { StudioHydrationMismatchProbeClient } from "@/components/admin/StudioHydrationMismatchProbeClient";

/**
 * Server gate for the test-only hydration probe. The env flag is server-only
 * (not NEXT_PUBLIC) and is hard-blocked when VERCEL_ENV is production. When
 * enabled, the client child intentionally renders different text than SSR.
 */
export function StudioHydrationMismatchProbe() {
  if (!shouldForceStudioHydrationMismatch()) return null;
  return <StudioHydrationMismatchProbeClient />;
}
