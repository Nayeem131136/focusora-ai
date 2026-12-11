import type { FrameSignals } from "@/types";

export interface Point {
  x: number;
  y: number;
  z: number;
}
export interface DetectorResult {
  faceLandmarks: Point[][];
  faceBlendshapes?: Array<{ categories: Array<{ categoryName: string; score: number }> }>;
}

const deg = (r: number) => (r * 180) / Math.PI;

export function faceArea(face: Point[]) {
  let a = 1, b = 0, c = 1, d = 0;
  for (const p of face) {
    a = Math.min(a, p.x); b = Math.max(b, p.x);
    c = Math.min(c, p.y); d = Math.max(d, p.y);
  }
  return Math.max(0, b - a) * Math.max(0, d - c);
}

export function primaryFaceIndex(faces: Point[][]) {
  let best = 0;
  for (let i = 1; i < faces.length; i++) if (faceArea(faces[i]) > faceArea(faces[best])) best = i;
  return best;
}

/**
 * Turns landmarks into attention signals. Coordinates are those of the unmirrored camera image,
 * where increasing x is towards the user's left.
 */
export function extractSignals(
  res: DetectorResult,
  width: number,
  height: number,
  light: { brightness: number; contrast: number },
): FrameSignals {
  const faces = res.faceLandmarks ?? [];
  const empty: FrameSignals = { faceCount: 0, yaw: 0, pitch: 0, gazeX: 0, gazeY: 0, closure: 0, faceSize: 0, phone: false, ...light };
  if (!faces.length) return empty;
  const i = primaryFaceIndex(faces);
  const lm = faces[i];
  const px = (n: number) => ({ x: lm[n].x * width, y: lm[n].y * height, z: lm[n].z * width });

  // Head pose from the relative depth of opposite sides of the face (smaller z is nearer the camera).
  const sideA = px(234), sideB = px(454), top = px(10), chin = px(152);
  const yaw = deg(Math.atan2(sideB.z - sideA.z, sideB.x - sideA.x));
  const pitch = deg(Math.atan2(top.z - chin.z, chin.y - top.y));

  // Iris position between the two corners of each eye, measured along the image x axis.
  let gazeX = 0;
  if (lm.length >= 478) {
    const eye = (iris: number, c1: number, c2: number) => {
      const a = px(c1).x, b = px(c2).x;
      const w = Math.abs(b - a);
      return w > 1 ? (px(iris).x - (a + b) / 2) / w : 0;
    };
    gazeX = (eye(468, 33, 133) + eye(473, 362, 263)) / 2;
  }

  const shapes = new Map(res.faceBlendshapes?.[i]?.categories.map((c) => [c.categoryName, c.score]));
  const avg = (name: string) => ((shapes.get(`${name}Left`) ?? 0) + (shapes.get(`${name}Right`) ?? 0)) / 2;

  let closure = avg("eyeBlink");
  if (!shapes.size) {
    // Fallback: eye aspect ratio, about 0.3 open and below 0.1 closed.
    const ear = (u: number, l: number, c1: number, c2: number) =>
      Math.abs(px(u).y - px(l).y) / Math.max(1, Math.abs(px(c2).x - px(c1).x));
    const e = (ear(159, 145, 33, 133) + ear(386, 374, 362, 263)) / 2;
    closure = Math.min(1, Math.max(0, (0.25 - e) / 0.18));
  }
  const faceSize = Math.hypot(sideB.x - sideA.x, sideB.y - sideA.y) / width;
  return { faceSize, phone: false, faceCount: faces.length, yaw, pitch, gazeX, gazeY: avg("eyeLookUp") - avg("eyeLookDown"), closure, ...light };
}
