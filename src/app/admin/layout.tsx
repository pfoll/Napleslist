import { StudioHydrationMismatchProbe } from "@/components/admin/StudioHydrationMismatchProbe";
import { StudioLockScreen } from "@/components/admin/StudioLockScreen";
import { StudioShell } from "@/components/admin/StudioShell";
import { adminKeyConfigured, isStudioAuthorized } from "@/lib/admin-auth";
import {
  STORAGE_UNAVAILABLE_BANNER,
  blobTokenPresent,
  getOpsStorageHealth,
} from "@/lib/blob-access";
import { STUDIO_EARLY_ERROR_CAPTURE_SCRIPT } from "@/lib/studio-early-error-queue";
import { loadCommandPaletteCatalog } from "@/lib/studio-layout-catalog";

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

  // Probe once per health TTL so Studio HTML can show the fail-closed banner
  // without throwing through the production error overlay (which strips the
  // original message). Admin pages still throw if a later read fails.
  let storageDown = false;
  if (blobTokenPresent()) {
    const health = await getOpsStorageHealth();
    storageDown = !health.storageAvailable;
  }

  const commandCatalog = storageDown ? undefined : await loadCommandPaletteCatalog();

  return (
    <>
      <StudioEarlyErrorCaptureScript />
      <StudioShell preview={!adminKeyConfigured()} commandCatalog={commandCatalog}>
        <StudioHydrationMismatchProbe />
        {storageDown ? (
          <div
            role="alert"
            data-testid="storage-unavailable-ssr"
            className="mx-auto max-w-2xl px-4 py-16"
          >
            <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-[var(--studio-ink)]">
              Storage unavailable
            </h1>
            <p className="mt-4 text-[var(--studio-muted)]">
              {STORAGE_UNAVAILABLE_BANNER}
            </p>
          </div>
        ) : (
          children
        )}
      </StudioShell>
    </>
  );
}
