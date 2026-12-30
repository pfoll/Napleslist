/**
 * Fail-fast guard for unit tests and e2e. Real durable credentials must never
 * leak into NODE_ENV=test or E2E=1 runs unless explicitly allowed.
 */

const FORBIDDEN = [
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "BLOB_READ_WRITE_TOKEN",
  "OPS_SYNC_SECRET",
] as const;

export function assertSafeTestCredentials(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): void {
  const isTest = env.NODE_ENV === "test" || env.E2E === "1";
  if (!isTest) return;
  if (env.NL_ALLOW_REAL_UPSTASH === "1") return;

  const present = FORBIDDEN.filter((key) => Boolean(env[key]?.trim()));
  if (present.length === 0) return;
  throw new Error(
    `Refusing to run tests/e2e with real storage/sync credentials set (${present.join(
      ", ",
    )}). Unset them or set NL_ALLOW_REAL_UPSTASH=1 for an intentional live probe.`,
  );
}
