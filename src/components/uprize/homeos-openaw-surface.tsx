'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FolderOpen,
  Globe2,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import {
  fetchOpenawPublicFeed,
  formatOpenawSourceHost,
  getOpenawContext,
  openawFetch,
  searchOpenawLive,
  setOpenawContext,
  type OpenawFeedItem,
  type OpenawSearchResult,
} from './openaw-cloud-bridge'
import { isPlatformBridgeAvailable, searchBrain } from './platform-bridge'
import {
  CANONICAL_ECOSYSTEM_APPS,
  fetchEcosystemAppsCatalog,
  installEcosystemApp,
  type EcosystemAppItem,
} from '@/lib/ecosystem-apps'
import {
  A30_SPECIALISTS,
  OPENCOPILOT_LANES,
  askAitherSearchOrA30,
  dispatchOpenCopilotTask,
  filterEcosystemAppsForTier,
  getA30SpecialistMeta,
  getInitialSovereignTrinitySnapshot,
  getOpenAwQuickLaunchApps,
  getTierCapabilities,
  startTrinityStatusPoller,
  useResolvedSovereignTier,
  type A30SpecialistId,
  type OpenCopilotLaneId,
  type SovereignOsTierId,
  type SovereignTrinitySnapshot,
} from '@/lib/sovereign-trinity'

export type HomeOsTab = 'ask' | 'apps' | 'feed' | 'spaces' | 'messages' | 'notes'
type AskEngineMode = 'openaw' | 'a30' | 'opencopilot'

export interface HomeOsOpenAwSurfaceProps {
  /** Progressive OS tier ('hearth' | 'aitheros' | 'uprizeos' | 'fairies'). Defaults to Tier 1 HearthOS ('hearth'). */
  tier?: SovereignOsTierId | string
  zenMode?: boolean
  onExitZen?: () => void
  onOpenFiles?: () => void
  onOpenBrowser?: (url: string) => void
  onSwitchTier?: (tier: 'aitheros' | 'uprizeos' | 'fairies') => void
}

interface LocalNote {
  id: string
  title: string
  body: string
  updatedAt: string
}

const NOTES_STORAGE_KEY = 'uprizeos:homeos:notes:v1'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a642]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

const QUICK_PROMPTS: ReadonlyArray<{ label: string; prompt: string }> = [
  { label: 'Today in open-weights AI', prompt: 'What shipped in open-weights AI today?' },
  { label: 'Summarize top tech releases', prompt: 'Summarize the biggest open-source software releases this week' },
  { label: 'Explain local-first privacy', prompt: 'What are the core principles of local-first personal software?' },
]

function getCalmGreeting(): string {
  if (typeof window === 'undefined') return 'Welcome home'
  const hr = new Date().getHours()
  if (hr < 12) return 'Good morning'
  if (hr < 18) return 'Good afternoon'
  return 'Good evening'
}

function HomeOsOpenAwSurfaceImpl({
  tier,
  zenMode = false,
  onExitZen,
  onOpenFiles,
  onOpenBrowser,
  onSwitchTier,
}: HomeOsOpenAwSurfaceProps) {
  const resolvedTier = useResolvedSovereignTier(tier, 'hearth')
  const tierCaps = getTierCapabilities(resolvedTier)
  const [tab, setTab] = useState<HomeOsTab>('ask')
  const [askMode, setAskMode] = useState<AskEngineMode>('openaw')
  const [specialist, setSpecialist] = useState<A30SpecialistId>('auto')
  const [copilotLane, setCopilotLane] = useState<OpenCopilotLaneId>('sovereign')
  const effectiveAskMode: AskEngineMode =
    askMode === 'opencopilot' && !tierCaps.openCopilot ? 'openaw' : askMode
  const [trinityStatus, setTrinityStatus] = useState<SovereignTrinitySnapshot>(() =>
    getInitialSovereignTrinitySnapshot(),
  )
  const [storeApps, setStoreApps] = useState<EcosystemAppItem[]>(() => [...CANONICAL_ECOSYSTEM_APPS])
  const [storeLive, setStoreLive] = useState(false)
  const [storeQuery, setStoreQuery] = useState('')
  const [storeCategory, setStoreCategory] = useState<string>('All')
  const [installingSlug, setInstallingSlug] = useState<string | null>(null)
  const [storeToast, setStoreToast] = useState('')
  const [query, setQuery] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [answer, setAnswer] = useState<string>('')
  const [answerModel, setAnswerModel] = useState<string>('')
  const [results, setResults] = useState<OpenawSearchResult[]>([])
  const [searchError, setSearchError] = useState<string>('')
  const [copiedAnswer, setCopiedAnswer] = useState(false)

  const [feed, setFeed] = useState<OpenawFeedItem[]>([])
  const [spaces, setSpaces] = useState<Array<{ slug: string; name: string; description?: string }>>([])
  const [activeSlug, setActiveSlug] = useState<string>(() => getOpenawContext().slug)
  const [spaceQuery, setSpaceQuery] = useState('')
  const [feedLoading, setFeedLoading] = useState(false)
  const [spaceNotice, setSpaceNotice] = useState('')

  const [messages, setMessages] = useState<Array<{ id: string; sender: string; text: string; at: string; pending?: boolean }>>([
    {
      id: 'm_init',
      sender: 'openAW Commons',
      text: 'Your personal space is ready. Send a note to your active space or switch spaces anytime.',
      at: 'Ready',
    },
  ])
  const [msgDraft, setMsgDraft] = useState('')
  const [sendingMsg, setSendingMsg] = useState(false)
  const msgEndRef = useRef<HTMLDivElement | null>(null)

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
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [noteFilter, setNoteFilter] = useState('')
  const [noteSavedToast, setNoteSavedToast] = useState('')
  const [deletedNote, setDeletedNote] = useState<LocalNote | null>(null)

  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const searchEpochRef = useRef(0)

  const loadFeedAndSpaces = useCallback(async () => {
    setFeedLoading(true)
    try {
      const data = await fetchOpenawPublicFeed()
      setFeed(data.items)
      setSpaces(data.spaces)
    } finally {
      setFeedLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadFeedAndSpaces()
  }, [loadFeedAndSpaces])

  useEffect(() => {
    const poller = startTrinityStatusPoller((snap) => setTrinityStatus(snap), { intervalMs: 30_000 })
    return () => poller.stop()
  }, [])

  useEffect(() => {
    let active = true
    void fetchEcosystemAppsCatalog().then((cat) => {
      if (!active) return
      if (cat.apps.length > 0) setStoreApps(cat.apps)
      setStoreLive(cat.live)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes))
    } catch {
      /* ignore */
    }
  }, [notes])

  useEffect(() => {
    if (tab === 'messages') {
      msgEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, tab])

  // Keyboard ergonomics: '/' focuses search on Ask tab, Escape clears search or returns to welcome
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inEditable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (e.key === '/' && !inEditable && tab === 'ask') {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === 'Escape' && tab === 'ask' && (answer || results.length > 0 || searchError)) {
        if (target === searchInputRef.current || !inEditable) {
          setAnswer('')
          setAnswerModel('')
          setResults([])
          setSearchError('')
          setActiveQuery('')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tab, answer, results.length, searchError])

  const executeAskOrSearch = useCallback(
    async (
      rawQuery: string,
      opts?: { mode?: AskEngineMode; specialistOverride?: A30SpecialistId; laneOverride?: OpenCopilotLaneId },
    ) => {
      const q = rawQuery.trim()
      if (!q) return
      const requestedMode = opts?.mode ?? effectiveAskMode
      const mode: AskEngineMode =
        requestedMode === 'opencopilot' && !tierCaps.openCopilot ? 'openaw' : requestedMode
      const spec = tierCaps.a30Specialists ? (opts?.specialistOverride ?? specialist) : 'auto'
      const lane = opts?.laneOverride ?? copilotLane
      const epoch = ++searchEpochRef.current
      setTab('ask')
      if (opts?.mode && (opts.mode !== 'opencopilot' || tierCaps.openCopilot)) setAskMode(opts.mode)
      if (opts?.specialistOverride && tierCaps.a30Specialists) setSpecialist(opts.specialistOverride)
      if (opts?.laneOverride) setCopilotLane(opts.laneOverride)
      setQuery(q)
      setActiveQuery(q)
      setSearching(true)
      setSearchError('')
      setAnswer('')
      setAnswerModel('')
      setResults([])
      try {
        if (mode === 'opencopilot' && tierCaps.openCopilot) {
          const res = await dispatchOpenCopilotTask(q, { lane, workspaceSlug: activeSlug, tier: resolvedTier })
          if (searchEpochRef.current !== epoch) return
          if (res.ok && (res.answer || res.citations.length > 0)) {
            setAnswer(res.answer)
            setAnswerModel(res.routeLabel)
            setResults(res.citations)
            return
          }
          setSearchError(res.error || 'Could not reach openCopilot right now — try again or switch engines.')
          return
        }

        if (mode === 'a30') {
          const res = await askAitherSearchOrA30(q, { specialist: spec, tier: resolvedTier })
          if (searchEpochRef.current !== epoch) return
          if (res.ok && (res.answer || res.citations.length > 0)) {
            setAnswer(res.answer)
            setAnswerModel(res.routeLabel)
            setResults(res.citations)
            return
          }
          setSearchError(
            res.error ||
              (tierCaps.a30Specialists
                ? 'Could not reach AitherSearch or a30.sh right now — check your connection or switch engines.'
                : 'Could not reach AitherSearch right now — check your connection or switch engines.'),
          )
          return
        }

        const live = await searchOpenawLive(q)
        if (searchEpochRef.current !== epoch) return
        if (live.ok && (live.answer || live.results.length > 0)) {
          setAnswer(live.answer || '')
          setAnswerModel(live.model || 'openAW')
          setResults(live.results)
          return
        }
        if (isPlatformBridgeAvailable()) {
          const br = await searchBrain(q, ['personal'])
          if (searchEpochRef.current !== epoch) return
          const hits = br.data?.results || []
          if (br.ok && hits.length > 0) {
            setAnswer(`Found ${hits.length} personal memory match${hits.length === 1 ? '' : 'es'} on this device.`)
            setAnswerModel('Personal Memory')
            setResults(
              hits.map((h) => ({
                title: h.title || h.source_app || 'Memory Hit',
                url: '',
                snippet: h.snippet || h.text || h.content || '',
                source: 'Personal Memory',
              })),
            )
            return
          }
        }
        setSearchError(live.error || 'Live search returned no results — check your connection or try another question.')
      } finally {
        if (searchEpochRef.current === epoch) {
          setSearching(false)
        }
      }
    },
    [activeSlug, copilotLane, effectiveAskMode, resolvedTier, specialist, tierCaps.a30Specialists, tierCaps.openCopilot],
  )

  const handleInstallApp = async (app: EcosystemAppItem) => {
    if (installingSlug) return
    setInstallingSlug(app.slug)
    try {
      const res = await installEcosystemApp(app.slug, activeSlug)
      if (res.ok) {
        setStoreApps((prev) => prev.map((it) => (it.slug === app.slug ? { ...it, installed: true } : it)))
        setStoreToast(res.message)
        window.setTimeout(() => setStoreToast((cur) => (cur === res.message ? '' : cur)), 2400)
      }
    } finally {
      setInstallingSlug(null)
    }
  }

  const launchInOsApp = (url: string) => {
    if (onOpenBrowser) {
      onOpenBrowser(url)
      return
    }
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(url)) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  const quickLaunchApps = useMemo(() => getOpenAwQuickLaunchApps(resolvedTier, 4), [resolvedTier])
  const tierStoreApps = useMemo(
    () => filterEcosystemAppsForTier(storeApps, resolvedTier),
    [storeApps, resolvedTier],
  )
  const storeCategories = useMemo(() => {
    const cats = Array.from(new Set(tierStoreApps.map((a) => a.category))).slice(0, 6)
    return ['All', ...cats]
  }, [tierStoreApps])
  const filteredStoreApps = useMemo(() => {
    const q = storeQuery.trim().toLowerCase()
    return tierStoreApps.filter((a) => {
      if (storeCategory !== 'All' && a.category !== storeCategory) return false
      if (q && !a.name.toLowerCase().includes(q) && !a.tagline.toLowerCase().includes(q) && !a.category.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [tierStoreApps, storeCategory, storeQuery])

  const runAskOrSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (searching) return
    await executeAskOrSearch(query)
  }

  const clearSearch = () => {
    searchEpochRef.current += 1
    setSearching(false)
    setQuery('')
    setActiveQuery('')
    setAnswer('')
    setAnswerModel('')
    setResults([])
    setSearchError('')
    searchInputRef.current?.focus()
  }

  const copyAnswerText = () => {
    if (!answer) return
    try {
      void navigator.clipboard.writeText(answer)
    } catch {
      /* ignore */
    }
    setCopiedAnswer(true)
    window.setTimeout(() => setCopiedAnswer(false), 1600)
  }

  const sendRoomMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = msgDraft.trim()
    if (!text || sendingMsg) return
    setMsgDraft('')
    setSendingMsg(true)
    const msgId = `m_${Date.now()}`
    const localMsg = {
      id: msgId,
      sender: 'You',
      text,
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, localMsg])
    try {
      const res = await openawFetch<{ reply?: string; message?: { content?: string } }>(
        `/api/projects/${encodeURIComponent(activeSlug)}/whisperwell/api/v1/messages`,
        { body: { to: 'general', topic: 'HearthOS', content: text }, timeoutMs: 5000 },
      )
      if (res.ok && (res.data.reply || res.data.message?.content)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `r_${Date.now()}`,
            sender: `s/${activeSlug}`,
            text: String(res.data.reply || res.data.message?.content),
            at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ])
      }
    } finally {
      setSendingMsg(false)
    }
  }

  const flashNoteSaved = (label: string) => {
    setNoteSavedToast(label)
    window.setTimeout(() => setNoteSavedToast((cur) => (cur === label ? '' : cur)), 2000)
  }

  const saveNote = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!noteTitle.trim() && !noteBody.trim()) return
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    if (editingNoteId) {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === editingNoteId
            ? { ...n, title: noteTitle.trim() || 'Untitled Note', body: noteBody.trim(), updatedAt: stamp }
            : n,
        ),
      )
      setEditingNoteId(null)
      flashNoteSaved(`Updated · ${stamp}`)
    } else {
      const next: LocalNote = {
        id: `note_${Date.now()}`,
        title: noteTitle.trim() || 'Untitled Note',
        body: noteBody.trim(),
        updatedAt: stamp,
      }
      setNotes((prev) => [next, ...prev])
      flashNoteSaved(`Saved · ${stamp}`)
    }
    setNoteTitle('')
    setNoteBody('')
  }

  const startEditNote = (note: LocalNote) => {
    setEditingNoteId(note.id)
    setNoteTitle(note.title)
    setNoteBody(note.body)
  }

  const deleteNote = (note: LocalNote) => {
    setNotes((prev) => prev.filter((n) => n.id !== note.id))
    if (editingNoteId === note.id) {
      setEditingNoteId(null)
      setNoteTitle('')
      setNoteBody('')
    }
    setDeletedNote(note)
    window.setTimeout(() => setDeletedNote((cur) => (cur?.id === note.id ? null : cur)), 5000)
  }

  const undoDeleteNote = () => {
    if (!deletedNote) return
    setNotes((prev) => [deletedNote, ...prev])
    setDeletedNote(null)
    flashNoteSaved('Restored')
  }

  const availableSpaces = useMemo(() => {
    const base =
      spaces.length > 0
        ? spaces
        : [
            { slug: 'aitherium', name: 'Aitherium', description: 'Primary platform & personal workspace' },
            { slug: 'openaw', name: 'openAW Commons', description: 'Public open-source community space' },
          ]
    const q = spaceQuery.trim().toLowerCase()
    if (!q) return base
    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q),
    )
  }, [spaces, spaceQuery])

  const filteredNotes = useMemo(() => {
    const q = noteFilter.trim().toLowerCase()
    if (!q) return notes
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q),
    )
  }, [notes, noteFilter])

  const isIdleWelcome = !searching && !answer && results.length === 0 && !searchError

  return (
    <div
      data-homeos-openaw-surface="true"
      data-homeos-tier={tierCaps.id}
      className="pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-[var(--dg-bg-deep,#07080b)] text-[var(--dg-fg,#f1f5f9)]"
      style={{
        contain: 'layout paint',
        backgroundImage:
          'radial-gradient(760px 320px at 50% -80px, rgba(245, 166, 66, 0.11), transparent 68%), radial-gradient(420px 240px at 85% 8%, rgba(56, 189, 248, 0.05), transparent 65%)',
      }}
    >
      {/* Top Serene Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[var(--dg-glass-border-subtle,rgba(255,255,255,0.06))] bg-[var(--dg-bg-surface,#0c0e13)]/92 px-4 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#f5a642]/35 bg-[#f5a642]/12 text-sm text-[#f5a642]"
          >
            {zenMode ? '◎' : '✿'}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                {zenMode ? 'Zen Focus' : 'HearthOS'}
              </span>
              <span className="rounded-full border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                s/{activeSlug}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="HearthOS sections">
          {(
            [
              { id: 'ask', label: 'Ask & Search', Icon: Search },
              { id: 'apps', label: 'openAW Apps', Icon: LayoutGrid },
              { id: 'feed', label: 'Feed', Icon: Sparkles },
              { id: 'spaces', label: 'Spaces', Icon: Globe2 },
              { id: 'messages', label: 'Messages', Icon: MessageSquare },
              { id: 'notes', label: 'Notes', Icon: StickyNote },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-[background-color,border-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${FOCUS_RING} ${
                  active
                    ? 'border-[#f5a642]/45 bg-[#f5a642]/14 text-[var(--dg-fg,#f1f5f9)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'border-transparent bg-transparent text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.09] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: active ? '#f5a642' : undefined }} />
                <span>{label}</span>
              </button>
            )
          })}
          {zenMode && onExitZen && (
            <button
              type="button"
              onClick={onExitZen}
              className={`ml-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-[11.5px] font-medium text-sky-200 transition-[background-color,border-color] duration-150 hover:border-sky-400/55 hover:bg-sky-500/20 ${FOCUS_RING}`}
            >
              Exit Zen
            </button>
          )}
          {!zenMode && onSwitchTier && tierCaps.nextTier && (
            <button
              type="button"
              onClick={() => onSwitchTier(tierCaps.nextTier as 'aitheros' | 'uprizeos' | 'fairies')}
              className={`ml-1.5 flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-medium text-sky-200 transition-[background-color,border-color] duration-150 hover:border-sky-400/45 hover:bg-sky-500/12 ${FOCUS_RING}`}
            >
              <span>
                {tierCaps.nextTier === 'aitheros'
                  ? '◈ AitherOS'
                  : tierCaps.nextTier === 'uprizeos'
                    ? '⚡ UprizeOS'
                    : '✦ Fairies'}
              </span>
              <ArrowUpRight className="h-3 w-3 opacity-75" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Canvas */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
        {tab === 'ask' && (
          <div
            className={`mx-auto max-w-3xl transition-[padding] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isIdleWelcome ? 'pt-6 sm:pt-12' : 'pt-0'
            } space-y-5`}
          >
            {isIdleWelcome && (
              <div className="space-y-1.5 text-center" data-homeos-welcome-hero="true">
                <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--dg-fg,#f1f5f9)] sm:text-[26px]">
                  {zenMode ? 'Quiet space to think.' : `${getCalmGreeting()}.`}
                </h1>
                <p className="text-xs text-[var(--dg-fg-dim,#94a3b8)] sm:text-[13px]">
                  Ask openAW anything, search the live web, or jump straight into your notes and spaces.
                </p>
              </div>
            )}

            {/* Progressive Sovereign Engine Switcher (Tier 1 HearthOS: openAW + AitherSearch; Tier 2+: +openCopilot; Tier 3/4: +a30.sh 5 Specialists) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/90 p-1"
                  role="group"
                  aria-label="Search & AI engine mode"
                  data-homeos-engine-switcher="true"
                >
                  <button
                    type="button"
                    aria-pressed={effectiveAskMode === 'openaw'}
                    onClick={() => setAskMode('openaw')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-[background-color,color] duration-[140ms] ${FOCUS_RING} ${
                      effectiveAskMode === 'openaw'
                        ? 'bg-[#f5a642]/18 text-[#fde68a]'
                        : 'text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    openAW Live
                  </button>
                  <button
                    type="button"
                    aria-pressed={effectiveAskMode === 'a30'}
                    onClick={() => setAskMode('a30')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-[background-color,color] duration-[140ms] ${FOCUS_RING} ${
                      effectiveAskMode === 'a30'
                        ? 'bg-[#a78bfa]/20 text-[#ddd6fe]'
                        : 'text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    {tierCaps.a30Specialists ? 'AitherSearch · a30.sh' : 'AitherSearch'}
                  </button>
                  {tierCaps.openCopilot && (
                    <button
                      type="button"
                      data-homeos-opencopilot-engine="true"
                      aria-pressed={effectiveAskMode === 'opencopilot'}
                      onClick={() => setAskMode('opencopilot')}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-[background-color,color] duration-[140ms] ${FOCUS_RING} ${
                        effectiveAskMode === 'opencopilot'
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                      }`}
                    >
                      openCopilot
                    </button>
                  )}
                </div>

                {/* Calm Tier-Aware Sovereign Status Strip */}
                <div
                  className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]"
                  data-homeos-trinity-bar="true"
                >
                  <button
                    type="button"
                    onClick={() => setTab('apps')}
                    title={trinityStatus.openaw.detail}
                    className={`inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-[#f5a642]/40 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#f5a642]" />
                    <span>openAW</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAskMode('a30')}
                    title={
                      tierCaps.a30Specialists
                        ? trinityStatus.a30.detail
                        : 'Local-first AitherSearch with calm cited answers'
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-[#a78bfa]/40 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: trinityStatus.a30.state === 'local' ? '#34d399' : '#a78bfa',
                      }}
                    />
                    <span>
                      {tierCaps.a30Specialists
                        ? trinityStatus.a30.label
                        : trinityStatus.a30.state === 'local'
                          ? 'Local Search Live'
                          : 'AitherSearch Ready'}
                    </span>
                  </button>
                  {tierCaps.openCopilot && (
                    <button
                      type="button"
                      data-homeos-trinity-opencopilot="true"
                      onClick={() => setAskMode('opencopilot')}
                      title={trinityStatus.opencopilot.detail}
                      className={`inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-sky-400/40 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]" />
                      <span>openCopilot</span>
                    </button>
                  )}
                  {tierCaps.allUnlocked && (
                    <span
                      data-homeos-all-unlocked="true"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#34d399]/35 bg-[#34d399]/10 px-2.5 py-0.5 text-[#a7f3d0]"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" />
                      <span>All Unlocked</span>
                    </span>
                  )}
                </div>
              </div>

              {effectiveAskMode === 'a30' && tierCaps.a30Specialists && (
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="a30.sh Specialists"
                  data-homeos-a30-specialists="true"
                >
                  <button
                    type="button"
                    aria-pressed={specialist === 'auto'}
                    onClick={() => setSpecialist('auto')}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${FOCUS_RING} ${
                      specialist === 'auto'
                        ? 'border-white/[0.20] bg-white/[0.10] text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-white/[0.07] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    Auto Route
                  </button>
                  {A30_SPECIALISTS.map((sp) => {
                    const active = specialist === sp.id
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSpecialist(sp.id)}
                        title={`${sp.name} — ${sp.domain}`}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${FOCUS_RING} ${
                          active
                            ? 'border-white/[0.22] bg-white/[0.10] text-[var(--dg-fg,#f1f5f9)]'
                            : 'border-white/[0.07] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: sp.accent }} />
                        <span>{sp.name}</span>
                        <span className="hidden text-[10px] text-[#7b8ba1] sm:inline">· {sp.role}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              {effectiveAskMode === 'opencopilot' && tierCaps.openCopilot && (
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="openCopilot lanes"
                  data-homeos-opencopilot-lanes="true"
                >
                  {OPENCOPILOT_LANES.map((lane) => {
                    const active = copilotLane === lane.id
                    return (
                      <button
                        key={lane.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCopilotLane(lane.id)}
                        title={lane.summary}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${FOCUS_RING} ${
                          active
                            ? 'border-sky-400/45 bg-sky-500/15 text-sky-100'
                            : 'border-white/[0.07] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                        }`}
                      >
                        <span>{lane.label}</span>
                        <span className="text-[10px] text-[#7b8ba1]">· {lane.costHint}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Intent-First Search / Ask Bar */}
            <form
              onSubmit={(e) => void runAskOrSearch(e)}
              className="group relative flex items-center gap-2 rounded-2xl border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)]/95 p-1.5 pl-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_48px_rgba(0,0,0,0.45)] transition-[border-color,box-shadow] duration-150 focus-within:border-[#f5a642]/55 focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_3px_rgba(245,166,66,0.14),0_20px_54px_rgba(0,0,0,0.55)]"
            >
              <Search className="h-4 w-4 shrink-0 text-[#f5a642]/80" aria-hidden="true" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Ask openAW or search the live web"
                placeholder={
                  effectiveAskMode === 'opencopilot' && tierCaps.openCopilot
                    ? 'Ask openCopilot to review a diff, plan a refactor, or verify a PR…'
                    : effectiveAskMode === 'a30'
                      ? tierCaps.a30Specialists
                        ? specialist === 'auto'
                          ? 'Ask local AitherSearch or route to Plutus, Themis, Lyra, Hera, Vera…'
                          : `Ask ${getA30SpecialistMeta(specialist).name} (${getA30SpecialistMeta(specialist).role})…`
                        : 'Search with local AitherSearch for calm cited answers…'
                      : 'Ask anything or search the live web…'
                }
                className="min-w-0 flex-1 bg-transparent py-2 text-[13px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] focus:outline-none"
              />
              {query && !searching && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {!query && !searching && (
                <kbd className="hidden rounded-md border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#7b8ba1] sm:inline">
                  /
                </kbd>
              )}
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl bg-[#f5a642] px-4 py-2 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] disabled:opacity-45 motion-reduce:transition-none ${FOCUS_RING}`}
              >
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{searching ? 'Searching…' : 'Ask'}</span>
              </button>
            </form>

            {/* Smooth Loading Skeleton while searching */}
            {searching && (
              <div
                data-homeos-loading-skeleton="true"
                role="status"
                aria-live="polite"
                className="space-y-3 rounded-2xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/90 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#f5a642]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Searching openAW &amp; live web for &ldquo;{activeQuery}&rdquo;…</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearSearch}
                    className={`rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    Cancel
                  </button>
                </div>
                <div className="space-y-2 pt-1">
                  <div className="h-3 w-11/12 animate-pulse rounded-md bg-white/[0.07]" />
                  <div className="h-3 w-4/5 animate-pulse rounded-md bg-white/[0.05]" />
                  <div className="h-3 w-2/3 animate-pulse rounded-md bg-white/[0.04]" />
                </div>
              </div>
            )}

            {/* Calm Error State with Retry */}
            {searchError && !searching && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f5a642]/30 bg-[#f5a642]/[0.08] px-4 py-3 text-xs text-[#fde68a]"
              >
                <span>{searchError}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void executeAskOrSearch(activeQuery || query)}
                    className={`rounded-lg border border-[#f5a642]/40 bg-[#f5a642]/15 px-2.5 py-1 text-[11px] font-medium text-[#fef3c7] hover:bg-[#f5a642]/25 ${FOCUS_RING}`}
                  >
                    Try again
                  </button>
                  <button
                    type="button"
                    onClick={clearSearch}
                    className={`rounded-lg px-2 py-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Synthesized openAW Answer Card */}
            {answer && !searching && (
              <article className="rounded-2xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_44px_rgba(0,0,0,0.38)]">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#f5a642]" />
                    <span className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-[#f5a642]">
                      {answerModel || 'openAW Answer'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {effectiveAskMode !== 'a30' && activeQuery && (
                      <button
                        type="button"
                        onClick={() => void executeAskOrSearch(activeQuery, { mode: 'a30' })}
                        className={`inline-flex items-center gap-1 rounded-lg border border-[#a78bfa]/35 bg-[#a78bfa]/12 px-2 py-1 text-[11px] font-medium text-[#ddd6fe] transition hover:border-[#a78bfa]/55 hover:bg-[#a78bfa]/20 ${FOCUS_RING}`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{tierCaps.a30Specialists ? 'Ask a30.sh' : 'AitherSearch'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={copyAnswerText}
                      className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      {copiedAnswer ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedAnswer ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearSearch}
                      className={`rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      New search
                    </button>
                  </div>
                </div>
                <div className="whitespace-pre-wrap text-[13px] leading-[1.65] text-[var(--dg-fg,#f1f5f9)]">
                  {answer}
                </div>
              </article>
            )}

            {/* Cited Results */}
            {results.length > 0 && !searching && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                    Sources ({results.length})
                  </span>
                </div>
                <div className="grid gap-2">
                  {results.map((r, idx) => {
                    const domain = formatOpenawSourceHost(r.url) || r.source || ''
                    return (
                      <div
                        key={`${r.url}_${idx}`}
                        className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/85 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-[border-color,background-color] duration-150 hover:border-white/[0.18] hover:bg-[var(--dg-bg-elevated,#141824)]/80"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                              {r.title}
                            </div>
                            {domain && (
                              <div className="mt-0.5 truncate font-mono text-[10.5px] text-[#f5a642]/85">
                                {domain}
                              </div>
                            )}
                          </div>
                          {r.url && onOpenBrowser && (
                            <button
                              type="button"
                              onClick={() => onOpenBrowser(r.url)}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:border-[#f5a642]/45 hover:bg-[#f5a642]/12 ${FOCUS_RING}`}
                            >
                              <span>Open</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        {r.snippet && (
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                            {r.snippet}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Uncluttered Quick-Prompt Chips & Quick-Launch Tiles */}
            {isIdleWelcome && (
              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => void executeAskOrSearch(qp.prompt)}
                      className={`rounded-full border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/80 px-3 py-1.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-[border-color,background-color,color] duration-150 hover:border-[#f5a642]/45 hover:bg-[#f5a642]/10 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => void executeAskOrSearch('What shipped in open-weights AI today?')}
                    className={`group rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/85 p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[border-color,background-color,transform] duration-150 hover:border-[#f5a642]/45 hover:bg-[var(--dg-bg-elevated,#141824)]/80 active:scale-[0.99] ${FOCUS_RING}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#f5a642]/30 bg-[#f5a642]/12 text-[#f5a642]">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7b8ba1] transition group-hover:text-[#f5a642]" />
                    </div>
                    <div className="mt-3 text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      Live Web Briefing
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Cited answers from openAW search
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('apps')}
                    className={`group rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/85 p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[border-color,background-color,transform] duration-150 hover:border-[#f5a642]/45 hover:bg-[var(--dg-bg-elevated,#141824)]/80 active:scale-[0.99] ${FOCUS_RING}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/12 text-sky-300">
                        <LayoutGrid className="h-4 w-4" />
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7b8ba1] transition group-hover:text-sky-300" />
                    </div>
                    <div className="mt-3 text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      openAW Apps
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                      {tierStoreApps.length} apps · AitherOne &amp; Store
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => (onOpenFiles ? onOpenFiles() : setTab('notes'))}
                    className={`group rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/85 p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[border-color,background-color,transform] duration-150 hover:border-[#f5a642]/45 hover:bg-[var(--dg-bg-elevated,#141824)]/80 active:scale-[0.99] ${FOCUS_RING}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-400/30 bg-violet-500/12 text-violet-300">
                        <StickyNote className="h-4 w-4" />
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7b8ba1] transition group-hover:text-violet-300" />
                    </div>
                    <div className="mt-3 text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      Files &amp; Notes
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                      {notes.length > 0 ? `${notes.length} local note${notes.length === 1 ? '' : 's'} saved` : 'Private local workspace'}
                    </div>
                  </button>
                </div>

                {/* Inline openAW Workspace Quick-Launch Row (opens right inside the OS) */}
                <div className="rounded-xl border border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)]/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                      openAW Workspace Quick-Launch
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('apps')}
                      className={`text-[11px] font-medium text-[#f5a642] hover:underline ${FOCUS_RING} rounded`}
                    >
                      Browse all {tierStoreApps.length} apps →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {quickLaunchApps.map((app) => (
                      <button
                        key={app.slug}
                        type="button"
                        onClick={() => launchInOsApp(app.launchUrl)}
                        className={`flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[var(--dg-bg-deep,#07080b)]/75 px-2.5 py-2 text-left transition hover:border-[#f5a642]/40 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.10] bg-white/[0.05] font-mono text-[10px] font-semibold text-[#f5a642]">
                          {app.icon}
                        </span>
                        <span className="min-w-0 truncate text-xs font-medium text-[var(--dg-fg,#f1f5f9)]">
                          {app.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'apps' && (
          <div className="mx-auto max-w-3xl space-y-4" data-homeos-apps-tab="true">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                    openAW Workspace &amp; App Store
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                      storeLive
                        ? 'border-[#34d399]/35 bg-[#34d399]/12 text-[#34d399]'
                        : 'border-white/[0.10] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)]'
                    }`}
                  >
                    {storeLive ? 'Synced' : 'Catalog Ready'}
                  </span>
                </div>
                <p className="text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                  Install apps to s/{activeSlug} or launch them directly inside your OS window
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7b8ba1]" />
                <input
                  value={storeQuery}
                  onChange={(e) => setStoreQuery(e.target.value)}
                  aria-label="Search openAW apps"
                  placeholder="Search apps…"
                  className={`w-48 rounded-lg border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] py-1.5 pl-8 pr-3 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
                />
              </div>
            </div>

            {storeToast && (
              <div
                role="status"
                className="flex items-center gap-1.5 rounded-xl border border-[#34d399]/35 bg-[#34d399]/10 px-3.5 py-2 text-xs text-[#a7f3d0]"
              >
                <Check className="h-3.5 w-3.5 text-[#34d399]" />
                <span>{storeToast}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {storeCategories.map((cat) => {
                const active = storeCategory === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStoreCategory(cat)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${FOCUS_RING} ${
                      active
                        ? 'border-[#f5a642]/45 bg-[#f5a642]/14 text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>

            {filteredStoreApps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.12] bg-[var(--dg-bg-surface,#0c0e13)]/70 p-6 text-center text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                No apps match &ldquo;{storeQuery}&rdquo;.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setStoreQuery('')
                    setStoreCategory('All')
                  }}
                  className={`font-medium text-[#f5a642] underline underline-offset-2 ${FOCUS_RING}`}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {filteredStoreApps.slice(0, 16).map((app) => (
                  <div
                    key={app.slug}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-[border-color] duration-150 hover:border-white/[0.16]"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.05] font-mono text-[11px] font-semibold text-[#f5a642]">
                        {app.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                            {app.name}
                          </span>
                          <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {app.category}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                          {app.tagline}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(app.installed) || installingSlug === app.slug}
                        onClick={() => void handleInstallApp(app)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${FOCUS_RING} ${
                          app.installed
                            ? 'border-[#34d399]/35 bg-[#34d399]/12 text-[#34d399]'
                            : 'border-white/[0.10] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)]'
                        }`}
                      >
                        {app.installed ? <Check className="h-3 w-3" /> : <Download className="h-3 w-3" />}
                        <span>{app.installed ? 'Installed' : installingSlug === app.slug ? 'Installing…' : 'Install'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => launchInOsApp(app.launchUrl)}
                        className={`inline-flex items-center gap-1 rounded-lg bg-[#f5a642] px-2.5 py-1 text-[11px] font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 active:scale-[0.98] motion-reduce:transition-none ${FOCUS_RING}`}
                      >
                        <span>Open in OS</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'feed' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                  openAW Commons Feed
                </h2>
                <p className="text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                  Recent updates shared across public spaces
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadFeedAndSpaces()}
                disabled={feedLoading}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-1.5 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:border-white/[0.18] hover:bg-[var(--dg-bg-elevated,#141824)] disabled:opacity-50 ${FOCUS_RING}`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${feedLoading ? 'animate-spin text-[#f5a642]' : ''}`} />
                <span>{feedLoading ? 'Refreshing…' : 'Refresh'}</span>
              </button>
            </div>

            {feedLoading && feed.length === 0 ? (
              <div className="space-y-2.5" role="status" aria-live="polite">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="space-y-2 rounded-xl border border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)]/85 p-4"
                  >
                    <div className="h-3.5 w-2/5 animate-pulse rounded bg-white/[0.08]" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.05]" />
                  </div>
                ))}
              </div>
            ) : feed.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[var(--dg-bg-surface,#0c0e13)]/70 p-8 text-center">
                <Sparkles className="mx-auto h-6 w-6 text-[#f5a642]/75" />
                <div className="mt-2.5 text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  Quiet feed right now
                </div>
                <p className="mx-auto mt-1 max-w-md text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                  No public posts are cached yet. Refresh to check openAW Commons, or start with a live web question.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadFeedAndSpaces()}
                    className={`rounded-lg border border-white/[0.10] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.10] ${FOCUS_RING}`}
                  >
                    Refresh feed
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('ask')}
                    className={`rounded-lg bg-[#f5a642] px-3 py-1.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${FOCUS_RING}`}
                  >
                    Ask openAW
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {feed.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-[border-color] duration-150 hover:border-white/[0.16]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{post.title}</h3>
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                        @{post.author}
                        {post.space ? ` · s/${post.space}` : ''}
                      </span>
                    </div>
                    {post.body && (
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                        {post.body}
                      </p>
                    )}
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void executeAskOrSearch(`Summarize and discuss: ${post.title}`)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#f5a642] hover:bg-[#f5a642]/12 ${FOCUS_RING}`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>Ask about this</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'spaces' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                  openAW Spaces
                </h2>
                <p className="text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                  Choose your active space for messaging and shared context
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7b8ba1]" />
                <input
                  value={spaceQuery}
                  onChange={(e) => setSpaceQuery(e.target.value)}
                  placeholder="Filter spaces…"
                  aria-label="Filter spaces"
                  className={`w-48 rounded-lg border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] py-1.5 pl-8 pr-3 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
                />
              </div>
            </div>

            {spaceNotice && (
              <div
                role="status"
                className="flex items-center justify-between rounded-xl border border-[#34d399]/35 bg-[#34d399]/10 px-3.5 py-2 text-xs text-[#a7f3d0]"
              >
                <span className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" />
                  <span>{spaceNotice}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setTab('messages')}
                  className={`rounded-md bg-[#34d399]/20 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#34d399]/30 ${FOCUS_RING}`}
                >
                  Open Messages
                </button>
              </div>
            )}

            {availableSpaces.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.12] bg-[var(--dg-bg-surface,#0c0e13)]/70 p-6 text-center text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                No spaces match &ldquo;{spaceQuery}&rdquo;.{' '}
                <button
                  type="button"
                  onClick={() => setSpaceQuery('')}
                  className={`font-medium text-[#f5a642] underline underline-offset-2 ${FOCUS_RING}`}
                >
                  Clear filter
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {availableSpaces.map((sp) => {
                  const selected = sp.slug === activeSlug
                  return (
                    <button
                      key={sp.slug}
                      type="button"
                      onClick={() => {
                        setActiveSlug(sp.slug)
                        setOpenawContext({ slug: sp.slug })
                        setSpaceNotice(`Switched active space to s/${sp.slug}`)
                      }}
                      className={`flex flex-col items-start rounded-xl border p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[border-color,background-color] duration-150 ${FOCUS_RING} ${
                        selected
                          ? 'border-[#f5a642]/50 bg-[#f5a642]/10'
                          : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/90 hover:border-white/[0.18] hover:bg-[var(--dg-bg-elevated,#141824)]/80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                          <Users className="h-3.5 w-3.5 text-[#f5a642]" />
                          <span>{sp.name}</span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                            selected
                              ? 'border border-[#f5a642]/45 bg-[#f5a642]/20 text-[#fde68a]'
                              : 'border border-white/[0.08] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)]'
                          }`}
                        >
                          {selected ? 'Active' : `s/${sp.slug}`}
                        </span>
                      </div>
                      {sp.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                          {sp.description}
                        </p>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'messages' && (
          <div className="mx-auto flex max-w-3xl flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                  Messages
                </h2>
                <p className="text-xs text-[var(--dg-fg-dim,#94a3b8)]">Space · s/{activeSlug}</p>
              </div>
              <button
                type="button"
                onClick={() => setTab('spaces')}
                className={`rounded-lg border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] px-2.5 py-1 text-xs text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
              >
                Switch space
              </button>
            </div>

            <div className="max-h-[46vh] space-y-2 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border px-3.5 py-2.5 ${
                    m.sender === 'You'
                      ? 'border-[#f5a642]/25 bg-[#f5a642]/[0.07]'
                      : 'border-white/[0.07] bg-white/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10.5px]">
                    <span className={m.sender === 'You' ? 'font-medium text-[#f5a642]' : 'text-sky-300'}>
                      {m.sender}
                    </span>
                    <span className="text-[#7b8ba1]">{m.at}</span>
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-[var(--dg-fg,#f1f5f9)]">{m.text}</div>
                </div>
              ))}
              <div ref={msgEndRef} />
            </div>

            <form onSubmit={(e) => void sendRoomMessage(e)} className="flex items-center gap-2">
              <input
                value={msgDraft}
                onChange={(e) => setMsgDraft(e.target.value)}
                aria-label={`Message space ${activeSlug}`}
                placeholder={`Write a message to s/${activeSlug}…`}
                className={`flex-1 rounded-xl border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3.5 py-2.5 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
              />
              <button
                type="submit"
                disabled={!msgDraft.trim() || sendingMsg}
                className={`flex items-center gap-1.5 rounded-xl bg-[#f5a642] px-4 py-2.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] disabled:opacity-45 motion-reduce:transition-none ${FOCUS_RING}`}
              >
                {sendingMsg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>Send</span>
              </button>
            </form>
          </div>
        )}

        {tab === 'notes' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                  Personal Notes
                </h2>
                <p className="text-xs text-[var(--dg-fg-dim,#94a3b8)]">
                  Stored privately on this device
                </p>
              </div>
              <div className="flex items-center gap-2">
                {noteSavedToast && (
                  <span
                    role="status"
                    data-homeos-note-saved="true"
                    className="inline-flex items-center gap-1 rounded-full border border-[#34d399]/35 bg-[#34d399]/12 px-2.5 py-1 font-mono text-[10.5px] text-[#34d399]"
                  >
                    <Check className="h-3 w-3" />
                    <span>{noteSavedToast}</span>
                  </span>
                )}
                {onOpenFiles && (
                  <button
                    type="button"
                    onClick={onOpenFiles}
                    className={`flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-1.5 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:border-[#f5a642]/45 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-[#f5a642]" />
                    <span>Open Files Window</span>
                  </button>
                )}
              </div>
            </div>

            {deletedNote && (
              <div
                role="status"
                className="flex items-center justify-between rounded-xl border border-white/[0.10] bg-[var(--dg-bg-elevated,#141824)] px-3.5 py-2 text-xs text-[var(--dg-fg,#f1f5f9)]"
              >
                <span>Deleted &ldquo;{deletedNote.title}&rdquo;</span>
                <button
                  type="button"
                  onClick={undoDeleteNote}
                  className={`rounded-md bg-[#f5a642]/18 px-2.5 py-1 text-[11px] font-semibold text-[#f5a642] hover:bg-[#f5a642]/28 ${FOCUS_RING}`}
                >
                  Undo
                </button>
              </div>
            )}

            <form
              onSubmit={saveNote}
              className="space-y-2.5 rounded-2xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
            >
              <input
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                aria-label="Note title"
                placeholder="Note title…"
                className={`w-full rounded-lg border border-white/[0.09] bg-[var(--dg-bg-deep,#07080b)]/75 px-3 py-2 text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
              />
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault()
                    saveNote()
                  }
                }}
                rows={3}
                aria-label="Note content"
                placeholder="Capture a thought, checklist, or private reminder… (Ctrl+Enter to save)"
                className={`w-full resize-none rounded-lg border border-white/[0.09] bg-[var(--dg-bg-deep,#07080b)]/75 px-3 py-2 text-xs leading-relaxed text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] text-[#7b8ba1]">
                  {editingNoteId ? 'Editing note' : 'Saved automatically to local storage'}
                </span>
                <div className="flex items-center gap-1.5">
                  {editingNoteId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null)
                        setNoteTitle('')
                        setNoteBody('')
                      }}
                      className={`rounded-lg border border-white/[0.10] px-3 py-1.5 text-xs text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!noteTitle.trim() && !noteBody.trim()}
                    className={`inline-flex items-center gap-1 rounded-lg bg-[#f5a642] px-3.5 py-1.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] disabled:opacity-45 motion-reduce:transition-none ${FOCUS_RING}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{editingNoteId ? 'Update Note' : 'Save Note'}</span>
                  </button>
                </div>
              </div>
            </form>

            {notes.length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7b8ba1]" />
                <input
                  value={noteFilter}
                  onChange={(e) => setNoteFilter(e.target.value)}
                  aria-label="Filter personal notes"
                  placeholder={`Search ${notes.length} note${notes.length === 1 ? '' : 's'}…`}
                  className={`w-full rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/85 py-2 pl-9 pr-3 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
                />
              </div>
            )}

            {filteredNotes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[var(--dg-bg-surface,#0c0e13)]/65 p-7 text-center">
                <StickyNote className="mx-auto h-5 w-5 text-[#f5a642]/75" />
                <div className="mt-2 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  {notes.length === 0 ? 'No notes yet' : 'No matching notes'}
                </div>
                <p className="mt-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {notes.length === 0
                    ? 'Jot down a quick note above — everything stays private on your device.'
                    : 'Try a different search keyword or clear your filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredNotes.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-[border-color,background-color] duration-150 ${
                      editingNoteId === n.id
                        ? 'border-[#f5a642]/50 bg-[#f5a642]/[0.07]'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]/90 hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => startEditNote(n)}
                        className={`min-w-0 flex-1 text-left ${FOCUS_RING} rounded`}
                      >
                        <div className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{n.title}</div>
                        {n.body && (
                          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                            {n.body}
                          </p>
                        )}
                      </button>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#7b8ba1]">{n.updatedAt}</span>
                        <button
                          type="button"
                          onClick={() => deleteNote(n)}
                          aria-label={`Delete note ${n.title}`}
                          className={`rounded-lg p-1 text-[#7b8ba1] transition hover:bg-rose-500/15 hover:text-rose-300 ${FOCUS_RING}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export const HomeOsOpenAwSurface = memo(HomeOsOpenAwSurfaceImpl)
export default HomeOsOpenAwSurface
