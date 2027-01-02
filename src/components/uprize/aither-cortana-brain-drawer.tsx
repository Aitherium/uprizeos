'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AITHER TWO-TIER BRAIN & LOCAL INTELLIGENCE DRAWER (Apache-2.0)

   Unified 5-tab Local Intelligence Hub inside UprizeOS:
     • Memory (AitherNexus + scoped agent memory): Personal | Company | Both
       fused search, provenance chips, and fail-closed two-step promotion
     • Web Search: local sovereign AitherSearch web retrieval
     • Deep Research: async cited reports + 1-click "Save → Personal / Company"
       (Decision-Card gated for Company scope)
     • Code Graph: live local code knowledge graph query + readable stats
     • Browse: clean local headless page extraction via Obscura
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { registerGestureDismissHandler } from '../../lib/uprize-gestures'
import {
  prefersReducedMotion,
  scheduleVisibilityAwareInterval,
  type VisibilityIntervalHandle,
} from '@/lib/perf-budget'
import {
  A30_SPECIALISTS,
  OPENCOPILOT_LANES,
  askAitherSearchOrA30,
  dispatchOpenCopilotTask,
  getA30SpecialistMeta,
  getTierCapabilities,
  inferA30Specialist,
  type A30SpecialistId,
  type OpenCopilotLaneId,
  type SovereignOsTierId,
  type TrinityAnswerResult,
} from '@/lib/sovereign-trinity'
import {
  ArrowDown,
  BookOpen,
  Building2,
  CheckCircle2,
  Code2,
  Compass,
  CornerDownLeft,
  ExternalLink,
  GitBranch,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react'
import {
  awmRecall,
  browseUrl,
  confirmBrainPromotion,
  getBrainStatus,
  getCodeGraphStats,
  getDeepResearchStatus,
  hitText,
  isPlatformBridgeAvailable,
  LOCAL_HOST_REQUIRED,
  queryCodeGraph,
  requestBrainPromotion,
  saveResearchToBrain,
  searchBrain,
  searchWeb,
  startDeepResearch,
  type BrainHit,
  type BrainScope,
  type BrainStatus,
  type PromoteResponse,
  type ResearchJob,
  type WebSearchResult,
} from './platform-bridge'

export const AITHER_BRAIN_DRAWER_MARKER = 'uprize-aither-two-tier-brain-v2'

export type BrainDrawerTab = 'memory' | 'search' | 'research' | 'graph' | 'browse'
export type BrainEngineMode = 'aither_local' | 'opencopilot' | 'a30'
type ScopeMode = 'personal' | 'company' | 'both'

export const BRAIN_ENGINE_OPTIONS: readonly {
  id: BrainEngineMode
  label: string
  hint: string
}[] = [
  { id: 'aither_local', label: 'Aither Local', hint: 'Local Brain memory, search, research & code graph' },
  { id: 'opencopilot', label: 'openCopilot', hint: 'Sovereign Fusion & BYOK coding and PR verification' },
  { id: 'a30', label: 'a30.sh A2A', hint: 'Local AitherSearch + 5-specialist cited synthesis' },
] as const

/** Returns the tier-filtered engine list for AitherBrainDrawer (HearthOS -> AitherOS -> UprizeOS -> Fairies). */
export function getBrainEnginesForTier(
  tier?: string | null,
): Array<{ id: BrainEngineMode; label: string; hint: string }> {
  const caps = getTierCapabilities(tier, 'uprizeos')
  const list: Array<{ id: BrainEngineMode; label: string; hint: string }> = [
    { id: 'aither_local', label: 'Aither Local', hint: 'Local Brain memory, search, research & browse' },
  ]
  if (caps.openCopilot) {
    list.push({
      id: 'opencopilot',
      label: 'openCopilot',
      hint: 'Sovereign Fusion & BYOK coding and PR verification',
    })
  }
  if (caps.a30Specialists) {
    list.push({
      id: 'a30',
      label: 'a30.sh A2A',
      hint: 'Local AitherSearch + 5-specialist cited synthesis',
    })
  } else if (caps.aitherSearch) {
    list.push({
      id: 'a30',
      label: 'AitherSearch',
      hint: 'Calm local-first cited web search answers',
    })
  }
  return list
}

const DRAWER_TABS: readonly { id: BrainDrawerTab; label: string }[] = [
  { id: 'memory', label: 'Memory' },
  { id: 'search', label: 'Web Search' },
  { id: 'research', label: 'Deep Research' },
  { id: 'graph', label: 'Code Graph' },
  { id: 'browse', label: 'Browse' },
]

const SCOPE_PILLS: readonly { id: ScopeMode; label: string }[] = [
  { id: 'personal', label: 'Personal' },
  { id: 'company', label: 'Company' },
  { id: 'both', label: 'Both' },
]

const TAB_SUGGESTIONS: Record<BrainDrawerTab, readonly string[]> = {
  memory: ['architecture decisions', 'deployment checklist', 'team preferences'],
  search: ['WebGPU spatial UI benchmarks', 'A2UI v0.9 specification', 'local LLM quantization'],
  research: ['Compare local sovereign model routing strategies', 'Evaluate zero-trust mesh patterns'],
  graph: ['SpatialCopilotDrawer', 'parseShellCommand', 'A2uiBlock'],
  browse: ['https://aitherium.com'],
}

const SCOPE_STORAGE_KEY = 'uprizeos:brain-scope:v1'

export function scopesForMode(mode: ScopeMode): BrainScope[] {
  if (mode === 'both') return ['personal', 'company']
  return [mode]
}

/** Converts arbitrary code-graph stats payloads into crisp human-readable metric pairs. */
export function formatCodeGraphMetrics(stats: Record<string, unknown> | null): Array<{ label: string; value: string }> {
  if (!stats || typeof stats !== 'object') return []
  const out: Array<{ label: string; value: string }> = []
  for (const [k, v] of Object.entries(stats)) {
    if (k === 'ok' || k === 'source' || v === null || v === undefined || typeof v === 'object') continue
    const label = k.replace(/[_-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
    out.push({ label, value: typeof v === 'number' ? v.toLocaleString() : String(v) })
    if (out.length >= 6) break
  }
  return out
}

interface PendingPromotion {
  kind: 'memory' | 'research'
  memoryId: string
  title: string
  token?: string
  decisionId?: string
  preview?: Record<string, unknown>
  reportMd?: string
  citations?: Array<{ title?: string; url?: string; snippet?: string }>
}

export interface AitherBrainDrawerProps {
  open: boolean
  accentHex: string
  tier?: SovereignOsTierId | string
  osPreset?: string
  initialTab?: BrainDrawerTab
  initialEngine?: BrainEngineMode
  initialOpenCopilotLane?: OpenCopilotLaneId
  initialA30Specialist?: A30SpecialistId
  onOpenChange: (open: boolean) => void
  onOpenInWorkspace?: (prompt: string) => void
}

export const AitherBrainDrawer = memo(function AitherBrainDrawer({
  open,
  accentHex,
  tier,
  osPreset,
  initialTab = 'memory',
  initialEngine = 'aither_local',
  initialOpenCopilotLane = 'sovereign',
  initialA30Specialist = 'auto',
  onOpenChange,
  onOpenInWorkspace,
}: AitherBrainDrawerProps) {
  const explicitTier = tier ?? osPreset
  const [docOsTier, setDocOsTier] = useState<string | undefined>(() => {
    if (explicitTier || typeof document === 'undefined') return undefined
    return document.documentElement?.dataset?.osTier || document.documentElement?.getAttribute?.('data-os-tier') || undefined
  })
  useEffect(() => {
    if (explicitTier || typeof document === 'undefined') return
    const sync = () =>
      setDocOsTier(
        document.documentElement?.dataset?.osTier ||
          document.documentElement?.getAttribute?.('data-os-tier') ||
          undefined,
      )
    sync()
    if (typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(sync)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-os-tier'] })
    return () => obs.disconnect()
  }, [explicitTier])
  const tierCaps = useMemo(
    () => getTierCapabilities(explicitTier ?? docOsTier, 'uprizeos'),
    [explicitTier, docOsTier],
  )
  const engineOptions = useMemo(() => getBrainEnginesForTier(tierCaps.id), [tierCaps.id])
  const visibleTabs = useMemo(
    () => (tierCaps.openCopilot ? DRAWER_TABS : DRAWER_TABS.filter((t) => t.id !== 'graph')),
    [tierCaps.openCopilot],
  )
  const [tab, setTab] = useState<BrainDrawerTab>(() =>
    initialTab === 'graph' && !tierCaps.openCopilot ? 'memory' : initialTab,
  )
  const effectiveTab: BrainDrawerTab =
    tab === 'graph' && !tierCaps.openCopilot ? 'memory' : tab
  const [engine, setEngine] = useState<BrainEngineMode>(() =>
    initialEngine === 'opencopilot' && !tierCaps.openCopilot ? 'aither_local' : initialEngine,
  )
  const [copilotLane, setCopilotLane] = useState<OpenCopilotLaneId>(initialOpenCopilotLane)
  const [a30Specialist, setA30Specialist] = useState<A30SpecialistId>(initialA30Specialist)
  const [trinityResult, setTrinityResult] = useState<TrinityAnswerResult | null>(null)
  const effectiveEngine: BrainEngineMode =
    engine === 'opencopilot' && !tierCaps.openCopilot ? 'aither_local' : engine
  const [mode, setMode] = useState<ScopeMode>(() => {
    if (typeof window === 'undefined') return 'personal'
    const raw = window.localStorage.getItem(SCOPE_STORAGE_KEY)
    return raw === 'company' || raw === 'both' ? raw : 'personal'
  })
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<BrainStatus | null>(null)
  const [hits, setHits] = useState<BrainHit[]>([])
  const [awmItems, setAwmItems] = useState<Array<Record<string, unknown>>>([])
  const [webHits, setWebHits] = useState<WebSearchResult[]>([])
  const [webSource, setWebSource] = useState('')
  const [researchDepth, setResearchDepth] = useState<'standard' | 'deep'>('standard')
  const [researchJob, setResearchJob] = useState<ResearchJob | null>(null)
  const [graphStats, setGraphStats] = useState<Record<string, unknown> | null>(null)
  const [graphHits, setGraphHits] = useState<Array<Record<string, unknown>>>([])
  const [browseTarget, setBrowseTarget] = useState('https://aitherium.com')
  const [browseResult, setBrowseResult] = useState<{ title?: string; engine?: string; text?: string; url?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [searched, setSearched] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null)
  const [pending, setPending] = useState<PendingPromotion | null>(null)
  const [promoting, setPromoting] = useState(false)
  const [withDecision, setWithDecision] = useState(true)
  const [showJumpBottom, setShowJumpBottom] = useState(false)
  const pollRef = useRef<VisibilityIntervalHandle | null>(null)
  const drawerRef = useRef<HTMLElement | null>(null)
  const queryRef = useRef<HTMLTextAreaElement | null>(null)
  const browseRef = useRef<HTMLInputElement | null>(null)
  const bodyScrollRef = useRef<HTMLDivElement | null>(null)
  const autoScrollRef = useRef(true)
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive

  useEffect(() => {
    setTab(initialTab === 'graph' && !tierCaps.openCopilot ? 'memory' : initialTab)
  }, [initialTab, tierCaps.openCopilot])

  const refreshStatus = useCallback(async () => {
    const r = await getBrainStatus()
    setStatus(r.ok ? r.data : null)
    if (r.offline) {
      setBridgeLive(false)
      setNotice(null)
    } else if (r.ok) {
      setBridgeLive(true)
      setNotice(null)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      if (pollRef.current) {
        pollRef.current.stop()
        pollRef.current = null
      }
      return
    }
    void refreshStatus()
    if (effectiveTab === 'graph' && bridge && !graphStats) {
      void getCodeGraphStats().then((r) => {
        if (r.ok) setGraphStats((r.data.stats as Record<string, unknown>) || (r.data as unknown as Record<string, unknown>))
      })
    }
  }, [open, effectiveTab, bridge, graphStats, refreshStatus])

  // Auto-focus active composer input cleanly when drawer opens or switches tabs
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      if (effectiveTab === 'browse') browseRef.current?.focus({ preventScroll: true })
      else queryRef.current?.focus({ preventScroll: true })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [open, effectiveTab])

  // Auto-grow multiline composer smoothly up to 108px
  useEffect(() => {
    const el = queryRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(108, Math.max(32, el.scrollHeight))}px`
  }, [query, effectiveTab])

  // Single-Esc dismissal (closes pending confirmation card first if open, else closes Brain Drawer)
  useEffect(() => {
    if (!open) return
    const onEscapeCapture = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const target = e.target as HTMLElement | null
      const insideDrawer = Boolean(target && drawerRef.current?.contains(target))
      const tag = target?.tagName
      const inExternalInput = !insideDrawer && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')
      if (inExternalInput) return
      e.preventDefault()
      e.stopPropagation()
      if (pending) {
        setPending(null)
        return
      }
      if (insideDrawer && target && typeof target.blur === 'function') {
        target.blur()
      }
      onOpenChange(false)
    }
    window.addEventListener('keydown', onEscapeCapture, true)
    const unregisterGesture = pending
      ? registerGestureDismissHandler('brain-drawer:pending-confirm', 88, () => {
          setPending(null)
          return true
        })
      : null
    return () => {
      window.removeEventListener('keydown', onEscapeCapture, true)
      unregisterGesture?.()
    }
  }, [open, pending, onOpenChange])

  useEffect(() => {
    return () => {
      if (pollRef.current) {
        pollRef.current.stop()
        pollRef.current = null
      }
    }
  }, [])

  // Smart auto-scroll for streaming Deep Research updates without fighting manual scroll
  useEffect(() => {
    if (effectiveTab !== 'research' || !researchJob) return
    const el = bodyScrollRef.current
    if (!el) return
    if (autoScrollRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
      setShowJumpBottom(false)
    } else {
      setShowJumpBottom(true)
    }
  }, [effectiveTab, researchJob?.report_md, researchJob?.summary, researchJob?.status])

  const handleBodyScroll = () => {
    const el = bodyScrollRef.current
    if (!el) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight <= 48
    autoScrollRef.current = near
    if (near) setShowJumpBottom(false)
  }

  const changeMode = (next: ScopeMode) => {
    setMode(next)
    try {
      window.localStorage.setItem(SCOPE_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const runMemorySearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const [r, a] = await Promise.all([searchBrain(q, scopesForMode(mode)), awmRecall(q, '', 6)])
    setBusy(false)
    setSearched(true)
    setHits(Array.isArray(r.data?.results) ? r.data.results : [])
    setAwmItems(Array.isArray(a.data?.items) ? a.data.items : [])
    if (!r.ok) {
      setNotice({
        tone: r.offline ? 'warn' : 'err',
        text: r.offline
          ? 'Local Aither Brain host is offline — reconnect your desktop host to search private memory.'
          : r.error || 'Memory search could not complete.',
      })
    }
  }

  const runWebSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const r = await searchWeb(q, 8)
    setBusy(false)
    setWebHits(Array.isArray(r.data?.results) ? r.data.results : [])
    setWebSource(String(r.data?.source || 'AitherSearch'))
    if (!r.ok) {
      setNotice({
        tone: r.offline ? 'warn' : 'err',
        text: r.offline
          ? 'Local AitherSearch is offline — start the local desktop host for keyless sovereign web search.'
          : r.error || 'Web search unavailable right now.',
      })
    }
  }

  const runDeepResearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    autoScrollRef.current = true
    const r = await startDeepResearch(q, researchDepth)
    setBusy(false)
    if (!r.ok) {
      setNotice({
        tone: r.offline ? 'warn' : 'err',
        text: r.offline
          ? 'Deep Research requires the local AitherOS desktop host.'
          : r.error || 'Could not start deep research report.',
      })
      return
    }
    const jobId = String(r.data.job_id || r.data.id || '')
    setResearchJob({ ...r.data, job_id: jobId, question: q })
    if (pollRef.current) {
      pollRef.current.stop()
      pollRef.current = null
    }
    if (jobId) {
      pollRef.current = scheduleVisibilityAwareInterval(
        async () => {
          const st = await getDeepResearchStatus(jobId)
          if (!st.ok) return false
          setResearchJob(st.data)
          if (st.data.status === 'completed' || st.data.status === 'failed') {
            pollRef.current?.stop()
            pollRef.current = null
          }
          return true
        },
        {
          intervalMs: 2000,
          hiddenMode: 'pause',
          preventOverlap: true,
          backoffOnError: true,
        },
      )
    }
  }

  const saveReport = async (scope: BrainScope) => {
    if (!researchJob) return
    setPromoting(true)
    const r = await saveResearchToBrain({
      job_id: researchJob.job_id,
      title: researchJob.question || 'Deep Research Report',
      report_md: researchJob.report_md || researchJob.summary || '',
      citations: researchJob.citations,
      scope,
      request_decision: scope === 'company' ? withDecision : false,
    })
    setPromoting(false)
    if (scope === 'company' && r.status === 428 && (r.data.promote_token || r.data.decision_id)) {
      setPending({
        kind: 'research',
        memoryId: String(researchJob.job_id || 'research'),
        title: String(researchJob.question || 'Deep Research Report'),
        token: r.data.promote_token,
        decisionId: r.data.decision_id,
        preview: r.data.preview,
        reportMd: researchJob.report_md || researchJob.summary,
        citations: researchJob.citations,
      })
      return
    }
    setNotice(
      r.ok
        ? { tone: 'ok', text: `Saved report to ${scope === 'company' ? 'Company' : 'Personal'} Brain.` }
        : { tone: 'err', text: `Save failed: ${r.error || `HTTP ${r.status}`}` },
    )
    if (r.ok) void refreshStatus()
  }

  const runGraphQuery = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const r = await queryCodeGraph(q, '', 10)
    setBusy(false)
    const rows = Array.isArray(r.data?.results) ? r.data.results : Array.isArray(r.data?.matches) ? r.data.matches : []
    setGraphHits(rows)
    if (!r.ok) {
      setNotice({
        tone: r.offline ? 'warn' : 'err',
        text: r.offline
          ? 'Code Graph requires the local AitherOS desktop host.'
          : r.error || 'Code graph query failed.',
      })
    }
  }

  const runBrowse = async (overrideUrl?: string) => {
    const u = (overrideUrl ?? browseTarget).trim()
    if (!u) return
    setBusy(true)
    setNotice(null)
    const r = await browseUrl(u, false)
    setBusy(false)
    if (r.ok) setBrowseResult(r.data)
    else {
      setNotice({
        tone: r.offline ? 'warn' : 'err',
        text: r.offline
          ? 'Local headless Browse requires the AitherOS desktop host.'
          : r.error || 'Could not extract page content.',
      })
    }
  }

  const runTrinityQuery = async (
    overrideQuery?: string,
    overrideEngine?: BrainEngineMode,
    overrideSpecialist?: A30SpecialistId,
  ) => {
    const q = (overrideQuery ?? query).trim()
    const targetEngine = overrideEngine ?? effectiveEngine
    if (!q || targetEngine === 'aither_local') return
    if (targetEngine === 'opencopilot' && !tierCaps.openCopilot) return
    if (overrideEngine && overrideEngine !== engine) {
      setEngine(overrideEngine)
    }
    setBusy(true)
    setNotice(null)
    autoScrollRef.current = true
    try {
      const requestedSpec: A30SpecialistId = tierCaps.a30Specialists
        ? overrideSpecialist ?? a30Specialist
        : 'auto'
      const res =
        targetEngine === 'opencopilot'
          ? await dispatchOpenCopilotTask(q, { lane: copilotLane, tier: tierCaps.id })
          : await askAitherSearchOrA30(q, {
              specialist: requestedSpec,
              mode: effectiveTab === 'research' ? 'deep' : 'quick',
              tier: tierCaps.id,
            })
      setTrinityResult(
        !tierCaps.a30Specialists && targetEngine === 'a30'
          ? { ...res, routeLabel: 'AitherSearch', specialistName: undefined }
          : res,
      )
      if (!res.ok) {
        setNotice({
          tone: res.source === 'offline' ? 'warn' : 'err',
          text: res.error || 'Engine did not return a response right now.',
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const runCurrentTabQuery = (override?: string) => {
    if (effectiveEngine !== 'aither_local') {
      void runTrinityQuery(override)
      return
    }
    if (effectiveTab === 'memory') void runMemorySearch(override)
    else if (effectiveTab === 'search') void runWebSearch(override)
    else if (effectiveTab === 'research') void runDeepResearch(override)
    else if (effectiveTab === 'graph') void runGraphQuery(override)
    else if (effectiveTab === 'browse') void runBrowse(override)
  }

  const beginPromote = async (hit: BrainHit) => {
    const memoryId = String(hit.memory_id || hit.id || '')
    if (!memoryId) return
    setPromoting(true)
    const r = await requestBrainPromotion(memoryId, withDecision)
    setPromoting(false)
    const d: PromoteResponse = r.data || {}
    if (r.status === 428 && (d.promote_token || d.decision_id)) {
      setPending({
        kind: 'memory',
        memoryId,
        title: String(hit.title || hitText(hit).slice(0, 60) || memoryId),
        token: d.promote_token,
        decisionId: d.decision_id,
        preview: d.preview,
      })
      return
    }
    setNotice({ tone: 'err', text: `Promotion preview refused: ${r.error || d.error || `HTTP ${r.status}`}` })
  }

  const confirmPromote = async (via: 'token' | 'decision') => {
    if (!pending) return
    setPromoting(true)
    const r =
      pending.kind === 'research'
        ? await saveResearchToBrain({
            job_id: pending.memoryId,
            title: pending.title,
            report_md: pending.reportMd,
            citations: pending.citations,
            scope: 'company',
            ...(via === 'decision' ? { decision_id: pending.decisionId } : { promote_token: pending.token, confirm: true }),
          })
        : await confirmBrainPromotion(
            pending.memoryId,
            via === 'decision' ? { decisionId: pending.decisionId } : { promoteToken: pending.token },
          )
    setPromoting(false)
    if (r.ok) {
      setNotice({ tone: 'ok', text: `Shared “${pending.title}” to the Company Brain.` })
      if (pending.kind === 'memory') {
        setHits((prev) =>
          prev.map((h) => (String(h.memory_id || h.id) === pending.memoryId ? { ...h, scope: 'company', visibility: 'team' } : h)),
        )
      }
      setPending(null)
      void refreshStatus()
      return
    }
    setNotice({ tone: 'err', text: `Promotion refused: ${r.error || `HTTP ${r.status}`}` })
    if (via === 'token') setPending(null)
  }

  const counts = status?.counts || {}
  const graphMetrics = formatCodeGraphMetrics(graphStats)

  return (
    <aside
      ref={drawerRef}
      data-uprize-brain-drawer="true"
      data-brain-tier={tierCaps.id}
      data-state={open ? 'open' : 'closed'}
      aria-label="Aither Two-Tier Brain and Local Intelligence"
      aria-hidden={!open}
      className={`fixed bottom-[calc(var(--awnix-bottom-inset,60px)+14px)] right-3 top-[calc(var(--awnix-top-inset,34px)+10px)] z-[58] flex w-[min(510px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-white/[0.10] bg-[#0c0e13]/95 text-[#f1f5f9] backdrop-blur-md transition-[transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open
          ? 'pointer-events-auto translate-x-0 opacity-100'
          : 'pointer-events-none translate-x-[calc(100%+24px)] opacity-0'
      }`}
      style={{
        visibility: open ? 'visible' : 'hidden',
        contain: 'layout paint',
        boxShadow: open
          ? `inset 0 1px 0 rgba(255,255,255,0.08), 0 28px 72px rgba(0,0,0,0.74), 0 0 0 1px ${accentHex}20`
          : undefined,
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090b10]/96 px-4 py-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300">
            Aither Intelligence
          </div>
          <div className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-[#f1f5f9]">
            {tierCaps.openCopilot
              ? 'Brain · Search · Research · Graph · Browse'
              : 'Brain · Search · Research · Browse'}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
              status?.online
                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${status?.online ? 'bg-emerald-400' : 'bg-amber-400'}`}
            />
            {status?.online ? 'Connected' : 'Local Offline'}
          </span>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            aria-label="Refresh Brain connection status"
            title="Refresh connection"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.08] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close Aither Brain Drawer (Esc)"
            title="Close (Esc)"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.08] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 5-Tab Intelligence Switcher */}
      <div
        role="tablist"
        aria-label="Aither Brain capabilities"
        className="flex gap-1 overflow-x-auto border-b border-white/[0.07] bg-[#07080b]/70 px-3 py-2"
      >
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={effectiveTab === t.id}
            onClick={() => {
              setTab(t.id)
              setNotice(null)
            }}
            className={`shrink-0 rounded-full px-3 py-1 font-mono text-[10.5px] transition-[background-color,border-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              effectiveTab === t.id
                ? 'font-semibold text-slate-950'
                : 'border border-white/[0.09] bg-white/[0.03] text-[#cbd5e1] hover:border-white/[0.18] hover:text-white'
            }`}
            style={effectiveTab === t.id ? { backgroundColor: accentHex } : undefined}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Engine Switcher (tier-progressive: HearthOS -> AitherOS -> UprizeOS -> Fairies) */}
      <div
        data-brain-engine-switcher="true"
        className="shrink-0 space-y-1.5 border-b border-white/[0.07] bg-[#090b10]/85 px-3.5 py-2"
      >
        <div
          role="radiogroup"
          aria-label="Brain intelligence engine"
          className={`grid gap-1 rounded-xl border border-white/[0.09] bg-[#07080b]/90 p-0.5 font-mono text-[10px] ${
            engineOptions.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
          }`}
        >
          {engineOptions.map((opt) => {
            const active = effectiveEngine === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-brain-engine={opt.id}
                title={opt.hint}
                onClick={() => {
                  setEngine(opt.id)
                  setNotice(null)
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 transition-[background-color,color,border-color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                  active
                    ? 'bg-[#141824] font-semibold text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-[#94a3b8] hover:bg-white/[0.04] hover:text-[#f1f5f9]'
                }`}
              >
                {opt.id === 'aither_local' ? (
                  <Sparkles className="h-3 w-3 shrink-0" style={{ color: active ? accentHex : undefined }} />
                ) : opt.id === 'opencopilot' ? (
                  <Code2 className="h-3 w-3 shrink-0" style={{ color: active ? '#38bdf8' : undefined }} />
                ) : (
                  <Compass className="h-3 w-3 shrink-0" style={{ color: active ? '#a78bfa' : undefined }} />
                )}
                <span className="truncate">{opt.label}</span>
              </button>
            )
          })}
        </div>

        {effectiveEngine === 'opencopilot' && tierCaps.openCopilot && (
          <div
            data-brain-lane-picker="true"
            className="flex items-center gap-1 overflow-x-auto pb-0.5 font-mono text-[9.5px]"
          >
            {OPENCOPILOT_LANES.map((ln) => {
              const active = copilotLane === ln.id
              return (
                <button
                  key={ln.id}
                  type="button"
                  aria-pressed={active}
                  data-brain-lane={ln.id}
                  title={`${ln.summary} (${ln.costHint})`}
                  onClick={() => setCopilotLane(ln.id)}
                  className={`shrink-0 rounded-[6px] border px-2 py-0.5 transition-[background-color,border-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    active
                      ? 'border-sky-400/50 bg-sky-500/18 font-semibold text-sky-100'
                      : 'border-white/[0.08] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.16] hover:text-[#f1f5f9]'
                  }`}
                >
                  {ln.label}
                </button>
              )
            })}
          </div>
        )}

        {effectiveEngine === 'a30' && tierCaps.a30Specialists && (
          <div
            data-brain-specialist-picker="true"
            className="flex items-center gap-1 overflow-x-auto pb-0.5 font-mono text-[9.5px]"
          >
            <button
              type="button"
              aria-pressed={a30Specialist === 'auto'}
              data-brain-specialist="auto"
              title="Auto-select best a30.sh specialist"
              onClick={() => setA30Specialist('auto')}
              className={`shrink-0 rounded-[6px] border px-2 py-0.5 transition-[background-color,border-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                a30Specialist === 'auto'
                  ? 'border-violet-400/50 bg-violet-500/18 font-semibold text-violet-100'
                  : 'border-white/[0.08] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.16] hover:text-[#f1f5f9]'
              }`}
            >
              Auto
            </button>
            {A30_SPECIALISTS.map((sp) => {
              const active = a30Specialist === sp.id
              return (
                <button
                  key={sp.id}
                  type="button"
                  aria-pressed={active}
                  data-brain-specialist={sp.id}
                  title={`${sp.name} · ${sp.role} — ${sp.hint}`}
                  onClick={() => setA30Specialist(sp.id)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-[6px] border px-2 py-0.5 transition-[background-color,border-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    active
                      ? 'border-violet-400/50 bg-violet-500/18 font-semibold text-violet-100'
                      : 'border-white/[0.08] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.16] hover:text-[#f1f5f9]'
                  }`}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: sp.accent }}
                  />
                  <span>{sp.name}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Input / Scope Header per tab */}
      <div className="space-y-2 border-b border-white/[0.07] bg-[#090b10]/70 px-3.5 py-2.5">
        {effectiveEngine === 'aither_local' && effectiveTab === 'memory' && (
          <div
            role="radiogroup"
            aria-label="Brain scope"
            className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.09] bg-[#07080b]/85 p-1"
          >
            {SCOPE_PILLS.map((p) => {
              const active = mode === p.id
              const n = p.id === 'both' ? (counts.personal || 0) + (counts.company || 0) : counts[p.id as BrainScope]
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => changeMode(p.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 font-mono text-[11px] tabular-nums transition-[background-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    active ? 'font-semibold text-slate-950' : 'text-[#cbd5e1] hover:bg-white/[0.06] hover:text-white'
                  }`}
                  style={active ? { backgroundColor: accentHex } : undefined}
                >
                  {p.id === 'personal' ? (
                    <Lock className="h-3 w-3" />
                  ) : p.id === 'company' ? (
                    <Building2 className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  <span>{p.label}</span>
                  {typeof n === 'number' && <span className={active ? 'opacity-75' : 'text-[#7b8ba1]'}>{n}</span>}
                </button>
              )
            })}
          </div>
        )}

        {effectiveEngine === 'aither_local' && effectiveTab === 'browse' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void runBrowse()
            }}
            className="flex items-center gap-2 rounded-xl border border-white/[0.10] bg-[#07080b] px-3 py-2 transition-[border-color,box-shadow] duration-[140ms] focus-within:border-sky-400/55 focus-within:ring-2 focus-within:ring-sky-400/15"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#7b8ba1]" />
            <input
              ref={browseRef}
              value={browseTarget}
              onChange={(e) => setBrowseTarget(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  e.currentTarget.blur()
                  onOpenChange(false)
                }
              }}
              placeholder="https://… (Obscura local headless reader)"
              aria-label="URL to extract with Obscura"
              className="w-full bg-transparent font-mono text-[11.5px] text-[#f1f5f9] placeholder:text-[#7b8ba1] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!bridge || busy}
              aria-label="Extract webpage"
              className="rounded-lg p-1 text-[#cbd5e1] transition-colors duration-[140ms] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              runCurrentTabQuery()
            }}
            className="flex items-end gap-2 rounded-xl border border-white/[0.10] bg-[#07080b] px-3 py-1.5 transition-[border-color,box-shadow] duration-[140ms] focus-within:border-sky-400/55 focus-within:ring-2 focus-within:ring-sky-400/15"
          >
            <Search className="mb-1.5 h-3.5 w-3.5 shrink-0 text-[#7b8ba1]" />
            <textarea
              ref={queryRef}
              rows={1}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  e.currentTarget.blur()
                  if (pending) setPending(null)
                  else onOpenChange(false)
                  return
                }
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  runCurrentTabQuery()
                }
              }}
              placeholder={
                effectiveEngine === 'opencopilot'
                  ? 'Ask openCopilot to review code, verify a PR, or plan a refactor…'
                  : effectiveEngine === 'a30'
                    ? tierCaps.a30Specialists
                      ? a30Specialist !== 'auto'
                        ? `Ask ${getA30SpecialistMeta(a30Specialist).name} via AitherSearch & a30.sh…`
                        : 'Ask AitherSearch or an a30.sh specialist (Plutus, Themis, Lyra, Hera, Vera)…'
                      : 'Search the web with calm local AitherSearch…'
                    : effectiveTab === 'memory'
                      ? 'Search Aither personal & team memory…'
                      : effectiveTab === 'search'
                        ? 'Search the web via local AitherSearch…'
                        : effectiveTab === 'research'
                          ? 'Ask a Deep Research question…'
                          : 'Query codebase symbols, files, or dependencies…'
              }
              aria-label="Aither Brain query composer"
              className="max-h-[108px] min-h-[32px] w-full resize-none bg-transparent py-1 font-mono text-[11.5px] leading-snug text-[#f1f5f9] placeholder:text-[#7b8ba1] focus:outline-none"
            />
            {effectiveEngine === 'aither_local' && effectiveTab === 'research' && (
              <select
                value={researchDepth}
                onChange={(e) => setResearchDepth(e.target.value === 'deep' ? 'deep' : 'standard')}
                aria-label="Research depth"
                className="mb-0.5 shrink-0 rounded-[6px] border border-white/[0.10] bg-[#0c0e13] px-2 py-1 font-mono text-[10px] text-[#cbd5e1] focus:border-sky-400/55 focus:outline-none"
              >
                <option value="standard">Standard</option>
                <option value="deep">Deep</option>
              </select>
            )}
            <button
              type="submit"
              disabled={(effectiveEngine === 'aither_local' && !bridge) || busy || !query.trim()}
              aria-label="Run query"
              title="Run (Enter)"
              className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#cbd5e1] transition-colors duration-[140ms] hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
            </button>
          </form>
        )}

        <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#7b8ba1]">
          {effectiveEngine === 'aither_local' && (effectiveTab === 'memory' || effectiveTab === 'research') ? (
            <>
              <span className="inline-flex items-center gap-1">
                {mode === 'personal' ? <Lock className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                {effectiveTab === 'research'
                  ? 'Cited local research · save to Brain'
                  : mode === 'personal'
                    ? 'Private · stays on device'
                    : 'Includes Company Brain'}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[#94a3b8]">
                <input
                  type="checkbox"
                  checked={withDecision}
                  onChange={(e) => setWithDecision(e.target.checked)}
                  className="accent-sky-400"
                />
                Decision Card on share
              </label>
            </>
          ) : (
            <>
              <span>Enter run · Shift+Enter newline</span>
              <span>Esc close</span>
            </>
          )}
        </div>
      </div>

      {/* Friendly Offline Guidance Banner */}
      {effectiveEngine === 'aither_local' && !bridge && (
        <div
          data-brain-offline-banner="true"
          className="mx-3.5 mt-2.5 flex items-center justify-between gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/[0.08] px-3 py-2 text-[11px] text-amber-100"
        >
          <div className="flex min-w-0 items-center gap-2">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="leading-snug">
              Local intelligence hub offline. {LOCAL_HOST_REQUIRED}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="shrink-0 rounded-lg border border-amber-400/35 bg-amber-500/20 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-50 transition-colors duration-[140ms] hover:bg-amber-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Reconnect
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`mx-3.5 mt-2 rounded-xl border px-3 py-2 font-mono text-[10.5px] ${
            notice.tone === 'ok'
              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
              : notice.tone === 'warn'
                ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
                : 'border-rose-400/35 bg-rose-500/10 text-rose-100'
          }`}
        >
          {notice.text}
        </div>
      )}

      {pending && (
        <div
          role="dialog"
          aria-label="Confirm sharing to Company Brain"
          className="mx-3.5 mt-2 rounded-xl border border-amber-400/35 bg-amber-500/[0.08] p-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-100">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            Share to Company Brain?
          </div>
          <p className="mt-1 text-[11.5px] text-[#cbd5e1]">
            “{pending.title}” will become visible in <b>Company</b> scope.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {pending.token && (
              <button
                type="button"
                disabled={promoting}
                onClick={() => void confirmPromote('token')}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-950 transition-[opacity,transform] duration-[140ms] hover:opacity-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                style={{ backgroundColor: accentHex }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm Share
              </button>
            )}
            {pending.decisionId && (
              <button
                type="button"
                disabled={promoting}
                onClick={() => void confirmPromote('decision')}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] text-amber-100 transition-colors duration-[140ms] hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Verify Decision Card
              </button>
            )}
            <button
              type="button"
              onClick={() => setPending(null)}
              className="rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-[#cbd5e1] transition-colors duration-[140ms] hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main Scrollable Content Area */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={bodyScrollRef}
          onScroll={handleBodyScroll}
          className="h-full space-y-2.5 overflow-y-auto overflow-x-hidden p-3.5"
        >
          {effectiveEngine !== 'aither_local' && (
            <div data-brain-trinity-panel={effectiveEngine} className="space-y-2.5">
              {trinityResult && trinityResult.ok ? (
                <div
                  data-brain-trinity-result="true"
                  className="rounded-xl border border-white/[0.10] bg-[#090b10]/94 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                      {effectiveEngine === 'opencopilot' ? (
                        <Code2 className="h-3.5 w-3.5 text-sky-300" />
                      ) : (
                        <Compass className="h-3.5 w-3.5 text-violet-300" />
                      )}
                      <span>{trinityResult.routeLabel}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {typeof trinityResult.latencyMs === 'number' && (
                        <span className="font-mono text-[9.5px] tabular-nums text-[#7b8ba1]">
                          {trinityResult.latencyMs}ms
                        </span>
                      )}
                      {onOpenInWorkspace && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenInWorkspace(
                              `Continue with ${trinityResult.routeLabel}: ${trinityResult.answer.slice(0, 420)}`,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#e2e8f0] transition-colors duration-[140ms] hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Open in Workspace</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-[#e2e8f0]">
                    {trinityResult.answer}
                  </div>
                  {trinityResult.citations.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-white/[0.08] pt-2.5">
                      <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                        Cited Sources ({trinityResult.citations.length})
                      </div>
                      {trinityResult.citations.slice(0, 6).map((c, idx) => (
                        <div
                          key={`${c.url || c.title}:${idx}`}
                          className="rounded-lg border border-white/[0.08] bg-[#07080b]/85 px-2.5 py-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="min-w-0 truncate text-[11.5px] font-medium text-[#f1f5f9]">
                              {c.title}
                            </span>
                            {c.url && /^https?:\/\//i.test(c.url) && (
                              <a
                                href={c.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${c.title}`}
                                className="shrink-0 rounded p-0.5 text-sky-300 hover:bg-sky-500/15"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          {c.snippet && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#94a3b8]">{c.snippet}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/55 p-5 text-center">
                  <div className="text-[12px] text-[#94a3b8]">
                    {effectiveEngine === 'opencopilot'
                      ? 'Sovereign Fusion & BYOK coding and PR verification powered by openCopilot.'
                      : tierCaps.a30Specialists
                        ? 'Local-first AitherSearch with 5-specialist a30.sh escalation (Plutus, Themis, Lyra, Hera & Vera).'
                        : 'Calm local-first cited web search powered by AitherSearch.'}
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {(effectiveEngine === 'opencopilot'
                      ? [
                          'Verify PR diff & security hygiene',
                          'Audit TypeScript types & perf budgets',
                          'Draft unit tests for edge cases',
                        ]
                      : tierCaps.a30Specialists
                        ? A30_SPECIALISTS.slice(0, 4).map((s) => s.samplePrompt)
                        : TAB_SUGGESTIONS.search
                    ).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setQuery(s)
                          void runTrinityQuery(s)
                        }}
                        className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#cbd5e1] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {effectiveEngine === 'aither_local' && effectiveTab === 'memory' && (
            <>
              {hits.map((hit, idx) => {
                const scope = String(hit.scope || 'personal')
                const isPersonal = scope === 'personal'
                const memoryId = String(hit.memory_id || hit.id || '')
                return (
                  <div
                    key={`${memoryId || idx}:${scope}`}
                    className="rounded-xl border border-white/[0.08] bg-[#090b10]/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 text-[12.5px] font-semibold text-[#f1f5f9]">
                        {hit.title || hitText(hit).slice(0, 80) || memoryId}
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                          isPersonal
                            ? 'border-sky-400/35 bg-sky-500/10 text-sky-200'
                            : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                        }`}
                      >
                        {isPersonal ? <Lock className="h-2.5 w-2.5" /> : <Building2 className="h-2.5 w-2.5" />}
                        {isPersonal ? 'Personal' : 'Company'}
                      </span>
                    </div>
                    {hitText(hit) && (
                      <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-[#94a3b8]">{hitText(hit)}</p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {isPersonal && memoryId && (
                        <button
                          type="button"
                          disabled={!bridge || promoting || pending !== null}
                          onClick={() => void beginPromote(hit)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 font-mono text-[10px] text-sky-200 transition-colors duration-[140ms] hover:bg-sky-500/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-40"
                        >
                          <Building2 className="h-3 w-3" />
                          Promote to Company Brain
                        </button>
                      )}
                      {onOpenInWorkspace && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenInWorkspace(
                              `Use this ${scope} memory as context: ${hit.title || ''} — ${hitText(hit).slice(0, 400)}`,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-[#e2e8f0] transition-colors duration-[140ms] hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                        >
                          <Sparkles className="h-3 w-3" />
                          Open in AI Workspace
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
              {awmItems.length > 0 && (
                <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.05] p-3">
                  <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                    Scoped Agent Memory ({awmItems.length})
                  </div>
                  {awmItems.slice(0, 5).map((it, i) => (
                    <div
                      key={i}
                      className="truncate border-t border-white/[0.06] py-1.5 font-mono text-[10.5px] text-[#cbd5e1]"
                    >
                      {String(it.key || it.id || 'item')}:{' '}
                      {String(it.value || it.content || JSON.stringify(it)).slice(0, 110)}
                    </div>
                  ))}
                </div>
              )}
              {hits.length === 0 && awmItems.length === 0 && (
                <div className="space-y-3 rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/55 p-5 text-center">
                  <div className="text-[12px] text-[#94a3b8]">
                    {searched
                      ? 'No memories matched that query. Try a broader term or switch scope to Both.'
                      : 'Search your private Personal Brain and shared Company Brain with provenance tracking.'}
                  </div>
                  {bridge && (
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {TAB_SUGGESTIONS.memory.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setQuery(s)
                            void runMemorySearch(s)
                          }}
                          className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 font-mono text-[10.5px] text-[#cbd5e1] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {effectiveEngine === 'aither_local' && effectiveTab === 'search' && (
            <>
              {webSource && (
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums text-sky-300">
                  <span>
                    Source: {webSource} · {webHits.length} result{webHits.length === 1 ? '' : 's'}
                  </span>
                  {tierCaps.a30Specialists && query.trim() && (
                    <button
                      type="button"
                      onClick={() => void runTrinityQuery(query, 'a30', inferA30Specialist(query))}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-violet-400/40 bg-violet-500/14 px-2 py-0.5 text-[10px] text-violet-100 transition-colors duration-[140ms] hover:bg-violet-500/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                    >
                      <Compass className="h-3 w-3" />
                      <span>Ask a30.sh ({getA30SpecialistMeta(inferA30Specialist(query)).name})</span>
                    </button>
                  )}
                </div>
              )}
              {webHits.map((w, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-white/[0.08] bg-[#090b10]/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 text-[12.5px] font-semibold text-[#f1f5f9]">
                      {w.title || w.url || 'Result'}
                    </div>
                    {w.url && /^https?:\/\//i.test(w.url) && (
                      <a
                        href={w.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${w.title || w.url}`}
                        className="shrink-0 rounded-lg p-1 text-sky-300 transition-colors duration-[140ms] hover:bg-sky-500/15 hover:text-sky-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  {w.snippet && (
                    <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-[#94a3b8]">{w.snippet}</p>
                  )}
                  <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] text-[#7b8ba1]">
                    {w.provider && (
                      <span className="rounded-[6px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[#cbd5e1]">
                        {w.provider}
                      </span>
                    )}
                    {w.url && <span className="truncate">{w.url}</span>}
                  </div>
                </div>
              ))}
              {webHits.length === 0 && (
                <div className="space-y-3 rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/55 p-5 text-center">
                  <div className="text-[12px] text-[#94a3b8]">
                    Keyless sovereign web search powered by local AitherSearch.
                  </div>
                  {bridge && (
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {TAB_SUGGESTIONS.search.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setQuery(s)
                            void runWebSearch(s)
                          }}
                          className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 font-mono text-[10.5px] text-[#cbd5e1] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {effectiveEngine === 'aither_local' && effectiveTab === 'research' && (
            <div className="space-y-2.5">
              {researchJob ? (
                <div className="rounded-xl border border-sky-400/25 bg-[#090b10]/92 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-sky-200">
                      {researchJob.status === 'running' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                      ) : (
                        <BookOpen className="h-3.5 w-3.5 text-sky-300" />
                      )}
                      {(researchJob.status || 'running').toUpperCase()}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={promoting}
                        onClick={() => void saveReport('personal')}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 font-mono text-[10px] text-sky-200 transition-colors duration-[140ms] hover:bg-sky-500/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                      >
                        <Save className="h-3 w-3" />
                        Save → Personal
                      </button>
                      <button
                        type="button"
                        disabled={promoting}
                        onClick={() => void saveReport('company')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 font-mono text-[10px] text-emerald-200 transition-colors duration-[140ms] hover:bg-emerald-500/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
                      >
                        <Building2 className="h-3 w-3" />
                        Save → Company
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-[#e2e8f0]">
                    {(researchJob.report_md || researchJob.summary || 'Synthesizing cited local research report…').slice(
                      0,
                      2400,
                    )}
                  </div>
                  {researchJob.citations && researchJob.citations.length > 0 && (
                    <div className="mt-2.5 border-t border-white/[0.08] pt-2 font-mono text-[10px] text-[#94a3b8]">
                      Citations: {researchJob.citations.slice(0, 5).map((c) => c.title || c.url).join(' · ')}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/55 p-5 text-center">
                  <div className="text-[12px] text-[#94a3b8]">
                    Run cited local Deep Research and save verified reports directly into Personal or Company Brain.
                  </div>
                  {bridge && (
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {TAB_SUGGESTIONS.research.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setQuery(s)
                            void runDeepResearch(s)
                          }}
                          className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#cbd5e1] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {effectiveEngine === 'aither_local' && effectiveTab === 'graph' && tierCaps.openCopilot && (
            <div className="space-y-2.5">
              {graphMetrics.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.09] bg-[#090b10]/90 px-3 py-2.5">
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  {graphMetrics.map((m) => (
                    <span
                      key={m.label}
                      className="rounded-[6px] border border-white/[0.08] bg-[#07080b] px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-[#cbd5e1]"
                    >
                      <span className="text-[#7b8ba1]">{m.label}:</span> {m.value}
                    </span>
                  ))}
                </div>
              )}
              {graphHits.map((g, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-white/[0.08] bg-[#090b10]/90 p-3 font-mono text-[11px]"
                >
                  <div className="font-semibold text-sky-200">{String(g.symbol || g.name || g.id || 'node')}</div>
                  <div className="mt-0.5 truncate text-[#94a3b8]">
                    {String(g.path || g.file || g.summary || JSON.stringify(g)).slice(0, 140)}
                  </div>
                </div>
              ))}
              {graphHits.length === 0 && (
                <div className="space-y-3 rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/55 p-5 text-center">
                  <div className="text-[12px] text-[#94a3b8]">
                    Query local codebase symbols, callers, and dependency edges across your workspace.
                  </div>
                  {bridge && (
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {TAB_SUGGESTIONS.graph.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setQuery(s)
                            void runGraphQuery(s)
                          }}
                          className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 font-mono text-[10.5px] text-[#cbd5e1] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {effectiveEngine === 'aither_local' && effectiveTab === 'browse' && (
            <div className="space-y-2.5">
              {browseResult ? (
                <div className="rounded-xl border border-white/[0.09] bg-[#090b10]/92 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate text-[12.5px] font-semibold text-[#f1f5f9]">
                      {browseResult.title || browseResult.url}
                    </div>
                    <span className="shrink-0 rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] text-sky-200">
                      {browseResult.engine || 'Obscura'}
                    </span>
                  </div>
                  <div className="mt-2.5 max-h-[340px] overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-[#cbd5e1]">
                    {(browseResult.text || '').slice(0, 3000) || '(no text extracted)'}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/55 p-5 text-center text-[12px] text-[#94a3b8]">
                  Extract clean readable text &amp; links locally through Obscura headless browse.
                </div>
              )}
            </div>
          )}
        </div>

        {showJumpBottom && (
          <button
            type="button"
            onClick={() => {
              const el = bodyScrollRef.current
              if (!el) return
              autoScrollRef.current = true
              setShowJumpBottom(false)
              el.scrollTo({ top: el.scrollHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
            }}
            className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-sky-400/40 bg-[#0c0e13]/95 px-3 py-1 font-mono text-[10.5px] font-medium text-sky-200 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md transition-colors duration-[140ms] hover:bg-[#141824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <ArrowDown className="h-3 w-3" />
            <span>Jump to latest</span>
          </button>
        )}
      </div>
    </aside>
  )
})

export default AitherBrainDrawer
