import { StudioHydrationMismatchProbe } from "@/components/admin/StudioHydrationMismatchProbe";
import { StudioLockScreen } from "@/components/admin/StudioLockScreen";
import { StudioShell } from "@/components/admin/StudioShell";
import { adminKeyConfigured, isStudioAuthorized } from "@/lib/admin-auth";
import { STUDIO_EARLY_ERROR_CAPTURE_SCRIPT } from "@/lib/studio-early-error-queue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Naples List Studio",
  robots: { index: false, follow: false },
};

function StudioEarlyErrorCaptureScript() {
  // Plain inline script in the admin HTML stream. Runs during parse, before
  // the async Next client bundles hydrate. Admin-only: this layout never wraps
  // public routes.
  return (
    <script
      id="nl-studio-early-error-capture"
      dangerouslySetInnerHTML={{ __html: STUDIO_EARLY_ERROR_CAPTURE_SCRIPT }}
    />
  );
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authorized = await isStudioAuthorized();
  if (!authorized) {
    return (
      <>
        <StudioEarlyErrorCaptureScript />
        <StudioLockScreen />
      </>
    );
  }
  return (
    <>
      <StudioEarlyErrorCaptureScript />
      <StudioShell preview={!adminKeyConfigured()}>
        <StudioHydrationMismatchProbe />
        {children}
      </StudioShell>
    </>
  );
}
