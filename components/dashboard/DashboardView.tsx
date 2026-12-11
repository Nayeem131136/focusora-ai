"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, Crosshair, History, Play, Timer } from "lucide-react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { Card, Dialog, EmptyState, PageHeader, Progress, Ring, Skeletons, Stat } from "@/components/ui";
import { TYPE_LABEL } from "@/components/monitoring/SessionReport";
import { dailyStats, goalStreak, totals } from "@/lib/analytics/aggregate";
import { overallInsights } from "@/lib/analytics/insights";
import { focusScore } from "@/lib/focus/session";
import { write } from "@/lib/storage/store";
import { dateTime, dayKey, duration, pct } from "@/lib/utils/format";

const ONBOARD = [
  [Camera, "Your camera, your device", "FOCUSORA asks for the camera only when you press Start. Video is analysed here and never uploaded or recorded."],
  [Crosshair, "Calibrate once", "Before your first session you can look at a few dots so estimates match your screen and sitting position."],
  [Timer, "Read the estimate sensibly", "The score reflects whether your face and eyes pointed at the screen. It cannot know what you were thinking about."],
] as const;

export function DashboardView() {
  const ready = useHydrated();
  const sessions = useStore("sessions");
  const settings = useStore("settings");
  const onboarded = useStore("onboarded");
  const [now, setNow] = useState(() => Date.now());
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!ready) return <Skeletons />;

  const today = totals(sessions.filter((s) => dayKey(s.startedAt) === dayKey(now)));
  const week = dailyStats(sessions, 7, now);
  const goalMs = settings.dailyGoalMin * 60_000;
  const hour = new Date(now).getHours();
  const [Icon, title, body] = ONBOARD[step];
  const insights = overallInsights(sessions);
  const last = sessions.at(-1);

  return (
    <>
      <PageHeader title={hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}
        sub={new Date(now).toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}>
        <Link href="/monitor" className="btn btn-primary"><Play size={16} aria-hidden />Start focus session</Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
        <Card title="Today" className="flex flex-col">
          <div className="flex flex-col items-center">
            <Ring value={today.score} label="focus estimate" size={170} />
            <div className="mt-5 w-full">
              <div className="mb-2 flex justify-between text-sm">
                <span className="font-semibold">Daily goal</span>
                <span className="text-muted">{duration(today.focusedMs)} of {duration(goalMs)}</span>
              </div>
              <Progress label="Daily goal" value={(today.focusedMs / goalMs) * 100} />
              <p className="text-muted mt-2 text-xs">
                {today.focusedMs >= goalMs ? "Goal complete for today." : `${duration(goalMs - today.focusedMs)} to go.`} Goal streak: {goalStreak(sessions, settings.dailyGoalMin, now)} days.
              </p>
            </div>
          </div>
        </Card>
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <Stat label="Current status" value="Camera off" note="Live status appears on the tracking page" />
          <Stat label="Last session score" value={pct(last ? focusScore(last) : null)} color="var(--accent)" note={last ? dateTime(last.startedAt) : "No sessions yet"} />
          <Stat label="Focused today" value={duration(today.focusedMs)} />
          <Stat label="Distracted today" value={duration(today.distractedMs)} note={`${today.distractionCount} distractions`} />
          <Card title="Last 7 days" className="sm:col-span-2">
            <div className="flex h-28 items-end gap-2">
              {week.map((d) => {
                const max = Math.max(goalMs, ...week.map((x) => x.focusedMs));
                return (
                  <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${duration(d.focusedMs)} focused`}>
                    <div className="bg-accent w-full max-w-8 rounded-t" style={{ height: `${(d.focusedMs / max) * 100}%`, minHeight: d.focusedMs ? 3 : 0 }} />
                    <span className="text-muted text-[10px]">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Recent sessions" action={<Link href="/history" className="text-accent text-xs font-bold">View all</Link>}>
          {sessions.length ? (
            <ul>
              {sessions.slice(-5).reverse().map((s) => (
                <li key={s.id} className="border-line flex items-center justify-between gap-3 border-b py-3 text-sm last:border-0">
                  <div><p className="font-semibold">{TYPE_LABEL[s.type]}</p><p className="text-muted text-xs">{dateTime(s.startedAt)}</p></div>
                  <div className="text-right"><p className="font-semibold">{pct(focusScore(s))}</p><p className="text-muted text-xs">{duration(s.endedAt - s.startedAt)}</p></div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={History} title="No sessions yet" body="Your first tracked session will show up here.">
              <Link href="/monitor" className="btn">Start tracking</Link>
            </EmptyState>
          )}
        </Card>
        <Card title="Productivity summary">
          {insights.length
            ? <ul className="text-muted list-disc space-y-2 pl-4 text-sm">{insights.map((i) => <li key={i}>{i}</li>)}</ul>
            : <p className="text-muted text-sm">Observations appear after you record a session. They are based only on your own tracking data.</p>}
        </Card>
      </div>

      <Dialog open={!onboarded} onClose={() => write("onboarded", true)} title="Welcome to FOCUSORA AI">
        <Icon className="text-accent" size={28} aria-hidden />
        <h3 className="mt-3 font-semibold">{title}</h3>
        <p className="text-muted mt-1 min-h-16 text-sm">{body}</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-muted text-xs">{step + 1} of 3</span>
          <div className="flex gap-2">
            <button className="btn" onClick={() => write("onboarded", true)}>Skip</button>
            <button className="btn btn-primary" onClick={() => (step < 2 ? setStep(step + 1) : write("onboarded", true))}>{step < 2 ? "Next" : "Get started"}</button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
