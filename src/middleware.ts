import { NextRequest, NextResponse } from "next/server";

const ADMIN_COOKIE = "nl_studio";
const STUDIO_ROUTE_HEADER = "x-nl-studio-route";

/**
 * Gate /admin* before any Studio page RSC runs.
 * Unauthenticated requests rewrite to the lock-only route so vendor pipeline,
 * CRM, demand radar, and relationship data are never serialized into HTML.
 *
 * Also stamps x-nl-studio-route on the request so the root layout can install
 * the pre-hydration error-capture script on Studio routes only.
 */
export function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(STUDIO_ROUTE_HEADER, "1");

  const key = process.env.ADMIN_ACCESS_KEY;
  if (!key) {
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  const { pathname } = request.nextUrl;
  if (pathname === "/admin/lock" || pathname.startsWith("/admin/lock/")) {
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
  if (cookie === key) {
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  const lockUrl = request.nextUrl.clone();
  lockUrl.pathname = "/admin/lock";
  lockUrl.search = "";
  return NextResponse.rewrite(lockUrl, {
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
