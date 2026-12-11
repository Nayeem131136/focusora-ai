"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PictureInPicture2 } from "lucide-react";

interface DocumentPip {
  requestWindow(options: { width: number; height: number }): Promise<Window>;
}
const api = () => (window as unknown as { documentPictureInPicture?: DocumentPip }).documentPictureInPicture;

/** An always-on-top window (Document Picture-in-Picture; desktop Chrome and Edge). */
export function useMiniWindow(onError: () => void) {
  const [win, setWin] = useState<Window | null>(null);
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(!!api()), []);
  useEffect(() => () => win?.close(), [win]);

  const toggle = useCallback(async () => {
    if (win) {
      win.close();
      return setWin(null);
    }
    try {
      const w = await api()!.requestWindow({ width: 280, height: 190 });
      // the new window starts without styles or theme
      document.querySelectorAll('style, link[rel="stylesheet"]').forEach((n) => w.document.head.appendChild(n.cloneNode(true)));
      Object.assign(w.document.documentElement.dataset, document.documentElement.dataset);
      w.document.title = "FOCUSORA AI";
      w.addEventListener("pagehide", () => setWin(null));
      setWin(w);
    } catch {
      onError();
    }
  }, [win, onError]);

  const close = useCallback(() => {
    win?.close();
    setWin(null);
  }, [win]);

  const render = (children: ReactNode) => (win ? createPortal(children, win.document.body) : null);
  return { supported, open: !!win, toggle, close, render };
}

export function MiniWindowButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button className="btn" onClick={onClick} aria-pressed={open}>
      <PictureInPicture2 size={16} aria-hidden />
      {open ? "Close mini window" : "Mini window"}
    </button>
  );
}
