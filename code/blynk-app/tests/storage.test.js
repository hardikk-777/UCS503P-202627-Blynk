import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { LocalStorageService } from '../src/services/LocalStorageService.js'
import { DEFAULT_SETTINGS } from '../src/config.js'
import { dayKey, weekStartKey } from '../src/lib/dates.js'

test('settings, calibration, sessions, summaries and clearing', async () => {
  const s = new LocalStorageService()
  assert.equal(await s.open(), true)
  assert.equal(await s.getSettings(), null)
  await s.saveSettings({ ...DEFAULT_SETTINGS, earThreshold: 0.19 })
  assert.equal((await s.getSettings()).earThreshold, 0.19)

  assert.equal(await s.getActiveCalibration(), null)
  const id1 = await s.saveCalibration({ baselineEyeSpan: 0.3, sampleCount: 90, createdAt: 1000 })
  const id2 = await s.saveCalibration({ baselineEyeSpan: 0.32, sampleCount: 90, createdAt: 2000 })
  const act = await s.getActiveCalibration()
  assert.equal(act.profileId, id2); assert.equal(act.baselineEyeSpan, 0.32); assert.notEqual(id1, id2)

  const t0 = new Date(2026, 10, 16, 10, 0, 0).getTime()
  const sid = await s.startSession({ startedAt: t0, calibrationProfileId: id2 })
  for (let i = 0; i < 6; i++) {
    await s.saveSnapshot({ sessionId: sid, timestamp: t0 + i * 10000, blinkRate: 10 + i, distanceRatio: 1.1, strainScore: 40, strainLevel: 'MODERATE' })
  }
  await s.saveSnapshot({ sessionId: sid, timestamp: t0 + 70000, blinkRate: null, distanceRatio: null, strainScore: 20, strainLevel: 'LOW' })
  await s.saveBreakRecord({ sessionId: sid, triggeredAt: t0 + 5000, endedAt: t0 + 40000, strainLevelAtTrigger: 'HIGH', attempts: 1, matchRatio: 0.8, verified: true })
  await s.saveBreakRecord({ sessionId: sid, triggeredAt: t0 + 6000, endedAt: t0 + 7000, strainLevelAtTrigger: 'HIGH', attempts: 1, matchRatio: 0.1, verified: false })
  await s.endSession(sid, t0 + 80000, 'user')
  assert.equal((await s.getSession(sid)).endedAt, t0 + 80000)

  await s.refreshSummaries(t0, t0 + 80000)
  const daily = await s.getSummaries('DAILY')
  assert.equal(daily.length, 1)
  assert.equal(daily[0].date, dayKey(t0))
  assert.equal(daily[0].breakCount, 2); assert.equal(daily[0].verifiedBreakCount, 1)
  assert.equal(daily[0].monitoredMinutes, 1.2) // 7 snapshots * 10 s
  assert.ok(Math.abs(daily[0].avgBlinkRate - 12.5) < 1e-9) // null rate ignored
  const weekly = await s.getSummaries('WEEKLY')
  assert.equal(weekly.length, 1); assert.equal(weekly[0].weekStart, weekStartKey(t0))
  assert.equal(weekly[0].breakCount, 2)

  const last = await s.getLastVerifiedBreak()
  assert.equal(last.verified, true); assert.equal(last.endedAt, t0 + 40000)
  assert.equal((await s.getBreakRecords()).length, 2)

  await s.clearAll()
  assert.equal((await s.getBreakRecords()).length, 0)
  assert.equal((await s.getSummaries('DAILY')).length, 0)
  assert.ok(await s.getActiveCalibration()) // kept
  assert.ok(await s.getSettings()) // kept
})

test('unavailable IndexedDB degrades safely', async () => {
  const s = new LocalStorageService(null)
  assert.equal(await s.open(), false)
  assert.equal(await s.getSettings(), null)
  assert.equal(await s.startSession({ startedAt: 1 }), null)
  assert.deepEqual(await s.getBreakRecords(), [])
  assert.equal(await s.saveBreakRecord({}), false)
})

test('old snapshots are pruned after 30 days', async () => {
  const s = new LocalStorageService()
  await s.open()
  const now = Date.now()
  await s.saveSnapshot({ sessionId: 1, timestamp: now - 40 * 86400000, blinkRate: 1, distanceRatio: 1, strainScore: 1, strainLevel: 'LOW' })
  await s.saveSnapshot({ sessionId: 1, timestamp: now - 1000, blinkRate: 1, distanceRatio: 1, strainScore: 1, strainLevel: 'LOW' })
  await s.pruneOldSnapshots()
  const tx = s.db.transaction('MetricSnapshot')
  const all = await new Promise((res) => { const r = tx.objectStore('MetricSnapshot').getAll(); r.onsuccess = () => res(r.result) })
  assert.equal(all.length, 1)
})
