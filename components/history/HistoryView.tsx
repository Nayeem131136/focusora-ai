"use client";
import Link from "next/link";
import { useState } from "react";
import { Download, History, Printer, Trash2 } from "lucide-react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { Card, Confirm, Dialog, EmptyState, PageHeader, Skeletons } from "@/components/ui";
import { SessionReport, TYPE_LABEL } from "@/components/monitoring/SessionReport";
import { focusScore } from "@/lib/focus/session";
import { deleteSession, write } from "@/lib/storage/store";
import { download, toCsv } from "@/lib/storage/export";
import { dateTime, dayKey, duration, pct } from "@/lib/utils/format";

export function HistoryView() {
  const ready = useHydrated();
  const sessions = useStore("sessions");
  const [openId, setOpenId] = useState<string | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  if (!ready) return <Skeletons />;
  const selected = sessions.find((s) => s.id === openId);
  const list = [...sessions].reverse();

  return (
    <>
      {/* While a report is open, printing outputs the report alone. */}
      <div className={selected ? "no-print" : undefined}>
        <PageHeader title="Session history" sub="Saved in this browser only.">
          <button className="btn" disabled={!list.length} onClick={() => download(`focusora-sessions-${dayKey(Date.now())}.csv`, toCsv(sessions), "text/csv;charset=utf-8")}><Download size={16} aria-hidden />Export CSV</button>
          <button className="btn" disabled={!list.length} onClick={() => window.print()}><Printer size={16} aria-hidden />Print / PDF</button>
          <button className="btn btn-danger" disabled={!list.length} onClick={() => setClearing(true)}><Trash2 size={16} aria-hidden />Clear all</button>
        </PageHeader>
        <Card>
          {list.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42rem] text-sm">
                <thead className="text-muted text-left text-xs">
                  <tr>{["Date", "Task / type", "Duration", "Score", "Focused", "Distracted", ""].map((h, i) => <th key={i} className="py-2 pr-3">{h || <span className="sr-only">Actions</span>}</th>)}</tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id} className="border-line border-t">
                      <td className="py-3 pr-3 whitespace-nowrap">{dateTime(s.startedAt)}</td>
                      <td className="max-w-40 truncate pr-3">{s.task || TYPE_LABEL[s.type]}</td>
                      <td className="pr-3">{duration(s.endedAt - s.startedAt)}</td>
                      <td className="text-accent pr-3 font-bold">{pct(focusScore(s))}</td>
                      <td className="pr-3">{duration(s.focusedMs)}</td>
                      <td className="pr-3">{duration(s.distractedMs)}</td>
                      <td className="no-print text-right whitespace-nowrap">
                        <button className="btn !min-h-9" onClick={() => setOpenId(s.id)}>Details</button>{" "}
                        <button className="btn btn-danger !min-h-9 !px-2.5" aria-label={`Delete session from ${dateTime(s.startedAt)}`} onClick={() => setRemove(s.id)}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={History} title="No sessions saved" body="Finish a tracked session and it will be listed here.">
              <Link href="/monitor" className="btn btn-primary">Start tracking</Link>
            </EmptyState>
          )}
        </Card>
      </div>
      {selected && (
        <div className="print-only hidden">
          <h1 className="mb-3 text-2xl font-semibold">FOCUSORA AI session report</h1>
          <SessionReport session={selected} />
        </div>
      )}
      <div className="no-print">
        <Dialog open={!!selected} onClose={() => setOpenId(null)} title="Session details" wide>
          {selected && <SessionReport session={selected} />}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button className="btn" onClick={() => window.print()}><Printer size={16} aria-hidden />Print / save PDF</button>
            <button className="btn" onClick={() => download(`focusora-session-${selected!.id}.csv`, toCsv([selected!]), "text/csv;charset=utf-8")}><Download size={16} aria-hidden />CSV</button>
            <button className="btn btn-primary" onClick={() => setOpenId(null)}>Close</button>
          </div>
        </Dialog>
      </div>
      <Confirm open={!!remove} title="Delete this session?" body="This cannot be undone." confirmLabel="Delete" onConfirm={() => deleteSession(remove!)} onClose={() => setRemove(null)} />
      <Confirm open={clearing} title="Clear all history?" body="Every saved session is deleted. Settings and calibration stay. This cannot be undone." confirmLabel="Clear history" onConfirm={() => write("sessions", [])} onClose={() => setClearing(false)} />
    </>
  );
}
