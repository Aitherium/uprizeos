'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   FAIRIES · AUTOMATED RESEARCH & SOFTWARE PLATFORM COMMAND WINDOW

   Aitherium Engineering Dark Glass floating OS command interior (Tier 4):
     Tab 1 · Software Factory — awsh multi-harness sessions, $0 Sovereign
             Fusion lanes, awrise wakes, GitHub PR/runner burndown,
             aitherbench/Harbor evals, and awgit worktrees.
     Tab 2 · Research Engine — Deep Research (dr_* sweeps), Lyra/AitherBrain,
             Math Swarm (Lean 4 / Z3 / SymPy), AitherWorldModel (JEPA),
             Exa/AitherSearch, and 2-hop routed MCP hygiene.
     Tab 3 · 62 Forge Personas & Studios — Filterable roster of all 62 Forge
             agents across 11 divisions + 1-click summon of all 10 native
             awnix Flagship Apps.
     Tab 4 · Silicon & Fleet Fabric — RTX 5090, DGX Spark, Onyx Zero,
             AWS Core, awzeal-3fs KV & MoLoRA, awboot PXE/bootc,
             Swarm100K/a30.sh A2A, and MicroSec SOC.

   Design Doctrine: Aitherium Obsidian DarkGlass (--dg-* live theme tokens,
   Inter + JetBrains Mono, 14px monochrome Lucide icons, zero emojis, hairline
   tables, single-CTA discipline, zero pill-spam, zero teal/cyan, zero
   localhost probing on public static hosts, zero leaked private tailnet IPs).
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Cpu,
  ExternalLink,
  Feather,
  Film,
  FlaskConical,
  Gamepad2,
  GitBranch,
  Globe,
  Hammer,
  Info,
  Layers,
  Loader2,
  Palette,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Shield,
  Sparkles,
  Terminal,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import { OsDrilldownModal, OsSmallActionModal, type DrilldownMetaField, type DrilldownSubItem } from './os-drill-modals'
import {
  AGENT_CAPABILITY_ENVELOPES,
  DECOY_TOOLS_QUARANTINE,
  dispatchPlatformAction,
  fetchNativeAppsCatalog,
  fetchPacksSkillsCatalog,
  fetchPlatformSummary,
  fetchSoftwareFactorySnapshot,
  FLAGSHIP_10_NATIVE_APPS,
  FORGE_62_PERSONAS,
  FORGE_DIVISIONS_ORDER,
  getStaticNativeAppsCatalog,
  getStaticPacksSkillsCatalog,
  getStaticPlatformSummary,
  getStaticSoftwareFactorySnapshot,
  isPlatformBridgeAvailable,
  launchNativeApp,
  MASTER_CATALOG_COUNTS,
  MCP_MAX_ROUTED_SCHEMAS,
  MCP_META_TOOLS,
  runPacksSkillsAction,
  type A2aSpawnWindowSpec,
  type AwgitWorktreeItem,
  type AwshSessionItem,
  type DeepResearchReportItem,
  type ForgeDivisionId,
  type ForgePersonaItem,
  type HarborBenchJobItem,
  type NativeAppCatalogItem,
  type PlatformDispatchAction,
  type PlatformSummaryResponse,
  type PlatformTierId,
  type SoftwareFactorySnapshotResponse,
} from './platform-bridge'

export type FairiesPlatformTab = 'software' | 'research' | 'personas' | 'silicon'

export interface FairiesPlatformChildWindowTarget {
  basicId?: 'terminal' | 'files' | 'browser' | 'a2a_studio' | 'occupysaas' | 'server_manager' | 'openaw' | 'settings'
  url?: string
  title?: string
  agentId?: string
  prompt?: string
}

export interface FairiesResearchSoftwareWindowProps {
  accentHex?: string
  initialTab?: FairiesPlatformTab
  onTabChange?: (tab: FairiesPlatformTab) => void
  onSpawnChildWindow?: (target: FairiesPlatformChildWindowTarget) => void
  onLaunchNativeApp?: (id: string, tier?: PlatformTierId) => void | Promise<void>
  onSpawnAgentWindow?: (spec: A2aSpawnWindowSpec) => void
  onAskAgent?: (agent: string, prompt: string) => void
}

interface DrilldownSelection {
  kind: 'session' | 'report' | 'persona' | 'bench' | 'worktree' | 'fabric'
  id: string
  title: string
  subtitle: string
  statusBadge: string
  description: string
  metadata: DrilldownMetaField[]
  subItemsTitle: string
  subItems: DrilldownSubItem[]
  childActions: Array<{ id: string; label: string; onClick: () => void }>
  followUpAction?: {
    label: string
    modalKind: 'harness' | 'fusion' | 'research' | 'brain' | 'persona'
    defaultTarget?: string
  }
}

const HARNESS_OPTIONS = [
  { id: 'claude', label: 'Claude Code', hint: 'Anthropic CLI multi-file coding harness' },
  { id: 'codex', label: 'Codex CLI', hint: 'OpenAI Codex multi-file coding harness' },
  { id: 'awdk', label: 'awdk Sovereign', hint: '$0 local RTX 5090 + DGX Spark harness' },
  { id: 'gemini', label: 'Gemini CLI', hint: 'Long-context architecture & research harness' },
] as const

const BRAIN_QUICK_QUERIES = [
  'architecture decisions',
  'AitherMesh topology',
  'MCP routing envelopes',
] as const

const TAB_ORDER: readonly FairiesPlatformTab[] = ['software', 'research', 'personas', 'silicon']

export function filterResearchReports(
  reports: readonly DeepResearchReportItem[],
  query: string,
): DeepResearchReportItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...reports]
  return reports.filter(
    (r) =>
      r.title.toLowerCase().includes(q) ||
      (r.query || '').toLowerCase().includes(q) ||
      (r.summary || '').toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q),
  )
}

export function filterForgePersonas(
  personas: readonly ForgePersonaItem[],
  division: 'all' | ForgeDivisionId,
  query: string,
): ForgePersonaItem[] {
  const q = query.trim().toLowerCase()
  return personas.filter((p) => {
    if (division !== 'all' && p.division !== division) return false
    if (!q) return true
    return (
      p.id.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.division.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q)
    )
  })
}

function FlagshipStudioIcon({ id }: { id: string }) {
  const cls =
    'h-3.5 w-3.5 shrink-0 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] group-hover:text-[var(--dg-accent,#38bdf8)]'
  switch (id) {
    case 'atlas':
      return <Compass className={cls} strokeWidth={1.6} />
    case 'iris':
      return <Palette className={cls} strokeWidth={1.6} />
    case 'saga':
      return <BookOpen className={cls} strokeWidth={1.6} />
    case 'demi':
      return <Hammer className={cls} strokeWidth={1.6} />
    case 'vera':
      return <Feather className={cls} strokeWidth={1.6} />
    case 'hera':
      return <Radio className={cls} strokeWidth={1.6} />
    case 'eusyra-studio':
      return <Film className={cls} strokeWidth={1.6} />
    case 'darkmatter-engine':
      return <Atom className={cls} strokeWidth={1.6} />
    case 'dark-matters':
      return <Gamepad2 className={cls} strokeWidth={1.6} />
    case 'aithernet':
      return <Globe className={cls} strokeWidth={1.6} />
    default:
      return <Layers className={cls} strokeWidth={1.6} />
  }
}

function StatusDot({ online, warn }: { online?: boolean; warn?: boolean }) {
  const color = online
    ? 'var(--dg-accent, #38bdf8)'
    : warn
      ? 'var(--dg-warn, #f5a642)'
      : 'var(--dg-muted, #7b8ba1)'
  const shadow = online
    ? '0 0 8px var(--dg-glow, rgba(56, 189, 248, 0.5))'
    : warn
      ? '0 0 6px rgba(245, 166, 66, 0.4)'
      : 'none'
  return (
    <span
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-[140ms]"
      style={{ backgroundColor: color, boxShadow: shadow }}
    />
  )
}

const ForgePersonaRow = memo(function ForgePersonaRow({
  persona,
  namespaces,
  activeAccent,
  focusRingCls,
  isBusy,
  doneLabel,
  onInspect,
  onSummon,
}: {
  persona: ForgePersonaItem
  namespaces: string | null
  activeAccent: string
  focusRingCls: string
  isBusy: boolean
  doneLabel: string | null
  onInspect: (p: ForgePersonaItem) => void
  onSummon: (p: ForgePersonaItem) => void
}) {
  return (
    <div
      data-forge-persona={persona.id}
      className="group flex items-start justify-between gap-3 px-4 py-2.5 transition-colors duration-[140ms] hover:bg-white/[0.03]"
    >
      <button
        type="button"
        onClick={() => onInspect(persona)}
        className={`min-w-0 flex-1 rounded-md text-left ${focusRingCls}`}
      >
        <div className="flex items-center gap-2">
          <span className="truncate text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
            {persona.name}
          </span>
          <span className="font-mono text-[10.5px]" style={{ color: activeAccent }}>
            @{persona.id}
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--dg-muted,#7b8ba1)]">
            {persona.division}
          </span>
        </div>
        <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">{persona.role}</p>
        {namespaces && (
          <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
            {namespaces}
          </div>
        )}
      </button>
      <div className="flex shrink-0 items-center gap-1.5 pt-0.5 font-mono text-[10.5px]">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onSummon(persona)}
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 transition-colors duration-[140ms] disabled:opacity-45 ${focusRingCls} ${
            doneLabel
              ? 'border-[#34d399]/45 bg-[#34d399]/10 text-[#34d399]'
              : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:border-white/[0.14] hover:text-[var(--dg-accent,#38bdf8)] group-hover:text-[var(--dg-fg-dim,#94a3b8)]'
          }`}
        >
          {isBusy ? (
            <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" />
          ) : doneLabel ? (
            <Check className="h-3 w-3" />
          ) : null}
          <span>{doneLabel || (persona.flagship_app ? 'Launch' : 'Summon')}</span>
        </button>
        <button
          type="button"
          aria-label={`Inspect ${persona.name}`}
          onClick={() => onInspect(persona)}
          className={`rounded-md p-1 text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
        >
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-[140ms] group-hover:translate-x-0.5"
            strokeWidth={1.6}
          />
        </button>
      </div>
    </div>
  )
})

function FairiesResearchSoftwareWindowImpl({
  accentHex,
  initialTab = 'software',
  onTabChange,
  onSpawnChildWindow,
  onLaunchNativeApp,
  onAskAgent,
}: FairiesResearchSoftwareWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const activeAccent = accentHex ? `var(--dg-accent, ${accentHex})` : 'var(--dg-accent, #38bdf8)'

  const [tab, setTab] = useState<FairiesPlatformTab>(initialTab)
  const [liveBridge, setLiveBridge] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [recentConfirm, setRecentConfirm] = useState<{ key: string; label: string } | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(null)

  const [summary, setSummary] = useState<PlatformSummaryResponse>(() => getStaticPlatformSummary())
  const [factory, setFactory] = useState<SoftwareFactorySnapshotResponse>(() => getStaticSoftwareFactorySnapshot())
  const [nativeApps, setNativeApps] = useState<NativeAppCatalogItem[]>(
    () => getStaticNativeAppsCatalog({ kind: 'flagship' }).apps || [...FLAGSHIP_10_NATIVE_APPS],
  )
  const [personas, setPersonas] = useState<ForgePersonaItem[]>(
    () => getStaticPacksSkillsCatalog('personas').personas || [...FORGE_62_PERSONAS],
  )

  const [divisionFilter, setDivisionFilter] = useState<'all' | ForgeDivisionId>('all')
  const [personaSearch, setPersonaSearch] = useState('')
  const [reportSearch, setReportSearch] = useState('')

  const [brainQuery, setBrainQuery] = useState('')
  const [brainResult, setBrainResult] = useState<string | null>(null)

  const [drill, setDrill] = useState<DrilldownSelection | null>(null)
  const [modalKind, setModalKind] = useState<'harness' | 'fusion' | 'research' | 'brain' | 'persona' | null>(null)
  const [modalHarness, setModalHarness] = useState<string>('awdk')
  const [modalPrompt, setModalPrompt] = useState('')
  const [modalRepo, setModalRepo] = useState('~/dev/AitherOS-Fresh')
  const [modalEngine, setModalEngine] = useState<'deep_research' | 'lyra_brain' | 'math_swarm' | 'world_model' | 'exa'>('deep_research')
  const [modalTargetPersona, setModalTargetPersona] = useState<string>('atlas')

  const tabButtonRefs = useRef<Record<FairiesPlatformTab, HTMLButtonElement | null>>({
    software: null,
    research: null,
    personas: null,
    silicon: null,
  })

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (!recentConfirm) return
    const timer = window.setTimeout(() => setRecentConfirm(null), 2400)
    return () => window.clearTimeout(timer)
  }, [recentConfirm])

  useEffect(() => {
    if (!banner || banner.kind === 'err') return
    const timer = window.setTimeout(() => setBanner(null), 7000)
    return () => window.clearTimeout(timer)
  }, [banner])

  const selectTab = (next: FairiesPlatformTab) => {
    setTab(next)
    onTabChange?.(next)
  }

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, current: FairiesPlatformTab) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const idx = TAB_ORDER.indexOf(current)
    const delta = e.key === 'ArrowRight' ? 1 : -1
    const nextTab = TAB_ORDER[(idx + delta + TAB_ORDER.length) % TAB_ORDER.length]
    selectTab(nextTab)
    tabButtonRefs.current[nextTab]?.focus()
  }

  const refreshAll = useCallback(async (force = false) => {
    if (!isPlatformBridgeAvailable()) {
      setLiveBridge(false)
      setSummary(getStaticPlatformSummary())
      setFactory(getStaticSoftwareFactorySnapshot())
      setNativeApps(getStaticNativeAppsCatalog({ kind: 'flagship' }).apps || [...FLAGSHIP_10_NATIVE_APPS])
      setPersonas(getStaticPacksSkillsCatalog('personas').personas || [...FORGE_62_PERSONAS])
      return
    }
    setLoading(true)
    try {
      const [sumRes, facRes, appRes, psRes] = await Promise.all([
        fetchPlatformSummary(force),
        fetchSoftwareFactorySnapshot(force),
        fetchNativeAppsCatalog({ kind: 'flagship' }),
        fetchPacksSkillsCatalog('personas'),
      ])
      let anyLive = false
      if (sumRes.ok && sumRes.data) {
        setSummary(sumRes.data)
        anyLive = true
      }
      if (facRes.ok && facRes.data) {
        setFactory(facRes.data)
        anyLive = true
      }
      if (appRes.ok && Array.isArray(appRes.data?.apps) && appRes.data.apps.length > 0) {
        setNativeApps(appRes.data.apps)
        anyLive = true
      }
      if (psRes.ok && Array.isArray(psRes.data?.personas) && psRes.data.personas.length > 0) {
        setPersonas(psRes.data.personas)
        anyLive = true
      }
      setLiveBridge(anyLive)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshAll(false)
  }, [refreshAll])

  const handleSummonNativeApp = useCallback(
    async (app: NativeAppCatalogItem) => {
      const key = `app:${app.id}`
      setBusy(key)
      try {
        if (onLaunchNativeApp) {
          await onLaunchNativeApp(app.id, 'fairies')
          setRecentConfirm({ key, label: app.running ? 'Focused' : 'Launched' })
          setBanner({ kind: 'ok', text: `Summoned ${app.name} (${app.id}) via FAIRIES host.` })
          return
        }
        if (isPlatformBridgeAvailable()) {
          const res = await launchNativeApp(app.id, 'fairies')
          if (res.ok) {
            setRecentConfirm({ key, label: res.data?.focused ? 'Focused' : 'Launched' })
            setBanner({
              kind: 'ok',
              text: `${app.name} ${res.data?.focused ? 'focused' : 'launched'} via ${res.data?.method || 'awnix'}.`,
            })
            void refreshAll(true)
            return
          }
          setBanner({ kind: 'err', text: res.error || `Failed to launch ${app.name}.` })
          return
        }
        if (app.cloud_url && onSpawnChildWindow) {
          onSpawnChildWindow({ url: app.cloud_url, title: `${app.name} · Flagship Surface` })
          setRecentConfirm({ key, label: 'Opened' })
          setBanner({ kind: 'info', text: `Opened ${app.name} in OS Browser (preview · connect awnix0 for native Wayland window).` })
        } else {
          setBanner({ kind: 'info', text: `${app.name} (${app.exec_hint || app.id}) requires awnix0 host for native launch.` })
        }
      } finally {
        setBusy(null)
      }
    },
    [onLaunchNativeApp, onSpawnChildWindow, refreshAll],
  )

  const handleDispatch = useCallback(
    async (
      action: PlatformDispatchAction,
      payload: Record<string, unknown>,
      label: string,
      busyKeyOverride?: string,
    ) => {
      const activeKey = busyKeyOverride || `dispatch:${action}`
      setBusy(activeKey)
      try {
        if (isPlatformBridgeAvailable()) {
          const res = await dispatchPlatformAction(action, payload)
          if (res.ok) {
            setRecentConfirm({ key: activeKey, label: 'Dispatched' })
            setBanner({
              kind: 'ok',
              text: `${label} dispatched (${res.data?.status || 'ok'} · $${Number(res.data?.cost_usd ?? 0).toFixed(2)}).`,
            })
            void refreshAll(true)
            return true
          }
          setBanner({ kind: 'err', text: res.error || `${label} dispatch failed.` })
          return false
        }

        const nowIso = new Date().toISOString().slice(0, 10)
        if (action === 'spawn_harness') {
          const newSess: AwshSessionItem = {
            id: `awsh-${Date.now().toString(36)}`,
            harness: String(payload.harness || 'awdk'),
            title: String(payload.prompt || payload.title || 'New FAIRIES coding session'),
            cwd: String(payload.cwd || '~/dev/AitherOS-Fresh'),
            status: 'queued',
            branch: 'develop',
            started_at: nowIso,
          }
          setFactory((prev) => ({
            ...prev,
            awsh: {
              ...prev.awsh,
              sessions_count: (prev.awsh?.sessions?.length || 0) + 1,
              sessions: [newSess, ...(prev.awsh?.sessions || [])],
            },
          }))
        } else if (action === 'start_research') {
          const newRep: DeepResearchReportItem = {
            id: `dr-${Date.now().toString(36)}`,
            title: String(payload.query || 'Deep Research Sweep'),
            query: String(payload.query || ''),
            citations_count: 12,
            created_at: nowIso,
            summary: `Sweep staged via ${String(payload.engine || 'deep_research')} — connect awnix0 for live multi-page extraction and Fusion QA synthesis.`,
          }
          setFactory((prev) => ({
            ...prev,
            research: {
              ...prev.research,
              deep_research: {
                ...prev.research?.deep_research,
                reports_count: (prev.research?.deep_research?.reports_count || 0) + 1,
                recent_reports: [newRep, ...(prev.research?.deep_research?.recent_reports || [])],
              },
            },
          }))
        } else if (action === 'query_brain') {
          setBrainResult(
            `Lyra / AitherBrain ready for "${String(payload.query || '')}". Connect awnix0 for live SQLite FTS5 + AitherGraph citation retrieval.`,
          )
        }
        setRecentConfirm({ key: activeKey, label: 'Staged' })
        setBanner({
          kind: 'info',
          text: `${label} staged in preview · connect awnix0 for live execution ($0.00 sovereign).`,
        })
        return true
      } finally {
        setBusy(null)
      }
    },
    [refreshAll],
  )

  const handleSummonPersona = useCallback(
    async (persona: ForgePersonaItem, directive?: string) => {
      const key = `persona:${persona.id}`
      setBusy(key)
      try {
        if (persona.flagship_app && onLaunchNativeApp && isPlatformBridgeAvailable()) {
          await onLaunchNativeApp(persona.flagship_app, 'fairies')
          setRecentConfirm({ key, label: 'Launched' })
          setBanner({ kind: 'ok', text: `Summoned @${persona.id} via flagship app ${persona.flagship_app}.` })
          return
        }
        if (isPlatformBridgeAvailable()) {
          const res = await runPacksSkillsAction('personas', persona.id, 'summon_persona')
          if (res.ok) {
            setRecentConfirm({ key, label: 'Summoned' })
            setBanner({ kind: 'ok', text: `Summoned @${persona.id} (${res.data?.method || 'awsh'}).` })
            return
          }
        }
        if (onAskAgent) {
          onAskAgent(persona.id, directive || `Summon @${persona.id} (${persona.division}) for FAIRIES platform task`)
        }
        setRecentConfirm({ key, label: 'Queued' })
        setBanner({
          kind: 'info',
          text: `Summoned @${persona.id} (${persona.division}) · ${bridgeAvailable ? 'dispatched' : 'preview · connect awnix0 for live launch'}.`,
        })
      } finally {
        setBusy(null)
      }
    },
    [bridgeAvailable, onAskAgent, onLaunchNativeApp],
  )

  const openSessionDrill = (s: AwshSessionItem) => {
    setDrill({
      kind: 'session',
      id: s.id,
      title: s.title || s.id,
      subtitle: `awsh · harness=${s.harness || 'awdk'} · branch=${s.branch || 'main'}`,
      statusBadge: s.status || 'queued',
      description: `Multi-harness session running under awsh in ${s.cwd || '~/dev/AitherOS-Fresh'}. Isolated worktree + awgit lease protection prevents concurrent merge conflicts.`,
      metadata: [
        { label: 'Session ID', value: s.id, mono: true },
        { label: 'Harness', value: s.harness || 'awdk', mono: true },
        { label: 'Worktree', value: s.cwd || '~/dev/AitherOS-Fresh', mono: true },
        { label: 'Branch', value: s.branch || 'develop', mono: true },
        { label: 'Execution Cost', value: s.harness === 'awdk' ? '$0.00 Sovereign' : 'Scoped Harness', mono: true },
      ],
      subItemsTitle: 'Session Pipeline & Controls',
      subItems: [
        { id: 's1', title: 'awgit lease guard', subtitle: 'Single-owner branch lock active', badge: 'ACTIVE' },
        { id: 's2', title: '3-Step LoRA Tool Route', subtitle: ':intent-slot-router -> :tool-reach -> :ignis', badge: 'ROUTED' },
      ],
      childActions: [
        {
          id: 'open-term',
          label: 'Open Terminal',
          onClick: () => onSpawnChildWindow?.({ basicId: 'terminal', title: `awsh · ${s.id}` }),
        },
        {
          id: 'open-files',
          label: 'Open Files',
          onClick: () => onSpawnChildWindow?.({ basicId: 'files', title: s.cwd || 'Workspace Files' }),
        },
      ],
      followUpAction: { label: 'Spawn Follow-Up Harness', modalKind: 'harness' },
    })
  }

  const openFusionLaneDrill = (lane: { id: string; label?: string; model?: string; url?: string; ok?: boolean; active_slots?: number }) => {
    setDrill({
      kind: 'fabric',
      id: lane.id,
      title: lane.label || lane.id,
      subtitle: `$0 Sovereign Fusion Lane · ${lane.model || 'sovereign'}`,
      statusBadge: lane.ok ? 'LIVE' : 'IDLE',
      description: `Zero-cost sovereign compute lane serving local inference and build verification tasks with deterministic receipts.`,
      metadata: [
        { label: 'Lane ID', value: lane.id, mono: true },
        { label: 'Model Posture', value: lane.model || 'sovereign', mono: true },
        { label: 'Active Slots', value: String(lane.active_slots ?? 0), mono: true },
        { label: 'Marginal Cost', value: '$0.00 Sovereign', mono: true },
      ],
      subItemsTitle: 'Lane Guarantees',
      subItems: [
        { id: 'fl1', title: 'Local-First Routing', subtitle: 'Zero cloud token egress for sovereign presets', badge: '$0.00' },
        { id: 'fl2', title: 'KV Prefix Cache', subtitle: 'awzeal-3fs shared prefix reuse across multi-turn runs', badge: 'ACTIVE' },
      ],
      childActions: [
        {
          id: 'open-lane-shell',
          label: 'Open Shell',
          onClick: () => onSpawnChildWindow?.({ basicId: 'terminal', title: `Fusion · ${lane.label || lane.id}` }),
        },
      ],
      followUpAction: { label: 'Dispatch Sovereign Fusion Run', modalKind: 'fusion' },
    })
  }

  const openReportDrill = (r: DeepResearchReportItem) => {
    setDrill({
      kind: 'report',
      id: r.id,
      title: r.title,
      subtitle: `Deep Research · ${r.citations_count ?? 0} citations · ${r.created_at || 'recent'}`,
      statusBadge: `${r.citations_count ?? 0} citations`,
      description: r.summary || 'Cited Deep Research synthesis report grounded in local cache and Fusion QA.',
      metadata: [
        { label: 'Report ID', value: r.id, mono: true },
        { label: 'Query', value: r.query || r.title },
        { label: 'Citations', value: String(r.citations_count ?? 0), mono: true },
        { label: 'Engine', value: 'dr_* + Lyra / AitherBrain', mono: true },
      ],
      subItemsTitle: 'Grounded Research Artifacts & Sources',
      subItems: [
        { id: 'c1', title: 'Multi-angle web sweep + cached extraction', subtitle: 'Keyless sweep via AitherSearch + Exa', badge: 'VERIFIED' },
        { id: 'c2', title: 'Citable knowledge graph nodes', subtitle: 'Indexed in Lyra / AitherBrain SQLite FTS5', badge: 'GRAPH' },
        { id: 'c3', title: 'Fusion QA synthesis ($0 local lane)', subtitle: 'RTX 5090 / DGX Spark sovereign verification', badge: '$0.00' },
      ],
      childActions: [
        {
          id: 'open-mcp',
          label: 'Open MCP Studio',
          onClick: () => onSpawnChildWindow?.({ basicId: 'a2a_studio', title: 'A2A · MCP-to-UI Studio' }),
        },
        {
          id: 'open-a30',
          label: 'Open a30.sh',
          onClick: () => onSpawnChildWindow?.({ url: 'https://a30.sh', title: 'a30.sh · A2A Command' }),
        },
      ],
      followUpAction: { label: 'Run Follow-Up Sweep', modalKind: 'research' },
    })
  }

  const openPersonaDrill = useCallback(
    (p: ForgePersonaItem) => {
      const env = AGENT_CAPABILITY_ENVELOPES[p.id]
      const namespaces = env?.allowed_namespaces || p.allowed_namespaces || [`${p.id}.*`]
      setDrill({
        kind: 'persona',
        id: p.id,
        title: `${p.name} (@${p.id})`,
        subtitle: `Division: ${p.division} · ${p.flagship_app ? `Flagship App: ${p.flagship_app}` : 'Forge Specialist Agent'}`,
        statusBadge: p.division.toUpperCase(),
        description: p.role,
        metadata: [
          { label: 'Agent Handle', value: `@${p.id}`, mono: true },
          { label: 'Division', value: p.division, mono: true },
          { label: 'Envelope Cap', value: `${env?.max_tools ?? 24} tools max (routed top 8)`, mono: true },
          { label: 'Allowed Namespaces', value: namespaces.join(', '), mono: true },
          { label: 'Flagship Surface', value: p.flagship_app || 'awsh / A2A dynamic window', mono: true },
        ],
        subItemsTitle: '6-Layer MCP & LoRA Execution Contract',
        subItems: [
          { id: 'l1', title: 'Step 1 · :intent-slot-router', subtitle: `Routes matching intents into @${p.id} envelope (${namespaces[0]})`, badge: 'LORA-1' },
          { id: 'l2', title: 'Step 2 · :tool-reach', subtitle: 'Schema-strict aither_call JSON + 1 automatic self-repair retry', badge: 'LORA-2' },
          { id: 'l3', title: 'Step 3 · :ignis Verifier', subtitle: 'Post-condition check — Read-Auto <=4 hops, Write-Gated Decision Card', badge: 'LORA-3' },
        ],
        childActions: [
          {
            id: 'summon-now',
            label: p.flagship_app ? `Launch ${p.flagship_app}` : `Summon @${p.id}`,
            onClick: () => void handleSummonPersona(p),
          },
          {
            id: 'open-studio',
            label: 'Open A2A · MCP Studio',
            onClick: () => onSpawnChildWindow?.({ basicId: 'a2a_studio', title: `MCP Envelope · @${p.id}` }),
          },
        ],
        followUpAction: { label: `Send Directive to @${p.id}`, modalKind: 'persona', defaultTarget: p.id },
      })
    },
    [handleSummonPersona, onSpawnChildWindow],
  )

  const handleSummonPersonaClick = useCallback(
    (p: ForgePersonaItem) => {
      void handleSummonPersona(p)
    },
    [handleSummonPersona],
  )

  const openBenchDrill = (job: HarborBenchJobItem) => {
    setDrill({
      kind: 'bench',
      id: job.id,
      title: job.suite || job.id,
      subtitle: `Harbor / aitherbench Eval · model=${job.model || 'sovereign'}`,
      statusBadge: job.status || 'queued',
      description: `Containerized benchmark run (${job.suite}) evaluated against sovereign local weights with verifiable receipts.`,
      metadata: [
        { label: 'Job ID', value: job.id, mono: true },
        { label: 'Suite', value: job.suite || 'Harbor 0.25' },
        { label: 'Model', value: job.model || 'aitherzeal-35b', mono: true },
        { label: 'Score / Gate', value: job.score || 'Pending', mono: true },
      ],
      subItemsTitle: 'Verification Gates',
      subItems: [
        { id: 'b1', title: 'Container Isolation', subtitle: 'Zero host leakage, deterministic seed', badge: 'HARBOR' },
        { id: 'b2', title: 'Dual-Ledger Cost Transparency', subtitle: '$0.00 marginal local GPU compute', badge: '$0.00' },
      ],
      childActions: [
        {
          id: 'open-term-bench',
          label: 'Open Eval Terminal',
          onClick: () => onSpawnChildWindow?.({ basicId: 'terminal', title: `aitherbench · ${job.id}` }),
        },
      ],
      followUpAction: { label: 'Run Sovereign Fusion Check', modalKind: 'fusion' },
    })
  }

  const openWorktreeDrill = (wt: AwgitWorktreeItem) => {
    setDrill({
      kind: 'worktree',
      id: wt.name,
      title: `awgit · ${wt.name}`,
      subtitle: `Branch: ${wt.branch || 'main'} · HEAD ${wt.head || 'clean'}`,
      statusBadge: wt.dirty ? 'DIRTY' : 'CLEAN',
      description: `Isolated git worktree at ${wt.path || wt.name} coordinated with awgit file leases for multi-agent parallel shipping.`,
      metadata: [
        { label: 'Worktree', value: wt.name, mono: true },
        { label: 'Path', value: wt.path || wt.name, mono: true },
        { label: 'Branch', value: wt.branch || 'main', mono: true },
        { label: 'HEAD', value: wt.head || '—', mono: true },
      ],
      subItemsTitle: 'Worktree Actions',
      subItems: [
        { id: 'w1', title: 'Lease-safe multi-agent editing', subtitle: 'No concurrent edits to shared files', badge: 'AWGIT' },
      ],
      childActions: [
        {
          id: 'open-wt-files',
          label: 'Browse Files',
          onClick: () => onSpawnChildWindow?.({ basicId: 'files', title: wt.name }),
        },
        {
          id: 'open-wt-term',
          label: 'Open Shell',
          onClick: () => onSpawnChildWindow?.({ basicId: 'terminal', title: `awgit · ${wt.name}` }),
        },
      ],
      followUpAction: { label: 'Spawn Harness in Worktree', modalKind: 'harness' },
    })
  }

  const openSiliconNodeDrill = (item: {
    id: string
    title: string
    routeLabel: string
    hw: string
    node?: { ok?: boolean; model?: string; active_slots?: number }
  }) => {
    setDrill({
      kind: 'fabric',
      id: item.id,
      title: item.title,
      subtitle: `${item.hw} · ${item.routeLabel}`,
      statusBadge: item.node?.ok ? 'ONLINE' : 'IDLE',
      description: `Sovereign AitherMesh compute peer (${item.hw}) running ${item.node?.model || 'sovereign'} weights with encrypted WireGuard transport.`,
      metadata: [
        { label: 'Node Role', value: item.title },
        { label: 'Hardware', value: item.hw },
        { label: 'Active Model', value: item.node?.model || 'sovereign', mono: true },
        { label: 'Mesh Route', value: item.routeLabel, mono: true },
        { label: 'Active Slots', value: String(item.node?.active_slots ?? 0), mono: true },
      ],
      subItemsTitle: 'Silicon Telemetry & Controls',
      subItems: [
        { id: 'sn1', title: 'AitherMesh Encrypted Link', subtitle: 'Zero-trust WireGuard peer transport', badge: 'MESH' },
        { id: 'sn2', title: 'Sovereign Compute Ledger', subtitle: '$0.00 marginal local execution', badge: '$0.00' },
      ],
      childActions: [
        {
          id: 'open-sm',
          label: 'Server Manager',
          onClick: () => onSpawnChildWindow?.({ basicId: 'server_manager', title: 'Server Manager' }),
        },
        {
          id: 'open-shell-node',
          label: 'Open Shell',
          onClick: () => onSpawnChildWindow?.({ basicId: 'terminal', title: item.title }),
        },
      ],
      followUpAction: { label: 'Run Sovereign Fusion Check', modalKind: 'fusion' },
    })
  }

  const filteredPersonas = useMemo(
    () => filterForgePersonas(personas, divisionFilter, personaSearch),
    [divisionFilter, personaSearch, personas],
  )

  const divisionCounts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const d of FORGE_DIVISIONS_ORDER) map[d] = 0
    for (const p of personas) map[p.division] = (map[p.division] || 0) + 1
    return map
  }, [personas])

  const counts = summary.catalog_counts || MASTER_CATALOG_COUNTS
  const sessions = factory.awsh?.sessions || []
  const fusionLanes = factory.fusion_sovereign?.lanes || []
  const awriseJobs = factory.awrise?.jobs || summary.awrise?.jobs || []
  const worktrees = factory.worktrees || []
  const harborJobs = factory.benchmarks?.harbor_jobs || []
  const recentReports = factory.research?.deep_research?.recent_reports || []
  const filteredReports = useMemo(
    () => filterResearchReports(recentReports, reportSearch),
    [recentReports, reportSearch],
  )
  const silicon = summary.silicon || {}
  const occupysaasUnits = summary.occupysaas_units || []
  const activeUnitsCount = occupysaasUnits.filter((u) => u.active).length
  const reachScore = summary.mcp_gateway?.tool_reach_score ?? 97.4

  const submitModal = async () => {
    if (!modalKind) return
    const q = modalPrompt.trim()
    if (modalKind === 'harness') {
      await handleDispatch(
        'spawn_harness',
        { harness: modalHarness, prompt: q || `Launch ${modalHarness} coding session`, cwd: modalRepo },
        `Harness (${modalHarness})`,
      )
    } else if (modalKind === 'fusion') {
      await handleDispatch(
        'run_fusion_sovereign',
        { preset: 'sovereign', prompt: q || 'Run $0 Sovereign Fusion verification pass' },
        '$0 Sovereign Fusion',
      )
    } else if (modalKind === 'research') {
      await handleDispatch(
        'start_research',
        { engine: modalEngine, query: q || 'Multi-angle sovereign architecture synthesis' },
        `Research (${modalEngine})`,
      )
    } else if (modalKind === 'brain') {
      await handleDispatch('query_brain', { query: q || 'recent architecture decisions' }, 'Lyra Brain Query')
    } else if (modalKind === 'persona') {
      const target = personas.find((p) => p.id === modalTargetPersona) || personas[0]
      if (target) await handleSummonPersona(target, q)
    }
    setModalKind(null)
    setModalPrompt('')
  }

  const surfaceBg = 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)'
  const deepBg = 'var(--dg-bg-deep, #07080b)'
  const sectionStyle = {
    backgroundColor: surfaceBg,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
    contain: 'layout paint' as const,
  } as const
  const focusRingCls =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)] focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'
  const ghostBtnCls = `inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`
  const secondaryActionCls = `inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${focusRingCls}`

  return (
    <div
      data-fairies-platform-command="true"
      className="relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--dg-fg,#f1f5f9)]"
      style={{ backgroundColor: deepBg, contain: 'layout paint' }}
    >
      {/* ── Architectural Obsidian Header ── */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3"
        style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
            FAIRIES · Platform Command
          </h2>
          <span
            data-fairies-bridge-badge="true"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2 py-0.5 font-mono text-[10.5px] tracking-[0.03em] text-[var(--dg-fg-dim,#94a3b8)]"
          >
            <StatusDot online={liveBridge} warn={!liveBridge} />
            <span>{liveBridge ? 'live · awnix0' : 'preview · connect awnix0'}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <button
            type="button"
            data-fairies-open-a30="true"
            onClick={() => onSpawnChildWindow?.({ url: 'https://a30.sh', title: 'a30.sh · A2A Command' })}
            className={ghostBtnCls}
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>a30.sh</span>
          </button>
          <button
            type="button"
            data-fairies-open-mcp="true"
            onClick={() => onSpawnChildWindow?.({ basicId: 'a2a_studio', title: 'A2A · MCP-to-UI Studio' })}
            className={ghostBtnCls}
          >
            <Wrench className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>MCP Studio</span>
          </button>
          <button
            type="button"
            data-fairies-open-shell="true"
            onClick={() => onSpawnChildWindow?.({ basicId: 'terminal', title: 'awsh · Sovereign Shell' })}
            className={ghostBtnCls}
          >
            <Terminal className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Shell</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAll(true)}
            className={ghostBtnCls}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--dg-accent,#38bdf8)] motion-reduce:animate-none" strokeWidth={1.6} />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* ── Compact Hairline KPI Strip (tabular-nums) ── */}
      <div
        data-fairies-kpi-strip="true"
        className="grid shrink-0 grid-cols-2 border-b border-white/[0.07] bg-white/[0.015] font-mono text-[11px] tabular-nums sm:grid-cols-5 sm:divide-x sm:divide-white/[0.06]"
      >
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Modules</span>
          <span className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">{counts.mcp_modules} MCP</span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Tools</span>
          <span className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">{counts.mcp_tools.toLocaleString()}</span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Personas</span>
          <span className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
            {counts.personas} / {counts.divisions} div
          </span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Sovereign</span>
          <span className="text-[12.5px] font-medium text-[#34d399]">
            ${Number(factory.fusion_sovereign?.cost_usd ?? 0).toFixed(2)}
          </span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Tool Reach</span>
          <span className="text-[12.5px] font-medium" style={{ color: activeAccent }}>
            {reachScore.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* ── Quiet Semantic Feedback Line ── */}
      {banner && (
        <div
          data-fairies-banner="true"
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.03] px-5 py-2 font-mono text-[11px]"
          style={{
            color:
              banner.kind === 'err'
                ? 'var(--dg-urgent, #f87171)'
                : banner.kind === 'ok'
                  ? activeAccent
                  : 'var(--dg-fg-dim, #94a3b8)',
          }}
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            {banner.kind === 'err' ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            ) : banner.kind === 'ok' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            ) : (
              <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            )}
            <span className="truncate">{banner.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className={`rounded-md p-0.5 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* ── Underline Segmented Tabs (WAI-ARIA Tablist + Arrow Key Nav) ── */}
      <div
        role="tablist"
        aria-label="FAIRIES Platform Command sections"
        className="flex shrink-0 items-center gap-6 overflow-x-auto border-b border-white/[0.08] px-5"
      >
        {(
          [
            { id: 'software' as FairiesPlatformTab, label: 'Software Factory', count: sessions.length, icon: Terminal },
            { id: 'research' as FairiesPlatformTab, label: 'Research Engine', count: recentReports.length, icon: FlaskConical },
            { id: 'personas' as FairiesPlatformTab, label: 'Forge Personas & Studios', count: personas.length, icon: Users },
            { id: 'silicon' as FairiesPlatformTab, label: 'Silicon & Fleet Fabric', count: 4, icon: Cpu },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabButtonRefs.current[item.id] = el
              }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`fairies-panel-${item.id}`}
              data-fairies-tab={item.id}
              onClick={() => selectTab(item.id)}
              onKeyDown={(e) => handleTabKeyDown(e, item.id)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-[12.5px] font-medium transition-colors duration-[140ms] ${focusRingCls} ${
                active
                  ? 'text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
              }`}
              style={active ? { borderBottomColor: activeAccent } : undefined}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.6} style={active ? { color: activeAccent } : undefined} />
              <span>{item.label}</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                {item.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── Tab Viewport ── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {/* ════════════════════════════════════════════════════════════════
            TAB 1 · SOFTWARE FACTORY
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'software' && (
          <div id="fairies-panel-software" role="tabpanel" className="space-y-5" data-fairies-panel="software">
            {/* Single-CTA Command Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button
                  type="button"
                  data-action-spawn-harness="true"
                  onClick={() => {
                    setModalHarness('awdk')
                    setModalPrompt('')
                    setModalKind('harness')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold text-[#07080b] transition-opacity duration-[140ms] hover:opacity-92 ${focusRingCls}`}
                  style={{
                    backgroundColor: activeAccent,
                    boxShadow: '0 0 18px var(--dg-glow, rgba(56, 189, 248, 0.24))',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
                  <span>Spawn Harness</span>
                </button>
                <button
                  type="button"
                  data-action-run-fusion="true"
                  disabled={busy === 'dispatch:run_fusion_sovereign'}
                  onClick={() => {
                    setModalPrompt('Run $0 Sovereign Fusion build + verification pass')
                    setModalKind('fusion')
                  }}
                  className={secondaryActionCls}
                >
                  {busy === 'dispatch:run_fusion_sovereign' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.6} />
                  ) : (
                    <Zap className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                  )}
                  <span>Run Sovereign Fusion ($0)</span>
                </button>
                <button
                  type="button"
                  data-action-trigger-wake="true"
                  disabled={busy === 'dispatch:trigger_wake'}
                  onClick={() =>
                    void handleDispatch(
                      'trigger_wake',
                      { job: awriseJobs[0]?.name || 'pr-burndown-triage' },
                      `awrise Wake (${awriseJobs[0]?.name || 'pr-burndown-triage'})`,
                    )
                  }
                  className={secondaryActionCls}
                >
                  {busy === 'dispatch:trigger_wake' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.6} />
                  ) : (
                    <Play className="h-3.5 w-3.5" strokeWidth={1.6} />
                  )}
                  <span>Trigger Wake</span>
                </button>
                <button
                  type="button"
                  data-action-open-shell="true"
                  onClick={() => onSpawnChildWindow?.({ basicId: 'terminal', title: 'awsh · Multi-Harness Shell' })}
                  className={secondaryActionCls}
                >
                  <Terminal className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Open Shell</span>
                </button>
              </div>
              <div className="font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                harnesses: {(factory.awsh?.harnesses_installed || ['claude', 'codex', 'awdk', 'gemini']).join(' · ')}
              </div>
            </div>

            {/* Primary Hairline Grid: awsh Sessions + $0 Sovereign Fusion Lanes */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={sectionStyle}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                    <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--dg-fg,#f1f5f9)]">
                      awsh (:8362) Multi-Harness Sessions
                    </h3>
                  </div>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                    {sessions.length} active
                  </span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {sessions.length === 0 ? (
                    <div className="px-4 py-6 text-center text-[12px] text-[var(--dg-muted,#7b8ba1)]">
                      No active harness sessions yet — use <span className="text-[var(--dg-fg,#f1f5f9)]">Spawn Harness</span> above to launch one.
                    </div>
                  ) : (
                    sessions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        data-awsh-session={s.id}
                        onClick={() => openSessionDrill(s)}
                        className={`group flex w-full items-center justify-between gap-3 border-l-2 border-l-transparent px-4 py-2.5 text-left transition-colors duration-[140ms] hover:border-l-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.035] ${focusRingCls}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="rounded-md border border-white/[0.08] bg-black/30 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]"
                              style={{ color: activeAccent }}
                            >
                              {s.harness || 'awdk'}
                            </span>
                            <span className="truncate text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                              {s.title || s.id}
                            </span>
                          </div>
                          <div className="mt-1 truncate font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                            {s.cwd || '~/dev/AitherOS-Fresh'} · {s.branch || 'develop'}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                          <StatusDot online={s.status === 'running' || s.status === 'active'} />
                          <span className="group-hover:hidden">{s.status || 'idle'}</span>
                          <span className="hidden items-center gap-1 group-hover:inline-flex" style={{ color: activeAccent }}>
                            Inspect <ArrowRight className="h-3 w-3 transition-transform duration-[140ms] group-hover:translate-x-0.5" strokeWidth={1.6} />
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </section>

              <section
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={sectionStyle}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Zap className="h-3.5 w-3.5 text-[#e8b04a]" strokeWidth={1.6} />
                    <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--dg-fg,#f1f5f9)]">
                      $0 Sovereign Fusion Lanes
                    </h3>
                  </div>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                    preset:{factory.fusion_sovereign?.preset || 'sovereign'} · ${Number(factory.fusion_sovereign?.cost_usd ?? 0).toFixed(2)}
                  </span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {fusionLanes.length === 0 ? (
                    <div className="px-4 py-6 text-center text-[12px] text-[var(--dg-muted,#7b8ba1)]">
                      No sovereign fusion lanes configured yet.
                    </div>
                  ) : (
                    fusionLanes.map((lane) => (
                      <button
                        key={lane.id}
                        type="button"
                        onClick={() => openFusionLaneDrill(lane)}
                        className={`group flex w-full items-center justify-between gap-3 border-l-2 border-l-transparent px-4 py-2.5 text-left transition-colors duration-[140ms] hover:border-l-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.035] ${focusRingCls}`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                            {lane.label || lane.id}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                            {lane.model || 'sovereign'} · local sovereign route
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                          <StatusDot online={lane.ok} />
                          <span className="group-hover:hidden">{lane.ok ? `live · ${lane.active_slots ?? 0}` : 'idle'}</span>
                          <span className="hidden items-center gap-1 group-hover:inline-flex" style={{ color: activeAccent }}>
                            Details <ArrowRight className="h-3 w-3 transition-transform duration-[140ms] group-hover:translate-x-0.5" strokeWidth={1.6} />
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* Secondary Hairline Grid: awrise + PR/Harbor + awgit Worktrees */}
            <div className="grid gap-4 lg:grid-cols-3">
              <section
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={sectionStyle}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <h3 className="text-[12.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">awrise Scheduled Wakes</h3>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">{awriseJobs.length}</span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {awriseJobs.map((job) => {
                    const rowKey = `wake:${job.name}`
                    const isBusy = busy === rowKey
                    const isDone = recentConfirm?.key === rowKey
                    return (
                      <div
                        key={job.name}
                        className="group flex items-center justify-between gap-2 px-4 py-2.5 transition-colors duration-[140ms] hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-[11.5px] text-[var(--dg-fg,#f1f5f9)]">{job.name}</div>
                          <div className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{job.schedule || 'cron'}</div>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleDispatch('trigger_wake', { job: job.name }, `Wake ${job.name}`, rowKey)
                          }
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[10.5px] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-accent,#38bdf8)] disabled:opacity-50 ${focusRingCls} ${
                            isDone ? 'border-[#34d399]/40 text-[#34d399]' : 'text-[var(--dg-fg-dim,#94a3b8)]'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" />
                          ) : isDone ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <ArrowRight className="h-3 w-3 transition-transform duration-[140ms] group-hover:translate-x-0.5" />
                          )}
                          <span>{isDone ? recentConfirm.label : 'Wake'}</span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={sectionStyle}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <h3 className="text-[12.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">PR Burndown &amp; Harbor Evals</h3>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">{harborJobs.length}</span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {harborJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => openBenchDrill(job)}
                      className={`group flex w-full items-center justify-between gap-2 border-l-2 border-l-transparent px-4 py-2.5 text-left transition-colors duration-[140ms] hover:border-l-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.03] ${focusRingCls}`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">{job.suite}</div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{job.model}</div>
                      </div>
                      <span className="shrink-0 font-mono text-[10.5px] tabular-nums" style={{ color: activeAccent }}>
                        {job.score || job.status}
                      </span>
                    </button>
                  ))}
                  <div className="px-4 py-2.5">
                    <div className="flex items-center justify-between text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                      <span>Self-Hosted GHA Runners</span>
                      <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">PR Burndown</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                      Aitherium/AitherOS · lease-safe merges + adversarial gates
                    </div>
                  </div>
                </div>
              </section>

              <section
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={sectionStyle}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                    <h3 className="text-[12.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">awgit Worktrees</h3>
                  </div>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">{worktrees.length}</span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {worktrees.map((wt) => (
                    <button
                      key={wt.name}
                      type="button"
                      onClick={() => openWorktreeDrill(wt)}
                      className={`group flex w-full items-center justify-between gap-2 border-l-2 border-l-transparent px-4 py-2.5 text-left transition-colors duration-[140ms] hover:border-l-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.03] ${focusRingCls}`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">{wt.name}</div>
                        <div className="truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                          {wt.branch} · {wt.head || 'HEAD'}
                        </div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                        <StatusDot online={!wt.dirty} warn={wt.dirty} />
                        <span>{wt.dirty ? 'dirty' : 'clean'}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 2 · RESEARCH ENGINE
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'research' && (
          <div id="fairies-panel-research" role="tabpanel" className="space-y-5" data-fairies-panel="research">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button
                  type="button"
                  data-action-start-research="true"
                  onClick={() => {
                    setModalEngine('deep_research')
                    setModalPrompt('')
                    setModalKind('research')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold text-[#07080b] transition-opacity duration-[140ms] hover:opacity-92 ${focusRingCls}`}
                  style={{
                    backgroundColor: activeAccent,
                    boxShadow: '0 0 18px var(--dg-glow, rgba(56, 189, 248, 0.24))',
                  }}
                >
                  <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>New Research Sweep</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalEngine('math_swarm')
                    setModalPrompt('Verify Lean 4 / Z3 candidate proof invariant')
                    setModalKind('research')
                  }}
                  className={secondaryActionCls}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#e8b04a]" strokeWidth={1.6} />
                  <span>Math Swarm</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalEngine('world_model')
                    setModalPrompt('JEPA /plan counterfactual rollout')
                    setModalKind('research')
                  }}
                  className={secondaryActionCls}
                >
                  <Layers className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                  <span>WorldModel</span>
                </button>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                Exa · AitherSearch · Lyra Brain · Fusion QA
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
              <section
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={sectionStyle}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                    <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      Deep Research (dr_* Cited Reports)
                    </h3>
                    <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                      {factory.research?.deep_research?.reports_count ?? recentReports.length}
                    </span>
                  </div>

                  <div className="relative w-48">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2 h-3 w-3 text-[var(--dg-muted,#7b8ba1)]"
                      strokeWidth={1.6}
                    />
                    <input
                      data-research-search="true"
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      placeholder="Filter reports…"
                      aria-label="Filter research reports"
                      className={`h-7 w-full rounded-lg border border-white/[0.09] bg-black/30 pl-7 pr-6 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none transition-colors duration-[140ms] focus:border-[var(--dg-accent,#38bdf8)]/55 ${focusRingCls}`}
                    />
                    {reportSearch && (
                      <button
                        type="button"
                        aria-label="Clear report search"
                        onClick={() => setReportSearch('')}
                        className="absolute right-2 top-1.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {filteredReports.length === 0 ? (
                    <div
                      data-research-empty="true"
                      className="px-4 py-8 text-center"
                    >
                      <p className="text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                        {reportSearch.trim()
                          ? `No research reports matched "${reportSearch.trim()}".`
                          : 'No Deep Research reports yet — start a new cited sweep above.'}
                      </p>
                      {reportSearch.trim() && (
                        <button
                          type="button"
                          onClick={() => setReportSearch('')}
                          className={`mt-2.5 inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset Filter</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredReports.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        data-research-report={r.id}
                        onClick={() => openReportDrill(r)}
                        className={`group block w-full border-l-2 border-l-transparent px-4 py-3 text-left transition-colors duration-[140ms] hover:border-l-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.03] ${focusRingCls}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-[13.5px] font-medium leading-snug text-[var(--dg-fg,#f1f5f9)] group-hover:text-white">
                            {r.title}
                          </span>
                          <span className="shrink-0 rounded-md border border-white/[0.08] bg-black/30 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                            {r.citations_count ?? 0} cites
                          </span>
                        </div>
                        {r.summary && (
                          <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.55] text-[var(--dg-fg-dim,#94a3b8)]">
                            {r.summary}
                          </p>
                        )}
                        <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                          <span>
                            {r.id} · {r.created_at || 'recent'}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 opacity-75 transition-opacity duration-[140ms] group-hover:opacity-100"
                            style={{ color: activeAccent }}
                          >
                            Inspect{' '}
                            <ArrowRight
                              className="h-3 w-3 transition-transform duration-[140ms] group-hover:translate-x-0.5"
                              strokeWidth={1.6}
                            />
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </section>

              <div className="space-y-4">
                <section
                  className="rounded-xl border border-white/[0.08] p-4"
                  style={sectionStyle}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">Lyra / AitherBrain (:8270)</h3>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                      <StatusDot online={factory.research?.lyra_brain?.ok} />
                      <span>{factory.research?.lyra_brain?.ok ? 'live' : 'idle'}</span>
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--dg-muted,#7b8ba1)]">
                    SQLite FTS5 + AitherGraph semantic memory &amp; citation graph
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (!brainQuery.trim()) return
                      void handleDispatch('query_brain', { query: brainQuery.trim() }, 'Lyra Brain Query')
                    }}
                    className="mt-2.5 flex gap-1.5"
                  >
                    <div className="relative flex-1">
                      <input
                        value={brainQuery}
                        onChange={(e) => setBrainQuery(e.target.value)}
                        placeholder="Query Lyra knowledge graph…"
                        className={`w-full rounded-lg border border-white/[0.09] bg-black/35 px-2.5 py-1.5 pr-7 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none transition-colors duration-[140ms] focus:border-[var(--dg-accent,#38bdf8)]/55 ${focusRingCls}`}
                      />
                      {brainQuery && (
                        <button
                          type="button"
                          aria-label="Clear brain query"
                          onClick={() => setBrainQuery('')}
                          className="absolute right-2 top-2 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={busy === 'dispatch:query_brain' || !brainQuery.trim()}
                      className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.08] disabled:opacity-45 ${focusRingCls}`}
                    >
                      {busy === 'dispatch:query_brain' && (
                        <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" />
                      )}
                      <span>Query</span>
                    </button>
                  </form>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {BRAIN_QUICK_QUERIES.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => {
                          setBrainQuery(sample)
                          void handleDispatch('query_brain', { query: sample }, 'Lyra Brain Query')
                        }}
                        className={`rounded-md border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                  {brainResult && (
                    <div className="mt-2.5 rounded-lg border border-white/[0.07] bg-black/25 p-2.5 font-mono text-[10.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                      {brainResult}
                    </div>
                  )}
                </section>

                <section
                  className="overflow-hidden rounded-xl border border-white/[0.08]"
                  style={sectionStyle}
                >
                  <div className="border-b border-white/[0.07] px-4 py-2.5">
                    <h3 className="text-[12.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">Formal Verifiers &amp; World Model</h3>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    <div className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-medium text-[var(--dg-fg,#f1f5f9)]">Math Swarm</span>
                        <button
                          type="button"
                          onClick={() => {
                            setModalEngine('math_swarm')
                            setModalPrompt('Verify Lean 4 / Z3 candidate proof invariant')
                            setModalKind('research')
                          }}
                          className={`inline-flex items-center gap-1 font-mono text-[10.5px] hover:underline ${focusRingCls}`}
                          style={{ color: activeAccent }}
                        >
                          <span>Run</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                        {(factory.research?.math_swarm?.verifiers || ['Lean 4 kernel', 'Z3 SMT', 'SymPy/Ramsey']).join(' · ')}
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-medium text-[var(--dg-fg,#f1f5f9)]">AitherWorldModel (:8197 JEPA)</span>
                        <button
                          type="button"
                          onClick={() => {
                            setModalEngine('world_model')
                            setModalPrompt('JEPA /plan counterfactual rollout')
                            setModalKind('research')
                          }}
                          className={`inline-flex items-center gap-1 font-mono text-[10.5px] hover:underline ${focusRingCls}`}
                          style={{ color: activeAccent }}
                        >
                          <span>/plan · /imagine</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="mt-1 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                        {factory.research?.world_model?.status || 'Latent counterfactual rollouts & trajectory planning'}
                      </p>
                    </div>
                    <div data-fairies-mcp-hygiene="true" className="px-4 py-3 font-mono text-[10.5px]">
                      <div className="flex items-center justify-between text-[var(--dg-fg,#f1f5f9)]">
                        <span>2-Hop Routed MCP (--routed)</span>
                        <span style={{ color: activeAccent }}>top {MCP_MAX_ROUTED_SCHEMAS} cap</span>
                      </div>
                      <div className="mt-1 text-[var(--dg-fg-dim,#94a3b8)]">{MCP_META_TOOLS.join(' · ')}</div>
                      <div className="mt-1 text-[10px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                        {reachScore.toFixed(1)}% reach · {summary.mcp_gateway?.decoy_quarantined_count ?? DECOY_TOOLS_QUARANTINE.length} decoy quarantined
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 3 · 62 FORGE PERSONAS & 10 NATIVE FLAGSHIP STUDIOS
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'personas' && (
          <div id="fairies-panel-personas" role="tabpanel" className="space-y-5" data-fairies-panel="personas">
            {/* 10 Native Flagship Studios — Crisp Hairline 2-Col Engineering Table */}
            <section
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={sectionStyle}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  Native awnix Flagship Studios
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                  {nativeApps.length} apps
                </span>
              </div>
              <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x">
                {nativeApps.map((app) => {
                  const rowKey = `app:${app.id}`
                  const isBusy = busy === rowKey
                  const isDone = recentConfirm?.key === rowKey
                  return (
                    <div
                      key={app.id}
                      data-flagship-app={app.id}
                      className="group flex items-center justify-between gap-3 px-4 py-2.5 transition-colors duration-[140ms] hover:bg-white/[0.035]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FlagshipStudioIcon id={app.id} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                              {app.name}
                            </span>
                            <StatusDot online={app.running} />
                          </div>
                          <p className="truncate text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">{app.subtitle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSummonNativeApp(app)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10.5px] transition-colors duration-[140ms] disabled:opacity-45 ${focusRingCls} ${
                          isDone
                            ? 'border-[#34d399]/45 bg-[#34d399]/10 text-[#34d399]'
                            : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:bg-white/[0.06] group-hover:text-[var(--dg-accent,#38bdf8)]'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" strokeWidth={1.6} />
                        ) : isDone ? (
                          <Check className="h-3 w-3" strokeWidth={1.8} />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" strokeWidth={1.6} />
                        )}
                        <span>{isDone ? recentConfirm.label : app.running ? 'Focus' : 'Summon'}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Quiet Underline 11-Division Filters + Minimal Search */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-2">
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                <button
                  type="button"
                  data-division-filter="all"
                  onClick={() => setDivisionFilter('all')}
                  className={`border-b-2 pb-1 transition-colors duration-[140ms] ${focusRingCls} ${
                    divisionFilter === 'all'
                      ? 'font-medium text-[var(--dg-fg,#f1f5f9)]'
                      : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
                  }`}
                  style={divisionFilter === 'all' ? { borderBottomColor: activeAccent } : undefined}
                >
                  all <span className="tabular-nums opacity-70">{personas.length}</span>
                </button>
                {FORGE_DIVISIONS_ORDER.map((div) => {
                  const active = divisionFilter === div
                  return (
                    <button
                      key={div}
                      type="button"
                      data-division-filter={div}
                      onClick={() => setDivisionFilter(div)}
                      className={`border-b-2 pb-1 transition-colors duration-[140ms] ${focusRingCls} ${
                        active
                          ? 'font-medium text-[var(--dg-fg,#f1f5f9)]'
                          : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
                      }`}
                      style={active ? { borderBottomColor: activeAccent } : undefined}
                    >
                      {div} <span className="tabular-nums opacity-70">{divisionCounts[div] ?? 0}</span>
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                  {filteredPersonas.length}/{personas.length}
                </span>
                <div className="relative w-56">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]"
                    strokeWidth={1.6}
                  />
                  <input
                    data-persona-search="true"
                    value={personaSearch}
                    onChange={(e) => setPersonaSearch(e.target.value)}
                    placeholder="Filter 62 personas…"
                    aria-label="Filter Forge personas"
                    className={`w-full rounded-lg border border-white/[0.09] bg-black/30 py-1 pl-8 pr-7 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none transition-colors duration-[140ms] focus:border-[var(--dg-accent,#38bdf8)]/55 ${focusRingCls}`}
                  />
                  {personaSearch && (
                    <button
                      type="button"
                      aria-label="Clear persona search"
                      onClick={() => setPersonaSearch('')}
                      className="absolute right-2 top-1.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 62 Forge Personas — Hairline Engineering Roster */}
            <section
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={sectionStyle}
            >
              {filteredPersonas.length === 0 ? (
                <div data-personas-empty="true" className="px-4 py-10 text-center">
                  <p className="text-[12.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    No personas match &ldquo;{personaSearch.trim()}&rdquo;
                    {divisionFilter !== 'all' ? ` in ${divisionFilter}` : ''}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPersonaSearch('')
                      setDivisionFilter('all')
                    }}
                    className={`mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Persona Filters</span>
                  </button>
                </div>
              ) : (
                <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x">
                  {filteredPersonas.map((p) => {
                    const env = AGENT_CAPABILITY_ENVELOPES[p.id]
                    const rowKey = `persona:${p.id}`
                    return (
                      <ForgePersonaRow
                        key={p.id}
                        persona={p}
                        namespaces={env ? env.allowed_namespaces.join(' · ') : null}
                        activeAccent={activeAccent}
                        focusRingCls={focusRingCls}
                        isBusy={busy === rowKey}
                        doneLabel={recentConfirm?.key === rowKey ? recentConfirm.label : null}
                        onInspect={openPersonaDrill}
                        onSummon={handleSummonPersonaClick}
                      />
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 4 · SILICON & FLEET FABRIC
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'silicon' && (
          <div id="fairies-panel-silicon" role="tabpanel" className="space-y-5" data-fairies-panel="silicon">
            {/* Unified 4-Column Interactive Compute Nodes Bar */}
            <section
              className="grid overflow-hidden rounded-xl border border-white/[0.08] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-white/[0.06]"
              style={sectionStyle}
            >
              {[
                {
                  id: 'rtx5090',
                  title: 'RTX 5090 (:8126)',
                  routeLabel: 'AitherMesh · compute-5090',
                  node: silicon.rtx5090,
                  hw: 'RTX 5090 · 32 GB VRAM',
                },
                {
                  id: 'dgx_spark_35b',
                  title: 'DGX Spark · 35B (:8124)',
                  routeLabel: 'AitherMesh · spark-35b',
                  node: silicon.dgx_spark_35b,
                  hw: 'DGX Spark GB10 · 128 GB',
                },
                {
                  id: 'dgx_spark_284b',
                  title: 'DGX Spark · 284B (:8131)',
                  routeLabel: 'AitherMesh · spark-284b',
                  node: silicon.dgx_spark_284b,
                  hw: 'aitherapex-284b Frontier',
                },
                {
                  id: 'onyx_zero_local',
                  title: 'Onyx Zero (awnix0)',
                  routeLabel: 'AitherMesh · local-host',
                  node: silicon.onyx_zero_local,
                  hw: 'Wayland Host · Local',
                },
              ].map((item) => {
                const slots = item.node?.active_slots ?? 0
                const barPct = item.node?.ok ? Math.min(100, Math.max(18, slots * 25)) : 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-silicon-node={item.id}
                    onClick={() => openSiliconNodeDrill(item)}
                    className={`group border-b border-white/[0.06] p-4 text-left transition-colors duration-[140ms] hover:bg-white/[0.035] lg:border-b-0 ${focusRingCls}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{item.title}</span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                        <StatusDot online={item.node?.ok} />
                        <span>{item.node?.ok ? 'online' : 'idle'}</span>
                      </span>
                    </div>
                    <div className="mt-1 truncate font-mono text-[11px]" style={{ color: activeAccent }}>
                      {item.node?.model || 'sovereign'}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{item.hw}</div>
                    <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full [transition-property:width] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                        style={{ width: `${barPct}%`, backgroundColor: activeAccent }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-[10px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                      <span className="truncate">{item.routeLabel}</span>
                      <span className="shrink-0">slots:{slots}</span>
                    </div>
                  </button>
                )
              })}
            </section>

            {/* 4 Sovereign Platform Fabric Subsystems — Hairline 2-Col Table */}
            <section
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={sectionStyle}
            >
              <div className="border-b border-white/[0.07] px-4 py-2.5">
                <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">Sovereign Fabric Subsystems</h3>
              </div>
              <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x">
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      <Cpu className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      awzeal-3fs KV &amp; MoLoRA Cartridges
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">1.75 bpw PTQ1_0</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.55] text-[var(--dg-fg-dim,#94a3b8)]">
                    Hot-swappable 3-step LoRA adapters (:intent-slot-router → :tool-reach → :ignis) with KV prefix caching across RTX 5090 and DGX Spark.
                  </p>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      <Server className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      awboot PXE / bootc &amp; AWS Core
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">cosign · greenboot</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.55] text-[var(--dg-fg-dim,#94a3b8)]">
                    Wired-LAN UEFI HTTP Boot, ProxyDHCP &amp; TFTP served from DGX Spark LAN + AitherMesh WireGuard overlay.
                  </p>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      <Activity className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      Swarm100K &amp; a30.sh A2A Edge
                    </span>
                    <button
                      type="button"
                      onClick={() => onSpawnChildWindow?.({ url: 'https://a30.sh', title: 'a30.sh · A2A Command' })}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] hover:underline ${focusRingCls}`}
                      style={{ color: activeAccent }}
                    >
                      a30.sh <ArrowUpRight className="h-3 w-3" strokeWidth={1.6} />
                    </button>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.55] text-[var(--dg-fg-dim,#94a3b8)]">
                    105,000 zero-libc microagents across Cloudflare Edge WASM, GHA ELF shards, Browser Web Workers, and Sovereign Silicon with RFC-6962 Merkle proofs.
                  </p>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      <Shield className="h-3.5 w-3.5 text-[#f87171]" strokeWidth={1.6} />
                      AitherMicroSec Autonomous SOC (:8240)
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-[var(--dg-urgent,#f87171)]">
                      {summary.microsec?.advisory_count ?? 12} advisories
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.55] text-[var(--dg-fg-dim,#94a3b8)]">
                    14,856 B static zero-libc ELF / 13,466 B WASM triage runtime · 3-hour autonomous SOC · Ed25519 awseal + RED→PATCH→GREEN awpatch.
                  </p>
                </div>
              </div>
            </section>

            {/* Onyx Zero systemd Units Table */}
            <section
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={sectionStyle}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Onyx Zero systemd Units &amp; OccupySaaS Stack
                  </h3>
                  <span className="font-mono text-[10px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                    {activeUnitsCount}/{occupysaasUnits.length} active
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSpawnChildWindow?.({ basicId: 'server_manager', title: 'Server Manager' })}
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] hover:underline ${focusRingCls}`}
                  style={{ color: activeAccent }}
                >
                  <span>Server Manager</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="grid divide-y divide-white/[0.06] sm:grid-cols-2 lg:grid-cols-3 sm:divide-x">
                {occupysaasUnits.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 font-mono text-[10.5px] transition-colors duration-[140ms] hover:bg-white/[0.025]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-sans text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                        {u.label || u.id}
                      </div>
                      <div className="truncate text-[10px] text-[var(--dg-muted,#7b8ba1)]">{u.unit}</div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                      <StatusDot online={u.active} />
                      <span>{u.active ? 'active' : 'idle'}</span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* ── Level-2 Drilldown Drawer (OsDrilldownModal) ── */}
      <OsDrilldownModal
        open={Boolean(drill)}
        title={drill?.title || ''}
        subtitle={drill?.subtitle}
        statusBadge={drill?.statusBadge}
        metadata={drill?.metadata}
        description={drill?.description}
        subItemsTitle={drill?.subItemsTitle}
        subItems={drill?.subItems}
        childWindowActions={drill?.childActions}
        onAddSubItem={
          drill?.followUpAction
            ? () => {
                const fu = drill.followUpAction!
                if (fu.defaultTarget) setModalTargetPersona(fu.defaultTarget)
                setModalKind(fu.modalKind)
              }
            : undefined
        }
        addSubItemLabel={drill?.followUpAction?.label}
        hasNestedModal={Boolean(modalKind)}
        onClose={() => setDrill(null)}
      />

      {/* ── Level-3 Create / Dispatch Action Modal (OsSmallActionModal) ── */}
      <OsSmallActionModal
        open={Boolean(modalKind)}
        title={
          modalKind === 'harness'
            ? 'Spawn awsh Multi-Harness Session'
            : modalKind === 'fusion'
              ? 'Dispatch $0 Sovereign Fusion Run'
              : modalKind === 'research'
                ? 'Dispatch Research Engine Sweep'
                : modalKind === 'brain'
                  ? 'Query Lyra / AitherBrain'
                  : `Send Directive to @${modalTargetPersona}`
        }
        subtitle={liveBridge ? 'Executes live via awnix0 host' : 'preview · connect awnix0 for live execution'}
        onClose={() => setModalKind(null)}
      >
        <div className="space-y-3 font-mono text-[11px]">
          {modalKind === 'harness' && (
            <>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Harness Runtime</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {HARNESS_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setModalHarness(h.id)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors duration-[140ms] ${focusRingCls} ${
                        modalHarness === h.id
                          ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/12 text-[var(--dg-fg,#f1f5f9)]'
                          : 'border-white/[0.08] bg-white/[0.025] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                      }`}
                    >
                      <div className="font-sans text-[12px] font-medium">{h.label}</div>
                      <div className="mt-0.5 text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{h.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Worktree Path</label>
                <input
                  value={modalRepo}
                  onChange={(e) => setModalRepo(e.target.value)}
                  className={`w-full rounded-lg border border-white/[0.09] bg-black/35 px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-[var(--dg-accent,#38bdf8)]/55 ${focusRingCls}`}
                />
              </div>
            </>
          )}

          {modalKind === 'research' && (
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Research Subsystem</label>
              <select
                value={modalEngine}
                onChange={(e) =>
                  setModalEngine(
                    e.target.value as 'deep_research' | 'lyra_brain' | 'math_swarm' | 'world_model' | 'exa',
                  )
                }
                className={`w-full rounded-lg border border-white/[0.09] bg-black/40 px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] outline-none ${focusRingCls}`}
              >
                <option value="deep_research">Deep Research (dr_* multi-angle sweep + Fusion QA)</option>
                <option value="lyra_brain">Lyra / AitherBrain Knowledge Graph</option>
                <option value="math_swarm">Math Swarm (Lean 4 / Z3 / SymPy Verifiers)</option>
                <option value="world_model">AitherWorldModel (JEPA /plan /imagine)</option>
                <option value="exa">Exa / AitherSearch Semantic Web Sweep</option>
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
              {modalKind === 'research' ? 'Research Question / Hypothesis' : 'Task Directive'}
            </label>
            <textarea
              rows={3}
              value={modalPrompt}
              onChange={(e) => setModalPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault()
                  void submitModal()
                }
              }}
              placeholder={
                modalKind === 'research'
                  ? 'Enter research question or claim to verify with citations…'
                  : 'Describe what the harness or agent should build or verify…'
              }
              className={`w-full rounded-lg border border-white/[0.09] bg-black/35 px-2.5 py-2 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none focus:border-[var(--dg-accent,#38bdf8)]/55 ${focusRingCls}`}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">Ctrl/Cmd + Enter to dispatch</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalKind(null)}
                className={`rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
              >
                Cancel
              </button>
              <button
                type="button"
                data-modal-dispatch-submit="true"
                disabled={Boolean(busy)}
                onClick={() => void submitModal()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-sans text-[12px] font-semibold text-[#07080b] transition-opacity duration-[140ms] hover:opacity-92 disabled:opacity-50 ${focusRingCls}`}
                style={{ backgroundColor: activeAccent }}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.8} />
                ) : (
                  <Bot className="h-3.5 w-3.5" strokeWidth={1.8} />
                )}
                <span>Dispatch</span>
              </button>
            </div>
          </div>
        </div>
      </OsSmallActionModal>
    </div>
  )
}

export const FairiesResearchSoftwareWindow = memo(FairiesResearchSoftwareWindowImpl)

export default FairiesResearchSoftwareWindow
