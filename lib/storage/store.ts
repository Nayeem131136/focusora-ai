import type { Calibration, SessionRecord, Settings, TimerState } from "@/types";

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark", accent: "green", cameraId: "", sensitivity: 1, graceSec: 1.5, lookDownIsFocused: false,
  alertsEnabled: true, alertSec: 10, postureAlerts: false, soundEnabled: true, desktopNotifications: false,
  reminderEveryMin: 0, dailyGoalMin: 120, focusMin: 25, shortBreakMin: 5, deepMin: 50, deepBreakMin: 10,
  longBreakMin: 15, customMin: 40, autoStartBreaks: false, pauseTrackingOnBreak: true, trackInBackground: true,
  showOverlay: true, phoneDetection: true, eyeBreakEnabled: true, eyeBreakMin: 20, closeAlerts: true,
};

export interface DataMap {
  settings: Settings;
  sessions: SessionRecord[];
  calibration: Calibration | null;
  timer: TimerState | null;
  onboarded: boolean;
}

const FALLBACK: DataMap = { settings: DEFAULT_SETTINGS, sessions: [], calibration: null, timer: null, onboarded: false };
const PREFIX = "focusora:";
const cache = new Map<keyof DataMap, unknown>();
const listeners = new Set<() => void>();
let onError: (msg: string) => void = () => {};
export const setStorageErrorHandler = (fn: (msg: string) => void) => (onError = fn);

function valid(key: keyof DataMap, v: unknown) {
  if (key === "sessions") return Array.isArray(v);
  if (key === "onboarded") return typeof v === "boolean";
  return typeof v === "object";
}

export function read<K extends keyof DataMap>(key: K): DataMap[K] {
  if (cache.has(key)) return cache.get(key) as DataMap[K];
  let value: DataMap[K] = FALLBACK[key];
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (valid(key, parsed))
        value = key === "settings" ? ({ ...DEFAULT_SETTINGS, ...parsed } as DataMap[K]) : parsed;
      // sessions saved by an earlier version have no phone fields
      if (key === "sessions")
        value = (value as SessionRecord[]).map((s) => ({ ...s, breakdown: { ...s.breakdown, phone: s.breakdown?.phone ?? 0 } })) as DataMap[K];
    }
  } catch {
    // unreadable or blocked storage: fall back to defaults
  }
  cache.set(key, value);
  return value;
}

export function write<K extends keyof DataMap>(key: K, value: DataMap[K]) {
  cache.set(key, value);
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    onError("Could not save to browser storage. It may be full or blocked; export your data from Settings.");
  }
  listeners.forEach((l) => l());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null) cache.clear();
    else if (e.key.startsWith(PREFIX)) cache.delete(e.key.slice(PREFIX.length) as keyof DataMap);
    fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export const serverValue = <K extends keyof DataMap>(key: K): DataMap[K] => FALLBACK[key];

export const updateSettings = (patch: Partial<Settings>) => write("settings", { ...read("settings"), ...patch });

export function saveSession(record: SessionRecord) {
  const all = read("sessions").filter((s) => s.id !== record.id);
  write("sessions", [...all, structuredClone(record)].sort((a, b) => a.startedAt - b.startedAt).slice(-1000));
}
export const deleteSession = (id: string) => write("sessions", read("sessions").filter((s) => s.id !== id));

export function deleteAllData() {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    onError("Could not clear browser storage.");
  }
  cache.clear();
  listeners.forEach((l) => l());
}
