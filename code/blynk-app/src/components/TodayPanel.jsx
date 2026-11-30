// TodayPanel — how today went: sessions, focus time against a daily goal, breaks and strain.
// This is what turns Blynk from an eye-strain monitor into a healthy-productivity tracker.
import React, { useEffect, useState } from 'react'
import { Flame, Target, Coffee, HeartPulse, Timer, Pencil, Check } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { ProgressRing } from './ui.jsx'
import { dayKey, addDays } from '../lib/dates.js'
import { formatMinutes, formatTime, LEVEL_COLOR } from '../lib/format.js'

const levelOf = (s) => (s === null ? null : s < 35 ? 'LOW' : s <= 65 ? 'MODERATE' : 'HIGH')

export function useToday() {
  const { storage, historyVersion, status, settings, getLiveSessionId } = useSession()
  const [state, setState] = useState({ sessions: [], streak: 0, loaded: false })
  useEffect(() => {
    let alive = true
    const load = async () => {
      const today = dayKey(Date.now())
      const [sessions, days] = await Promise.all([storage.getDaySessions(today, getLiveSessionId()), storage.getSummaries('DAILY')])
      const active = new Set(days.filter((d) => d.monitoredMinutes > 0).map((d) => d.date))
      if (sessions.length) active.add(today)
      let streak = 0
      let k = active.has(today) ? today : addDays(today, -1) // a streak is still alive until the day ends
      while (active.has(k)) { streak += 1; k = addDays(k, -1) }
      if (alive) setState({ sessions, streak, loaded: true })
    }
    load().catch(() => alive && setState((s) => ({ ...s, loaded: true })))
    const timer = status === 'running' ? setInterval(() => load().catch(() => {}), 30000) : null // keep the live session fresh
    return () => { alive = false; if (timer) clearInterval(timer) }
  }, [storage, historyVersion, status, getLiveSessionId])
  const focus = state.sessions.reduce((s, x) => s + x.minutes, 0)
  const breaks = state.sessions.reduce((s, x) => s + x.breakCount, 0)
  const verified = state.sessions.reduce((s, x) => s + x.verifiedBreaks, 0)
  const rated = state.sessions.filter((x) => x.avgStrain !== null)
  const avgStrain = rated.length ? rated.reduce((s, x) => s + x.avgStrain * x.minutes, 0) / Math.max(1, rated.reduce((s, x) => s + x.minutes, 0)) : null
  return { ...state, focus, breaks, verified, avgStrain, goal: settings.dailyFocusGoalMinutes }
}

function SessionName({ s, index }) {
  const { renameSession } = useSession()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const label = s.name || `Session ${index}`
  const save = async () => { setEditing(false); if (draft.trim() !== s.name) await renameSession(s.sessionId, draft) }
  if (editing) {
    return (
      <form className="sess-edit" onSubmit={(e) => { e.preventDefault(); save() }}>
        <input autoFocus value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} onBlur={save} aria-label="Session name" placeholder={`Session ${index}`} />
        <button type="submit" className="icon-btn" aria-label="Save name" onMouseDown={(e) => e.preventDefault()} onClick={save}><Check size={14} /></button>
      </form>
    )
  }
  return (
    <span className="sess-name">
      <span className="sess-title">{label}</span>
      {s.live ? <em className="live">live</em> : null}
      <button className="icon-btn sess-pencil" aria-label={`Rename ${label}`} title="Rename" onClick={() => { setDraft(s.name); setEditing(true) }}><Pencil size={13} /></button>
    </span>
  )
}

export function TodayPanel() {
  const t = useToday()
  const pct = t.goal ? t.focus / t.goal : 0
  const done = pct >= 1
  const lvl = levelOf(t.avgStrain)
  return (
    <div className="card today" style={{ marginBottom: 20 }}>
      <div className="card-title"><Target size={16} /> Today</div>
      <div className="today-grid">
        <div className="today-ring">
          <ProgressRing value={pct} size={132} stroke={11} color={done ? '#34d399' : '#5eead4'}>
            <div style={{ textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 26, fontWeight: 600, lineHeight: 1 }}>{formatMinutes(t.focus)}</div>
              <div className="faint" style={{ fontSize: 11, marginTop: 4 }}>of {formatMinutes(t.goal)} goal</div>
            </div>
          </ProgressRing>
          <p className="sm muted" style={{ marginTop: 8, textAlign: 'center' }}>{done ? 'Goal reached. Nice work.' : t.focus > 0 ? `${formatMinutes(t.goal - t.focus)} to go` : 'No focus time yet'}</p>
        </div>
        <div className="today-stats">
          <div><Timer size={15} /><b>{t.sessions.length}</b><span>{t.sessions.length === 1 ? 'session' : 'sessions'}</span></div>
          <div><Coffee size={15} /><b>{t.verified}<small> / {t.breaks}</small></b><span>breaks verified</span></div>
          <div><HeartPulse size={15} /><b style={{ color: lvl ? LEVEL_COLOR[lvl] : undefined }}>{t.avgStrain === null ? '--' : Math.round(t.avgStrain)}</b><span>avg strain</span></div>
          <div><Flame size={15} /><b>{t.streak}</b><span>{t.streak === 1 ? 'day streak' : 'day streak'}</span></div>
        </div>
        <div className="today-list">
          {t.sessions.length === 0 ? (
            <p className="muted sm">Your sessions today will be listed here.</p>
          ) : (
            <ul>
              {[...t.sessions].reverse().map((s, i) => (
                <li key={s.sessionId}>
                  <SessionName s={s} index={t.sessions.length - i} />
                  <span className="muted sm">{formatTime(s.startedAt)} · {formatMinutes(s.minutes)}</span>
                  <span className="sm" style={{ color: levelOf(s.avgStrain) ? LEVEL_COLOR[levelOf(s.avgStrain)] : 'var(--text-3)' }}>
                    {s.avgStrain === null ? 'no data' : `strain ${Math.round(s.avgStrain)}`}
                  </span>
                  <span className="faint sm">{s.verifiedBreaks}/{s.breakCount} breaks</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
