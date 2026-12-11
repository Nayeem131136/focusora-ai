import type { Metadata } from "next";
import { TimerView } from "@/components/timer/TimerView";

export const metadata: Metadata = { title: "Focus timer" };
export default function Page() {
  return <TimerView />;
}
