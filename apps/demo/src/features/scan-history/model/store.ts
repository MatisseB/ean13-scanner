import { useEffect, useState, useCallback } from "react";
import type { Scan } from "~/entities/scan";

const STORAGE_KEY = "ean13.history.v1";
const MAX_ENTRIES = 100;

const read = (): Scan[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is Scan =>
        typeof s === "object" &&
        s !== null &&
        typeof (s as Scan).id === "string" &&
        typeof (s as Scan).code === "string" &&
        typeof (s as Scan).at === "number",
    );
  } catch {
    return [];
  }
};

const write = (scans: Scan[]): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scans));
  } catch {
    // quota or disabled
  }
};

export const useScanHistory = () => {
  const [scans, setScans] = useState<Scan[]>(() => read());

  useEffect(() => {
    write(scans);
  }, [scans]);

  const add = useCallback((scan: Scan): void => {
    setScans((prev) => {
      const filtered = prev.filter((s) => s.code !== scan.code);
      return [scan, ...filtered].slice(0, MAX_ENTRIES);
    });
  }, []);

  const remove = useCallback((id: string): void => {
    setScans((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const clear = useCallback((): void => {
    setScans([]);
  }, []);

  return { scans, add, remove, clear };
};
