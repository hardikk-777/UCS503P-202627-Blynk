// AmbientVisual — a Three.js scene (react-three-fiber) behind the UI that reacts to strain (FR-12).
// LOW is a calm blue orb, MODERATE turns amber, HIGH is a restless red.
import React, { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MeshDistortMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { useSession } from '../context/MonitoringSessionContext.jsx'
import { ErrorBoundary } from './ui.jsx'

const STOPS = [
  [0, '#3b82f6'],
  [30, '#22d3ee'],
  [45, '#f59e0b'],
  [70, '#ef4444'],
  [100, '#dc2626'],
].map(([s, c]) => [s, new THREE.Color(c)])

// score (0..100) -> colour temperature and motion speed
export function mapStrainToVisual(level, score) {
  const s = Math.min(100, Math.max(0, score))
  let i = 0
  while (i < STOPS.length - 2 && s > STOPS[i + 1][0]) i++
  const [s0, c0] = STOPS[i]
  const [s1, c1] = STOPS[i + 1]
  const color = c0.clone().lerp(c1, (s - s0) / (s1 - s0))
  return { level, color, speed: 0.35 + (s / 100) * 1.6, distort: 0.22 + (s / 100) * 0.5, drift: 0.04 + (s / 100) * 0.3 }
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch (e) {
    return false
  }
}

function Scene({ targetRef }) {
  const orb = useRef()
  const mat = useRef()
  const swarm = useRef()
  const light = useRef()
  const { viewport } = useThree()
  const positions = useMemo(() => {
    const n = 700
    const arr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = 3.2 + Math.random() * 3.8
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th)
      arr[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7
      arr[i * 3 + 2] = r * Math.cos(ph) - 2
    }
    return arr
  }, [])
  const pointsMat = useRef()

  useFrame((state, dt) => {
    const t = targetRef.current
    const k = 1 - Math.exp(-dt * 2.2) // smooth, frame-rate independent easing
    if (mat.current) {
      mat.current.color.lerp(t.color, k)
      mat.current.emissive.lerp(t.color, k)
      mat.current.distort += (t.distort - mat.current.distort) * k
      mat.current.speed += (t.speed - mat.current.speed) * k
    }
    if (light.current) light.current.color.lerp(t.color, k)
    if (pointsMat.current) pointsMat.current.color.lerp(t.color, k)
    if (orb.current) {
      orb.current.rotation.y += dt * 0.12 * (0.6 + t.speed)
      orb.current.rotation.x += dt * 0.05
      const wide = viewport.width > 7
      orb.current.position.x += ((wide ? viewport.width * 0.36 : viewport.width * 0.3) - orb.current.position.x) * k
      orb.current.position.y += ((wide ? viewport.height * 0.3 : viewport.height * 0.32) - orb.current.position.y) * k
      const sc = wide ? 0.95 : 0.7
      orb.current.scale.setScalar(sc + Math.sin(state.clock.elapsedTime * (0.8 + t.speed)) * 0.04)
    }
    if (swarm.current) swarm.current.rotation.y += dt * t.drift
  })

  return (
    <>
      <ambientLight intensity={0.35} />
      <pointLight ref={light} position={[4, 3, 5]} intensity={55} color="#3b82f6" />
      <mesh ref={orb} position={[2.6, 0.1, -1]}>
        <icosahedronGeometry args={[1, 24]} />
        <MeshDistortMaterial
          ref={mat} color="#3b82f6" emissive="#3b82f6" emissiveIntensity={0.75} roughness={0.2} metalness={0.1}
          transparent opacity={0.45} distort={0.3} speed={0.6}
        />
      </mesh>
      <points ref={swarm}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial ref={pointsMat} size={0.035} sizeAttenuation transparent opacity={0.65} color="#3b82f6" depthWrite={false} />
      </points>
    </>
  )
}

export function AmbientVisual() {
  const { settings, status, metrics } = useSession()
  const running = status === 'running'
  const target = useRef(mapStrainToVisual('LOW', 0))
  target.current = mapStrainToVisual(running ? metrics.strain.level : 'LOW', running ? metrics.strain.score : 8)
  const supported = useMemo(() => webglAvailable(), [])
  if (!settings.ambientVisualEnabled || !supported) return null
  return (
    <div className="ambient" aria-hidden="true">
      <ErrorBoundary>
        <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 6], fov: 50 }} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
          <Scene targetRef={target} />
        </Canvas>
      </ErrorBoundary>
    </div>
  )
}
AmbientVisual.mapStrainToVisual = mapStrainToVisual
export default AmbientVisual
