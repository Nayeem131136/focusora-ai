"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { read, serverValue, subscribe, type DataMap } from "@/lib/storage/store";

export function useStore<K extends keyof DataMap>(key: K): DataMap[K] {
  return useSyncExternalStore(subscribe, () => read(key), () => serverValue(key));
}

/** False during server render and first paint, so pages can show skeletons instead of empty states. */
export function useHydrated() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}
