// Copies the MediaPipe WASM runtime into public/ and downloads the face model so the
// deployed app is self-contained. A failed download is not fatal: the app falls back to Google's CDN.
import { cp, mkdir, rename, stat, writeFile } from "node:fs/promises";

const BASE = "https://storage.googleapis.com/mediapipe-models";
const MODELS = [
  [`${BASE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`, "public/models/face_landmarker.task"],
  [`${BASE}/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite`, "public/models/efficientdet_lite0.tflite"],
];

await mkdir("public/mediapipe", { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe/wasm", { recursive: true });
await mkdir("public/models", { recursive: true });

for (const [url, path] of MODELS) {
  const existing = await stat(path).catch(() => null);
  if (existing && existing.size > 1_000_000) continue;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 1_000_000) throw new Error("file too small");
    await writeFile(`${path}.tmp`, bytes);
    await rename(`${path}.tmp`, path);
    console.log(`${path} saved (${(bytes.length / 1e6).toFixed(1)} MB)`);
  } catch (err) {
    console.warn(`Could not download ${path} (${err.message}). The app will fetch it from Google's CDN at runtime.`);
  }
}
