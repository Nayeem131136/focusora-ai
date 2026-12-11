import { describe, expect, it } from "vitest";
import { BlinkDetector, classifyFrame, StateSmoother } from "@/lib/focus/classifier";
import { focusScore, SessionAccumulator } from "@/lib/focus/session";
import { buildCalibration } from "@/lib/focus/calibration";
import { extractSignals, type Point } from "@/lib/mediapipe/signals";
import { dailyStats, goalStreak, totals } from "@/lib/analytics/aggregate";
import { toCsv } from "@/lib/storage/export";
import { nextPhase, remaining, idleTimer } from "@/lib/focus/timer";
import { DEFAULT_SETTINGS } from "@/lib/storage/store";
import type { FrameSignals } from "@/types";

const s = { sensitivity: 1, graceSec: 1.5, lookDownIsFocused: false };
const frame = (p: Partial<FrameSignals> = {}): FrameSignals => ({
  faceCount: 1, yaw: 0, pitch: 0, gazeX: 0, gazeY: 0, closure: 0, faceSize: 0.3, phone: false, brightness: 120, contrast: 40, ...p,
});
const state = (p: Partial<FrameSignals>, cfg = s) => classifyFrame(frame(p), null, cfg).state;

describe("classifier", () => {
  it("classifies each condition", () => {
    expect(state({})).toBe("focused");
    expect(state({ faceCount: 0 })).toBe("no_face");
    expect(state({ faceCount: 0, brightness: 5 })).toBe("camera_blocked");
    expect(state({ closure: 0.9 })).toBe("eyes_closed");
    expect(state({ yaw: 40 })).toBe("head_turned");
    expect(state({ pitch: -30 })).toBe("head_turned");
    expect(state({ gazeX: 0.35 })).toBe("looking_away");
    expect(state({ gazeY: -0.7 })).toBe("looking_away");
    expect(state({ gazeY: -0.7 }, { ...s, lookDownIsFocused: true })).toBe("focused");
  });
  it("reports direction from the user's point of view", () => {
    expect(classifyFrame(frame({ gazeX: 0.35 }), null, s).direction).toBe("left");
    expect(classifyFrame(frame({ yaw: -40 }), null, s).direction).toBe("right");
  });
  it("accepts eyes that compensate for a slight head turn", () => {
    expect(state({ yaw: 18, gazeX: -0.28 })).toBe("focused");
  });
  it("is relative to the calibrated pose", () => {
    const cal = { yaw: 30, pitch: 0, gazeX: 0, gazeY: 0, range: null, createdAt: 0 };
    expect(classifyFrame(frame({ yaw: 30 }), cal, s).state).toBe("focused");
  });
});

describe("smoothing and blinks", () => {
  it("needs the grace period before leaving focus", () => {
    const m = new StateSmoother();
    expect(m.push("looking_away", 1000, 1.5)).toBe("focused");
    expect(m.push("looking_away", 2400, 1.5)).toBe("focused");
    expect(m.push("looking_away", 2600, 1.5)).toBe("looking_away");
    m.push("focused", 3000, 1.5);
    expect(m.push("focused", 3600, 1.5)).toBe("focused");
  });
  it("counts a blink but not a long closure", () => {
    const b = new BlinkDetector();
    b.push(0.9, 0); b.push(0.1, 150);
    b.push(0.9, 1000); b.push(0.1, 4000);
    expect(b.count).toBe(1);
  });
});

describe("session accounting", () => {
  it("scores focused over eligible time and ignores pauses, breaks and blocked time", () => {
    const a = new SessionAccumulator("free", 0);
    a.add("focused", 6000, 6000);
    a.add("looking_away", 1000, 7000);
    a.add("no_face", 1000, 8000);
    a.add("paused", 50000, 58000);
    a.add("break", 5000, 63000);
    a.add("camera_blocked", 5000, 68000);
    a.add("focused", 2000, 70000);
    const r = a.record;
    expect(focusScore(r)).toBe(80);
    expect(r.distractionCount).toBe(1);
    expect(r.longestStreakMs).toBe(6000);
    expect(r.streakCount).toBe(2);
    expect(r.timeline.map((t) => t.state)).toEqual(["focused", "looking_away", "no_face", "paused", "break", "camera_blocked", "focused"]);
    expect(totals([r]).avgStreakMs).toBe(4000);
  });
  it("has no score without eligible time", () => expect(focusScore({ focusedMs: 0, distractedMs: 0 })).toBeNull());
});

describe("signals from landmarks", () => {
  const face = (over: Record<number, Partial<Point>>) => {
    const lm: Point[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    const base: Record<number, Partial<Point>> = {
      234: { x: 0.3 }, 454: { x: 0.7 }, 10: { y: 0.2 }, 152: { y: 0.8 },
      33: { x: 0.38 }, 133: { x: 0.45 }, 468: { x: 0.415 }, 362: { x: 0.55 }, 263: { x: 0.62 }, 473: { x: 0.585 },
    };
    for (const [k, v] of Object.entries({ ...base, ...over })) Object.assign(lm[+k], v);
    return extractSignals({ faceLandmarks: [lm] }, 640, 480, { brightness: 100, contrast: 30 });
  };
  it("reads a frontal face as zero", () => {
    const f = face({});
    expect(Math.abs(f.yaw) + Math.abs(f.pitch) + Math.abs(f.gazeX)).toBeLessThan(0.01);
  });
  it("is positive when the nose and irises move toward image right (user's left)", () => {
    expect(face({ 234: { x: 0.3, z: -0.1 }, 454: { x: 0.7, z: 0.1 } }).yaw).toBeGreaterThan(20);
    expect(face({ 468: { x: 0.435 }, 473: { x: 0.605 } }).gazeX).toBeGreaterThan(0.25);
  });
  it("is positive pitch when the chin comes toward the camera", () => {
    expect(face({ 152: { y: 0.8, z: -0.15 } }).pitch).toBeGreaterThan(15);
  });
});

describe("calibration, analytics, export, timer", () => {
  it("uses medians and requires enough samples", () => {
    expect(buildCalibration({ center: [frame()] })).toBeNull();
    const c = buildCalibration({ center: Array.from({ length: 12 }, (_, i) => frame({ yaw: i === 0 ? 90 : 4 })) });
    expect(c?.yaw).toBe(4);
    expect(c?.range).toBeNull();
  });
  it("groups by day and counts goal streaks", () => {
    const now = new Date(2026, 5, 10, 15).getTime();
    const mk = (daysAgo: number) => {
      const a = new SessionAccumulator("free", now - daysAgo * 86_400_000);
      a.add("focused", 60_000, now - daysAgo * 86_400_000 + 60_000);
      return a.record;
    };
    const list = [mk(2), mk(1), mk(0)];
    expect(dailyStats(list, 7, now).filter((d) => d.sessions).length).toBe(3);
    expect(goalStreak(list, 1, now)).toBe(3);
  });
  it("writes one CSV row per session", () => {
    const a = new SessionAccumulator("deep", 0);
    a.add("focused", 3000, 3000);
    const lines = toCsv([a.record]).split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("deep");
    expect(lines[1]).toContain("100.0");
  });
  it("times from the wall clock and gives a long break every fourth Pomodoro", () => {
    const t = { ...idleTimer("focus", DEFAULT_SETTINGS), status: "running" as const, endsAt: 10_000 };
    expect(remaining(t, 4000)).toBe(6000);
    expect(nextPhase("focus", 4)).toBe("longBreak");
    expect(nextPhase("focus", 1)).toBe("shortBreak");
  });
});
