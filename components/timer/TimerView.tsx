"use client";
import Link from "next/link";
import { Pause, Play, RotateCcw, ScanFace } from "lucide-react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { useTimer } from "@/components/providers/Providers";
import { Card, PageHeader, Skeletons, Toggle } from "@/components/ui";
import { PHASES } from "@/lib/focus/timer";
import { updateSettings } from "@/lib/storage/store";
import { clock, cn } from "@/lib/utils/format";
import type { TimerPhase } from "@/types";

export function TimerView() {
  const ready = useHydrated();
  const s = useStore("settings");
  const { timer, left, start, pause, reset, select } = useTimer();
  if (!ready) return <Skeletons />;
  const info = PHASES[timer.phase];
  const done = 1 - left / timer.durationMs;
  const mode = timer.phase === "deep" ? "deep" : timer.phase === "custom" ? "custom" : "pomodoro";

  return (
    <>
      <PageHeader title="Focus timer" sub="Runs with or without the camera, and keeps time while you use other pages." />
      <div role="group" aria-label="Timer type" className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(PHASES) as TimerPhase[]).map((p) => (
          <button key={p} aria-pressed={timer.phase === p} disabled={timer.status !== "idle" && timer.phase !== p}
            className={cn("btn", timer.phase === p && "!border-accent text-accent")} onClick={() => timer.phase !== p && select(p)}>
            {PHASES[p].label} · {s[PHASES[p].setting] as number}m
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="flex flex-col items-center py-10 text-center">
          <div className="relative size-64 sm:size-72">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r="46" fill="none" stroke="var(--surface-2)" strokeWidth="3" />
              <circle cx="50" cy="50" r="46" fill="none" stroke={info.isBreak ? "var(--accent-2)" : "var(--accent)"} strokeWidth="3" strokeLinecap="round"
                strokeDasharray={289.03} strokeDashoffset={289.03 * (1 - done)} />
            </svg>
            <div className="absolute inset-0 grid place-content-center">
              <p role="timer" className="font-display text-6xl font-semibold tabular-nums">{clock(Math.ceil(left / 1000) * 1000)}</p>
              <p className="text-muted mt-1 text-sm font-semibold">{info.label}{timer.status === "paused" && " · paused"}</p>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {timer.status === "running"
              ? <button className="btn" onClick={pause}><Pause size={16} aria-hidden />Pause</button>
              : <button className="btn btn-primary" onClick={() => start()}><Play size={16} aria-hidden />{timer.status === "paused" ? "Resume" : "Start"}</button>}
            <button className="btn" onClick={reset} disabled={timer.status === "idle"}><RotateCcw size={16} aria-hidden />Stop</button>
            {!info.isBreak && <Link href={`/monitor?mode=${mode}`} className="btn"><ScanFace size={16} aria-hidden />Track with camera</Link>}
          </div>
          <p className="text-muted mt-5 text-sm">{timer.completedFocus} focus blocks completed in this cycle</p>
        </Card>
        <Card title="Durations (minutes)">
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(PHASES) as TimerPhase[]).map((p) => (
              <label key={p} className="text-sm font-semibold">
                {PHASES[p].label}
                <input type="number" min={1} max={240} className="field mt-1 w-full" defaultValue={s[PHASES[p].setting] as number}
                  onBlur={(e) => {
                    const v = Math.min(240, Math.max(1, Math.round(Number(e.target.value) || (s[PHASES[p].setting] as number))));
                    e.target.value = String(v);
                    updateSettings({ [PHASES[p].setting]: v });
                  }} />
              </label>
            ))}
          </div>
          <div className="border-line mt-4 border-t pt-2">
            <Toggle label="Start breaks automatically" checked={s.autoStartBreaks} onChange={(v) => updateSettings({ autoStartBreaks: v })} />
            <Toggle label="Pause tracking during breaks" hint="Break time is then left out of your score." checked={s.pauseTrackingOnBreak} onChange={(v) => updateSettings({ pauseTrackingOnBreak: v })} />
            <Toggle label="Sound when a timer ends" checked={s.soundEnabled} onChange={(v) => updateSettings({ soundEnabled: v })} />
          </div>
        </Card>
      </div>
    </>
  );
}
