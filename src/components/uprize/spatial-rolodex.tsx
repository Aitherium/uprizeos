'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   SPATIAL ROLODEX — 3D Perspective Obsidian DarkGlass Carousel for Aitherium

   Effortless visual switching across open OS windows & pinned cards:
     • 3D fanned Obsidian DarkGlass cards with weighted wheel/trackpad physics
       and fluid cubic-bezier(0.22, 1, 0.36, 1) depth transitions
     • Instant Open Windows switching (active & minimized) right alongside
       pinned decks (Open · Favorites · All · Play · Create · Ops · Custom)
     • Full keyboard control: ←/→ spin, ↑/↓ decks, Home/End jump, / filter,
       Enter launch/focus (even while filtering), f pin favorite, Esc cascade
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AppWindow,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Gamepad2,
  Globe,
  Layers,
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

export type SpatialRolodexDeckFilter = 'open' | 'favorites' | 'all' | RolodexDeck

export interface RolodexOpenWindow {
  id: string
  title: string
  kind: 'os' | 'ai'
  focused: boolean
  minimized: boolean
}

const BASE_DECK_TABS: readonly { id: SpatialRolodexDeckFilter; label: string }[] = [
  { id: 'favorites', label: 'Favorites' },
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
      return '#34D399'
    case 'Custom':
    default:
      return '#F5A642'
  }
}

function DeckGlyph({ deck, className = 'h-3.5 w-3.5' }: { deck: RolodexDeck; className?: string }) {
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
  openWindows?: readonly RolodexOpenWindow[]
  onDeckChange: (deck: SpatialRolodexDeckFilter) => void
  onClose: () => void
  onLaunch: (item: RolodexItem) => void
  onLaunchNativeApp?: (app: NativeAppCatalogItem) => void
  onFocusWindow?: (id: string, kind: 'os' | 'ai') => void
  onCloseWindow?: (id: string, kind: 'os' | 'ai') => void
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
  openWindows = [],
  onDeckChange,
  onClose,
  onLaunch,
  onLaunchNativeApp,
  onFocusWindow,
  onCloseWindow,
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
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)
  const wheelAccumRef = useRef(0)
  const wheelLockUntilRef = useRef(0)

  const deckTabs = useMemo(() => {
    if (openWindows.length > 0) {
      return [{ id: 'open' as SpatialRolodexDeckFilter, label: `Open (${openWindows.length})` }, ...BASE_DECK_TABS]
    }
    return BASE_DECK_TABS
  }, [openWindows.length])

  // If user is on 'open' deck and closes the last window, fall back cleanly to favorites
  const effectiveDeck: SpatialRolodexDeckFilter =
    activeDeck === 'open' && openWindows.length === 0 ? 'favorites' : activeDeck

  const filteredWindows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return openWindows
    return openWindows.filter(
      (w) => w.title.toLowerCase().includes(q) || w.id.toLowerCase().includes(q) || w.kind.toLowerCase().includes(q),
    )
  }, [openWindows, query])

  const filtered = useMemo(() => {
    if (effectiveDeck === 'open') return []
    const q = query.trim().toLowerCase()
    return items.filter((it) => {
      if (effectiveDeck === 'favorites' && !it.favorite) return false
      if (effectiveDeck !== 'favorites' && effectiveDeck !== 'all' && it.deck !== effectiveDeck) return false
      if (!q) return true
      return (
        it.title.toLowerCase().includes(q) ||
        (it.subtitle || '').toLowerCase().includes(q) ||
        it.target.toLowerCase().includes(q)
      )
    })
  }, [items, effectiveDeck, query])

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

  const activeCount = effectiveDeck === 'open' ? filteredWindows.length : filtered.length
  const clampedIdx = activeCount > 0 ? Math.min(selectedIdx, activeCount - 1) : 0
  const focusedItem = effectiveDeck === 'open' ? null : (filtered[clampedIdx] ?? null)
  const focusedWindow = effectiveDeck === 'open' ? (filteredWindows[clampedIdx] ?? null) : null

  // Save/restore focus smoothly on open/close
  useEffect(() => {
    if (!open) return
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus({ preventScroll: true })
    return () => {
      prevFocusRef.current?.focus?.({ preventScroll: true })
      prevFocusRef.current = null
    }
  }, [open])

  const stepCard = useCallback(
    (delta: number) => {
      if (activeCount <= 1) return
      setSelectedIdx((cur) => (cur + delta + activeCount) % activeCount)
      onFlipPulse?.()
    },
    [activeCount, onFlipPulse],
  )

  const stepDeck = useCallback(
    (delta: number) => {
      const idx = Math.max(0, deckTabs.findIndex((d) => d.id === effectiveDeck))
      const next = deckTabs[(idx + delta + deckTabs.length) % deckTabs.length]
      onDeckChange(next.id)
      setSelectedIdx(0)
      onFlipPulse?.()
    },
    [deckTabs, effectiveDeck, onDeckChange, onFlipPulse],
  )

  const activateFocusedCard = useCallback(() => {
    if (effectiveDeck === 'open' && focusedWindow) {
      onFocusWindow?.(focusedWindow.id, focusedWindow.kind)
      onClose()
      return
    }
    if (focusedItem) {
      onLaunch(focusedItem)
    }
  }, [effectiveDeck, focusedItem, focusedWindow, onClose, onFocusWindow, onLaunch])

  // Keyboard navigation while Spatial Rolodex is open
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null
      const tag = targetEl?.tagName
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      const inSearch = targetEl === searchRef.current

      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        if (adding) {
          setAdding(false)
          setFormError(null)
          return
        }
        if (inSearch && query.trim()) {
          setQuery('')
          setSelectedIdx(0)
          return
        }
        if (inInput) {
          targetEl?.blur()
          dialogRef.current?.focus({ preventScroll: true })
          return
        }
        onClose()
        return
      }

      // Allow Enter in search box to launch/focus the centered card immediately
      if (inSearch && e.key === 'Enter' && (focusedItem || focusedWindow)) {
        e.preventDefault()
        activateFocusedCard()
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
      } else if (e.key === 'Home' && activeCount > 0) {
        e.preventDefault()
        setSelectedIdx(0)
        onFlipPulse?.()
      } else if (e.key === 'End' && activeCount > 0) {
        e.preventDefault()
        setSelectedIdx(activeCount - 1)
        onFlipPulse?.()
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (focusedItem || focusedWindow) {
          e.preventDefault()
          activateFocusedCard()
        }
      } else if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if ((e.key === 'f' || e.key === 'F') && focusedItem) {
        e.preventDefault()
        onToggleFavorite(focusedItem.id)
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setAdding((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    activateFocusedCard,
    activeCount,
    adding,
    focusedItem,
    focusedWindow,
    onClose,
    onFlipPulse,
    onToggleFavorite,
    open,
    query,
    stepCard,
    stepDeck,
  ])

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

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey) return
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (Math.abs(primaryDelta) < 4) return
    const now = Date.now()
    if (now < wheelLockUntilRef.current) return
    wheelAccumRef.current += primaryDelta
    if (Math.abs(wheelAccumRef.current) >= 34) {
      stepCard(wheelAccumRef.current > 0 ? 1 : -1)
      wheelAccumRef.current = 0
      wheelLockUntilRef.current = now + 110
    }
  }

  // Build visible 5-card perspective fan centered on clampedIdx
  const buildFanOffsets = (len: number): Array<{ idx: number; offset: number }> => {
    const out: Array<{ idx: number; offset: number }> = []
    if (len === 0) return out
    const radius = Math.min(2, Math.floor((len - 1) / 2))
    const seen = new Set<number>()
    for (let offset = -radius; offset <= radius; offset++) {
      const idx = (clampedIdx + offset + len) % len
      if (!seen.has(idx)) {
        seen.add(idx)
        out.push({ idx, offset })
      }
    }
    if (len === 2) {
      const other = (clampedIdx + 1) % 2
      if (!seen.has(other)) out.push({ idx: other, offset: 1 })
    }
    return out
  }

  const visibleOffsets = buildFanOffsets(activeCount)

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Spatial Rolodex"
      data-spatial-rolodex="true"
      className="dg-modal-backdrop pointer-events-auto absolute inset-0 z-[35] flex flex-col items-center justify-center bg-[#04060a]/72 px-4 pb-24 pt-16 backdrop-blur-md outline-none"
      onWheel={handleWheel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {/* Top Floating Deck Rail + Search + Pin */}
      <div
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 95%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow: 'var(--dg-shadow-popover, inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 64px rgba(0,0,0,0.72))',
          borderRadius: 'var(--dg-radius-md, 12px)',
        }}
        className="dg-modal-surface mb-5 flex w-full max-w-[920px] flex-wrap items-center justify-between gap-2 border px-3 py-2"
      >
        <div role="tablist" aria-label="Rolodex decks" className="flex flex-wrap items-center gap-1">
          {deckTabs.map((d) => {
            const active = d.id === effectiveDeck
            return (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-rolodex-deck={d.id}
                onClick={() => {
                  onDeckChange(d.id)
                  setSelectedIdx(0)
                  onFlipPulse?.()
                }}
                className={`inline-flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] px-2.5 py-1 font-mono text-[11px] transition-colors duration-[140ms] ${
                  active
                    ? 'bg-white/[0.13] font-semibold text-[var(--dg-fg,#f1f5f9)]'
                    : 'text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
                style={active ? { boxShadow: `inset 0 0 0 1px ${accentHex}66` } : undefined}
              >
                {d.id === 'favorites' && <Star className="h-3 w-3 text-amber-400" />}
                {d.id === 'open' && <Layers className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" />}
                <span>{d.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-deep,#07080b)]/75 px-2.5 py-1">
            <Search className="h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setSelectedIdx(0)
              }}
              aria-label="Filter Rolodex cards"
              placeholder="Filter cards... (/)"
              className="w-32 bg-transparent text-[12px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none sm:w-44"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setSelectedIdx(0)
                  searchRef.current?.focus()
                }}
                aria-label="Clear filter"
                className="rounded p-0.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <span
            className="hidden items-center gap-1 font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)] sm:flex"
            title={`Rolodex sync: ${syncState}`}
          >
            {syncState === 'synced' ? (
              <Cloud className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" />
            )}
            <span className="dg-tabular">{activeCount}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setAdding((v) => !v)
              setFormError(null)
            }}
            aria-expanded={adding}
            title="Pin a custom app or URL card (N)"
            className="flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-200 transition-colors duration-[140ms] hover:bg-sky-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Pin</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rolodex"
            className="flex h-7 w-7 items-center justify-center rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]"
            title="Close Rolodex (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Open-Windows Switcher Strip (when viewing pinned decks while windows are open) */}
      {openWindows.length > 0 && effectiveDeck !== 'open' && (
        <div
          data-rolodex-open-strip="true"
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 92%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
            borderRadius: 'var(--dg-radius-md, 12px)',
          }}
          className="mb-4 flex w-full max-w-[920px] items-center gap-1.5 overflow-x-auto border px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--dg-accent,#38bdf8)]">
            <AppWindow className="h-3.5 w-3.5" />
            <span>Open Windows</span>
          </span>
          <span className="h-3.5 w-px shrink-0 bg-white/10" />
          {openWindows.map((win) => (
            <div
              key={`${win.kind}:${win.id}`}
              className={`inline-flex shrink-0 items-center rounded-[var(--dg-radius-sm,8px)] border transition-colors duration-[140ms] ${
                win.focused && !win.minimized
                  ? 'border-sky-400/50 bg-sky-500/16 text-white'
                  : 'border-white/[0.08] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/20 hover:text-white'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onFocusWindow?.(win.id, win.kind)
                  onClose()
                }}
                title={win.minimized ? `Restore ${win.title}` : `Switch to ${win.title}`}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    win.focused && !win.minimized
                      ? 'bg-[var(--dg-accent,#38bdf8)]'
                      : win.minimized
                        ? 'bg-[var(--dg-warn,#f5a642)]'
                        : 'bg-[var(--dg-good,#34d399)]'
                  }`}
                />
                <span className="max-w-[140px] truncate">{win.title}</span>
                {win.minimized && (
                  <span className="font-mono text-[9px] uppercase text-[var(--dg-warn,#f5a642)]">Min</span>
                )}
              </button>
              {onCloseWindow && (
                <button
                  type="button"
                  aria-label={`Close ${win.title}`}
                  title={`Close ${win.title}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onCloseWindow(win.id, win.kind)
                  }}
                  className="mr-1 rounded-[var(--dg-radius-xs,6px)] p-0.5 text-[var(--dg-muted,#7b8ba1)] hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Inline Pin Custom Card Composer */}
      {adding && (
        <form
          onSubmit={handleAddSubmit}
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 95%, transparent)',
            borderColor: 'color-mix(in srgb, var(--dg-accent, #38bdf8) 38%, rgba(255,255,255,0.08))',
            borderRadius: 'var(--dg-radius-md, 12px)',
            boxShadow: 'var(--dg-shadow-popover)',
          }}
          className="dg-popover mb-5 flex w-full max-w-[920px] flex-wrap items-center gap-2 border p-3"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. ArtCraft)"
            className="min-w-[140px] flex-1 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-deep,#07080b)]/75 px-2.5 py-1.5 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)]"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as RolodexKind)}
            aria-label="Card kind"
            className="rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-base,#090b10)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]"
          >
            <option value="url">URL</option>
            <option value="app">OS App</option>
          </select>
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={kind === 'url' ? 'https://...' : 'basic app (browser, terminal, files, settings)'}
            className="min-w-[180px] flex-1 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-deep,#07080b)]/75 px-2.5 py-1.5 font-mono text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)]"
          />
          <select
            value={newDeck}
            onChange={(e) => setNewDeck(e.target.value as RolodexDeck)}
            aria-label="Target deck"
            className="rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-base,#090b10)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]"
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
            className="min-w-[140px] flex-1 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-deep,#07080b)]/75 px-2.5 py-1.5 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)]"
          />
          <button
            type="submit"
            className="rounded-[var(--dg-radius-sm,8px)] px-3 py-1.5 font-mono text-xs font-semibold text-slate-950 transition-opacity duration-[140ms] hover:opacity-95"
            style={{ backgroundColor: accentHex }}
          >
            Save Card
          </button>
          {formError && (
            <div role="alert" className="w-full font-mono text-[11px] text-[var(--dg-urgent,#f87171)]">
              {formError}
            </div>
          )}
        </form>
      )}

      {/* 3D Perspective Spatial Rolodex Card Fan */}
      <div
        className="relative flex h-[312px] w-full max-w-[1140px] items-center justify-center"
        style={{ perspective: '1320px' }}
      >
        {activeCount === 0 ? (
          <div
            style={{
              background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
              borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
              borderRadius: 'var(--dg-radius-lg, 16px)',
            }}
            className="flex flex-col items-center gap-3 border px-7 py-8 text-center"
          >
            <p className="font-mono text-xs text-[var(--dg-fg-dim,#94a3b8)]">
              {query.trim()
                ? `No cards matching "${query.trim()}".`
                : 'No cards in this Rolodex deck yet.'}
            </p>
            <div className="flex items-center gap-2">
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setSelectedIdx(0)
                  }}
                  className="rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-white/[0.05] px-3 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.10]"
                >
                  Clear filter
                </button>
              )}
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="rounded-[var(--dg-radius-sm,8px)] border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                + Pin Card
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => stepCard(-1)}
              aria-label="Previous card"
              className="absolute left-2 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-surface,#0c0e13)]/94 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]"
              title="Previous Card (←)"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            {effectiveDeck === 'open'
              ? visibleOffsets.map(({ idx, offset }) => {
                  const win = filteredWindows[idx]
                  if (!win) return null
                  const isCenter = offset === 0
                  const abs = Math.abs(offset)
                  const translateX = abs === 1 ? offset * 260 : offset * 228
                  const translateY = abs * 10
                  const translateZ = -abs * 140
                  const rotateY = -offset * 20
                  const scale = isCenter ? 1 : abs === 1 ? 0.85 : 0.72
                  const opacity = isCenter ? 1 : abs === 1 ? 0.72 : 0.32
                  const statusColor = win.focused && !win.minimized ? accentHex : win.minimized ? '#F5A642' : '#34D399'
                  return (
                    <div
                      key={`open_${win.kind}_${win.id}`}
                      role="button"
                      tabIndex={isCenter ? 0 : -1}
                      aria-current={isCenter ? 'true' : undefined}
                      onClick={() => {
                        if (isCenter) {
                          onFocusWindow?.(win.id, win.kind)
                          onClose()
                        } else {
                          setSelectedIdx(idx)
                          onFlipPulse?.()
                        }
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && isCenter) {
                          e.preventDefault()
                          onFocusWindow?.(win.id, win.kind)
                          onClose()
                        }
                      }}
                      style={{
                        transform: `translate3d(${translateX}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                        opacity,
                        zIndex: 30 - abs * 5,
                        background: isCenter
                          ? 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)'
                          : 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 96%, transparent)',
                        borderColor: isCenter ? 'var(--dg-glass-border-hover, rgba(255,255,255,0.18))' : 'var(--dg-glass-border-subtle, rgba(255,255,255,0.06))',
                        boxShadow: isCenter ? 'var(--dg-shadow-lg)' : 'var(--dg-shadow-sm)',
                        borderRadius: 'var(--dg-radius-lg, 16px)',
                        transitionTimingFunction: 'var(--dg-ease-fluid, cubic-bezier(0.22, 1, 0.36, 1))',
                      }}
                      className={`absolute flex h-[258px] w-[320px] cursor-pointer flex-col justify-between overflow-hidden border p-5 transition-[transform,opacity,border-color,box-shadow] duration-[280ms] ${
                        isCenter ? 'backdrop-blur-sm' : ''
                      }`}
                    >
                      {isCenter && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-px"
                          style={{ background: `radial-gradient(60% 100% at 50% 0%, ${statusColor}88, transparent 100%)` }}
                        />
                      )}
                      <div className="flex items-center justify-between">
                        <span
                          className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            borderColor: `${statusColor}45`,
                            backgroundColor: `${statusColor}18`,
                            color: statusColor,
                          }}
                        >
                          <AppWindow className="h-3 w-3" />
                          <span>{win.focused && !win.minimized ? 'Focused' : win.minimized ? 'Minimized' : 'Open'}</span>
                        </span>
                        {onCloseWindow && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onCloseWindow(win.id, win.kind)
                            }}
                            title={`Close ${win.title}`}
                            aria-label={`Close ${win.title}`}
                            className="rounded-[var(--dg-radius-sm,8px)] p-1.5 text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="my-auto space-y-2 py-2">
                        <h3 className="truncate text-lg font-semibold tracking-tight text-[var(--dg-fg,#f1f5f9)]">
                          {win.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                          {win.kind === 'ai' ? 'Dynamic AI Workspace Window' : 'Native Aither OS Window'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--dg-glass-border-subtle,rgba(255,255,255,0.06))] pt-3 font-mono text-[10.5px]">
                        <span className="max-w-[165px] truncate text-[var(--dg-muted,#7b8ba1)]">
                          {win.kind === 'ai' ? `ai://${win.id}` : `win://${win.id}`}
                        </span>
                        <span
                          className="flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold"
                          style={{
                            backgroundColor: isCenter ? statusColor : 'rgba(255,255,255,0.14)',
                            color: isCenter ? '#07080b' : '#e2e8f0',
                          }}
                        >
                          <span>{isCenter ? (win.minimized ? 'Restore ↵' : 'Focus ↵') : 'Select'}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  )
                })
              : visibleOffsets.map(({ idx, offset }) => {
                  const item = filtered[idx]
                  if (!item) return null
                  const isCenter = offset === 0
                  const color = deckAccent(item.deck)
                  const abs = Math.abs(offset)
                  const translateX = abs === 1 ? offset * 260 : offset * 228
                  const translateY = abs * 10
                  const translateZ = -abs * 140
                  const rotateY = -offset * 20
                  const scale = isCenter ? 1 : abs === 1 ? 0.85 : 0.72
                  const opacity = isCenter ? 1 : abs === 1 ? 0.72 : 0.32
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={isCenter ? 0 : -1}
                      aria-current={isCenter ? 'true' : undefined}
                      onClick={() => {
                        if (isCenter) {
                          onLaunch(item)
                        } else {
                          setSelectedIdx(idx)
                          onFlipPulse?.()
                        }
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && isCenter) {
                          e.preventDefault()
                          onLaunch(item)
                        }
                      }}
                      style={{
                        transform: `translate3d(${translateX}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                        opacity,
                        zIndex: 30 - abs * 5,
                        background: isCenter
                          ? 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)'
                          : 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 96%, transparent)',
                        borderColor: isCenter ? 'var(--dg-glass-border-hover, rgba(255,255,255,0.18))' : 'var(--dg-glass-border-subtle, rgba(255,255,255,0.06))',
                        boxShadow: isCenter ? 'var(--dg-shadow-lg)' : 'var(--dg-shadow-sm)',
                        borderRadius: 'var(--dg-radius-lg, 16px)',
                        transitionTimingFunction: 'var(--dg-ease-fluid, cubic-bezier(0.22, 1, 0.36, 1))',
                      }}
                      className={`absolute flex h-[258px] w-[320px] cursor-pointer flex-col justify-between overflow-hidden border p-5 transition-[transform,opacity,border-color,box-shadow] duration-[280ms] ${
                        isCenter ? 'backdrop-blur-sm' : ''
                      }`}
                    >
                      {isCenter && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-px"
                          style={{ background: `radial-gradient(60% 100% at 50% 0%, ${color}88, transparent 100%)` }}
                        />
                      )}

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
                            title={item.favorite ? 'Remove from favorites (F)' : 'Pin to favorites (F)'}
                            aria-label={item.favorite ? `Remove ${item.title} from favorites` : `Pin ${item.title} to favorites`}
                            className="rounded-[var(--dg-radius-sm,8px)] p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:bg-white/[0.06] hover:text-amber-300"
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
                              aria-label={`Delete ${item.title}`}
                              className="rounded-[var(--dg-radius-sm,8px)] p-1.5 text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:bg-rose-500/15 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Card Center Title & Description */}
                      <div className="my-auto space-y-2 py-2">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-lg font-semibold tracking-tight text-[var(--dg-fg,#f1f5f9)]">
                            {item.title}
                          </h3>
                          {(runningNativeIds.has(item.target.toLowerCase()) ||
                            runningNativeIds.has(item.title.toLowerCase())) && (
                            <span
                              title="Running natively"
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-sky-200"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_#38BDF8]" />
                              Live
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-3 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                          {item.subtitle || item.target}
                        </p>
                      </div>

                      {/* Card Footer Launch Cue */}
                      <div className="flex items-center justify-between border-t border-[var(--dg-glass-border-subtle,rgba(255,255,255,0.06))] pt-3 font-mono text-[10.5px]">
                        <span className="max-w-[175px] truncate text-[var(--dg-muted,#7b8ba1)]">
                          {item.kind === 'app' ? `os://${item.target}` : item.target}
                        </span>
                        <span
                          className="flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold"
                          style={{
                            backgroundColor: isCenter ? color : 'rgba(255,255,255,0.14)',
                            color: isCenter ? '#07080b' : '#e2e8f0',
                          }}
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
              aria-label="Next card"
              className="absolute right-2 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-surface,#0c0e13)]/94 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]"
              title="Next Card (→)"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Native awnix Apps Quick-Launch Strip (wraps cleanly without hard right-edge clipping) */}
      {filteredNativeApps.length > 0 && (
        <div
          data-rolodex-native-apps="true"
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
            borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
            borderRadius: 'var(--dg-radius-md, 12px)',
          }}
          className="mt-3 flex w-full max-w-[920px] flex-wrap items-center gap-1.5 border px-3 py-2"
        >
          <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
            awnix {activeOsTier || 'native'}
          </span>
          <span className="h-3.5 w-px shrink-0 bg-white/10" />
          {filteredNativeApps.slice(0, 8).map((app) => {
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
                className="flex shrink-0 items-center gap-1.5 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-white/[0.04] px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:border-sky-400/50 hover:bg-sky-500/15"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isLive ? 'bg-sky-400 shadow-[0_0_6px_#38BDF8]' : 'bg-[var(--dg-muted,#7b8ba1)]'
                  }`}
                />
                <span>{app.name}</span>
                <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">{app.kind}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Bottom Spatial Wheel Counter & Key Legend */}
      <div
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 92%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
        }}
        className="mt-3 flex flex-wrap items-center justify-center gap-2.5 rounded-full border px-4 py-1.5 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]"
      >
        <span>←/→ or scroll to spin</span>
        <span className="text-white/20">·</span>
        <span>↑/↓ switch deck</span>
        <span className="text-white/20">·</span>
        <span>Enter {effectiveDeck === 'open' ? 'focus' : 'launch'}</span>
        <span className="text-white/20">·</span>
        <span>Esc close</span>
        <span className="text-white/20">·</span>
        <span className="dg-tabular font-semibold" style={{ color: accentHex }}>
          {activeCount > 0 ? `${clampedIdx + 1} / ${activeCount}` : '0 / 0'}
        </span>
      </div>
    </div>
  )
}

export default SpatialRolodex
