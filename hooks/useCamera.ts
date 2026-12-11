"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "requesting" | "live" | "error";
export interface CameraError {
  title: string;
  message: string;
}

export function compatibilityProblem(): CameraError | null {
  if (!window.isSecureContext)
    return { title: "Secure connection required", message: "Browsers only allow camera access on HTTPS or localhost." };
  if (!navigator.mediaDevices?.getUserMedia)
    return { title: "Browser not supported", message: "This browser has no camera API. Use a current Chrome, Edge, Firefox or Safari." };
  if (typeof WebAssembly === "undefined")
    return { title: "Browser not supported", message: "WebAssembly is unavailable, so the on-device AI model cannot run." };
  return null;
}

export function describeCameraError(err: unknown): CameraError {
  const name = (err as DOMException)?.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return { title: "Camera permission denied", message: "Allow camera access using the camera icon in the address bar, then try again." };
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return { title: "No camera found", message: "Connect a webcam, or check that your system has not disabled it." };
  if (name === "NotReadableError" || name === "AbortError")
    return { title: "Camera is busy", message: "Another app may be using the camera. Close it and try again." };
  return { title: "Camera could not start", message: (err as Error)?.message || "Unknown error." };
}

export async function listCameras() {
  const all = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
  return all.filter((d) => d.kind === "videoinput" && d.deviceId);
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const request = useRef(0);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<CameraError | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeId, setActiveId] = useState("");

  const release = useCallback(() => {
    request.current++; // invalidates any permission request still pending
    streamRef.current?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    release();
    setStatus("idle");
  }, [release]);

  /** Only ever called from a user action. Resolves true once video is playing. */
  const start = useCallback(
    async (deviceId?: string): Promise<boolean> => {
      release();
      const id = request.current;
      setError(null);
      const problem = compatibilityProblem();
      if (problem) {
        setError(problem);
        setStatus("error");
        return false;
      }
      setStatus("requesting");
      const base = { width: { ideal: 640 }, height: { ideal: 480 } };
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: deviceId ? { ...base, deviceId: { exact: deviceId } } : { ...base, facingMode: "user" },
            audio: false,
          });
        } catch (e) {
          if (!deviceId || (e as DOMException).name !== "OverconstrainedError") throw e;
          stream = await navigator.mediaDevices.getUserMedia({ video: base, audio: false });
        }
        if (id !== request.current) {
          stream.getTracks().forEach((t) => t.stop());
          return false;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        track.onended = () => {
          release();
          setError({ title: "Camera disconnected", message: "The camera stopped. Reconnect it and try again." });
          setStatus("error");
        };
        setActiveId(track.getSettings().deviceId ?? "");
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setDevices(await listCameras());
        setStatus("live");
        return true;
      } catch (e) {
        if (id !== request.current) return false;
        setError(describeCameraError(e));
        setStatus("error");
        return false;
      }
    },
    [release],
  );

  useEffect(() => {
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [release]);

  return { videoRef, status, error, devices, activeId, start, stop };
}
