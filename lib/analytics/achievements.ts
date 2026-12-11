import type { SessionRecord } from "@/types";
import { eligibleMs, focusScore } from "@/lib/focus/session";
import { dailyStats } from "./aggregate";

export interface Achievement {
  id: string;
  title: string;
  detail: string;
  progress: number; // 0..1
}

export function achievements(list: SessionRecord[], goalMin: number): Achievement[] {
  const min = 60_000;
  const bestFocused = Math.max(0, ...list.map((s) => s.focusedMs));
  const longest = Math.max(0, ...list.map((s) => s.longestStreakMs));
  const total = list.reduce((a, s) => a + s.focusedMs, 0);
  // best run of consecutive goal days in the last year
  let run = 0, bestRun = 0;
  for (const d of dailyStats(list, 365)) {
    run = d.focusedMs >= goalMin * min ? run + 1 : 0;
    bestRun = Math.max(bestRun, run);
  }
  const sharp = Math.max(0, ...list.filter((s) => eligibleMs(s) >= 15 * min).map((s) => focusScore(s) ?? 0));
  const a = (id: string, title: string, detail: string, v: number, target: number): Achievement => ({
    id, title, detail, progress: Math.min(1, v / target),
  });
  return [
    a("first", "First Light", "Save your first tracked session", list.length, 1),
    a("p25", "Full Pomodoro", "25 focused minutes in one session", bestFocused, 25 * min),
    a("s10", "Locked In", "A 10-minute focus streak", longest, 10 * min),
    a("s25", "Deep Current", "A 25-minute focus streak", longest, 25 * min),
    a("sharp", "Sharp Eye", "90%+ score over at least 15 tracked minutes", sharp, 90),
    a("goal", "Goal Met", "Reach your daily focus goal", bestRun, 1),
    a("g3", "Three in a Row", "Meet the goal 3 days running", bestRun, 3),
    a("g7", "Full Week", "Meet the goal 7 days running", bestRun, 7),
    a("h5", "Five Hours", "5 hours of focused time in total", total, 300 * min),
    a("h25", "Twenty-Five Hours", "25 hours of focused time in total", total, 1500 * min),
    a("n10", "Regular", "Save 10 sessions", list.length, 10),
    a("n50", "Committed", "Save 50 sessions", list.length, 50),
  ];
}
