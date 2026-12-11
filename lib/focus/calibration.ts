import type { Calibration, FrameSignals } from "@/types";

export interface CalibrationStep {
  key: "center" | "left" | "right" | "top" | "bottom";
  label: string;
  /** dot position as percentage of the viewport */
  x: number;
  y: number;
}

export const STEPS: CalibrationStep[] = [
  { key: "center", label: "Look at the dot in the centre", x: 50, y: 50 },
  { key: "left", label: "Look at the left edge", x: 4, y: 50 },
  { key: "right", label: "Look at the right edge", x: 96, y: 50 },
  { key: "top", label: "Look at the top edge", x: 50, y: 6 },
  { key: "bottom", label: "Look at the bottom edge", x: 50, y: 94 },
];

export const MIN_SAMPLES = 10;
export const usableSample = (f: FrameSignals) => f.faceCount === 1 && f.closure < 0.4;

export function median(v: number[]): number {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const mid = (s: FrameSignals[]) => ({
  yaw: median(s.map((f) => f.yaw)),
  pitch: median(s.map((f) => f.pitch)),
  gazeX: median(s.map((f) => f.gazeX)),
  gazeY: median(s.map((f) => f.gazeY)),
  faceSize: median(s.map((f) => f.faceSize)),
});

export function buildCalibration(samples: Partial<Record<CalibrationStep["key"], FrameSignals[]>>): Calibration | null {
  const center = samples.center ?? [];
  if (center.length < MIN_SAMPLES) return null;
  const c = mid(center);
  const edges = (["left", "right", "top", "bottom"] as const).map((k) => samples[k] ?? []);
  let range: Calibration["range"] = null;
  if (edges.every((e) => e.length >= MIN_SAMPLES)) {
    const [l, r, t, b] = edges.map(mid);
    const abs = Math.abs;
    range = {
      yaw: Math.max(abs(l.yaw - c.yaw), abs(r.yaw - c.yaw)),
      gazeX: Math.max(abs(l.gazeX - c.gazeX), abs(r.gazeX - c.gazeX)),
      pitchUp: Math.max(0, t.pitch - c.pitch),
      pitchDown: Math.max(0, c.pitch - b.pitch),
      gazeUp: Math.max(0, t.gazeY - c.gazeY),
      gazeDown: Math.max(0, c.gazeY - b.gazeY),
    };
  }
  return { ...c, range, createdAt: Date.now() };
}
