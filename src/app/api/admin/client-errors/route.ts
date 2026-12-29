import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  buildStudioClientErrorPayload,
  type StudioClientErrorKind,
} from "@/lib/studio-client-errors";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(4000),
  digest: z.string().trim().max(200).nullable().optional(),
  componentStack: z.string().trim().max(8000).nullable().optional(),
  url: z.string().trim().max(2000).optional(),
  viewport: z
    .object({
      width: z.number().finite().nonnegative(),
      height: z.number().finite().nonnegative(),
    })
    .nullable()
    .optional(),
  timezone: z.string().trim().max(120).nullable().optional(),
  locale: z.string().trim().max(64).nullable().optional(),
  userAgent: z.string().trim().max(500).nullable().optional(),
  kind: z
    .enum(["hydration", "recoverable", "page", "unhandledrejection"])
    .optional(),
});

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

/**
 * Studio-only client error sink. Logs a structured line for Vercel server logs.
 * No third-party analytics. No durable private-data store.
 */
export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();

  const raw = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid client error payload" }, { status: 400 });
  }

  const payload = buildStudioClientErrorPayload({
    message: parsed.data.message,
    digest: parsed.data.digest,
    componentStack: parsed.data.componentStack,
    url: parsed.data.url,
    viewport: parsed.data.viewport,
    timezone: parsed.data.timezone,
    locale: parsed.data.locale,
    userAgent: parsed.data.userAgent,
    kind: parsed.data.kind as StudioClientErrorKind | undefined,
  });

  console.error(
    JSON.stringify({
      level: "error",
      event: "studio.client_error",
      ...payload,
    }),
  );

  return NextResponse.json({ ok: true });
}
