import { createHash, randomUUID } from "node:crypto";
import { buildSitemapEntries } from "@/lib/seo";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

/** Public IndexNow key. Served at /{key}.txt. Not a secret. */
export const INDEXNOW_KEY = "de71c3c6c069eb10c5cbab2e241cb4cc";
export const INDEXNOW_HOST = "napleslist.com";
export const INDEXNOW_KEY_FILE_PATH = `/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}${INDEXNOW_KEY_FILE_PATH}`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_BATCH_SIZE = 10_000;
export const INDEXNOW_STATE_KEY = "indexnow:v1:submitted";
export const INDEXNOW_LOCK_KEY = "indexnow:v1:lock";
export const INDEXNOW_COOLDOWN_KEY = "indexnow:v1:cooldown";
export const INDEXNOW_CURSOR_KEY = "indexnow:v1:cursor";

export const INDEXNOW_ENABLED = true;

export type IndexNowStoredEntry = {
  hash: string;
};

export type IndexNowState = {
  urls: Record<string, IndexNowStoredEntry>;
};

export type IndexNowStorage = {
  getState: () => Promise<IndexNowState | null>;
  setState: (state: IndexNowState) => Promise<void>;
  acquireLock: (token: string, ttlSeconds: number) => Promise<boolean>;
  releaseLock: (token: string) => Promise<void>;
  getCooldownUntil: () => Promise<number | null>;
  setCooldownUntil: (epochMs: number) => Promise<void>;
  getCursor: () => Promise<number>;
  setCursor: (index: number) => Promise<void>;
};

export type IndexNowJobResult = {
  ok: boolean;
  submitted: number;
  skipped?: string;
  planned?: string[];
  indexNowStatus?: number;
  detail?: string;
};

function trimEnv(value: string | undefined): string {
  return String(value ?? "").trim();
}

export function isIndexNowProductionEnv(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (trimEnv(env.INDEXNOW_DISABLED) === "1") return false;
  return trimEnv(env.VERCEL_ENV) === "production";
}

export function normalizeIndexNowUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.hostname !== INDEXNOW_HOST) return null;
  if (parsed.hash || parsed.search) return null;
  const path = parsed.pathname || "/";
  if (path === "/admin" || path.startsWith("/admin/")) return null;
  if (path === "/api" || path.startsWith("/api/")) return null;
  if (path === "/vendor-terms" || path.startsWith("/vendor-terms/")) return null;
  parsed.hash = "";
  parsed.search = "";
  return parsed.toString().replace(/\/$/, path === "/" ? "/" : "");
}

export function selectIndexNowUrls(urls: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const url of urls) {
    const normalized = normalizeIndexNowUrl(url);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

export async function loadIndexNowSitemapUrls(
  vendors?: Array<Pick<Vendor, "slug" | "category" | "updatedAt">>,
): Promise<string[]> {
  const catalog =
    vendors ??
    ((await getCachedPublicVendors()) as Array<
      Pick<Vendor, "slug" | "category" | "updatedAt">
    >);
  return selectIndexNowUrls(buildSitemapEntries(catalog).map((entry) => entry.url));
}

export function contentFingerprint(input: {
  title?: string;
  description?: string;
  canonical?: string;
  h1?: string;
  mainText?: string;
  internalLinks?: string[];
  jsonLd?: string;
}): string {
  const stable = [
    input.title ?? "",
    input.description ?? "",
    input.canonical ?? "",
    input.h1 ?? "",
    input.mainText ?? "",
    ...(input.internalLinks ?? []).slice().sort(),
    input.jsonLd ?? "",
  ].join("\n");
  return createHash("sha256").update(stable).digest("hex");
}

export function chunkUrls(urls: string[], size = INDEXNOW_BATCH_SIZE): string[][] {
  if (size < 1) return [urls];
  const batches: string[][] = [];
  for (let i = 0; i < urls.length; i += size) {
    batches.push(urls.slice(i, i + size));
  }
  return batches;
}

export async function verifyIndexNowKeyFile(
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const response = await fetchImpl(INDEXNOW_KEY_LOCATION, {
      method: "GET",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return false;
    const body = (await response.text()).trim();
    return body === INDEXNOW_KEY;
  } catch {
    return false;
  }
}

export async function postIndexNowBatch(
  urls: string[],
  options: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<{ status: number; body: string }> {
  const cleaned = selectIndexNowUrls(urls);
  if (!cleaned.length) {
    return { status: 400, body: "empty urlList" };
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const response = await fetchImpl(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: INDEXNOW_HOST,
      key: INDEXNOW_KEY,
      keyLocation: INDEXNOW_KEY_LOCATION,
      urlList: cleaned,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await response.text().catch(() => "");
  return { status: response.status, body };
}

export function createMemoryIndexNowStorage(
  initial: IndexNowState | null = null,
): IndexNowStorage {
  let state = initial;
  let lock: string | null = null;
  let cooldownUntil: number | null = null;
  let cursor = 0;
  return {
    async getState() {
      return state ? structuredClone(state) : null;
    },
    async setState(next) {
      state = structuredClone(next);
    },
    async acquireLock(token, _ttlSeconds) {
      if (lock) return false;
      lock = token;
      return true;
    },
    async releaseLock(token) {
      if (lock === token) lock = null;
    },
    async getCooldownUntil() {
      return cooldownUntil;
    },
    async setCooldownUntil(epochMs) {
      cooldownUntil = epochMs;
    },
    async getCursor() {
      return cursor;
    },
    async setCursor(index) {
      cursor = index;
    },
  };
}

export async function createRedisIndexNowStorage(
  env: NodeJS.ProcessEnv = process.env,
): Promise<IndexNowStorage | null> {
  const url = trimEnv(env.KV_REST_API_URL);
  const token = trimEnv(env.KV_REST_API_TOKEN);
  if (!url || !token) return null;
  const { Redis } = await import("@upstash/redis");
  const redis = new Redis({ url, token });
  return {
    async getState() {
      const raw = await redis.get<IndexNowState | string>(INDEXNOW_STATE_KEY);
      if (!raw) return null;
      if (typeof raw === "string") {
        try {
          return JSON.parse(raw) as IndexNowState;
        } catch {
          return null;
        }
      }
      return raw;
    },
    async setState(state) {
      await redis.set(INDEXNOW_STATE_KEY, state);
    },
    async acquireLock(lockToken, ttlSeconds) {
      const result = await redis.set(INDEXNOW_LOCK_KEY, lockToken, {
        nx: true,
        ex: ttlSeconds,
      });
      return result === "OK";
    },
    async releaseLock(lockToken) {
      const current = await redis.get<string>(INDEXNOW_LOCK_KEY);
      if (current === lockToken) {
        await redis.del(INDEXNOW_LOCK_KEY);
      }
    },
    async getCooldownUntil() {
      const value = await redis.get<number>(INDEXNOW_COOLDOWN_KEY);
      return typeof value === "number" ? value : null;
    },
    async setCooldownUntil(epochMs) {
      const ttlSeconds = Math.max(1, Math.ceil((epochMs - Date.now()) / 1000));
      await redis.set(INDEXNOW_COOLDOWN_KEY, epochMs, { ex: ttlSeconds });
    },
    async getCursor() {
      const value = await redis.get<number>(INDEXNOW_CURSOR_KEY);
      return typeof value === "number" ? value : 0;
    },
    async setCursor(index) {
      await redis.set(INDEXNOW_CURSOR_KEY, index);
    },
  };
}

function emptyState(): IndexNowState {
  return { urls: {} };
}

export async function planIndexNowSubmission(input: {
  currentUrls: string[];
  previous: IndexNowState | null;
  hashes?: Record<string, string>;
}): Promise<string[]> {
  const current = selectIndexNowUrls(input.currentUrls);
  const previous = input.previous ?? emptyState();
  const previousUrls = new Set(Object.keys(previous.urls));
  const planned = new Set<string>();

  for (const url of current) {
    const prev = previous.urls[url];
    const nextHash = input.hashes?.[url];
    if (!prev) {
      planned.add(url);
      continue;
    }
    if (nextHash && nextHash !== prev.hash) {
      planned.add(url);
    }
  }

  for (const url of previousUrls) {
    if (!current.includes(url)) planned.add(url);
  }

  return [...planned];
}

export async function runIndexNowJob(options: {
  storage: IndexNowStorage;
  currentUrls: string[];
  hashes?: Record<string, string>;
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
  now?: number;
  skipKeyCheck?: boolean;
}): Promise<IndexNowJobResult> {
  if (!INDEXNOW_ENABLED) {
    return { ok: true, submitted: 0, skipped: "disabled" };
  }

  const now = options.now ?? Date.now();
  const cooldownUntil = await options.storage.getCooldownUntil();
  if (cooldownUntil && cooldownUntil > now) {
    return {
      ok: true,
      submitted: 0,
      skipped: "cooldown",
      detail: `cooldown until ${new Date(cooldownUntil).toISOString()}`,
    };
  }

  const currentUrls = selectIndexNowUrls(options.currentUrls);
  if (!currentUrls.length) {
    return { ok: true, submitted: 0, skipped: "empty_sitemap" };
  }

  if (!options.skipKeyCheck) {
    const keyOk = await verifyIndexNowKeyFile(options.fetchImpl);
    if (!keyOk) {
      return { ok: false, submitted: 0, skipped: "key_file", detail: "key file check failed" };
    }
  }

  const lockToken = randomUUID();
  const locked = await options.storage.acquireLock(lockToken, 120);
  if (!locked) {
    return { ok: false, submitted: 0, skipped: "lock", detail: "lock contention" };
  }

  try {
    const previous = await options.storage.getState();
    const planned = await planIndexNowSubmission({
      currentUrls,
      previous,
      hashes: options.hashes,
    });

    if (options.dryRun) {
      return { ok: true, submitted: 0, planned, skipped: "dry_run" };
    }

    if (!planned.length) {
      return { ok: true, submitted: 0, skipped: "unchanged" };
    }

    const batches = chunkUrls(planned, INDEXNOW_BATCH_SIZE);
    let accepted = 0;
    let lastStatus = 0;
    const acceptedUrls = new Set<string>();

    for (const batch of batches) {
      let attempt = 0;
      let status = 0;
      while (attempt < 2) {
        attempt += 1;
        try {
          const result = await postIndexNowBatch(batch, {
            fetchImpl: options.fetchImpl,
          });
          status = result.status;
          lastStatus = status;
          break;
        } catch (error) {
          status = 0;
          lastStatus = 0;
          if (attempt >= 2) {
            return {
              ok: false,
              submitted: accepted,
              indexNowStatus: 0,
              detail: error instanceof Error ? error.message : "timeout",
            };
          }
        }
      }

      if (status === 200 || status === 202) {
        accepted += batch.length;
        for (const url of batch) acceptedUrls.add(url);
        continue;
      }

      if (status === 429) {
        await options.storage.setCooldownUntil(now + 60 * 60 * 1000);
      }

      return {
        ok: false,
        submitted: accepted,
        indexNowStatus: status,
        detail: `IndexNow HTTP ${status}`,
      };
    }

    const next = previous ? structuredClone(previous) : emptyState();
    const currentSet = new Set(currentUrls);
    for (const url of acceptedUrls) {
      if (!currentSet.has(url)) {
        delete next.urls[url];
        continue;
      }
      next.urls[url] = {
        hash: options.hashes?.[url] ?? next.urls[url]?.hash ?? "seed",
      };
    }
    // First-run seed: mark all current URLs after a full submit.
    if (!previous) {
      for (const url of currentUrls) {
        next.urls[url] = {
          hash: options.hashes?.[url] ?? "seed",
        };
      }
    }
    await options.storage.setState(next);

    return {
      ok: true,
      submitted: accepted,
      indexNowStatus: lastStatus,
    };
  } finally {
    await options.storage.releaseLock(lockToken);
  }
}

/** @deprecated Prefer runIndexNowJob / postIndexNowBatch */
export async function submitIndexNowUrls(
  urls: string[],
  options: {
    host?: string;
    key?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<
  | { ok: true; submitted: number }
  | { ok: false; reason: "disabled" | "missing_key" | "empty_urls"; detail?: string }
> {
  if (!INDEXNOW_ENABLED) return { ok: false, reason: "disabled" };
  const cleaned = selectIndexNowUrls(urls);
  if (!cleaned.length) return { ok: false, reason: "empty_urls" };
  const result = await postIndexNowBatch(cleaned, { fetchImpl: options.fetchImpl });
  if (result.status === 200 || result.status === 202) {
    return { ok: true, submitted: cleaned.length };
  }
  return {
    ok: false,
    reason: "missing_key",
    detail: `IndexNow HTTP ${result.status}`,
  };
}

export function readIndexNowKey(): string {
  return INDEXNOW_KEY;
}

export function isIndexNowConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return INDEXNOW_ENABLED && isIndexNowProductionEnv(env);
}
