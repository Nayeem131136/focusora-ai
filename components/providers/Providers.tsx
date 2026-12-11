"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { read, setStorageErrorHandler, write } from "@/lib/storage/store";
import { idleTimer, nextPhase, phaseMs, PHASES, remaining } from "@/lib/focus/timer";
import { chime, desktopNotify, unlockAudio } from "@/lib/utils/alerts";
import type { TimerPhase, TimerState } from "@/types";

type Tone = "info" | "success" | "warn" | "error";
interface Toast {
  id: number;
  title: string;
  body?: string;
  tone: Tone;
}

const ToastCtx = createContext<(title: string, body?: string, tone?: Tone) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

interface TimerApi {
  timer: TimerState;
  left: number;
  start: (phase?: TimerPhase) => void;
  pause: () => void;
  reset: () => void;
  select: (phase: TimerPhase) => void;
}
const TimerCtx = createContext<TimerApi | null>(null);
export const useTimer = () => useContext(TimerCtx)!;

const GuardCtx = createContext<{ active: boolean; setActive: (v: boolean) => void }>({ active: false, setActive: () => {} });
export const useSessionGuard = () => useContext(GuardCtx);

function Toasts({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const next = useRef(0);
  const dismiss = (id: number) => setList((l) => l.filter((t) => t.id !== id));
  const push = useCallback((title: string, body?: string, tone: Tone = "info") => {
    const id = ++next.current;
    setList((l) => [...l.slice(-2), { id, title, body, tone }]);
    setTimeout(() => dismiss(id), 6000);
  }, []);
  useEffect(() => {
    setStorageErrorHandler((m) => push("Storage problem", m, "error"));
  }, [push]);
  const colors: Record<Tone, string> = { info: "var(--accent-2)", success: "#34d399", warn: "#fbbf24", error: "#f87171" };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="no-print fixed bottom-20 right-3 left-3 z-[60] flex flex-col gap-2 sm:left-auto sm:w-96 lg:bottom-4">
        {list.map((t) => (
          <div key={t.id} role="status" className="toast card flex gap-3 p-3.5 shadow-2xl" style={{ borderLeft: `3px solid ${colors[t.tone]}` }}>
            <div className="flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.body && <p className="text-muted mt-0.5 text-sm">{t.body}</p>}
            </div>
            <button aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="text-muted h-6 hover:text-fg">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

function TimerProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const settings = useStore("settings");
  const stored = useStore("timer");
  const ready = useHydrated();
  const [now, setNow] = useState(0);

  const timer = useMemo(() => {
    if (!stored || !PHASES[stored.phase]) return idleTimer("focus", settings);
    // an idle timer always reflects the current duration settings
    return stored.status === "idle" ? idleTimer(stored.phase, settings, stored.completedFocus) : stored;
  }, [stored, settings]);

  const finish = useCallback(
    (t: TimerState) => {
      const isBreak = PHASES[t.phase].isBreak;
      const completed = t.completedFocus + (isBreak ? 0 : 1);
      const phase = nextPhase(t.phase, completed);
      const s = read("settings");
      const auto = !isBreak && s.autoStartBreaks;
      const next = idleTimer(phase, s, completed);
      write("timer", auto ? { ...next, status: "running", endsAt: Date.now() + next.durationMs } : next);
      const title = isBreak ? "Break over" : `${PHASES[t.phase].label} complete`;
      const body = isBreak ? "Ready for the next focus block." : `${auto ? "Starting" : "Time for"} a ${PHASES[phase].label.toLowerCase()}.`;
      toast(title, body, "success");
      if (s.soundEnabled) chime("done");
      if (s.desktopNotifications) desktopNotify(title, body);
    },
    [toast],
  );

  useEffect(() => {
    if (!ready || timer.status !== "running") return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const current = read("timer");
      if (current?.status === "running" && remaining(current, t) <= 0) finish(current);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [ready, timer.status, timer.endsAt, finish]);

  const api = useMemo<TimerApi>(() => {
    const select = (phase: TimerPhase) => write("timer", idleTimer(phase, read("settings"), timer.completedFocus));
    return {
      timer,
      left: remaining(timer, now || Date.now()),
      select,
      start: (phase) => {
        unlockAudio();
        const s = read("settings");
        const resume = timer.status === "paused" && (!phase || phase === timer.phase);
        const p = phase ?? timer.phase;
        const ms = resume ? timer.remainingMs : phaseMs(p, s);
        setNow(Date.now());
        write("timer", { phase: p, status: "running", durationMs: resume ? timer.durationMs : ms, remainingMs: ms, endsAt: Date.now() + ms, completedFocus: timer.completedFocus });
      },
      pause: () => {
        if (timer.status === "running") write("timer", { ...timer, status: "paused", remainingMs: remaining(timer, Date.now()), endsAt: null });
      },
      reset: () => select(timer.phase),
    };
  }, [timer, now]);

  return <TimerCtx.Provider value={api}>{children}</TimerCtx.Provider>;
}

export function Providers({ children }: { children: ReactNode }) {
  const settings = useStore("settings");
  const ready = useHydrated();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.accent = settings.accent;
  }, [ready, settings.theme, settings.accent]);

  const guard = useMemo(() => ({ active, setActive }), [active]);
  return (
    <Toasts>
      <GuardCtx.Provider value={guard}>
        <TimerProvider>{children}</TimerProvider>
      </GuardCtx.Provider>
    </Toasts>
  );
}
