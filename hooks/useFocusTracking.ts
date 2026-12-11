"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Tick } from "./useFaceTracking";
import { BlinkDetector, classifyFrame, isTooClose, StateSmoother } from "@/lib/focus/classifier";
import { eligibleMs, SessionAccumulator } from "@/lib/focus/session";
import { deleteSession, read, saveSession } from "@/lib/storage/store";
import { focusedOn } from "@/lib/analytics/aggregate";
import { chime, desktopNotify } from "@/lib/utils/alerts";
import { PHASES } from "@/lib/focus/timer";
import { dayKey } from "@/lib/utils/format";
import { drawOverlay, drawPhones } from "@/lib/mediapipe/draw";
import { isDistracted, STATE_META } from "@/lib/utils/states";
import { useToast } from "@/components/providers/Providers";
import type { AttentionState, GazeDirection, SessionRecord, SessionType, TimelineState } from "@/types";

export type SessionStatus = "idle" | "running" | "paused";
export interface Live {
  state: AttentionState;
  direction: GazeDirection;
  faceCount: number;
  stability: number;
  streakMs: number;
  onBreak: boolean;
  record: SessionRecord | null;
  yaw: number;
  pitch: number;
  tooClose: boolean;
  /** seconds left in a 20-second eye break, or null */
  eyeBreak: number | null;
}

const EMPTY: Live = { state: "no_face", direction: "center", faceCount: 0, stability: 0, streakMs: 0, onBreak: false, record: null, yaw: 0, pitch: 0, tooClose: false, eyeBreak: null };

export function useFocusTracking(
  subscribe: (fn: (t: Tick) => void) => () => void,
  setAnalysing: (v: boolean) => void,
  overlayRef: React.RefObject<HTMLCanvasElement | null>,
  videoRef: React.RefObject<HTMLVideoElement | null>,
) {
  const toast = useToast();
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [live, setLive] = useState<Live>(EMPTY);

  const r = useRef({
    status: "idle" as SessionStatus,
    acc: null as SessionAccumulator | null,
    smoother: new StateSmoother(),
    blinks: new BlinkDetector(),
    last: 0,
    lastUi: 0,
    lastSave: 0,
    faces: [] as number[],
    direction: "center" as GazeDirection,
    faceCount: 0,
    yaw: 0,
    pitch: 0,
    alerted: false,
    turns: [] as number[],
    previous: "focused" as AttentionState,
    runningMs: 0,
    nextReminder: 1,
    goalAnnounced: false,
    screenMs: 0,
    awayMs: 0,
    eye: null as { left: number; deadline: number } | null,
    closeSince: null as number | null,
    tooClose: false,
  });

  const change = useCallback((s: SessionStatus) => {
    r.current.status = s;
    setStatus(s);
  }, []);

  const publish = useCallback((onBreak: boolean) => {
    const c = r.current;
    setLive({
      state: c.smoother.state,
      direction: c.direction,
      faceCount: c.faceCount,
      stability: c.faces.length ? (c.faces.reduce((a, b) => a + b, 0) / c.faces.length) * 100 : 0,
      streakMs: c.acc?.streakMs ?? 0,
      onBreak,
      record: c.acc ? { ...c.acc.record, timeline: c.acc.record.timeline.map((t) => ({ ...t })) } : null,
      yaw: c.yaw,
      pitch: c.pitch,
      tooClose: c.tooClose,
      eyeBreak: c.eye ? Math.ceil(c.eye.left / 1000) : null,
    });
  }, []);

  useEffect(
    () =>
      subscribe(({ now, signals, faces, phones }) => {
        const c = r.current;
        const settings = read("settings");
        const timer = read("timer");
        const onBreak = !!timer && timer.status !== "idle" && PHASES[timer.phase]?.isBreak === true;
        const resting = onBreak && settings.pauseTrackingOnBreak;
        setAnalysing(c.status !== "paused" && !resting);

        const canvas = overlayRef.current;
        const video = videoRef.current;
        if (canvas && video?.videoWidth) {
          if (canvas.width !== video.videoWidth) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          if (c.status === "paused" || resting || !settings.showOverlay) drawOverlay(canvas, [], "");
          else if (signals) {
            drawOverlay(canvas, faces, STATE_META[c.smoother.state].color);
            drawPhones(canvas, phones);
          }
        }

        if (signals) {
          const reading = classifyFrame(signals, read("calibration"), settings);
          c.smoother.push(reading.state, now, settings.graceSec);
          c.direction = reading.direction;
          c.faceCount = signals.faceCount;
          c.yaw = signals.yaw - (read("calibration")?.yaw ?? 0);
          c.pitch = signals.pitch - (read("calibration")?.pitch ?? 0);
          c.faces.push(signals.faceCount ? 1 : 0);
          if (c.faces.length > 60) c.faces.shift();
          c.last ||= now;

          // Sitting very close for several seconds raises a posture warning; it does not affect the score.
          const close = settings.closeAlerts && signals.faceCount > 0 && isTooClose(signals.faceSize, read("calibration"));
          if (!close) {
            c.closeSince = null;
            c.tooClose = false;
          } else if (c.closeSince === null) c.closeSince = now;
          else if (!c.tooClose && now - c.closeSince >= 8000 && c.status === "running") {
            c.tooClose = true;
            toast("You are very close to the screen", "Sit back a little and relax your shoulders.", "warn");
            if (settings.soundEnabled) chime("alert");
          }
        }

        const acc = c.acc;
        if (acc && c.status !== "idle") {
          const wall = Date.now();
          const idleState: TimelineState | null = c.status === "paused" ? "paused" : resting ? "break" : null;
          const dt = c.last ? now - c.last : 0;
          if (idleState) {
            c.screenMs = 0;
            c.eye = null;
            acc.add(idleState, dt, wall);
            c.last = now;
          } else if (signals) {
            // A long gap (sleep, throttled tab, stalled camera) is not attributed to focus or distraction.
            if (dt > 2000) acc.add("untracked", dt, wall);
            else {
              // Looking away during a suggested eye break is not counted against the score.
              const state = c.smoother.state;
              const resting = !!c.eye && isDistracted(state) && state !== "phone";
              acc.add(resting ? "break" : state, dt, wall, { face: signals.faceCount > 0, multiple: signals.faceCount > 1 });
              acc.record.blinkCount = c.blinks.push(signals.faceCount ? signals.closure : null, now);
              c.runningMs += dt;

              if (state === "focused") {
                c.screenMs += dt;
                c.awayMs = 0;
              } else if ((c.awayMs += dt) >= 20_000) c.screenMs = 0;
              if (!settings.eyeBreakEnabled) c.eye = null;
              else if (c.eye) {
                if (resting) c.eye.left -= dt;
                if (c.eye.left <= 0) {
                  c.eye = null;
                  c.screenMs = 0;
                  toast("Eye break done", "Back to it.", "success");
                  if (settings.soundEnabled) chime("done");
                } else if (now > c.eye.deadline) c.eye = null;
              } else if (c.screenMs >= settings.eyeBreakMin * 60_000) {
                c.eye = { left: 20_000, deadline: now + 60_000 };
                c.screenMs = 0;
                const body = "Look at something about 6 metres away for 20 seconds.";
                toast("Time for an eye break", body);
                if (settings.soundEnabled) chime("alert");
                if (settings.desktopNotifications) desktopNotify("Time for an eye break", body);
              }
            }
            c.last = now;

            const state = c.smoother.state;
            if (state === "focused") c.alerted = false;
            if (settings.alertsEnabled && !c.alerted && !c.eye && acc.distractedRunMs >= settings.alertSec * 1000) {
              c.alerted = true;
              toast("Attention check", `${STATE_META[state].label} for ${settings.alertSec} seconds.`, "warn");
              if (settings.soundEnabled) chime("alert");
              if (settings.desktopNotifications) desktopNotify("FOCUSORA AI", `${STATE_META[state].label} for a while.`);
            }
            if (settings.postureAlerts && state === "head_turned" && c.previous !== "head_turned") {
              c.turns = [...c.turns.filter((t) => now - t < 300_000), now];
              if (c.turns.length >= 4) {
                c.turns = [];
                toast("Posture check", "You have turned away several times in the last five minutes.", "warn");
              }
            }
            c.previous = state;
            if (settings.reminderEveryMin > 0 && c.runningMs >= c.nextReminder * settings.reminderEveryMin * 60_000) {
              c.nextReminder = Math.floor(c.runningMs / (settings.reminderEveryMin * 60_000)) + 1;
              toast("Focus reminder", "Still on the task you set out to do?");
              if (settings.soundEnabled) chime("alert");
            }
          }

          if (now - c.lastSave > 5000 && eligibleMs(acc.record) >= 5000) {
            c.lastSave = now;
            saveSession(acc.record);
            const today = focusedOn(read("sessions"), dayKey(wall));
            if (!c.goalAnnounced && today >= settings.dailyGoalMin * 60_000) {
              c.goalAnnounced = true;
              toast("Daily goal reached", `${settings.dailyGoalMin} focused minutes today.`, "success");
            }
          }
        }

        if (now - c.lastUi > 250) {
          c.lastUi = now;
          publish(onBreak);
        }
      }),
    [subscribe, setAnalysing, overlayRef, videoRef, toast, publish],
  );

  const begin = useCallback(
    (type: SessionType, task = "") => {
      const c = r.current;
      c.acc = new SessionAccumulator(type);
      if (task.trim()) c.acc.record.task = task.trim().slice(0, 80);
      Object.assign(c, { screenMs: 0, awayMs: 0, eye: null });
      c.blinks.reset();
      c.smoother.reset();
      Object.assign(c, { last: 0, lastSave: 0, alerted: false, turns: [], runningMs: 0, nextReminder: 1 });
      c.goalAnnounced = focusedOn(read("sessions"), dayKey(Date.now())) >= read("settings").dailyGoalMin * 60_000;
      change("running");
    },
    [change],
  );

  const pause = useCallback(() => r.current.status === "running" && change("paused"), [change]);
  const resume = useCallback(() => {
    if (r.current.status !== "paused") return;
    r.current.smoother.reset();
    change("running");
  }, [change]);

  /** Saves and returns the record, or null if too little was tracked to be worth keeping. */
  const end = useCallback((): SessionRecord | null => {
    const c = r.current;
    const rec = c.acc?.record ?? null;
    c.acc = null;
    change("idle");
    publish(false);
    if (!rec || eligibleMs(rec) < 5000) {
      if (rec) deleteSession(rec.id);
      return null;
    }
    saveSession(rec);
    return rec;
  }, [change, publish]);

  const discard = useCallback(() => {
    const c = r.current;
    if (c.acc) deleteSession(c.acc.record.id);
    c.acc = null;
    change("idle");
    publish(false);
  }, [change, publish]);

  // Save whatever exists if the page is closed or the user navigates away.
  useEffect(() => {
    const flush = () => {
      const rec = r.current.acc?.record;
      if (rec && eligibleMs(rec) >= 5000) saveSession(rec);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  return { status, live, begin, pause, resume, end, discard };
}
