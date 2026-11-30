// Central place for every threshold, weight and URL. Nothing is hard-coded elsewhere.

// External assets (the "MediaPipe CDN" in the spec). Versions are pinned.
export const MEDIAPIPE_VERSION = '0.10.21'
export const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`
export const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

export const DEFAULT_SETTINGS = {
  settingsId: 'default',
  earThreshold: 0.21,
  closeDistanceRatio: 1.15,
  targetBlinkRate: 15,
  breakIntervalMinutes: 20,
  breakDurationSeconds: 20,
  gazeTolerance: 0.15,
  gazePassRatio: 0.7,
  dailyFocusGoalMinutes: 240,
  ambientVisualEnabled: true,
  updatedAt: 0,
}

// Allowed ranges (FR-05). step is only used by the UI sliders.
export const SETTING_RANGES = {
  earThreshold: { min: 0.15, max: 0.3, step: 0.005, label: 'Blink sensitivity (EAR threshold)', unit: '' },
  closeDistanceRatio: { min: 1.05, max: 1.5, step: 0.01, label: 'Too-close ratio', unit: '×' },
  targetBlinkRate: { min: 8, max: 25, step: 1, label: 'Target blink rate', unit: '/min' },
  breakIntervalMinutes: { min: 10, max: 60, step: 1, label: 'Break interval', unit: 'min' },
  breakDurationSeconds: { min: 20, max: 60, step: 1, label: 'Break exercise length', unit: 's' },
  gazeTolerance: { min: 0.05, max: 0.3, step: 0.01, label: 'Gaze delay allowed', unit: '' },
  dailyFocusGoalMinutes: { min: 30, max: 720, step: 15, label: 'Daily focus goal', unit: 'min' },
  gazePassRatio: { min: 0.5, max: 0.95, step: 0.01, label: 'Gaze match needed', unit: '' },
}

// MediaPipe Face Mesh landmark indices
export const LM = {
  // [p1 outer, p2, p3, p4 inner, p5, p6] for EAR = (|p2-p6| + |p3-p5|) / (2|p1-p4|)
  LEFT_EYE: [33, 160, 158, 133, 153, 144],
  RIGHT_EYE: [362, 385, 387, 263, 373, 380],
  EYE_SPAN: [33, 263], // outer eye corners
  // iris centres (need the 478-point model) and the eye corner / lid points used for the gaze ratio
  IRIS_A: 468, // iris of the eye whose corners are 33 -> 133 (image left)
  IRIS_B: 473, // iris of the eye whose corners are 362 -> 263 (image right)
  EYE_A: { c1: 33, c2: 133, top: 159, bottom: 145 },
  EYE_B: { c1: 362, c2: 263, top: 386, bottom: 374 },
  // contours drawn on the camera preview
  OVERLAY_EYE_A: [33, 160, 158, 133, 153, 144],
  OVERLAY_EYE_B: [362, 385, 387, 263, 373, 380],
  OVERLAY_IRIS: [468, 469, 470, 471, 472, 473, 474, 475, 476, 477],
}

// Blink detector
export const BLINK = {
  minClosedFrames: 2,
  slowFrameGapMs: 90, // on slow machines one closed frame can already last this long
  maxClosedMs: 500,
  windowMs: 60000,
  minSecondsForRate: 10,
  rateEveryMs: 1000,
}

// Distance
// Calibration ends at 90 samples, or at 10 s if at least 30 good samples were collected (slow machines).
export const DISTANCE = { smoothFrames: 5, calibrationSamples: 90, calibrationMinSamples: 30, calibrationTimeoutMs: 10000 }

// Strain score  100 * (0.4 b + 0.3 d + 0.3 t)
export const STRAIN = {
  wBlink: 0.4,
  wDistance: 0.3,
  wTime: 0.3,
  distanceFullAt: 0.3, // distanceRatio 1.3 -> d = 1
  lowBelow: 35,
  highAbove: 65,
  noFacePauseMs: 30000,
}

// Break rules
export const BREAK = {
  noticeSeconds: 10,
  ruleBHighSeconds: 60,
  ruleBMinMinutesSinceBreak: 5,
  settleMs: 1500, // target rests in the centre while the gaze offset is measured
  loopSeconds: 6.5, // time for one lap of the figure-eight
  retryDelayMs: 2600,
  skipAfterFailures: 3,
  }

// Gaze verifier (unvalidated design defaults, see spec section 16)
export const GAZE = {
  gainX: 5,
  gainY: 6,
  smoothing: 0.5,
}

// Monitoring loop
export const LOOP = { slowFrameMs: 50, uiEveryMs: 250, snapshotEveryMs: 10000 }

export const HISTORY = { snapshotRetentionDays: 30, dailyDays: 14, weeklyWeeks: 8 }
