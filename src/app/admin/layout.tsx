import { StudioHydrationMismatchProbe } from "@/components/admin/StudioHydrationMismatchProbe";
import { StudioLockScreen } from "@/components/admin/StudioLockScreen";
import { StudioShell } from "@/components/admin/StudioShell";
import { adminKeyConfigured, isStudioAuthorized } from "@/lib/admin-auth";

export const metadata = {
  title: "Naples List Studio",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authorized = await isStudioAuthorized();
  if (!authorized) {
    return <StudioLockScreen />;
  }
  return (
    <StudioShell preview={!adminKeyConfigured()}>
      <StudioHydrationMismatchProbe />
      {children}
    </StudioShell>
  );
}
