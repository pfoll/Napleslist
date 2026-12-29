import { NextRequest, NextResponse } from "next/server";

const ADMIN_COOKIE = "nl_studio";

/**
 * Gate /admin* before any Studio page RSC runs.
 * Unauthenticated requests rewrite to the lock-only route so vendor pipeline,
 * CRM, demand radar, and relationship data are never serialized into HTML.
 */
export function middleware(request: NextRequest) {
  const key = process.env.ADMIN_ACCESS_KEY;
  if (!key) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  if (pathname === "/admin/lock" || pathname.startsWith("/admin/lock/")) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
  if (cookie === key) {
    return NextResponse.next();
  }

  const lockUrl = request.nextUrl.clone();
  lockUrl.pathname = "/admin/lock";
  lockUrl.search = "";
  return NextResponse.rewrite(lockUrl);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
