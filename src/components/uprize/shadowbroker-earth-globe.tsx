'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   SHADOWBROKER PLANET EARTH — Literal Interactive 3D Globe for UprizeOS

   • Sits right in the living UprizeOS desktop as a spinning, tactile 3D
     Planet Earth (real continental polygons, graticule lines, atmospheric
     Rayleigh limb glow, 3D-occluded orbital satellite rings, and pulsing
     live OSINT hotspot markers fed from real ShadowBroker headlines).
   • Smooth dt-normalized rotation, damped drag throw inertia, silky fly-to
     hotspot easing, HiDPI ResizeObserver scaling, clean tab-hidden &
     reduced-motion RAF gating, and zero canvas memory leaks on unmount.
   • Click Planet Earth to smoothly ENLARGE into an interactive full-size 3D
     Earth Explorer (spin, hover/inspect live OSINT pins & coordinates, and
     launch the full ShadowBroker workspace cleanly with zero UI overlap).
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ExternalLink, Globe2, Maximize2, Radio, Satellite, X } from 'lucide-react'
import {
  createLruMemoizer,
  getAdaptiveFrameBudgetMs,
  isPageHidden,
  subscribePageVisibility,
} from '@/lib/perf-budget'

export const MAX_GLOBE_DPR = 2
export const GLOBE_IDLE_AFTER_MS = 1600

export function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180
}

export interface GlobeMotionState {
  lon: number
  lat: number
  velLon: number
  velLat: number
  targetLon: number | null
  targetLat: number | null
}

export function stepGlobeMotion(
  state: GlobeMotionState,
  dtSec: number,
  opts?: { dragging?: boolean; reducedMotion?: boolean; autoSpinDegPerSec?: number },
): boolean {
  const dt = Math.min(0.05, Math.max(0.001, dtSec))
  const autoSpin = opts?.autoSpinDegPerSec ?? 8.4

  if (opts?.reducedMotion) {
    state.velLon = 0
    state.velLat = 0
    if (state.targetLon !== null) {
      state.lon = state.targetLon
      state.targetLon = null
    }
    if (state.targetLat !== null) {
      state.lat = Math.max(-55, Math.min(55, state.targetLat))
      state.targetLat = null
    }
    return false
  }

  if (opts?.dragging) {
    state.targetLon = null
    state.targetLat = null
    return true
  }

  // Smooth fly-to easing when focusing a hotspot
  if (state.targetLon !== null || state.targetLat !== null) {
    const ease = 1 - Math.exp(-7.5 * dt)
    let stillFlying = false
    if (state.targetLon !== null) {
      const dLon = shortestAngleDeltaDeg(state.lon, state.targetLon)
      if (Math.abs(dLon) < 0.15) {
        state.lon = state.targetLon
        state.targetLon = null
      } else {
        state.lon = (state.lon + dLon * ease + 360) % 360
        stillFlying = true
      }
    }
    if (state.targetLat !== null) {
      const dLat = state.targetLat - state.lat
      if (Math.abs(dLat) < 0.12) {
        state.lat = state.targetLat
        state.targetLat = null
      } else {
        state.lat = Math.max(-55, Math.min(55, state.lat + dLat * ease))
        stillFlying = true
      }
    }
    state.velLon = 0
    state.velLat = 0
    return stillFlying
  }

  // Damped release spin inertia gliding smoothly back into ambient rotation
  if (Math.abs(state.velLon) > 0.35 || Math.abs(state.velLat) > 0.25) {
    state.lon = (state.lon + state.velLon * dt + 360) % 360
    state.lat = Math.max(-55, Math.min(55, state.lat + state.velLat * dt))
    const decay = Math.exp(-4.6 * dt)
    state.velLon *= decay
    state.velLat *= decay
    return true
  }

  state.velLon = 0
  state.velLat = 0
  state.lon = (state.lon + autoSpin * dt + 360) % 360
  return autoSpin !== 0
}

export interface EarthOsintHeadline {
  title: string
  source: string
  link?: string
  riskScore: number
}

interface EarthHotspot {
  id: string
  label: string
  lat: number
  lon: number
  risk: number
  source: string
  headline: string
}

// Compact real-world continental outlines (lon, lat in degrees) for crisp 3D orthographic rendering
const CONTINENTS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  // North America
  [[-168, 66], [-140, 70], [-110, 68], [-82, 62], [-64, 58], [-55, 48], [-68, 44], [-75, 35], [-81, 25], [-88, 21], [-97, 22], [-105, 20], [-115, 31], [-124, 42], [-132, 54], [-152, 60], [-168, 66]],
  // Greenland
  [[-52, 60], [-42, 66], [-22, 74], [-28, 82], [-58, 81], [-62, 72], [-52, 60]],
  // South America
  [[-80, 9], [-70, 12], [-52, 4], [-35, -6], [-40, -22], [-54, -34], [-66, -46], [-72, -54], [-75, -42], [-72, -18], [-81, -4], [-80, 9]],
  // Europe
  [[-9, 37], [-9, 43], [-2, 48], [4, 52], [9, 56], [16, 60], [28, 70], [42, 68], [50, 56], [40, 46], [28, 41], [18, 40], [12, 44], [4, 43], [-4, 36], [-9, 37]],
  // Africa
  [[-17, 15], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 11], [41, -4], [35, -24], [20, -35], [12, -18], [9, 4], [-8, 5], [-17, 15]],
  // Asia
  [[30, 41], [42, 43], [52, 56], [70, 72], [115, 73], [150, 68], [170, 64], [142, 54], [134, 42], [122, 38], [120, 24], [106, 10], [100, 14], [90, 22], [78, 8], [68, 24], [56, 26], [48, 30], [36, 36], [30, 41]],
  // Japan
  [[130, 31], [136, 35], [141, 41], [145, 44], [140, 38], [132, 33], [130, 31]],
  // Indonesia / SE islands
  [[96, 5], [106, -6], [118, -8], [126, -6], [116, -2], [104, 1], [96, 5]],
  // Australia
  [[114, -22], [130, -12], [142, -11], [153, -27], [148, -38], [136, -35], [115, -34], [114, -22]],
]

function inferGeo(title: string, idx: number): { lat: number; lon: number; region: string } {
  const t = title.toLowerCase()
  if (t.includes('ukraine') || t.includes('kyiv') || t.includes('russia') || t.includes('europe')) {
    return { lat: 50.4, lon: 30.5, region: 'Eastern Europe' }
  }
  if (t.includes('gulf') || t.includes('iran') || t.includes('israel') || t.includes('gaza') || t.includes('red sea')) {
    return { lat: 26.2, lon: 50.6, region: 'Middle East' }
  }
  if (t.includes('china') || t.includes('taiwan') || t.includes('korea') || t.includes('japan') || t.includes('pacific')) {
    return { lat: 24.8, lon: 121.0, region: 'Indo-Pacific' }
  }
  if (t.includes('us ') || t.includes('pentagon') || t.includes('washington') || t.includes('america')) {
    return { lat: 38.9, lon: -77.0, region: 'North America' }
  }
  const fallback: Array<{ lat: number; lon: number; region: string }> = [
    { lat: 48.8, lon: 2.3, region: 'Western Europe' },
    { lat: 35.6, lon: 139.7, region: 'East Asia' },
    { lat: 40.7, lon: -74.0, region: 'Atlantic' },
    { lat: 1.3, lon: 103.8, region: 'Strait of Malacca' },
  ]
  return fallback[idx % fallback.length]
}

function projectOrtho(
  latDeg: number,
  lonDeg: number,
  rotLon: number,
  rotLat: number,
): { x: number; y: number; z: number } {
  const lat = (latDeg * Math.PI) / 180
  const lon = ((lonDeg - rotLon) * Math.PI) / 180
  const tilt = (rotLat * Math.PI) / 180
  const cosLat = Math.cos(lat)
  const x = cosLat * Math.sin(lon)
  const y0 = Math.sin(lat)
  const z0 = cosLat * Math.cos(lon)
  const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt)
  const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt)
  return { x, y, z }
}

function readGlobeReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  const mediaMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const attrMatch =
    typeof document !== 'undefined' &&
    document.documentElement?.getAttribute('data-reduce-motion') === 'true'
  return mediaMatch || attrMatch
}

interface GlobeCanvasProps {
  size?: number
  accentHex: string
  hotspots: readonly EarthHotspot[]
  motionRef: React.MutableRefObject<GlobeMotionState>
  wakeSignal: number
  selectedHotspotId?: string | null
  onClickHotspot?: (hs: EarthHotspot) => void
  onTapGlobe?: () => void
  interactiveSpin?: boolean
  showTooltips?: boolean
}

function EarthCanvas({
  size,
  accentHex,
  hotspots,
  motionRef,
  wakeSignal,
  selectedHotspotId,
  onClickHotspot,
  onTapGlobe,
  interactiveSpin = true,
  showTooltips = false,
}: GlobeCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const hotspotsRef = useRef(hotspots)
  const selectedRef = useRef(selectedHotspotId)
  const accentRef = useRef(accentHex)
  const hoveredIdRef = useRef<string | null>(null)
  const wakeRef = useRef<(() => void) | null>(null)
  const [hoveredTip, setHoveredTip] = useState<{ hs: EarthHotspot; x: number; y: number } | null>(null)

  useEffect(() => {
    hotspotsRef.current = hotspots
    wakeRef.current?.()
  }, [hotspots])
  useEffect(() => {
    selectedRef.current = selectedHotspotId
    wakeRef.current?.()
  }, [selectedHotspotId])
  useEffect(() => {
    accentRef.current = accentHex
    wakeRef.current?.()
  }, [accentHex])
  useEffect(() => {
    wakeRef.current?.()
  }, [wakeSignal])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let disposed = false
    let reduceMotion = readGlobeReducedMotion()
    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null

    let cssSize = size ?? Math.max(156, Math.min(410, Math.floor(wrap.clientWidth || 360)))
    let dpr = 1
    let dragging = false
    let moved = false
    let lastX = 0
    let lastY = 0
    let lastMoveTs = 0
    let raf = 0
    let lastTs = performance.now()
    let lastPaintTs = 0
    let lastInteractionTs = performance.now()
    let simTime = 0
    const labelWidthCache = createLruMemoizer<string, number>(64)
    const labelFont = '600 10px "JetBrains Mono", ui-monospace, monospace'

    const measureLabelWidth = (text: string): number =>
      labelWidthCache.getOrCompute(text, () => {
        ctx.font = labelFont
        return ctx.measureText(text).width
      })

    const resizeCanvas = () => {
      const measured = size ?? Math.max(220, Math.min(410, Math.floor(wrap.clientWidth || 360)))
      cssSize = Math.max(120, measured)
      dpr = Math.max(1, Math.min(MAX_GLOBE_DPR, window.devicePixelRatio || 1))
      const targetPx = Math.round(cssSize * dpr)
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx
        canvas.height = targetPx
      }
      canvas.style.width = `${cssSize}px`
      canvas.style.height = `${cssSize}px`
      lastPaintTs = 0
      scheduleDraw()
    }

    const pickHotspot = (mx: number, my: number): { hs: EarthHotspot; x: number; y: number } | null => {
      const cx = cssSize / 2
      const cy = cssSize / 2
      const R = cssSize * 0.39
      const m = motionRef.current
      let best: { hs: EarthHotspot; x: number; y: number; d: number } | null = null
      for (const hs of hotspotsRef.current) {
        const p = projectOrtho(hs.lat, hs.lon, m.lon, m.lat)
        if (p.z > 0.05) {
          const hx = cx + p.x * R
          const hy = cy - p.y * R
          const d = Math.hypot(mx - hx, my - hy)
          if (d < 18 && (!best || d < best.d)) {
            best = { hs, x: hx, y: hy, d }
          }
        }
      }
      return best ? { hs: best.hs, x: best.x, y: best.y } : null
    }

    const onDown = (e: PointerEvent) => {
      if (!interactiveSpin) return
      dragging = true
      moved = false
      lastX = e.clientX
      lastY = e.clientY
      lastMoveTs = performance.now()
      lastInteractionTs = lastMoveTs
      motionRef.current.velLon = 0
      motionRef.current.velLat = 0
      motionRef.current.targetLon = null
      motionRef.current.targetLat = null
      if (showTooltips) setHoveredTip(null)
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {
        // Ignore synthetic capture failures
      }
      scheduleDraw()
    }

    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const now = performance.now()
        const moveDt = Math.max(0.008, (now - lastMoveTs) / 1000)
        const dx = e.clientX - lastX
        const dy = e.clientY - lastY
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true
        const dLon = -dx * 0.42
        const dLat = dy * 0.35
        motionRef.current.lon = (motionRef.current.lon + dLon + 360) % 360
        motionRef.current.lat = Math.max(-55, Math.min(55, motionRef.current.lat + dLat))
        motionRef.current.velLon = Math.max(-240, Math.min(240, dLon / moveDt))
        motionRef.current.velLat = Math.max(-140, Math.min(140, dLat / moveDt))
        lastX = e.clientX
        lastY = e.clientY
        lastMoveTs = now
        lastInteractionTs = now
        scheduleDraw()
        return
      }
      if (!showTooltips) return
      const rect = canvas.getBoundingClientRect()
      const hit = pickHotspot(e.clientX - rect.left, e.clientY - rect.top)
      const nextId = hit ? hit.hs.id : null
      const clampedHit = hit
        ? {
            hs: hit.hs,
            x: Math.max(8, Math.min(Math.max(8, cssSize - 232), hit.x + 12 > cssSize - 220 ? hit.x - 236 : hit.x + 12)),
            y: Math.max(8, Math.min(Math.max(8, cssSize - 76), hit.y - 54)),
          }
        : null
      if (nextId !== hoveredIdRef.current) {
        hoveredIdRef.current = nextId
        lastInteractionTs = performance.now()
        setHoveredTip(clampedHit)
        scheduleDraw()
      } else if (clampedHit) {
        setHoveredTip(clampedHit)
      }
    }

    const onLeave = () => {
      if (hoveredIdRef.current !== null) {
        hoveredIdRef.current = null
        setHoveredTip(null)
        scheduleDraw()
      }
    }

    const onUp = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      lastInteractionTs = performance.now()
      try {
        canvas.releasePointerCapture(e.pointerId)
      } catch {
        // Ignore if not captured
      }
      if (!moved) {
        const rect = canvas.getBoundingClientRect()
        const hit = pickHotspot(e.clientX - rect.left, e.clientY - rect.top)
        if (hit && onClickHotspot) {
          onClickHotspot(hit.hs)
          scheduleDraw()
          return
        }
        onTapGlobe?.()
      }
      scheduleDraw()
    }

    const drawSatellitesHalf = (front: boolean, cx: number, cy: number, R: number) => {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(-0.34)
      ctx.strokeStyle = front ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.11)'
      ctx.lineWidth = front ? 0.95 : 0.7
      ctx.beginPath()
      ctx.ellipse(0, 0, R * 1.15, R * 0.36, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2)
      ctx.stroke()

      for (let s = 0; s < 3; s++) {
        const ang = (simTime * (0.55 + s * 0.22) + s * 2.1) % (Math.PI * 2)
        const isFront = Math.sin(ang) >= 0
        if (isFront !== front) continue
        const sx = Math.cos(ang) * R * 1.15
        const sy = Math.sin(ang) * R * 0.36
        const satCol = s === 0 ? '#38BDF8' : '#F5A642'
        ctx.fillStyle = satCol
        ctx.globalAlpha = front ? 0.96 : 0.45
        ctx.beginPath()
        ctx.arc(sx, sy, cssSize > 260 ? (front ? 2.8 : 2.0) : (front ? 2.0 : 1.4), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.restore()
    }

    const paintFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      if (!reduceMotion) simTime += dt * 1.8

      const motionActive = stepGlobeMotion(motionRef.current, dt, {
        dragging,
        reducedMotion: reduceMotion,
        autoSpinDegPerSec: hoveredIdRef.current ? 0 : showTooltips ? 2.4 : 8.4,
      })

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssSize, cssSize)

      const cx = cssSize / 2
      const cy = cssSize / 2
      const R = cssSize * 0.39
      const rotLon = motionRef.current.lon
      const rotLat = motionRef.current.lat
      const accent = accentRef.current

      // 1. Back-side orbital ring & occluded satellites (behind Earth)
      drawSatellitesHalf(false, cx, cy, R)

      // 2. Outer atmospheric Rayleigh glow
      const halo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.24)
      halo.addColorStop(0, `${accent}38`)
      halo.addColorStop(0.55, 'rgba(56, 189, 248, 0.14)')
      halo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2)
      ctx.fill()

      // 3. Ocean sphere with directional sunlit shading
      const ocean = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.34, R * 0.1, cx, cy, R)
      ocean.addColorStop(0, '#0F2942')
      ocean.addColorStop(0.55, '#071426')
      ocean.addColorStop(1, '#02070F')
      ctx.fillStyle = ocean
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.fill()

      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.clip()

      // Subtle lat/lon graticule grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)'
      ctx.lineWidth = 0.7
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath()
        let started = false
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = projectOrtho(lat, lon, rotLon, rotLat)
          if (p.z > 0) {
            const px = cx + p.x * R
            const py = cy - p.y * R
            if (!started) {
              ctx.moveTo(px, py)
              started = true
            } else {
              ctx.lineTo(px, py)
            }
          } else {
            started = false
          }
        }
        ctx.stroke()
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath()
        let started = false
        for (let lat = -84; lat <= 84; lat += 6) {
          const p = projectOrtho(lat, lon, rotLon, rotLat)
          if (p.z > 0) {
            const px = cx + p.x * R
            const py = cy - p.y * R
            if (!started) {
              ctx.moveTo(px, py)
              started = true
            } else {
              ctx.lineTo(px, py)
            }
          } else {
            started = false
          }
        }
        ctx.stroke()
      }

      // Continents (bioluminescent land polygons)
      for (const poly of CONTINENTS) {
        ctx.beginPath()
        let vis = 0
        for (let i = 0; i < poly.length; i++) {
          const [lon, lat] = poly[i]
          const p = projectOrtho(lat, lon, rotLon, rotLat)
          if (p.z > -0.15) vis++
          const scale = p.z < 0 ? 1 / Math.max(0.001, Math.hypot(p.x, p.y)) : 1
          const px = cx + p.x * scale * R
          const py = cy - p.y * scale * R
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        if (vis >= 2) {
          ctx.closePath()
          ctx.fillStyle = `${accent}36`
          ctx.fill()
          ctx.strokeStyle = `${accent}AA`
          ctx.lineWidth = cssSize > 260 ? 1.2 : 0.85
          ctx.stroke()
        }
      }

      // Atmospheric inner rim highlight
      const rim = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R)
      rim.addColorStop(0, 'rgba(0,0,0,0)')
      rim.addColorStop(0.84, 'rgba(56, 189, 248, 0.08)')
      rim.addColorStop(1, `${accent}78`)
      ctx.fillStyle = rim
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // 4. Front-side orbital ring & foreground satellites
      drawSatellitesHalf(true, cx, cy, R)

      // 5. Live ShadowBroker OSINT hotspot beacons on Earth surface
      for (const hs of hotspotsRef.current) {
        const p = projectOrtho(hs.lat, hs.lon, rotLon, rotLat)
        if (p.z <= 0.05) continue
        const hx = cx + p.x * R
        const hy = cy - p.y * R
        const isSel = selectedRef.current === hs.id
        const isHov = hoveredIdRef.current === hs.id
        const col = hs.risk >= 4 ? '#F5A642' : '#38BDF8'
        const pulse = reduceMotion ? 0.45 : (Math.sin(simTime * 2.4 + hs.lon) + 1) * 0.5
        ctx.strokeStyle = isHov ? '#F1F5F9' : col
        ctx.globalAlpha = isSel || isHov ? 0.85 : 0.38 + pulse * 0.42
        ctx.lineWidth = isSel || isHov ? 1.9 : 1.1
        ctx.beginPath()
        ctx.arc(hx, hy, (isSel || isHov ? 8.5 : 5) + pulse * 4.5, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
        ctx.fillStyle = isSel || isHov ? '#F1F5F9' : col
        ctx.beginPath()
        ctx.arc(hx, hy, isSel || isHov ? 4.0 : 2.7, 0, Math.PI * 2)
        ctx.fill()

        if (cssSize > 260) {
          ctx.font = labelFont
          const tw = measureLabelWidth(hs.label)
          ctx.fillStyle = 'rgba(7, 8, 11, 0.78)'
          ctx.fillRect(hx + 7, hy - 7, tw + 8, 14)
          ctx.fillStyle = isSel || isHov ? '#F1F5F9' : 'rgba(241, 245, 249, 0.92)'
          ctx.fillText(hs.label, hx + 11, hy + 3)
        }
      }

      if (!reduceMotion || motionActive) {
        raf = requestAnimationFrame(tick)
      }
    }

    const tick = (now: number) => {
      raf = 0
      if (disposed || isPageHidden()) return
      const m = motionRef.current
      const isIdle =
        !dragging &&
        m.targetLon === null &&
        m.targetLat === null &&
        Math.abs(m.velLon) <= 0.35 &&
        Math.abs(m.velLat) <= 0.25 &&
        now - lastInteractionTs > GLOBE_IDLE_AFTER_MS
      const budgetMs = getAdaptiveFrameBudgetMs({
        idle: isIdle,
        hidden: false,
        reducedMotion: reduceMotion,
      })
      if (Number.isFinite(budgetMs) && lastPaintTs > 0 && now - lastPaintTs < budgetMs - 1) {
        raf = requestAnimationFrame(tick)
        return
      }
      lastPaintTs = now
      paintFrame(now)
    }

    const scheduleDraw = () => {
      if (disposed || isPageHidden()) return
      if (raf) return
      lastTs = performance.now()
      raf = requestAnimationFrame(tick)
    }

    wakeRef.current = () => {
      lastInteractionTs = performance.now()
      lastPaintTs = 0
      scheduleDraw()
    }
    resizeCanvas()
    const ro = new ResizeObserver(resizeCanvas)
    ro.observe(wrap)

    const onVisibility = () => {
      if (isPageHidden()) {
        if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
        }
      } else {
        lastPaintTs = 0
        scheduleDraw()
      }
    }
    const onMotion = () => {
      reduceMotion = readGlobeReducedMotion()
      lastPaintTs = 0
      scheduleDraw()
    }

    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    document.addEventListener('visibilitychange', onVisibility)
    const unsubVis = subscribePageVisibility(onVisibility)
    mql?.addEventListener?.('change', onMotion)
    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(onMotion)
        : null
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })

    return () => {
      disposed = true
      wakeRef.current = null
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      mo?.disconnect()
      unsubVis()
      labelWidthCache.clear()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      document.removeEventListener('visibilitychange', onVisibility)
      mql?.removeEventListener?.('change', onMotion)
      canvas.width = 0
      canvas.height = 0
    }
  }, [interactiveSpin, motionRef, onClickHotspot, onTapGlobe, showTooltips, size])

  return (
    <div
      ref={wrapRef}
      className="relative flex items-center justify-center"
      style={size ? { width: size, height: size } : { width: 'min(410px, calc(100vw - 80px))', aspectRatio: '1 / 1' }}
    >
      <canvas
        ref={canvasRef}
        data-earth-globe-canvas="true"
        aria-label="Interactive 3D Planet Earth Globe"
        style={{ width: size ?? '100%', height: size ?? '100%', touchAction: 'none' }}
        className={`block select-none touch-none ${
          hoveredTip ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />
      {showTooltips && hoveredTip && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-[12] max-w-[230px] rounded-lg border border-white/[0.12] bg-[#090b10]/96 px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.08)] transition-opacity duration-150"
          style={{
            left: hoveredTip.x,
            top: hoveredTip.y,
            contain: 'layout paint',
          }}
        >
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
            <span className="font-semibold text-[#f5a642]">{hoveredTip.hs.label}</span>
            <span className="text-[#94a3b8]">
              {hoveredTip.hs.lat.toFixed(1)}°, {hoveredTip.hs.lon.toFixed(1)}°
            </span>
          </div>
          <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#f1f5f9]">
            {hoveredTip.hs.headline}
          </div>
        </div>
      )}
    </div>
  )
}

export interface ShadowBrokerEarthGlobeProps {
  headlines: readonly EarthOsintHeadline[]
  accentHex: string
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
  onOpenShadowBrokerWindow: () => void
  onAskOsint: (prompt: string) => void
}

function ShadowBrokerEarthGlobeImpl({
  headlines,
  accentHex,
  expanded,
  onExpandedChange,
  onOpenShadowBrokerWindow,
  onAskOsint,
}: ShadowBrokerEarthGlobeProps) {
  const motionRef = useRef<GlobeMotionState>({
    lon: 20,
    lat: 18,
    velLon: 0,
    velLat: 0,
    targetLon: null,
    targetLat: null,
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [wakeSignal, setWakeSignal] = useState(0)

  const hotspots: EarthHotspot[] = useMemo(
    () =>
      (
        headlines.length > 0
          ? headlines.slice(0, 5)
          : [
              { title: 'Global Aviation & Maritime OSINT Live', source: 'ShadowBroker', riskScore: 3 },
              { title: 'Orbital Satellite & RF Telemetry Sweep', source: 'ShadowBroker', riskScore: 2 },
            ]
      ).map((h, i) => {
        const geo = inferGeo(h.title, i)
        return {
          id: `earth_hs_${i}`,
          label: geo.region,
          lat: geo.lat,
          lon: geo.lon,
          risk: h.riskScore,
          source: h.source,
          headline: h.title,
        }
      }),
    [headlines],
  )

  const activeHotspot = hotspots.find((h) => h.id === selectedId) ?? hotspots[0]

  const focusHotspot = useCallback((hs: EarthHotspot) => {
    setSelectedId(hs.id)
    motionRef.current.targetLon = hs.lon
    motionRef.current.targetLat = Math.max(-45, Math.min(45, hs.lat))
    motionRef.current.velLon = 0
    motionRef.current.velLat = 0
    setWakeSignal((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onExpandedChange(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded, onExpandedChange])

  return (
    <>
      {/* Desktop Floating Interactive Planet Earth Orb (Drag to Spin · Click to Enlarge) */}
      {!expanded && (
        <div
          data-earth-globe-orb="true"
          className="pointer-events-auto flex flex-col items-center"
          style={{ fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)', contain: 'layout paint' }}
        >
          <div
            className="group relative rounded-full p-1 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105"
            title="Drag to spin Planet Earth · Click to enlarge & explore live global signals"
          >
            <EarthCanvas
              size={156}
              accentHex={accentHex}
              hotspots={hotspots}
              motionRef={motionRef}
              wakeSignal={wakeSignal}
              onTapGlobe={() => onExpandedChange(true)}
            />
            <button
              type="button"
              onClick={() => onExpandedChange(true)}
              aria-label="Enlarge Planet Earth"
              className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.14] bg-[#090b10]/94 text-[#f1f5f9] opacity-90 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:border-[#f5a642]/60 group-hover:text-[#f5a642] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
              title="Enlarge Planet Earth"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onExpandedChange(true)}
            className="-mt-1 flex max-w-[188px] flex-col items-center rounded-xl border border-[#f5a642]/30 bg-[#090b10]/94 px-2.5 py-1.5 text-center font-mono text-[9.5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#f5a642]/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <span className="flex items-center gap-1 font-semibold text-[#f5a642]">
              <Globe2 className="h-2.5 w-2.5" />
              <span>PLANET EARTH</span>
            </span>
            <span className="w-full truncate text-[#94a3b8]">
              {activeHotspot?.headline || 'Click globe to explore'}
            </span>
          </button>
        </div>
      )}

      {/* Enlarged Interactive 3D Planet Earth Explorer Overlay */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Planetary Signal Explorer"
          data-earth-globe-expanded="true"
          className="pointer-events-auto fixed inset-0 z-[44] flex items-center justify-center bg-[#07080b]/82 px-4 pb-16 pt-10 backdrop-blur-md"
          style={{ fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onExpandedChange(false)
          }}
        >
          <div className="relative flex w-full max-w-[960px] flex-col gap-5 rounded-2xl border border-white/[0.11] bg-[#090b10]/95 p-5 shadow-[0_28px_80px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.08)] md:flex-row md:items-center">
            <button
              type="button"
              onClick={() => onExpandedChange(false)}
              aria-label="Close Planetary Signal Explorer"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.03] text-[#94a3b8] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/[0.2] hover:bg-white/[0.06] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
              title="Shrink back to desktop orb (Esc)"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Enlarged Spinnable 3D Planet Earth */}
            <div className="flex flex-col items-center justify-center">
              <EarthCanvas
                accentHex={accentHex}
                hotspots={hotspots}
                motionRef={motionRef}
                wakeSignal={wakeSignal}
                selectedHotspotId={activeHotspot?.id ?? null}
                onClickHotspot={focusHotspot}
                showTooltips
              />
              <span className="mt-1 font-mono text-[10.5px] text-[#94a3b8]">
                Drag to spin Planet Earth · Click any amber or electric-blue signal pin to focus
              </span>
            </div>

            {/* Live ShadowBroker OSINT Intel & Clean OS Window Launch */}
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#f5a642]">
                  <Satellite className="h-4 w-4" />
                  <span>Planetary Signal Explorer</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">
                  Spin Earth to inspect live global signals, hover or click any beacon for
                  coordinates, or generate an interactive briefing workspace on demand.
                </p>
              </div>

              <div className="max-h-[250px] space-y-1.5 overflow-y-auto pr-1">
                {hotspots.map((hs) => {
                  const sel = hs.id === activeHotspot?.id
                  return (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => focusHotspot(hs)}
                      className={`flex w-full flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                        sel
                          ? 'border-[#f5a642]/55 bg-[#f5a642]/12 text-[#f1f5f9]'
                          : 'border-white/[0.08] bg-[#0c0e13]/90 text-[#94a3b8] hover:border-white/[0.18] hover:text-[#f1f5f9]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                        <span className="flex items-center gap-1.5 text-[#f5a642]">
                          <Radio className="h-3 w-3" />
                          <span>{hs.label}</span>
                        </span>
                        <span className="text-[#7b8ba1]">
                          {hs.lat.toFixed(1)}°, {hs.lon.toFixed(1)}° · {hs.source}
                        </span>
                      </div>
                      <div className="text-xs leading-snug text-[#f1f5f9]">{hs.headline}</div>
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeHotspot && (
                  <button
                    type="button"
                    onClick={() => {
                      onAskOsint(
                        `Build a structured briefing & timeline for this global signal (${activeHotspot.label} · ${activeHotspot.source}): ${activeHotspot.headline}`,
                      )
                      onExpandedChange(false)
                    }}
                    className="flex items-center gap-1.5 rounded-lg px-4 py-2 font-mono text-xs font-semibold text-[#07080b] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    style={{ backgroundColor: accentHex }}
                  >
                    <Globe2 className="h-4 w-4" />
                    <span>Generate Signal Brief</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onExpandedChange(false)
                    onOpenShadowBrokerWindow()
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.11] bg-white/[0.04] px-3 py-2 font-mono text-xs text-[#f1f5f9] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/[0.2] hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                >
                  <span>Open Live World Feed App</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-75" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export const ShadowBrokerEarthGlobe = memo(ShadowBrokerEarthGlobeImpl)

export default ShadowBrokerEarthGlobe
