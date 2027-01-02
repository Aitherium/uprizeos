'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS NATIVE COPILOT DRAWER — Fluid Obsidian DarkGlass Side Assistant

   Runs natively inside UprizeOS with three tabs:
     • Assistant: voice/text prompt loop rendering live inline A2UI v0.9 UI
       with 1-click "Pop Window" onto the spatial desktop
     • Apps & MCP: inspect running Dynamic AI Windows + mount MCP-to-UI URLs
     • Activity: live AG-UI event stream (`RUN_STARTED`, `A2UI_SURFACE`, ...)
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  prefersReducedMotion,
  scheduleVisibilityAwareInterval,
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
  type TrinityCitation,
} from '@/lib/sovereign-trinity'
import {
  Activity,
  AppWindow,
  ArrowDown,
  Code2,
  Compass,
  CornerDownLeft,
  ExternalLink,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  PinOff,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { A2uiBlock } from '../a2ui/a2ui-block'
import { agUiBus, type AgUiEvent } from './ag-ui-bus'
import type { DynamicAiWindow } from './dynamic-ai-windows'
import { requestUprizeGenerateUi } from './static-client-fallback'

const COPILOT_PIN_KEY = 'uprizeos:copilot-pinned:v2'

export type CopilotEngineMode = 'aither_local' | 'opencopilot' | 'a30'

export const COPILOT_ENGINE_OPTIONS: readonly {
  id: CopilotEngineMode
  label: string
  hint: string
}[] = [
  { id: 'aither_local', label: 'Aither Local', hint: 'Synthesize local A2UI & desktop interfaces' },
  { id: 'opencopilot', label: 'openCopilot', hint: 'Fusion & BYOK coding and PR verification' },
  { id: 'a30', label: 'a30.sh A2A', hint: 'Local AitherSearch + 5-specialist cited answers' },
] as const

/** Returns the progressive tier-filtered engine list for SpatialCopilotDrawer. */
export function getCopilotEnginesForTier(
  tier?: string | null,
): Array<{ id: CopilotEngineMode; label: string; hint: string }> {
  const caps = getTierCapabilities(tier, 'uprizeos')
  const list: Array<{ id: CopilotEngineMode; label: string; hint: string }> = [
    { id: 'aither_local', label: 'Aither Local', hint: 'Synthesize local A2UI & desktop interfaces' },
  ]
  if (caps.openCopilot) {
    list.push({
      id: 'opencopilot',
      label: 'openCopilot',
      hint: 'Fusion & BYOK coding and PR verification lanes',
    })
  }
  if (caps.a30Specialists) {
    list.push({
      id: 'a30',
      label: 'a30.sh A2A',
      hint: 'Local AitherSearch + 5-specialist business & research answers',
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

const STARTER_PROMPTS = [
  'Quarterly budget & runway planner',
  'Interactive sprint Kanban board',
  'Daily focus checklist with timer',
  'Team metrics & KPI scorecard',
] as const

const OPENCOPILOT_STARTER_PROMPTS = [
  'Verify PR diff & security hygiene',
  'Audit TypeScript types & render performance',
  'Draft edge-case unit tests for this change',
  'Summarize module boundaries & call graph',
] as const

const A30_STARTER_PROMPTS = [
  'Compare local workstation vs cloud GPU TCO',
  'Summarize SOC2 Type II controls for local AI',
  'What shipped in open-weights AI models this week?',
  'Draft a concise RFC template for an A2A bridge',
] as const

const AITHERSEARCH_STARTER_PROMPTS = [
  'Summarize key open-source AI releases this week',
  'Compare quiet mini-PC hardware for home servers',
  'Best privacy-preserving local note workflows',
  'Explain how Wayland fractional scaling works',
] as const

function readDocumentOsTier(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const raw = document.documentElement?.dataset?.osTier || document.documentElement?.getAttribute?.('data-os-tier')
  return raw && raw.trim() ? raw.trim() : undefined
}

export function getCopilotEnginePlaceholder(
  engine: CopilotEngineMode,
  lane: OpenCopilotLaneId = 'sovereign',
  specialist: A30SpecialistId = 'auto',
): string {
  if (engine === 'opencopilot') {
    const laneMeta = OPENCOPILOT_LANES.find((l) => l.id === lane) || OPENCOPILOT_LANES[0]
    return `Ask openCopilot (${laneMeta.label}) to code, refactor, or verify a PR…`
  }
  if (engine === 'a30') {
    if (specialist !== 'auto') {
      const meta = getA30SpecialistMeta(specialist)
      return `Ask ${meta.name} (${meta.role}) via AitherSearch & a30.sh…`
    }
    return 'Ask local AitherSearch or an a30.sh specialist (Plutus, Themis, Lyra, Hera, Vera)…'
  }
  return 'Ask Aither or describe an app to synthesize…'
}

interface CopilotGeneratedPayload {
  prompt: string
  verb?: string
  title?: string
  subtitle?: string
  accent?: string
  engine?: 'local-html' | 'local-llm' | 'a2ui-compiler'
  htmlSource?: string
  a2uiSource?: string
  actions?: Array<{ id: string; label: string; actionName: string; hint: string }>
}

interface CopilotMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  createdAt?: number
  isError?: boolean
  failedPrompt?: string
  htmlSource?: string
  a2uiSource?: string
  title?: string
  subtitle?: string
  accent?: string
  engine?: 'local-html' | 'local-llm' | 'a2ui-compiler'
  trinityEngine?: CopilotEngineMode
  routeLabel?: string
  specialistName?: string
  citations?: readonly TrinityCitation[]
  actions?: Array<{ id: string; label: string; actionName: string; hint: string }>
  prompt?: string
  verb?: string
}

export interface SpatialCopilotDrawerProps {
  open: boolean
  accentHex: string
  tier?: SovereignOsTierId | string
  osPreset?: string
  voiceListening?: boolean
  hideEdgeHandle?: boolean
  initialEngine?: CopilotEngineMode
  initialOpenCopilotLane?: OpenCopilotLaneId
  initialA30Specialist?: A30SpecialistId
  dynamicWindows?: readonly DynamicAiWindow[]
  onOpenChange: (open: boolean) => void
  onPulse?: () => void
  onToggleVoice?: () => void
  onPopToWindow?: (prompt: string, verb?: string, prebuilt?: CopilotGeneratedPayload) => void
  onMountMcpUi?: (url: string, title: string) => void
  onFocusDynamicWindow?: (id: string) => void
}

/** Pure helper so smart auto-scroll never fights a user reading earlier messages. */
export function isScrollNearBottom(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  thresholdPx = 48,
): boolean {
  if (scrollHeight <= clientHeight) return true
  return scrollHeight - scrollTop - clientHeight <= thresholdPx
}

/** Contextual follow-up chips tailored to the current conversation state and engine. */
export function getSuggestedFollowUps(
  lastMessage?: {
    role?: string
    verb?: string
    prompt?: string
    title?: string
    hasUi?: boolean
  },
  engine: CopilotEngineMode = 'aither_local',
): readonly string[] {
  if (engine === 'opencopilot') {
    return OPENCOPILOT_STARTER_PROMPTS
  }
  if (engine === 'a30') {
    return A30_STARTER_PROMPTS
  }
  if (!lastMessage || !lastMessage.hasUi) {
    return STARTER_PROMPTS
  }
  const verb = (lastMessage.verb || '').toLowerCase()
  if (verb === 'finance') {
    return ['Add scenario comparison slider', 'Add monthly breakdown chart', 'Make layout compact', 'Add JSON export']
  }
  if (verb === 'research' || verb === 'news') {
    return ['Add source filter tags', 'Summarize key takeaways', 'Add comparison table', 'Export notes']
  }
  return ['Add search & filter', 'Add visual chart', 'Make layout compact', 'Add export button']
}

/** Normalizes network/runtime errors into calm, actionable user copy. */
export function formatCopilotError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '')
  if (/failed to fetch|networkerror|offline|load failed/i.test(raw)) {
    return 'Aither Copilot is offline right now. Check your connection or try opening on the local desktop host.'
  }
  if (/timeout|aborted/i.test(raw)) {
    return 'Synthesis took longer than expected. Tap Retry to try again or simplify the request.'
  }
  return raw.trim()
    ? `Could not synthesize this interface right now (${raw.trim()}). Tap Retry or try rephrasing.`
    : 'Could not synthesize this interface right now. Tap Retry to try again.'
}

function formatTimeShort(ts?: number): string {
  if (!ts) return ''
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

const CopilotMessageCard = memo(function CopilotMessageCard({
  m,
  busy,
  onPopToWindow,
  onRetryPrompt,
  onEscalateA30,
}: {
  m: CopilotMessage
  busy: boolean
  onPopToWindow?: SpatialCopilotDrawerProps['onPopToWindow']
  onRetryPrompt: (prompt: string) => void
  onEscalateA30?: (prompt: string) => void
}) {
  return (
    <div
      className={`rounded-xl border p-3 transition-[border-color,background-color] duration-[140ms] ${
        m.role === 'user'
          ? 'ml-7 border-sky-400/28 bg-sky-500/[0.11] text-[#f1f5f9]'
          : m.isError
            ? 'border-amber-400/30 bg-amber-500/[0.08] text-amber-100'
            : 'border-white/[0.08] bg-[#090b10]/90 text-[#e2e8f0] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            {m.role === 'user' ? 'You' : m.routeLabel || 'Aither Copilot'}
          </span>
          {m.specialistName && (
            <span className="shrink-0 rounded-full border border-violet-400/35 bg-violet-500/12 px-1.5 py-0.5 font-mono text-[9px] text-violet-200">
              {m.specialistName}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {m.createdAt && (
            <span className="font-mono text-[10px] tabular-nums text-[#7b8ba1]">
              {formatTimeShort(m.createdAt)}
            </span>
          )}
          {(m.htmlSource || m.a2uiSource) && m.prompt && onPopToWindow && (
            <button
              type="button"
              onClick={() =>
                onPopToWindow(m.prompt!, m.verb, {
                  prompt: m.prompt!,
                  verb: m.verb,
                  title: m.title,
                  subtitle: m.subtitle,
                  accent: m.accent,
                  engine: m.engine,
                  htmlSource: m.htmlSource,
                  a2uiSource: m.a2uiSource,
                  actions: m.actions,
                })
              }
              className="flex shrink-0 items-center gap-1 rounded-[6px] border border-sky-400/30 bg-sky-500/12 px-2 py-0.5 font-mono text-[10px] font-medium text-sky-200 transition-[background-color,border-color] duration-[140ms] hover:border-sky-400/50 hover:bg-sky-500/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <ExternalLink className="h-2.5 w-2.5" />
              <span>Pop Window</span>
            </button>
          )}
        </div>
      </div>

      <div className="whitespace-pre-wrap break-words text-[12.5px] leading-relaxed">{m.text}</div>

      {m.citations && m.citations.length > 0 && (
        <div
          data-copilot-citations="true"
          className="mt-2.5 space-y-1.5 border-t border-white/[0.07] pt-2"
        >
          <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            Cited Sources ({m.citations.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {m.citations.slice(0, 5).map((cit, idx) => {
              const safeHref = cit.url && /^https?:\/\//i.test(cit.url) ? cit.url : ''
              const label = cit.title || cit.source || `Source ${idx + 1}`
              return safeHref ? (
                <a
                  key={`${safeHref}:${idx}`}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 rounded-[6px] border border-white/[0.10] bg-[#07080b]/90 px-2 py-0.5 font-mono text-[10px] text-sky-200 transition-colors duration-[140ms] hover:border-sky-400/45 hover:bg-sky-500/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  <span className="truncate">{label.slice(0, 42)}</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
                </a>
              ) : (
                <span
                  key={`${label}:${idx}`}
                  className="inline-flex max-w-full items-center rounded-[6px] border border-white/[0.08] bg-[#07080b]/80 px-2 py-0.5 font-mono text-[10px] text-[#cbd5e1]"
                >
                  <span className="truncate">{label.slice(0, 42)}</span>
                </span>
              )
            })}
          </div>
        </div>
      )}

      {m.isError && m.failedPrompt && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => onRetryPrompt(m.failedPrompt!)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/20 px-2.5 py-1 font-mono text-[10.5px] font-medium text-amber-50 transition-colors duration-[140ms] hover:bg-amber-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-45"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Retry</span>
          </button>
          {onEscalateA30 && m.trinityEngine !== 'a30' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEscalateA30(m.failedPrompt!)}
              className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 font-mono text-[10.5px] text-violet-100 transition-colors duration-[140ms] hover:bg-violet-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45"
            >
              <Compass className="h-3 w-3" />
              <span>Ask a30.sh</span>
            </button>
          )}
          {onPopToWindow && (
            <button
              type="button"
              onClick={() => onPopToWindow(m.failedPrompt!)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[10.5px] text-[#e2e8f0] transition-colors duration-[140ms] hover:bg-white/[0.10] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Try on Desktop</span>
            </button>
          )}
        </div>
      )}

      {m.htmlSource ? (
        <div className="mt-2.5 overflow-hidden rounded-xl border border-white/[0.09] bg-[#07080b]">
          <iframe
            srcDoc={m.htmlSource}
            title={m.title || 'Generated App Preview'}
            sandbox="allow-scripts allow-forms"
            className="h-[240px] w-full border-0 bg-[#07080b]"
          />
        </div>
      ) : m.a2uiSource ? (
        <div className="mt-2">
          <A2uiBlock
            source={m.a2uiSource}
            onEvent={(_t, ev) => {
              if ('action' in ev && m.prompt) {
                onPopToWindow?.(`${m.prompt} (${ev.action.name})`, m.verb)
              }
            }}
          />
        </div>
      ) : null}
    </div>
  )
})

export const SpatialCopilotDrawer = memo(function SpatialCopilotDrawer({
  open,
  accentHex,
  tier,
  osPreset,
  voiceListening = false,
  hideEdgeHandle = false,
  initialEngine = 'aither_local',
  initialOpenCopilotLane = 'sovereign',
  initialA30Specialist = 'auto',
  dynamicWindows = [],
  onOpenChange,
  onPulse,
  onToggleVoice,
  onPopToWindow,
  onMountMcpUi,
  onFocusDynamicWindow,
}: SpatialCopilotDrawerProps) {
  const explicitTier = tier ?? osPreset
  const [docOsTier, setDocOsTier] = useState<string | undefined>(() =>
    explicitTier ? undefined : readDocumentOsTier(),
  )
  useEffect(() => {
    if (explicitTier || typeof document === 'undefined') return
    const sync = () => setDocOsTier(readDocumentOsTier())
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
  const engineOptions = useMemo(() => getCopilotEnginesForTier(tierCaps.id), [tierCaps.id])
  const [mounted, setMounted] = useState(false)
  const [selfEmbedded, setSelfEmbedded] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [wide, setWide] = useState(false)
  const [tab, setTab] = useState<'chat' | 'apps' | 'activity'>('chat')
  const [engine, setEngine] = useState<CopilotEngineMode>(() => {
    if (initialEngine === 'opencopilot' && !tierCaps.openCopilot) return 'aither_local'
    return initialEngine
  })
  const [copilotLane, setCopilotLane] = useState<OpenCopilotLaneId>(initialOpenCopilotLane)
  const [a30Specialist, setA30Specialist] = useState<A30SpecialistId>(initialA30Specialist)
  const effectiveEngine: CopilotEngineMode =
    engine === 'opencopilot' && !tierCaps.openCopilot ? 'aither_local' : engine
  const [input, setInput] = useState('')
  const [mcpUrl, setMcpUrl] = useState('')
  const [mcpError, setMcpError] = useState('')
  const [busy, setBusy] = useState(false)
  const [busySec, setBusySec] = useState(0)
  const [showJumpLatest, setShowJumpLatest] = useState(false)
  const didInitPinRef = useRef(false)
  const drawerRef = useRef<HTMLElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)
  const autoScrollRef = useRef(true)
  const [events, setEvents] = useState<readonly AgUiEvent[]>(() => agUiBus.recent(16))
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe any tool, dashboard, checklist, or workflow — Aither will synthesize an interactive A2UI interface right here or pop it onto your desktop.',
    },
  ])

  const closeDrawer = useCallback(() => {
    setPinned(false)
    try {
      window.localStorage.setItem(COPILOT_PIN_KEY, '0')
    } catch {
      /* ignore */
    }
    onOpenChange(false)
  }, [onOpenChange])

  useEffect(() => {
    setMounted(true)
    let embeddedEnv = false
    try {
      const sp = new URLSearchParams(window.location.search)
      embeddedEnv = sp.get('embed') === '1' || sp.get('embed') === 'true' || window.self !== window.top
    } catch {
      embeddedEnv = true
    }
    setSelfEmbedded(embeddedEnv)
    if (didInitPinRef.current) return
    didInitPinRef.current = true
    if (hideEdgeHandle || embeddedEnv) return
    try {
      const saved = window.localStorage.getItem(COPILOT_PIN_KEY)
      if (saved === '1') {
        setPinned(true)
        onOpenChange(true)
      }
    } catch {
      /* ignore */
    }
  }, [hideEdgeHandle, onOpenChange])

  useEffect(() => {
    if (!open) return
    setEvents(agUiBus.recent(16))
    return agUiBus.subscribeBatched(
      () => {
        setEvents(agUiBus.recent(16))
      },
      { skipWhenHidden: true },
    )
  }, [open])

  // Auto-focus composer cleanly on open without jumping scroll
  useEffect(() => {
    if (!open || tab !== 'chat') return
    const timer = window.setTimeout(() => {
      composerRef.current?.focus({ preventScroll: true })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [open, tab])

  // Single-Esc dismissal even when the drawer's own composer or inputs have focus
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
      if (insideDrawer && target && typeof target.blur === 'function') {
        target.blur()
      }
      closeDrawer()
    }
    window.addEventListener('keydown', onEscapeCapture, true)
    return () => window.removeEventListener('keydown', onEscapeCapture, true)
  }, [open, closeDrawer])

  // Live elapsed counter while synthesizing (pauses cleanly when tab/shell is hidden)
  useEffect(() => {
    if (!busy) {
      setBusySec(0)
      return
    }
    const t0 = Date.now()
    const handle = scheduleVisibilityAwareInterval(
      () => {
        setBusySec(Math.round(((Date.now() - t0) / 1000) * 10) / 10)
      },
      { intervalMs: 250, hiddenMode: 'pause', preventOverlap: true },
    )
    return () => handle.stop()
  }, [busy])

  // Auto-grow composer textarea smoothly up to 120px
  useEffect(() => {
    const el = composerRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(120, Math.max(34, el.scrollHeight))}px`
  }, [input])

  const scrollToLatest = useCallback((forceSmooth = false) => {
    const el = scrollRef.current
    if (!el) return
    autoScrollRef.current = true
    setShowJumpLatest(false)
    const behavior: ScrollBehavior = forceSmooth && !prefersReducedMotion() ? 'smooth' : 'auto'
    el.scrollTo({ top: el.scrollHeight, behavior })
  }, [])

  // Smart auto-scroll: follow new messages/streaming ONLY if user hasn't scrolled up
  useEffect(() => {
    if (tab !== 'chat') return
    const el = scrollRef.current
    if (!el) return
    if (autoScrollRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
      setShowJumpLatest(false)
    } else if (messages.length > 1) {
      setShowJumpLatest(true)
    }
  }, [messages.length, busy, tab])

  const handleMessagesScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const near = isScrollNearBottom(el.scrollTop, el.clientHeight, el.scrollHeight)
    autoScrollRef.current = near
    if (near) setShowJumpLatest(false)
  }

  const togglePin = () => {
    setPinned((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COPILOT_PIN_KEY, next ? '1' : '0')
      } catch {
        /* ignore */
      }
      if (next) onOpenChange(true)
      return next
    })
  }

  const sendPrompt = useCallback(
    async (raw: string, overrideEngine?: CopilotEngineMode) => {
      const q = raw.trim()
      if (!q || busy) return
      const activeEngine = overrideEngine ?? effectiveEngine
      if (activeEngine === 'opencopilot' && !tierCaps.openCopilot) {
        return
      }
      if (overrideEngine && overrideEngine !== engine) {
        setEngine(overrideEngine)
      }
      setInput('')
      setBusy(true)
      autoScrollRef.current = true
      setShowJumpLatest(false)
      onPulse?.()
      const now = Date.now()
      const runId = `cop_${now.toString(36)}`
      setMessages((prev) => [...prev, { id: `u_${now}`, role: 'user', text: q, createdAt: now }])
      try {
        if (activeEngine === 'opencopilot') {
          agUiBus.emit({
            type: 'RUN_STARTED',
            runId,
            agentId: 'opencopilot',
            label: `openCopilot (${copilotLane})`,
          })
          const res = await dispatchOpenCopilotTask(q, { lane: copilotLane, tier: tierCaps.id })
          if (!res.ok) {
            throw new Error(res.error || 'openCopilot could not complete this request')
          }
          agUiBus.emit({
            type: 'RUN_FINISHED',
            runId,
            agentId: 'opencopilot',
            label: res.routeLabel,
          })
          setMessages((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              createdAt: Date.now(),
              text: res.answer,
              prompt: q,
              trinityEngine: 'opencopilot',
              routeLabel: res.routeLabel,
              citations: res.citations,
            },
          ])
          return
        }

        if (activeEngine === 'a30') {
          const requestedSpec: A30SpecialistId = tierCaps.a30Specialists ? a30Specialist : 'auto'
          const targetSpec = requestedSpec === 'auto' ? inferA30Specialist(q) : requestedSpec
          const specMeta = getA30SpecialistMeta(targetSpec)
          agUiBus.emit({
            type: 'RUN_STARTED',
            runId,
            agentId: tierCaps.a30Specialists ? `a30-${targetSpec}` : 'aithersearch',
            label: tierCaps.a30Specialists ? `a30.sh · ${specMeta.name}` : 'AitherSearch',
          })
          const res = await askAitherSearchOrA30(q, { specialist: requestedSpec, tier: tierCaps.id })
          if (!res.ok) {
            throw new Error(res.error || `AitherSearch could not complete this query`)
          }
          agUiBus.emit({
            type: 'RUN_FINISHED',
            runId,
            agentId: tierCaps.a30Specialists ? `a30-${res.specialist || targetSpec}` : 'aithersearch',
            label: tierCaps.a30Specialists ? res.routeLabel : 'AitherSearch',
          })
          setMessages((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              createdAt: Date.now(),
              text: res.answer,
              prompt: q,
              trinityEngine: 'a30',
              routeLabel: tierCaps.a30Specialists ? res.routeLabel : 'AitherSearch',
              specialistName: tierCaps.a30Specialists ? res.specialistName || specMeta.name : undefined,
              citations: res.citations,
            },
          ])
          return
        }

        const data = await requestUprizeGenerateUi({ prompt: q })
        if (!data.ok || (!data.htmlSource && !data.a2uiSource)) {
          throw new Error('Could not generate UI')
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            createdAt: Date.now(),
            text: `Synthesized "${data.title || 'Interactive App'}"`,
            title: data.title,
            subtitle: data.subtitle,
            accent: data.accent,
            engine: data.engine,
            trinityEngine: 'aither_local',
            routeLabel: 'Aither Local',
            verb: data.verb,
            prompt: q,
            htmlSource: data.htmlSource || undefined,
            a2uiSource: data.a2uiSource,
            actions: Array.isArray(data.actions) ? data.actions : [],
          },
        ])
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            createdAt: Date.now(),
            isError: true,
            failedPrompt: q,
            trinityEngine: activeEngine,
            text: formatCopilotError(err),
          },
        ])
      } finally {
        setBusy(false)
      }
    },
    [a30Specialist, busy, copilotLane, effectiveEngine, engine, onPulse, tierCaps.a30Specialists, tierCaps.openCopilot],
  )

  const retryPrompt = useCallback(
    (prompt: string) => {
      void sendPrompt(prompt)
    },
    [sendPrompt],
  )

  const escalateToA30 = useCallback(
    (prompt: string) => {
      void sendPrompt(prompt, 'a30')
    },
    [sendPrompt],
  )

  const lastAssistantWithUi = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m.role === 'assistant' && (m.htmlSource || m.a2uiSource)) return m
    }
    return undefined
  }, [messages])

  const followUpChips = useMemo(() => {
    if (effectiveEngine === 'a30' && !tierCaps.a30Specialists) {
      return AITHERSEARCH_STARTER_PROMPTS
    }
    return getSuggestedFollowUps(
      lastAssistantWithUi
        ? {
            role: lastAssistantWithUi.role,
            verb: lastAssistantWithUi.verb,
            prompt: lastAssistantWithUi.prompt,
            title: lastAssistantWithUi.title,
            hasUi: true,
          }
        : undefined,
      effectiveEngine,
    )
  }, [effectiveEngine, lastAssistantWithUi, tierCaps.a30Specialists])

  return (
    <>
      {mounted && !open && !hideEdgeHandle && !selfEmbedded && (
        <button
          type="button"
          onClick={() => {
            onOpenChange(true)
            onPulse?.()
          }}
          aria-label="Open Aither Copilot (Alt+C)"
          title="Open Aither Copilot (Alt+C)"
          className="pointer-events-auto absolute right-0 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl border border-r-0 border-white/[0.11] bg-[#0c0e13]/92 px-2 py-3.5 text-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_rgba(0,0,0,0.65)] backdrop-blur-md transition-[border-color,background-color,color,transform] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-sky-400/45 hover:bg-[#141824]/94 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: accentHex }} />
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-widest"
            style={{ writingMode: 'vertical-rl' }}
          >
            copilot
          </span>
          <PanelRightOpen className="h-3 w-3 opacity-75" />
        </button>
      )}

      <aside
        ref={drawerRef}
        data-uprize-copilot-drawer="true"
        data-copilot-tier={tierCaps.id}
        data-state={open ? 'open' : 'closed'}
        aria-label="Aither Copilot"
        aria-hidden={!open}
        className={`fixed bottom-[calc(var(--awnix-bottom-inset,60px)+14px)] right-3 top-[calc(var(--awnix-top-inset,34px)+10px)] z-[42] flex flex-col overflow-hidden rounded-2xl border border-white/[0.10] bg-[#0c0e13]/95 text-[#f1f5f9] backdrop-blur-md transition-[transform,opacity,width] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          wide ? 'w-[min(560px,calc(100vw-24px))]' : 'w-[min(420px,calc(100vw-24px))]'
        } ${
          open
            ? 'pointer-events-auto translate-x-0 opacity-100'
            : 'pointer-events-none translate-x-[calc(100%+24px)] opacity-0'
        }`}
        style={{
          visibility: open ? 'visible' : 'hidden',
          contain: 'layout paint',
          boxShadow: open
            ? `inset 0 1px 0 rgba(255,255,255,0.08), 0 28px 72px rgba(0,0,0,0.74), 0 0 0 1px ${accentHex}24`
            : undefined,
        }}
      >
        {/* Header */}
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#090b10]/96 px-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${busy ? 'animate-pulse' : ''}`}
              style={{ backgroundColor: accentHex }}
            />
            <span className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[#f1f5f9]">
              Aither Copilot
            </span>
            <span className="hidden rounded-[6px] border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9.5px] text-[#94a3b8] sm:inline">
              A2UI · MCP
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setWide((w) => !w)}
              aria-label={wide ? 'Compact drawer width' : 'Expand drawer width'}
              title={wide ? 'Compact' : 'Wide'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.07] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              {wide ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={togglePin}
              aria-label={pinned ? 'Unpin Copilot' : 'Pin Copilot open'}
              aria-pressed={pinned}
              title={pinned ? 'Unpin' : 'Pin open'}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-[background-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                pinned
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-[#94a3b8] hover:bg-white/[0.07] hover:text-[#f1f5f9]'
              }`}
            >
              {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close Copilot (Esc)"
              title="Close (Esc · Alt+C)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.07] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <PanelRightClose className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Segmented Tab Bar */}
        <div
          role="tablist"
          aria-label="Copilot sections"
          className="flex shrink-0 items-center gap-1 border-b border-white/[0.07] bg-[#07080b]/70 px-3 py-1.5 font-mono text-[10.5px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'chat'}
            onClick={() => setTab('chat')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition-[background-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              tab === 'chat'
                ? 'border border-white/[0.11] bg-[#141824] text-[#f1f5f9]'
                : 'border border-transparent text-[#94a3b8] hover:bg-white/[0.04] hover:text-[#f1f5f9]'
            }`}
          >
            <Sparkles className="h-3 w-3" style={{ color: tab === 'chat' ? accentHex : undefined }} />
            <span>Assistant</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'apps'}
            onClick={() => setTab('apps')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 tabular-nums transition-[background-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              tab === 'apps'
                ? 'border border-white/[0.11] bg-[#141824] text-[#f1f5f9]'
                : 'border border-transparent text-[#94a3b8] hover:bg-white/[0.04] hover:text-[#f1f5f9]'
            }`}
          >
            <AppWindow className="h-3 w-3" />
            <span>Apps ({dynamicWindows.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'activity'}
            onClick={() => setTab('activity')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition-[background-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              tab === 'activity'
                ? 'border border-white/[0.11] bg-[#141824] text-[#f1f5f9]'
                : 'border border-transparent text-[#94a3b8] hover:bg-white/[0.04] hover:text-[#f1f5f9]'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>Activity</span>
          </button>
        </div>

        {/* Body: Assistant Chat */}
        {tab === 'chat' && (
          <>
            {/* Engine Switcher (tier-progressive: HearthOS -> AitherOS -> UprizeOS -> Fairies) */}
            <div
              data-copilot-engine-switcher="true"
              className="shrink-0 space-y-1.5 border-b border-white/[0.07] bg-[#090b10]/85 px-3 py-2"
            >
              <div
                role="radiogroup"
                aria-label="Copilot engine"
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
                      data-copilot-engine={opt.id}
                      title={opt.hint}
                      onClick={() => setEngine(opt.id)}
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
                  data-copilot-lane-picker="true"
                  className="flex items-center gap-1 overflow-x-auto pb-0.5 font-mono text-[9.5px]"
                >
                  {OPENCOPILOT_LANES.map((ln) => {
                    const active = copilotLane === ln.id
                    return (
                      <button
                        key={ln.id}
                        type="button"
                        aria-pressed={active}
                        data-copilot-lane={ln.id}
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
                  data-copilot-specialist-picker="true"
                  className="flex items-center gap-1 overflow-x-auto pb-0.5 font-mono text-[9.5px]"
                >
                  <button
                    type="button"
                    aria-pressed={a30Specialist === 'auto'}
                    data-copilot-specialist="auto"
                    title="Auto-select best specialist from your question"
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
                        data-copilot-specialist={sp.id}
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

            <div className="relative min-h-0 flex-1">
              <div
                ref={scrollRef}
                onScroll={handleMessagesScroll}
                data-copilot-messages="true"
                className="h-full space-y-3 overflow-y-auto overflow-x-hidden p-3.5 text-xs"
              >
                {messages.map((m) => (
                  <CopilotMessageCard
                    key={m.id}
                    m={m}
                    busy={busy}
                    onPopToWindow={onPopToWindow}
                    onRetryPrompt={retryPrompt}
                    onEscalateA30={tierCaps.a30Specialists ? escalateToA30 : undefined}
                  />
                ))}

                {/* Calm Streaming / Synthesizing Indicator */}
                {busy && (
                  <div
                    role="status"
                    aria-live="polite"
                    data-copilot-streaming="true"
                    className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-[#090b10]/92 px-3 py-2.5 text-[#cbd5e1]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex items-center gap-1" aria-hidden="true">
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full"
                          style={{ backgroundColor: accentHex }}
                        />
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full"
                          style={{ backgroundColor: accentHex, animationDelay: '160ms' }}
                        />
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full"
                          style={{ backgroundColor: accentHex, animationDelay: '320ms' }}
                        />
                      </span>
                      <span className="text-[12px] text-[#e2e8f0]">
                        {effectiveEngine === 'opencopilot'
                          ? 'Running openCopilot lane…'
                          : effectiveEngine === 'a30'
                            ? tierCaps.a30Specialists
                              ? 'Querying AitherSearch & a30.sh…'
                              : 'Searching with AitherSearch…'
                            : 'Synthesizing interface…'}
                      </span>
                    </div>
                    <span className="font-mono text-[10.5px] tabular-nums text-[#94a3b8]">
                      {busySec.toFixed(1)}s
                    </span>
                  </div>
                )}
              </div>

              {/* Jump to Latest Pill (appears only when user scrolled up) */}
              {showJumpLatest && (
                <button
                  type="button"
                  data-copilot-jump-latest="true"
                  onClick={() => scrollToLatest(true)}
                  className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-sky-400/40 bg-[#0c0e13]/95 px-3 py-1 font-mono text-[10.5px] font-medium text-sky-200 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md transition-[background-color,transform] duration-[140ms] hover:bg-[#141824] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  <ArrowDown className="h-3 w-3" />
                  <span>Jump to latest</span>
                </button>
              )}
            </div>

            {/* Suggested Follow-Up Chips */}
            <div
              data-copilot-suggestions="true"
              className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-white/[0.06] bg-[#090b10]/70 px-3 py-2"
            >
              {followUpChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const nextPrompt = lastAssistantWithUi?.prompt
                      ? `${lastAssistantWithUi.prompt} — ${chip}`
                      : chip
                    void sendPrompt(nextPrompt)
                  }}
                  className="shrink-0 rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#cbd5e1] transition-[border-color,background-color,color,transform] duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Active Voice Listening Strip */}
            {voiceListening && (
              <div
                role="status"
                aria-live="polite"
                data-copilot-voice-banner="true"
                className="flex shrink-0 items-center justify-between gap-2 border-t border-sky-400/30 bg-sky-500/[0.10] px-3.5 py-2 text-[11.5px] text-sky-100"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
                  <span>Aither Voice listening… speak naturally</span>
                </div>
                {onToggleVoice && (
                  <button
                    type="button"
                    onClick={onToggleVoice}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-100 transition-colors duration-[140ms] hover:bg-sky-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  >
                    <MicOff className="h-3 w-3" />
                    <span>Stop</span>
                  </button>
                )}
              </div>
            )}

            {/* Composer: Shift+Enter newline · Enter send · Esc close */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void sendPrompt(input)
              }}
              className="shrink-0 border-t border-white/[0.08] bg-[#090b10]/96 p-3"
            >
              <div className="flex items-end gap-1.5 rounded-xl border border-white/[0.10] bg-[#07080b]/92 p-1.5 transition-[border-color,box-shadow] duration-[140ms] focus-within:border-sky-400/55 focus-within:ring-2 focus-within:ring-sky-400/15">
                {onToggleVoice && (
                  <button
                    type="button"
                    onClick={onToggleVoice}
                    aria-label={voiceListening ? 'Stop voice input' : 'Start voice input (Alt+V)'}
                    aria-pressed={voiceListening}
                    title={voiceListening ? 'Stop voice input (Alt+V)' : 'Voice input (Alt+V)'}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-[background-color,border-color,color] duration-[140ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                      voiceListening
                        ? 'border-sky-400/70 bg-sky-500/20 text-sky-200 animate-pulse'
                        : 'border-white/[0.09] bg-white/[0.03] text-[#94a3b8] hover:border-white/[0.18] hover:text-white'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                  </button>
                )}
                <textarea
                  ref={composerRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault()
                      e.stopPropagation()
                      e.currentTarget.blur()
                      closeDrawer()
                      return
                    }
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      void sendPrompt(input)
                    }
                  }}
                  placeholder={
                    effectiveEngine === 'a30' && !tierCaps.a30Specialists
                      ? 'Search the web with calm local AitherSearch…'
                      : getCopilotEnginePlaceholder(effectiveEngine, copilotLane, a30Specialist)
                  }
                  aria-label="Aither Copilot message composer"
                  className="max-h-[120px] min-h-[34px] flex-1 resize-none bg-transparent px-2 py-1.5 text-[12.5px] leading-snug text-[#f1f5f9] placeholder:text-[#7b8ba1] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label="Send message"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-semibold text-slate-950 transition-[opacity,transform] duration-[140ms] hover:opacity-95 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45"
                  style={{ backgroundColor: accentHex }}
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 font-mono text-[10px] text-[#7b8ba1]">
                <span>Enter send · Shift+Enter newline</span>
                <span>Esc close</span>
              </div>
            </form>
          </>
        )}

        {/* Body: Apps & MCP */}
        {tab === 'apps' && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const u = mcpUrl.trim()
                if (!/^https?:\/\//i.test(u)) {
                  setMcpError('Enter a valid http:// or https:// MCP App URL.')
                  return
                }
                setMcpError('')
                let title = 'MCP App'
                try {
                  title = `MCP · ${new URL(u).hostname.replace(/^www\./, '')}`
                } catch {
                  /* ignore */
                }
                onMountMcpUi?.(u, title)
                setMcpUrl('')
              }}
              className="space-y-2 rounded-xl border border-white/[0.09] bg-[#090b10]/90 p-3"
            >
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Mount MCP-to-UI Surface
              </div>
              <div className="flex gap-1.5">
                <input
                  value={mcpUrl}
                  onChange={(e) => {
                    setMcpUrl(e.target.value)
                    if (mcpError) setMcpError('')
                  }}
                  placeholder="https://… (MCP App URL)"
                  aria-label="MCP App URL"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.10] bg-[#07080b] px-2.5 py-1.5 font-mono text-[11.5px] text-[#f1f5f9] placeholder:text-[#7b8ba1] focus:border-sky-400/55 focus:outline-none focus:ring-2 focus:ring-sky-400/15"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg px-3 py-1.5 font-mono text-[10.5px] font-semibold text-slate-950 transition-[opacity,transform] duration-[140ms] hover:opacity-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  style={{ backgroundColor: accentHex }}
                >
                  Mount
                </button>
              </div>
              {mcpError && <div className="font-mono text-[10.5px] text-amber-200">{mcpError}</div>}
            </form>

            <div className="space-y-2">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Active Dynamic Apps
              </div>
              {dynamicWindows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/60 p-4 text-center text-[11.5px] text-[#94a3b8]">
                  No dynamic apps open yet. Describe any tool in Assistant to generate one live.
                </div>
              ) : (
                dynamicWindows.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onFocusDynamicWindow?.(w.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#090b10]/90 px-3 py-2.5 text-left transition-[border-color,background-color] duration-[140ms] hover:border-white/[0.18] hover:bg-[#141824]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-medium text-[#f1f5f9]">{w.title}</div>
                      <div className="truncate font-mono text-[10.5px] text-[#94a3b8]">{w.subtitle}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[9.5px] uppercase" style={{ color: w.accent }}>
                      {w.engine}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Body: AG-UI Activity Stream */}
        {tab === 'activity' && (
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3.5 font-mono text-[10.5px]">
            {events.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.10] bg-[#090b10]/60 p-4 text-center text-[11.5px] text-[#94a3b8]">
                Activity stream ready. Every AI synthesis and interface action emits live AG-UI events here.
              </div>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-white/[0.08] bg-[#090b10]/90 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold" style={{ color: accentHex }}>
                      {ev.type}
                    </span>
                    <span className="tabular-nums text-[#7b8ba1]">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[#cbd5e1]">{ev.label}</div>
                </div>
              ))
            )}
          </div>
        )}
      </aside>
    </>
  )
})

export default SpatialCopilotDrawer
