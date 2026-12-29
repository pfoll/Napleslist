import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  adminKeyConfigured,
  adminKeysMatch,
  configuredAdminAccessKey,
  cookieValueFromHeader,
  missingAdminKeyAllowsAccess,
} from "@/lib/admin-key";

export { ADMIN_COOKIE, adminKeyConfigured };

export async function isStudioAuthorized(): Promise<boolean> {
  const key = configuredAdminAccessKey();
  if (!key) return missingAdminKeyAllowsAccess();
  const jar = await cookies();
  return adminKeysMatch(jar.get(ADMIN_COOKIE)?.value, key);
}

/**
 * Defense-in-depth for Studio pages: call before any data fetch.
 * Returns false when the request must render the lock screen only.
 */
export async function requireStudioPage(): Promise<boolean> {
  return isStudioAuthorized();
}

export function requestHasAdminKey(request: Request): boolean {
  const key = configuredAdminAccessKey();
  if (!key) return missingAdminKeyAllowsAccess();
  const header = request.headers.get("x-admin-key");
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const cookie = cookieValueFromHeader(
    request.headers.get("cookie"),
    ADMIN_COOKIE,
  );
  return (
    adminKeysMatch(header, key) ||
    adminKeysMatch(bearer, key) ||
    adminKeysMatch(cookie, key)
  );
}
