// Floating mini widget: a small always-on-top window (Document Picture-in-Picture) that shows strain,
// blink rate and break timer while you work in other tabs or apps. Falls back to a small popup window.
import React, { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { PictureInPicture2 } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { LEVEL_COLOR, LEVEL_TEXT } from '../lib/format.js'

export const widgetSupported = () => typeof window !== 'undefined' && ('documentPictureInPicture' in window || !!window.open)

function WidgetBody() {
  const { status, metrics, breakView, settings } = useSession()
  const running = status === 'running'
  const { score, level, minutesSinceBreak } = metrics.strain
  const color = running ? LEVEL_COLOR[level] : '#6f7a99'
  const due = breakView.phase !== 'idle'
  const left = Math.max(0, Math.ceil(settings.breakIntervalMinutes - minutesSinceBreak))
  const rate = metrics.blinkRate
  const stat = (label, value) => (
    <div style={{ flex: 1, textAlign: 'center' }}>
      <div style={{ fontSize: 17, fontWeight: 600 }}>{value}</div>
      <div style={{ fontSize: 10, color: '#8b95b3', letterSpacing: 0.4 }}>{label}</div>
    </div>
  )
  return (
    <div style={{ height: '100vh', boxSizing: 'border-box', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      background: `radial-gradient(120% 90% at 100% 0%, ${color}33, transparent 60%), #0a1020`, color: '#eef2ff', fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 62, height: 62, borderRadius: '50%', border: `5px solid ${color}`, display: 'grid', placeItems: 'center', fontSize: 22, fontWeight: 700, boxShadow: `0 0 18px ${color}55` }}>
          {running ? Math.round(score) : '--'}
        </div>
        <div>
          <div style={{ fontSize: 12, color: '#8b95b3' }}>Eye strain</div>
          <div style={{ fontSize: 18, fontWeight: 600, color }}>{running ? LEVEL_TEXT[level] : 'Not monitoring'}</div>
        </div>
      </div>
      {due ? (
        <button onClick={() => { window.opener && window.opener.focus() ; try { window.parent.focus() } catch (e) {} ; window.__blynkFocus && window.__blynkFocus() }}
          style={{ border: 0, borderRadius: 10, padding: '9px 10px', background: '#fbbf24', color: '#1a1300', fontWeight: 700, cursor: 'pointer' }}>
          Eye break due. Open Blynk
        </button>
      ) : (
        <div style={{ display: 'flex', background: 'rgba(255,255,255,0.06)', borderRadius: 10, padding: '8px 0' }}>
          {stat('blinks/min', running && rate != null ? Math.round(rate) : '--')}
          {stat('next break', running ? `${left} min` : '--')}
          {stat('distance', running && metrics.tooClose ? 'Close' : running ? 'OK' : '--')}
        </div>
      )}
    </div>
  )
}

export function MiniWidgetButton() {
  const [host, setHost] = useState(null)
  const close = useCallback(() => setHost(null), [])

  const open = async () => {
    window.__blynkFocus = () => window.focus()
    try {
      let win
      if ('documentPictureInPicture' in window) {
        win = await window.documentPictureInPicture.requestWindow({ width: 320, height: 170 })
      } else {
        win = window.open('', 'blynk-widget', 'popup=yes,width=320,height=170')
      }
      if (!win) return
      win.document.title = 'Blynk'
      win.document.body.style.margin = '0'
      const div = win.document.createElement('div')
      win.document.body.appendChild(div)
      win.addEventListener('pagehide', close)
      setHost({ win, div })
    } catch (e) {
      console.warn('widget could not open', e)
    }
  }

  useEffect(() => () => { if (host) try { host.win.close() } catch (e) {} }, [host])

  return (
    <>
      <button className="btn btn-ghost" onClick={host ? () => { host.win.close(); close() } : open} title="Keeps a small always-on-top window with your strain and break timer">
        <PictureInPicture2 size={16} /> {host ? 'Close widget' : 'Pop out widget'}
      </button>
      {host && createPortal(<WidgetBody />, host.div)}
    </>
  )
}
