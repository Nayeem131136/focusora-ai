export type AttentionState =
  | "focused"
  | "looking_away"
  | "head_turned"
  | "eyes_closed"
  | "no_face"
  | "camera_blocked"
  | "phone";

export type GazeDirection = "center" | "left" | "right" | "up" | "down";
export type TimelineState = AttentionState | "paused" | "break" | "untracked";
export type SessionType = "free" | "pomodoro" | "deep" | "custom";

/** Per-frame measurements derived from MediaPipe landmarks. Angles are degrees. */
export interface FrameSignals {
  faceCount: number;
  /** positive: user turned to their left */
  yaw: number;
  /** positive: user looking up */
  pitch: number;
  /** iris offset in eye widths; positive: user's left */
  gazeX: number;
  /** blendshape eyeLookUp minus eyeLookDown; positive: up */
  gazeY: number;
  /** 0 open, 1 closed */
  closure: number;
  /** mean luma 0-255 and standard deviation of a downscaled frame */
  brightness: number;
  contrast: number;
  /** face width as a fraction of the frame width; larger means closer to the camera */
  faceSize: number;
  phone: boolean;
}

export interface Calibration {
  yaw: number;
  pitch: number;
  gazeX: number;
  gazeY: number;
  /** Largest deviation seen while looking at screen edges (full calibration only). */
  range: { yaw: number; pitchUp: number; pitchDown: number; gazeX: number; gazeUp: number; gazeDown: number } | null;
  createdAt: number;
  faceSize?: number;
}

export interface Settings {
  theme: "dark" | "light";
  accent: "green" | "purple";
  cameraId: string;
  /** 0.5 (lenient) to 1.5 (strict) */
  sensitivity: number;
  /** how long a condition must persist before the status changes */
  graceSec: number;
  lookDownIsFocused: boolean;
  alertsEnabled: boolean;
  alertSec: number;
  postureAlerts: boolean;
  soundEnabled: boolean;
  desktopNotifications: boolean;
  reminderEveryMin: number;
  dailyGoalMin: number;
  focusMin: number;
  shortBreakMin: number;
  deepMin: number;
  deepBreakMin: number;
  longBreakMin: number;
  customMin: number;
  autoStartBreaks: boolean;
  pauseTrackingOnBreak: boolean;
  trackInBackground: boolean;
  showOverlay: boolean;
  phoneDetection: boolean;
  eyeBreakEnabled: boolean;
  eyeBreakMin: number;
  closeAlerts: boolean;
}

export interface Segment {
  state: TimelineState;
  /** ms since session start (wall clock) */
  from: number;
  to: number;
}

export interface SessionRecord {
  id: string;
  type: SessionType;
  task?: string;
  phonePickups?: number;
  startedAt: number;
  endedAt: number;
  focusedMs: number;
  distractedMs: number;
  blockedMs: number;
  pausedMs: number;
  breakMs: number;
  breakdown: { looking_away: number; head_turned: number; eyes_closed: number; no_face: number; phone: number };
  distractionCount: number;
  longestStreakMs: number;
  streakCount: number;
  streakTotalMs: number;
  blinkCount: number;
  faceMs: number;
  multipleFacesMs: number;
  timeline: Segment[];
}

export type TimerPhase = "focus" | "deep" | "custom" | "shortBreak" | "deepBreak" | "longBreak";

export interface TimerState {
  phase: TimerPhase;
  status: "idle" | "running" | "paused";
  durationMs: number;
  /** wall-clock end time while running */
  endsAt: number | null;
  remainingMs: number;
  completedFocus: number;
}
