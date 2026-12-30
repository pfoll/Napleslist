"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  findDecisionMakerForVendor,
  type VendorDecisionMakerRecord,
} from "@/lib/vendor-decision-makers";
import type { Vendor } from "@/lib/types";

type DecisionMakersContextValue = {
  records: VendorDecisionMakerRecord[];
  loading: boolean;
  refresh: () => Promise<void>;
  setRecords: (records: VendorDecisionMakerRecord[]) => void;
  forVendor: (
    vendor: Pick<Vendor, "slug" | "name" | "displayName"> | null | undefined,
  ) => VendorDecisionMakerRecord | null;
};

const DecisionMakersContext = createContext<DecisionMakersContextValue | null>(
  null,
);

export function DecisionMakersProvider({
  children,
  initialRecords = [],
}: {
  children: React.ReactNode;
  initialRecords?: VendorDecisionMakerRecord[];
}) {
  const [records, setRecords] = useState(initialRecords);
  const [loading, setLoading] = useState(initialRecords.length === 0);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/vendors/decision-makers", {
        cache: "no-store",
      });
      if (!response.ok) {
        setRecords([]);
        return;
      }
      const data = (await response.json()) as {
        records?: VendorDecisionMakerRecord[];
      };
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<DecisionMakersContextValue>(
    () => ({
      records,
      loading,
      refresh,
      setRecords,
      forVendor: (vendor) =>
        vendor ? findDecisionMakerForVendor(records, vendor) : null,
    }),
    [records, loading, refresh],
  );

  return (
    <DecisionMakersContext.Provider value={value}>
      {children}
    </DecisionMakersContext.Provider>
  );
}

export function useDecisionMakers(): DecisionMakersContextValue {
  const value = useContext(DecisionMakersContext);
  if (!value) {
    return {
      records: [],
      loading: false,
      refresh: async () => undefined,
      setRecords: () => undefined,
      forVendor: () => null,
    };
  }
  return value;
}
