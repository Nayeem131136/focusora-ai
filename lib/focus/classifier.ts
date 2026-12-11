import type { AttentionState, Calibration, FrameSignals, GazeDirection, Settings } from "@/types";

export const BASE = { yaw: 25, pitchUp: 20, pitchDown: 20, gazeX: 0.24, gazeUp: 0.4, gazeDown: 0.5, combined: 28 };
/** Rough degrees of eye rotation per unit of iris offset, used to combine head and eye direction. */
const EYE_DEG = 60;

export type ClassifierSettings = Pick<Settings, "sensitivity" | "graceSec" | "lookDownIsFocused">;

export function thresholds(sensitivity: number, cal: Calibration | null) {
  const k = 1 / sensitivity;
  const r = cal?.range;
  // A personal screen range can widen the defaults, with a margin, but is capped.
  const widen = (base: number, seen: number | undefined) =>
    Math.min(base * 1.8, Math.max(base, (seen ?? 0) * 1.25)) * k;
  return {
    yaw: widen(BASE.yaw, r?.yaw),
    pitchUp: widen(BASE.pitchUp, r?.pitchUp),
    pitchDown: widen(BASE.pitchDown, r?.pitchDown),
    gazeX: widen(BASE.gazeX, r?.gazeX),
    gazeUp: widen(BASE.gazeUp, r?.gazeUp),
    gazeDown: widen(BASE.gazeDown, r?.gazeDown),
    combined: widen(BASE.combined, r?.yaw),
  };
}

export interface Reading {
  state: AttentionState;
  direction: GazeDirection;
}

/** Instantaneous classification of a single frame, before any smoothing in time. */
export function classifyFrame(f: FrameSignals, cal: Calibration | null, s: ClassifierSettings): Reading {
  const center: GazeDirection = "center";
  const blocked = f.faceCount === 0 && (f.brightness < 18 || f.contrast < 8);
  if (blocked) return { state: "camera_blocked", direction: center };
  if (f.phone) return { state: "phone", direction: center };
  if (f.faceCount === 0) return { state: "no_face", direction: center };
  if (f.closure > 0.55) return { state: "eyes_closed", direction: center };

  const t = thresholds(s.sensitivity, cal);
  const yaw = f.yaw - (cal?.yaw ?? 0);
  const pitch = f.pitch - (cal?.pitch ?? 0);
  const gx = f.gazeX - (cal?.gazeX ?? 0);
  const gy = f.gazeY - (cal?.gazeY ?? 0);
  const combined = yaw + gx * EYE_DEG;

  let direction: GazeDirection = center;
  if (Math.abs(yaw) > t.yaw || Math.abs(combined) > t.combined || Math.abs(gx) > t.gazeX)
    direction = (Math.abs(yaw) > t.yaw ? yaw : combined) > 0 ? "left" : "right";
  else if (pitch > t.pitchUp || gy > t.gazeUp) direction = "up";
  else if (pitch < -t.pitchDown || gy < -t.gazeDown) direction = "down";

  if (direction === "down" && s.lookDownIsFocused) return { state: "focused", direction };
  if (Math.abs(yaw) > t.yaw || pitch > t.pitchUp || pitch < -t.pitchDown)
    return { state: "head_turned", direction };
  // Eyes turned the opposite way to a small head turn cancel out and still count as on screen.
  if (direction !== "center") {
    const compensating = (direction === "left" || direction === "right") && Math.abs(combined) <= t.combined * 0.5;
    if (!compensating) return { state: "looking_away", direction };
    return { state: "focused", direction: center };
  }
  return { state: "focused", direction };
}

/**
 * Debounces the per-frame reading: a new state must hold continuously before it replaces the current one.
 * Returning to focus is quicker than leaving it.
 */
export class StateSmoother {
  state: AttentionState = "focused";
  private candidate: AttentionState = "focused";
  private since = 0;

  reset(state: AttentionState = "focused") {
    this.state = this.candidate = state;
    this.since = 0;
  }

  push(next: AttentionState, now: number, graceSec: number): AttentionState {
    if (next === this.state) {
      this.candidate = next;
      return this.state;
    }
    // Moving between two distracted reasons should not restart the clock from "focused".
    if (next !== this.candidate) {
      this.candidate = next;
      this.since = now;
    }
    const grace = graceSec * 1000;
    const needed = next === "focused" ? Math.min(500, grace) : next === "eyes_closed" ? Math.max(1500, grace) : grace;
    if (now - this.since >= needed) this.state = next;
    return this.state;
  }
}

/** Counts blinks: eyes closing and reopening within 40-600 ms. Longer closures are not blinks. */
export class BlinkDetector {
  count = 0;
  private closedAt: number | null = null;

  reset() {
    this.count = 0;
    this.closedAt = null;
  }

  push(closure: number | null, now: number) {
    if (closure === null) {
      this.closedAt = null;
      return this.count;
    }
    if (this.closedAt === null && closure > 0.5) this.closedAt = now;
    else if (this.closedAt !== null && closure < 0.3) {
      const d = now - this.closedAt;
      if (d >= 40 && d <= 600) this.count++;
      this.closedAt = null;
    }
    return this.count;
  }
}

/** Too close when the face is well above its calibrated width, or fills over half the frame without a baseline. */
export const isTooClose = (faceSize: number, cal: Calibration | null) =>
  faceSize > (cal?.faceSize ? cal.faceSize * 1.35 : 0.52);
