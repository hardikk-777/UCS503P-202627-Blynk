import React, { useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { AlertTriangle, BarChart3, CameraOff, Cpu, LayoutDashboard, RefreshCw, Settings as SettingsIcon, X, DatabaseZap } from 'lucide-react'
import { useSession } from './context/MonitoringSessionContext.jsx'
import { mapStrainToVisual } from './components/AmbientVisual.jsx'
import { Logo } from './components/ui.jsx'
import { useProfile } from './components/ProfileGate.jsx'
import AmbientVisual from './components/AmbientVisual.jsx'
import Dashboard from './components/Dashboard.jsx'
import HistoryChart from './components/HistoryChart.jsx'
import SettingsPanel from './components/SettingsPanel.jsx'
import CalibrationPanel from './components/CalibrationPanel.jsx'
import BreakOverlay from './components/BreakOverlay.jsx'

const TABS = [
  { id: 'monitor', label: 'Monitor', icon: LayoutDashboard },
  { id: 'history', label: 'History', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
]

function StatusChips() {
  const { modelState, status } = useSession()
  const model =
    modelState.state === 'ready' ? { cls: 'ok', text: 'Model ready' } :
    modelState.state === 'failed' ? { cls: 'bad', text: 'Model failed' } :
    { cls: 'warn pulse', text: 'Loading model' }
  const cam = status === 'running' ? { cls: 'ok', text: 'Camera on' } : { cls: '', text: 'Camera off' }
  return (
    <div className="status-chips">
      <span className="chip hide-sm"><span className={`dot ${model.cls}`} />{model.text}</span>
      <span className="chip"><span className={`dot ${cam.cls}`} />{cam.text}</span>
    </div>
  )
}

function Notices() {
  const { modelState, retryModel, cameraError, dismissCameraError, startSession, storageAvailable, storageWarning } = useSession()
  return (
    <>
      <AnimatePresence>
        {modelState.state === 'failed' && (
          <motion.div key="model" className="banner bad" role="alert" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <Cpu size={20} color="#fb7185" />
            <div className="grow"><strong>Tracking model could not be loaded</strong><span className="sm muted">Blynk needs to download the MediaPipe face model once. Check your connection, then try again. History and Settings still work.</span></div>
            <button className="btn btn-sm" onClick={retryModel}><RefreshCw size={14} /> Retry</button>
          </motion.div>
        )}
        {cameraError && (
          <motion.div key="cam" className="banner bad" role="alert" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <CameraOff size={20} color="#fb7185" />
            <div className="grow"><strong>Camera problem</strong><span className="sm muted">{cameraError.message}</span></div>
            {cameraError.code !== 'unsupported' && <button className="btn btn-sm" onClick={() => { dismissCameraError(); startSession() }}><RefreshCw size={14} /> Retry</button>}
            <button className="btn btn-sm icon-btn btn-ghost" onClick={dismissCameraError} aria-label="Dismiss"><X size={16} /></button>
          </motion.div>
        )}
        {(!storageAvailable || storageWarning) && (
          <motion.div key="store" className="banner warn" role="status" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <DatabaseZap size={20} color="#fbbf24" />
            <div className="grow"><strong>{storageAvailable ? 'History could not be saved' : 'Local storage is unavailable'}</strong><span className="sm muted">{storageAvailable ? 'Monitoring continues, but some data may be missing from History.' : 'Blynk will use default settings, and history will not persist after you close the tab.'}</span></div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default function App() {
  const [tab, setTab] = useState('monitor')
  const { status, metrics } = useSession()
  const { profile, switchProfile } = useProfile()
  const running = status === 'running'
  const aura = '#' + mapStrainToVisual('', running ? metrics.strain.score : 0).color.getHexString()
  const changeTab = (id) => {
    setTab(id)
    window.scrollTo({ top: 0 })
  }
  return (
    <>
      <div className="backdrop" aria-hidden="true" style={{ '--aura': aura }} />
      <AmbientVisual />
      <div className="app">
        <header className="topbar">
          <div className="container topbar-inner">
            <div className="logo"><Logo /><span>blynk</span></div>
            <LayoutGroup>
              <nav className="tabs" role="tablist" aria-label="Sections">
                {TABS.map(({ id, label, icon: Icon }) => (
                  <button key={id} role="tab" aria-label={label} aria-selected={tab === id} className="tab" onClick={() => changeTab(id)}>
                    {tab === id && <motion.div layoutId="tab-pill" className="pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                    <Icon size={16} /><span>{label}</span>
                  </button>
                ))}
              </nav>
            </LayoutGroup>
            <StatusChips />
            <button className="profile-chip" onClick={switchProfile} disabled={status !== 'idle'} aria-label={`Signed in as ${profile.name}. Switch profile`}
              title={status !== 'idle' ? 'End your session to switch profile' : 'Switch profile'}>
              <span className="avatar sm" style={{ background: profile.color }}>{profile.name[0].toUpperCase()}</span>
              <span className="profile-chip-name">{profile.name}</span>
            </button>
          </div>
        </header>
        <main>
          <div className="container">
            <Notices />
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
                {tab === 'monitor' && <Dashboard />}
                {tab === 'history' && <HistoryChart />}
                {tab === 'settings' && <SettingsPanel />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
        <footer className="footer container">Blynk · Everything runs in your browser. No video is stored or sent.</footer>
      </div>
      <CalibrationPanel />
      <BreakOverlay />
    </>
  )
}
