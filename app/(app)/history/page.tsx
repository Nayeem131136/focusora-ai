import type { Metadata } from "next";
import { HistoryView } from "@/components/history/HistoryView";

export const metadata: Metadata = { title: "Session history" };
export default function Page() {
  return <HistoryView />;
}
