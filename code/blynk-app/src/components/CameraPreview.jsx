import React, { useEffect, useRef } from 'react'
import { Camera, EyeOff, ScanFace, UserX } from 'lucide-react'
import { useSession } from '../context/MonitoringSessionContext.jsx'

// Local preview with the landmark overlay drawn on a canvas. Nothing here leaves the browser.
export function CameraPreview({ compact = false }) {
  const { registerCanvas, status, metrics, showPreview } = useSession()
  const ref = useRef(null)
  useEffect(() => registerCanvas(ref.current), [registerCanvas])
  const running = status === 'running'
  return (
    <div className="cam-frame" style={compact ? { aspectRatio: '16 / 10' } : undefined}>
      <canvas ref={ref} width="640" height="480" style={{ visibility: running && showPreview ? 'visible' : 'hidden' }} aria-label="Camera preview with eye tracking overlay" />
      {!running && (
        <div className="cam-empty">
          <div className="ring"><Camera size={34} /></div>
          <div>
            <div style={{ color: 'var(--text-2)', fontWeight: 600 }}>Camera is off</div>
            <div className="sm">Video is processed on this device and never saved.</div>
          </div>
        </div>
      )}
      {running && !showPreview && (
        <div className="cam-empty">
          <div className="ring"><EyeOff size={30} /></div>
          <div className="sm">Preview hidden. Your session continues.</div>
        </div>
      )}
      {running && showPreview && <div className="scan" />}
      {running && (
        <div className="cam-badges">
          <span className="chip">
            {metrics.facePresent ? <><span className="dot ok" /><ScanFace size={14} /> Face detected</> : <><span className="dot warn pulse" /><UserX size={14} /> No face detected</>}
          </span>
          <span className="chip">{metrics.fps || '--'} fps</span>
        </div>
      )}
    </div>
  )
}
