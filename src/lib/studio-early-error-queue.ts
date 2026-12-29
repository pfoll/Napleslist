/**
 * Pre-hydration Studio error capture.
 *
 * The inline script string is injected only on /admin* via next/script
 * beforeInteractive. It must stay free of imports and third-party analytics.
 */

export const NL_STUDIO_ERROR_QUEUE_KEY = "__nlStudioErrorQueue";
export const NL_STUDIO_REPORT_ERROR_KEY = "__nlStudioReportError";
export const NL_STUDIO_EARLY_CAPTURE_FLAG = "__nlStudioEarlyCapture";
export const NL_STUDIO_FORCE_HYDRATION_ENV = "NL_STUDIO_FORCE_HYDRATION_MISMATCH";

export type StudioEarlyErrorEntry = {
  message: string;
  kind: "hydration" | "recoverable" | "page" | "unhandledrejection";
  digest: string | null;
  componentStack: string | null;
  source: "early-error" | "early-rejection" | "early-console";
};

/**
 * Force a deliberate server/client text mismatch for reporter E2E only.
 * Impossible on Vercel production even if the env var is set.
 */
export function shouldForceStudioHydrationMismatch(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.VERCEL_ENV === "production") return false;
  if (env.NEXT_PUBLIC_VERCEL_ENV === "production") return false;
  return env[NL_STUDIO_FORCE_HYDRATION_ENV] === "1";
}

/**
 * Inline IIFE installed before React hydrates on Studio routes.
 * Queues matching errors until StudioClientErrorReporter mounts and flushes.
 */
export const STUDIO_EARLY_ERROR_CAPTURE_SCRIPT = `(function(){
  try {
    var QUEUE_KEY = "${NL_STUDIO_ERROR_QUEUE_KEY}";
    var REPORT_KEY = "${NL_STUDIO_REPORT_ERROR_KEY}";
    var FLAG_KEY = "${NL_STUDIO_EARLY_CAPTURE_FLAG}";
    var MAX = ${5};
    var RE = /Hydration|#418|#423|#425|hydrat|did not match|Text content does not match|Minified React error|recoverable/i;
    if (!window[QUEUE_KEY]) window[QUEUE_KEY] = [];
    function match(msg) {
      return RE.test(String(msg || ""));
    }
    function flatten(args) {
      var out = [];
      for (var i = 0; i < args.length; i++) {
        var arg = args[i];
        if (typeof arg === "string") out.push(arg);
        else if (arg && typeof arg.message === "string") out.push(arg.message);
        else {
          try { out.push(JSON.stringify(arg)); }
          catch (e) { out.push(String(arg)); }
        }
      }
      return out.join(" ");
    }
    function stackFromArgs(args) {
      for (var i = 0; i < args.length; i++) {
        var arg = args[i];
        if (arg && typeof arg.stack === "string" && arg.stack) return arg.stack;
        if (typeof arg === "string" && /\\bat\\s+/.test(arg)) return arg;
      }
      return null;
    }
    function emit(entry) {
      var report = window[REPORT_KEY];
      if (typeof report === "function") {
        try { report(entry); } catch (e) {}
        return;
      }
      var q = window[QUEUE_KEY];
      if (!q || q.length >= MAX) return;
      q.push(entry);
    }
    window.addEventListener("error", function (event) {
      var msg = event.message || (event.error && event.error.message) || "window error";
      if (!match(msg)) return;
      emit({
        message: String(msg).slice(0, 4000),
        kind: "hydration",
        digest: null,
        componentStack: (event.error && event.error.stack) ? String(event.error.stack).slice(0, 8000) : null,
        source: "early-error"
      });
    });
    window.addEventListener("unhandledrejection", function (event) {
      var reason = event.reason;
      var msg = reason && typeof reason.message === "string"
        ? reason.message
        : (typeof reason === "string" ? reason : "unhandledrejection");
      if (!match(msg)) return;
      emit({
        message: String(msg).slice(0, 4000),
        kind: "unhandledrejection",
        digest: null,
        componentStack: (reason && reason.stack) ? String(reason.stack).slice(0, 8000) : null,
        source: "early-rejection"
      });
    });
    var original = console.error;
    console.error = function () {
      var args = Array.prototype.slice.call(arguments);
      original.apply(console, args);
      var msg = flatten(args);
      if (!match(msg)) return;
      emit({
        message: String(msg).slice(0, 4000),
        kind: /hydrat|#418|#423|#425|did not match/i.test(msg) ? "hydration" : "recoverable",
        digest: null,
        componentStack: stackFromArgs(args),
        source: "early-console"
      });
    };
    window[FLAG_KEY] = true;
  } catch (e) {}
})();`;
