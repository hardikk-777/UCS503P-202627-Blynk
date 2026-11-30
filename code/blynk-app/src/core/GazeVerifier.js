// GazeVerifier — checks that the user's eyes followed the moving target (FR-15).
//
// How it works: the iris position inside each eye gives a horizontal gaze signal. Instead of asking
// "is the gaze at the exact screen position of the dot" (which depends on unknown scale and offset
// for every face, camera and distance), we ask "does the gaze signal move together with the dot".
// That is a correlation over time, so it does not depend on scale or offset, and a delay of a few
// hundred milliseconds (eyes trail the dot) is allowed. Staring at one spot scores about zero.
import { LM, GAZE } from '../config.js'

function eyeRatios(lm, eye, irisIdx) {
  const iris = lm[irisIdx]
  const c1 = lm[eye.c1]
  const c2 = lm[eye.c2]
  const top = lm[eye.top]
  const bottom = lm[eye.bottom]
  const ax = c2.x - c1.x
  const ay = c2.y - c1.y
  const len2 = ax * ax + ay * ay || 1e-9
  const h = ((iris.x - c1.x) * ax + (iris.y - c1.y) * ay) / len2 // 0..1 between the eye corners
  const v = (iris.y - top.y) / (bottom.y - top.y || 1e-9) // 0..1 between the lids
  return { h, v }
}

function pearson(a, b) {
  const n = a.length
  if (n < 3) return 0
  let ma = 0
  let mb = 0
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i] }
  ma /= n; mb /= n
  let sab = 0, saa = 0, sbb = 0
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma
    const db = b[i] - mb
    sab += da * db; saa += da * da; sbb += db * db
  }
  if (saa < 1e-6 || sbb < 1e-6) return 0 // no movement at all, so nothing to correlate
  return sab / Math.sqrt(saa * sbb)
}

// index of the sample whose time is closest to t
function nearest(times, t) {
  let lo = 0
  let hi = times.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] < t) lo = mid + 1
    else hi = mid
  }
  if (lo > 0 && Math.abs(times[lo - 1] - t) < Math.abs(times[lo] - t)) return lo - 1
  return lo
}

export class GazeVerifier {
  constructor(settings) {
    this.setSettings(settings)
    this.reset()
  }

  // gazeTolerance is the delay allowed between the dot and the eyes: 0.15 -> 450 ms.
  setSettings(settings) {
    this.maxLagMs = settings.gazeTolerance * 3000
    this.passRatio = settings.gazePassRatio
  }

  reset() {
    this.samples = [] // { t, gx, tx }
    this.framesTotal = 0
    this.smoothed = null
    this.liveScore = 0
  }

  // Horizontal and vertical gaze, roughly -1..1 (x to the user's right, y down), or null.
  // Needs the 478-point model (the last 10 points are the irises).
  estimateGaze(landmarks) {
    if (!landmarks || landmarks.length < 478) return null
    const a = eyeRatios(landmarks, LM.EYE_A, LM.IRIS_A)
    const b = eyeRatios(landmarks, LM.EYE_B, LM.IRIS_B)
    const raw = { x: -((a.h + b.h) / 2 - 0.5) * GAZE.gainX, y: ((a.v + b.v) / 2 - 0.5) * GAZE.gainY }
    const s = this.smoothed
    this.smoothed = s ? { x: s.x + GAZE.smoothing * (raw.x - s.x), y: s.y + GAZE.smoothing * (raw.y - s.y) } : raw
    return { ...this.smoothed }
  }

  // Records one frame. gaze is null when no face was seen (counts as a miss).
  accumulate(now, gaze, target) {
    this.framesTotal += 1
    if (gaze) this.samples.push({ t: now, gx: gaze.x, tx: target.x })
  }

  // Best correlation between gaze and the (delayed) target over the given samples. 0..1
  score(samples) {
    if (samples.length < 10) return 0
    const times = samples.map((s) => s.t)
    const gx = samples.map((s) => s.gx)
    let best = 0
    for (let lag = 0; lag <= this.maxLagMs + 1; lag += 100) {
      const g = []
      const t = []
      for (let i = 0; i < samples.length; i++) {
        const j = nearest(times, times[i] - lag)
        if (Math.abs(times[j] - (times[i] - lag)) > 250) continue // no target sample near that time
        g.push(gx[i])
        t.push(samples[j].tx)
      }
      // |r| so a mirrored camera feed cannot flip the sign and make everyone fail
      best = Math.max(best, Math.abs(pearson(g, t)))
    }
    return best
  }

  // Live feedback for the meter: are the last 3 seconds following the dot?
  compare(now) {
    const recent = this.samples.filter((s) => s.t >= now - 3000)
    this.liveScore = this.score(recent)
    return this.liveScore >= 0.5
  }

  getMatchRatio() {
    return this.score(this.samples)
  }

  evaluate() {
    const matchRatio = this.getMatchRatio()
    const coverage = this.framesTotal ? this.samples.length / this.framesTotal : 0
    const enough = this.samples.length >= 15
    let reason = null
    if (!enough || coverage < 0.5) reason = 'face'
    else if (matchRatio < this.passRatio) reason = 'follow'
    return {
      verified: reason === null,
      matchRatio: Math.round(matchRatio * 1000) / 1000,
      coverage: Math.round(coverage * 1000) / 1000,
      frames: this.framesTotal,
      reason,
    }
  }
}
