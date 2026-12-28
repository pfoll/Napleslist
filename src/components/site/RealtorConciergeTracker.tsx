"use client";

import { useEffect } from "react";
import { captureRealtorConciergeView } from "@/lib/posthog-client";

export function RealtorConciergeTracker({
  realtorSlug,
  isDemo,
}: {
  realtorSlug: string;
  isDemo: boolean;
}) {
  useEffect(() => {
    captureRealtorConciergeView({
      realtor_slug: realtorSlug,
      is_demo: isDemo,
    });
  }, [realtorSlug, isDemo]);

  return null;
}
