import type { TimelineState } from "@/types";

export const STATE_META: Record<TimelineState, { label: string; color: string; hint: string }> = {
  focused: { label: "Focused", color: "#34d399", hint: "Face and estimated gaze are toward the screen" },
  looking_away: { label: "Looking away", color: "#f87171", hint: "Estimated gaze is off the screen" },
  head_turned: { label: "Head turned", color: "#fb7185", hint: "Head is turned well away from your calibrated pose" },
  eyes_closed: { label: "Eyes closed", color: "#fb923c", hint: "Eyes have stayed closed" },
  no_face: { label: "Face not detected", color: "#9ca3af", hint: "No face is visible in the frame" },
  camera_blocked: { label: "Camera blocked", color: "#6b7280", hint: "The image is too dark or uniform to analyse" },
  phone: { label: "Phone in view", color: "#e879f9", hint: "A phone is visible in the camera frame" },
  paused: { label: "Paused", color: "#475569", hint: "Tracking is paused" },
  break: { label: "Break", color: "#38bdf8", hint: "On a break; not scored" },
  untracked: { label: "Untracked", color: "#334155", hint: "No frames could be analysed" },
};

export const isDistracted = (s: TimelineState) =>
  s === "looking_away" || s === "head_turned" || s === "eyes_closed" || s === "no_face" || s === "phone";
