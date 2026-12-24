import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminKeyConfigured } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { key?: string } | null;
  const key = process.env.ADMIN_ACCESS_KEY;
  if (!adminKeyConfigured()) {
    return NextResponse.json({ ok: true, preview: true });
  }
  if (!body?.key || body.key !== key) {
    return NextResponse.json({ error: "Invalid key" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return response;
}
