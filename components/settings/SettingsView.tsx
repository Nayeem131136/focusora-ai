"use client";
import { useCallback, useState } from "react";
import { Camera, Crosshair, Download, RotateCcw, Trash2 } from "lucide-react";
import { useHydrated, useStore } from "@/hooks/useStore";
import { useCamera, listCameras } from "@/hooks/useCamera";
import { useFaceTracking } from "@/hooks/useFaceTracking";
import { useToast } from "@/components/providers/Providers";
import { Card, Confirm, PageHeader, Skeletons, Toggle } from "@/components/ui";
import { CalibrationOverlay } from "@/components/monitoring/CalibrationOverlay";
import { Troubleshooting } from "@/components/monitoring/Troubleshooting";
import { DEFAULT_SETTINGS, deleteAllData, updateSettings, write } from "@/lib/storage/store";
import { download, toCsv } from "@/lib/storage/export";
import { chime } from "@/lib/utils/alerts";
import { dateTime, dayKey } from "@/lib/utils/format";
import type { Settings } from "@/types";

function Slider({ label, k, min, max, step, format, s }: { label: string; k: keyof Settings; min: number; max: number; step: number; format: (v: number) => string; s: Settings }) {
  return (
    <label className="block py-2">
      <span className="flex justify-between text-sm font-semibold"><span>{label}</span><span className="text-accent">{format(s[k] as number)}</span></span>
      <input type="range" className="mt-2 w-full" min={min} max={max} step={step} value={s[k] as number} onChange={(e) => updateSettings({ [k]: Number(e.target.value) })} />
    </label>
  );
}

export function SettingsView() {
  const ready = useHydrated();
  const s = useStore("settings");
  const sessions = useStore("sessions");
  const calibration = useStore("calibration");
  const toast = useToast();
  const camera = useCamera();
  const [calibrating, setCalibrating] = useState(false);
  const model = useFaceTracking(camera.videoRef, calibrating && camera.status === "live");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [confirm, setConfirm] = useState<"delete" | "reset" | null>(null);

  const done = useCallback(
    (saved: boolean) => {
      setCalibrating(false);
      camera.stop();
      if (saved) toast("Calibration saved", undefined, "success");
    },
    [camera, toast],
  );

  const grantAndList = async () => {
    if (await camera.start(s.cameraId)) {
      setDevices(await listCameras());
      camera.stop();
      toast("Camera access allowed", "Choose a camera below.", "success");
    }
  };
  const desktop = async (on: boolean) => {
    if (on) {
      if (typeof Notification === "undefined") return toast("Not supported", "This browser has no desktop notifications.", "warn");
      if ((await Notification.requestPermission()) !== "granted") return toast("Notifications blocked", "Allow them in your browser's site settings.", "warn");
    }
    updateSettings({ desktopNotifications: on });
  };

  if (!ready) return <Skeletons />;

  return (
    <>
      <PageHeader title="Settings" sub="Changes save automatically." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Camera and calibration">
          <p className="text-muted text-sm">The camera is only switched on briefly when you press one of these buttons. To revoke permission, use the camera icon in your browser's address bar.</p>
          {devices.length > 0 && (
            <label className="mt-3 block text-sm font-semibold">Camera
              <select className="field mt-1 w-full" value={s.cameraId} onChange={(e) => updateSettings({ cameraId: e.target.value })}>
                <option value="">Default camera</option>
                {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
              </select>
            </label>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn" onClick={grantAndList}><Camera size={16} aria-hidden />Allow and list cameras</button>
            <button className="btn" onClick={async () => { setCalibrating(true); if (!(await camera.start(s.cameraId))) setCalibrating(false); }}><Crosshair size={16} aria-hidden />Calibration wizard</button>
            <button className="btn" disabled={!calibration} onClick={() => { write("calibration", null); toast("Calibration cleared"); }}>Clear calibration</button>
          </div>
          <p className="text-muted mt-3 text-xs">{calibration ? `Calibrated ${dateTime(calibration.createdAt)} (${calibration.range ? "full" : "quick"}).` : "Not calibrated."}</p>
          {camera.error && <p role="alert" className="mt-2 text-sm text-red-400">{camera.error.title}. {camera.error.message}</p>}
          <video ref={camera.videoRef} muted playsInline className="pointer-events-none fixed -z-10 h-px w-px opacity-0" />
        </Card>

        <Card title="Detection">
          <Slider s={s} k="sensitivity" label="Gaze and head sensitivity" min={0.5} max={1.5} step={0.1} format={(v) => (v < 0.9 ? "Lenient" : v > 1.1 ? "Strict" : "Balanced")} />
          <Slider s={s} k="graceSec" label="Delay before status changes" min={0.5} max={5} step={0.5} format={(v) => `${v}s`} />
          <Toggle label="Looking down counts as focused" hint="For taking paper notes. Phone use below the screen will also count." checked={s.lookDownIsFocused} onChange={(v) => updateSettings({ lookDownIsFocused: v })} />
          <Toggle label="Keep tracking in background tabs" hint="Updates may slow down. Turn off to pause when you switch tabs." checked={s.trackInBackground} onChange={(v) => updateSettings({ trackInBackground: v })} />
          <Toggle label="Phone detection" hint="Counts a phone seen by the camera as a distraction. Uses a second on-device model and more battery." checked={s.phoneDetection} onChange={(v) => updateSettings({ phoneDetection: v })} />
          <Toggle label="Show face and eye landmarks" checked={s.showOverlay} onChange={(v) => updateSettings({ showOverlay: v })} />
        </Card>

        <Card title="Alerts and sound">
          <Toggle label="Distraction alerts" checked={s.alertsEnabled} onChange={(v) => updateSettings({ alertsEnabled: v })} />
          <Slider s={s} k="alertSec" label="Alert after distraction lasts" min={3} max={60} step={1} format={(v) => `${v}s`} />
          <Toggle label="Posture awareness (optional)" hint="Warns after four head turns within five minutes." checked={s.postureAlerts} onChange={(v) => updateSettings({ postureAlerts: v })} />
          <Toggle label="Eye break reminders" hint="After a stretch of screen time, look far away for 20 seconds. Not counted as distraction." checked={s.eyeBreakEnabled} onChange={(v) => updateSettings({ eyeBreakEnabled: v })} />
          <Slider s={s} k="eyeBreakMin" label="Eye break every" min={1} max={60} step={1} format={(v) => `${v} min`} />
          <Toggle label="Warn when too close to the screen" hint="Most accurate after calibration." checked={s.closeAlerts} onChange={(v) => updateSettings({ closeAlerts: v })} />
          <Toggle label="Sound notifications" checked={s.soundEnabled} onChange={(v) => { updateSettings({ soundEnabled: v }); if (v) chime("done"); }} />
          <Toggle label="Desktop notifications" hint="Shown when this tab is in the background." checked={s.desktopNotifications} onChange={desktop} />
          <label className="flex items-center justify-between gap-3 py-2 text-sm font-semibold">Focus reminder
            <select className="field" value={s.reminderEveryMin} onChange={(e) => updateSettings({ reminderEveryMin: Number(e.target.value) })}>
              {[0, 10, 15, 20, 30].map((v) => <option key={v} value={v}>{v ? `Every ${v} min` : "Off"}</option>)}
            </select>
          </label>
        </Card>

        <Card title="Goal and timer">
          <Slider s={s} k="dailyGoalMin" label="Daily focus goal" min={15} max={480} step={15} format={(v) => `${v} min`} />
          <Slider s={s} k="focusMin" label="Pomodoro focus" min={5} max={90} step={1} format={(v) => `${v} min`} />
          <Slider s={s} k="shortBreakMin" label="Short break" min={1} max={30} step={1} format={(v) => `${v} min`} />
          <Slider s={s} k="longBreakMin" label="Long break" min={5} max={60} step={1} format={(v) => `${v} min`} />
          <p className="text-muted text-xs">Deep work, recharge and custom durations are on the Focus timer page.</p>
        </Card>

        <Card title="Appearance">
          <div className="flex flex-wrap gap-4 text-sm font-semibold">
            <label>Theme
              <select className="field mt-1 block" value={s.theme} onChange={(e) => updateSettings({ theme: e.target.value as Settings["theme"] })}>
                <option value="dark">Dark</option><option value="light">Light</option>
              </select>
            </label>
            <label>Accent
              <select className="field mt-1 block" value={s.accent} onChange={(e) => updateSettings({ accent: e.target.value as Settings["accent"] })}>
                <option value="green">Neon green and cyan</option><option value="purple">Electric purple and cyan</option>
              </select>
            </label>
          </div>
        </Card>

        <Card title="Your data">
          <p className="text-muted text-sm">{sessions.length} session{sessions.length === 1 ? "" : "s"} stored in this browser.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn" disabled={!sessions.length} onClick={() => download(`focusora-${dayKey(Date.now())}.csv`, toCsv(sessions), "text/csv;charset=utf-8")}><Download size={16} aria-hidden />CSV</button>
            <button className="btn" onClick={() => download(`focusora-${dayKey(Date.now())}.json`, JSON.stringify({ app: "FOCUSORA AI", exportedAt: new Date().toISOString(), settings: s, sessions }, null, 2), "application/json")}><Download size={16} aria-hidden />JSON</button>
            <button className="btn" onClick={() => setConfirm("reset")}><RotateCcw size={16} aria-hidden />Reset settings</button>
            <button className="btn btn-danger" onClick={() => setConfirm("delete")}><Trash2 size={16} aria-hidden />Delete all data</button>
          </div>
        </Card>
      </div>
      <div className="mt-4"><Troubleshooting /></div>

      {calibrating && model.status === "ready" && <CalibrationOverlay subscribe={model.subscribe} onDone={done} />}
      {calibrating && model.status !== "ready" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6 text-center text-white">
          <div role="status">
            <p>{camera.status !== "live" ? "Waiting for camera…" : model.status === "error" ? model.message : model.message || "Loading AI…"}</p>
            <button className="btn mt-4" onClick={() => done(false)}>Cancel</button>
          </div>
        </div>
      )}
      <Confirm open={confirm === "reset"} title="Reset settings?" body="Settings and calibration return to defaults. Sessions are kept." confirmLabel="Reset"
        onConfirm={() => { write("settings", DEFAULT_SETTINGS); write("calibration", null); write("timer", null); toast("Settings reset"); }} onClose={() => setConfirm(null)} />
      <Confirm open={confirm === "delete"} title="Delete all local data?" body="Sessions, settings and calibration are permanently removed from this browser." confirmLabel="Delete everything"
        onConfirm={() => { deleteAllData(); toast("All data deleted"); }} onClose={() => setConfirm(null)} />
    </>
  );
}
