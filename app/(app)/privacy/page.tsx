import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS: Array<[string, string[]]> = [
  ["What happens to the video", [
    "The camera turns on only after you press a button that says it will.",
    "Frames are analysed in your browser by MediaPipe Face Landmarker and, if phone detection is on, an object detector that looks only for phones. They are not uploaded, recorded or saved as images.",
    "Facial landmarks are held in memory for the current frame and then discarded.",
    "There is no facial recognition, identification or biometric database.",
    "The camera stops when you end a session or leave the tracking page.",
  ]],
  ["What is stored, and where", [
    "Session statistics: times, durations, counts, a timeline of status changes and any task name you type.",
    "Your settings and calibration offsets (a few numbers describing head angle and iris position).",
    "All of it is in this browser's local storage. There is no account and no server database.",
    "Clearing site data, or using Delete all data in Settings, removes it permanently.",
  ]],
  ["Network requests", [
    "The app, AI runtime and model are loaded like any website. If a model was not bundled when the site was built, it is downloaded from Google's model storage.",
    "MediaPipe's library includes usage-metrics reporting to Google. This site's Content Security Policy blocks that request, so your browser may log a blocked connection in its console.",
    "Your hosting provider can see ordinary request logs such as IP address and page visited.",
  ]],
  ["Limits of the measurements", [
    "Gaze is estimated from a single webcam. It cannot tell which part of the screen, or which window, you are reading.",
    "“Focused” means your face, head and estimated eye direction were toward the screen. It is not a measurement of concentration or mental state.",
    "Lighting, glasses, camera position and multiple monitors all affect accuracy. Calibration helps but does not remove error.",
    "Blink counts are estimates and are not a medical or fatigue assessment.",
  ]],
];

export default function Page() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-semibold">Privacy and limitations</h1>
      <p className="text-muted mt-2">What the camera is used for, what is kept, and what the numbers can and cannot tell you.</p>
      {SECTIONS.map(([title, items]) => (
        <section key={title} className="card mt-4 p-5">
          <h2 className="text-base font-semibold">{title}</h2>
          <ul className="text-muted mt-3 list-disc space-y-2 pl-5 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
      <Link href="/settings" className="btn mt-6">Manage your data</Link>
    </div>
  );
}
