import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminKeysMatch,
  configuredAdminAccessKey,
  missingAdminKeyAllowsAccess,
} from "@/lib/admin-key";

/**
 * Gate /admin* before any Studio page RSC runs.
 * Unauthenticated requests rewrite to the lock-only route so vendor pipeline,
 * CRM, demand radar, and relationship data are never serialized into HTML.
 */
export function middleware(request: NextRequest) {
  const key = configuredAdminAccessKey();
  const { pathname } = request.nextUrl;
  const onLock = pathname === "/admin/lock" || pathname.startsWith("/admin/lock/");

  if (!key) {
    if (missingAdminKeyAllowsAccess() || onLock) {
      return NextResponse.next();
    }
    const lockUrl = request.nextUrl.clone();
    lockUrl.pathname = "/admin/lock";
    lockUrl.search = "";
    return NextResponse.rewrite(lockUrl);
  }

  if (onLock) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
  if (adminKeysMatch(cookie, key)) {
    return NextResponse.next();
  }

  const lockUrl = request.nextUrl.clone();
  lockUrl.pathname = "/admin/lock";
  lockUrl.search = "";
  return NextResponse.rewrite(lockUrl);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
  runtime: "nodejs",
};
