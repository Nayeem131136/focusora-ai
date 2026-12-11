import type { DetectorResult } from "./signals";

export interface Detector {
  detect(video: HTMLVideoElement, timestampMs: number): DetectorResult;
  close(): void;
}

const LOCAL_MODEL = "/models/face_landmarker.task";
const CDN_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

async function modelUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_FACE_MODEL_URL) return process.env.NEXT_PUBLIC_FACE_MODEL_URL;
  const local = await fetch(LOCAL_MODEL, { method: "HEAD" }).catch(() => null);
  return local?.ok ? LOCAL_MODEL : CDN_MODEL;
}

/** Loads MediaPipe in the browser only. Tries the GPU delegate, then CPU. */
export async function createDetector(onStatus: (s: string) => void): Promise<Detector> {
  // Automated browser tests supply scripted landmarks; this branch is removed from normal builds.
  if (process.env.NEXT_PUBLIC_E2E === "1") {
    const fake = (window as unknown as { __testDetector?: Detector }).__testDetector;
    if (fake) return fake;
  }
  onStatus("Loading AI runtime…");
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
  onStatus("Loading face model…");
  const modelAssetPath = await modelUrl();
  const create = (delegate: "GPU" | "CPU") =>
    FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: "VIDEO",
      numFaces: 3,
      outputFaceBlendshapes: true,
    });
  const landmarker = await create("GPU").catch(() => create("CPU"));
  return {
    detect: (video, ts) => landmarker.detectForVideo(video, ts),
    close: () => landmarker.close(),
  };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface PhoneDetector {
  /** bounding boxes of phones, in video pixels */
  detect(video: HTMLVideoElement, timestampMs: number): Box[];
  close(): void;
}

const LOCAL_PHONE = "/models/efficientdet_lite0.tflite";
const CDN_PHONE =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";

export async function createPhoneDetector(): Promise<PhoneDetector> {
  if (process.env.NEXT_PUBLIC_E2E === "1") {
    const fake = (window as unknown as { __testPhoneDetector?: PhoneDetector }).__testPhoneDetector;
    if (fake) return fake;
  }
  const { ObjectDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
  const local = await fetch(LOCAL_PHONE, { method: "HEAD" }).catch(() => null);
  const create = (delegate: "GPU" | "CPU") =>
    ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: local?.ok ? LOCAL_PHONE : CDN_PHONE, delegate },
      runningMode: "VIDEO",
      categoryAllowlist: ["cell phone"],
      scoreThreshold: 0.4,
      maxResults: 3,
    });
  const model = await create("GPU").catch(() => create("CPU"));
  return {
    detect: (video, ts) =>
      model.detectForVideo(video, ts).detections.flatMap((d) =>
        d.boundingBox
          ? [{ x: d.boundingBox.originX, y: d.boundingBox.originY, width: d.boundingBox.width, height: d.boundingBox.height }]
          : [],
      ),
    close: () => model.close(),
  };
}
