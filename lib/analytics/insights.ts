import type { SessionRecord } from "@/types";
import { eligibleMs, focusScore } from "@/lib/focus/session";
import { STATE_META } from "@/lib/utils/states";
import { clock, duration } from "@/lib/utils/format";
import { periodStats, totals } from "./aggregate";

/** Deterministic, rule-based observations about a single session. No inference about mental state. */
export function sessionReport(s: SessionRecord) {
  const productive = s.timeline
    .filter((t) => t.state === "focused" && t.to - t.from >= 30_000)
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, 3)
    .map((t) => `${clock(t.from)}–${clock(t.to)} (${duration(t.to - t.from)})`);

  const reasons = Object.entries(s.breakdown)
    .filter(([, ms]) => ms > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, ms]) => ({ label: STATE_META[k as keyof SessionRecord["breakdown"]].label, ms }));

  const tips: string[] = [];
  const score = focusScore(s);
  const mins = eligibleMs(s) / 60_000;
  if (score === null || mins < 1) tips.push("Less than a minute was tracked, so there is not enough data for suggestions yet.");
  else {
    const share = (ms: number) => ms / eligibleMs(s);
    if (share(s.breakdown.phone) > 0.05)
      tips.push("A phone was in view for a noticeable part of the session. Try leaving it in another room.");
    if (share(s.breakdown.no_face) > 0.15)
      tips.push("You were out of frame for a large part of the session. Pause the session when you step away, or reframe the camera.");
    if (share(s.breakdown.head_turned) > 0.1)
      tips.push("Your head was often turned away. If you use a second monitor, run calibration while facing your main working position.");
    if (share(s.breakdown.looking_away) > 0.1)
      tips.push("Estimated gaze left the screen often. If you read paper notes, enable “Looking down counts as focused”.");
    if (share(s.breakdown.eyes_closed) > 0.05)
      tips.push("Eyes were closed for longer stretches at times. A short break may be worth scheduling.");
    if (s.distractionCount / mins > 1)
      tips.push("Interruptions were frequent (more than one a minute). Silencing notifications may help.");
    if (mins >= 40 && s.breakMs === 0) tips.push("You tracked over 40 minutes without a break. Try Pomodoro mode to build breaks in.");
    if (s.longestStreakMs >= 10 * 60_000) tips.push(`Your best uninterrupted stretch was ${duration(s.longestStreakMs)}. Plan demanding work in blocks of about that length.`);
    if (!tips.length)
      tips.push(score >= 85 ? "Tracking was steady throughout. Keep the same setup." : "Try shorter focus blocks and compare the score across a few sessions.");
  }
  return { productive, reasons, tips };
}

export function overallInsights(list: SessionRecord[]) {
  if (!list.length) return [];
  const out: string[] = [];
  const t = totals(list);
  const best = periodStats(list).best;
  if (best) out.push(`Highest estimated focus so far: ${best.name.toLowerCase()}, at ${Math.round(best.score ?? 0)}%.`);
  if (list.length >= 4) {
    const recent = totals(list.slice(-3)).score;
    const before = totals(list.slice(0, -3)).score;
    if (recent !== null && before !== null) {
      const d = Math.round(recent - before);
      out.push(
        Math.abs(d) < 3
          ? "Your last three sessions are in line with your earlier average."
          : `Your last three sessions average ${Math.abs(d)} points ${d > 0 ? "above" : "below"} your earlier sessions.`,
      );
    }
  }
  if (t.avgStreakMs > 0) out.push(`A focused stretch lasts ${duration(t.avgStreakMs)} on average; your longest is ${duration(t.longestStreakMs)}.`);
  const sum = (k: keyof SessionRecord["breakdown"]) => list.reduce((a, s) => a + s.breakdown[k], 0);
  const top = (["looking_away", "head_turned", "eyes_closed", "no_face", "phone"] as const).map((k) => [k, sum(k)] as const).sort((a, b) => b[1] - a[1])[0];
  if (top[1] > 0) out.push(`The most common cause of distracted time is “${STATE_META[top[0]].label.toLowerCase()}” (${duration(top[1])}).`);
  return out;
}
