import type { SessionRecord } from "@/types";
import { focusScore } from "@/lib/focus/session";

const COLUMNS: Array<[string, (s: SessionRecord) => string | number]> = [
  ["session_id", (s) => s.id],
  ["type", (s) => s.type],
  ["task", (s) => s.task ?? ""],
  ["start_time", (s) => new Date(s.startedAt).toISOString()],
  ["end_time", (s) => new Date(s.endedAt).toISOString()],
  ["duration_seconds", (s) => Math.round((s.endedAt - s.startedAt) / 1000)],
  ["focused_seconds", (s) => Math.round(s.focusedMs / 1000)],
  ["distracted_seconds", (s) => Math.round(s.distractedMs / 1000)],
  ["paused_seconds", (s) => Math.round(s.pausedMs / 1000)],
  ["break_seconds", (s) => Math.round(s.breakMs / 1000)],
  ["untracked_seconds", (s) => Math.round(s.blockedMs / 1000)],
  ["focus_percentage_estimate", (s) => focusScore(s)?.toFixed(1) ?? ""],
  ["distraction_count", (s) => s.distractionCount],
  ["longest_streak_seconds", (s) => Math.round(s.longestStreakMs / 1000)],
  ["blink_count_estimate", (s) => s.blinkCount],
  ["phone_seconds", (s) => Math.round((s.breakdown.phone ?? 0) / 1000)],
  ["phone_pickups", (s) => s.phonePickups ?? 0],
];

const cell = (v: string | number) => {
  let s = String(v);
  // typed task names must not run as spreadsheet formulas
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (sessions: SessionRecord[]) =>
  [COLUMNS.map((c) => c[0]), ...sessions.map((s) => COLUMNS.map((c) => c[1](s)))]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");

export function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
