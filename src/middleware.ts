import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminKeysMatch,
  configuredAdminAccessKey,
  missingAdminKeyAllowsAccess,
} from "@/lib/admin-key";
import { normalizeCategoryPathSlug } from "@/lib/category-path-slug";

const APEX_HOST = "napleslist.com";
const REDIRECT_HOSTS = new Set([
  "v0-naples-list.vercel.app",
  "www.v0-naples-list.vercel.app",
]);

function requestHost(request: NextRequest): string {
  const raw =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  return raw.split(",")[0]?.trim().toLowerCase().replace(/:\d+$/, "") ?? "";
}

function isLocalDevHost(host: string): boolean {
  return (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local")
  );
}

function isApexHost(host: string): boolean {
  return host === APEX_HOST || host === `www.${APEX_HOST}`;
}

function redirectToApex(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.protocol = "https:";
  url.hostname = APEX_HOST;
  url.port = "";
  return NextResponse.redirect(url, 308);
}

function withNoIndex(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

function gateAdmin(request: NextRequest): NextResponse {
  const key = configuredAdminAccessKey();
  const { pathname } = request.nextUrl;
  const onLock =
    pathname === "/admin/lock" || pathname.startsWith("/admin/lock/");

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

function redirectCategoryAlias(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  const match = /^\/services\/category\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  const requested = match[1] ?? "";
  const normalized = normalizeCategoryPathSlug(requested);
  if (!normalized || normalized === requested) return null;
  const url = request.nextUrl.clone();
  url.pathname = `/services/category/${normalized}`;
  return NextResponse.redirect(url, 308);
}

/**
 * Host canonicalization + Studio gate.
 * - v0-naples-list.vercel.app (and www.) permanently redirect to the apex.
 * - Other non-apex hosts (preview deployments) stay reachable for QA with noindex.
 * - Apex /api routes (including Stripe webhook) are untouched.
 * - /services/category/<alias> permanently redirects to the normalized slug.
 */
export function middleware(request: NextRequest) {
  const host = requestHost(request);

  if (REDIRECT_HOSTS.has(host)) {
    return redirectToApex(request);
  }

  const categoryAlias = redirectCategoryAlias(request);
  if (categoryAlias) {
    if (!isApexHost(host) && !isLocalDevHost(host)) {
      return withNoIndex(categoryAlias);
    }
    return categoryAlias;
  }

  const isAdminPath =
    request.nextUrl.pathname === "/admin" ||
    request.nextUrl.pathname.startsWith("/admin/");

  const response = isAdminPath ? gateAdmin(request) : NextResponse.next();

  if (!isApexHost(host) && !isLocalDevHost(host)) {
    return withNoIndex(response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|txt|xml|ico)$).*)",
  ],
  runtime: "nodejs",
};
