// "Who's using Blynk?" screen, plus the context that lets the app show and switch the current profile.
import React, { createContext, useContext, useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Trash2, ArrowRight } from 'lucide-react'
import { Logo } from './ui.jsx'
import { MonitoringSessionProvider } from '../context/MonitoringSessionContext.jsx'
import { loadProfiles, addProfile, removeProfile, getActiveId, setActiveId } from '../profiles.js'

const ProfileContext = createContext({ profile: null, switchProfile: () => {} })
export const useProfile = () => useContext(ProfileContext)

function Picker({ profiles, onPick, onAdd, onDelete }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState(null)
  const submit = (e) => {
    e.preventDefault()
    const err = onAdd(name)
    if (err) setError(err)
    else { setName(''); setError('') }
  }
  return (
    <main className="picker">
      <div className="backdrop" aria-hidden="true" />
      <motion.div className="card picker-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <div className="logo" style={{ justifyContent: 'center', marginBottom: 18 }}><Logo /><span>blynk</span></div>
        <h1 className="display" style={{ fontSize: 30, fontWeight: 600, textAlign: 'center' }}>Who's using Blynk?</h1>
        <p className="muted" style={{ textAlign: 'center', marginTop: 6, fontSize: 14 }}>Each profile keeps its own history, settings and calibration on this device.</p>
        <ul className="profile-list">
          {profiles.map((p) => (
            <li key={p.id}>
              {confirmId === p.id ? (
                <div className="profile-row confirm">
                  <span>Delete {p.name} and all their data?</span>
                  <button className="btn btn-danger" onClick={() => { onDelete(p.id); setConfirmId(null) }}>Delete</button>
                  <button className="btn btn-ghost" onClick={() => setConfirmId(null)}>Cancel</button>
                </div>
              ) : (
                <div className="profile-row">
                  <button className="profile-pick" onClick={() => onPick(p.id)} aria-label={`Continue as ${p.name}`}>
                    <span className="avatar" style={{ background: p.color }}>{p.name[0].toUpperCase()}</span>
                    <span className="profile-name">{p.name}</span>
                    <ArrowRight size={16} />
                  </button>
                  {profiles.length > 1 && (
                    <button className="btn icon-btn" onClick={() => setConfirmId(p.id)} aria-label={`Delete profile ${p.name}`} title="Delete profile"><Trash2 size={16} /></button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        <form onSubmit={submit} className="profile-add">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a new profile" maxLength={24} aria-label="New profile name" />
          <button className="btn" type="submit"><Plus size={16} /> Add</button>
        </form>
        {error && <p role="alert" className="sm" style={{ color: 'var(--high)', marginTop: 8 }}>{error}</p>}
      </motion.div>
    </main>
  )
}

export function ProfileGate({ children }) {
  const [profiles, setProfiles] = useState(loadProfiles)
  const [activeId, setActive] = useState(() => {
    const id = getActiveId()
    return id && loadProfiles().some((p) => p.id === id) ? id : null
  })
  const active = profiles.find((p) => p.id === activeId)

  const pick = (id) => { setActiveId(id); setActive(id) }
  const switchProfile = () => { setActiveId(null); setActive(null) }
  const add = (name) => {
    const r = addProfile(profiles, name)
    if (r.error) return r.error
    setProfiles(r.list)
    return null
  }
  const del = (id) => setProfiles(removeProfile(profiles, id))

  if (!active) return <Picker profiles={profiles} onPick={pick} onAdd={add} onDelete={del} />
  return (
    <ProfileContext.Provider value={{ profile: active, switchProfile }}>
      <MonitoringSessionProvider key={active.id} dbName={active.dbName}>{children}</MonitoringSessionProvider>
    </ProfileContext.Provider>
  )
}
