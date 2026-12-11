"use client";
import { useEffect, useRef, useState } from "react";
import type { Tick } from "@/hooks/useFaceTracking";
import { buildCalibration, STEPS, usableSample, MIN_SAMPLES, type CalibrationStep } from "@/lib/focus/calibration";
import { write } from "@/lib/storage/store";
import type { FrameSignals } from "@/types";

const SETTLE = 1200;
const COLLECT = 1800;

export function CalibrationOverlay({ subscribe, onDone }: { subscribe: (fn: (t: Tick) => void) => () => void; onDone: (saved: boolean) => void }) {
  const [steps, setSteps] = useState<CalibrationStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"settle" | "collect">("settle");
  const [failed, setFailed] = useState("");
  // The parent re-renders several times a second; a changing callback must not restart the sequence.
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && done.current(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  useEffect(() => {
    if (!steps) return;
    const samples: Partial<Record<CalibrationStep["key"], FrameSignals[]>> = {};
    let i = 0;
    let started = 0;
    let collecting = false;
    setIndex(0);
    setPhase("settle");
    const off = subscribe(({ now, signals }) => {
      started ||= now;
      const t = now - started;
      if (t < SETTLE) return;
      if (!collecting) {
        collecting = true;
        setPhase("collect");
      }
      if (signals && usableSample(signals)) (samples[steps[i].key] ??= []).push(signals);
      if (t < SETTLE + COLLECT) return;
      if ((samples[steps[i].key]?.length ?? 0) < MIN_SAMPLES) {
        off();
        setSteps(null);
        setFailed("Not enough clear frames. Make sure one face is well lit and fully visible, then try again.");
        return;
      }
      i++;
      started = now;
      collecting = false;
      setPhase("settle");
      if (i < steps.length) return setIndex(i);
      off();
      const cal = buildCalibration(samples);
      if (cal) write("calibration", cal);
      done.current(!!cal);
    });
    return off;
  }, [steps, subscribe]);

  const step = steps?.[index];
  return (
    <div role="dialog" aria-modal="true" aria-label="Calibration" className="bg-bg fixed inset-0 z-50">
      {!step ? (
        <div className="grid h-full place-items-center p-6">
          <div className="card max-w-md p-6">
            <h2 className="text-xl font-semibold">Calibrate to your setup</h2>
            <p className="text-muted mt-2 text-sm">Sit as you normally work. Follow each dot with your eyes, moving your head only as much as feels natural.</p>
            {failed && <p role="alert" className="mt-3 text-sm font-semibold text-red-400">{failed}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <button className="btn btn-primary" autoFocus onClick={() => { setFailed(""); setSteps(STEPS); }}>Full (5 points)</button>
              <button className="btn" onClick={() => { setFailed(""); setSteps(STEPS.slice(0, 1)); }}>Quick (centre)</button>
              <button className="btn" onClick={() => onDone(false)}>Skip</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all duration-500" style={{ left: `${step.x}%`, top: `${step.y}%`, borderColor: "var(--accent)" }}>
            <div className="absolute inset-[7px] rounded-full" style={{ background: phase === "collect" ? "var(--accent)" : "var(--muted)" }} />
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-[62%] px-6 text-center">
            <p className="font-display text-lg font-semibold">{step.label}</p>
            <p className="text-muted mt-1 text-sm" aria-live="polite">{phase === "collect" ? "Hold still…" : "Get ready"} · {index + 1} of {steps!.length}</p>
            <button className="btn pointer-events-auto mt-4" onClick={() => onDone(false)}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
