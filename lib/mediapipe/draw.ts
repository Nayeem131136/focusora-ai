import { primaryFaceIndex, type Point } from "./signals";

const RIGHT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const LEFT_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

export function drawOverlay(canvas: HTMLCanvasElement, faces: Point[][], color: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  if (!faces.length) return;
  const main = primaryFaceIndex(faces);
  faces.forEach((lm, i) => {
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
    for (const p of lm) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    // corner brackets
    const c = i === main ? color : "#fbbf24";
    const len = Math.min(x1 - x0, y1 - y0) * w * 0.18;
    ctx.strokeStyle = c;
    ctx.lineWidth = Math.max(2, w / 320);
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x * w + dx * len, y * h);
      ctx.lineTo(x * w, y * h);
      ctx.lineTo(x * w, y * h + dy * len);
      ctx.stroke();
    }
    if (i !== main) return;
    const path = (ids: number[]) => {
      ctx.beginPath();
      ids.forEach((id, k) => lm[id] && ctx[k ? "lineTo" : "moveTo"](lm[id].x * w, lm[id].y * h));
      ctx.closePath();
      ctx.stroke();
    };
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    path(OVAL);
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.5, w / 480);
    path(RIGHT_EYE);
    path(LEFT_EYE);
    ctx.fillStyle = "#22d3ee";
    for (const id of [468, 473]) {
      if (!lm[id]) continue;
      ctx.beginPath();
      ctx.arc(lm[id].x * w, lm[id].y * h, Math.max(2.5, w / 220), 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function drawPhones(canvas: HTMLCanvasElement, boxes: Array<{ x: number; y: number; width: number; height: number }>) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.strokeStyle = "#e879f9";
  ctx.lineWidth = Math.max(2, canvas.width / 240);
  for (const b of boxes) ctx.strokeRect(b.x, b.y, b.width, b.height);
}
