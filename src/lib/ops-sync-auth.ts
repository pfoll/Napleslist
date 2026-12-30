import { timingSafeEqual } from "node:crypto";

export function extractBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export function opsSyncSecretConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(env.OPS_SYNC_SECRET?.trim());
}

function timingSafeTokenMatch(provided: string, expected: string): boolean {
  try {
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Timing-safe compare of Authorization Bearer token to OPS_SYNC_SECRET. */
export function authorizeOpsSync(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const expected = env.OPS_SYNC_SECRET?.trim();
  if (!expected) return false;
  const provided = extractBearerToken(request.headers.get("authorization"));
  if (!provided) return false;
  return timingSafeTokenMatch(provided, expected);
}

/**
 * Cron or sync auth: Authorization Bearer matching CRON_SECRET or
 * OPS_SYNC_SECRET, or Vercel's `Authorization: Bearer <CRON_SECRET>` /
 * `x-cron-secret` header.
 */
export function authorizeCronOrSync(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const bearer = extractBearerToken(request.headers.get("authorization"));
  const headerSecret = request.headers.get("x-cron-secret")?.trim() ?? null;
  const candidates = [bearer, headerSecret].filter(Boolean) as string[];
  if (candidates.length === 0) return false;
  const secrets = [env.CRON_SECRET?.trim(), env.OPS_SYNC_SECRET?.trim()].filter(
    Boolean,
  ) as string[];
  for (const provided of candidates) {
    for (const expected of secrets) {
      if (timingSafeTokenMatch(provided, expected)) return true;
    }
  }
  return false;
}

export function cronOrSyncSecretConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(env.CRON_SECRET?.trim() || env.OPS_SYNC_SECRET?.trim());
}
