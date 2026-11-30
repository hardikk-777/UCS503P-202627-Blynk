// StrainAnalyzer — combines blink rate, distance and time since break into one score (FR-10).
// score = 100 * (0.4*b + 0.3*d + 0.3*t). Weights and cut-offs are design defaults (see config.js).
import { STRAIN } from '../config.js'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export class StrainAnalyzer {
  constructor(settings, startTime) {
    this.targetBlinkRate = settings.targetBlinkRate
    this.breakIntervalMinutes = settings.breakIntervalMinutes
    this.lastBreakTime = startTime
    this.pausedMs = 0
    this.absentMs = 0
    this.lastTick = startTime
  }

  setSettings(settings) {
    this.targetBlinkRate = settings.targetBlinkRate
    this.breakIntervalMinutes = settings.breakIntervalMinutes
  }

  // Use the stored last verified break only if it is recent enough to still count.
  seedLastBreak(storedEndedAt, now) {
    if (storedEndedAt && now - storedEndedAt < this.breakIntervalMinutes * 60000) {
      this.lastBreakTime = storedEndedAt
    } else {
      this.lastBreakTime = now
    }
    this.pausedMs = 0
  }

  computeScore({ blinkRate, distanceRatio, minutesSinceBreak }) {
    const b = blinkRate === null || blinkRate === undefined ? 0 : clamp((this.targetBlinkRate - blinkRate) / this.targetBlinkRate, 0, 1)
    const t = clamp(minutesSinceBreak / this.breakIntervalMinutes, 0, 1)
    let wB = STRAIN.wBlink
    let wD = STRAIN.wDistance
    let wT = STRAIN.wTime
    let d = 0
    if (distanceRatio === null || distanceRatio === undefined) {
      // Uncalibrated: drop the distance term and rescale the others so they still sum to 1.
      const rest = wB + wT
      wB /= rest
      wT /= rest
      wD = 0
    } else {
      d = clamp((distanceRatio - 1.0) / STRAIN.distanceFullAt, 0, 1)
    }
    return 100 * (wB * b + wD * d + wT * t)
  }

  classify(score) {
    if (score < STRAIN.lowBelow) return 'LOW'
    if (score <= STRAIN.highAbove) return 'MODERATE'
    return 'HIGH'
  }

  // Called every frame. The break clock pauses once no face has been seen for 30 s.
  analyze({ blinkRate, distanceRatio, facePresent, now }) {
    const dt = Math.max(0, now - this.lastTick)
    this.lastTick = now
    if (facePresent) this.absentMs = 0
    else this.absentMs += dt
    if (this.absentMs > STRAIN.noFacePauseMs) this.pausedMs += dt
    const minutesSinceBreak = Math.max(0, (now - this.lastBreakTime - this.pausedMs) / 60000)
    const score = this.computeScore({ blinkRate, distanceRatio, minutesSinceBreak })
    return { score, level: this.classify(score), minutesSinceBreak }
  }

  markBreakCompleted(now) {
    this.lastBreakTime = now
    this.pausedMs = 0
  }
}
