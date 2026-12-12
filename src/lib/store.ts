"use client";
import { useCallback, useSyncExternalStore } from "react";
import { makeSampleScans } from "./sample";
import type { PlateScan } from "./types";

// Scans are kept in this browser's localStorage: no account or database
// needed to run a pilot at one mess counter.
const KEY = "platewise.scans.v1";
const listeners = new Set<() => void>();
let cache: PlateScan[] | null = null;

function read(): PlateScan[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as PlateScan[]) : makeSampleScans();
  } catch {
    cache = makeSampleScans();
  }
  return cache;
}

function write(next: PlateScan[]) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: PlateScan[] = [];

export function useScans() {
  const scans = useSyncExternalStore(subscribe, read, () => EMPTY);

  const addScan = useCallback((scan: PlateScan) => {
    // The first real scan replaces the sample data.
    const current = read().filter((s) => s.source !== "sample");
    write([...current, scan]);
  }, []);
  const clearAll = useCallback(() => write([]), []);
  const loadSample = useCallback(() => write(makeSampleScans()), []);

  return { scans, addScan, clearAll, loadSample, isSample: scans.length > 0 && scans.every((s) => s.source === "sample") };
}
