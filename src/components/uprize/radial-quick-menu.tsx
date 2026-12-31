'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   RADIAL QUICK MENU — Concentric 2-Tier Obsidian Glass Wheel + Spirit Orbs

   1:1 muscle-memory parity with native `awnix-radial` (`Alt+Space` / `Q` /
   canvas right-click):
     • Inner ring: 8 glowing Spirit Fairy orbs circling the active center core
     • Tier-1 ring: 6 Primary Arc Wedges (Ask Aither, Apps, Files, Media,
       Decisions, Settings) — keys 1–6 or pointer angular tracking
     • Tier-2 ring: Expanding concentric outer sub-petals blooming around the
       hovered/selected primary wedge — ←/→ rotates, Enter/Space/click fires!
     • Forgiving center deadzone + smooth spring open/close respecting
       prefers-reduced-motion and [data-reduce-motion="true"].
     • Hold-Alt Chord Strip: holding Alt (>220ms) surfaces the live Super/Alt
       hotkey strip without adding permanent chrome.
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useRef, useState } from 'react'

export interface RadialPetalAction {
  id: string
  label: string
  hint: string
  icon: string
  onRun: () => void
}

export interface RadialPrimaryWedge {
  id: string
  index: number
  label: string
  sub: string
  icon: string
  color: string
  onDefault: () => void
  children: readonly RadialPetalAction[]
}

export type RadialPointerHit =
  | { zone: 'deadzone' }
  | { zone: 'wedge'; wedgeIdx: number }
  | { zone: 'petal'; petalIdx: number }
  | { zone: 'outside' }

const SPIRIT_ORBS: readonly { name: string; color: string }[] = [
  { name: 'Core', color: '#38BDF8' },
  { name: 'Research', color: '#38BDF8' },
  { name: 'Build', color: '#F5A642' },
  { name: 'Ops', color: '#34D399' },
  { name: 'Create', color: '#EC4899' },
  { name: 'Worlds', color: '#A78BFA' },
  { name: 'News', color: '#E8B04A' },
  { name: 'Verify', color: '#38BDF8' },
]

export const RADIAL_GEOMETRY = {
  cx: 320,
  cy: 320,
  rHub: 64,
  rFairy: 90,
  rInner: 112,
  rMid: 196,
  rOuterIn: 204,
  rOuterOut: 296,
} as const

function normalizeDeg(deg: number): number {
  const m = deg % 360
  return m < 0 ? m + 360 : m
}

function signedAngleDiff(a: number, b: number): number {
  const d = normalizeDeg(a - b)
  return d > 180 ? d - 360 : d
}

export function truncateRadialLabel(text: string, maxLen: number): string {
  const trimmed = (text || '').trim()
  if (trimmed.length <= maxLen) return trimmed
  return `${trimmed.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`
}

/**
 * Pure angular hit-detection with a forgiving center deadzone (`r < rHub`)
 * so subtle pointer drift near the hub never jitters the active wedge, while
 * flicking outward seamlessly tracks Tier-1 wedges and Tier-2 outer petals.
 */
export function resolveRadialPointerHit(
  dx: number,
  dy: number,
  wedgeCount: number,
  activeWedgeIdx: number,
  petalCount: number,
): RadialPointerHit {
  if (wedgeCount <= 0) return { zone: 'outside' }
  const r = Math.hypot(dx, dy)
  const { rHub, rMid, rOuterIn, rOuterOut } = RADIAL_GEOMETRY
  if (r < rHub) return { zone: 'deadzone' }
  if (r > rOuterOut + 16) return { zone: 'outside' }

  const deg = (Math.atan2(dy, dx) * 180) / Math.PI
  const wedgeSpan = 360 / wedgeCount

  // Tier-1 primary wedge ring (includes inner orb track up to slight forgiveness past rMid)
  if (r <= rMid + 4) {
    const shifted = normalizeDeg(deg - (-90 - wedgeSpan / 2))
    const idx = Math.floor(shifted / wedgeSpan) % wedgeCount
    return { zone: 'wedge', wedgeIdx: idx }
  }

  // Tier-2 outer sub-petal arc centered around the active primary wedge
  if (r >= rOuterIn - 4 && petalCount > 0) {
    const activeCenterDeg = -90 + activeWedgeIdx * wedgeSpan
    const petalSpan = Math.min(34, 210 / petalCount)
    const petalTotal = petalSpan * petalCount
    const delta = signedAngleDiff(deg, activeCenterDeg)
    if (Math.abs(delta) <= petalTotal / 2 + 2) {
      const rawIdx = Math.floor((delta + petalTotal / 2) / petalSpan)
      const petalIdx = Math.max(0, Math.min(petalCount - 1, rawIdx))
      return { zone: 'petal', petalIdx }
    }
  }

  return { zone: 'outside' }
}

function polarPt(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
}

function annularArcPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const [x1, y1] = polarPt(cx, cy, rOuter, startDeg)
  const [x2, y2] = polarPt(cx, cy, rOuter, endDeg)
  const [x3, y3] = polarPt(cx, cy, rInner, endDeg)
  const [x4, y4] = polarPt(cx, cy, rInner, startDeg)
  const large = endDeg - startDeg > 180 ? 1 : 0
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ')
}

function arcStrokePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [x1, y1] = polarPt(cx, cy, r, startDeg)
  const [x2, y2] = polarPt(cx, cy, r, endDeg)
  const large = endDeg - startDeg > 180 ? 1 : 0
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (document.documentElement.dataset.reduceMotion === 'true') return true
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  } catch {
    return false
  }
}

export interface RadialQuickMenuProps {
  open: boolean
  wedges: readonly RadialPrimaryWedge[]
  accentHex: string
  onClose: () => void
  onPulse?: () => void
}

function RadialQuickMenuImpl({
  open,
  wedges,
  accentHex,
  onClose,
  onPulse,
}: RadialQuickMenuProps) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(open)
  const [activeWedgeIdx, setActiveWedgeIdx] = useState(0)
  const [activePetalIdx, setActivePetalIdx] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const safeWedgeIdx = wedges.length > 0 ? activeWedgeIdx % wedges.length : 0
  const currentWedge = wedges[safeWedgeIdx] ?? wedges[0]
  const petals = currentWedge?.children ?? []

  // Fluid open/close spring transition (instant when reduced-motion is enabled; SSR deterministic)
  useEffect(() => {
    if (open) {
      setMounted(true)
      setActivePetalIdx(null)
      if (prefersReducedMotion()) {
        setVisible(true)
        return
      }
      const raf = window.requestAnimationFrame(() => {
        setVisible(true)
      })
      return () => window.cancelAnimationFrame(raf)
    }
    setVisible(false)
    if (prefersReducedMotion()) {
      setMounted(false)
      return
    }
    const timer = window.setTimeout(() => setMounted(false), 150)
    return () => window.clearTimeout(timer)
  }, [open])

  const selectWedge = useCallback(
    (idx: number) => {
      setActiveWedgeIdx(idx)
      setActivePetalIdx(null)
      onPulse?.()
    },
    [onPulse],
  )

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.altKey && e.code === 'Space')) {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1
        if (idx < wedges.length) {
          e.preventDefault()
          selectWedge(idx)
        }
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (petals.length > 0) {
          setActivePetalIdx((cur) => (cur === null ? 0 : (cur + 1) % petals.length))
        }
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (petals.length > 0) {
          setActivePetalIdx((cur) =>
            cur === null ? petals.length - 1 : (cur - 1 + petals.length) % petals.length,
          )
        }
        return
      }
      if (e.key === 'Backspace' && activePetalIdx !== null) {
        e.preventDefault()
        setActivePetalIdx(null)
        return
      }
      if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault()
        selectWedge((safeWedgeIdx + 1) % Math.max(1, wedges.length))
        return
      }
      if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault()
        selectWedge((safeWedgeIdx - 1 + wedges.length) % Math.max(1, wedges.length))
        return
      }
      if ((e.key === 'Enter' || (e.key === ' ' && !e.altKey)) && currentWedge) {
        e.preventDefault()
        if (activePetalIdx !== null && petals[activePetalIdx]) {
          petals[activePetalIdx].onRun()
        } else {
          currentWedge.onDefault()
        }
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activePetalIdx, currentWedge, onClose, open, petals, safeWedgeIdx, selectWedge, wedges.length])

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current
      if (!svg || wedges.length === 0) return
      const rect = svg.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const svgX = ((e.clientX - rect.left) / rect.width) * 640
      const svgY = ((e.clientY - rect.top) / rect.height) * 640
      const hit = resolveRadialPointerHit(
        svgX - RADIAL_GEOMETRY.cx,
        svgY - RADIAL_GEOMETRY.cy,
        wedges.length,
        safeWedgeIdx,
        petals.length,
      )
      if (hit.zone === 'wedge' && hit.wedgeIdx !== safeWedgeIdx) {
        selectWedge(hit.wedgeIdx)
      } else if (hit.zone === 'petal' && hit.petalIdx !== activePetalIdx) {
        setActivePetalIdx(hit.petalIdx)
      } else if (hit.zone === 'deadzone' && activePetalIdx !== null) {
        setActivePetalIdx(null)
      }
    },
    [activePetalIdx, petals.length, safeWedgeIdx, selectWedge, wedges.length],
  )

  if (!mounted || !currentWedge) return null

  const { cx, cy, rHub, rFairy, rInner, rMid, rOuterIn, rOuterOut } = RADIAL_GEOMETRY

  // Primary wedges start at top (-120..-60 centered at -90 = 12 o'clock)
  const wedgeSpan = 360 / Math.max(1, wedges.length)
  const activeCenterDeg = -90 + safeWedgeIdx * wedgeSpan
  const petalSpan = Math.min(34, 210 / Math.max(1, petals.length))
  const petalTotal = petalSpan * petals.length
  const petalStartBase = activeCenterDeg - petalTotal / 2

  const focusedPetal = activePetalIdx !== null ? petals[activePetalIdx] : null
  const [hubPtrX, hubPtrY] = polarPt(cx, cy, rHub - 4, activeCenterDeg)

  const pathTransitionStyle = {
    transition:
      'fill 160ms cubic-bezier(0.22, 1, 0.36, 1), stroke 160ms cubic-bezier(0.22, 1, 0.36, 1), stroke-width 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms cubic-bezier(0.22, 1, 0.36, 1)',
  } as const

  return (
    <div
      data-radial-quick-menu="true"
      data-radial-state={visible ? 'open' : 'closing'}
      role="dialog"
      aria-modal="true"
      aria-label="Aither Radial Quick Menu"
      className={`pointer-events-auto absolute inset-0 z-[45] flex flex-col items-center justify-center bg-[#07080b]/62 backdrop-blur-md transition-opacity duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <span className="sr-only" aria-live="polite">
        {focusedPetal
          ? `${currentWedge.label}: ${focusedPetal.label} — ${focusedPetal.hint}`
          : `${currentWedge.label} — ${currentWedge.sub}`}
      </span>

      <div
        className={`relative h-[min(640px,84vh)] w-[min(640px,92vw)] transition-[transform,opacity] duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
          visible ? 'scale-100 opacity-100' : 'scale-[0.93] opacity-0'
        }`}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 640 640"
          className="h-full w-full select-none overflow-visible"
          onPointerMove={handleSvgPointerMove}
        >
          <defs>
            <radialGradient id="uprizeRadialGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={currentWedge.color} stopOpacity="0.22" />
              <stop offset="62%" stopColor={accentHex} stopOpacity="0.06" />
              <stop offset="100%" stopColor="#07080b" stopOpacity="0" />
            </radialGradient>
            <filter id="orbBlur" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
          </defs>

          {/* Soft ambient halo behind wheel */}
          <circle cx={cx} cy={cy} r={308} fill="url(#uprizeRadialGlow)" />

          {/* Concentric Obsidian hairline tracks */}
          <circle cx={cx} cy={cy} r={rFairy} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={rInner} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={rOuterIn} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" strokeDasharray="3 5" />

          {/* Tier-2 Outer Expanding Sub-Petals for the Active Wedge */}
          {petals.map((petal, pIdx) => {
            const a0 = petalStartBase + pIdx * petalSpan + 1.5
            const a1 = petalStartBase + (pIdx + 1) * petalSpan - 1.5
            const mid = (a0 + a1) / 2
            const [lx, ly] = polarPt(cx, cy, (rOuterIn + rOuterOut) / 2, mid)
            const hovered = activePetalIdx === pIdx
            return (
              <g
                key={petal.id}
                data-radial-petal={petal.id}
                role="button"
                aria-label={`${petal.label} — ${petal.hint}`}
                className="cursor-pointer"
                onMouseEnter={() => setActivePetalIdx(pIdx)}
                onClick={(e) => {
                  e.stopPropagation()
                  petal.onRun()
                  onClose()
                }}
              >
                <path
                  d={annularArcPath(cx, cy, rOuterIn, rOuterOut, a0, a1)}
                  fill={hovered ? `${currentWedge.color}2a` : 'rgba(12, 14, 19, 0.90)'}
                  stroke={hovered ? currentWedge.color : 'rgba(255, 255, 255, 0.11)'}
                  strokeWidth={hovered ? 1.8 : 1.0}
                  style={pathTransitionStyle}
                />
                {hovered && (
                  <path
                    d={arcStrokePath(cx, cy, rOuterOut - 1.5, a0 + 1.5, a1 - 1.5)}
                    fill="none"
                    stroke={currentWedge.color}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}
                <text
                  x={lx}
                  y={ly - 12}
                  textAnchor="middle"
                  fill={hovered ? '#FFFFFF' : currentWedge.color}
                  fontSize="13"
                >
                  {petal.icon}
                </text>
                <text
                  x={lx}
                  y={ly + 4}
                  textAnchor="middle"
                  fill="#F1F5F9"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {truncateRadialLabel(petal.label, 14)}
                </text>
                <text
                  x={lx}
                  y={ly + 17}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {truncateRadialLabel(petal.hint, 16)}
                </text>
              </g>
            )
          })}

          {/* Tier-1 6 Primary Arc Wedges */}
          {wedges.map((w, idx) => {
            const center = -90 + idx * wedgeSpan
            const a0 = center - wedgeSpan / 2 + 1.8
            const a1 = center + wedgeSpan / 2 - 1.8
            const [lx, ly] = polarPt(cx, cy, (rInner + rMid) / 2, center)
            const isSel = idx === safeWedgeIdx
            return (
              <g
                key={w.id}
                data-radial-wedge={w.id}
                data-radial-active={isSel ? 'true' : 'false'}
                role="button"
                aria-label={`${w.label} (${w.index}) — ${w.sub}`}
                className="cursor-pointer"
                onMouseEnter={() => {
                  if (idx !== safeWedgeIdx) selectWedge(idx)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (idx === safeWedgeIdx) {
                    w.onDefault()
                    onClose()
                  } else {
                    selectWedge(idx)
                  }
                }}
              >
                <path
                  d={annularArcPath(cx, cy, rInner, rMid, a0, a1)}
                  fill={isSel ? `${w.color}24` : 'rgba(9, 11, 16, 0.88)'}
                  stroke={isSel ? w.color : 'rgba(255, 255, 255, 0.09)'}
                  strokeWidth={isSel ? 1.9 : 1.0}
                  style={pathTransitionStyle}
                />
                {/* Crisp active specular inner arc */}
                {isSel && (
                  <path
                    d={arcStrokePath(cx, cy, rInner + 2.5, a0 + 3, a1 - 3)}
                    fill="none"
                    stroke={w.color}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                )}
                <text x={lx} y={ly - 13} textAnchor="middle" fill={isSel ? '#FFFFFF' : w.color} fontSize="14">
                  {w.icon}
                </text>
                <text
                  x={lx}
                  y={ly + 4}
                  textAnchor="middle"
                  fill={isSel ? '#FFFFFF' : '#E2E8F0'}
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {truncateRadialLabel(w.label, 16)}
                </text>
                <text
                  x={lx}
                  y={ly + 18}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {w.index} · {truncateRadialLabel(w.sub, 16)}
                </text>
              </g>
            )
          })}

          {/* 8 Glowing Spirit Fairy Orbs on the Inner Track */}
          {SPIRIT_ORBS.map((orb, i) => {
            const deg = -90 + (i * 360) / SPIRIT_ORBS.length
            const [ox, oy] = polarPt(cx, cy, rFairy, deg)
            return (
              <g key={orb.name} aria-hidden="true">
                <circle cx={ox} cy={oy} r={10} fill={orb.color} opacity={0.38} filter="url(#orbBlur)" />
                <circle cx={ox} cy={oy} r={5} fill={orb.color} opacity={0.92} />
                <circle cx={ox - 1.2} cy={oy - 1.2} r={1.8} fill="#FFFFFF" opacity={0.88} />
              </g>
            )
          })}

          {/* Center Core Hub (forgiving deadzone + directional indicator) */}
          <g
            data-radial-hub="true"
            role="button"
            aria-label={`Run ${focusedPetal ? focusedPetal.label : currentWedge.label}`}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation()
              if (focusedPetal) focusedPetal.onRun()
              else currentWedge.onDefault()
              onClose()
            }}
          >
            <circle
              cx={cx}
              cy={cy}
              r={rHub}
              fill="rgba(9, 11, 16, 0.95)"
              stroke={currentWedge.color}
              strokeWidth="1.6"
              style={pathTransitionStyle}
            />
            <circle
              cx={cx}
              cy={cy}
              r={rHub - 4}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1"
            />
            {/* Directional accent beacon pointing toward active wedge */}
            <circle cx={hubPtrX} cy={hubPtrY} r={3.2} fill={currentWedge.color} />
            <text
              x={cx}
              y={cy - 10}
              textAnchor="middle"
              fill={currentWedge.color}
              fontSize="14.5"
              fontWeight="700"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {truncateRadialLabel(focusedPetal ? focusedPetal.label : currentWedge.label, 14)}
            </text>
            <text
              x={cx}
              y={cy + 8}
              textAnchor="middle"
              fill="#CBD5E1"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {truncateRadialLabel(focusedPetal ? focusedPetal.hint : currentWedge.sub, 16)}
            </text>
            <text
              x={cx}
              y={cy + 24}
              textAnchor="middle"
              fill="#7B8BA1"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              Enter · Click · Esc
            </text>
          </g>
        </svg>
      </div>

      {/* Compact Footer Key Legend */}
      <div
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 16px 40px rgba(0, 0, 0, 0.55)',
          contain: 'layout paint',
        }}
        className="mt-2 flex flex-wrap items-center justify-center gap-2.5 rounded-full border px-4 py-1.5 font-mono text-[10px] text-[#94a3b8] backdrop-blur-md"
      >
        <span className="flex items-center gap-1">
          <kbd className="rounded-[6px] border border-white/[0.10] bg-white/[0.05] px-1.5 py-px text-[#f1f5f9]">
            1–6
          </kbd>
          <span>Wedge</span>
        </span>
        <span className="text-white/20" aria-hidden="true">·</span>
        <span className="flex items-center gap-1">
          <kbd className="rounded-[6px] border border-white/[0.10] bg-white/[0.05] px-1.5 py-px text-[#f1f5f9]">
            ←/→
          </kbd>
          <span>Outer Petal</span>
        </span>
        <span className="text-white/20" aria-hidden="true">·</span>
        <span className="flex items-center gap-1">
          <kbd className="rounded-[6px] border border-white/[0.10] bg-white/[0.05] px-1.5 py-px text-[#f1f5f9]">
            Enter
          </kbd>
          <span>Run</span>
        </span>
        <span className="text-white/20" aria-hidden="true">·</span>
        <span style={{ color: accentHex }}>Alt+Space / Esc / Right-Click Close</span>
      </div>
    </div>
  )
}

export const RadialQuickMenu = memo(RadialQuickMenuImpl)
RadialQuickMenu.displayName = 'RadialQuickMenu'

export interface SuperAltChordHudProps {
  visible: boolean
  accentHex: string
}

const CHORD_GROUPS: readonly {
  group: string
  items: readonly { keys: string; label: string }[]
}[] = [
  {
    group: 'Navigation',
    items: [
      { keys: 'Alt+Space', label: 'Radial' },
      { keys: 'Alt+R', label: 'Rolodex' },
      { keys: 'Alt+1–4', label: 'Workspaces' },
      { keys: '[ / ]', label: 'Bar ↔' },
      { keys: 'PgUp/Dn', label: 'Deck ↕' },
    ],
  },
  {
    group: 'AI & Spatial',
    items: [
      { keys: 'Alt+V', label: 'Voice' },
      { keys: 'Alt+C', label: 'Copilot' },
      { keys: 'Alt+K', label: 'Generate' },
      { keys: 'Alt+G', label: '1M GPU' },
      { keys: 'Alt+S', label: 'Sculpt' },
    ],
  },
  {
    group: 'Windows',
    items: [
      { keys: 'Alt+D', label: 'Desktop' },
      { keys: 'Alt+W', label: 'Close Win' },
    ],
  },
]

function SuperAltChordHudImpl({ visible, accentHex }: SuperAltChordHudProps) {
  if (!visible) return null
  return (
    <div
      data-super-alt-chord-hud="true"
      role="status"
      aria-label="Keyboard shortcuts"
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 94%, transparent)',
        borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 24px 64px rgba(0, 0, 0, 0.78)',
        contain: 'layout paint',
      }}
      className="pointer-events-none fixed left-1/2 top-[40px] z-[55] flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-[16px] border px-4 py-2 backdrop-blur-md"
    >
      <span
        className="font-mono text-[10px] font-bold uppercase tracking-[0.12em]"
        style={{ color: accentHex }}
      >
        SUPER / ALT CHORDS
      </span>
      {CHORD_GROUPS.map((grp, gIdx) => (
        <div key={grp.group} className="flex flex-wrap items-center gap-1.5">
          {gIdx > 0 && <span className="h-3.5 w-px bg-white/[0.10]" aria-hidden="true" />}
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#7b8ba1]">
            {grp.group}
          </span>
          {grp.items.map((c) => (
            <span
              key={c.keys}
              className="flex items-center gap-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px]"
            >
              <kbd className="rounded-[6px] border border-white/[0.10] bg-white/[0.06] px-1 py-px text-[#f1f5f9]">
                {c.keys}
              </kbd>
              <span className="text-[#94a3b8]">{c.label}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

export const SuperAltChordHud = memo(SuperAltChordHudImpl)
SuperAltChordHud.displayName = 'SuperAltChordHud'

export default RadialQuickMenu
