// BreakOverlay — the break notice and the locked moving-target exercise (FR-13, FR-14, FR-15).
import React, { useEffect, useMemo, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Coffee, Eye, EyeOff, RefreshCw, SkipForward } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { ProgressRing, useWindowSize } from './ui.jsx'
import { LEVEL_TEXT } from '../lib/format.js'

const AX = 0.46 // how much of the width the target may use
const AY = 0.55 // how much of the height

function BreakNotice({ seconds }) {
  return (
    <motion.div className="notice" role="alert" initial={{ y: -40, opacity: 0, x: '-50%' }} animate={{ y: 0, opacity: 1, x: '-50%' }} exit={{ y: -30, opacity: 0, x: '-50%' }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
      <ProgressRing value={seconds / 10} size={52} stroke={5} color="#fbbf24">
        <span className="display" style={{ fontWeight: 600 }}>{seconds}</span>
      </ProgressRing>
      <div style={{ textAlign: 'left' }}>
        <div style={{ fontWeight: 600 }}>Eye break in {seconds}s</div>
        <div className="sm muted">Finish your thought. Your screen will lock for a short eye exercise.</div>
      </div>
    </motion.div>
  )
}

function Exercise({ view }) {
  const { getBreakController } = useSession()
  const target = useRef(null)
  const { w, h } = useWindowSize()
  const path = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2
      pts.push(`${w / 2 + 0.85 * Math.sin(th) * w * AX},${h / 2 + 0.45 * Math.sin(2 * th) * h * AY}`)
    }
    return pts.join(' ')
  }, [w, h])

  // The target is moved directly each animation frame so the motion is smooth.
  useEffect(() => {
    let raf
    const tick = () => {
      const bc = getBreakController()
      if (bc && target.current) {
        const p = bc.getTargetPosition(Date.now())
        target.current.style.transform = `translate(${window.innerWidth / 2 + p.x * window.innerWidth * AX}px, ${window.innerHeight / 2 + p.y * window.innerHeight * AY}px)`
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [getBreakController])

  const total = view.durationSeconds
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} aria-hidden="true">
        <polyline points={path} fill="none" stroke="rgba(148,163,255,0.2)" strokeWidth="2" strokeDasharray="3 10" strokeLinecap="round" />
      </svg>
      <div ref={target} className={`target ${view.settling ? 'settle' : ''}`} aria-hidden="true" />
      <div style={{ position: 'absolute', top: 28, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <ProgressRing value={view.settling ? 0 : 1 - view.secondsLeft / (total + 1.5)} size={84} stroke={7}>
          <span className="display" style={{ fontSize: 26, fontWeight: 600 }}>{view.secondsLeft}</span>
        </ProgressRing>
        <div style={{ fontWeight: 600, fontSize: 18 }}>{view.settling ? 'Look at the centre dot…' : 'Follow the glowing dot with your eyes'}</div>
        <div className="sm muted">Keep your head still and your face in view of the camera.</div>
      </div>
      <div style={{ position: 'absolute', bottom: 32, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div className="meter" role="progressbar" aria-label="Gaze match" aria-valuenow={Math.round(view.matchRatio * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.round(view.matchRatio * 100)}%` }} /></div>
        <div className="sm" style={{ color: view.faceSeen ? (view.matched || view.settling ? '#5eead4' : 'var(--text-2)') : '#fbbf24' }}>
          {!view.faceSeen ? <><EyeOff size={14} style={{ verticalAlign: -2 }} /> Can't see your face. Look toward the camera.</> : view.settling ? <><Eye size={14} style={{ verticalAlign: -2 }} /> Getting ready…</> : view.matched ? <><Eye size={14} style={{ verticalAlign: -2 }} /> On target</> : <><Eye size={14} style={{ verticalAlign: -2 }} /> Follow the dot</>}
        </div>
      </div>
    </>
  )
}

export function BreakOverlay() {
  const { breakView: view, beginExercise, skipBreak, status } = useSession()
  const locked = status === 'running' && (view.phase === 'ready' || view.phase === 'exercise' || view.phase === 'retry' || view.phase === 'complete')
  const notice = status === 'running' && view.phase === 'notice'
  return (
    <>
      <AnimatePresence>{notice && <BreakNotice key="notice" seconds={view.noticeSecondsLeft} />}</AnimatePresence>
      <AnimatePresence>
        {locked && (
          <motion.div key="overlay" className="break-overlay" role="dialog" aria-modal="true" aria-label="Eye break" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {view.phase === 'ready' && (
              <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ maxWidth: 560 }}>
                <div style={{ width: 88, height: 88, borderRadius: '50%', margin: '0 auto 22px', display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(94,234,212,0.25), transparent 70%)', border: '1px solid rgba(94,234,212,0.35)', color: '#5eead4' }}><Coffee size={38} /></div>
                <h2 className="display" style={{ fontSize: 'clamp(30px, 5vw, 48px)', fontWeight: 600 }}>Time to rest your eyes</h2>
                <p className="muted" style={{ marginTop: 12, fontSize: 17 }}>
                  Your eyes have been working hard. Follow a moving dot with your eyes for {view.durationSeconds} seconds. The screen unlocks once Blynk sees you followed it.
                </p>
                <button className="btn btn-primary btn-lg" style={{ marginTop: 28 }} onClick={beginExercise} autoFocus>Begin exercise</button>
              </motion.div>
            )}
            {view.phase === 'exercise' && <Exercise view={view} />}
            {view.phase === 'retry' && (
              <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ maxWidth: 520 }}>
                <div style={{ width: 80, height: 80, borderRadius: '50%', margin: '0 auto 20px', display: 'grid', placeItems: 'center', background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.4)', color: '#fbbf24' }}><RefreshCw size={34} /></div>
                <h2 className="display" style={{ fontSize: 34, fontWeight: 600 }}>Let's try that again</h2>
                <p className="muted" style={{ marginTop: 10, fontSize: 16 }}>
                  {view.lastResult && view.lastResult.reason === 'face'
                    ? "Blynk couldn't see your eyes well enough. Face the camera in good light and keep your face in view."
                    : 'Your eyes did not follow the dot closely enough. Move your eyes, not your head, and keep looking at the dot.'}{' '}
                  Attempt {view.attempts + 1} starting…
                </p>
                {view.canSkip && (
                  <div style={{ marginTop: 22 }}>
                    <button className="btn" onClick={skipBreak}><SkipForward size={16} /> Skip this break</button>
                    <p className="sm faint" style={{ marginTop: 8 }}>Skipped breaks are saved as unverified, and your next break interval starts again from now.</p>
                  </div>
                )}
              </motion.div>
            )}
            {view.phase === 'complete' && (
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ maxWidth: 520 }}>
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 13 }} style={{ width: 96, height: 96, borderRadius: '50%', margin: '0 auto 22px', display: 'grid', placeItems: 'center', background: 'rgba(52,211,153,0.16)', border: '1px solid rgba(52,211,153,0.5)', color: '#34d399', boxShadow: '0 0 70px rgba(52,211,153,0.35)' }}><Check size={46} /></motion.div>
                <h2 className="display" style={{ fontSize: 40, fontWeight: 600 }}>Break complete</h2>
                <p className="muted" style={{ marginTop: 10, fontSize: 17 }}>
                  You followed the dot ({Math.round((view.lastResult ? view.lastResult.matchRatio : 0) * 100)}% match). Your break timer has been reset.
                </p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
export default BreakOverlay
