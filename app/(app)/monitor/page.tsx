import type { Metadata } from "next";
import { MonitorView } from "@/components/monitoring/MonitorView";

export const metadata: Metadata = { title: "Live tracking" };
export default function Page() {
  return <MonitorView />;
}
