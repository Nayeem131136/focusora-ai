import type { Metadata } from "next";
import { AchievementsView } from "@/components/achievements/AchievementsView";

export const metadata: Metadata = { title: "Achievements" };
export default function Page() {
  return <AchievementsView />;
}
