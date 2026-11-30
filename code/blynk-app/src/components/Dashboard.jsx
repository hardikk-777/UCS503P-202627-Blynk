// Dashboard — the live view: strain gauge, camera preview, blink rate, distance and break timer (FR-11).
import React from 'react'
import { motion } from 'framer-motion'
import { Activity, Eye, Gauge as GaugeIcon, Hourglass, Loader2, Maximize2, Play, ScanEye, ShieldCheck, Square, Sparkles, Timer, EyeOff, Lock, WifiOff, RotateCcw } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { AnimatedNumber, Sparkline, ProgressRing } from './ui.jsx'
import { CameraPreview } from './CameraPreview.jsx'
import { MiniWidgetButton } from './MiniWidget.jsx'
import { TodayPanel } from './TodayPanel.jsx'
import { LEVEL_COLOR, LEVEL_TEXT, formatGaugeValue } from '../lib/format.js'

// 270 degree arc, start bottom-left, end bottom-right
const ARC = 'M 40.6 159.4 A 84 84 0 1 1 159.4 159.4'
const tickAt = (pct, r1, r2) => {
  const a = ((135 + 270 * pct) * Math.PI) / 180
  return { x1: 100 + r1 * Math.cos(a), y1: 100 + r1 * Math.sin(a), x2: 100 + r2 * Math.cos(a), y2: 100 + r2 * Math.sin(a) }
}

function StrainCard() {
  const { status, metrics } = useSession()
  const running = status === 'running'
  const { score, level, minutesSinceBreak } = metrics.strain
  const color = running ? LEVEL_COLOR[level] : '#6f7a99'
  const t1 = tickAt(0.35, 74, 94)
  const t2 = tickAt(0.65, 74, 94)
  return (
    <div className="card strain-card">
      <div className="card-title" style={{ alignSelf: 'stretch' }}><Activity size={16} /> Eye strain</div>
      <div className="gauge" role="img" aria-label={running ? `Strain score ${Math.round(score)} out of 100, ${LEVEL_TEXT[level]}` : 'Strain gauge, not monitoring'}>
        <svg viewBox="0 0 200 200">
          <defs>
            <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <path d={ARC} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" strokeLinecap="round" />
          <motion.path
            d={ARC} fill="none" strokeWidth="14" strokeLinecap="round" filter="url(#glow)"
            initial={{ pathLength: 0, stroke: color }} animate={{ pathLength: running ? Math.max(0.012, score / 100) : 0.012, stroke: color }}
            transition={{ pathLength: { type: 'spring', stiffness: 60, damping: 18 }, stroke: { duration: 0.6 } }}
          />
          <line {...t1} stroke="rgba(255,255,255,0.25)" strokeWidth="1.500" />
          <line {...t2} stroke="rgba(255,255,255,0.25)" strokeWidth="1.500" />
        </svg>
        <div className="gauge-center">
          <div className="score" style={{ color: running ? '#fff' : 'var(--text-3)' }}>
            {running ? <AnimatedNumber value={score} /> : '--'}
          </div>
          <span className={`tag ${running ? level.toLowerCase() : 'neutral'}`}>
            {running ? <><span className="dot" style={{ background: color, width: 7, height: 7 }} /> {LEVEL_TEXT[level]}</> : 'Not monitoring'}
          </span>
        </div>
      </div>
      <div style={{ width: '100%' }}>
        <div className="legend">
          <span><i style={{ background: LEVEL_COLOR.LOW }} />Low &lt; 35</span>
          <span><i style={{ background: LEVEL_COLOR.MODERATE }} />Moderate 35 to 65</span>
          <span><i style={{ background: LEVEL_COLOR.HIGH }} />High &gt; 65</span>
        </div>
        <p className="sm faint" style={{ marginTop: 10 }}>
          {running ? `${formatGaugeValue(minutesSinceBreak, 0)} min since your last break` : 'Combines blink rate, screen distance and time since your last break.'}
        </p>
      </div>
    </div>
  )
}

function CameraCard() {
  const { status, modelState, startSession, stopSession, showPreview, setShowPreview, calibrated, setCalibrationOpen, ready, sessionName, setSessionName } = useSession()
  const running = status === 'running'
  const starting = status === 'starting'
  const stopping = status === 'stopping'
  const loading = modelState.state === 'loading' || modelState.state === 'idle'
  const failed = modelState.state === 'failed'
  return (
    <div className="card">
      <div className="card-title"><ScanEye size={16} /> Live tracking</div>
      <CameraPreview />
      {!running && (
        <input className="session-name" value={sessionName} maxLength={40} onChange={(e) => setSessionName(e.target.value)}
          placeholder="What are you working on? (optional)" aria-label="Session name" />
      )}
      <div className="cam-actions">
        {!running && (
          <button className="btn btn-primary btn-lg grow" onClick={() => startSession()} disabled={loading || failed || starting || stopping || !ready}>
            {loading ? <><Loader2 size={18} className="spin" /> Loading tracking model…</> : starting ? <><Loader2 size={18} className="spin" /> Starting camera…</> : <><Play size={18} /> Start session</>}
          </button>
        )}
        {running && (
          <>
            <button className="btn btn-danger btn-lg grow" onClick={() => { stopSession('user'); setSessionName('') }}><Square size={16} /> End session</button>
            <button className="btn icon-btn" onClick={() => setShowPreview(!showPreview)} aria-label={showPreview ? 'Hide camera preview' : 'Show camera preview'} title={showPreview ? 'Hide preview' : 'Show preview'}>
              {showPreview ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
            <button className="btn icon-btn" onClick={() => setCalibrationOpen(true)} aria-label={calibrated ? 'Recalibrate distance' : 'Calibrate distance'} title={calibrated ? 'Recalibrate' : 'Calibrate'}>
              <Maximize2 size={17} />
            </button>
            <MiniWidgetButton />
          </>
        )}
      </div>
      {loading && !running && <div className="model-bar" aria-hidden="true"><i /></div>}
      <div className="privacy-row">
        <span className="chip"><ShieldCheck size={14} color="#5eead4" /> Processed on this device</span>
        <span className="chip"><Lock size={14} color="#818cf8" /> No video stored or sent</span>
        <span className="chip"><WifiOff size={14} color="#a78bfa" /> Works offline after first load</span>
      </div>
    </div>
  )
}

function BlinkCard() {
  const { status, metrics, trail, settings } = useSession()
  const running = status === 'running'
  const rate = metrics.blinkRate
  const target = settings.targetBlinkRate
  let state = { cls: 'neutral', text: running ? (metrics.facePresent ? 'Measuring…' : 'No face') : 'Idle' }
  if (running && rate !== null) {
    if (rate >= target * 0.8) state = { cls: 'low', text: 'Healthy' }
    else if (rate >= target * 0.5) state = { cls: 'moderate', text: 'Low' }
    else state = { cls: 'high', text: 'Very low' }
  }
  return (
    <div className="card">
      <div className="metric-head">
        <div className="card-title" style={{ marginBottom: 0 }}><Eye size={16} /> Blink rate</div>
        <span className={`tag ${state.cls}`}>{state.text}</span>
      </div>
      <div className="metric-body">
        <div className="big-num"><AnimatedNumber value={running ? rate : null} decimals={0} /><span className="unit">per min</span></div>
        <Sparkline id="blink" data={running ? trail.blink : []} color="#5eead4" min={0} max={Math.max(30, target + 10)} />
      </div>
      <div className="metric-foot sm faint">
        <span>Target {target} per min</span>
        <span>{running ? `${metrics.blinkCount} blinks this session` : 'Starts after 10 s of tracking'}</span>
      </div>
    </div>
  )
}

function DistanceCard() {
  const { status, metrics, settings, calibrated, setCalibrationOpen } = useSession()
  const running = status === 'running'
  const ratio = metrics.distanceRatio
  const lo = 0.8
  const hi = Math.max(1.4, settings.closeDistanceRatio + 0.2)
  const pos = (v) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`
  const near = running && metrics.tooClose
  return (
    <div className="card">
      <div className="metric-head">
        <div className="card-title" style={{ marginBottom: 0 }}><GaugeIcon size={16} /> Screen distance</div>
        <span className={`tag ${!running || !calibrated ? 'neutral' : near ? 'high' : 'low'}`}>
          {!running ? 'Idle' : !calibrated ? 'Uncalibrated' : !metrics.facePresent ? 'No face' : near ? 'Too close' : 'Comfortable'}
        </span>
      </div>
      <div className="metric-body">
        <div className="big-num">
          <AnimatedNumber value={running && calibrated ? ratio : null} decimals={2} />
          <span className="unit">× baseline</span>
        </div>
        <div className="prox" aria-hidden="true">
          <div className="zone" style={{ width: `calc(100% - ${pos(settings.closeDistanceRatio)})` }} />
          <motion.div className="marker" animate={{ left: ratio !== null && running && calibrated ? pos(ratio) : pos(1) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} style={{ opacity: running && calibrated ? 1 : 0.25 }} />
        </div>
        <div className="prox-scale"><span>Farther</span><span>Baseline</span><span>Closer</span></div>
      </div>
      <div className="metric-foot sm faint">
        {running && !calibrated ? (
          <button className="btn btn-sm" onClick={() => setCalibrationOpen(true)}><Maximize2 size={14} /> Calibrate to enable distance</button>
        ) : (
          <><span>Too close above {settings.closeDistanceRatio.toFixed(2)}×</span><span>{calibrated ? 'Calibrated' : 'Needs calibration'}</span></>
        )}
      </div>
    </div>
  )
}

function BreakCard() {
  const { status, metrics, settings, previewBreak, breakView } = useSession()
  const running = status === 'running'
  const mins = metrics.strain.minutesSinceBreak
  const interval = settings.breakIntervalMinutes
  const color = LEVEL_COLOR[metrics.strain.level]
  return (
    <div className="card">
      <div className="metric-head">
        <div className="card-title" style={{ marginBottom: 0 }}><Timer size={16} /> Break timer</div>
        <span className={`tag ${running && mins >= interval ? 'moderate' : 'neutral'}`}>{running && mins >= interval ? 'Interval reached' : 'Every ' + interval + ' min'}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 6 }}>
        <ProgressRing value={running ? mins / interval : 0} color={running ? color : '#6f7a99'} size={112} stroke={10}>
          <div>
            <div className="display" style={{ fontSize: 28, fontWeight: 600, lineHeight: 1 }}>{running ? Math.floor(mins) : '--'}</div>
            <div className="faint" style={{ fontSize: 11 }}>of {interval} min</div>
          </div>
        </ProgressRing>
        <p className="sm muted" style={{ flex: 1 }}>
          {running ? 'When the interval has passed and strain is Moderate or higher, Blynk asks for a short eye exercise.' : 'Start a session to begin the break timer.'}
        </p>
      </div>
      <div className="metric-foot">
        <span className="sm faint"><Hourglass size={13} style={{ verticalAlign: -2 }} /> 20-20-20 rule</span>
        <button className="btn btn-sm" onClick={previewBreak} disabled={!running || breakView.phase !== 'idle'}><Sparkles size={14} /> Preview break</button>
      </div>
    </div>
  )
}

export function Dashboard() {
  const { status } = useSession()
  const running = status === 'running'
  return (
    <>
      <div style={{ marginBottom: 24 }}>
        <h1 className="display" style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 600, lineHeight: 1.1 }}>
          {running ? 'Watching out for your eyes.' : <>Your eyes, <span style={{ background: 'linear-gradient(135deg,#5eead4,#a5b4fc)', WebkitBackgroundClip: 'text', color: 'transparent' }}>on your side.</span></>}
        </h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 640 }}>
          Focus in sessions, take verified eye breaks, and see how your day adds up. Everything is tracked privately in your browser.
        </p>
      </div>
      <div className="grid hero-grid">
        <StrainCard />
        <CameraCard />
      </div>
      <div className="grid metric-grid">
        <BlinkCard />
        <DistanceCard />
        <BreakCard />
      </div>
      <div style={{ marginTop: 20 }}><TodayPanel /></div>
    </>
  )
}
Dashboard.formatGaugeValue = formatGaugeValue
export default Dashboard
