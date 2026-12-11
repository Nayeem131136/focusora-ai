let ctx: AudioContext | null = null;

/** Call from a click so browsers allow later playback. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function chime(kind: "alert" | "done" = "alert") {
  unlockAudio();
  if (!ctx) return;
  const notes = kind === "done" ? [523, 659, 784] : [440, 330];
  notes.forEach((f, i) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    const t = ctx!.currentTime + i * 0.16;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(ctx!.destination);
    o.start(t);
    o.stop(t + 0.32);
  });
}

export function desktopNotify(title: string, body: string) {
  if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
    try {
      new Notification(title, { body, tag: "focusora" });
    } catch {
      // some mobile browsers only allow notifications from a service worker
    }
  }
}
