// HistoryChart — daily and weekly trends (D3) and the break list (FR-18).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'
import { motion } from 'framer-motion'
import { BarChart3, CheckCircle2, Clock, Coffee, HeartPulse, XCircle } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { useElementWidth } from './ui.jsx'
import { formatDayLabel } from '../lib/dates.js'
import { formatMinutes, formatTime } from '../lib/format.js'
import { TodayPanel } from './TodayPanel.jsx'

function TrendChart({ rows, valueKey, color, id, decimals = 0, fixedDomain, minSpan = 1 }) {
  const wrap = useRef(null)
  const width = useElementWidth(wrap)
  const height = 220
  const m = { top: 14, right: 16, bottom: 28, left: 40 }
  const [hover, setHover] = useState(null)
  const gx = useRef(null)
  const gy = useRef(null)

  const data = useMemo(() => rows.filter((r) => typeof r[valueKey] === 'number').map((r) => ({ label: r.label, v: r[valueKey] })), [rows, valueKey])
  const x = useMemo(() => d3.scalePoint().domain(rows.map((r) => r.label)).range([m.left + 10, width - m.right - 10]).padding(0.2), [rows, width]) // eslint-disable-line
  const y = useMemo(() => {
    let lo; let hi
    if (fixedDomain) [lo, hi] = fixedDomain
    else if (data.length) {
      const [a, b] = d3.extent(data, (d) => d.v)
      const mid = (a + b) / 2
      const span = Math.max(b - a, minSpan)
      lo = Math.max(0, mid - span * 0.65); hi = mid + span * 0.65
    } else { lo = 0; hi = 1 }
    return d3.scaleLinear().domain([lo, hi]).nice().range([height - m.bottom, m.top])
  }, [data, fixedDomain, minSpan]) // eslint-disable-line

  const line = useMemo(() => d3.line().x((d) => x(d.label)).y((d) => y(d.v)).curve(d3.curveMonotoneX)(data), [data, x, y])
  const area = useMemo(() => d3.area().x((d) => x(d.label)).y0(height - m.bottom).y1((d) => y(d.v)).curve(d3.curveMonotoneX)(data), [data, x, y]) // eslint-disable-line

  useEffect(() => {
    if (!gx.current || !gy.current) return
    const every = Math.ceil(rows.length / Math.max(2, Math.floor(width / 70)))
    d3.select(gx.current).call(d3.axisBottom(x).tickValues(x.domain().filter((_, i) => i % every === 0)).tickSizeOuter(0).tickSize(0).tickPadding(10))
    d3.select(gy.current).call(d3.axisLeft(y).ticks(4).tickSize(-(width - m.left - m.right)).tickPadding(8).tickFormat((v) => v.toFixed(decimals)))
    d3.select(gy.current).select('.domain').remove()
  }, [x, y, rows, width, decimals]) // eslint-disable-line

  const onMove = (e) => {
    if (!data.length) return
    const box = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - box.left
    let best = data[0]
    for (const d of data) if (Math.abs(x(d.label) - px) < Math.abs(x(best.label) - px)) best = d
    setHover(best)
  }

  return (
    <div ref={wrap} className="chart" style={{ position: 'relative' }}>
      <svg width={width} height={height} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={`${valueKey} trend`}>
        <defs>
          <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.32" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <g ref={gy} transform={`translate(${m.left},0)`} />
        <g ref={gx} transform={`translate(0,${height - m.bottom})`} />
        {data.length > 1 && <path d={area} fill={`url(#area-${id})`} />}
        {data.length > 1 && <motion.path key={line} d={line} fill="none" stroke={color} strokeWidth="2.500" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }} />}
        {data.map((d) => <circle key={d.label} cx={x(d.label)} cy={y(d.v)} r={hover && hover.label === d.label ? 6 : 3.500} fill="#0b1222" stroke={color} strokeWidth="2.200" />)}
        {hover && <line x1={x(hover.label)} x2={x(hover.label)} y1={m.top} y2={height - m.bottom} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 4" />}
      </svg>
      {hover && (
        <div style={{ position: 'absolute', left: Math.min(width - 130, Math.max(0, x(hover.label) - 55)), top: Math.max(0, y(hover.v) - 52), padding: '6px 10px', borderRadius: 10, background: 'rgba(12,18,34,0.95)', border: '1px solid var(--border-strong)', fontSize: 12.5, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
          <div className="faint">{hover.label}</div>
          <div style={{ fontWeight: 600 }}>{hover.v.toFixed(decimals)}</div>
        </div>
      )}
    </div>
  )
}

function BreakList({ breaks }) {
  if (!breaks.length) {
    return <div className="empty"><Coffee size={28} /><div>No breaks yet. They show up here after your first eye exercise.</div></div>
  }
  return (
    <div>
      {breaks.slice(0, 12).map((b) => (
        <div className="break-row" key={b.breakId}>
          <span>{formatTime(b.triggeredAt)}</span>
          <span className={`tag ${b.strainLevelAtTrigger.toLowerCase()}`}>{b.strainLevelAtTrigger[0] + b.strainLevelAtTrigger.slice(1).toLowerCase()}</span>
          <span className="faint sm">{b.attempts} {b.attempts === 1 ? 'attempt' : 'attempts'} · {Math.round(b.matchRatio * 100)}% match</span>
          <span className={`tag ${b.verified ? 'low' : 'neutral'}`}>{b.verified ? <><CheckCircle2 size={13} /> Verified</> : <><XCircle size={13} /> Not verified</>}</span>
        </div>
      ))}
    </div>
  )
}

export function HistoryChart() {
  const { storage, historyVersion } = useSession()
  const [mode, setMode] = useState('DAILY')
  const [summaries, setSummaries] = useState([])
  const [breaks, setBreaks] = useState([])
  const [loaded, setLoaded] = useState(false)

  const loadData = useCallback(async (m) => {
    const [s, b] = await Promise.all([storage.getSummaries(m), storage.getBreakRecords(50)])
    setSummaries(s)
    setBreaks(b)
    setLoaded(true)
  }, [storage])

  useEffect(() => {
    loadData(mode).catch(() => setLoaded(true))
  }, [mode, historyVersion, loadData])

  const rows = useMemo(() => summaries.map((s) => ({ ...s, label: formatDayLabel(mode === 'DAILY' ? s.date : s.weekStart) })), [summaries, mode])
  const totalMin = rows.reduce((s, r) => s + r.monitoredMinutes, 0)
  const verified = rows.reduce((s, r) => s + r.verifiedBreakCount, 0)
  const total = rows.reduce((s, r) => s + r.breakCount, 0)
  const w = (key) => {
    const rs = rows.filter((r) => typeof r[key] === 'number' && r.monitoredMinutes > 0)
    const wt = rs.reduce((s, r) => s + r.monitoredMinutes, 0)
    return wt ? rs.reduce((s, r) => s + r[key] * r.monitoredMinutes, 0) / wt : null
  }
  const avgBlink = w('avgBlinkRate')
  const avgStrain = w('avgStrainScore')
  const empty = loaded && rows.length === 0

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 22 }}>
        <div>
          <h1 className="display" style={{ fontSize: 'clamp(26px, 3.5vw, 38px)', fontWeight: 600 }}>History & trends</h1>
          <p className="muted" style={{ marginTop: 6 }}>Saved only on this device. Last {mode === 'DAILY' ? '14 days' : '8 weeks'}.</p>
        </div>
        <div className="seg" role="group" aria-label="Time range">
          <button aria-pressed={mode === 'DAILY'} onClick={() => setMode('DAILY')}>Daily</button>
          <button aria-pressed={mode === 'WEEKLY'} onClick={() => setMode('WEEKLY')}>Weekly</button>
        </div>
      </div>

      <TodayPanel />

      <div className="stat-row">
        <div className="card stat"><div className="card-title"><Clock size={15} />Monitored</div><div className="big-num">{formatMinutes(totalMin)}</div></div>
        <div className="card stat"><div className="card-title"><Coffee size={15} />Breaks verified</div><div className="big-num">{verified}<span className="unit">of {total}</span></div></div>
        <div className="card stat"><div className="card-title"><HeartPulse size={15} />Avg blink rate</div><div className="big-num">{avgBlink === null ? '--' : avgBlink.toFixed(0)}<span className="unit">/min</span></div></div>
        <div className="card stat"><div className="card-title"><BarChart3 size={15} />Avg strain</div><div className="big-num">{avgStrain === null ? '--' : avgStrain.toFixed(0)}<span className="unit">/100</span></div></div>
      </div>

      {empty ? (
        <div className="card empty" style={{ padding: 60 }}>
          <BarChart3 size={40} />
          <h3 className="display" style={{ fontSize: 22, color: 'var(--text)' }}>No history yet</h3>
          <p style={{ marginTop: 6 }}>Complete a session. Your trends will appear here after you end it.</p>
        </div>
      ) : (
        <div className="chart-grid">
          <div className="card"><div className="card-title">Blink rate (per min)</div><TrendChart rows={rows} valueKey="avgBlinkRate" color="#5eead4" id="blink" decimals={0} minSpan={10} /></div>
          <div className="card"><div className="card-title">Screen distance (× baseline)</div><TrendChart rows={rows} valueKey="avgDistanceRatio" color="#818cf8" id="dist" decimals={2} minSpan={0.2} /></div>
          <div className="card wide"><div className="card-title">Strain score</div><TrendChart rows={rows} valueKey="avgStrainScore" color="#fbbf24" id="strain" decimals={0} fixedDomain={[0, 100]} /></div>
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-title"><Coffee size={15} />Break history</div>
        <BreakList breaks={breaks} />
      </div>
    </>
  )
}
export default HistoryChart
