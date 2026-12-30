"use client";

import { capturePostHogEvent } from "@/lib/posthog-client";
import { readPersistedPartnerRef } from "@/lib/partner-ref-client";

export function HoaPrintButton({
  className = "btn btn-ghost",
  label = "Print / save resident sheet",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const partnerRef = readPersistedPartnerRef();
        capturePostHogEvent(
          "partner_print",
          { partnerRef: partnerRef ?? "", path: window.location.pathname },
          window.location.pathname,
        );
        window.print();
      }}
    >
      {label}
    </button>
  );
}
