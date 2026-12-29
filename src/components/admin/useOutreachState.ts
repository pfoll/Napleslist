"use client";

import { useCallback, useMemo, useState } from "react";
import type { QueuedSmsDraft, Vendor } from "@/lib/types";

/** Client-side outreach state shared across drawers on one admin page. */
export function useSmsQueue(initial: QueuedSmsDraft[]) {
  const [byVendor, setByVendor] = useState(() => new Map(initial.map((item) => [item.vendorId, item])));
  const onQueued = useCallback(
    (draft: QueuedSmsDraft) => setByVendor((current) => new Map(current).set(draft.vendorId, draft)),
    [],
  );
  return { smsQueue: byVendor, onQueued };
}

export function usePatchedVendors(vendors: Vendor[]) {
  const [patches, setPatches] = useState<Record<string, Partial<Vendor>>>({});
  const patched = useMemo(
    () => vendors.map((vendor) => (patches[vendor.id] ? { ...vendor, ...patches[vendor.id] } : vendor)),
    [vendors, patches],
  );
  const patchVendor = useCallback(
    (id: string, patch: Partial<Vendor>) =>
      setPatches((current) => ({ ...current, [id]: { ...current[id], ...patch } })),
    [],
  );
  return { vendors: patched, patchVendor };
}
