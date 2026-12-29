"use client";

/**
 * Always diverges during hydrate when the server gate mounts this child:
 * SSR text is "server", client text is "client".
 */
export function StudioHydrationMismatchProbeClient() {
  const side = typeof window === "undefined" ? "server" : "client";
  return (
    <span
      data-testid="studio-hydration-mismatch-probe"
      data-nl-probe={side}
      style={{
        position: "absolute",
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: "hidden",
        clip: "rect(0, 0, 0, 0)",
        whiteSpace: "nowrap",
        borderWidth: 0,
      }}
      aria-hidden="true"
    >
      {side}
    </span>
  );
}
