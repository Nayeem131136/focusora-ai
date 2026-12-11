"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Crosshair, Keyboard, Pause, Play, RotateCcw, ShieldCheck, Square, TriangleAlert } from "lucide-react";
import { useCamera } from "@/hooks/useCamera";
import { useFaceTracking } from "@/hooks/useFaceTracking";
import { useFocusTracking } from "@/hooks/useFocusTracking";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useHydrated, useStore } from "@/hooks/useStore";
import { useSessionGuard, useTimer, useToast } from "@/components/providers/Providers";
import { Card, Confirm, Dialog, PageHeader, Progress, Skeletons, Stat, StatePill } from "@/components/ui";
import { CalibrationOverlay } from "./CalibrationOverlay";
import { SessionReport } from "./SessionReport";
import { Timeline } from "./Timeline";
import { Troubleshooting } from "./Troubleshooting";
import { MiniWindowButton, useMiniWindow } from "./MiniWindow";
import { focusScore } from "@/lib/focus/session";
import { PHASES } from "@/lib/focus/timer";
import { read, updateSettings } from "@/lib/storage/store";
import { unlockAudio } from "@/lib/utils/alerts";
import { clock, duration, pct } from "@/lib/utils/format";
import { STATE_META } from "@/lib/utils/states";
import type { SessionRecord, SessionType, TimerPhase } from "@/types";

const MODES: Array<{ value: SessionType; label: string; phase: TimerPhase | null }> = [
  { value: "free", label: "Free session (no timer)", phase: null },
  { value: "pomodoro", label: "Pomodoro", phase: "focus" },
  { value: "deep", label: "Deep work", phase: "deep" },
  { value: "custom", label: "Custom timer", phase: "custom" },
];

export function MonitorView() {
  const ready = useHydrated();
  const settings = useStore("settings");
  const calibration = useStore("calibration");
  const toast = useToast();
  const timer = useTimer();
  const { setActive } = useSessionGuard();
  const camera = useCamera();
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const model = useFaceTracking(camera.videoRef, camera.status === "live", settings.phoneDetection);
  const focus = useFocusTracking(model.subscribe, model.setAnalysing, overlayRef, camera.videoRef);

  const [mode, setMode] = useState<SessionType>("free");
  const [starting, setStarting] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [report, setReport] = useState<SessionRecord | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [help, setHelp] = useState(false);
  const [task, setTask] = useState("");
  const sessions = useStore("sessions");
  const mini = useMiniWindow(useCallback(() => toast("Mini window could not open", "Your browser blocked it.", "warn"), [toast]));

  const running = focus.status !== "idle";
  const { live } = focus;
  const rec = live.record;

  const closeMini = mini.close;
  useEffect(() => {
    if (!running) closeMini();
  }, [running, closeMini]);

  useEffect(() => {
    setActive(running);
    return () => setActive(false);
  }, [running, setActive]);

  // Pick up a mode chosen on the timer page, or the phase of a timer already running.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("mode");
    const t = read("timer");
    const phase = t && t.status !== "idle" ? t.phase : null;
    const match = MODES.find((m) => m.value === wanted) ?? MODES.find((m) => m.phase === phase);
    if (match) setMode(match.value);
  }, []);

  const startTimerFor = useCallback(
    (m: SessionType) => {
      const phase = MODES.find((x) => x.value === m)!.phase;
      if (phase && !(timer.timer.status === "running" && timer.timer.phase === phase)) timer.start(phase);
    },
    [timer],
  );

  const beginTracking = useCallback(() => {
    focus.begin(mode, task);
    startTimerFor(mode);
  }, [focus, mode, task, startTimerFor]);

  const start = async () => {
    unlockAudio();
    setReport(null);
    setStarting(true);
    if (camera.status !== "live" && !(await camera.start(settings.cameraId))) setStarting(false);
  };

  // Once the camera and model are ready, calibrate on first use, then record.
  useEffect(() => {
    if (!starting || model.status !== "ready") return;
    setStarting(false);
    if (!read("calibration")) setCalibrating(true);
    else beginTracking();
  }, [starting, model.status, beginTracking]);

  const calibrationDone = useCallback(
    (saved: boolean) => {
      setCalibrating(false);
      if (saved) toast("Calibration saved", "Estimates are now relative to your position.", "success");
      if (focus.status === "idle") beginTracking();
      else focus.resume();
    },
    [focus, beginTracking, toast],
  );

  const pause = () => {
    focus.pause();
    timer.pause();
  };
  const resume = () => {
    focus.resume();
    if (timer.timer.status === "paused") timer.start();
  };
  const end = () => {
    if (focus.status === "idle") return;
    const done = focus.end();
    if (timer.timer.status !== "idle" && !PHASES[timer.timer.phase].isBreak) timer.reset();
    camera.stop();
    if (done) setReport(done);
    else toast("Session not saved", "Less than five seconds were tracked.");
  };
  const reset = () => {
    focus.discard();
    focus.begin(mode, task);
    const phase = MODES.find((x) => x.value === mode)!.phase;
    if (phase) timer.start(phase);
  };
  const stopCamera = () => {
    setStarting(false);
    camera.stop();
  };
  const recalibrate = () => {
    if (model.status !== "ready") return;
    focus.pause();
    setCalibrating(true);
  };

  // Optionally pause while the tab is hidden.
  const wasHidden = useRef(false);
  useEffect(() => {
    const onVisibility = () => {
      if (read("settings").trackInBackground) return;
      if (document.hidden && focus.status === "running") {
        wasHidden.current = true;
        pause();
      } else if (!document.hidden && wasHidden.current) {
        wasHidden.current = false;
        resume();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  });

  useShortcuts({
    space: () => (focus.status === "idle" ? void start() : focus.status === "running" ? pause() : resume()),
    e: end,
    r: () => running && setConfirmReset(true),
    c: recalibrate,
    o: () => updateSettings({ showOverlay: !read("settings").showOverlay }),
    "?": () => setHelp(true),
  });

  if (!ready) return <Skeletons />;

  const busy = camera.status === "requesting" || (camera.status === "live" && model.status === "loading");
  const shownState = focus.status === "paused" ? "paused" : live.onBreak && settings.pauseTrackingOnBreak ? "break" : live.state;
  const analysing = camera.status === "live" && model.status === "ready";
  const score = rec ? focusScore(rec) : null;
  const faceMin = rec ? rec.faceMs / 60_000 : 0;

  return (
    <>
      <PageHeader title="Live tracking" sub="Your video is processed on this device only.">
        <label className="flex items-center gap-2 text-sm">
          <span className="sr-only">Session type</span>
          <select className="field" value={mode} disabled={running} onChange={(e) => setMode(e.target.value as SessionType)}>
            {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
        <button className="btn" onClick={() => setHelp(true)}><Keyboard size={16} aria-hidden />Shortcuts</button>
      </PageHeader>

      <label className="mb-4 block text-sm font-semibold">
        What are you working on? <span className="text-muted font-normal">(optional)</span>
        <input className="field mt-1 block w-full max-w-md" list="tasks" maxLength={80} placeholder="e.g. Maths revision" value={task} disabled={running} onChange={(e) => setTask(e.target.value)} />
        <datalist id="tasks">{[...new Set(sessions.map((s) => s.task).filter(Boolean))].slice(-20).map((n) => <option key={n} value={n} />)}</datalist>
      </label>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <div className="border-line relative aspect-[4/3] overflow-hidden rounded-2xl border bg-black transition-shadow"
            style={analysing && running ? { boxShadow: `0 0 0 1px ${STATE_META[shownState].color}, 0 24px 60px -30px ${STATE_META[shownState].color}` } : undefined}>
            <video ref={camera.videoRef} muted playsInline aria-label="Live camera preview" className="absolute inset-0 size-full -scale-x-100 object-contain" />
            <canvas ref={overlayRef} aria-hidden className="absolute inset-0 size-full -scale-x-100 object-contain" />

            {camera.status !== "live" && (
              <div className="bg-surface absolute inset-0 grid place-items-center overflow-y-auto p-5 text-center">
                {camera.status === "error" && camera.error ? (
                  <div role="alert">
                    <TriangleAlert className="mx-auto text-amber-400" aria-hidden />
                    <p className="mt-3 font-semibold">{camera.error.title}</p>
                    <p className="text-muted mx-auto mt-1 max-w-sm text-sm">{camera.error.message}</p>
                    <button className="btn mt-4" onClick={start}>Try again</button>
                  </div>
                ) : camera.status === "requesting" ? (
                  <p className="text-muted text-sm" role="status">Waiting for camera permission. Choose Allow in the browser prompt.</p>
                ) : (
                  <div>
                    <ShieldCheck className="text-accent mx-auto" size={30} aria-hidden />
                    <p className="font-display mt-3 font-semibold">Camera is off</p>
                    <p className="text-muted mx-auto mt-1 max-w-sm text-sm">Starting asks your browser for camera access. Frames stay on this device and are never recorded.</p>
                    <button className="btn btn-primary mt-4" onClick={start}><Camera size={16} aria-hidden />Start focus session</button>
                  </div>
                )}
              </div>
            )}

            {camera.status === "live" && model.status === "loading" && (
              <div className="absolute inset-0 grid place-items-center bg-black/70" role="status">
                <div className="w-56 text-center text-sm text-white">
                  <div className="skeleton mb-3 h-2" />
                  {model.message || "Initialising AI…"}
                </div>
              </div>
            )}
            {model.status === "error" && camera.status === "live" && (
              <div className="absolute inset-0 grid place-items-center bg-black/80 p-5 text-center text-white" role="alert">
                <div>
                  <p className="font-semibold">AI tracking unavailable</p>
                  <p className="mt-1 text-sm opacity-80">{model.message}</p>
                  <div className="mt-4 flex justify-center gap-2">
                    <button className="btn btn-primary" onClick={model.retry}>Retry</button>
                    <button className="btn" onClick={stopCamera}>Turn camera off</button>
                  </div>
                  <p className="mt-3 text-xs opacity-70">The focus timer still works without the camera.</p>
                </div>
              </div>
            )}

            {analysing && (
              <>
                <div className="absolute top-3 left-3" aria-live="polite">
                  <span className="glass inline-block rounded-full p-0.5"><StatePill state={shownState} large /></span>
                </div>
                <div className="glass absolute top-3 right-3 rounded-lg px-2.5 py-1.5 text-xs font-semibold">
                  {live.faceCount ? "Face detected" : "No face"} · {Math.round(live.stability)}% stable
                </div>
                {(live.eyeBreak !== null || live.tooClose) && running && (
                  <div role="alert" className="glass absolute inset-x-3 top-16 rounded-lg px-3 py-2 text-center text-xs font-bold">
                    {live.eyeBreak !== null ? `Eye break: look far away for ${live.eyeBreak}s` : "Sit back a little: you are very close to the screen"}
                  </div>
                )}
                {live.faceCount > 1 && (
                  <div role="alert" className="absolute inset-x-3 bottom-3 rounded-lg bg-amber-400 px-3 py-2 text-center text-xs font-bold text-black">
                    Multiple faces ({live.faceCount}). Only the largest face is being tracked.
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {!running && <button className="btn btn-primary" disabled={busy || starting} onClick={start}><Play size={16} aria-hidden />{busy || starting ? "Starting…" : "Start"}</button>}
            {focus.status === "running" && <button className="btn" onClick={pause}><Pause size={16} aria-hidden />Pause</button>}
            {focus.status === "paused" && <button className="btn btn-primary" onClick={resume}><Play size={16} aria-hidden />Resume</button>}
            {running && <button className="btn btn-danger" onClick={end}><Square size={16} aria-hidden />End session</button>}
            {running && <button className="btn" onClick={() => setConfirmReset(true)}><RotateCcw size={16} aria-hidden />Reset</button>}
            {camera.status === "live" && !running && <button className="btn" onClick={stopCamera}>Turn camera off</button>}
            <button className="btn" disabled={!analysing} onClick={recalibrate}><Crosshair size={16} aria-hidden />Calibrate</button>
            {running && mini.supported && <MiniWindowButton open={mini.open} onClick={mini.toggle} />}
          </div>
          {!mini.supported && <p className="text-muted text-xs">The floating mini window needs desktop Chrome or Edge.</p>}
          {settings.phoneDetection && camera.status === "live" && model.phoneStatus !== "ready" && (
            <p role="status" className="text-muted text-xs">
              {model.phoneStatus === "error" ? "Phone detection could not load; face tracking still works." : "Loading phone detection…"}
            </p>
          )}

          {camera.devices.length > 1 && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">Camera</span>
              <select className="field max-w-full" value={camera.activeId} onChange={(e) => { updateSettings({ cameraId: e.target.value }); void camera.start(e.target.value); }}>
                {camera.devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
              </select>
            </label>
          )}

          <Card title="Status timeline"><Timeline segments={rec?.timeline ?? []} /></Card>
          <Troubleshooting />
        </div>

        <div className="min-w-0 space-y-4">
          <div className="card p-5 text-center">
            <p className="text-muted text-xs font-semibold">Session time</p>
            <p className="font-display text-5xl font-semibold tabular-nums">{clock(rec ? rec.endedAt - rec.startedAt : 0)}</p>
            {timer.timer.status !== "idle" && (
              <div className="mt-4 text-left">
                <div className="mb-1.5 flex justify-between text-xs font-semibold">
                  <span>{PHASES[timer.timer.phase].label}</span><span className="tabular-nums">{clock(timer.left)} left</span>
                </div>
                <Progress label="Timer progress" value={(1 - timer.left / timer.timer.durationMs) * 100} />
              </div>
            )}
            {timer.timer.status === "idle" && running && PHASES[timer.timer.phase].isBreak && (
              <button className="btn mt-3" onClick={() => timer.start()}>Start {PHASES[timer.timer.phase].label.toLowerCase()}</button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Focus (estimate)" value={pct(score)} color="var(--accent)" />
            <Stat label="Distraction" value={pct(score === null ? null : 100 - score)} />
            <Stat label="Focused time" value={duration(rec?.focusedMs ?? 0)} />
            <Stat label="Distracted time" value={duration(rec?.distractedMs ?? 0)} />
            <Stat label="Distractions" value={rec?.distractionCount ?? 0} />
            <Stat label="Phone pickups" value={settings.phoneDetection ? rec?.phonePickups ?? 0 : "Off"} />
            <Stat label="Current streak" value={clock(live.streakMs)} note={`Best ${clock(rec?.longestStreakMs ?? 0)}`} />
            <Stat label="Blinks (estimate)" value={rec?.blinkCount ?? 0} note={faceMin >= 1 ? `${(rec!.blinkCount / faceMin).toFixed(0)} per minute` : "Rate after 1 min"} />
            <Stat label="Estimated gaze" value={analysing && live.faceCount ? live.direction[0].toUpperCase() + live.direction.slice(1) : "—"}
              note={analysing && live.faceCount ? `Head ${Math.round(live.yaw)}° / ${Math.round(live.pitch)}°` : "Approximate"} />
          </div>
          <p className="text-muted text-xs">
            {STATE_META[shownState].hint}. Gaze is estimated from one webcam and is not your exact point of view on screen.{" "}
            {calibration ? "Calibrated." : "Not calibrated yet."} <Link href="/privacy" className="underline">Limitations</Link>
          </p>
        </div>
      </div>

      {running && mini.render(
        <div className="flex h-dvh flex-col items-center justify-center gap-2 p-3 text-center">
          <StatePill state={shownState} />
          <p className="font-display text-3xl font-semibold tabular-nums">{clock(rec ? rec.endedAt - rec.startedAt : 0)}</p>
          <p className="text-muted text-xs">
            {live.eyeBreak !== null ? `Eye break ${live.eyeBreak}s` : live.tooClose ? "Sit back a little" : `Focus ${pct(score)}`}
            {timer.timer.status !== "idle" && ` · ${clock(timer.left)} left`}
          </p>
          <button className="btn !min-h-8" onClick={focus.status === "paused" ? resume : pause}>{focus.status === "paused" ? "Resume" : "Pause"}</button>
        </div>,
      )}
      {calibrating && <CalibrationOverlay subscribe={model.subscribe} onDone={calibrationDone} />}
      <Dialog open={!!report} onClose={() => setReport(null)} title="Session report" wide>
        {report && <SessionReport session={report} />}
        <div className="mt-5 flex justify-end gap-2">
          <Link href="/history" className="btn">Open history</Link>
          <button className="btn btn-primary" onClick={() => setReport(null)}>Done</button>
        </div>
      </Dialog>
      <Confirm open={confirmReset} title="Reset this session?" body="The current statistics are discarded and counting starts from zero." confirmLabel="Reset" onConfirm={reset} onClose={() => setConfirmReset(false)} />
      <Dialog open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <dl className="space-y-2 text-sm">
          {[["Space", "Start, pause or resume"], ["E", "End session"], ["R", "Reset session"], ["C", "Calibrate"], ["O", "Show or hide landmarks"], ["?", "This list"]].map(([k, v]) => (
            <div key={k} className="flex justify-between"><dt>{v}</dt><dd><kbd className="bg-surface-2 border-line rounded border px-2 py-0.5">{k}</kbd></dd></div>
          ))}
        </dl>
        <button className="btn mt-5" onClick={() => setHelp(false)}>Close</button>
      </Dialog>
    </>
  );
}
