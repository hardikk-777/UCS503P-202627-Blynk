// BreakController — decides when a break is due, runs the locked exercise and unlocks (FR-13..FR-16).
// Phases: idle -> notice (10 s) -> ready -> exercise -> (retry -> exercise)* -> complete -> idle
import { BREAK } from '../config.js'
import { GazeVerifier } from './GazeVerifier.js'

export class BreakController {
  constructor({ settings, strainAnalyzer, storage, getSessionId, onSaveError }) {
    this.breakIntervalMinutes = settings.breakIntervalMinutes
    this.breakDurationSeconds = settings.breakDurationSeconds
    this.strain = strainAnalyzer
    this.storage = storage
    this.getSessionId = getSessionId
    this.onSaveError = onSaveError || (() => {})
    this.gaze = new GazeVerifier(settings)
    this.phase = 'idle'
    this.attempts = 0
    this.highSince = null
    this.lastTickAt = 0
    this.noticeEndsAt = 0
    this.exerciseStart = 0
    this.retryAt = 0
    this.completeUntil = 0
    this.triggeredAt = 0
    this.levelAtTrigger = 'LOW'
    this.liveGaze = null
    this.liveMatched = false
    this.lastResult = null
  }

  setSettings(settings) {
    this.breakIntervalMinutes = settings.breakIntervalMinutes
    this.breakDurationSeconds = settings.breakDurationSeconds
    this.gaze.setSettings(settings)
  }

  isLocked() {
    return this.phase === 'ready' || this.phase === 'exercise' || this.phase === 'retry' || this.phase === 'complete'
  }

  // Rule A: interval elapsed and strain is MODERATE or HIGH.
  // Rule B: strain HIGH for 60 s in a row and at least 5 minutes since the last break.
  evaluateTrigger(reading, now, calibrating = false) {
    if (reading.level === 'HIGH') {
      if (this.highSince === null) this.highSince = now
    } else {
      this.highSince = null
    }
    if (this.phase !== 'idle' || calibrating) return false
    const ruleA = reading.minutesSinceBreak >= this.breakIntervalMinutes && reading.level !== 'LOW'
    const ruleB =
      this.highSince !== null &&
      (now - this.highSince) / 1000 >= BREAK.ruleBHighSeconds &&
      reading.minutesSinceBreak >= BREAK.ruleBMinMinutesSinceBreak
    return ruleA || ruleB
  }

  showNotice(now, level) {
    this.phase = 'notice'
    this.noticeEndsAt = now + BREAK.noticeSeconds * 1000
    this.triggeredAt = now
    this.levelAtTrigger = level
    this.attempts = 0
    this.lastResult = null
    this.highSince = null
  }

  // Called every frame: moves between timed phases.
  // While the tab is hidden the user cannot see anything, so the notice countdown is frozen and a
  // running exercise goes back to the "ready" screen. They continue when they come back.
  tick(now, visible = true) {
    const dt = this.lastTickAt ? now - this.lastTickAt : 0
    this.lastTickAt = now
    if (!visible) {
      if (this.phase === 'notice') this.noticeEndsAt += dt
      else if (this.phase === 'exercise' || this.phase === 'retry') this.phase = 'ready'
      return
    }
    if (this.phase === 'notice' && now >= this.noticeEndsAt) this.phase = 'ready'
    else if (this.phase === 'retry' && now >= this.retryAt) this.beginExercise(now)
    else if (this.phase === 'complete' && now >= this.completeUntil) this.phase = 'idle'
  }

  beginExercise(now) {
    this.phase = 'exercise'
    this.exerciseStart = now
    this.gaze.reset()
    this.liveGaze = null
    this.liveMatched = false
  }

  // Target position in [-1, 1] (x right, y down). Rests in the centre first, then draws a figure-eight.
  getTargetPosition(now) {
    const elapsed = now - this.exerciseStart
    if (elapsed < BREAK.settleMs) return { x: 0, y: 0 }
    const t = (elapsed - BREAK.settleMs) / 1000
    const theta = (2 * Math.PI * t) / BREAK.loopSeconds
    return { x: 0.85 * Math.sin(theta), y: 0.45 * Math.sin(2 * theta) }
  }

  // Called each frame while phase === 'exercise'.
  processExerciseFrame(landmarks, present, now) {
    if (this.phase !== 'exercise') return null
    const elapsed = now - this.exerciseStart
    const gaze = present ? this.gaze.estimateGaze(landmarks) : null
    this.liveGaze = gaze
    if (elapsed < BREAK.settleMs) return null // the dot rests in the centre first
    const target = this.getTargetPosition(now)
    this.gaze.accumulate(now, gaze, target) // a frame with no face counts as a miss
    this.liveMatched = this.gaze.compare(now)
    if (elapsed >= BREAK.settleMs + this.breakDurationSeconds * 1000) {
      const result = this.gaze.evaluate()
      this.handleVerificationResult(result, now)
      return result
    }
    return null
  }

  handleVerificationResult(result, now) {
    this.lastResult = result
    if (result.verified) {
      this.unlockScreen(now, result)
    } else {
      this.attempts += 1
      this.gaze.reset()
      this.phase = 'retry'
      this.retryAt = now + BREAK.retryDelayMs
    }
  }

  unlockScreen(now, result) {
    this.phase = 'complete'
    this.completeUntil = now + 2200
    this.strain.markBreakCompleted(now)
    this.recordBreak({ verified: true, endedAt: now, matchRatio: result ? result.matchRatio : 0 })
  }

  // Safety valve: after repeated failures the user may leave. It is saved as unverified, and the
  // break interval starts again from now so the same break is not asked for repeatedly.
  canSkip() {
    return this.attempts >= BREAK.skipAfterFailures
  }

  skipBreak(now) {
    if (!this.canSkip()) return
    this.recordBreak({ verified: false, endedAt: now, matchRatio: this.lastResult ? this.lastResult.matchRatio : 0 })
    this.strain.markBreakCompleted(now)
    this.phase = 'idle'
  }

  // Session stopped or page closed while a break was running: save it as unverified.
  abandon(now) {
    let saved = Promise.resolve()
    if (this.phase === 'ready' || this.phase === 'exercise' || this.phase === 'retry') {
      saved = this.recordBreak({ verified: false, endedAt: now, matchRatio: this.lastResult ? this.lastResult.matchRatio : 0 })
    }
    this.phase = 'idle'
    return saved
  }

  recordBreak({ verified, endedAt, matchRatio }) {
    const record = {
      sessionId: this.getSessionId(),
      triggeredAt: this.triggeredAt,
      endedAt,
      strainLevelAtTrigger: this.levelAtTrigger,
      attempts: this.attempts + (verified ? 1 : 0),
      matchRatio: Math.round(matchRatio * 1000) / 1000,
      verified,
    }
    return Promise.resolve(this.storage.saveBreakRecord(record)).catch((e) => {
      this.onSaveError(e)
    })
  }

  // Plain object for the UI.
  snapshot(now) {
    const elapsed = now - this.exerciseStart
    const settling = this.phase === 'exercise' && elapsed < BREAK.settleMs
    const total = this.breakDurationSeconds * 1000
    const progress =
      this.phase === 'exercise' ? Math.min(1, Math.max(0, (elapsed - BREAK.settleMs) / total)) : this.phase === 'complete' ? 1 : 0
    return {
      phase: this.phase,
      noticeSecondsLeft: this.phase === 'notice' ? Math.max(0, Math.ceil((this.noticeEndsAt - now) / 1000)) : 0,
      attempts: this.attempts,
      canSkip: this.phase !== 'idle' && this.canSkip(),
      durationSeconds: this.breakDurationSeconds,
      secondsLeft: this.phase === 'exercise' ? Math.max(0, Math.ceil((BREAK.settleMs + total - elapsed) / 1000)) : 0,
      settling,
      progress,
      matched: this.liveMatched,
      faceSeen: this.liveGaze !== null,
      matchRatio: this.phase === 'exercise' ? Math.min(1, this.gaze.liveScore) : this.lastResult ? this.lastResult.matchRatio : 0,
      lastResult: this.lastResult,
    }
  }
}
