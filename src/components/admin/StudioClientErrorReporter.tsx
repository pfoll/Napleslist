"use client";

import { useEffect, useRef } from "react";
import {
  STUDIO_CLIENT_ERROR_MAX_PER_LOAD,
  buildStudioClientErrorPayload,
  shouldReportStudioClientError,
  type StudioClientErrorKind,
} from "@/lib/studio-client-errors";
import {
  NL_STUDIO_ERROR_QUEUE_KEY,
  NL_STUDIO_REPORT_ERROR_KEY,
  type StudioEarlyErrorEntry,
} from "@/lib/studio-early-error-queue";

type StudioWindow = Window & {
  [NL_STUDIO_ERROR_QUEUE_KEY]?: StudioEarlyErrorEntry[];
  [NL_STUDIO_REPORT_ERROR_KEY]?: ((entry: StudioEarlyErrorEntry) => void) | null;
};

function readViewport() {
  if (typeof window === "undefined") return { width: 0, height: 0 };
  return { width: window.innerWidth, height: window.innerHeight };
}

function readTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
  } catch {
    return "unknown";
  }
}

function readLocale() {
  if (typeof navigator === "undefined") return "unknown";
  return navigator.language || "unknown";
}

function flattenArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === "string") return arg;
      if (arg instanceof Error) return arg.message;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(" ");
}

function drainEarlyQueue(): StudioEarlyErrorEntry[] {
  if (typeof window === "undefined") return [];
  const studioWindow = window as StudioWindow;
  const queue = studioWindow[NL_STUDIO_ERROR_QUEUE_KEY];
  if (!Array.isArray(queue) || queue.length === 0) return [];
  return queue.splice(0, queue.length);
}

/**
 * Studio-only hydration / recoverable error reporter.
 * Flushes the pre-hydration queue, then keeps listening.
 * Rate-limited to 5 posts per page load. Logs via the admin API only.
 */
export function StudioClientErrorReporter() {
  const reportedCount = useRef(0);
  const seenMessages = useRef(new Set<string>());

  useEffect(() => {
    function report(
      message: string,
      kind: StudioClientErrorKind,
      extras?: {
        digest?: string | null;
        componentStack?: string | null;
      },
    ) {
      if (!shouldReportStudioClientError(message, reportedCount.current)) return;
      const dedupeKey = `${kind}:${message.slice(0, 240)}`;
      if (seenMessages.current.has(dedupeKey)) return;
      seenMessages.current.add(dedupeKey);
      reportedCount.current += 1;
      const payload = buildStudioClientErrorPayload({
        message,
        kind,
        digest: extras?.digest,
        componentStack: extras?.componentStack,
        url: typeof window !== "undefined" ? window.location.href : "/",
        viewport: readViewport(),
        timezone: readTimezone(),
        locale: readLocale(),
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
      });
      void fetch("/api/admin/client-errors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "same-origin",
        keepalive: true,
      }).catch(() => {
        // Swallow network failures; never throw from the reporter.
      });
    }

    function acceptEarlyEntry(entry: StudioEarlyErrorEntry) {
      report(entry.message, entry.kind, {
        digest: entry.digest,
        componentStack: entry.componentStack,
      });
    }

    const studioWindow = window as StudioWindow;
    studioWindow[NL_STUDIO_REPORT_ERROR_KEY] = acceptEarlyEntry;
    for (const entry of drainEarlyQueue()) {
      acceptEarlyEntry(entry);
    }

    function onWindowError(event: ErrorEvent) {
      const message = event.message || event.error?.message || "window error";
      report(message, "page", {
        componentStack: event.error?.stack ?? null,
      });
    }

    function onUnhandledRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      const message =
        reason instanceof Error
          ? reason.message
          : typeof reason === "string"
            ? reason
            : "unhandledrejection";
      report(message, "unhandledrejection", {
        componentStack: reason instanceof Error ? reason.stack ?? null : null,
      });
    }

    const originalConsoleError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      originalConsoleError(...args);
      const message = flattenArgs(args);
      if (!shouldReportStudioClientError(message, reportedCount.current)) return;
      const kind = /hydrat|#418|#423|#425|did not match/i.test(message)
        ? "hydration"
        : "recoverable";
      let componentStack: string | null = null;
      for (const arg of args) {
        if (arg instanceof Error && arg.stack) {
          componentStack = arg.stack;
          break;
        }
        if (typeof arg === "string" && /\bat\s+/.test(arg)) {
          componentStack = arg;
        }
      }
      report(message, kind, { componentStack });
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      if (studioWindow[NL_STUDIO_REPORT_ERROR_KEY] === acceptEarlyEntry) {
        studioWindow[NL_STUDIO_REPORT_ERROR_KEY] = null;
      }
      console.error = originalConsoleError;
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      void STUDIO_CLIENT_ERROR_MAX_PER_LOAD;
    };
  }, []);

  return null;
}
