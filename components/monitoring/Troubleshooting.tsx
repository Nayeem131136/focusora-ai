const ITEMS = [
  ["Permission was blocked", "Click the camera or lock icon in the address bar, set Camera to Allow, then reload."],
  ["No camera listed", "Check the cable, any physical privacy shutter, and your operating system's camera permission for this browser."],
  ["Camera is busy", "Close video-call apps and other tabs that are using the camera."],
  ["Face not detected", "Face a light source rather than sitting in front of one, and keep your whole face in frame."],
  ["Status seems wrong", "Run calibration again from your normal sitting position, or lower the sensitivity in Settings."],
  ["Model will not load", "Check your connection and press Retry. Strict content blockers can stop WebAssembly."],
];

export function Troubleshooting() {
  return (
    <details className="card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Camera troubleshooting</summary>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {ITEMS.map(([q, a]) => (
          <div key={q}><dt className="font-semibold">{q}</dt><dd className="text-muted">{a}</dd></div>
        ))}
      </dl>
    </details>
  );
}
