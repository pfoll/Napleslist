/**
 * IndexNow prep module. Gated off until SEO & AI Search hands over the key
 * and submission specs. Do not enable without an IndexNow key file and an
 * explicit ops handoff.
 *
 * Hook point: call submitIndexNowUrls from a post-deploy script once enabled.
 */

export const INDEXNOW_ENABLED = false;

export const INDEXNOW_KEY_FILE_PATH = "/indexnow-key.txt";

export type IndexNowSubmitResult =
  | { ok: true; submitted: number }
  | { ok: false; reason: "disabled" | "missing_key" | "empty_urls"; detail?: string };

export function readIndexNowKey(
  env: Record<string, string | undefined> = process.env,
): string {
  return String(env.INDEXNOW_API_KEY ?? "").trim();
}

export function isIndexNowConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return INDEXNOW_ENABLED && Boolean(readIndexNowKey(env));
}

/**
 * Post-deploy IndexNow submission entry point. No-op while gated off.
 * When enabled, posts host + key + urlList to the IndexNow API.
 */
export async function submitIndexNowUrls(
  urls: string[],
  options: {
    host?: string;
    key?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<IndexNowSubmitResult> {
  if (!INDEXNOW_ENABLED) {
    return { ok: false, reason: "disabled" };
  }

  const key = String(options.key ?? readIndexNowKey()).trim();
  if (!key) {
    return { ok: false, reason: "missing_key" };
  }

  const cleaned = [...new Set(urls.map((url) => url.trim()).filter(Boolean))];
  if (!cleaned.length) {
    return { ok: false, reason: "empty_urls" };
  }

  const host =
    options.host ??
    (() => {
      try {
        return new URL(cleaned[0]!).hostname;
      } catch {
        return "napleslist.com";
      }
    })();

  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host,
      key,
      keyLocation: `https://${host}${INDEXNOW_KEY_FILE_PATH}`,
      urlList: cleaned,
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      reason: "missing_key",
      detail: `IndexNow HTTP ${response.status}`,
    };
  }

  return { ok: true, submitted: cleaned.length };
}
