/** Logical ops document names (no path prefix, no .json). */
export const OPS_LOGICAL_KEYS = [
  "napleslist-state",
  "vendor-decision-makers",
  "demand-radar",
  "relationships",
  "launch-readiness",
] as const;

export type OpsLogicalKey = (typeof OPS_LOGICAL_KEYS)[number];

/** Legacy Blob-style pathnames still used by call sites. */
export const OPS_PATH_BY_LOGICAL: Record<OpsLogicalKey, string> = {
  "napleslist-state": "ops/napleslist-state.json",
  "vendor-decision-makers": "ops/vendor-decision-makers.json",
  "demand-radar": "ops/demand-radar.json",
  relationships: "ops/relationships.json",
  "launch-readiness": "ops/launch-readiness.json",
};

export const OPS_LOGICAL_BY_PATH: Record<string, OpsLogicalKey> = Object.fromEntries(
  Object.entries(OPS_PATH_BY_LOGICAL).map(([logical, path]) => [path, logical]),
) as Record<string, OpsLogicalKey>;

export const OPS_REDIS_PREFIX = "ops:v1:";

export function redisKeyForLogical(logical: OpsLogicalKey): string {
  return `${OPS_REDIS_PREFIX}${logical}`;
}

export function isReferralStoreKey(pathname: string): boolean {
  return /^referrals:v1:(?:latest|index|\d{4}-\d{2}-\d{2})$/.test(pathname);
}

export function redisKeyForPath(pathname: string): string | null {
  const logical = OPS_LOGICAL_BY_PATH[pathname.replace(/^\//, "")];
  if (logical) return redisKeyForLogical(logical);
  if (isReferralStoreKey(pathname)) return pathname;
  return null;
}

export function pathForLogical(logical: OpsLogicalKey): string {
  return OPS_PATH_BY_LOGICAL[logical];
}

export function usageRedisKeyForEtDate(yyyyMmDd: string): string {
  return `${OPS_REDIS_PREFIX}usage:${yyyyMmDd}`;
}
