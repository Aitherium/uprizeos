'use client'

import { useEffect, useState } from 'react'
import { Calendar, Flame, FolderOpen, Mail, Music, Search, Send, Sparkles, StickyNote, Users } from 'lucide-react'
import {
  getOpenawContext,
  searchOpenawLive,
  type OpenawSearchResult,
} from './openaw-cloud-bridge'
import { isPlatformBridgeAvailable, searchBrain } from './platform-bridge'

export type HomeOsTileId = 'hearth' | 'mail' | 'notes' | 'files' | 'media' | 'fairies'

export interface HomeOsOpenAwSurfaceProps {
  zenMode?: boolean
  onExitZen?: () => void
  onOpenFiles?: () => void
  onOpenBrowser?: (url: string) => void
  onOpenPrompt?: (prompt: string) => void
  onSwitchTier?: (tier: 'aitheros' | 'uprizeos' | 'fairies') => void
}

interface LocalNote {
  id: string
  title: string
  body: string
  updatedAt: string
}

interface FamilyEvent {
  id: string
  time: string
  title: string
  tag: string
}

const NOTES_STORAGE_KEY = 'uprizeos:homeos:notes:v1'
const EVENTS_STORAGE_KEY = 'uprizeos:homeos:calendar:v1'

export function HomeOsOpenAwSurface({
  zenMode = false,
  onExitZen,
  onOpenFiles,
  onOpenBrowser,
  onOpenPrompt,
  onSwitchTier,
}: HomeOsOpenAwSurfaceProps) {
  const [activeTile, setActiveTile] = useState<HomeOsTileId | null>(null)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [answer, setAnswer] = useState<string>('')
  const [results, setResults] = useState<OpenawSearchResult[]>([])
  const [searchError, setSearchError] = useState<string>('')
  const [activeSlug] = useState<string>(() => getOpenawContext().slug)

  const [notes, setNotes] = useState<LocalNote[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem(NOTES_STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')

  const [events, setEvents] = useState<FamilyEvent[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })
  const [eventTitle, setEventTitle] = useState('')
  const [eventTime, setEventTime] = useState('')

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes))
    } catch { /* ignore */ }
  }, [notes])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events))
    } catch { /* ignore */ }
  }, [events])

  const runAskOrSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const q = query.trim()
    if (!q || searching) return
    setSearching(true)
    setSearchError('')
    try {
      const live = await searchOpenawLive(q)
      if (live.ok && (live.answer || live.results.length > 0)) {
        setAnswer(live.answer || '')
        setResults(live.results)
        return
      }
      if (isPlatformBridgeAvailable()) {
        const br = await searchBrain(q, ['personal'])
        const hits = br.data?.results || []
        if (br.ok && hits.length > 0) {
          setAnswer(`Personal Brain (${hits.length} local matches)`)
          setResults(
            hits.map((h) => ({
              title: h.title || h.source_app || 'Personal Note',
              url: '',
              snippet: h.snippet || h.text || h.content || '',
              source: 'local-brain',
            })),
          )
          return
        }
      }
      if (onOpenPrompt) {
        onOpenPrompt(q)
        return
      }
      setSearchError(live.error || 'No live search response yet — try again or open FAIRIES AI.')
    } finally {
      setSearching(false)
    }
  }

  const saveNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteTitle.trim() && !noteBody.trim()) return
    const next: LocalNote = {
      id: `note_${Date.now()}`,
      title: noteTitle.trim() || 'Untitled Note',
      body: noteBody.trim(),
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setNotes((prev) => [next, ...prev])
    setNoteTitle('')
    setNoteBody('')
  }

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault()
    if (!eventTitle.trim()) return
    const next: FamilyEvent = {
      id: `ev_${Date.now()}`,
      time: eventTime.trim() || 'Today',
      title: eventTitle.trim(),
      tag: 'Family',
    }
    setEvents((prev) => [next, ...prev])
    setEventTitle('')
    setEventTime('')
  }

  const tiles: ReadonlyArray<{
    id: HomeOsTileId
    label: string
    sub: string
    Icon: typeof Flame
    accent: string
    onSelect: () => void
  }> = [
    {
      id: 'hearth',
      label: 'Family Hearth',
      sub: 'Home hub · shared family space',
      Icon: Users,
      accent: '#F5A642',
      onSelect: () => setActiveTile((cur) => (cur === 'hearth' ? null : 'hearth')),
    },
    {
      id: 'mail',
      label: 'Personal Mail',
      sub: 'Sovereign AitherMail & Proton',
      Icon: Mail,
      accent: '#E87A45',
      onSelect: () => setActiveTile((cur) => (cur === 'mail' ? null : 'mail')),
    },
    {
      id: 'notes',
      label: 'Notes & Calendar',
      sub: `${notes.length} notes · ${events.length} upcoming`,
      Icon: StickyNote,
      accent: '#F5A642',
      onSelect: () => setActiveTile((cur) => (cur === 'notes' ? null : 'notes')),
    },
    {
      id: 'files',
      label: 'Files & Homestead',
      sub: 'Personal vault & local storage',
      Icon: FolderOpen,
      accent: '#D97706',
      onSelect: () => {
        if (onOpenFiles) onOpenFiles()
        else setActiveTile('files')
      },
    },
    {
      id: 'media',
      label: 'Media & Sound',
      sub: 'Living room audio & memories',
      Icon: Music,
      accent: '#E87A45',
      onSelect: () => setActiveTile((cur) => (cur === 'media' ? null : 'media')),
    },
    {
      id: 'fairies',
      label: 'All AI & LLM → FAIRIES',
      sub: 'Open Tier 4 Spatial AI OS',
      Icon: Sparkles,
      accent: '#38BDF8',
      onSelect: () => {
        if (onSwitchTier) onSwitchTier('fairies')
        else setActiveTile('fairies')
      },
    },
  ]

  // Zen Mode: clean focused OpenAW prompt + notes
  if (zenMode) {
    return (
      <div
        data-homeos-openaw-surface="true"
        data-homeos-zen="true"
        className="pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-[#07080B] text-[#EEF4F8]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0C0E14] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/15 text-sm text-sky-300">
              ◎
            </span>
            <div>
              <div className="text-xs font-bold tracking-wide text-white">Zen Mode · OpenAW Focus</div>
              <div className="font-mono text-[10px] text-slate-400">s/{activeSlug} · Distraction-free OpenAW</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenBrowser && (
              <button
                type="button"
                onClick={() => onOpenBrowser('https://www.openaw.org')}
                className="rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/45"
              >
                openaw.org ↗
              </button>
            )}
            {onExitZen && (
              <button
                type="button"
                onClick={onExitZen}
                className="rounded-lg border border-sky-400/45 bg-sky-500/18 px-3 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/28"
              >
                Exit Zen
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-6">
          <form onSubmit={(e) => void runAskOrSearch(e)} className="flex w-full max-w-2xl items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask OpenAW or search the live web..."
              className="flex-1 rounded-xl border border-white/[0.12] bg-[#0C0E14] px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-[#03101E] transition hover:brightness-110 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{searching ? 'Searching...' : 'Ask'}</span>
            </button>
          </form>
          {answer && (
            <div className="w-full max-w-2xl rounded-2xl border border-sky-400/30 bg-[#0C0E14] p-4 text-xs leading-relaxed text-slate-100 whitespace-pre-wrap">
              {answer}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Tier 1 · HomeOS — Warm Glowing Hearth Personal & Family Spatial Canvas (Jan 1 Beta)
  return (
    <div
      data-homeos-openaw-surface="true"
      data-homeos-hearth-canvas="true"
      className="pointer-events-auto relative flex h-full w-full flex-col overflow-hidden bg-[#0D0907] text-[#FAF2E9]"
      style={{
        backgroundImage:
          'radial-gradient(620px 380px at 50% 42%, rgba(245, 166, 66, 0.20), rgba(232, 122, 69, 0.08) 42%, transparent 72%)',
      }}
    >
      {/* Subtle concentric warm Hearth spatial rings */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
      >
        <circle cx="50" cy="46" r="16" fill="none" stroke="rgba(245, 166, 66, 0.24)" strokeWidth="0.18" />
        <circle cx="50" cy="46" r="28" fill="none" stroke="rgba(245, 166, 66, 0.16)" strokeWidth="0.15" strokeDasharray="0.8 0.8" />
        <circle cx="50" cy="46" r="41" fill="none" stroke="rgba(232, 122, 69, 0.11)" strokeWidth="0.12" />
      </svg>

      {/* Top calm Hearth bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/15 bg-[#16100C]/85 px-4 py-2 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/20 text-amber-300 shadow-[0_0_16px_rgba(245,166,66,0.35)]">
            <Flame className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-100">
              <span>HomeOS · Hearth</span>
              <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-200">
                Jan 1 Beta
              </span>
            </div>
            <div className="font-mono text-[10px] text-[#C7B29C]">
              Personal &amp; Family Calm Canvas · Sovereign Local Home
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {activeTile && (
            <button
              type="button"
              onClick={() => setActiveTile(null)}
              className="rounded-lg border border-amber-400/30 bg-amber-500/12 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/22"
            >
              ← Hearth Canvas
            </button>
          )}
          {onSwitchTier && (
            <button
              type="button"
              onClick={() => onSwitchTier('fairies')}
              className="rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/22"
            >
              ✦ FAIRIES Spatial AI
            </button>
          )}
        </div>
      </div>

      {/* Main glowing Hearth canvas */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-between gap-4 overflow-y-auto px-4 py-5 pb-20 sm:px-6">
        {/* Glowing Hearth Flame Core */}
        <div className="flex flex-col items-center text-center pt-1">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-amber-300/45 bg-gradient-to-b from-amber-400/30 via-orange-500/25 to-amber-900/20 shadow-[0_0_40px_rgba(245,166,66,0.42)]">
            <Flame className="h-7 w-7 text-amber-300 drop-shadow-[0_0_12px_rgba(245,166,66,0.8)]" />
          </div>
          <h1 className="mt-2.5 text-base font-bold tracking-tight text-amber-50">
            Welcome Home
          </h1>
          <p className="mt-0.5 text-xs text-[#C7B29C]">
            Calm personal space for family, mail, notes, files, and local media.
          </p>
        </div>

        {/* 6 Canonical HomeOS Tiles */}
        <div className="grid w-full max-w-4xl grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map(({ id, label, sub, Icon, accent, onSelect }) => {
            const isSel = activeTile === id
            return (
              <button
                key={id}
                type="button"
                data-homeos-tile={id}
                onClick={onSelect}
                className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left backdrop-blur-xl transition ${
                  isSel
                    ? 'border-amber-400/60 bg-[#211812]/95 shadow-[0_0_24px_rgba(245,166,66,0.22)]'
                    : 'border-amber-200/12 bg-[#16100C]/86 hover:border-amber-400/40 hover:bg-[#211812]/92'
                }`}
              >
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/30"
                  style={{ color: accent }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-amber-50 group-hover:text-white">
                    {label}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#C7B29C]">{sub}</div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Active HomeOS Tile Detail Drawer (real local state + wired actions — ZERO fake metrics) */}
        {activeTile === 'notes' && (
          <div className="grid w-full max-w-4xl grid-cols-1 gap-3 rounded-2xl border border-amber-400/25 bg-[#16100C]/92 p-4 backdrop-blur-xl md:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <StickyNote className="h-3.5 w-3.5" />
                <span>Personal Notes ({notes.length})</span>
              </div>
              <form onSubmit={saveNote} className="space-y-2">
                <input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title..."
                  className="w-full rounded-xl border border-amber-400/20 bg-[#0D0907] px-3 py-1.5 text-xs text-amber-50 placeholder:text-[#8F7762] focus:border-amber-400/55 focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Capture a thought, grocery list, or reminder..."
                    className="flex-1 rounded-xl border border-amber-400/20 bg-[#0D0907] px-3 py-1.5 text-xs text-amber-50 placeholder:text-[#8F7762] focus:border-amber-400/55 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#F5A642] px-3 py-1.5 text-xs font-bold text-[#1B1108]"
                  >
                    Save
                  </button>
                </div>
              </form>
              {notes.length > 0 && (
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-xl border border-amber-200/10 bg-[#0D0907]/70 px-3 py-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-amber-100">
                        <span>{n.title}</span>
                        <span className="font-mono text-[9.5px] text-[#8F7762]">{n.updatedAt}</span>
                      </div>
                      {n.body && <div className="mt-0.5 text-[11px] text-[#C7B29C]">{n.body}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Calendar className="h-3.5 w-3.5" />
                <span>Family Calendar ({events.length})</span>
              </div>
              <form onSubmit={saveEvent} className="flex gap-2">
                <input
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  placeholder="6:30 PM"
                  className="w-24 rounded-xl border border-amber-400/20 bg-[#0D0907] px-2.5 py-1.5 text-xs text-amber-50 placeholder:text-[#8F7762] focus:border-amber-400/55 focus:outline-none"
                />
                <input
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Add family event..."
                  className="flex-1 rounded-xl border border-amber-400/20 bg-[#0D0907] px-3 py-1.5 text-xs text-amber-50 placeholder:text-[#8F7762] focus:border-amber-400/55 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#E87A45] px-3 py-1.5 text-xs font-bold text-[#1B1108]"
                >
                  Add
                </button>
              </form>
              {events.length > 0 ? (
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {events.map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between rounded-xl border border-amber-200/10 bg-[#0D0907]/70 px-3 py-2 text-xs">
                      <span className="font-semibold text-amber-100">{ev.title}</span>
                      <span className="font-mono text-[10px] text-amber-300">{ev.time}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200/10 bg-[#0D0907]/50 px-3 py-3 text-[11px] text-[#C7B29C]">
                  No family events scheduled yet — add one above to keep everyone aligned.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTile && activeTile !== 'notes' && (
          <div className="flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-[#16100C]/92 p-4 backdrop-blur-xl">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-amber-100">
                {activeTile === 'hearth'
                  ? 'Family Hearth · Sovereign Home Hub'
                  : activeTile === 'mail'
                    ? 'Personal Mail · Sovereign AitherMail & Proton Bridge'
                    : activeTile === 'files'
                      ? 'Files & Homestead · AitherStrata Personal Vault'
                      : 'Media & Sound · Local Living-Room Playback'}
              </div>
              <div className="text-[11px] text-[#C7B29C]">
                {activeTile === 'hearth'
                  ? 'Keep family devices, shared reminders, and private home rooms local-first on your own hardware.'
                  : activeTile === 'mail'
                    ? 'Connects directly to your local AitherMail / Proton Mail Bridge or open your web mailbox.'
                    : activeTile === 'files'
                      ? 'Access local folders and encrypted AitherStrata snapshots with zero cloud lock-in.'
                      : 'Play local ambient audio, family photo galleries, and Eusyra Sound streams.'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeTile === 'files' && onOpenFiles && (
                <button
                  type="button"
                  onClick={onOpenFiles}
                  className="rounded-xl bg-[#F5A642] px-3 py-1.5 text-xs font-bold text-[#1B1108]"
                >
                  Open Files
                </button>
              )}
              {activeTile === 'mail' && onOpenBrowser && (
                <button
                  type="button"
                  onClick={() => onOpenBrowser('https://mail.proton.me')}
                  className="rounded-xl bg-[#F5A642] px-3 py-1.5 text-xs font-bold text-[#1B1108]"
                >
                  Open Mailbox ↗
                </button>
              )}
              {onOpenPrompt && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrompt(
                      activeTile === 'hearth'
                        ? 'Create a calm Family Hearth home dashboard with chores, dinner plan, and weekend checklist'
                        : activeTile === 'media'
                          ? 'Open a calm local Media & Sound player and playlist queue'
                          : 'Organize my personal Homestead folders and backup checklist',
                    )
                  }
                  className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
                >
                  Launch Workspace →
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Web / Personal Brain Answer Output */}
        {(answer || results.length > 0 || searchError) && (
          <div className="w-full max-w-4xl space-y-2 rounded-2xl border border-amber-400/25 bg-[#16100C]/92 p-3.5 backdrop-blur-xl">
            {searchError && <div className="text-xs text-rose-300">{searchError}</div>}
            {answer && <div className="text-xs leading-relaxed text-amber-50 whitespace-pre-wrap">{answer}</div>}
            {results.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {results.slice(0, 4).map((r, idx) => (
                  <button
                    key={`${r.url}_${idx}`}
                    type="button"
                    onClick={() => r.url && onOpenBrowser?.(r.url)}
                    className="rounded-xl border border-amber-200/12 bg-[#0D0907]/70 p-2.5 text-left transition hover:border-amber-400/45"
                  >
                    <div className="truncate text-xs font-semibold text-amber-100">{r.title}</div>
                    {r.snippet && <div className="mt-0.5 line-clamp-2 text-[11px] text-[#C7B29C]">{r.snippet}</div>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Unclipped Warm Hearth Prompt Bar */}
        <form
          onSubmit={(e) => void runAskOrSearch(e)}
          className="flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-amber-400/30 bg-[#16100C]/95 p-1.5 shadow-[0_12px_34px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask HomeOS — recipe, family plan, note, or live web search..."
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs text-amber-50 placeholder:text-[#C7B29C]/65 focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#F5A642] px-4 py-2 text-xs font-bold text-[#1B1108] transition hover:brightness-110 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{searching ? 'Thinking...' : 'Ask'}</span>
          </button>
        </form>
      </div>
    </div>
  )
}
