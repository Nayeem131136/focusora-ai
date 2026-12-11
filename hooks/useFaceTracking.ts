"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createDetector, createPhoneDetector, type Box, type Detector, type PhoneDetector } from "@/lib/mediapipe/detector";
import { extractSignals, type Point } from "@/lib/mediapipe/signals";
import type { FrameSignals } from "@/types";

export interface Tick {
  /** monotonic ms */
  now: number;
  /** null when no new camera frame could be analysed on this tick */
  signals: FrameSignals | null;
  faces: Point[][];
  phones: Box[];
}
export type ModelStatus = "idle" | "loading" | "ready" | "error";

/** A worker timer keeps ticking (at a reduced rate) when the tab is in the background. */
function createTicker(ms: number, onTick: () => void) {
  const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: "text/javascript" }));
  const worker = new Worker(url);
  worker.onmessage = onTick;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}

export function useFaceTracking(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean, detectPhones = false) {
  const [status, setStatus] = useState<ModelStatus>("idle");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const listeners = useRef(new Set<(t: Tick) => void>());
  const analyse = useRef(true);
  const phoneModel = useRef<PhoneDetector | null>(null);
  const [phoneStatus, setPhoneStatus] = useState<ModelStatus>("idle");

  // Loaded separately so that a failure here never stops face tracking.
  useEffect(() => {
    if (!enabled || !detectPhones) {
      setPhoneStatus("idle");
      return;
    }
    let cancelled = false;
    setPhoneStatus("loading");
    createPhoneDetector()
      .then((d) => {
        if (cancelled) return d.close();
        phoneModel.current = d;
        setPhoneStatus("ready");
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setPhoneStatus("error");
      });
    return () => {
      cancelled = true;
      phoneModel.current?.close();
      phoneModel.current = null;
    };
  }, [enabled, detectPhones, attempt]);

  const subscribe = useCallback((fn: (t: Tick) => void) => {
    listeners.current.add(fn);
    return () => void listeners.current.delete(fn);
  }, []);
  const setAnalysing = useCallback((v: boolean) => (analyse.current = v), []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) {
      setStatus("idle");
      return;
    }
    let cancelled = false;
    let detector: Detector | null = null;
    let stopTicker: (() => void) | null = null;
    const probe = document.createElement("canvas");
    probe.width = 32;
    probe.height = 24;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    let light = { brightness: 128, contrast: 50 };
    let lightAt = 0;
    let lastVideoTime = -1;
    let failures = 0;
    let phones: Box[] = [];
    let phoneAt = 0;
    let phoneSeen = -Infinity;

    setStatus("loading");
    createDetector((m) => !cancelled && setMessage(m))
      .then((d) => {
        if (cancelled) return d.close();
        detector = d;
        setStatus("ready");
        stopTicker = createTicker(66, () => {
          const video = videoRef.current;
          const now = performance.now();
          let signals: FrameSignals | null = null;
          let faces: Point[][] = [];
          if (analyse.current && video && video.readyState >= 2 && video.videoWidth && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            try {
              if (pctx && now - lightAt > 400) {
                lightAt = now;
                pctx.drawImage(video, 0, 0, 32, 24);
                const px = pctx.getImageData(0, 0, 32, 24).data;
                let sum = 0, sq = 0;
                for (let i = 0; i < px.length; i += 4) {
                  const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
                  sum += l;
                  sq += l * l;
                }
                const n = px.length / 4, mean = sum / n;
                light = { brightness: mean, contrast: Math.sqrt(Math.max(0, sq / n - mean * mean)) };
              }
              const result = d.detect(video, now);
              faces = result.faceLandmarks ?? [];
              signals = extractSignals(result, video.videoWidth, video.videoHeight, light);
              failures = 0;
              // Object detection is slower, so it runs twice a second and a sighting is held briefly.
              if (phoneModel.current && now - phoneAt >= 500) {
                phoneAt = now;
                try {
                  const found = phoneModel.current.detect(video, now);
                  if (found.length) {
                    phones = found;
                    phoneSeen = now;
                  }
                } catch (e) {
                  console.error(e);
                  phoneModel.current = null;
                  setPhoneStatus("error");
                }
              }
              signals.phone = !!phoneModel.current && now - phoneSeen < 1200;
            } catch (e) {
              if (++failures > 30) {
                stopTicker?.();
                setMessage(`The AI model stopped responding: ${(e as Error).message}`);
                setStatus("error");
              }
            }
          }
          listeners.current.forEach((fn) => fn({ now, signals, faces, phones: signals?.phone ? phones : [] }));
        });
      })
      .catch((e) => {
        if (cancelled) return;
        console.error(e);
        setMessage("The AI model could not be loaded. Check your connection and try again.");
        setStatus("error");
      });

    return () => {
      cancelled = true;
      stopTicker?.();
      detector?.close();
    };
  }, [enabled, attempt, videoRef]);

  return { status, message, subscribe, setAnalysing, retry, phoneStatus };
}
