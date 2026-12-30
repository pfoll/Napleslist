export const STUDIO_CLIENT_ERROR_MAX_PER_LOAD = 5;

export type StudioClientErrorKind = "hydration" | "recoverable" | "page" | "unhandledrejection";

export type StudioClientErrorInput = {
  message: string;
  digest?: string | null;
  componentStack?: string | null;
  url?: string | null;
  viewport?: { width: number; height: number } | null;
  timezone?: string | null;
  locale?: string | null;
  userAgent?: string | null;
  kind?: StudioClientErrorKind;
};

export type StudioClientErrorPayload = {
  source: "studio-client";
  kind: StudioClientErrorKind;
  message: string;
  digest: string | null;
  componentStack: string | null;
  url: string;
  viewport: { width: number; height: number };
  timezone: string;
  locale: string;
  userAgent: string;
  reportedAt: string;
};

const HYDRATION_RE =
  /Hydration|#418|#423|#425|hydrat|did not match|Text content does not match|Minified React error|recoverable/i;

export function isStudioHydrationOrRecoverableMessage(message: string): boolean {
  return HYDRATION_RE.test(String(message ?? ""));
}

export function classifyStudioClientErrorMessage(message: string): StudioClientErrorKind {
  const text = String(message ?? "");
  if (/#418|#423|#425|hydrat|did not match|Text content does not match/i.test(text)) {
    return "hydration";
  }
  if (/recoverable/i.test(text)) return "recoverable";
  return "page";
}

/**
 * Build the admin client-error POST body. Pure helper for unit tests and the
 * Studio reporter. Analytics SDKs are out of scope for this sink.
 */
export function buildStudioClientErrorPayload(
  input: StudioClientErrorInput,
  now: Date = new Date(),
): StudioClientErrorPayload {
  const message = String(input.message ?? "").trim() || "Unknown Studio client error";
  const kind = input.kind ?? classifyStudioClientErrorMessage(message);
  return {
    source: "studio-client",
    kind,
    message: message.slice(0, 4000),
    digest: input.digest ? String(input.digest).slice(0, 200) : null,
    componentStack: input.componentStack
      ? String(input.componentStack).slice(0, 8000)
      : null,
    url: String(input.url ?? "").slice(0, 2000) || "/",
    viewport: {
      width: Math.max(0, Math.round(input.viewport?.width ?? 0)),
      height: Math.max(0, Math.round(input.viewport?.height ?? 0)),
    },
    timezone: String(input.timezone ?? "").slice(0, 120) || "unknown",
    locale: String(input.locale ?? "").slice(0, 64) || "unknown",
    userAgent: String(input.userAgent ?? "").slice(0, 500) || "unknown",
    reportedAt: now.toISOString(),
  };
}

export function shouldReportStudioClientError(
  message: string,
  reportedCount: number,
  maxPerLoad: number = STUDIO_CLIENT_ERROR_MAX_PER_LOAD,
): boolean {
  if (reportedCount >= maxPerLoad) return false;
  return isStudioHydrationOrRecoverableMessage(message) || /Minified React error/i.test(message);
}
