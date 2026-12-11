"use client";
import { Award, Lock } from "lucide-react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { PageHeader, Progress, Skeletons } from "@/components/ui";
import { achievements } from "@/lib/analytics/achievements";
import { cn } from "@/lib/utils/format";

export function AchievementsView() {
  const ready = useHydrated();
  const sessions = useStore("sessions");
  const { dailyGoalMin } = useStore("settings");
  if (!ready) return <Skeletons />;
  const list = achievements(sessions, dailyGoalMin);
  const earned = list.filter((a) => a.progress >= 1).length;
  return (
    <>
      <PageHeader title="Achievements" sub={`${earned} of ${list.length} earned, calculated from your saved sessions.`} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((a) => {
          const done = a.progress >= 1;
          return (
            <li key={a.id} className={cn("card rise p-5", done && "!border-accent")}>
              <div className="flex items-start gap-3">
                <div className={cn("bg-surface-2 rounded-xl p-2.5", done ? "text-accent" : "text-muted")}>{done ? <Award size={22} aria-hidden /> : <Lock size={22} aria-hidden />}</div>
                <div><h2 className="font-semibold">{a.title}</h2><p className="text-muted text-sm">{a.detail}</p></div>
              </div>
              <div className="mt-4"><Progress label={`${a.title} progress`} value={a.progress * 100} /></div>
              <p className="text-muted mt-1.5 text-xs">{done ? "Earned" : `${Math.floor(a.progress * 100)}%`}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}
