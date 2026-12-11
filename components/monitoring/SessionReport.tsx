"use client";
import { Stat } from "@/components/ui";
import { Timeline } from "./Timeline";
import { sessionReport } from "@/lib/analytics/insights";
import { focusScore } from "@/lib/focus/session";
import { dateTime, duration, pct } from "@/lib/utils/format";
import type { SessionRecord } from "@/types";

export const TYPE_LABEL = { free: "Free session", pomodoro: "Pomodoro", deep: "Deep work", custom: "Custom timer" } as const;

export function SessionReport({ session: s }: { session: SessionRecord }) {
  const { productive, reasons, tips } = sessionReport(s);
  const score = focusScore(s);
  const faceMin = s.faceMs / 60_000;
  return (
    <div className="space-y-5">
      <p className="text-muted text-sm">{s.task && <strong className="text-fg">{s.task} · </strong>}{TYPE_LABEL[s.type]} · {dateTime(s.startedAt)} to {new Date(s.endedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Focus score (estimate)" value={pct(score)} color="var(--accent)" />
        <Stat label="Distracted share" value={pct(score === null ? null : 100 - score)} />
        <Stat label="Duration" value={duration(s.endedAt - s.startedAt)} />
        <Stat label="Focused" value={duration(s.focusedMs)} />
        <Stat label="Distracted" value={duration(s.distractedMs)} />
        <Stat label="Distractions" value={s.distractionCount} />
        <Stat label="Phone pickups" value={s.phonePickups ?? 0} note={s.breakdown.phone > 0 ? `${duration(s.breakdown.phone)} in view` : undefined} />
        <Stat label="Longest streak" value={duration(s.longestStreakMs)} />
        <Stat label="Blinks (estimate)" value={s.blinkCount} note={faceMin >= 1 ? `${(s.blinkCount / faceMin).toFixed(0)} per minute` : "Rate needs 1 min"} />
        <Stat label="Paused / break" value={duration(s.pausedMs + s.breakMs)} note={s.blockedMs > 1000 ? `${duration(s.blockedMs)} untracked` : undefined} />
      </div>
      <Timeline segments={s.timeline} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Most productive periods</h3>
          <ul className="text-muted mt-2 space-y-1 text-sm">
            {productive.length ? productive.map((p) => <li key={p}>{p}</li>) : <li>No focused stretch of 30 seconds or more.</li>}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Distraction pattern</h3>
          <ul className="text-muted mt-2 space-y-1 text-sm">
            {reasons.length ? reasons.map((r) => <li key={r.label} className="flex justify-between"><span>{r.label}</span><span>{duration(r.ms)}</span></li>) : <li>None recorded.</li>}
          </ul>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Suggestions</h3>
        <ul className="text-muted mt-2 list-disc space-y-1 pl-5 text-sm">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
      <p className="text-muted text-xs">Estimated from webcam observations. Not a measure of concentration.</p>
    </div>
  );
}
