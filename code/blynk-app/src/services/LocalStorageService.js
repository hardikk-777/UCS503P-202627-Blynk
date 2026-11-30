// LocalStorageService — the only code that touches IndexedDB (7 object stores, see spec section 10).
// Stores only derived metrics, break records, calibration and settings. Never video or landmarks.
// Note: IndexedDB cannot use booleans as index keys, so CalibrationProfile.isActive is stored as 1 or 0.
import { DEFAULT_SETTINGS, HISTORY } from '../config.js'
import { dayKey, dayStartMs, dayEndMs, weekStartKey, addDays } from '../lib/dates.js'

const DB_NAME = 'blynk-db'
const DB_VERSION = 1
const HISTORY_STORES = ['MonitoringSession', 'MetricSnapshot', 'BreakRecord', 'DailySummary', 'WeeklySummary']

const wrap = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const done = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'))
  })

const avg = (rows, key) => {
  const vals = rows.map((r) => r[key]).filter((v) => typeof v === 'number' && Number.isFinite(v))
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null
}

export class LocalStorageService {
  constructor(idbFactory, dbName = DB_NAME) {
    this.dbName = dbName
    this.idb = idbFactory !== undefined ? idbFactory : typeof indexedDB !== 'undefined' ? indexedDB : null
    this.db = null
    this.available = false
    this.error = null
  }

  async open() {
    if (this.db) return true
    if (!this.idb) {
      this.error = new Error('IndexedDB is not available in this browser')
      return false
    }
    try {
      this.db = await new Promise((resolve, reject) => {
        const req = this.idb.open(this.dbName, DB_VERSION)
        req.onupgradeneeded = () => {
          const db = req.result
          const cal = db.createObjectStore('CalibrationProfile', { keyPath: 'profileId', autoIncrement: true })
          cal.createIndex('isActive', 'isActive')
          db.createObjectStore('UserSettings', { keyPath: 'settingsId' })
          const ses = db.createObjectStore('MonitoringSession', { keyPath: 'sessionId', autoIncrement: true })
          ses.createIndex('startedAt', 'startedAt')
          const snap = db.createObjectStore('MetricSnapshot', { keyPath: 'snapshotId', autoIncrement: true })
          snap.createIndex('sessionId', 'sessionId')
          snap.createIndex('timestamp', 'timestamp')
          const br = db.createObjectStore('BreakRecord', { keyPath: 'breakId', autoIncrement: true })
          br.createIndex('sessionId', 'sessionId')
          br.createIndex('triggeredAt', 'triggeredAt')
          db.createObjectStore('DailySummary', { keyPath: 'date' })
          db.createObjectStore('WeeklySummary', { keyPath: 'weekStart' })
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
        req.onblocked = () => reject(new Error('Database upgrade blocked'))
      })
      this.available = true
      this.pruneOldSnapshots().catch(() => {})
      return true
    } catch (e) {
      this.error = e
      this.db = null
      this.available = false
      return false
    }
  }

  // ---- calibration
  async saveCalibration({ baselineEyeSpan, sampleCount, createdAt }) {
    if (!this.db) return null
    const tx = this.db.transaction('CalibrationProfile', 'readwrite')
    const store = tx.objectStore('CalibrationProfile')
    const all = await wrap(store.getAll())
    for (const p of all) {
      if (p.isActive) store.put({ ...p, isActive: 0 })
    }
    const id = await wrap(store.add({ createdAt, baselineEyeSpan, sampleCount, isActive: 1 }))
    await done(tx)
    return id
  }

  async getActiveCalibration() {
    if (!this.db) return null
    const rows = await wrap(this.db.transaction('CalibrationProfile').objectStore('CalibrationProfile').index('isActive').getAll(1))
    if (!rows.length) return null
    rows.sort((a, b) => b.createdAt - a.createdAt)
    return { ...rows[0], isActive: true }
  }

  // ---- settings
  async saveSettings(settings) {
    if (!this.db) return false
    const tx = this.db.transaction('UserSettings', 'readwrite')
    tx.objectStore('UserSettings').put({ ...settings, settingsId: 'default', updatedAt: Date.now() })
    await done(tx)
    return true
  }

  async getSettings() {
    if (!this.db) return null
    const row = await wrap(this.db.transaction('UserSettings').objectStore('UserSettings').get('default'))
    return row ? { ...DEFAULT_SETTINGS, ...row } : null
  }

  // ---- sessions
  async startSession({ startedAt, calibrationProfileId, name = '' }) {
    if (!this.db) return null
    const tx = this.db.transaction('MonitoringSession', 'readwrite')
    const id = await wrap(
      tx.objectStore('MonitoringSession').add({ startedAt, endedAt: null, calibrationProfileId: calibrationProfileId ?? null, endReason: null, name: String(name || '').trim().slice(0, 40) }),
    )
    await done(tx)
    return id
  }

  async endSession(sessionId, endedAt, endReason = 'user') {
    if (!this.db || sessionId == null) return false
    const tx = this.db.transaction('MonitoringSession', 'readwrite')
    const store = tx.objectStore('MonitoringSession')
    const row = await wrap(store.get(sessionId))
    if (row && row.endedAt == null) store.put({ ...row, endedAt, endReason })
    await done(tx)
    return true
  }

  async renameSession(sessionId, name) {
    if (!this.db || sessionId == null) return false
    const tx = this.db.transaction('MonitoringSession', 'readwrite')
    const store = tx.objectStore('MonitoringSession')
    const row = await wrap(store.get(sessionId))
    if (row) store.put({ ...row, name: String(name || '').trim().slice(0, 40) })
    await done(tx)
    return !!row
  }

  async getSession(sessionId) {
    if (!this.db || sessionId == null) return null
    return (await wrap(this.db.transaction('MonitoringSession').objectStore('MonitoringSession').get(sessionId))) || null
  }

  // ---- snapshots and breaks
  async saveSnapshot(snap) {
    if (!this.db || snap.sessionId == null) return false
    const tx = this.db.transaction('MetricSnapshot', 'readwrite')
    tx.objectStore('MetricSnapshot').add(snap)
    await done(tx)
    return true
  }

  async saveBreakRecord(rec) {
    if (!this.db) return false
    const tx = this.db.transaction('BreakRecord', 'readwrite')
    tx.objectStore('BreakRecord').add(rec)
    await done(tx)
    return true
  }

  async getLastVerifiedBreak() {
    if (!this.db) return null
    const store = this.db.transaction('BreakRecord').objectStore('BreakRecord')
    return new Promise((resolve, reject) => {
      const req = store.index('triggeredAt').openCursor(null, 'prev')
      req.onsuccess = () => {
        const cur = req.result
        if (!cur) return resolve(null)
        if (cur.value.verified) return resolve(cur.value)
        cur.continue()
      }
      req.onerror = () => reject(req.error)
    })
  }

  async getBreakRecords(limit = 50) {
    if (!this.db) return []
    const all = await wrap(this.db.transaction('BreakRecord').objectStore('BreakRecord').getAll())
    return all.sort((a, b) => b.triggeredAt - a.triggeredAt).slice(0, limit)
  }

  // ---- today's sessions (for the productivity view)
  async getDaySessions(key, liveSessionId = null, now = Date.now()) {
    if (!this.db) return []
    const start = dayStartMs(key)
    const end = dayEndMs(key)
    const tx = this.db.transaction(['MonitoringSession', 'MetricSnapshot', 'BreakRecord'])
    const sessions = await wrap(tx.objectStore('MonitoringSession').index('startedAt').getAll(IDBKeyRange.bound(start, end, false, true)))
    const out = []
    for (const s of sessions) {
      const snaps = await wrap(tx.objectStore('MetricSnapshot').index('sessionId').getAll(s.sessionId))
      const breaks = await wrap(tx.objectStore('BreakRecord').index('sessionId').getAll(s.sessionId))
      const live = s.sessionId === liveSessionId
      const lastSnap = snaps.length ? Math.max(...snaps.map((x) => x.timestamp)) : s.startedAt
      const endedAt = s.endedAt != null ? s.endedAt : live ? now : lastSnap // a session that was never closed ends at its last snapshot
      out.push({
        sessionId: s.sessionId,
        name: s.name || '',
        startedAt: s.startedAt,
        endedAt,
        live,
        minutes: Math.max(0, (endedAt - s.startedAt) / 60000),
        avgStrain: avg(snaps, 'strainScore'),
        breakCount: breaks.length,
        verifiedBreaks: breaks.filter((b) => b.verified).length,
      })
    }
    return out.sort((a, b) => a.startedAt - b.startedAt)
  }

  // ---- summaries
  async getSummaries(kind) {
    if (!this.db) return []
    const isDaily = kind === 'DAILY'
    const name = isDaily ? 'DailySummary' : 'WeeklySummary'
    const key = isDaily ? 'date' : 'weekStart'
    const all = await wrap(this.db.transaction(name).objectStore(name).getAll())
    all.sort((a, b) => (a[key] < b[key] ? -1 : 1))
    return all.slice(-(isDaily ? HISTORY.dailyDays : HISTORY.weeklyWeeks))
  }

  async upsertDailySummary(key) {
    if (!this.db) return null
    const start = dayStartMs(key)
    const end = dayEndMs(key)
    const tx = this.db.transaction(['MetricSnapshot', 'BreakRecord', 'DailySummary'], 'readwrite')
    const snaps = await wrap(tx.objectStore('MetricSnapshot').index('timestamp').getAll(IDBKeyRange.bound(start, end, false, true)))
    const breaks = await wrap(tx.objectStore('BreakRecord').index('triggeredAt').getAll(IDBKeyRange.bound(start, end, false, true)))
    if (!snaps.length && !breaks.length) {
      await done(tx)
      return null
    }
    const row = {
      date: key,
      avgBlinkRate: avg(snaps, 'blinkRate'),
      avgDistanceRatio: avg(snaps, 'distanceRatio'),
      avgStrainScore: avg(snaps, 'strainScore'),
      monitoredMinutes: Math.round(((snaps.length * 10) / 60) * 10) / 10,
      breakCount: breaks.length,
      verifiedBreakCount: breaks.filter((b) => b.verified).length,
    }
    tx.objectStore('DailySummary').put(row)
    await done(tx)
    return row
  }

  async upsertWeeklySummary(weekStart) {
    if (!this.db) return null
    const endKey = addDays(weekStart, 6)
    const tx = this.db.transaction(['DailySummary', 'WeeklySummary'], 'readwrite')
    const days = await wrap(tx.objectStore('DailySummary').getAll(IDBKeyRange.bound(weekStart, endKey)))
    if (!days.length) {
      await done(tx)
      return null
    }
    const totalMin = days.reduce((s, d) => s + d.monitoredMinutes, 0)
    const weighted = (key) => {
      const rows = days.filter((d) => typeof d[key] === 'number' && d.monitoredMinutes > 0)
      const w = rows.reduce((s, d) => s + d.monitoredMinutes, 0)
      return w ? rows.reduce((s, d) => s + d[key] * d.monitoredMinutes, 0) / w : null
    }
    const row = {
      weekStart,
      avgBlinkRate: weighted('avgBlinkRate'),
      avgDistanceRatio: weighted('avgDistanceRatio'),
      avgStrainScore: weighted('avgStrainScore'),
      monitoredMinutes: Math.round(totalMin * 10) / 10,
      breakCount: days.reduce((s, d) => s + d.breakCount, 0),
      verifiedBreakCount: days.reduce((s, d) => s + d.verifiedBreakCount, 0),
    }
    tx.objectStore('WeeklySummary').put(row)
    await done(tx)
    return row
  }

  // Recompute the summaries for every day a session touched, plus the weeks they belong to.
  async refreshSummaries(fromTs, toTs) {
    if (!this.db) return
    const days = []
    for (let k = dayKey(fromTs); k <= dayKey(toTs); k = addDays(k, 1)) days.push(k)
    for (const k of days) await this.upsertDailySummary(k)
    for (const w of new Set(days.map((k) => weekStartKey(dayStartMs(k))))) await this.upsertWeeklySummary(w)
  }

  // ---- housekeeping
  async pruneOldSnapshots() {
    if (!this.db) return
    const cutoff = Date.now() - HISTORY.snapshotRetentionDays * 86400000
    const tx = this.db.transaction('MetricSnapshot', 'readwrite')
    const store = tx.objectStore('MetricSnapshot')
    await new Promise((resolve, reject) => {
      const req = store.index('timestamp').openCursor(IDBKeyRange.upperBound(cutoff, true))
      req.onsuccess = () => {
        const cur = req.result
        if (!cur) return resolve()
        cur.delete()
        cur.continue()
      }
      req.onerror = () => reject(req.error)
    })
    await done(tx)
  }

  // Clears history only. Calibration and settings are kept.
  async clearAll() {
    if (!this.db) return false
    const tx = this.db.transaction(HISTORY_STORES, 'readwrite')
    HISTORY_STORES.forEach((s) => tx.objectStore(s).clear())
    await done(tx)
    return true
  }
}
