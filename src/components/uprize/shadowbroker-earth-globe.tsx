'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   SHADOWBROKER PLANET EARTH — Literal Interactive 3D Globe for UprizeOS

   • Sits right in the living UprizeOS desktop as a spinning, tactile 3D
     Planet Earth (real continental polygons, graticule lines, atmospheric
     Rayleigh limb glow, orbital satellite rings, and pulsing live OSINT
     hotspot markers fed from real ShadowBroker headlines).
   • Drag directly on the globe to spin Planet Earth in 3D.
   • Click Planet Earth to smoothly ENLARGE into an interactive full-size 3D
     Earth Explorer (spin, inspect live OSINT pins & coordinates, and launch
     the full ShadowBroker MapLibre OS Window cleanly with zero UI overlap).
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Globe2, Maximize2, Radio, Satellite, X } from 'lucide-react'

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

interface GlobeCanvasProps {
  size: number
  accentHex: string
  hotspots: readonly EarthHotspot[]
  rotLonRef: React.MutableRefObject<number>
  rotLatRef: React.MutableRefObject<number>
  selectedHotspotId?: string | null
  onClickHotspot?: (hs: EarthHotspot) => void
  onTapGlobe?: () => void
  interactiveSpin?: boolean
}

function EarthCanvas({
  size,
  accentHex,
  hotspots,
  rotLonRef,
  rotLatRef,
  selectedHotspotId,
  onClickHotspot,
  onTapGlobe,
  interactiveSpin = true,
}: GlobeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const hotspotsRef = useRef(hotspots)
  const selectedRef = useRef(selectedHotspotId)
  const accentRef = useRef(accentHex)

  useEffect(() => { hotspotsRef.current = hotspots }, [hotspots])
  useEffect(() => { selectedRef.current = selectedHotspotId }, [selectedHotspotId])
  useEffect(() => { accentRef.current = accentHex }, [accentHex])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.scale(dpr, dpr)

    let dragging = false
    let moved = false
    let lastX = 0
    let lastY = 0
    let raf = 0
    let t = 0

    const onDown = (e: PointerEvent) => {
      if (!interactiveSpin) return
      dragging = true
      moved = false
      lastX = e.clientX
      lastY = e.clientY
      canvas.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true
      rotLonRef.current -= dx * 0.42
      rotLatRef.current = Math.max(-55, Math.min(55, rotLatRef.current + dy * 0.35))
      lastX = e.clientX
      lastY = e.clientY
    }
    const onUp = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      try { canvas.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
      if (!moved) {
        const rect = canvas.getBoundingClientRect()
        const mx = e.clientX - rect.left
        const my = e.clientY - rect.top
        const cx = size / 2
        const cy = size / 2
        const R = size * 0.39
        // Check hotspot click first
        if (onClickHotspot) {
          for (const hs of hotspotsRef.current) {
            const p = projectOrtho(hs.lat, hs.lon, rotLonRef.current, rotLatRef.current)
            if (p.z > 0.05) {
              const hx = cx + p.x * R
              const hy = cy - p.y * R
              if (Math.hypot(mx - hx, my - hy) < 16) {
                onClickHotspot(hs)
                return
              }
            }
          }
        }
        onTapGlobe?.()
      }
    }

    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)

    const draw = () => {
      raf = requestAnimationFrame(draw)
      if (!dragging) rotLonRef.current = (rotLonRef.current + 0.14) % 360
      t += 0.03

      const cx = size / 2
      const cy = size / 2
      const R = size * 0.39
      const rotLon = rotLonRef.current
      const rotLat = rotLatRef.current
      const accent = accentRef.current

      ctx.clearRect(0, 0, size, size)

      // Outer atmospheric Rayleigh glow
      const halo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.24)
      halo.addColorStop(0, `${accent}38`)
      halo.addColorStop(0.55, '#0EA5E922')
      halo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2)
      ctx.fill()

      // Ocean sphere with directional sunlit shading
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
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)'
      ctx.lineWidth = 0.7
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath()
        let started = false
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = projectOrtho(lat, lon, rotLon, rotLat)
          if (p.z > 0) {
            const px = cx + p.x * R
            const py = cy - p.y * R
            if (!started) { ctx.moveTo(px, py); started = true } else ctx.lineTo(px, py)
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
            if (!started) { ctx.moveTo(px, py); started = true } else ctx.lineTo(px, py)
          } else {
            started = false
          }
        }
        ctx.stroke()
      }

      // Continents (emerald/cyan illuminated land polygons)
      for (const poly of CONTINENTS) {
        ctx.beginPath()
        let vis = 0
        for (let i = 0; i < poly.length; i++) {
          const [lon, lat] = poly[i]
          const p = projectOrtho(lat, lon, rotLon, rotLat)
          if (p.z > -0.15) vis++
          // Clamp back-side vertices cleanly onto limb so polygons never wrap wildly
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
          ctx.lineWidth = size > 260 ? 1.2 : 0.85
          ctx.stroke()
        }
      }

      // Atmospheric inner rim highlight
      const rim = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R)
      rim.addColorStop(0, 'rgba(0,0,0,0)')
      rim.addColorStop(0.84, 'rgba(56, 189, 248,0.06)')
      rim.addColorStop(1, `${accent}78`)
      ctx.fillStyle = rim
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // Orbital satellite ring + live moving satellites
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(-0.34)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.ellipse(0, 0, R * 1.14, R * 0.36, 0, 0, Math.PI * 2)
      ctx.stroke()
      for (let s = 0; s < 3; s++) {
        const ang = t * (0.55 + s * 0.22) + s * 2.1
        const sx = Math.cos(ang) * R * 1.14
        const sy = Math.sin(ang) * R * 0.36
        ctx.fillStyle = s === 0 ? '#38BDF8' : '#FACC15'
        ctx.beginPath()
        ctx.arc(sx, sy, size > 260 ? 2.6 : 1.9, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // Live ShadowBroker OSINT hotspot beacons on Earth surface
      for (const hs of hotspotsRef.current) {
        const p = projectOrtho(hs.lat, hs.lon, rotLon, rotLat)
        if (p.z <= 0.05) continue
        const hx = cx + p.x * R
        const hy = cy - p.y * R
        const isSel = selectedRef.current === hs.id
        const col = hs.risk >= 4 ? '#F97316' : '#38BDF8'
        const pulse = (Math.sin(t * 2.5 + hs.lon) + 1) * 0.5
        ctx.strokeStyle = col
        ctx.globalAlpha = 0.35 + pulse * 0.45
        ctx.lineWidth = isSel ? 1.8 : 1.1
        ctx.beginPath()
        ctx.arc(hx, hy, (isSel ? 8 : 5) + pulse * 5, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
        ctx.fillStyle = isSel ? '#FFFFFF' : col
        ctx.beginPath()
        ctx.arc(hx, hy, isSel ? 3.8 : 2.6, 0, Math.PI * 2)
        ctx.fill()

        if (size > 260) {
          ctx.font = '600 10px "JetBrains Mono", monospace'
          ctx.fillStyle = 'rgba(248,250,252,0.92)'
          ctx.fillText(hs.label, hx + 8, hy + 3)
        }
      }
    }

    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
    }
  }, [interactiveSpin, onClickHotspot, onTapGlobe, rotLatRef, rotLonRef, size])

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size, touchAction: 'none' }}
      className="block cursor-grab select-none touch-none active:cursor-grabbing"
    />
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

export function ShadowBrokerEarthGlobe({
  headlines,
  accentHex,
  expanded,
  onExpandedChange,
  onOpenShadowBrokerWindow,
  onAskOsint,
}: ShadowBrokerEarthGlobeProps) {
  const rotLonRef = useRef<number>(20)
  const rotLatRef = useRef<number>(18)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const hotspots: EarthHotspot[] = (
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
  })

  const activeHotspot = hotspots.find((h) => h.id === selectedId) ?? hotspots[0]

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
        <div className="pointer-events-auto flex flex-col items-center">
          <div
            className="group relative rounded-full p-1 transition-transform duration-300 hover:scale-105"
            title="Drag to spin Planet Earth · Click to enlarge & explore live global signals"
          >
            <EarthCanvas
              size={156}
              accentHex={accentHex}
              hotspots={hotspots}
              rotLonRef={rotLonRef}
              rotLatRef={rotLatRef}
              onTapGlobe={() => onExpandedChange(true)}
            />
            <button
              type="button"
              onClick={() => onExpandedChange(true)}
              className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-[#06090F]/85 text-slate-200 opacity-85 backdrop-blur transition group-hover:border-amber-400/60 group-hover:text-amber-300"
              title="Enlarge Planet Earth"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onExpandedChange(true)}
            className="-mt-1 flex max-w-[185px] flex-col items-center rounded-xl border border-amber-400/30 bg-[#06090F]/76 px-2.5 py-1 text-center font-mono text-[9px] backdrop-blur-xl transition hover:border-amber-400/65"
          >
            <span className="flex items-center gap-1 font-semibold text-amber-300">
              <Globe2 className="h-2.5 w-2.5" />
              <span>PLANET EARTH</span>
            </span>
            <span className="w-full truncate text-slate-300">
              {activeHotspot?.headline || 'Click globe to explore'}
            </span>
          </button>
        </div>
      )}

      {/* Enlarged Interactive 3D Planet Earth Explorer Overlay */}
      {expanded && (
        <div
          className="pointer-events-auto fixed inset-0 z-[44] flex items-center justify-center bg-[#020408]/78 px-4 pb-16 pt-10 backdrop-blur-xl"
          onClick={(e) => {
            if (e.target === e.currentTarget) onExpandedChange(false)
          }}
        >
          <div className="relative flex w-full max-w-[960px] flex-col gap-5 rounded-3xl border border-white/[0.12] bg-[#060A12]/92 p-5 shadow-2xl md:flex-row md:items-center">
            <button
              type="button"
              onClick={() => onExpandedChange(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.10] text-slate-400 hover:text-white"
              title="Shrink back to desktop orb (Esc)"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Enlarged Spinnable 3D Planet Earth */}
            <div className="flex flex-col items-center justify-center">
              <EarthCanvas
                size={typeof window !== 'undefined' && window.innerWidth < 460 ? Math.max(240, window.innerWidth - 76) : 410}
                accentHex={accentHex}
                hotspots={hotspots}
                rotLonRef={rotLonRef}
                rotLatRef={rotLatRef}
                selectedHotspotId={activeHotspot?.id ?? null}
                onClickHotspot={(hs) => {
                  setSelectedId(hs.id)
                  rotLonRef.current = hs.lon
                  rotLatRef.current = Math.max(-45, Math.min(45, hs.lat))
                }}
              />
              <span className="mt-1 font-mono text-[10px] text-slate-400">
                Drag to rotate Planet Earth · Click any orange/cyan OSINT pin to focus
              </span>
            </div>

            {/* Live ShadowBroker OSINT Intel & Clean OS Window Launch */}
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  <Satellite className="h-4 w-4" />
                  <span>Planetary Signal Explorer</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Spin Earth to inspect live global signals, click any pin for coordinates, or
                  generate an interactive briefing workspace on demand.
                </p>
              </div>

              <div className="max-h-[250px] space-y-1.5 overflow-y-auto pr-1">
                {hotspots.map((hs) => {
                  const sel = hs.id === activeHotspot?.id
                  return (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(hs.id)
                        rotLonRef.current = hs.lon
                        rotLatRef.current = Math.max(-45, Math.min(45, hs.lat))
                      }}
                      className={`flex w-full flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                        sel
                          ? 'border-amber-400/55 bg-amber-500/12 text-white'
                          : 'border-white/[0.08] bg-black/45 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="flex items-center gap-1.5 text-amber-300">
                          <Radio className="h-3 w-3" />
                          <span>{hs.label}</span>
                        </span>
                        <span className="text-slate-500">
                          {hs.lat.toFixed(1)}°, {hs.lon.toFixed(1)}° · {hs.source}
                        </span>
                      </div>
                      <div className="text-xs leading-snug text-slate-100">{hs.headline}</div>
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
                    className="flex items-center gap-1.5 rounded-xl px-4 py-2 font-mono text-xs font-semibold text-slate-950 transition hover:brightness-110"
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
                  className="rounded-xl border border-white/[0.12] bg-white/[0.05] px-3 py-2 font-mono text-xs text-slate-200 hover:bg-white/[0.10]"
                >
                  Open Live World Feed App
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default ShadowBrokerEarthGlobe
