import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminCookieSecure,
  adminKeyConfigured,
  adminKeysMatch,
  configuredAdminAccessKey,
  missingAdminKeyAllowsAccess,
} from "@/lib/admin-key";
import { consumeAdminLoginAttempt } from "@/lib/login-throttle";
import { recordOpsCommand } from "@/lib/ops-usage";

export async function POST(request: Request) {
  const throttle = await consumeAdminLoginAttempt(request);
  recordOpsCommand("admin-login");
  if (throttle.limited) {
    return NextResponse.json(
      { error: "Too many unlock attempts" },
      { status: 429 },
    );
  }

  const body = (await request.json().catch(() => null)) as { key?: string } | null;
  const key = configuredAdminAccessKey();
  if (!adminKeyConfigured() || !key) {
    if (missingAdminKeyAllowsAccess()) {
      const preview = NextResponse.json({ ok: true, preview: true });
      preview.cookies.set("nl_internal_session", "1", {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        secure: adminCookieSecure(),
      });
      preview.cookies.set("nl_analytics_opt_out", "1", {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        secure: adminCookieSecure(),
        maxAge: 60 * 60 * 24 * 365,
      });
      return preview;
    }
    return NextResponse.json(
      { error: "Admin access is not configured" },
      { status: 503 },
    );
  }
  if (!body?.key || !adminKeysMatch(body.key, key)) {
    return NextResponse.json({ error: "Invalid key" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: adminCookieSecure(),
  });
  response.cookies.set("nl_internal_session", "1", {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    secure: adminCookieSecure(),
  });
  response.cookies.set("nl_analytics_opt_out", "1", {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    secure: adminCookieSecure(),
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
