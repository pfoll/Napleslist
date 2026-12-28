"use client";

export function PrintClosingPdfButton({
  className = "btn btn-ghost concierge-no-print",
  label = "Print / Save Closing PDF",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (typeof window !== "undefined") window.print();
      }}
    >
      {label}
    </button>
  );
}
