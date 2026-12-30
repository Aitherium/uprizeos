'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   SPATIAL ROLODEX — 3D Perspective Glass Card Carousel for UprizeOS

   Backed by the real account-synced `useRolodex` store (localStorage +
   `/api/settings/preferences` `rolodex` namespace):
     • 3D fanned obsidian glass cards floating directly over the 1M-particle
       swarm (never a flat admin table)
     • Zero-mouse & wheel tactile flipping: ←/→ or mouse wheel flips cards,
       ↑/↓ flips decks (Favorites · All · Play · Create · Ops · Custom),
       Enter launches (routing ShadowBroker, BeadSpace & awcopilot natively
       inside UprizeOS!), ★ pins favorites, + Pin adds custom apps or URLs
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Gamepad2,
  Globe,
  Plus,
  Search,
  Sparkles,
  Star,
  TerminalSquare,
  Trash2,
  X,
} from 'lucide-react'
import {
  ROLODEX_DECKS,
  type AddRolodexInput,
  type RolodexDeck,
  type RolodexItem,
  type RolodexKind,
  type RolodexSyncState,
} from '../os/rolodex-store'
import type { NativeAppCatalogItem, PlatformTierId } from './platform-bridge'

export type SpatialRolodexDeckFilter = 'favorites' | 'all' | RolodexDeck

const DECK_TABS: readonly { id: SpatialRolodexDeckFilter; label: string }[] = [
  { id: 'favorites', label: '★ Favorites' },
  { id: 'all', label: 'All' },
  ...ROLODEX_DECKS.map((d) => ({ id: d as SpatialRolodexDeckFilter, label: d })),
]

function deckAccent(deck: RolodexDeck): string {
  switch (deck) {
    case 'Play':
      return '#A78BFA'
    case 'Create':
      return '#38BDF8'
    case 'Ops':
      return '#38BDF8'
    case 'Custom':
    default:
      return '#FACC15'
  }
}

function DeckGlyph({ deck, className = 'h-4 w-4' }: { deck: RolodexDeck; className?: string }) {
  switch (deck) {
    case 'Play':
      return <Gamepad2 className={className} />
    case 'Create':
      return <Sparkles className={className} />
    case 'Ops':
      return <TerminalSquare className={className} />
    case 'Custom':
    default:
      return <Globe className={className} />
  }
}

export interface SpatialRolodexProps {
  open: boolean
  items: readonly RolodexItem[]
  syncState: RolodexSyncState
  accentHex: string
  activeDeck: SpatialRolodexDeckFilter
  activeOsTier?: PlatformTierId
  nativeApps?: readonly NativeAppCatalogItem[]
  onDeckChange: (deck: SpatialRolodexDeckFilter) => void
  onClose: () => void
  onLaunch: (item: RolodexItem) => void
  onLaunchNativeApp?: (app: NativeAppCatalogItem) => void
  onToggleFavorite: (id: string) => void
  onAddItem: (input: AddRolodexInput) => string | null
  onRemoveItem: (id: string) => void
  onFlipPulse?: () => void
}

export function SpatialRolodex({
  open,
  items,
  syncState,
  accentHex,
  activeDeck,
  activeOsTier,
  nativeApps = [],
  onDeckChange,
  onClose,
  onLaunch,
  onLaunchNativeApp,
  onToggleFavorite,
  onAddItem,
  onRemoveItem,
  onFlipPulse,
}: SpatialRolodexProps) {
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [kind, setKind] = useState<RolodexKind>('url')
  const [target, setTarget] = useState('')
  const [newDeck, setNewDeck] = useState<RolodexDeck>('Custom')
  const [formError, setFormError] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((it) => {
      if (activeDeck === 'favorites' && !it.favorite) return false
      if (activeDeck !== 'favorites' && activeDeck !== 'all' && it.deck !== activeDeck) return false
      if (!q) return true
      return (
        it.title.toLowerCase().includes(q) ||
        (it.subtitle || '').toLowerCase().includes(q) ||
        it.target.toLowerCase().includes(q)
      )
    })
  }, [items, activeDeck, query])

  const filteredNativeApps = useMemo(() => {
    const q = query.trim().toLowerCase()
    return nativeApps.filter((app) => {
      if (activeOsTier && Array.isArray(app.tiers) && app.tiers.length > 0 && !app.tiers.includes(activeOsTier)) {
        return false
      }
      if (!q) return true
      return (
        app.name.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        (app.subtitle || '').toLowerCase().includes(q)
      )
    })
  }, [nativeApps, activeOsTier, query])

  const runningNativeIds = useMemo(() => {
    const set = new Set<string>()
    for (const app of nativeApps) {
      if (app.running || app.service_active) {
        set.add(app.id.toLowerCase())
        set.add(app.name.toLowerCase())
      }
    }
    return set
  }, [nativeApps])

  // Keep selected index valid whenever deck/filter changes
  const clampedIdx = filtered.length > 0 ? Math.min(selectedIdx, filtered.length - 1) : 0
  const focusedItem = filtered[clampedIdx] ?? null

  const stepCard = useCallback(
    (delta: number) => {
      if (filtered.length <= 1) return
      setSelectedIdx((cur) => (cur + delta + filtered.length) % filtered.length)
      onFlipPulse?.()
    },
    [filtered.length, onFlipPulse],
  )

  const stepDeck = useCallback(
    (delta: number) => {
      const idx = DECK_TABS.findIndex((d) => d.id === activeDeck)
      const next = DECK_TABS[(idx + delta + DECK_TABS.length) % DECK_TABS.length]
      onDeckChange(next.id)
      setSelectedIdx(0)
      onFlipPulse?.()
    },
    [activeDeck, onDeckChange, onFlipPulse],
  )

  // Keyboard navigation while Spatial Rolodex is open
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      if (e.key === 'Escape') {
        e.preventDefault()
        if (adding) return setAdding(false)
        if (inInput) return (e.target as HTMLElement).blur()
        onClose()
        return
      }
      if (inInput) return
      if (e.key === 'ArrowRight' || e.key === 'l') {
        e.preventDefault()
        stepCard(1)
      } else if (e.key === 'ArrowLeft' || e.key === 'h') {
        e.preventDefault()
        stepCard(-1)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        stepDeck(1)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        stepDeck(-1)
      } else if (e.key === 'Enter' && focusedItem) {
        e.preventDefault()
        onLaunch(focusedItem)
      } else if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [adding, focusedItem, onClose, onLaunch, open, stepCard, stepDeck])

  if (!open) return null

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const err = onAddItem({
      title,
      subtitle: subtitle || undefined,
      kind,
      target,
      deck: newDeck,
      favorite: true,
    })
    if (err) {
      setFormError(err)
      return
    }
    setFormError(null)
    setTitle('')
    setSubtitle('')
    setTarget('')
    setAdding(false)
    onFlipPulse?.()
  }

  // Build visible 5-card fan window centered on clampedIdx
  const visibleFan: Array<{ item: RolodexItem; idx: number; offset: number }> = []
  if (filtered.length > 0) {
    const radius = Math.min(2, Math.floor((filtered.length - 1) / 2))
    const seen = new Set<number>()
    for (let offset = -radius; offset <= radius; offset++) {
      const idx = (clampedIdx + offset + filtered.length) % filtered.length
      if (!seen.has(idx)) {
        seen.add(idx)
        visibleFan.push({ item: filtered[idx], idx, offset })
      }
    }
    // If exactly 2 items, show the sibling cleanly to the right
    if (filtered.length === 2) {
      const other = (clampedIdx + 1) % 2
      if (!seen.has(other)) visibleFan.push({ item: filtered[other], idx: other, offset: 1 })
    }
  }

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-[35] flex flex-col items-center justify-center bg-[#030508]/58 px-4 pb-24 pt-16 backdrop-blur-md"
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 12 || Math.abs(e.deltaX) > 12) {
          stepCard(e.deltaY + e.deltaX > 0 ? 1 : -1)
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {/* Top Floating Deck Rail + Search + Add */}
      <div
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.08))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 64px rgba(0,0,0,0.72)',
        }}
        className="mb-6 flex w-full max-w-[920px] flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 backdrop-blur-2xl"
      >
        <div className="flex flex-wrap items-center gap-1">
          {DECK_TABS.map((d) => {
            const active = d.id === activeDeck
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  onDeckChange(d.id)
                  setSelectedIdx(0)
                  onFlipPulse?.()
                }}
                className={`rounded-xl px-2.5 py-1 font-mono text-[10px] transition ${
                  active
                    ? 'bg-white/[0.14] font-semibold text-white'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                }`}
                style={active ? { boxShadow: `inset 0 0 0 1px ${accentHex}66` } : undefined}
              >
                {d.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-black/45 px-2.5 py-1">
            <Search className="h-3 w-3 text-slate-500" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setSelectedIdx(0)
              }}
              placeholder="Filter Rolodex..."
              className="w-32 bg-transparent text-[11px] text-white placeholder:text-slate-500 focus:outline-none sm:w-40"
            />
          </div>
          <span
            className="hidden items-center gap-1 font-mono text-[10px] text-slate-400 sm:flex"
            title={`Rolodex sync: ${syncState}`}
          >
            {syncState === 'synced' ? (
              <Cloud className="h-3 w-3 text-sky-400" />
            ) : (
              <CloudOff className="h-3 w-3 text-slate-500" />
            )}
            <span>{filtered.length}</span>
          </span>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="flex items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <Plus className="h-3 w-3" />
            <span>Pin</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-xl border border-white/[0.08] text-slate-400 hover:text-white"
            title="Close Rolodex (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Pin Custom Card Composer */}
      {adding && (
        <form
          onSubmit={handleAddSubmit}
          className="mb-5 flex w-full max-w-[920px] flex-wrap items-center gap-2 rounded-2xl border border-sky-400/35 bg-[#060D0B]/92 p-3 backdrop-blur-2xl shadow-2xl"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. ArtCraft)"
            className="min-w-[140px] flex-1 rounded-xl border border-white/[0.10] bg-black/50 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as RolodexKind)}
            className="rounded-xl border border-white/[0.10] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-[11px] text-slate-200"
          >
            <option value="url">URL</option>
            <option value="app">OS App</option>
          </select>
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={kind === 'url' ? 'https://...' : 'basic app (browser, terminal, files, settings)'}
            className="min-w-[180px] flex-1 rounded-xl border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          <select
            value={newDeck}
            onChange={(e) => setNewDeck(e.target.value as RolodexDeck)}
            className="rounded-xl border border-white/[0.10] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-[11px] text-slate-200"
          >
            {ROLODEX_DECKS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subtitle (optional)"
            className="min-w-[140px] flex-1 rounded-xl border border-white/[0.10] bg-black/50 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl px-3 py-1.5 font-mono text-xs font-semibold text-slate-950"
            style={{ backgroundColor: accentHex }}
          >
            Save Card
          </button>
          {formError && <div className="w-full font-mono text-[10px] text-rose-400">{formError}</div>}
        </form>
      )}

      {/* 3D Perspective Spatial Rolodex Card Fan */}
      <div
        className="relative flex h-[310px] w-full max-w-[1040px] items-center justify-center"
        style={{ perspective: '1200px' }}
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.10] bg-[#06090F]/80 px-6 py-8 text-center font-mono text-xs text-slate-400 backdrop-blur-xl">
            No cards in this Rolodex deck. Click <strong className="text-sky-300">+ Pin</strong> to add one.
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => stepCard(-1)}
              className="absolute left-2 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-[#06090F]/80 text-slate-300 backdrop-blur-xl transition hover:border-white/30 hover:text-white"
              title="Previous Card (←)"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            {visibleFan.map(({ item, idx, offset }) => {
              const isCenter = offset === 0
              const color = deckAccent(item.deck)
              const abs = Math.abs(offset)
              const translateX = offset * 215
              const translateZ = -abs * 115
              const rotateY = -offset * 24
              const scale = isCenter ? 1 : Math.max(0.76, 1 - abs * 0.12)
              const opacity = isCenter ? 1 : Math.max(0.32, 0.84 - abs * 0.24)
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={isCenter ? 0 : -1}
                  onClick={() => (isCenter ? onLaunch(item) : setSelectedIdx(idx))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && isCenter) onLaunch(item)
                  }}
                  style={{
                    transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    opacity,
                    zIndex: 30 - abs * 5,
                    background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)',
                    borderColor: isCenter ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)',
                    boxShadow: isCenter ? 'inset 0 1px 0 rgba(255,255,255,0.10), 0 28px 72px rgba(0,0,0,0.72)' : '0 14px 36px rgba(0,0,0,0.50)',
                  }}
                  className="absolute flex h-[258px] w-[320px] cursor-pointer flex-col justify-between rounded-2xl border p-5 backdrop-blur-2xl transition-all duration-300"
                >
                  {/* Card Top Bar */}
                  <div className="flex items-center justify-between">
                    <span
                      className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider"
                      style={{
                        borderColor: `${color}45`,
                        backgroundColor: `${color}18`,
                        color,
                      }}
                    >
                      <DeckGlyph deck={item.deck} className="h-3 w-3" />
                      <span>{item.deck}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleFavorite(item.id)
                        }}
                        title={item.favorite ? 'Remove from favorites' : 'Pin to favorites'}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-amber-300"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            item.favorite ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                      {(item.id.startsWith('pin_') || item.id.startsWith('custom-')) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onRemoveItem(item.id)
                          }}
                          title="Delete pinned card"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-white/[0.06] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card Center Title & Description */}
                  <div className="my-auto space-y-2 py-2">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-lg font-semibold tracking-tight text-white">{item.title}</h3>
                      {(runningNativeIds.has(item.target.toLowerCase()) ||
                        runningNativeIds.has(item.title.toLowerCase())) && (
                        <span
                          title="Running natively on awnix0"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase text-sky-200"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_#38BDF8]" />
                          Live
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-3 text-xs leading-relaxed text-slate-400">
                      {item.subtitle || item.target}
                    </p>
                  </div>

                  {/* Card Footer Launch Cue */}
                  <div className="flex items-center justify-between border-t border-white/[0.07] pt-3 font-mono text-[10px]">
                    <span className="max-w-[175px] truncate text-slate-500">
                      {item.kind === 'app' ? `os://${item.target}` : item.target}
                    </span>
                    <span
                      className="flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-950"
                      style={{ backgroundColor: isCenter ? color : 'rgba(255,255,255,0.16)', color: isCenter ? '#030508' : '#E2E8F0' }}
                    >
                      <span>{isCenter ? 'Launch ↵' : 'Focus'}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              )
            })}

            <button
              type="button"
              onClick={() => stepCard(1)}
              className="absolute right-2 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-[#06090F]/80 text-slate-300 backdrop-blur-xl transition hover:border-white/30 hover:text-white"
              title="Next Card (→)"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Native awnix Apps Quick-Launch Strip (filtered by activeOsTier, running indicator dots) */}
      {filteredNativeApps.length > 0 && (
        <div
          data-rolodex-native-apps="true"
          className="mt-3 flex w-full max-w-[920px] items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/[0.10] bg-[#06090F]/84 px-3 py-2 backdrop-blur-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <span className="shrink-0 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-sky-300">
            awnix {activeOsTier || 'native'}
          </span>
          <span className="h-3.5 w-px shrink-0 bg-white/10" />
          {filteredNativeApps.slice(0, 12).map((app) => {
            const isLive = Boolean(app.running || app.service_active)
            return (
              <button
                key={`rol_nat_${app.id}`}
                type="button"
                data-rolodex-native-app={app.id}
                onClick={() => {
                  if (onLaunchNativeApp) {
                    onLaunchNativeApp(app)
                  } else {
                    onLaunch({
                      id: `native_${app.id}`,
                      title: app.name,
                      subtitle: app.subtitle,
                      kind: 'app',
                      target: app.id,
                      deck: 'Ops',
                      favorite: false,
                      order: 999,
                    })
                  }
                }}
                title={`${app.name}${app.subtitle ? ` — ${app.subtitle}` : ''}${isLive ? ' (Running)' : ''}`}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-white"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isLive ? 'bg-sky-400 shadow-[0_0_6px_#38BDF8]' : 'bg-slate-600'
                  }`}
                />
                <span>{app.name}</span>
                <span className="text-[8.5px] uppercase text-slate-500">{app.kind}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Bottom Spatial Wheel Counter */}
      <div className="mt-3 flex items-center gap-3 rounded-full border border-white/[0.08] bg-[#06090F]/75 px-4 py-1.5 font-mono text-[10px] text-slate-400 backdrop-blur-xl">
        <span>←/→ or scroll to spin</span>
        <span className="text-slate-700">·</span>
        <span>↑/↓ switch deck</span>
        <span className="text-slate-700">·</span>
        <span>Enter launch</span>
        <span className="text-slate-700">·</span>
        <span style={{ color: accentHex }}>
          {filtered.length > 0 ? `${clampedIdx + 1} / ${filtered.length}` : '0 / 0'}
        </span>
      </div>
    </div>
  )
}

export default SpatialRolodex
