// CalibrationPanel — records the baseline screen distance once (FR-04, FR-05).
// startCalibration, collectSample and finishCalibration live in MonitoringSessionContext because they
// need the live frames; this panel drives them and shows progress.
import React, { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Maximize2, RotateCcw, X } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { CameraPreview } from './CameraPreview.jsx'
import { ProgressRing } from './ui.jsx'

export function CalibrationPanel() {
  const { calibrationOpen, setCalibrationOpen, calib, startCalibration, cancelCalibration, status, metrics, calibration } = useSession()

  // Always start from a clean state when the panel opens.
  useEffect(() => {
    if (calibrationOpen && calib.state !== 'collecting' && calib.state !== 'idle') cancelCalibration()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calibrationOpen])

  const close = () => {
    cancelCalibration() // keeps the previous profile
    setCalibrationOpen(false)
  }

  return (
    <AnimatePresence>
      {calibrationOpen && status === 'running' && (
        <motion.div className="modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="cal-title">
          <motion.div className="card modal" initial={{ y: 24, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 12, scale: 0.97, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h2 id="cal-title" className="display" style={{ fontSize: 24 }}><Maximize2 size={20} style={{ verticalAlign: -3, marginRight: 8, color: 'var(--teal)' }} />Set your baseline distance</h2>
              <button className="btn icon-btn btn-ghost" onClick={close} aria-label="Close"><X size={18} /></button>
            </div>
            <p className="muted sm" style={{ marginBottom: 16 }}>
              Sit the way you normally work, look at the screen and stay still for a few seconds. Blynk remembers this once and measures later distance against it.
            </p>
            <CameraPreview compact />
            <div style={{ marginTop: 18, minHeight: 124 }}>
              {calib.state === 'idle' && (
                <div className="cam-actions">
                  <button className="btn btn-primary btn-lg grow" onClick={startCalibration} disabled={!metrics.facePresent} autoFocus>
                    {metrics.facePresent ? 'Start calibration' : 'Waiting for your face…'}
                  </button>
                  <button className="btn btn-lg" onClick={close}>{calibration ? 'Cancel' : 'Not now'}</button>
                </div>
              )}
              {calib.state === 'collecting' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                  <ProgressRing value={calib.progress} size={104} stroke={9}>
                    <span className="display" style={{ fontSize: 24, fontWeight: 600 }}>{Math.round(calib.progress * 100)}%</span>
                  </ProgressRing>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>Hold still and look at the screen</div>
                    <div className="sm faint" style={{ marginTop: 4 }}>{metrics.facePresent ? 'Collecting samples…' : 'Face lost, please face the camera.'}</div>
                  </div>
                  <button className="btn btn-sm" onClick={close}>Cancel</button>
                </div>
              )}
              {calib.state === 'saving' && <div className="muted">Saving your baseline…</div>}
              {calib.state === 'done' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} style={{ width: 56, height: 56, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(52,211,153,0.16)', color: '#34d399', border: '1px solid rgba(52,211,153,0.4)' }}><Check size={28} /></motion.div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>Baseline saved</div>
                    <div className="sm faint">Distance now shows as a ratio to this position.</div>
                  </div>
                  <button className="btn btn-primary" onClick={close} autoFocus>Done</button>
                </div>
              )}
              {calib.state === 'failed' && (
                <div>
                  <div className="banner warn" style={{ marginBottom: 12 }}><div className="grow sm">{calib.message}</div></div>
                  <div className="cam-actions">
                    <button className="btn btn-primary grow" onClick={startCalibration} autoFocus><RotateCcw size={16} /> Try again</button>
                    <button className="btn" onClick={close}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
export default CalibrationPanel
