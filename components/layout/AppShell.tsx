"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Award, BarChart3, History, LayoutDashboard, Menu, ScanFace, Settings, ShieldCheck, Timer, X } from "lucide-react";
import { Brand } from "./Brand";
import { Confirm } from "@/components/ui";
import { useSessionGuard, useTimer } from "@/components/providers/Providers";
import { clock, cn } from "@/lib/utils/format";
import { PHASES } from "@/lib/focus/timer";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/monitor", label: "Live tracking", icon: ScanFace },
  { href: "/timer", label: "Focus timer", icon: Timer },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/history", label: "History", icon: History },
  { href: "/achievements", label: "Achievements", icon: Award },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/privacy", label: "Privacy", icon: ShieldCheck },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { active } = useSessionGuard();
  const { timer, left } = useTimer();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!active) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);

  // Leaving the tracking page stops the camera, so confirm while a session is open.
  const guard = (href: string) => (e: MouseEvent) => {
    if (active && href !== path) {
      e.preventDefault();
      setPending(href);
    }
  };
  const link = ({ href, label, icon: Icon }: (typeof NAV)[number], compact = false) => (
    <Link key={href} href={href} onClick={guard(href)} aria-current={path === href ? "page" : undefined}
      className={cn("flex items-center rounded-xl font-semibold transition-colors",
        compact ? "flex-1 flex-col gap-1 py-2 text-[11px]" : "gap-3 px-3 py-2.5 text-sm",
        path === href ? "bg-surface-2 text-accent" : "text-muted hover:text-fg")}>
      <Icon size={18} aria-hidden />
      {label}
    </Link>
  );
  const timerChip = timer.status !== "idle" && (
    <Link href="/timer" onClick={guard("/timer")} className="border-line bg-surface-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold">
      <Timer size={14} className="text-accent" aria-hidden />
      <span className="tabular-nums">{clock(left)}</span>
      <span className="text-muted">{PHASES[timer.phase].label}</span>
    </Link>
  );

  return (
    <div className="min-h-dvh lg:pl-60">
      <aside className="border-line bg-surface fixed inset-y-0 left-0 hidden w-60 flex-col border-r p-4 lg:flex" onClickCapture={(e) => {
        if (active && (e.target as HTMLElement).closest('a[href="/"]')) { e.preventDefault(); e.stopPropagation(); setPending("/"); }
      }}>
        <div className="px-2 py-1"><Brand /></div>
        <nav aria-label="Main" className="mt-6 flex flex-col gap-1">{NAV.map((n) => link(n))}</nav>
        <div className="mt-auto space-y-3">
          {timerChip}
          <p className="text-muted flex gap-2 px-1 text-xs"><ShieldCheck size={14} className="text-accent shrink-0" aria-hidden />Video is analysed on this device and never uploaded.</p>
        </div>
      </aside>

      <header className="border-line bg-bg/90 sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-2">
          {timer.status !== "idle" && <span className="text-accent text-xs font-bold tabular-nums">{clock(left)}</span>}
          <button className="btn !min-h-9 !px-2.5" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>
      {open && <nav aria-label="All pages" className="border-line bg-surface fixed inset-x-0 top-[61px] z-40 grid grid-cols-2 gap-1 border-b p-3 lg:hidden">{NAV.map((n) => link(n))}</nav>}

      <main className="mx-auto max-w-6xl p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8">{children}</main>
      <nav aria-label="Quick" className="border-line bg-surface fixed inset-x-0 bottom-0 z-30 flex border-t px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.slice(0, 5).map((n) => link({ ...n, label: n.label.replace("Live tracking", "Track").replace("Focus timer", "Timer") }, true))}
      </nav>

      <Confirm open={pending !== null} title="Leave the session?" body="Leaving this page turns the camera off and ends the session. Tracked time is saved." confirmLabel="Leave"
        onClose={() => setPending(null)} onConfirm={() => router.push(pending!)} />
    </div>
  );
}
