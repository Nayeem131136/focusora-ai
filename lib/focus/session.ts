import type { SessionRecord, SessionType, TimelineState } from "@/types";
import { isDistracted } from "@/lib/utils/states";

const MAX_SEGMENTS = 600;

export function newSession(type: SessionType, now: number): SessionRecord {
  return {
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    type, startedAt: now, endedAt: now,
    focusedMs: 0, distractedMs: 0, blockedMs: 0, pausedMs: 0, breakMs: 0,
    breakdown: { looking_away: 0, head_turned: 0, eyes_closed: 0, no_face: 0, phone: 0 },
    phonePickups: 0,
    distractionCount: 0, longestStreakMs: 0, streakCount: 0, streakTotalMs: 0,
    blinkCount: 0, faceMs: 0, multipleFacesMs: 0, timeline: [],
  };
}

/** Accumulates time into a session record. All score arithmetic lives here and in `focusScore`. */
export class SessionAccumulator {
  record: SessionRecord;
  streakMs = 0;
  distractedRunMs = 0;
  private wasDistracted = false;
  private onPhone = false;

  constructor(type: SessionType, now = Date.now()) {
    this.record = newSession(type, now);
  }

  add(state: TimelineState, ms: number, now: number, extra: { face?: boolean; multiple?: boolean } = {}) {
    if (ms <= 0) return;
    const r = this.record;
    r.endedAt = now;
    if (extra.face) r.faceMs += ms;
    if (extra.multiple) r.multipleFacesMs += ms;
    if (state === "phone" && !this.onPhone) r.phonePickups = (r.phonePickups ?? 0) + 1;
    this.onPhone = state === "phone";

    if (state === "focused") {
      r.focusedMs += ms;
      if (this.streakMs === 0) r.streakCount++;
      this.streakMs += ms;
      r.streakTotalMs += ms;
      r.longestStreakMs = Math.max(r.longestStreakMs, this.streakMs);
      this.distractedRunMs = 0;
      this.wasDistracted = false;
    } else if (isDistracted(state)) {
      r.distractedMs += ms;
      r.breakdown[state as keyof SessionRecord["breakdown"]] += ms;
      if (!this.wasDistracted) r.distractionCount++;
      this.wasDistracted = true;
      this.distractedRunMs += ms;
      this.streakMs = 0;
    } else {
      if (state === "paused") r.pausedMs += ms;
      else if (state === "break") r.breakMs += ms;
      else r.blockedMs += ms;
      this.streakMs = 0;
      this.distractedRunMs = 0;
      this.wasDistracted = false;
    }
    this.pushSegment(state, now - r.startedAt - ms, now - r.startedAt);
  }

  private pushSegment(state: TimelineState, from: number, to: number) {
    const tl = this.record.timeline;
    const last = tl[tl.length - 1];
    if (last && last.state === state && from - last.to < 1500) last.to = to;
    else tl.push({ state, from: Math.max(0, from), to });
    // Keep storage bounded: fold the shortest segment into its predecessor.
    if (tl.length > MAX_SEGMENTS) {
      let idx = 1;
      for (let i = 2; i < tl.length - 1; i++) if (tl[i].to - tl[i].from < tl[idx].to - tl[idx].from) idx = i;
      tl[idx - 1].to = tl[idx].to;
      tl.splice(idx, 1);
    }
  }
}

export const eligibleMs = (r: Pick<SessionRecord, "focusedMs" | "distractedMs">) => r.focusedMs + r.distractedMs;

/** Focused / eligible x 100. Calibration, loading, pauses, breaks and unobservable time are not eligible. */
export function focusScore(r: Pick<SessionRecord, "focusedMs" | "distractedMs">): number | null {
  const e = eligibleMs(r);
  return e > 0 ? (r.focusedMs / e) * 100 : null;
}
