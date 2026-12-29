import { cookies } from "next/headers";

export const ADMIN_COOKIE = "nl_studio";

export function adminKeyConfigured(): boolean {
  return Boolean(process.env.ADMIN_ACCESS_KEY);
}

export async function isStudioAuthorized(): Promise<boolean> {
  const key = process.env.ADMIN_ACCESS_KEY;
  if (!key) return true;
  const jar = await cookies();
  return jar.get(ADMIN_COOKIE)?.value === key;
}

/**
 * Defense-in-depth for Studio pages: call before any data fetch.
 * Returns false when the request must render the lock screen only.
 */
export async function requireStudioPage(): Promise<boolean> {
  return isStudioAuthorized();
}

export function requestHasAdminKey(request: Request): boolean {
  const key = process.env.ADMIN_ACCESS_KEY;
  if (!key) return true;
  const header = request.headers.get("x-admin-key");
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const cookie = request.headers.get("cookie") ?? "";
  return (
    header === key ||
    bearer === key ||
    cookie.includes(`${ADMIN_COOKIE}=${key}`)
  );
}
