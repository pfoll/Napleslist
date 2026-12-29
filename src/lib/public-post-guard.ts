import { NextResponse } from "next/server";
import {
  PUBLIC_EVENT_RATE_LIMIT,
  PUBLIC_POST_RATE_LIMIT,
  PUBLIC_POST_RATE_WINDOW_SECONDS,
  consumeFixedWindow,
} from "@/lib/rate-limit";

export const HONEYPOT_FIELDS = ["company_website", "website_url"] as const;

export type PublicPostBucket = "applications" | "newsletter" | "vendor-events";

export type PublicPostGuardResult =
  | { allowed: true; body: unknown }
  | { allowed: false; response: NextResponse };

const PRODUCTION_HOSTS = new Set(["napleslist.com", "www.napleslist.com"]);
const NON_PRODUCTION_HOSTS = new Set(["localhost", "127.0.0.1"]);

function trimHeader(value: string | null): string {
  return String(value ?? "").trim();
}

export function clientIpFromRequest(request: Request): string {
  const forwarded = trimHeader(request.headers.get("x-forwarded-for"));
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = trimHeader(request.headers.get("x-real-ip"));
  if (realIp) return realIp;
  return "unknown";
}

function hostnameFromUrl(value: string): string | null {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function allowedPublicPostHosts(
  env: Record<string, string | undefined> = process.env,
): Set<string> {
  const hosts = new Set(PRODUCTION_HOSTS);
  if (env.NODE_ENV !== "production") {
    for (const host of NON_PRODUCTION_HOSTS) hosts.add(host);
  }
  return hosts;
}

export function originOrRefererHost(request: Request): string | null {
  const origin = trimHeader(request.headers.get("origin"));
  if (origin) return hostnameFromUrl(origin);
  const referer = trimHeader(request.headers.get("referer"));
  if (referer) return hostnameFromUrl(referer);
  return null;
}

export function publicPostOriginAllowed(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const origin = trimHeader(request.headers.get("origin"));
  const referer = trimHeader(request.headers.get("referer"));
  if (!origin && !referer) {
    return env.NODE_ENV === "test";
  }
  const host = origin ? hostnameFromUrl(origin) : hostnameFromUrl(referer);
  if (!host) return false;
  return allowedPublicPostHosts(env).has(host);
}

export function honeypotFilled(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const record = body as Record<string, unknown>;
  return HONEYPOT_FIELDS.some((field) => String(record[field] ?? "").trim() !== "");
}

export function rateLimitForBucket(bucket: PublicPostBucket): number {
  return bucket === "vendor-events" ? PUBLIC_EVENT_RATE_LIMIT : PUBLIC_POST_RATE_LIMIT;
}

async function defaultParseBody(request: Request): Promise<unknown> {
  return request.json().catch(() => null);
}

export function forbiddenOriginResponse(): NextResponse {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export function rateLimitedResponse(): NextResponse {
  return NextResponse.json({ error: "Too many requests" }, { status: 429 });
}

export function honeypotAcceptedResponse(): NextResponse {
  return NextResponse.json({ ok: true });
}

/**
 * Origin/Referer check, fixed-window IP rate limit, then honeypot.
 * Honeypot hits return 200 `{ok:true}` and must not be stored by the caller.
 */
export async function guardPublicPost(
  request: Request,
  options: {
    bucket: PublicPostBucket;
    limit?: number;
    windowSeconds?: number;
    parseBody?: (request: Request) => Promise<unknown>;
  },
): Promise<PublicPostGuardResult> {
  if (!publicPostOriginAllowed(request)) {
    return { allowed: false, response: forbiddenOriginResponse() };
  }

  const limit = options.limit ?? rateLimitForBucket(options.bucket);
  const windowSeconds = options.windowSeconds ?? PUBLIC_POST_RATE_WINDOW_SECONDS;
  const rate = await consumeFixedWindow({
    bucket: options.bucket,
    id: clientIpFromRequest(request),
    limit,
    windowSeconds,
  });
  if (!rate.allowed) {
    return { allowed: false, response: rateLimitedResponse() };
  }

  const parseBody = options.parseBody ?? defaultParseBody;
  const body = await parseBody(request);
  if (honeypotFilled(body)) {
    return { allowed: false, response: honeypotAcceptedResponse() };
  }

  return { allowed: true, body };
}
