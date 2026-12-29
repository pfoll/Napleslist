"use client";

import { useEffect, useRef } from "react";
import {
  STUDIO_CLIENT_ERROR_MAX_PER_LOAD,
  buildStudioClientErrorPayload,
  shouldReportStudioClientError,
  type StudioClientErrorKind,
} from "@/lib/studio-client-errors";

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

/**
 * Studio-only hydration / recoverable error reporter.
 * Rate-limited to 5 posts per page load. Logs via the admin API only.
 */
export function StudioClientErrorReporter() {
  const reportedCount = useRef(0);

  useEffect(() => {
    function report(message: string, kind: StudioClientErrorKind, extras?: {
      digest?: string | null;
      componentStack?: string | null;
    }) {
      if (!shouldReportStudioClientError(message, reportedCount.current)) return;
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
      report(message, kind);
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      console.error = originalConsoleError;
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      void STUDIO_CLIENT_ERROR_MAX_PER_LOAD;
    };
  }, []);

  return null;
}
