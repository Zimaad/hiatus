"use client";
import { useSyncExternalStore } from "react";
import type { ScanOptions } from "./types";

const KEY = "hiatus:prefs";
export const defaultPrefs: ScanOptions = { max_papers: 16, year_from: null, include_preprints: true };

let cached: ScanOptions = defaultPrefs;
let cachedRaw: string | null = null;
const listeners = new Set<() => void>();

function read(): ScanOptions {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = { ...defaultPrefs, ...JSON.parse(raw ?? "{}") };
    } catch {
      cached = defaultPrefs;
    }
  }
  return cached;
}

export function savePrefs(prefs: ScanOptions) {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  listeners.forEach((listener) => listener());
}

export function usePrefs(): ScanOptions {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => defaultPrefs,
  );
}
