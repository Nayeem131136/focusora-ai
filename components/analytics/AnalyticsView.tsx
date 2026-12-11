"use client";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReactElement } from "react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { Card, EmptyState, PageHeader, Skeletons, Stat } from "@/components/ui";
import { dailyStats, periodStats, taskStats, totals, weeklyStats } from "@/lib/analytics/aggregate";
import { overallInsights } from "@/lib/analytics/insights";
import { focusScore } from "@/lib/focus/session";
import { dateTime, duration, pct } from "@/lib/utils/format";

const FOCUS = "#34d399", AWAY = "#f87171";
const min = (ms: number) => Math.round(ms / 6000) / 10;
const axis = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = { contentStyle: { background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 10, fontSize: 12 }, labelStyle: { color: "var(--fg)" }, itemStyle: { color: "var(--fg)" }, cursor: { fill: "var(--surface-2)", opacity: 0.5 } };

function Chart({ title, children, label }: { title: string; label: string; children: ReactElement }) {
  return (
    <Card title={title}>
      <div className="h-60" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </Card>
  );
}
const grid = <CartesianGrid stroke="var(--line)" vertical={false} />;

export function AnalyticsView() {
  const ready = useHydrated();
  const sessions = useStore("sessions");
  if (!ready) return <Skeletons />;
  if (!sessions.length)
    return (
      <>
        <PageHeader title="Analytics" />
        <Card><EmptyState icon={BarChart3} title="Nothing to chart yet" body="Charts are built only from your own sessions. Record one to see them."><Link href="/monitor" className="btn btn-primary">Start tracking</Link></EmptyState></Card>
      </>
    );

  const t = totals(sessions);
  const days = dailyStats(sessions, 14);
  const today = days.at(-1)!;
  const daily = days.map((d) => ({ label: d.label, Focused: min(d.focusedMs), Distracted: min(d.distractedMs), Score: d.score === null ? null : Math.round(d.score) }));
  const weekly = weeklyStats(sessions, 8).map((w) => ({ label: w.label, "Focused minutes": min(w.focusedMs) }));
  const recent = sessions.slice(-20).map((s, i) => ({
    label: `${i + 1}`, when: dateTime(s.startedAt), "Duration (min)": min(s.endedAt - s.startedAt),
    "Longest streak (min)": min(s.longestStreakMs), Score: focusScore(s) === null ? null : Math.round(focusScore(s)!),
  }));
  const pie = [{ name: "Focused", value: min(t.focusedMs), color: FOCUS }, { name: "Distracted", value: min(t.distractedMs), color: AWAY }];
  const periods = periodStats(sessions);
  const last = sessions.at(-1)!;
  const before = totals(sessions.slice(0, -1));
  const delta = (a: number | null, b: number | null) => (a === null || b === null ? "—" : `${a - b >= 0 ? "+" : ""}${Math.round(a - b)}`);

  return (
    <>
      <PageHeader title="Analytics" sub={`Built from ${sessions.length} recorded session${sessions.length > 1 ? "s" : ""}. Scores are estimates.`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Today's focus score" value={pct(today.score)} color="var(--accent)" />
        <Stat label="Overall focus score" value={pct(t.score)} />
        <Stat label="Total focused" value={duration(t.focusedMs)} />
        <Stat label="Total distracted" value={duration(t.distractedMs)} />
        <Stat label="Distractions" value={t.distractionCount} />
        <Stat label="Longest streak" value={duration(t.longestStreakMs)} note={`Average ${duration(t.avgStreakMs)}`} />
        <Stat label="Average session" value={duration(t.avgDurationMs)} />
        <Stat label="Best period" value={<span className="text-base">{periods.best?.name ?? "Not enough data"}</span>} note={periods.best ? `${pct(periods.best.score)} estimated focus` : "Needs 5 tracked minutes"} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Chart title="Daily focus, last 14 days (minutes)" label="Focused and distracted minutes per day">
          <BarChart data={daily}>{grid}<XAxis dataKey="label" {...axis} /><YAxis {...axis} width={32} /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Focused" stackId="a" fill={FOCUS} /><Bar dataKey="Distracted" stackId="a" fill={AWAY} radius={[4, 4, 0, 0]} /></BarChart>
        </Chart>
        <Chart title="Daily focus score (%)" label="Focus score per day">
          <LineChart data={daily}>{grid}<XAxis dataKey="label" {...axis} /><YAxis domain={[0, 100]} {...axis} width={32} /><Tooltip {...tip} />
            <Line dataKey="Score" stroke="var(--accent)" strokeWidth={2} connectNulls dot={{ r: 3 }} isAnimationActive={false} /></LineChart>
        </Chart>
        <Chart title="Weekly trend (focused minutes)" label="Focused minutes per week for eight weeks">
          <BarChart data={weekly}>{grid}<XAxis dataKey="label" {...axis} /><YAxis {...axis} width={32} /><Tooltip {...tip} /><Bar dataKey="Focused minutes" fill="var(--accent-2)" radius={[4, 4, 0, 0]} /></BarChart>
        </Chart>
        <Chart title="Focus versus distraction (minutes)" label="Share of focused and distracted time">
          <PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none" isAnimationActive={false}>{pie.map((p) => <Cell key={p.name} fill={p.color} />)}</Pie>
            <Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart>
        </Chart>
        <Chart title="Session duration (last 20)" label="Duration of recent sessions">
          <BarChart data={recent}>{grid}<XAxis dataKey="label" {...axis} /><YAxis {...axis} width={32} /><Tooltip {...tip} labelFormatter={(_, p) => p?.[0]?.payload.when} /><Bar dataKey="Duration (min)" fill="var(--accent)" radius={[4, 4, 0, 0]} /></BarChart>
        </Chart>
        <Chart title="Focus streak history (last 20)" label="Longest focus streak in each recent session">
          <LineChart data={recent}>{grid}<XAxis dataKey="label" {...axis} /><YAxis {...axis} width={32} /><Tooltip {...tip} labelFormatter={(_, p) => p?.[0]?.payload.when} />
            <Line dataKey="Longest streak (min)" stroke="var(--accent-2)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} /></LineChart>
        </Chart>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Latest session compared with your earlier average">
          {before.sessions ? (
            <table className="w-full text-sm">
              <thead className="text-muted text-left text-xs"><tr><th className="py-1">Measure</th><th>Latest</th><th>Earlier</th><th>Change</th></tr></thead>
              <tbody>
                <tr className="border-line border-t"><td className="py-2">Score</td><td>{pct(focusScore(last))}</td><td>{pct(before.score)}</td><td>{delta(focusScore(last), before.score)} pts</td></tr>
                <tr className="border-line border-t"><td className="py-2">Duration</td><td>{duration(last.endedAt - last.startedAt)}</td><td>{duration(before.avgDurationMs)}</td><td>{delta((last.endedAt - last.startedAt) / 60000, before.avgDurationMs / 60000)} min</td></tr>
                <tr className="border-line border-t"><td className="py-2">Distractions</td><td>{last.distractionCount}</td><td>{(before.distractionCount / before.sessions).toFixed(1)}</td><td>{delta(last.distractionCount, before.distractionCount / before.sessions)}</td></tr>
              </tbody>
            </table>
          ) : <p className="text-muted text-sm">Record a second session to compare.</p>}
        </Card>
        <Card title="Observations"><ul className="text-muted list-disc space-y-2 pl-4 text-sm">{overallInsights(sessions).map((i) => <li key={i}>{i}</li>)}</ul></Card>
      </div>
      <Card title="Focus by task" className="mt-4">
        {taskStats(sessions).length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm">
              <thead className="text-muted text-left text-xs"><tr>{["Task", "Sessions", "Focused", "Phone pickups", "Score"].map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
              <tbody>
                {taskStats(sessions).map((k) => (
                  <tr key={k.name} className="border-line border-t"><td className="max-w-48 truncate py-2">{k.name}</td><td>{k.sessions}</td><td>{duration(k.focusedMs)}</td><td>{k.pickups}</td><td>{pct(k.score)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-muted text-sm">Name what you are working on before a session to compare tasks here.</p>}
      </Card>
      <Card title="Daily productivity" className="mt-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="text-muted text-left text-xs"><tr>{["Day", "Sessions", "Focused", "Distracted", "Distractions", "Score"].map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
            <tbody>
              {days.filter((d) => d.sessions).reverse().map((d) => (
                <tr key={d.key} className="border-line border-t"><td className="py-2">{d.key}</td><td>{d.sessions}</td><td>{duration(d.focusedMs)}</td><td>{duration(d.distractedMs)}</td><td>{d.distractionCount}</td><td>{pct(d.score)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
