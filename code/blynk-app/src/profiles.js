// Local profiles. Each profile has its own IndexedDB database, so history, settings and calibration are
// kept apart. The profile list is stored in this browser only. This separates data; it is not security.
const KEY = 'blynk-profiles'
const ACTIVE = 'blynk-active-profile'
const COLORS = ['#5eead4', '#a5b4fc', '#fbbf24', '#fb7185', '#a78bfa', '#34d399']

export function loadProfiles() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (Array.isArray(list) && list.length) return list
  } catch (e) { /* fall through */ }
  // First run: the original database ('blynk-db') becomes the first profile so existing data is kept.
  const first = [{ id: 'p1', name: 'Me', color: COLORS[0], dbName: 'blynk-db', createdAt: Date.now() }]
  saveProfiles(first)
  return first
}

export function saveProfiles(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch (e) { /* storage blocked: profiles last this visit only */ }
}

export function addProfile(list, name) {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 24)
  if (!clean) return { error: 'Enter a name.' }
  if (list.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return { error: 'That name is already used.' }
  if (list.length >= 6) return { error: 'You can have up to 6 profiles.' }
  const id = 'p' + Date.now().toString(36)
  const profile = { id, name: clean, color: COLORS[list.length % COLORS.length], dbName: 'blynk-db-' + id, createdAt: Date.now() }
  const next = [...list, profile]
  saveProfiles(next)
  return { list: next, profile }
}

export function removeProfile(list, id) {
  const target = list.find((p) => p.id === id)
  if (!target) return list
  try { indexedDB.deleteDatabase(target.dbName) } catch (e) { /* ignore */ }
  const next = list.filter((p) => p.id !== id)
  saveProfiles(next)
  return next
}

export const getActiveId = () => { try { return sessionStorage.getItem(ACTIVE) } catch (e) { return null } }
export const setActiveId = (id) => { try { id ? sessionStorage.setItem(ACTIVE, id) : sessionStorage.removeItem(ACTIVE) } catch (e) { /* ignore */ } }
