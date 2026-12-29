"use client";

import { STORAGE_UNAVAILABLE_BANNER } from "@/lib/storage-banner";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const unavailable =
    error.name === "StorageUnavailableError" ||
    error.message.includes("Storage unavailable");

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-[var(--studio-ink)]">
        {unavailable ? "Storage unavailable" : "Studio error"}
      </h1>
      <p className="mt-4 text-[var(--studio-muted)]">
        {unavailable
          ? STORAGE_UNAVAILABLE_BANNER
          : error.message || "Something went wrong loading Studio."}
      </p>
      <button
        type="button"
        className="mt-6 rounded-full border border-[var(--studio-line)] px-4 py-2 text-sm"
        onClick={() => reset()}
      >
        Try again
      </button>
    </div>
  );
}
