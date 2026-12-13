'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   RADIAL QUICK MENU — Concentric 2-Tier Obsidian Glass Wheel + Spirit Orbs

   1:1 muscle-memory parity with native `awnix-radial` (`Alt+Space` / `Q` /
   canvas right-click):
     • Inner ring: 8 glowing Spirit Fairy orbs circling the active center core
     • Tier-1 ring: 6 Primary Arc Wedges (Ask Aither, Apps, Files, Media,
       Decisions, Settings) — keys 1–6 or pointer hover
     • Tier-2 ring: Expanding concentric outer sub-petals blooming around the
       hovered/selected primary wedge — ←/→ rotates, Enter/click fires!
     • Hold-Alt Chord Strip: holding Alt (>220ms) surfaces the live Super/Alt
       hotkey strip without adding permanent chrome.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useState } from 'react'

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

const SPIRIT_ORBS: readonly { name: string; color: string }[] = [
  { name: 'Core', color: '#10B981' },
  { name: 'Research', color: '#38BDF8' },
  { name: 'Build', color: '#FACC15' },
  { name: 'Ops', color: '#34D399' },
  { name: 'Create', color: '#EC4899' },
  { name: 'Worlds', color: '#A78BFA' },
  { name: 'News', color: '#F97316' },
  { name: 'Verify', color: '#00E5FF' },
]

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

export interface RadialQuickMenuProps {
  open: boolean
  wedges: readonly RadialPrimaryWedge[]
  accentHex: string
  onClose: () => void
  onPulse?: () => void
}

export function RadialQuickMenu({
  open,
  wedges,
  accentHex,
  onClose,
  onPulse,
}: RadialQuickMenuProps) {
  const [activeWedgeIdx, setActiveWedgeIdx] = useState(0)
  const [activePetalIdx, setActivePetalIdx] = useState<number | null>(null)

  const currentWedge = wedges[activeWedgeIdx] ?? wedges[0]
  const petals = currentWedge?.children ?? []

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
      if (e.key === 'ArrowDown' || e.key === 'Tab') {
        e.preventDefault()
        selectWedge((activeWedgeIdx + 1) % Math.max(1, wedges.length))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        selectWedge((activeWedgeIdx - 1 + wedges.length) % Math.max(1, wedges.length))
        return
      }
      if (e.key === 'Enter' && currentWedge) {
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
  }, [activePetalIdx, activeWedgeIdx, currentWedge, onClose, open, petals, selectWedge, wedges.length])

  if (!open || !currentWedge) return null

  const cx = 320
  const cy = 320
  const rHub = 64
  const rFairy = 90
  const rInner = 112
  const rMid = 196
  const rOuterIn = 204
  const rOuterOut = 296

  // Primary wedges start at top (-120..-60 centered at -90 = 12 o'clock)
  const wedgeSpan = 360 / Math.max(1, wedges.length)
  const activeCenterDeg = -90 + activeWedgeIdx * wedgeSpan
  const petalSpan = Math.min(34, 210 / Math.max(1, petals.length))
  const petalTotal = petalSpan * petals.length
  const petalStartBase = activeCenterDeg - petalTotal / 2

  const focusedPetal = activePetalIdx !== null ? petals[activePetalIdx] : null

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-[45] flex flex-col items-center justify-center bg-[#030508]/55 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="relative h-[min(640px,84vh)] w-[min(640px,92vw)]">
        <svg viewBox="0 0 640 640" className="h-full w-full overflow-visible">
          <defs>
            <radialGradient id="uprizeRadialGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={currentWedge.color} stopOpacity="0.24" />
              <stop offset="65%" stopColor={accentHex} stopOpacity="0.06" />
              <stop offset="100%" stopColor="#030508" stopOpacity="0" />
            </radialGradient>
            <filter id="orbBlur" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
          </defs>

          {/* Soft ambient halo behind wheel */}
          <circle cx={cx} cy={cy} r={305} fill="url(#uprizeRadialGlow)" />

          {/* Concentric hairline tracks */}
          <circle cx={cx} cy={cy} r={rFairy} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={rInner} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="1" />

          {/* Tier-2 Outer Expanding Sub-Petals for the Active Wedge */}
          {petals.map((petal, pIdx) => {
            const a0 = petalStartBase + pIdx * petalSpan + 1.4
            const a1 = petalStartBase + (pIdx + 1) * petalSpan - 1.4
            const mid = (a0 + a1) / 2
            const [lx, ly] = polarPt(cx, cy, (rOuterIn + rOuterOut) / 2, mid)
            const hovered = activePetalIdx === pIdx
            return (
              <g
                key={petal.id}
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
                  fill={hovered ? `${currentWedge.color}28` : 'rgba(6, 10, 16, 0.84)'}
                  stroke={hovered ? currentWedge.color : `${currentWedge.color}66`}
                  strokeWidth={hovered ? 1.8 : 1.0}
                />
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
                  fill="#F8FAFC"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {petal.label}
                </text>
                <text
                  x={lx}
                  y={ly + 17}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {petal.hint}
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
            const isSel = idx === activeWedgeIdx
            return (
              <g
                key={w.id}
                className="cursor-pointer"
                onMouseEnter={() => {
                  if (idx !== activeWedgeIdx) selectWedge(idx)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (idx === activeWedgeIdx) {
                    w.onDefault()
                    onClose()
                  } else {
                    selectWedge(idx)
                  }
                }}
              >
                <path
                  d={annularArcPath(cx, cy, rInner, rMid, a0, a1)}
                  fill={isSel ? `${w.color}26` : 'rgba(7, 11, 18, 0.82)'}
                  stroke={isSel ? w.color : `${w.color}42`}
                  strokeWidth={isSel ? 2.2 : 1.0}
                />
                <text x={lx} y={ly - 13} textAnchor="middle" fill={w.color} fontSize="14">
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
                  {w.label}
                </text>
                <text
                  x={lx}
                  y={ly + 18}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {w.index} · {w.sub}
                </text>
              </g>
            )
          })}

          {/* 8 Glowing Spirit Fairy Orbs on the Inner Track */}
          {SPIRIT_ORBS.map((orb, i) => {
            const deg = -90 + (i * 360) / SPIRIT_ORBS.length
            const [ox, oy] = polarPt(cx, cy, rFairy, deg)
            return (
              <g key={orb.name}>
                <circle cx={ox} cy={oy} r={10} fill={orb.color} opacity={0.42} filter="url(#orbBlur)" />
                <circle cx={ox} cy={oy} r={5.2} fill={orb.color} opacity={0.92} />
                <circle cx={ox - 1.2} cy={oy - 1.2} r={2} fill="#FFFFFF" opacity={0.85} />
              </g>
            )
          })}

          {/* Center Core Hub */}
          <g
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
              fill="rgba(5, 9, 15, 0.92)"
              stroke={currentWedge.color}
              strokeWidth="1.8"
            />
            <text
              x={cx}
              y={cy - 10}
              textAnchor="middle"
              fill={currentWedge.color}
              fontSize="15"
              fontWeight="700"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {focusedPetal ? focusedPetal.label : currentWedge.label}
            </text>
            <text
              x={cx}
              y={cy + 8}
              textAnchor="middle"
              fill="#CBD5E1"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {focusedPetal ? focusedPetal.hint : currentWedge.sub}
            </text>
            <text
              x={cx}
              y={cy + 24}
              textAnchor="middle"
              fill="#64748B"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              Enter · Click · Esc
            </text>
          </g>
        </svg>
      </div>

      {/* Compact Footer Key Legend */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3 rounded-full border border-white/[0.09] bg-[#06090F]/80 px-4 py-1.5 font-mono text-[10px] text-slate-400 backdrop-blur-xl">
        <span>1–6 Primary Wedge</span>
        <span className="text-slate-700">·</span>
        <span>←/→ Outer Petal</span>
        <span className="text-slate-700">·</span>
        <span>Enter Run</span>
        <span className="text-slate-700">·</span>
        <span style={{ color: accentHex }}>Alt+Space / Right-Click Close</span>
      </div>
    </div>
  )
}

export interface SuperAltChordHudProps {
  visible: boolean
  accentHex: string
}

const CHORD_ITEMS: readonly { keys: string; label: string }[] = [
  { keys: 'Alt+Space', label: 'Radial' },
  { keys: 'Alt+V', label: 'Voice' },
  { keys: 'Alt+R', label: 'Rolodex' },
  { keys: 'Alt+C', label: 'Copilot' },
  { keys: 'Alt+1–4', label: 'Workspaces' },
  { keys: 'Alt+D', label: 'Desktop' },
  { keys: 'Alt+W', label: 'Close Win' },
  { keys: 'Alt+K', label: 'Generate' },
  { keys: 'Alt+G', label: '1M GPU' },
  { keys: 'Alt+S', label: 'Sculpt' },
  { keys: '[ / ]', label: 'Bar ↔' },
  { keys: 'PgUp/Dn', label: 'Deck ↕' },
]

export function SuperAltChordHud({ visible, accentHex }: SuperAltChordHudProps) {
  if (!visible) return null
  return (
    <div className="pointer-events-none fixed left-1/2 top-[38px] z-[55] flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/[0.14] bg-[#06090F]/90 px-3.5 py-2 backdrop-blur-2xl shadow-2xl">
      <span
        className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider"
        style={{ color: accentHex }}
      >
        SUPER / ALT CHORDS
      </span>
      {CHORD_ITEMS.map((c) => (
        <span
          key={c.keys}
          className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-black/50 px-2 py-0.5 font-mono text-[10px]"
        >
          <kbd className="text-white">{c.keys}</kbd>
          <span className="text-slate-400">{c.label}</span>
        </span>
      ))}
    </div>
  )
}

export default RadialQuickMenu
