// SettingsPanel — thresholds, visuals, calibration and data controls (FR-05, FR-19).
import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Database, Maximize2, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { DEFAULT_SETTINGS, SETTING_RANGES } from '../config.js'

// Returns an error message, or null when the value is acceptable.
export function validate(key, raw) {
  const r = SETTING_RANGES[key]
  if (!r) return null
  const v = Number(raw)
  if (raw === '' || Number.isNaN(v)) return 'Enter a number'
  if (v < r.min || v > r.max) return `Use a value from ${r.min} to ${r.max}`
  return null
}

function Field({ k, hint, settings, updateSetting }) {
  const r = SETTING_RANGES[k]
  const [draft, setDraft] = useState(String(settings[k]))
  const [error, setError] = useState(null)
  useEffect(() => { setDraft(String(settings[k])); setError(null) }, [settings[k]]) // eslint-disable-line
  const commit = (raw) => {
    setDraft(String(raw))
    const err = validate(k, raw)
    setError(err)
    if (!err) updateSetting(k, Number(raw))
  }
  const fill = `${((settings[k] - r.min) / (r.max - r.min)) * 100}%`
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={`s-${k}`}>{r.label}</label>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input aria-label={`${r.label} value`} className={`num ${error ? 'invalid' : ''}`} type="number" step={r.step} value={draft} onChange={(e) => commit(e.target.value)} onBlur={() => { if (error) { setDraft(String(settings[k])); setError(null) } }} />
          <span className="faint sm" style={{ minWidth: 28 }}>{r.unit}</span>
        </span>
      </div>
      <input id={`s-${k}`} type="range" min={r.min} max={r.max} step={r.step} value={settings[k]} style={{ '--fill': fill }} onChange={(e) => commit(e.target.value)} />
      {error ? <div className="err" role="alert">{error}</div> : hint && <small>{hint}</small>}
    </div>
  )
}

function ConfirmModal({ title, body, confirmLabel, onConfirm, onCancel }) {
  return (
    <motion.div className="modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true">
      <motion.div className="card modal" style={{ width: 'min(440px,100%)' }} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }}>
        <h3 className="display" style={{ fontSize: 22 }}>{title}</h3>
        <p className="muted" style={{ margin: '10px 0 20px' }}>{body}</p>
        <div className="cam-actions" style={{ marginTop: 0, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onCancel} autoFocus>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export function SettingsPanel() {
  const ctx = useSession()
  const { settings, applySettings, storage, calibration, status, setCalibrationOpen, notifyHistoryChanged, storageAvailable } = ctx
  const [confirm, setConfirm] = useState(null)
  const [note, setNote] = useState('')

  const loadSettings = async () => {
    const saved = await storage.getSettings()
    if (saved) applySettings(saved)
  }
  useEffect(() => { loadSettings().catch(() => {}) }, []) // eslint-disable-line

  const updateSetting = async (key, value) => {
    const next = { ...settings, [key]: value }
    applySettings(next)
    try { await storage.saveSettings(next) } catch (e) { setNote('Could not save settings on this device.') }
  }
  const resetToDefaults = async () => {
    applySettings({ ...DEFAULT_SETTINGS })
    try { await storage.saveSettings(DEFAULT_SETTINGS) } catch (e) { /* ignore */ }
    setNote('Settings reset to defaults.')
  }
  const clearHistory = async () => {
    await storage.clearAll()
    notifyHistoryChanged()
    setNote('History cleared. Calibration and settings were kept.')
  }

  const running = status === 'running'
  return (
    <>
      <div style={{ marginBottom: 22 }}>
        <h1 className="display" style={{ fontSize: 'clamp(26px, 3.5vw, 38px)', fontWeight: 600 }}>Settings</h1>
        <p className="muted" style={{ marginTop: 6 }}>Changes apply immediately and stay on this device.</p>
      </div>
      {!storageAvailable && <div className="banner warn"><div className="grow"><strong>Settings can't be saved</strong><span className="sm muted">This browser blocks local storage (private mode?). Defaults are used and history won't persist.</span></div></div>}
      <div className="settings-grid">
        <div className="card">
          <div className="card-title"><SlidersHorizontal size={16} />Detection</div>
          <Field settings={settings} updateSetting={updateSetting} k="earThreshold" hint="Lower values need a fuller eye closure to count as a blink." />
          <Field settings={settings} updateSetting={updateSetting} k="closeDistanceRatio" hint="How much closer than your baseline counts as too close." />
          <Field settings={settings} updateSetting={updateSetting} k="targetBlinkRate" hint="A comfortable blink rate while reading a screen is about 15 to 20 per minute." />
        </div>
        <div className="card">
          <div className="card-title"><Sparkles size={16} />Breaks and focus</div>
          <Field settings={settings} updateSetting={updateSetting} k="dailyFocusGoalMinutes" hint="Shown as your progress ring for today on the Monitor and History tabs." />
          <Field settings={settings} updateSetting={updateSetting} k="breakIntervalMinutes" hint="Time before Blynk starts looking for a good moment to ask for a break." />
          <Field settings={settings} updateSetting={updateSetting} k="breakDurationSeconds" hint="How long you follow the moving dot." />
          <Field settings={settings} updateSetting={updateSetting} k="gazeTolerance" hint="How far your eyes may lag behind the dot. Raise this if verification fails too often." />
          <Field settings={settings} updateSetting={updateSetting} k="gazePassRatio" hint="How closely your eye movement must match the dot's path (0 to 1)." />
        </div>
        <div className="card">
          <div className="card-title"><Maximize2 size={16} />Visuals and calibration</div>
          <div className="field-head" style={{ marginBottom: 4 }}>
            <label id="amb-label">Ambient background scene</label>
            <button className="switch" role="switch" aria-checked={settings.ambientVisualEnabled} aria-labelledby="amb-label" onClick={() => updateSetting('ambientVisualEnabled', !settings.ambientVisualEnabled)}><i /></button>
          </div>
          <small style={{ color: 'var(--text-3)', fontSize: 12.5 }}>A soft 3D orb that shifts from calm blue to red as strain rises.</small>
          <div className="field" style={{ marginTop: 14 }}>
            <div className="field-head" style={{ marginBottom: 0 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Baseline distance</div>
                <div className="sm faint">{calibration ? `Saved ${new Date(calibration.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : 'Not calibrated yet'}</div>
              </div>
              <button className="btn btn-sm" disabled={!running} onClick={() => setCalibrationOpen(true)}>{calibration ? 'Recalibrate' : 'Calibrate'}</button>
            </div>
            {!running && <small>Start a session on the Monitor tab to calibrate.</small>}
          </div>
        </div>
        <div className="card">
          <div className="card-title"><Database size={16} />Your data</div>
          <p className="sm muted" style={{ marginBottom: 14 }}>Blynk keeps summary numbers, break records, your baseline and these settings in your browser's IndexedDB. No video, images or face data are ever stored.</p>
          <div className="cam-actions" style={{ marginTop: 0 }}>
            <button className="btn" onClick={() => setConfirm('reset')}><RotateCcw size={16} />Reset settings</button>
            <button className="btn btn-danger" onClick={() => setConfirm('clear')}><Trash2 size={16} />Clear history</button>
          </div>
          {note && <p className="sm" role="status" style={{ color: 'var(--teal)', marginTop: 12 }}>{note}</p>}
          <div className="banner info" style={{ marginTop: 18, marginBottom: 0 }}>
            <ShieldCheck size={20} color="#5eead4" />
            <div className="grow sm"><strong>Privacy by design</strong>Everything runs on your device. The only downloads are Blynk's own files and the open MediaPipe face model.</div>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {confirm === 'clear' && <ConfirmModal key="c" title="Clear all history?" body="This permanently deletes sessions, trends and break records on this device. Your settings and baseline are kept." confirmLabel="Clear history" onCancel={() => setConfirm(null)} onConfirm={() => { clearHistory(); setConfirm(null) }} />}
        {confirm === 'reset' && <ConfirmModal key="r" title="Reset settings?" body="All thresholds and preferences go back to their defaults." confirmLabel="Reset" onCancel={() => setConfirm(null)} onConfirm={() => { resetToDefaults(); setConfirm(null) }} />}
      </AnimatePresence>
    </>
  )
}
export default SettingsPanel
