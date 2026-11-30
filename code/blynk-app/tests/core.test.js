import test from 'node:test'
import assert from 'node:assert/strict'
import { makeFace, fakeStorage, W, H } from './helpers.js'
import { BlinkDetector } from '../src/core/BlinkDetector.js'
import { DistanceEstimator } from '../src/core/DistanceEstimator.js'
import { StrainAnalyzer } from '../src/core/StrainAnalyzer.js'
import { GazeVerifier } from '../src/core/GazeVerifier.js'
import { BreakController } from '../src/core/BreakController.js'
import { DEFAULT_SETTINGS as S, BREAK } from '../src/config.js'

test('EAR matches the geometry', () => {
  const b = new BlinkDetector(0.21)
  assert.ok(Math.abs(b.calculateEAR(makeFace({ ear: 0.3 }), W, H) - 0.3) < 1e-6)
  assert.ok(Math.abs(b.calculateEAR(makeFace({ ear: 0.1 }), W, H) - 0.1) < 1e-6)
})

function run(b, seq, startMs = 0, stepMs = 33) {
  let t = startMs
  for (const ear of seq) {
    b.markPresence(t, true)
    b.update(makeFace({ ear }), W, H, t)
    t += stepMs
  }
  return t
}

test('one blink is counted once, on closed -> open', () => {
  const b = new BlinkDetector(0.21)
  run(b, [0.3, 0.3, 0.1, 0.1, 0.1, 0.3, 0.3])
  assert.equal(b.totalBlinks, 1)
})
test('a one-frame dip is not a blink', () => {
  const b = new BlinkDetector(0.21)
  run(b, [0.3, 0.1, 0.3, 0.3])
  assert.equal(b.totalBlinks, 0)
})
test('a closure longer than 500 ms is not a blink', () => {
  const b = new BlinkDetector(0.21)
  run(b, [0.3, ...Array(20).fill(0.1), 0.3])
  assert.equal(b.totalBlinks, 0)
})
test('blink rate: 15 blinks in 60 s of face time -> 15/min; staring lowers it; early -> null', () => {
  const b = new BlinkDetector(0.21)
  let t = 0
  for (let s = 0; s < 60; s++) {
    // every 4th second contains a blink
    const seq = s % 4 === 0 ? [0.3, 0.1, 0.1, 0.1, 0.3] : [0.3, 0.3, 0.3, 0.3, 0.3]
    t = run(b, seq, s * 1000)
    b.markPresence(s * 1000 + 500, true)
    if (s === 5) assert.equal(b.getBlinkRate(s * 1000 + 600), null)
  }
  assert.equal(Math.round(b.getBlinkRate(59999)), 15)
  // 30 more seconds of staring (no blinks): rate must fall, not stay at 15
  for (let s = 60; s < 90; s++) run(b, [0.3, 0.3, 0.3], s * 1000)
  assert.ok(b.getBlinkRate(89999) < 10)
})
test('time without a face does not lower the blink rate', () => {
  const b = new BlinkDetector(0.21)
  for (let s = 0; s < 20; s++) run(b, s % 2 === 0 ? [0.3, 0.1, 0.1, 0.1, 0.3] : [0.3, 0.3], s * 1000)
  const before = b.getBlinkRate(19999)
  const after = b.getBlinkRate(49999) // 30 s with no face marked
  assert.ok(after >= before - 1, `before ${before} after ${after}`)
})

test('distance ratio = current / baseline (closer -> above 1)', () => {
  const d = new DistanceEstimator(1.15)
  d.setBaseline(d.measureEyeSpan(makeFace({ span: 0.3 }), W, H))
  d.reset()
  const near = d.estimateRatio(d.measureEyeSpan(makeFace({ span: 0.36 }), W, H))
  assert.ok(Math.abs(near - 1.2) < 1e-6)
  assert.equal(d.isTooClose(near), true)
  d.reset()
  const far = d.estimateRatio(d.measureEyeSpan(makeFace({ span: 0.24 }), W, H))
  assert.ok(far < 1 && !d.isTooClose(far))
  assert.equal(new DistanceEstimator(1.15).estimateRatio(0.3), null)
})

test('strain score, levels and uncalibrated rescale', () => {
  const a = new StrainAnalyzer(S, 0)
  assert.equal(a.computeScore({ blinkRate: 15, distanceRatio: 1, minutesSinceBreak: 0 }), 0)
  // b=1 (rate 0), d=1 (ratio 1.3), t=1 -> 100
  assert.ok(Math.abs(a.computeScore({ blinkRate: 0, distanceRatio: 1.3, minutesSinceBreak: 20 }) - 100) < 1e-9)
  // uncalibrated: weights 0.4/0.7 and 0.3/0.7 -> full strain still 100
  assert.ok(Math.abs(a.computeScore({ blinkRate: 0, distanceRatio: null, minutesSinceBreak: 20 }) - 100) < 1e-9)
  assert.equal(a.classify(34.9), 'LOW'); assert.equal(a.classify(35), 'MODERATE')
  assert.equal(a.classify(65), 'MODERATE'); assert.equal(a.classify(65.1), 'HIGH')
})
test('break clock pauses after 30 s without a face and resets after a break', () => {
  const a = new StrainAnalyzer(S, 0)
  let r
  for (let t = 0; t <= 120000; t += 1000) r = a.analyze({ blinkRate: 15, distanceRatio: 1, facePresent: t < 30000, now: t })
  // 120 s elapsed, ~90 s absent of which the last 90-30=60 s paused -> about 1 min counted... must be < 2 min
  assert.ok(r.minutesSinceBreak < 1.2, String(r.minutesSinceBreak))
  a.markBreakCompleted(120000)
  assert.equal(a.analyze({ blinkRate: 15, distanceRatio: 1, facePresent: true, now: 120000 }).minutesSinceBreak, 0)
})
test('stored break only counts when recent', () => {
  const a = new StrainAnalyzer(S, 0)
  a.seedLastBreak(1000, 30 * 60000); assert.equal(a.lastBreakTime, 30 * 60000)
  a.seedLastBreak(25 * 60000, 30 * 60000); assert.equal(a.lastBreakTime, 25 * 60000)
})

test('gaze direction: looking to the user\'s right gives +x, down gives +y; no iris data gives null', () => {
  const g = new GazeVerifier(S)
  assert.ok(g.estimateGaze(makeFace({ irisH: 0.35 })).x > 0.3)
  g.reset()
  assert.ok(g.estimateGaze(makeFace({ irisV: 0.65 })).y > 0.3)
  g.reset()
  assert.equal(g.estimateGaze(Array(468).fill({ x: 0, y: 0 })), null)
})

test('gaze score: following the dot (even with delay, wrong scale and offset) passes; staring and noise fail', () => {
  const mk = () => new GazeVerifier(S)
  const targetX = (t) => 0.85 * Math.sin((2 * Math.PI * t) / 6500)
  const run = (gazeFn, seed = 1) => {
    const g = mk(); let r = seed
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647 - 0.5)
    for (let t = 0; t < 20000; t += 66) g.accumulate(t, { x: gazeFn(t, rnd), y: 0 }, { x: targetX(t), y: 0 })
    return g.evaluate()
  }
  const follow = run((t, n) => 0.4 * targetX(t - 300) + 0.2 + 0.02 * n()) // 40% scale, +0.2 offset, 300 ms late
  assert.ok(follow.verified && follow.matchRatio > 0.9, JSON.stringify(follow))
  const mirrored = run((t, n) => -targetX(t) + 0.02 * n())
  assert.ok(mirrored.verified, 'mirrored camera still passes')
  const stare = run((t, n) => 0.03 * n())
  assert.equal(stare.verified, false); assert.equal(stare.reason, 'follow')
  const g = mk()
  for (let t = 0; t < 20000; t += 66) g.accumulate(t, null, { x: targetX(t), y: 0 })
  assert.equal(g.evaluate().reason, 'face')
  const wander = run((t) => 0.8 * Math.sin((2 * Math.PI * t) / 3100) + 0.3 * Math.sin((2 * Math.PI * t) / 1700)) // moves, but not with the dot
  assert.equal(wander.verified, false, JSON.stringify(wander))
})

function newBreak() {
  const storage = fakeStorage()
  const strain = new StrainAnalyzer(S, 0)
  const bc = new BreakController({ settings: S, strainAnalyzer: strain, storage, getSessionId: () => 7 })
  return { bc, storage, strain }
}

test('trigger rules A and B', () => {
  const { bc } = newBreak()
  assert.equal(bc.evaluateTrigger({ level: 'LOW', minutesSinceBreak: 25 }, 1000), false)
  assert.equal(bc.evaluateTrigger({ level: 'MODERATE', minutesSinceBreak: 19 }, 2000), false)
  assert.equal(bc.evaluateTrigger({ level: 'MODERATE', minutesSinceBreak: 20 }, 3000), true)
  const b2 = newBreak().bc
  assert.equal(b2.evaluateTrigger({ level: 'HIGH', minutesSinceBreak: 6 }, 0), false)
  assert.equal(b2.evaluateTrigger({ level: 'HIGH', minutesSinceBreak: 6 }, 60000), true)
  const b3 = newBreak().bc
  b3.evaluateTrigger({ level: 'HIGH', minutesSinceBreak: 2 }, 0)
  assert.equal(b3.evaluateTrigger({ level: 'HIGH', minutesSinceBreak: 2 }, 70000), false) // under 5 min
  assert.equal(b3.evaluateTrigger({ level: 'HIGH', minutesSinceBreak: 30 }, 80000, true), false) // calibrating
})

function followTarget(bc, t0, good) {
  let t = t0, res = null
  const end = t0 + BREAK.settleMs + S.breakDurationSeconds * 1000 + 100
  while (t <= end && !res) {
    const tg = bc.getTargetPosition(t)
    // synthesise the iris position that maps to the target (invert estimateGaze, gains 5 and 6)
    const face = good ? makeFace({ irisH: 0.5 - tg.x / 5, irisV: 0.5 + tg.y / 6 }) : makeFace()
    res = bc.processExerciseFrame(face, true, t)
    t += 33
  }
  return { res, t }
}

test('full break: verified unlock saves a verified record and resets the strain clock', () => {
  const { bc, storage, strain } = newBreak()
  bc.showNotice(0, 'HIGH')
  assert.equal(bc.phase, 'notice')
  bc.tick(9000); assert.equal(bc.phase, 'notice')
  bc.tick(10000); assert.equal(bc.phase, 'ready')
  bc.beginExercise(11000)
  const { res, t } = followTarget(bc, 11000, true)
  assert.ok(res && res.verified, JSON.stringify(res))
  assert.equal(bc.phase, 'complete')
  assert.equal(storage.saved.length, 1)
  assert.equal(storage.saved[0].verified, true)
  assert.equal(storage.saved[0].sessionId, 7)
    bc.tick(t + 3000); assert.equal(bc.phase, 'idle')
})
test('staring at one spot fails verification, screen stays locked, retry restarts', () => {
  const { bc, storage } = newBreak()
  bc.showNotice(0, 'HIGH'); bc.tick(10000); bc.beginExercise(11000)
  const { res, t } = followTarget(bc, 11000, false)
  assert.equal(res.verified, false)
  assert.equal(bc.phase, 'retry'); assert.equal(bc.attempts, 1); assert.equal(storage.saved.length, 0)
  bc.tick(t + BREAK.retryDelayMs + 10); assert.equal(bc.phase, 'exercise')
})
test('skip only after repeated failures; saved as unverified and the break interval restarts', () => {
  const { bc, storage, strain } = newBreak()
  bc.showNotice(0, 'HIGH'); bc.tick(10000); bc.beginExercise(11000)
  bc.skipBreak(12000); assert.equal(bc.phase, 'exercise') // not allowed yet
  bc.attempts = 3; bc.skipBreak(13000)
  assert.equal(bc.phase, 'idle'); assert.equal(storage.saved[0].verified, false)
  assert.equal(strain.lastBreakTime, 13000) // next 20 minutes start now
  assert.equal(strain.analyze({ blinkRate: 15, distanceRatio: 1, facePresent: true, now: 13000 }).minutesSinceBreak, 0)
})
test('hidden tab: notice countdown freezes, exercise returns to ready, nothing locks while away', () => {
  const { bc } = newBreak()
  bc.tick(0, true)
  bc.showNotice(1000, 'HIGH')
  for (let t = 2000; t <= 60000; t += 1000) bc.tick(t, false) // 59 s hidden
  assert.equal(bc.phase, 'notice')
  bc.tick(61000, true); assert.equal(bc.phase, 'notice') // countdown restarts from where it froze
  for (let t = 62000; t <= 72000; t += 1000) bc.tick(t, true)
  assert.equal(bc.phase, 'ready')
  bc.beginExercise(73000); bc.tick(74000, false); assert.equal(bc.phase, 'ready')
})
test('abandoning a running break saves it unverified; abandoning a notice saves nothing', () => {
  const a = newBreak(); a.bc.showNotice(0, 'HIGH'); a.bc.abandon(1000); assert.equal(a.storage.saved.length, 0)
  const b = newBreak(); b.bc.showNotice(0, 'HIGH'); b.bc.tick(10000); b.bc.abandon(11000)
  assert.equal(b.storage.saved.length, 1); assert.equal(b.storage.saved[0].verified, false)
})

test('slow cameras: a single closed frame at ~6 fps still counts, at 30 fps it does not', () => {
  const slow = new BlinkDetector(0.21)
  run(slow, [0.3, 0.3, 0.1, 0.3, 0.3], 0, 167)
  assert.equal(slow.totalBlinks, 1)
  const fast = new BlinkDetector(0.21)
  run(fast, [0.3, 0.3, 0.1, 0.3, 0.3], 0, 33)
  assert.equal(fast.totalBlinks, 0)
})
