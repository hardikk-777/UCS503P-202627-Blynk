// BlinkDetector — Eye Aspect Ratio, blink state machine and blinks per minute (FR-07, FR-08).
import { LM, BLINK } from '../config.js'

function dist(a, b, w, h) {
  const dx = (a.x - b.x) * w
  const dy = (a.y - b.y) * h
  return Math.hypot(dx, dy)
}

function eyeEAR(lm, idx, w, h) {
  const [p1, p2, p3, p4, p5, p6] = idx.map((i) => lm[i])
  const horizontal = dist(p1, p4, w, h)
  if (horizontal === 0) return 0
  return (dist(p2, p6, w, h) + dist(p3, p5, w, h)) / (2 * horizontal)
}

export class BlinkDetector {
  constructor(earThreshold) {
    this.earThreshold = earThreshold
    this.reset()
  }

  reset() {
    this.state = 'open' // open | closed
    this.closedFrames = 0
    this.closedSince = 0
    this.blinkTimes = []
    this.presence = new Map() // second -> true, used so time without a face never lowers the rate
    this.totalBlinks = 0
    this.prevTime = 0
  }

  setThreshold(value) {
    this.earThreshold = value
  }

  // Average EAR of both eyes. Coordinates are scaled to pixels so the ratio is not squashed.
  calculateEAR(landmarks, width, height) {
    return (eyeEAR(landmarks, LM.LEFT_EYE, width, height) + eyeEAR(landmarks, LM.RIGHT_EYE, width, height)) / 2
  }

  markPresence(now, present) {
    if (present) this.presence.set(Math.floor(now / 1000), true)
  }

  // Call once per frame that has a face. Returns { ear, blink }.
  update(landmarks, width, height, now) {
    const ear = this.calculateEAR(landmarks, width, height)
    const gap = this.prevTime ? now - this.prevTime : 0
    this.prevTime = now
    let blink = false
    if (ear < this.earThreshold) {
      if (this.closedFrames === 0) this.closedSince = now
      this.closedFrames += 1
      if (this.state === 'open' && (this.closedFrames >= BLINK.minClosedFrames || gap >= BLINK.slowFrameGapMs)) this.state = 'closed'
    } else {
      // A blink is counted once, when the eye goes from closed back to open.
      if (this.state === 'closed') {
        const closedMs = now - this.closedSince
        if (closedMs <= BLINK.maxClosedMs) {
          this.blinkTimes.push(now)
          this.totalBlinks += 1
          blink = true
        }
      }
      this.state = 'open'
      this.closedFrames = 0
    }
    return { ear, blink }
  }

  // Blinks per minute over the last 60 seconds of time the face was visible.
  // Called once a second, so the rate falls when the user stares without blinking.
  getBlinkRate(now) {
    const cutoff = now - BLINK.windowMs
    this.blinkTimes = this.blinkTimes.filter((t) => t >= cutoff)
    const nowSec = Math.floor(now / 1000)
    let presentSeconds = 0
    for (const sec of [...this.presence.keys()]) {
      if (sec < nowSec - 60) this.presence.delete(sec)
      else presentSeconds += 1
    }
    if (presentSeconds < BLINK.minSecondsForRate) return null
    return (this.blinkTimes.length * 60) / Math.min(60, presentSeconds)
  }
}
