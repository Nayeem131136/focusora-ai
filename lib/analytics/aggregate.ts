import type { SessionRecord } from "@/types";
import { eligibleMs, focusScore } from "@/lib/focus/session";
import { dayKey } from "@/lib/utils/format";

export interface Totals {
  sessions: number;
  focusedMs: number;
  distractedMs: number;
  distractionCount: number;
  longestStreakMs: number;
  avgStreakMs: number;
  avgDurationMs: number;
  blinkCount: number;
  blinkRate: number | null;
  score: number | null;
}

export function totals(list: SessionRecord[]): Totals {
  const sum = (f: (s: SessionRecord) => number) => list.reduce((a, s) => a + f(s), 0);
  const focusedMs = sum((s) => s.focusedMs);
  const distractedMs = sum((s) => s.distractedMs);
  const streaks = sum((s) => s.streakCount);
  const faceMs = sum((s) => s.faceMs);
  const blinks = sum((s) => s.blinkCount);
  return {
    sessions: list.length,
    focusedMs,
    distractedMs,
    distractionCount: sum((s) => s.distractionCount),
    longestStreakMs: list.reduce((a, s) => Math.max(a, s.longestStreakMs), 0),
    avgStreakMs: streaks ? sum((s) => s.streakTotalMs) / streaks : 0,
    avgDurationMs: list.length ? sum((s) => s.endedAt - s.startedAt) / list.length : 0,
    blinkCount: blinks,
    blinkRate: faceMs >= 60_000 ? blinks / (faceMs / 60_000) : null,
    score: focusScore({ focusedMs, distractedMs }),
  };
}

export interface DayStat extends Totals {
  key: string;
  label: string;
}

/** One entry per calendar day, oldest first, including empty days. */
export function dailyStats(list: SessionRecord[], days: number, now = Date.now()): DayStat[] {
  const by = new Map<string, SessionRecord[]>();
  for (const s of list) {
    const k = dayKey(s.startedAt);
    by.set(k, [...(by.get(k) ?? []), s]);
  }
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1 - i));
    const key = dayKey(d.getTime());
    return {
      key,
      label: d.toLocaleDateString(undefined, days > 7 ? { month: "short", day: "numeric" } : { weekday: "short" }),
      ...totals(by.get(key) ?? []),
    };
  });
}

/** Rolling seven-day weeks ending today. */
export function weeklyStats(list: SessionRecord[], weeks: number, now = Date.now()) {
  const days = dailyStats(list, weeks * 7, now);
  return Array.from({ length: weeks }, (_, w) => {
    const keys = new Set(days.slice(w * 7, w * 7 + 7).map((d) => d.key));
    const first = days[w * 7].key.slice(5).replace("-", "/");
    return { label: first, ...totals(list.filter((s) => keys.has(dayKey(s.startedAt)))) };
  });
}

const PERIODS = [
  { name: "Early morning (5–9)", from: 5, to: 9 },
  { name: "Late morning (9–12)", from: 9, to: 12 },
  { name: "Afternoon (12–17)", from: 12, to: 17 },
  { name: "Evening (17–21)", from: 17, to: 21 },
  { name: "Night (21–5)", from: 21, to: 29 },
];

/** Time-of-day buckets by session start; the best needs at least five tracked minutes. */
export function periodStats(list: SessionRecord[]) {
  const rows = PERIODS.map((p) => {
    const inside = list.filter((s) => {
      let h = new Date(s.startedAt).getHours();
      if (h < 5) h += 24;
      return h >= p.from && h < p.to;
    });
    return { name: p.name, ...totals(inside) };
  });
  const ranked = rows
    .filter((r) => eligibleMs(r) >= 5 * 60_000)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  return { rows, best: ranked[0] ?? null };
}

export const focusedOn = (list: SessionRecord[], key: string) =>
  list.filter((s) => dayKey(s.startedAt) === key).reduce((a, s) => a + s.focusedMs, 0);

/** Consecutive days meeting the goal, ending today (or yesterday if today is still in progress). */
export function goalStreak(list: SessionRecord[], goalMin: number, now = Date.now()) {
  const days = dailyStats(list, 90, now).reverse();
  const met = (d: DayStat) => d.focusedMs >= goalMin * 60_000;
  let i = met(days[0]) ? 0 : 1;
  let n = 0;
  while (i < days.length && met(days[i])) {
    n++;
    i++;
  }
  return n;
}

/** Totals per task name, ignoring case and untitled sessions. */
export function taskStats(list: SessionRecord[]) {
  const by = new Map<string, SessionRecord[]>();
  for (const s of list) {
    const name = s.task?.trim();
    if (name) by.set(name.toLowerCase(), [...(by.get(name.toLowerCase()) ?? []), s]);
  }
  return [...by.values()]
    .map((g) => ({ name: g.at(-1)!.task!.trim(), pickups: g.reduce((a, s) => a + (s.phonePickups ?? 0), 0), ...totals(g) }))
    .sort((a, b) => b.focusedMs - a.focusedMs);
}
