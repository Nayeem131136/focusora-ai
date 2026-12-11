<p align="center">
  <img src="docs/logo.svg" alt="FOCUSORA AI logo" width="120">
</p>

<p align="center">
  <img src="docs/banner.svg" alt="FOCUSORA AI — Your Eyes Reveal Your Focus." width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/MediaPipe-on--device-0097A7" alt="MediaPipe on device">
  <img src="https://img.shields.io/badge/Vercel-ready-000000?logo=vercel" alt="Vercel ready">
</p>

<p align="center">
  A webcam-based focus tracker that runs in your browser. No account, no backend, no API key.
</p>

<p align="center">
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-privacy">Privacy</a> ·
  <a href="#-deploy">Deploy</a>
</p>

---

## 👁️ Live attention status

<p align="center">
  <img src="docs/states.svg" alt="Animated list of attention statuses" width="100%">
</p>

The app also reports **head turned**, **camera blocked** and **multiple faces**.

## ✨ Features

| | Feature | What you get |
|---|---|---|
| 🎯 | **Attention tracking** | Face, head direction, estimated gaze, closed eyes and blinks |
| 🧭 | **Calibration** | Five-point or quick setup for your own camera angle |
| 📱 | **Phone detection** | Counts how often a phone appears in the frame |
| 🪟 | **Mini window** | Floating status and timer over your other windows (desktop Chrome and Edge) |
| 📝 | **Focus by task** | Name a session, then compare tasks |
| ⏱️ | **Timer** | Pomodoro, 50-minute deep work, custom blocks and breaks |
| 👀 | **Eye breaks** | A 20-second look-away reminder that does not lower your score |
| 🪑 | **Posture cues** | Warns when you sit too close; optional repeated head-turn alert |
| 📊 | **Analytics** | Daily and weekly charts, streaks, best time of day |
| 🧾 | **Reports** | Session history, suggestions, CSV/JSON export, print to PDF |
| 🏅 | **Motivation** | Daily goal, focus streaks and achievements |
| 🎨 | **Themes** | Dark and light, neon green or electric purple |

## 🚀 Quick start

You need [Node.js](https://nodejs.org) 20.9 or newer.

```bash
git clone https://github.com/<your-username>/focusora-ai.git
cd focusora-ai
npm install
npm run dev
```

Open **http://localhost:3000**, press **Start focus session** and allow the camera.

The first run downloads the two AI models into `public/models/`. If that download fails, the browser fetches them
from Google's model storage instead.

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |

> Camera access needs **HTTPS** or **localhost**. A LAN IP address over plain HTTP will not work.

## 🧠 How it works

```mermaid
flowchart LR
  A[📷 Webcam frame] --> B[Face Landmarker]
  A --> C[Phone detector]
  B --> D[Head pose, gaze, blinks]
  C --> E[Classifier]
  D --> E
  E --> F[Smoothing]
  F --> G[Live status]
  F --> H[(Local storage)]
  H --> I[Reports and analytics]
```

Everything in this diagram happens inside your browser.

| Status | Rule (defaults, relative to calibration) |
|---|---|
| Camera blocked | No face and a very dark or uniform image |
| Phone in view | A phone is detected in the frame |
| Face not detected | No face found |
| Eyes closed | Eyes closed for at least 1.5 s |
| Head turned | Turned more than 25° sideways or 20° up or down |
| Looking away | Estimated gaze beyond its threshold |
| Focused | None of the above |

A change must hold for 1.5 s (adjustable), so blinks and quick glances are ignored.

```
Focus score = focused time ÷ (focused + distracted time) × 100
```

Loading, calibration, pauses, breaks and untracked time are left out.

## 🔒 Privacy

- Video is processed on your device. It is never uploaded, recorded or saved.
- No facial recognition and no biometric database.
- Only session statistics and settings are stored, in your browser's local storage.
- MediaPipe normally sends usage metrics to Google. The Content Security Policy in `next.config.mjs`
  **blocks that request**, so keep the policy.

## ⚠️ Limitations

- Webcam gaze estimation is approximate. It cannot tell what you are reading or which website is open.
- "Focused" describes where your face and eyes point, not how well you are concentrating.
- Phone detection only sees phones inside the camera frame.
- Mobile browsers usually pause the camera when you switch apps.
- Background tabs may be slowed down by the browser.
- Data stays in one browser and does not sync between devices.

## ☁️ Deploy

1. Push this project to GitHub.
2. In [Vercel](https://vercel.com/new), import the repository.
3. Keep the detected Next.js settings and press **Deploy**.

No environment variables are required. `NEXT_PUBLIC_FACE_MODEL_URL` can override the face model location
(add its origin to `connect-src` in `next.config.mjs`). Never set `NEXT_PUBLIC_E2E` in production.

## ✅ Testing

| Checked | How |
|---|---|
| Build and types | `next build`, `tsc` |
| Scoring, classification, calibration, analytics, export, timer | 19 unit tests |
| Pages, camera permission and cleanup, sessions, new features, phone layout | 69 browser checks with a simulated camera |

The browser checks use **scripted face and phone data**. Accuracy of the real AI models has not been measured,
so try it with your own webcam and adjust sensitivity in Settings.

<details>
<summary>Run the browser tests (needs Python with Playwright)</summary>

```bash
# terminal 1 (macOS or Linux shell)
NEXT_PUBLIC_E2E=1 npm run build && PORT=3100 npm start

# terminal 2
python3 tests/e2e/flow.py && python3 tests/e2e/extra.py && python3 tests/e2e/features.py

# rebuild without the test hook before deploying
npm run build
```
</details>

## 🗂️ Project structure

```
app/            pages
components/     UI by area (monitoring, analytics, settings, ...)
hooks/          camera, face tracking, session logic
lib/            AI helpers, focus rules, analytics, storage
types/          shared TypeScript types
tests/          unit and browser tests
docs/           README artwork
```

<p align="center">
  <img src="docs/footer.svg" alt="FOCUSORA AI — Your Eyes Reveal Your Focus." width="100%">
</p>
