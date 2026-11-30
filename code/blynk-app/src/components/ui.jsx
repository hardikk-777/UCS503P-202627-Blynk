import React, { useEffect, useMemo, useRef, useState } from 'react'
import { animate, useMotionValue } from 'framer-motion'
import * as d3 from 'd3'

export function Logo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="1" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <path d="M6 32c6.5-12 15-18 26-18s19.500 6 26 18c-6.500 12-15 18-26 18S12.500 44 6 32z" fill="none" stroke="url(#logo-g)" strokeWidth="4.500" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="9" fill="url(#logo-g)" />
      <circle cx="35" cy="29" r="2.800" fill="#07101c" opacity="0.65" />
    </svg>
  )
}

// Counts smoothly to a new value. Shows `fallback` when there is no value.
export function AnimatedNumber({ value, decimals = 0, fallback = '--' }) {
  const mv = useMotionValue(value ?? 0)
  const [text, setText] = useState(value == null ? '' : Number(value).toFixed(decimals))
  useEffect(() => mv.on('change', (v) => setText(v.toFixed(decimals))), [mv, decimals])
  useEffect(() => {
    if (value == null) return undefined
    const controls = animate(mv, value, { duration: 0.6, ease: 'easeOut' })
    return () => controls.stop()
  }, [value, mv])
  if (value == null || Number.isNaN(value)) return <>{fallback}</>
  return <>{text}</>
}

// Small d3 line chart used on the dashboard.
export function Sparkline({ data, color = '#5eead4', min, max, id }) {
  const W = 300
  const H = 64
  const { line, area } = useMemo(() => {
    const vals = data.filter((v) => v !== null && v !== undefined)
    if (vals.length < 2) return { line: null, area: null }
    const lo = min ?? Math.min(...vals)
    const hi = max ?? Math.max(...vals)
    const x = d3.scaleLinear().domain([0, Math.max(1, data.length - 1)]).range([2, W - 2])
    const y = d3.scaleLinear().domain([lo, hi === lo ? lo + 1 : hi]).range([H - 6, 6])
    const def = (d) => d !== null && d !== undefined
    const l = d3.line().defined(def).x((d, i) => x(i)).y((d) => y(d)).curve(d3.curveMonotoneX)
    const a = d3.area().defined(def).x((d, i) => x(i)).y0(H).y1((d) => y(d)).curve(d3.curveMonotoneX)
    return { line: l(data), area: a(data) }
  }, [data, min, max])
  const gid = `spark-${id}`
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={area} fill={`url(#${gid})`} />}
      {line ? (
        <path d={line} fill="none" stroke={color} strokeWidth="2.200" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ) : (
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  )
}

export function ProgressRing({ value, size = 112, stroke = 10, color = '#5eead4', children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.min(1, Math.max(0, value))
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 0.4s ease, stroke 0.4s' }}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  )
}

export function useElementWidth(ref) {
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return undefined
    const ro = new ResizeObserver(([entry]) => setW(Math.max(240, Math.floor(entry.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [ref])
  return w
}

export function useWindowSize() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return size
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err) {
    console.warn('Ambient visual disabled:', err && err.message)
  }
  render() {
    return this.state.failed ? this.props.fallback ?? null : this.props.children
  }
}
