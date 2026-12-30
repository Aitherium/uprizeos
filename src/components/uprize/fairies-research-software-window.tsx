'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   FAIRIES · AUTOMATED RESEARCH & SOFTWARE PLATFORM COMMAND WINDOW

   Unified floating OS command interior for FAIRIES (Tier 4):
     Tab 1 · Software Factory — awsh (:8362) multi-harness sessions, $0
             Sovereign Fusion lanes, awrise wakes, GitHub PR/runner burndown,
             aitherbench/Harbor evals, and awgit worktrees.
     Tab 2 · Research Engine — Deep Research (dr_* sweeps), Lyra/AitherBrain
             (:8270), Math Swarm (Lean 4 / Z3 / SymPy), AitherWorldModel
             (:8197 JEPA), Exa/AitherSearch, and 2-hop routed MCP hygiene.
     Tab 3 · 62 Forge Personas & Studios — Filterable roster of all 62 Forge
             agents across 11 divisions + 1-click summon of all 10 native
             awnix Flagship Apps.
     Tab 4 · Silicon & Fleet Fabric — RTX 5090 (:8126), DGX Spark (:8124/:8131),
             Onyx Zero (100.64.0.3), AWS Core, awzeal-3fs KV & MoLoRA,
             awboot PXE/bootc, Swarm100K/a30.sh A2A, and MicroSec SOC (:8240).

   Law #0 Compliance: Obsidian (#07080B/#0C0E14) + Graphite (#13151A) +
   Electric Blue (#38BDF8) + Amber (#F5A642). Zero teal/cyan. Never probes
   localhost from public static hosts.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  Bot,
  Cpu,
  ExternalLink,
  FlaskConical,
  GitBranch,
  Layers,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  Shield,
  Sparkles,
  Terminal,
  Users,
  Wrench,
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
  { id: 'claude', label: 'Claude Code', hint: 'Anthropic CLI harness on awsh :8362' },
  { id: 'codex', label: 'Codex CLI', hint: 'OpenAI Codex multi-file coding harness' },
  { id: 'awdk', label: 'awdk Sovereign', hint: '$0 local RTX 5090 + DGX Spark harness' },
  { id: 'gemini', label: 'Gemini CLI', hint: 'Long-context architecture & research harness' },
] as const

const DIVISION_ACCENT: Record<string, string> = {
  core: '#38BDF8',
  specialists: '#A78BFA',
  elementals: '#F5A642',
  commerce: '#38BDF8',
  creative: '#EC4899',
  heralds: '#F5A642',
  knights: '#38BDF8',
  social: '#A78BFA',
  sins: '#F43F5E',
  civic: '#38BDF8',
  unassigned: '#94A3B8',
}

export function FairiesResearchSoftwareWindow({
  accentHex = '#38BDF8',
  initialTab = 'software',
  onTabChange,
  onSpawnChildWindow,
  onLaunchNativeApp,
  onAskAgent,
}: FairiesResearchSoftwareWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()

  const [tab, setTab] = useState<FairiesPlatformTab>(initialTab)
  const [liveBridge, setLiveBridge] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(null)

  // Live / honest static preview state
  const [summary, setSummary] = useState<PlatformSummaryResponse>(() => getStaticPlatformSummary())
  const [factory, setFactory] = useState<SoftwareFactorySnapshotResponse>(() => getStaticSoftwareFactorySnapshot())
  const [nativeApps, setNativeApps] = useState<NativeAppCatalogItem[]>(
    () => getStaticNativeAppsCatalog({ kind: 'flagship' }).apps || [...FLAGSHIP_10_NATIVE_APPS],
  )
  const [personas, setPersonas] = useState<ForgePersonaItem[]>(
    () => getStaticPacksSkillsCatalog('personas').personas || [...FORGE_62_PERSONAS],
  )

  // Tab 3 Persona filters
  const [divisionFilter, setDivisionFilter] = useState<'all' | ForgeDivisionId>('all')
  const [personaSearch, setPersonaSearch] = useState('')

  // Tab 2 inline Brain query
  const [brainQuery, setBrainQuery] = useState('')
  const [brainResult, setBrainResult] = useState<string | null>(null)

  // Level-2 Drilldown Drawer + Level-3 Create/Dispatch Modal
  const [drill, setDrill] = useState<DrilldownSelection | null>(null)
  const [modalKind, setModalKind] = useState<'harness' | 'fusion' | 'research' | 'brain' | 'persona' | null>(null)
  const [modalHarness, setModalHarness] = useState<string>('awdk')
  const [modalPrompt, setModalPrompt] = useState('')
  const [modalRepo, setModalRepo] = useState('~/dev/AitherOS-Fresh')
  const [modalEngine, setModalEngine] = useState<'deep_research' | 'lyra_brain' | 'math_swarm' | 'world_model' | 'exa'>('deep_research')
  const [modalTargetPersona, setModalTargetPersona] = useState<string>('atlas')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const selectTab = (next: FairiesPlatformTab) => {
    setTab(next)
    onTabChange?.(next)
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
      setBusy(`app:${app.id}`)
      try {
        if (onLaunchNativeApp) {
          await onLaunchNativeApp(app.id, 'fairies')
          setBanner({ kind: 'ok', text: `Summoned native app ${app.name} (${app.id}) via FAIRIES host.` })
          return
        }
        if (isPlatformBridgeAvailable()) {
          const res = await launchNativeApp(app.id, 'fairies')
          if (res.ok) {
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
          setBanner({ kind: 'info', text: `Opened ${app.name} in floating OS Browser (Static Preview · Connect awnix0 for native Wayland window).` })
        } else {
          setBanner({ kind: 'info', text: `Static Preview: ${app.name} (${app.exec_hint || app.id}) requires awnix0 host for native launch.` })
        }
      } finally {
        setBusy(null)
      }
    },
    [onLaunchNativeApp, onSpawnChildWindow, refreshAll],
  )

  const handleDispatch = useCallback(
    async (action: PlatformDispatchAction, payload: Record<string, unknown>, label: string) => {
      setBusy(`dispatch:${action}`)
      try {
        if (isPlatformBridgeAvailable()) {
          const res = await dispatchPlatformAction(action, payload)
          if (res.ok) {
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

        // Honest interactive Static Preview state update (zero localhost probing)
        const nowIso = new Date().toISOString().slice(0, 10)
        if (action === 'spawn_harness') {
          const newSess: AwshSessionItem = {
            id: `awsh-${Date.now().toString(36)}`,
            harness: String(payload.harness || 'awdk'),
            title: String(payload.prompt || payload.title || 'New FAIRIES coding session'),
            cwd: String(payload.cwd || '~/dev/AitherOS-Fresh'),
            status: 'preview-queued',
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
            summary: `Preview sweep staged via ${String(payload.engine || 'deep_research')} — connect awnix0 (:47940) to execute live multi-page extraction and Fusion QA synthesis.`,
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
            `Static Preview · Lyra/AitherBrain (:8270) ready for "${String(payload.query || '')}". Connect awnix0 for live SQLite FTS5 + AitherGraph citation retrieval.`,
          )
        }
        setBanner({
          kind: 'info',
          text: `${label} staged in Static Preview · Connect awnix0 for live execution ($0.00 Sovereign).`,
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
      setBusy(`persona:${persona.id}`)
      try {
        if (persona.flagship_app && onLaunchNativeApp && isPlatformBridgeAvailable()) {
          await onLaunchNativeApp(persona.flagship_app, 'fairies')
          setBanner({ kind: 'ok', text: `Summoned @${persona.id} via flagship app ${persona.flagship_app}.` })
          return
        }
        if (isPlatformBridgeAvailable()) {
          const res = await runPacksSkillsAction('personas', persona.id, 'summon_persona')
          if (res.ok) {
            setBanner({ kind: 'ok', text: `Summoned @${persona.id} (${res.data?.method || 'awsh'}).` })
            return
          }
        }
        if (onAskAgent) {
          onAskAgent(persona.id, directive || `Summon @${persona.id} (${persona.division}) for FAIRIES platform task`)
        }
        setBanner({
          kind: 'info',
          text: `Summoned @${persona.id} (${persona.division}) · ${bridgeAvailable ? 'Dispatched' : 'Static Preview · Connect awnix0 for live awsh/flagship launch'}.`,
        })
      } finally {
        setBusy(null)
      }
    },
    [bridgeAvailable, onAskAgent, onLaunchNativeApp],
  )

  // Open Level-2 Drilldown Drawers
  const openSessionDrill = (s: AwshSessionItem) => {
    setDrill({
      kind: 'session',
      id: s.id,
      title: s.title || s.id,
      subtitle: `awsh :8362 · harness=${s.harness || 'awdk'} · branch=${s.branch || 'main'}`,
      statusBadge: s.status || 'preview',
      description: `Multi-harness session running under awsh (:8362) in ${s.cwd || '~/dev/AitherOS-Fresh'}. Isolated worktree + awgit lease protection prevents concurrent merge conflicts.`,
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

  const openReportDrill = (r: DeepResearchReportItem) => {
    setDrill({
      kind: 'report',
      id: r.id,
      title: r.title,
      subtitle: `Deep Research dr_* · ${r.citations_count ?? 0} citations · ${r.created_at || 'recent'}`,
      statusBadge: `${r.citations_count ?? 0} citations`,
      description: r.summary || 'Cited Deep Research synthesis report grounded in local cache and Fusion QA.',
      metadata: [
        { label: 'Report ID', value: r.id, mono: true },
        { label: 'Query', value: r.query || r.title },
        { label: 'Citations', value: String(r.citations_count ?? 0), mono: true },
        { label: 'Engine', value: 'dr_* + Lyra Brain (:8270)', mono: true },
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

  const openPersonaDrill = (p: ForgePersonaItem) => {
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
  }

  const openBenchDrill = (job: HarborBenchJobItem) => {
    setDrill({
      kind: 'bench',
      id: job.id,
      title: job.suite || job.id,
      subtitle: `Harbor / aitherbench Eval · model=${job.model || 'sovereign'}`,
      statusBadge: job.status || 'preview',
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

  const filteredPersonas = useMemo(() => {
    const q = personaSearch.trim().toLowerCase()
    return personas.filter((p) => {
      if (divisionFilter !== 'all' && p.division !== divisionFilter) return false
      if (!q) return true
      return (
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.division.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q)
      )
    })
  }, [divisionFilter, personaSearch, personas])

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
  const silicon = summary.silicon || {}
  const occupysaasUnits = summary.occupysaas_units || []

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

  return (
    <div
      data-fairies-platform-command="true"
      className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#07080B] text-[#E4E8F0]"
    >
      {/* ── Compact Obsidian Floating Window Header ── */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1E2330] bg-[#0C0E14] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border bg-[#38BDF8]/12 text-[#38BDF8]"
            style={{ borderColor: `${accentHex}55` }}
          >
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xs font-bold tracking-wide text-[#E4E8F0]">
                FAIRIES · Research &amp; Software Platform Command
              </h2>
              <span
                data-fairies-bridge-badge="true"
                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                  liveBridge
                    ? 'border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#38BDF8]'
                    : 'border-[#F5A642]/45 bg-[#F5A642]/12 text-[#F5A642]'
                }`}
              >
                {liveBridge ? 'Live awnix0 Bridge :47940' : 'Static Preview · Connect awnix0 for live execution'}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
              <span>{counts.mcp_modules} MCP Modules · {counts.mcp_tools.toLocaleString()} Tools</span>
              <span>·</span>
              <span>{counts.packs} Packs · {counts.skills} Skills · {counts.bricks} Bricks</span>
              <span>·</span>
              <span>{counts.personas} Forge Personas ({counts.divisions} Divisions)</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            data-fairies-open-a30="true"
            onClick={() => onSpawnChildWindow?.({ url: 'https://a30.sh', title: 'a30.sh · A2A Command' })}
            className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2.5 py-1 font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/22"
          >
            <ExternalLink className="h-3 w-3" />
            <span>a30.sh</span>
          </button>
          <button
            type="button"
            data-fairies-open-mcp="true"
            onClick={() => onSpawnChildWindow?.({ basicId: 'a2a_studio', title: 'A2A · MCP-to-UI Studio' })}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#13151A] px-2.5 py-1 text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-[#38BDF8]"
          >
            <Wrench className="h-3 w-3" />
            <span>MCP Studio</span>
          </button>
          <button
            type="button"
            data-fairies-open-shell="true"
            onClick={() => onSpawnChildWindow?.({ basicId: 'terminal', title: 'awsh · Sovereign Shell' })}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#13151A] px-2.5 py-1 text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-[#38BDF8]"
          >
            <Terminal className="h-3 w-3" />
            <span>Shell</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAll(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#13151A] px-2.5 py-1 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* ── Live Feedback Banner ── */}
      {banner && (
        <div
          data-fairies-banner="true"
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-4 py-1.5 font-mono text-[10.5px] ${
            banner.kind === 'ok'
              ? 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]'
              : banner.kind === 'err'
                ? 'border-rose-500/35 bg-rose-500/12 text-rose-200'
                : 'border-[#F5A642]/30 bg-[#F5A642]/10 text-[#F5A642]'
          }`}
        >
          <span className="truncate">{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* ── 4 Primary Platform Command Tabs ── */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[#1E2330] bg-[#0A0C12] px-4 py-2 font-mono text-[11px]">
        {(
          [
            { id: 'software' as FairiesPlatformTab, label: `Software Factory (${sessions.length})`, icon: Terminal },
            { id: 'research' as FairiesPlatformTab, label: `Research Engine (${recentReports.length})`, icon: FlaskConical },
            { id: 'personas' as FairiesPlatformTab, label: `62 Forge Personas & Studios`, icon: Users },
            { id: 'silicon' as FairiesPlatformTab, label: `Silicon & Fleet Fabric`, icon: Cpu },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              data-fairies-tab={item.id}
              onClick={() => selectTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 transition ${
                active
                  ? 'border-[#38BDF8]/55 bg-[#38BDF8]/15 font-semibold text-white'
                  : 'border-transparent bg-[#13151A]/60 text-slate-400 hover:border-[#1E2330] hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: active ? accentHex : undefined }} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* ── Tab Viewport ── */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {/* ════════════════════════════════════════════════════════════════
            TAB 1 · SOFTWARE FACTORY
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'software' && (
          <div className="space-y-4" data-fairies-panel="software">
            {/* 1-Click Command Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                <button
                  type="button"
                  data-action-spawn-harness="true"
                  onClick={() => {
                    setModalHarness('awdk')
                    setModalPrompt('')
                    setModalKind('harness')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 font-semibold text-[#07080B] transition hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5A642]/50 bg-[#F5A642]/15 px-3 py-1.5 font-semibold text-[#F5A642] transition hover:bg-[#F5A642]/25"
                >
                  <Zap className="h-3.5 w-3.5" />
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-3 py-1.5 font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/22"
                >
                  <Play className="h-3 w-3" />
                  <span>Trigger Wake</span>
                </button>
                <button
                  type="button"
                  data-action-open-shell="true"
                  onClick={() => onSpawnChildWindow?.({ basicId: 'terminal', title: 'awsh · Multi-Harness Shell' })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E2330] bg-[#13151A] px-3 py-1.5 text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-[#38BDF8]"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Open Shell</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                {(factory.awsh?.harnesses_installed || ['claude', 'codex', 'awdk', 'gemini']).map((h) => (
                  <span
                    key={h}
                    className="rounded-full border border-[#1E2330] bg-[#13151A] px-2 py-0.5 text-slate-300"
                  >
                    ● {h}
                  </span>
                ))}
              </div>
            </div>

            {/* Grid: awsh Multi-Harness Sessions + $0 Sovereign Fusion Lanes */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Terminal className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span>awsh (:8362) Multi-Harness Sessions</span>
                    </h3>
                    <p className="font-mono text-[10px] text-slate-400">
                      Click any session for drill-down drawer &amp; child Terminal/Files spawn
                    </p>
                  </div>
                  <span className="rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[9.5px] text-[#38BDF8]">
                    {sessions.length} sessions
                  </span>
                </div>
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      data-awsh-session={s.id}
                      onClick={() => openSessionDrill(s)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#13151A] p-2.5 text-left transition hover:border-[#38BDF8]/50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-mono text-[10px]">
                          <span className="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-bold uppercase text-[#38BDF8]">
                            {s.harness || 'awdk'}
                          </span>
                          <span className="truncate font-semibold text-white">{s.title || s.id}</span>
                        </div>
                        <div className="mt-1 truncate font-mono text-[9.5px] text-slate-400">
                          {s.cwd || '~/dev/AitherOS-Fresh'} · branch:{s.branch || 'develop'}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#1E2330] bg-[#0C0E14] px-2 py-0.5 font-mono text-[9px] uppercase text-slate-300">
                        {s.status || 'preview'}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-[#F5A642]/30 bg-[#0C0E14] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Zap className="h-3.5 w-3.5 text-[#F5A642]" />
                      <span>$0 Sovereign Fusion Lanes</span>
                    </h3>
                    <p className="font-mono text-[10px] text-slate-400">
                      RTX 5090 aitherzeal-35b + DGX Spark GB10 + Ignis verifier · preset={factory.fusion_sovereign?.preset || 'sovereign'}
                    </p>
                  </div>
                  <span className="rounded-full border border-[#F5A642]/45 bg-[#F5A642]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F5A642]">
                    ${Number(factory.fusion_sovereign?.cost_usd ?? 0).toFixed(2)} USD
                  </span>
                </div>
                <div className="space-y-2">
                  {fusionLanes.map((lane) => (
                    <div
                      key={lane.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#13151A] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">{lane.label || lane.id}</div>
                        <div className="truncate font-mono text-[9.5px] text-slate-400">
                          {lane.model || 'sovereign'} · {lane.url || 'local'}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] ${
                          lane.ok
                            ? 'border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#38BDF8]'
                            : 'border-[#F5A642]/35 bg-[#F5A642]/10 text-[#F5A642]'
                        }`}
                      >
                        {lane.ok ? `LIVE · ${lane.active_slots ?? 0} slots` : 'PREVIEW'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Grid: awrise Scheduled Wakes + Harbor/PR Burndown + awgit Worktrees */}
            <div className="grid gap-4 lg:grid-cols-3">
              <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white">awrise Scheduled Wakes</h3>
                  <span className="font-mono text-[9.5px] text-slate-400">{awriseJobs.length} jobs</span>
                </div>
                <div className="space-y-1.5">
                  {awriseJobs.map((job) => (
                    <div
                      key={job.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#13151A] px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[10.5px] font-semibold text-white">{job.name}</div>
                        <div className="font-mono text-[9px] text-slate-400">{job.schedule || 'cron'}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleDispatch('trigger_wake', { job: job.name }, `Wake ${job.name}`)
                        }
                        className="shrink-0 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[9px] text-[#38BDF8] hover:bg-[#38BDF8]/20"
                      >
                        Wake
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white">PR Burndown &amp; Harbor Evals</h3>
                  <span className="font-mono text-[9.5px] text-[#38BDF8]">{harborJobs.length} active</span>
                </div>
                <div className="space-y-1.5">
                  {harborJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => openBenchDrill(job)}
                      className="w-full rounded-lg border border-[#1E2330] bg-[#13151A] p-2.5 text-left transition hover:border-[#38BDF8]/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-semibold text-white">{job.suite}</span>
                        <span className="shrink-0 rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#38BDF8]">
                          {job.score || job.status}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[9.5px] text-slate-400">{job.model}</div>
                    </button>
                  ))}
                  <div className="rounded-lg border border-[#1E2330] bg-[#13151A] p-2.5 font-mono text-[10px]">
                    <div className="flex items-center justify-between text-slate-200">
                      <span>Self-Hosted GHA Runners</span>
                      <span className="text-[#F5A642]">PR Burndown Queue</span>
                    </div>
                    <div className="mt-0.5 text-[9.5px] text-slate-400">
                      Aitherium/AitherOS · concurrent-safe worktree merges + adversarial verify gates
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <GitBranch className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>awgit Worktrees</span>
                  </h3>
                  <span className="font-mono text-[9.5px] text-slate-400">{worktrees.length} trees</span>
                </div>
                <div className="space-y-1.5">
                  {worktrees.map((wt) => (
                    <button
                      key={wt.name}
                      type="button"
                      onClick={() => openWorktreeDrill(wt)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#13151A] px-2.5 py-2 text-left transition hover:border-[#38BDF8]/50"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[11px] font-semibold text-white">{wt.name}</div>
                        <div className="truncate font-mono text-[9.5px] text-slate-400">
                          {wt.branch} · {wt.head || 'HEAD'}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] ${
                          wt.dirty
                            ? 'bg-[#F5A642]/15 text-[#F5A642]'
                            : 'bg-[#38BDF8]/12 text-[#38BDF8]'
                        }`}
                      >
                        {wt.dirty ? 'DIRTY' : 'CLEAN'}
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
          <div className="space-y-4" data-fairies-panel="research">
            {/* Dispatch Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                <button
                  type="button"
                  data-action-start-research="true"
                  onClick={() => {
                    setModalEngine('deep_research')
                    setModalPrompt('')
                    setModalKind('research')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 font-semibold text-[#07080B] transition hover:brightness-110"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>New Research Sweep (dr_*)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalEngine('math_swarm')
                    setModalPrompt('Verify Lean 4 / Z3 candidate proof invariant')
                    setModalKind('research')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5A642]/45 bg-[#F5A642]/12 px-3 py-1.5 font-semibold text-[#F5A642] hover:bg-[#F5A642]/22"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Math Swarm (Lean 4 / Z3)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalEngine('world_model')
                    setModalPrompt('JEPA /plan counterfactual rollout')
                    setModalKind('research')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-3 py-1.5 font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>WorldModel (:8197 /plan)</span>
                </button>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                Exa + AitherSearch (:8114) · Lyra Brain (:8270) · Fusion QA ($0)
              </span>
            </div>

            {/* Cited Reports + Lyra Knowledge Graph Instant Query */}
            <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
              <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-white">Deep Research (dr_* Cited Reports)</h3>
                    <p className="font-mono text-[10px] text-slate-400">
                      Click any report to inspect citations, provenance graph &amp; launch follow-up sweeps
                    </p>
                  </div>
                  <span className="rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2 py-0.5 font-mono text-[9.5px] text-[#38BDF8]">
                    {factory.research?.deep_research?.reports_count ?? recentReports.length} total
                  </span>
                </div>
                <div className="space-y-2">
                  {recentReports.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      data-research-report={r.id}
                      onClick={() => openReportDrill(r)}
                      className="w-full rounded-lg border border-[#1E2330] bg-[#13151A] p-3 text-left transition hover:border-[#38BDF8]/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{r.title}</span>
                        <span className="shrink-0 rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[9px] text-[#38BDF8]">
                          {r.citations_count ?? 0} cites
                        </span>
                      </div>
                      {r.summary && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{r.summary}</p>
                      )}
                      <div className="mt-1.5 font-mono text-[9.5px] text-slate-500">
                        {r.id} · {r.created_at || 'recent'} · Click to drill down →
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <div className="space-y-4">
                {/* Lyra / AitherBrain Knowledge Graph */}
                <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white">Lyra / AitherBrain (:8270)</h3>
                    <span className="font-mono text-[9.5px] text-[#38BDF8]">
                      {factory.research?.lyra_brain?.ok ? '● LIVE' : '○ PREVIEW'}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    Local SQLite FTS5 + AitherGraph semantic memory &amp; citation graph
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (!brainQuery.trim()) return
                      void handleDispatch('query_brain', { query: brainQuery.trim() }, 'Lyra Brain Query')
                    }}
                    className="mt-2.5 flex gap-1.5"
                  >
                    <input
                      value={brainQuery}
                      onChange={(e) => setBrainQuery(e.target.value)}
                      placeholder="Query Lyra knowledge graph…"
                      className="flex-1 rounded-lg border border-[#1E2330] bg-[#07080B] px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-[#38BDF8]/55"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25"
                    >
                      Query
                    </button>
                  </form>
                  {brainResult && (
                    <div className="mt-2 rounded-lg border border-[#38BDF8]/25 bg-[#13151A] p-2 font-mono text-[10px] text-slate-200">
                      {brainResult}
                    </div>
                  )}
                </section>

                {/* Math Swarm + WorldModel + Exa */}
                <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5 space-y-2.5">
                  <h3 className="text-xs font-bold text-white">Formal Verifiers &amp; World Model</h3>
                  <div className="rounded-lg border border-[#1E2330] bg-[#13151A] p-2.5">
                    <div className="flex items-center justify-between font-mono text-[10.5px]">
                      <span className="font-semibold text-white">Math Swarm (awpack/math-swarm)</span>
                      <span className="text-[#F5A642]">Kernel-Verified</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-[9.5px]">
                      {(factory.research?.math_swarm?.verifiers || ['Lean 4 kernel', 'Z3 SMT', 'SymPy/Ramsey']).map((v) => (
                        <span key={v} className="rounded bg-[#38BDF8]/12 px-2 py-0.5 text-[#38BDF8]">
                          ✓ {v}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1E2330] bg-[#13151A] p-2.5">
                    <div className="flex items-center justify-between font-mono text-[10.5px]">
                      <span className="font-semibold text-white">AitherWorldModel (:8197 JEPA)</span>
                      <span className="text-[#38BDF8]">/plan · /imagine</span>
                    </div>
                    <p className="mt-1 font-mono text-[9.5px] text-slate-400">
                      {factory.research?.world_model?.status || 'Latent counterfactual rollouts & trajectory planning'}
                    </p>
                  </div>
                </section>

                {/* 6-Layer Routed MCP Hygiene Summary (aligned with #8) */}
                <section
                  data-fairies-mcp-hygiene="true"
                  className="rounded-xl border border-[#38BDF8]/30 bg-[#0C0E14] p-3.5 font-mono text-[10px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">2-Hop Routed MCP (--routed)</span>
                    <span className="text-[#38BDF8]">Top {MCP_MAX_ROUTED_SCHEMAS} Schema Cap</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {MCP_META_TOOLS.map((m) => (
                      <span key={m} className="rounded bg-[#13151A] border border-[#1E2330] px-1.5 py-0.5 text-[#38BDF8]">
                        {m}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-slate-400">
                    <span>tool_reach: <strong className="text-[#38BDF8]">{summary.mcp_gateway?.tool_reach_score ?? 97.4}%</strong></span>
                    <span>decoy quarantined: <strong className="text-[#F5A642]">{summary.mcp_gateway?.decoy_quarantined_count ?? DECOY_TOOLS_QUARANTINE.length}</strong></span>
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
          <div className="space-y-4" data-fairies-panel="personas">
            {/* 10 Native awnix Flagship Apps Strip */}
            <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-white">
                    10 Native awnix Flagship Apps &amp; Studios (:9446)
                  </h3>
                  <p className="font-mono text-[10px] text-slate-400">
                    1-click Wayland native summon on awnix0 (or floating OS Browser preview on public static web)
                  </p>
                </div>
                <span className="font-mono text-[9.5px] text-[#38BDF8]">{nativeApps.length} flagship surfaces</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {nativeApps.map((app) => (
                  <div
                    key={app.id}
                    data-flagship-app={app.id}
                    className="flex flex-col justify-between rounded-lg border border-[#1E2330] bg-[#13151A] p-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white">
                          {app.icon ? `${app.icon} ` : ''}{app.name}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${app.running ? 'bg-[#38BDF8]' : 'bg-slate-600'}`}
                          title={app.running ? 'Running on awnix0' : 'Idle'}
                        />
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] text-slate-400">{app.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy === `app:${app.id}`}
                      onClick={() => void handleSummonNativeApp(app)}
                      className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-1 font-mono text-[10px] font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/22 disabled:opacity-45"
                    >
                      <ArrowUpRight className="h-3 w-3" />
                      <span>{app.running ? 'Focus App' : 'Summon'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 11 Division Filter Pills + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                <button
                  type="button"
                  data-division-filter="all"
                  onClick={() => setDivisionFilter('all')}
                  className={`rounded-full border px-2.5 py-0.5 transition ${
                    divisionFilter === 'all'
                      ? 'border-[#38BDF8]/60 bg-[#38BDF8]/18 font-semibold text-white'
                      : 'border-[#1E2330] bg-[#13151A] text-slate-400 hover:text-white'
                  }`}
                >
                  all ({personas.length})
                </button>
                {FORGE_DIVISIONS_ORDER.map((div) => {
                  const active = divisionFilter === div
                  return (
                    <button
                      key={div}
                      type="button"
                      data-division-filter={div}
                      onClick={() => setDivisionFilter(div)}
                      className={`rounded-full border px-2.5 py-0.5 transition ${
                        active
                          ? 'border-[#38BDF8]/60 bg-[#38BDF8]/18 font-semibold text-white'
                          : 'border-[#1E2330] bg-[#13151A] text-slate-400 hover:text-white'
                      }`}
                    >
                      {div} ({divisionCounts[div] ?? 0})
                    </button>
                  )
                })}
              </div>

              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  value={personaSearch}
                  onChange={(e) => setPersonaSearch(e.target.value)}
                  placeholder="Filter 62 Forge personas…"
                  className="w-full rounded-lg border border-[#1E2330] bg-[#0C0E14] py-1.5 pl-8 pr-2.5 font-mono text-[11px] text-white outline-none focus:border-[#38BDF8]/55"
                />
              </div>
            </div>

            {/* 62 Forge Personas Grid */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredPersonas.map((p) => {
                const col = DIVISION_ACCENT[p.division] || '#38BDF8'
                const env = AGENT_CAPABILITY_ENVELOPES[p.id]
                return (
                  <div
                    key={p.id}
                    data-forge-persona={p.id}
                    className="flex flex-col justify-between rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3 transition hover:border-[#38BDF8]/45"
                  >
                    <button type="button" onClick={() => openPersonaDrill(p)} className="text-left">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">{p.name}</div>
                          <div className="font-mono text-[10px]" style={{ color: col }}>
                            @{p.id}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] uppercase"
                          style={{ borderColor: `${col}55`, color: col, backgroundColor: `${col}18` }}
                        >
                          {p.division}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-relaxed text-slate-400">{p.role}</p>
                      {env && (
                        <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-[8.5px] text-slate-300">
                          {env.allowed_namespaces.slice(0, 3).map((ns) => (
                            <span key={ns} className="rounded bg-[#13151A] border border-[#1E2330] px-1.5 py-0.5">
                              {ns}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                    <div className="mt-2.5 flex items-center gap-1.5 border-t border-[#1E2330] pt-2 font-mono text-[9.5px]">
                      <button
                        type="button"
                        disabled={busy === `persona:${p.id}`}
                        onClick={() => void handleSummonPersona(p)}
                        className="flex-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-1 font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
                      >
                        {p.flagship_app ? `Launch ${p.flagship_app}` : 'Summon'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openPersonaDrill(p)}
                        className="rounded-md border border-[#1E2330] bg-[#13151A] px-2 py-1 text-slate-300 hover:text-white"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 4 · SILICON & FLEET FABRIC
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'silicon' && (
          <div className="space-y-4" data-fairies-panel="silicon">
            {/* 4 Compute Nodes Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  id: 'rtx5090',
                  title: 'RTX 5090 (:8126)',
                  host: '100.64.0.2:8126',
                  node: silicon.rtx5090,
                  hw: 'NVIDIA RTX 5090 · 32 GB VRAM',
                },
                {
                  id: 'dgx_spark_35b',
                  title: 'DGX Spark · 35B (:8124)',
                  host: '100.64.0.1:8124',
                  node: silicon.dgx_spark_35b,
                  hw: 'DGX Spark GB10 · 128 GB Unified',
                },
                {
                  id: 'dgx_spark_284b',
                  title: 'DGX Spark · 284B (:8131)',
                  host: '100.64.0.1:8131',
                  node: silicon.dgx_spark_284b,
                  hw: 'aitherapex-284b MoE Frontier',
                },
                {
                  id: 'onyx_zero_local',
                  title: 'Onyx Zero (awnix0)',
                  host: '100.64.0.3 · :47940',
                  node: silicon.onyx_zero_local,
                  hw: 'Local Desktop Host + Wayland',
                },
              ].map((item) => (
                <div
                  key={item.id}
                  data-silicon-node={item.id}
                  className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{item.title}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${
                        item.node?.ok
                          ? 'border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#38BDF8]'
                          : 'border-[#F5A642]/35 bg-[#F5A642]/12 text-[#F5A642]'
                      }`}
                    >
                      {item.node?.ok ? 'ONLINE' : 'PREVIEW'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-[#38BDF8]">{item.node?.model || 'sovereign'}</div>
                  <div className="mt-0.5 font-mono text-[9.5px] text-slate-400">{item.hw}</div>
                  <div className="mt-2 flex items-center justify-between border-t border-[#1E2330] pt-2 font-mono text-[9.5px] text-slate-400">
                    <span>{item.host}</span>
                    <span>slots: {item.node?.active_slots ?? 0}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* 4 Sovereign Platform Fabric Subsystems */}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Cpu className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>awzeal-3fs KV &amp; MoLoRA Cartridges</span>
                  </h3>
                  <span className="font-mono text-[9.5px] text-[#F5A642]">1.75 bpw Hadamard PTQ1_0</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Hot-swappable 3-step LoRA adapters (:intent-slot-router → :tool-reach → :ignis) with KV prefix caching across RTX 5090 and DGX Spark.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[9.5px]">
                  <span className="rounded bg-[#13151A] border border-[#1E2330] px-2 py-0.5 text-[#38BDF8]">:intent-slot-router</span>
                  <span className="rounded bg-[#13151A] border border-[#1E2330] px-2 py-0.5 text-[#38BDF8]">:tool-reach</span>
                  <span className="rounded bg-[#13151A] border border-[#1E2330] px-2 py-0.5 text-[#F5A642]">:ignis</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Server className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>awboot PXE / bootc &amp; AWS Core</span>
                  </h3>
                  <span className="font-mono text-[9.5px] text-[#38BDF8]">Cosign + Greenboot</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Wired-LAN UEFI HTTP Boot, ProxyDHCP &amp; TFTP served from DGX Spark (192.168.1.112) + AitherMesh WireGuard overlay (10.77.0.0/16).
                </p>
              </div>

              <div className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Swarm100K &amp; a30.sh A2A Edge</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => onSpawnChildWindow?.({ url: 'https://a30.sh', title: 'a30.sh · A2A Command' })}
                    className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-0.5 font-mono text-[9.5px] text-[#38BDF8] hover:bg-[#38BDF8]/22"
                  >
                    Open a30.sh ↗
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  105,000 zero-libc microagents across Cloudflare Edge WASM, GHA ELF shards, Browser Web Workers, and Sovereign Silicon with RFC-6962 Merkle proofs.
                </p>
              </div>

              <div className="rounded-xl border border-rose-500/30 bg-[#0C0E14] p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Shield className="h-3.5 w-3.5 text-rose-400" />
                    <span>AitherMicroSec Autonomous SOC (:8240)</span>
                  </h3>
                  <span className="font-mono text-[9.5px] text-rose-300">
                    {summary.microsec?.advisory_count ?? 12} advisories
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  14,856 B static zero-libc ELF / 13,466 B WASM security triage runtime · 3-hour autonomous SOC · Ed25519 awseal + RED→PATCH→GREEN awpatch.
                </p>
              </div>
            </div>

            {/* OccupySaaS & Local Units Strip */}
            <section className="rounded-xl border border-[#1E2330] bg-[#0C0E14] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold text-white">Onyx Zero systemd Units &amp; OccupySaaS Stack</h3>
                <button
                  type="button"
                  onClick={() => onSpawnChildWindow?.({ basicId: 'server_manager', title: 'Server Manager' })}
                  className="font-mono text-[10px] text-[#38BDF8] hover:underline"
                >
                  Open Server Manager →
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {occupysaasUnits.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded-lg border border-[#1E2330] bg-[#13151A] px-3 py-2 font-mono text-[10px]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">{u.label || u.id}</div>
                      <div className="truncate text-[9px] text-slate-400">{u.unit}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] uppercase ${
                        u.active
                          ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                          : 'bg-[#0C0E14] text-slate-400'
                      }`}
                    >
                      {u.active ? 'active' : u.state || 'preview'}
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
                  ? 'Query Lyra / AitherBrain (:8270)'
                  : `Send Directive to @${modalTargetPersona}`
        }
        subtitle={
          liveBridge
            ? 'Executes live via awnix0 (:47940) platform bridge'
            : 'Static Preview · Connect awnix0 for live execution'
        }
        onClose={() => setModalKind(null)}
      >
        <div className="space-y-3 font-mono text-[11px]">
          {modalKind === 'harness' && (
            <>
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-slate-400">Harness Runtime</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {HARNESS_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setModalHarness(h.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left transition ${
                        modalHarness === h.id
                          ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-white'
                          : 'border-[#1E2330] bg-[#13151A] text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="font-semibold">{h.label}</div>
                      <div className="text-[9px] text-slate-400">{h.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-slate-400">Worktree / Repo Path</label>
                <input
                  value={modalRepo}
                  onChange={(e) => setModalRepo(e.target.value)}
                  className="w-full rounded-lg border border-[#1E2330] bg-[#07080B] px-2.5 py-1.5 text-white outline-none focus:border-[#38BDF8]/55"
                />
              </div>
            </>
          )}

          {modalKind === 'research' && (
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-slate-400">Research Subsystem</label>
              <select
                value={modalEngine}
                onChange={(e) =>
                  setModalEngine(
                    e.target.value as 'deep_research' | 'lyra_brain' | 'math_swarm' | 'world_model' | 'exa',
                  )
                }
                className="w-full rounded-lg border border-[#1E2330] bg-[#07080B] px-2.5 py-1.5 text-white outline-none"
              >
                <option value="deep_research">Deep Research (dr_* multi-angle sweep + Fusion QA)</option>
                <option value="lyra_brain">Lyra / AitherBrain Knowledge Graph (:8270)</option>
                <option value="math_swarm">Math Swarm (Lean 4 / Z3 / SymPy Verifiers)</option>
                <option value="world_model">AitherWorldModel (:8197 JEPA /plan /imagine)</option>
                <option value="exa">Exa / AitherSearch Semantic Web Sweep</option>
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-slate-400">
              {modalKind === 'research' ? 'Research Question / Hypothesis' : 'Task Directive / Prompt'}
            </label>
            <textarea
              rows={3}
              value={modalPrompt}
              onChange={(e) => setModalPrompt(e.target.value)}
              placeholder={
                modalKind === 'research'
                  ? 'Enter research question or claim to verify with citations…'
                  : 'Describe what the harness or agent should build or verify…'
              }
              className="w-full rounded-lg border border-[#1E2330] bg-[#07080B] px-2.5 py-1.5 text-white placeholder:text-slate-500 outline-none focus:border-[#38BDF8]/55"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalKind(null)}
              className="rounded-lg border border-[#1E2330] bg-[#13151A] px-3 py-1.5 text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              data-modal-dispatch-submit="true"
              onClick={() => void submitModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 font-semibold text-[#07080B] hover:brightness-110"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Dispatch</span>
            </button>
          </div>
        </div>
      </OsSmallActionModal>
    </div>
  )
}

export default FairiesResearchSoftwareWindow
