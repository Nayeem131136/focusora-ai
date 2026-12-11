"use client";
import { useEffect, useRef, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/format";
import { STATE_META } from "@/lib/utils/states";
import type { TimelineState } from "@/types";

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {sub && <p className="text-muted mt-1 text-sm">{sub}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card rise min-w-0 p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note, color }: { label: string; value: ReactNode; note?: string; color?: string }) {
  return (
    <div className="card min-w-0 p-4">
      <p className="text-muted text-xs font-semibold">{label}</p>
      <p className="font-display mt-1 truncate text-2xl font-semibold tabular-nums" style={{ color }}>{value}</p>
      {note && <p className="text-muted mt-1 text-xs">{note}</p>}
    </div>
  );
}

export function StatePill({ state, large }: { state: TimelineState; large?: boolean }) {
  const m = STATE_META[state];
  return (
    <span
      className={cn("inline-flex items-center gap-2 rounded-full font-bold uppercase", large ? "px-4 py-2 text-sm" : "px-2.5 py-1 text-xs")}
      style={{ background: `${m.color}22`, color: "var(--fg)", border: `1px solid ${m.color}88` }}
    >
      <span className="size-2.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="bg-surface-2 h-2 overflow-hidden rounded-full">
      <div className="bg-accent h-full rounded-full transition-all duration-500" style={{ width: `${v}%` }} />
    </div>
  );
}

export function Ring({ value, label, size = 148 }: { value: number | null; label: string; size?: number }) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${label}: ${value === null ? "no data" : Math.round(value) + "%"}`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="7" />
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" strokeDasharray={c}
        strokeDashoffset={c * (1 - (value ?? 0) / 100)} transform="rotate(-90 50 50)" style={{ transition: "stroke-dashoffset .5s" }} opacity={value ? 1 : 0} />
      <text x="50" y="52" textAnchor="middle" fontSize="20" fontWeight="600" fill="var(--fg)" fontFamily="var(--font-display)">
        {value === null ? "—" : `${Math.round(value)}%`}
      </text>
      <text x="50" y="66" textAnchor="middle" fontSize="7" fill="var(--muted)">{label}</text>
    </svg>
  );
}

export function EmptyState({ icon: Icon, title, body, children }: { icon: LucideIcon; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <div className="bg-surface-2 text-accent mb-3 rounded-2xl p-3"><Icon size={24} aria-hidden /></div>
      <p className="font-display font-semibold">{title}</p>
      <p className="text-muted mt-1 max-w-sm text-sm">{body}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function Skeletons() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-4">
      <div className="skeleton h-10 w-56" />
      <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="skeleton h-64" />
    </div>
  );
}

/** Native modal dialog: focus trapping and Escape come from the browser. */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-label={title} onClose={() => open && onClose()} className={cn("max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto p-6", wide ? "max-w-2xl" : "max-w-md")}>
      {open && (
        <>
          <h2 className="mb-3 text-lg font-semibold">{title}</h2>
          {children}
        </>
      )}
    </dialog>
  );
}

export function Confirm({ open, title, body, confirmLabel, onConfirm, onClose }: { open: boolean; title: string; body: string; confirmLabel: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="text-muted text-sm">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-danger" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </div>
    </Dialog>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="text-muted block text-xs">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 shrink-0" />
    </label>
  );
}
