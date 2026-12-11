import type { Settings, TimerPhase, TimerState } from "@/types";

export const PHASES: Record<TimerPhase, { label: string; setting: keyof Settings; isBreak: boolean }> = {
  focus: { label: "Pomodoro", setting: "focusMin", isBreak: false },
  shortBreak: { label: "Short break", setting: "shortBreakMin", isBreak: true },
  deep: { label: "Deep work", setting: "deepMin", isBreak: false },
  deepBreak: { label: "Recharge", setting: "deepBreakMin", isBreak: true },
  longBreak: { label: "Long break", setting: "longBreakMin", isBreak: true },
  custom: { label: "Custom", setting: "customMin", isBreak: false },
};

export const phaseMs = (p: TimerPhase, s: Settings) => (s[PHASES[p].setting] as number) * 60_000;

export const idleTimer = (phase: TimerPhase, s: Settings, completedFocus = 0): TimerState => ({
  phase, status: "idle", durationMs: phaseMs(phase, s), remainingMs: phaseMs(phase, s), endsAt: null, completedFocus,
});

export const remaining = (t: TimerState, now: number) =>
  t.status === "running" && t.endsAt !== null ? Math.max(0, t.endsAt - now) : t.remainingMs;

/** Every fourth completed Pomodoro earns the long break. */
export function nextPhase(phase: TimerPhase, completedFocus: number): TimerPhase {
  if (phase === "focus") return completedFocus > 0 && completedFocus % 4 === 0 ? "longBreak" : "shortBreak";
  if (phase === "deep") return "deepBreak";
  if (phase === "custom") return "shortBreak";
  return "focus";
}
