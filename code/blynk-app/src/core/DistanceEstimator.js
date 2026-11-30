// DistanceEstimator — screen distance as a ratio to a calibrated baseline (FR-04, FR-09).
// distanceRatio = currentEyeSpan / baselineEyeSpan. Above 1 means closer than at calibration.
import { LM, DISTANCE } from '../config.js'

export class DistanceEstimator {
  constructor(closeThreshold) {
    this.closeThreshold = closeThreshold
    this.baselineEyeSpan = null
    this.recentSpans = []
  }

  reset() {
    this.recentSpans = []
  }

  // Distance between the outer eye corners, as a fraction of frame width, smoothed over 5 frames.
  measureEyeSpan(landmarks, width, height) {
    const a = landmarks[LM.EYE_SPAN[0]]
    const b = landmarks[LM.EYE_SPAN[1]]
    const span = Math.hypot((a.x - b.x) * width, (a.y - b.y) * height) / width
    this.recentSpans.push(span)
    if (this.recentSpans.length > DISTANCE.smoothFrames) this.recentSpans.shift()
    return this.recentSpans.reduce((s, v) => s + v, 0) / this.recentSpans.length
  }

  setBaseline(span) {
    this.baselineEyeSpan = span
  }

  setCloseThreshold(value) {
    this.closeThreshold = value
  }

  estimateRatio(span) {
    if (!this.baselineEyeSpan) return null
    return span / this.baselineEyeSpan
  }

  isTooClose(ratio) {
    return ratio !== null && ratio !== undefined && ratio >= this.closeThreshold
  }
}
