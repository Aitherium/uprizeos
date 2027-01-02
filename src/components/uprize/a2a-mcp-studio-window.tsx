'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   A2A · MCP-TO-UI · HYDRA OPS STUDIO — Flagship UprizeOS Agentic Command Deck

   Three unified workspaces with 100% contract parity against `:47940` and
   honest interactive static previews when running outside loopback:
     1. A2A Agents & Dynamic UIs — All 14 A2A/1.0 Agent Cards (5 Core Spirits,
        8 Occupy Hydra Heads, 1 Hydra Ops Autopilot), 1-click "Summon Agent UI",
        multi-agent Handoff Studio + preset chains + live Task/Handoff DAG Trace.
     2. MCP-to-UI Studio — Filterable catalog of 31 real MCP tools across 10
        packs, live JSON-Schema -> A2UI v0.9 compiler, REAL tool invocation with
        inline Hard-T2 Decision Card gate, live result A2UI + awdit receipts,
        "Pop Out as Dynamic Window", and "Hand Off to Agent".
     3. Hydra Ops · Morning Brief — 60-Second Morning Brief: T1 Batch 1-click
        Approve All, Fail-Closed T2 Decision Cards, T0 Receipts + 1-click
        Rollback, Earned Autonomy meters (runs/30), 5 Cross-App Playbooks
        (Dry-Run -> Apply), and 4 Sovereign Foundation Roles.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { registerGestureDismissHandler } from '../../lib/uprize-gestures'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Compass,
  Copy,
  Cpu,
  ExternalLink,
  GitBranch,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react'
import { A2uiBlock } from '../a2ui/a2ui-block'
import { BASIC_CATALOG_ID, type ActionMessage, type ErrorMessage } from '@/lib/a2ui/protocol'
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
import { agUiBus } from './ag-ui-bus'
import { fetchOpenawHydraBundle, openawFetch } from './openaw-cloud-bridge'
import {
  AGENT_CAPABILITY_ENVELOPES,
  approveHydraT1Batch,
  approveMcpDecision,
  buildStaticMcpToolInvoke,
  decideHydraT2Card,
  delegateA2aTask,
  fetchPacksSkillsCatalog,
  getHydraOpsBrief,
  getMcpUiCatalog,
  getStaticMcpToolsSearch,
  getStaticPacksSkillsCatalog,
  handoffA2aTask,
  invokeMcpTool,
  invokeMcpUiTool,
  isPlatformBridgeAvailable,
  listA2aAgents,
  listA2aEvents,
  listA2aTasks,
  MASTER_CATALOG_COUNTS,
  MCP_MAX_ROUTED_SCHEMAS,
  MCP_META_TOOLS,
  projectMcpUi,
  rejectMcpDecision,
  rollbackHydraReceipt,
  runHydraPlaybook,
  runPacksSkillsAction,
  searchMcpTools,
  seedHydraDemo,
  type A2aAgentCard,
  type A2aAgUiEventRecord,
  type A2aHandoffEdge,
  type A2aHotbarAction,
  type A2aSpawnWindowSpec,
  type A2aTaskRecord,
  type A2aTrustTier,
  type HydraOpsBriefResponse,
  type HydraOpsPlaybookResult,
  type McpRoutedToolItem,
  type McpToolInvokeResponse,
  type McpToolsSearchResponse,
  type McpUiCatalogResponse,
  type McpUiInvokeResponse,
  type McpUiToolDef,
  type PacksSkillsCatalogResponse,
} from './platform-bridge'
import {
  buildClientA2aDelegatePreview,
  buildClientMcpUiInvokePreview,
  buildClientMcpUiProjection,
  buildStaticPlaybookPreview,
  evaluateMcpInvokeGate,
  getStaticA2aAgents,
  getStaticHydraOpsBrief,
  getStaticMcpUiCatalog,
} from './static-client-fallback'

export type A2aStudioTab = 'a2a' | 'mcp' | 'hydra' | 'shelf'

export interface A2aMcpStudioLaunchCommand {
  nonce: number
  tab?: A2aStudioTab
  org?: string
  summonAgentId?: string
  summonPrompt?: string
  mcpPack?: string
  mcpTool?: string
  playbookId?: string
  dryRunOnly?: boolean
}

export interface A2aMcpStudioWindowProps {
  accentHex?: string
  tier?: SovereignOsTierId | string
  osPreset?: string
  initialTab?: A2aStudioTab
  initialOrg?: 'acme' | 'aitherium' | 'occupysaas'
  launchCommand?: A2aMcpStudioLaunchCommand | null
  onSpawnAgentWindow?: (spec: A2aSpawnWindowSpec) => void
  onOpenWindow?: (id: 'occupysaas' | 'server_manager' | 'workos' | 'zeroauthy' | 'salescompel') => void
}

/** Builds a schema-valid A2UI v0.9 surface for spawning an openCopilot or a30.sh Studio card onto the desktop. */
export function buildTrinityStudioA2ui(opts: {
  surfaceId: string
  title: string
  routeLabel: string
  answer: string
  citations?: readonly { title: string; url: string }[]
}): string {
  const safeBody = (opts.answer || 'Ready for sovereign execution.').slice(0, 1200)
  const citeLines = (opts.citations || [])
    .slice(0, 4)
    .map((c) => `• ${c.title}${c.url ? ` (${c.url})` : ''}`)
    .join('\n')
  const components: Array<Record<string, unknown>> = [
    {
      id: 'root',
      component: 'Column',
      children: citeLines ? ['hdr', 'sub', 'body', 'cites'] : ['hdr', 'sub', 'body'],
    },
    { id: 'hdr', component: 'Text', variant: 'h2', text: opts.title },
    { id: 'sub', component: 'Text', variant: 'caption', text: opts.routeLabel },
    { id: 'body', component: 'Text', variant: 'body', text: safeBody },
  ]
  if (citeLines) {
    components.push({ id: 'cites', component: 'Text', variant: 'caption', text: citeLines })
  }
  return JSON.stringify([
    { version: 'v0.9', createSurface: { surfaceId: opts.surfaceId, catalogId: BASIC_CATALOG_ID } },
    { version: 'v0.9', updateComponents: { surfaceId: opts.surfaceId, components } },
  ])
}

interface HandoffPresetChain {
  id: string
  label: string
  from: string
  to: string
  prompt: string
  badge: string
}

const HANDOFF_PRESET_CHAINS: readonly HandoffPresetChain[] = [
  {
    id: 'deal_sign_kickoff',
    label: 'Deal → Sign → Kickoff',
    from: 'salescompel-agent',
    to: 'signxline-agent',
    prompt: 'Convert closed-won enterprise opportunity into sealed SignXLine MSA and prepare Gidora kickoff tickets.',
    badge: 'Revenue',
  },
  {
    id: 'hire_sso_it_chat',
    label: 'Hire → SSO → IT → Chat',
    from: 'serenehr-agent',
    to: 'zeroauthy-agent',
    prompt: 'Provision ZeroAuthy OIDC passkey invite, Servidora laptop ticket & Whisperwell welcome for newly hired engineer.',
    badge: 'People Ops',
  },
  {
    id: 'incident_to_kb',
    label: 'Incident → KB',
    from: 'servidora-agent',
    to: 'sophidora-agent',
    prompt: 'Escalate resolved P1 incident into a reusable Sophidora postmortem runbook and index to Company Brain.',
    badge: 'ITSM',
  },
  {
    id: 'cve_p1_awpatch',
    label: 'CVE → P1 → awpatch',
    from: 'servidora-agent',
    to: 'hydra-ops-agent',
    prompt: 'Verify Ed25519 awpatch bundle with RED->PATCH->GREEN proof and stage Hard-T2 Decision Card for prod rollout.',
    badge: 'Hard T2',
  },
  {
    id: 'ticket_kb_ai_gidora_datawell',
    label: 'Customer Ticket → KB & $0 AI → Gidora Bug → DataWell Receipt',
    from: 'greetwell-agent',
    to: 'datawell-agent',
    prompt: 'Resolve customer ticket using SalesCompel + Sophidora KB at $0.00 local AI, escalate bug to Gidora if needed & record Chronicle .anb receipt in DataWell.',
    badge: 'Support · .anb',
  },
]

const ORG_OPTIONS: readonly ('acme' | 'aitherium' | 'occupysaas')[] = ['acme', 'aitherium', 'occupysaas']

const DG_CARD_STYLE: CSSProperties = {
  backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)',
}

const DG_INSET_STYLE: CSSProperties = {
  backgroundColor: 'color-mix(in srgb, var(--dg-bg-base, #090b0f) 80%, transparent)',
}

const DG_MODAL_STYLE: CSSProperties = {
  backgroundColor: 'var(--dg-bg-elevated, #12151d)',
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/55 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

function trustBadgeClass(tier: A2aTrustTier | string): string {
  if (tier === 'T2') return 'border-rose-400/45 bg-rose-500/15 text-rose-200'
  if (tier === 'T1') return 'border-amber-400/45 bg-amber-500/15 text-amber-200'
  return 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
}

function validateJsonObjectText(raw: string): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, value: {} }
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Arguments payload must be a JSON object (e.g. {"limit": 10}).' }
    }
    return { ok: true, value: parsed as Record<string, unknown> }
  } catch {
    return { ok: false, error: 'Invalid JSON syntax — check quotes, commas, and closing braces.' }
  }
}

export function A2aMcpStudioWindow({
  accentHex = '#38BDF8',
  tier,
  osPreset,
  initialTab = 'a2a',
  initialOrg = 'aitherium',
  launchCommand,
  onSpawnAgentWindow,
  onOpenWindow,
}: A2aMcpStudioWindowProps) {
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
  const bridgeAvailable = isPlatformBridgeAvailable()

  const [tab, setTab] = useState<A2aStudioTab>(() => {
    if (initialTab === 'hydra' && !tierCaps.hydraBusiness) return 'a2a'
    if ((initialTab === 'mcp' || initialTab === 'shelf') && !tierCaps.openCopilot) return 'a2a'
    return initialTab
  })
  const effectiveTab: A2aStudioTab =
    (tab === 'hydra' && !tierCaps.hydraBusiness) ||
    ((tab === 'mcp' || tab === 'shelf') && !tierCaps.openCopilot)
      ? 'a2a'
      : tab
  const [org, setOrg] = useState<'acme' | 'aitherium' | 'occupysaas'>(initialOrg)
  const [bridgeOffline, setBridgeOffline] = useState(!bridgeAvailable)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)
  const [aguiPulseCount, setAguiPulseCount] = useState(() => agUiBus.recent(40).length)

  // Native Sovereign Trinity Studio cards (openCopilot & a30.sh 5-Specialist A2A)
  const [ocLane, setOcLane] = useState<OpenCopilotLaneId>('sovereign')
  const [ocPrompt, setOcPrompt] = useState('')
  const [ocResult, setOcResult] = useState<TrinityAnswerResult | null>(null)
  const [a30Spec, setA30Spec] = useState<A30SpecialistId>('auto')
  const [a30Prompt, setA30Prompt] = useState('')
  const [a30Result, setA30Result] = useState<TrinityAnswerResult | null>(null)

  // Tab 1: A2A Agents & Handoffs
  const [agents, setAgents] = useState<A2aAgentCard[]>(() => getStaticA2aAgents(initialOrg).agents || [])
  const [agentCategory, setAgentCategory] = useState<'all' | 'spirit' | 'hydra_head' | 'autopilot'>('all')
  const [agentSearch, setAgentSearch] = useState('')
  const [agentPrompts, setAgentPrompts] = useState<Record<string, string>>({})
  const [handoffFrom, setHandoffFrom] = useState('salescompel-agent')
  const [handoffTo, setHandoffTo] = useState('signxline-agent')
  const [handoffPrompt, setHandoffPrompt] = useState(HANDOFF_PRESET_CHAINS[0].prompt)
  const [tasks, setTasks] = useState<A2aTaskRecord[]>([])
  const [handoffEdges, setHandoffEdges] = useState<A2aHandoffEdge[]>([])
  const [recentEvents, setRecentEvents] = useState<A2aAgUiEventRecord[]>([])

  // Tab 2: MCP-to-UI Studio
  const [mcpCatalog, setMcpCatalog] = useState<McpUiCatalogResponse>(() => getStaticMcpUiCatalog(initialOrg))
  const [mcpPackFilter, setMcpPackFilter] = useState<string>('all')
  const [mcpSearch, setMcpSearch] = useState('')
  const [selectedTool, setSelectedTool] = useState<McpUiToolDef>(
    () => getStaticMcpUiCatalog(initialOrg).tools?.[2] || getStaticMcpUiCatalog(initialOrg).tools![0],
  )
  const [projectedSource, setProjectedSource] = useState<string>(() => {
    const first = getStaticMcpUiCatalog(initialOrg).tools?.[2] || getStaticMcpUiCatalog(initialOrg).tools![0]
    return buildClientMcpUiProjection(first.pack, first.tool, first.schema, { org: initialOrg, trustTier: first.trust_tier }).a2uiSource
  })
  const [projectedSurfaceId, setProjectedSurfaceId] = useState<string>('mcp_salescompel_deals_list')
  const [projectedVia, setProjectedVia] = useState<string>('client-preview')
  const [projectedHotbar, setProjectedHotbar] = useState<A2aHotbarAction[]>([
    { key: 'F1', id: 'btn_run', label: 'Run deals.list', actionName: 'mcp_invoke' },
    { key: 'F2', id: 'btn_reset', label: 'Dry-Run', actionName: 'mcp_dry_run' },
  ])
  const [lastInvoke, setLastInvoke] = useState<McpUiInvokeResponse | null>(null)
  const [pendingT2Gate, setPendingT2Gate] = useState<{
    kind: 'mcp' | 'playbook'
    pack?: string
    tool?: string
    arguments?: Record<string, unknown>
    playbookId?: string
    suggestedCardId: string
    reason: string
  } | null>(null)
  const [t2ConfirmChecked, setT2ConfirmChecked] = useState(false)
  const [t2CardIdInput, setT2CardIdInput] = useState('')
  const [t2FormError, setT2FormError] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const handleCopyText = useCallback((key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {})
    }
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800)
  }, [])

  // Tab 3: Hydra Ops · Morning Brief
  const [brief, setBrief] = useState<HydraOpsBriefResponse>(() => getStaticHydraOpsBrief(initialOrg))
  const [t2DecisionCardIds, setT2DecisionCardIds] = useState<Record<string, string>>({})
  const [playbookResult, setPlaybookResult] = useState<HydraOpsPlaybookResult | null>(null)

  // 6-Layer 2-Hop Routed MCP Gateway (336 modules / 2,568 tools) + Shelf (37 packs / 112 skills / 102 bricks)
  const [routedQuery, setRoutedQuery] = useState('')
  const [routedModule, setRoutedModule] = useState('')
  const [routedAgent, setRoutedAgent] = useState('')
  const [routedLimit, setRoutedLimit] = useState<number>(6)
  const [routedResult, setRoutedResult] = useState<McpToolsSearchResponse>(() => getStaticMcpToolsSearch({ limit: 6 }))
  const [routedArgsJson, setRoutedArgsJson] = useState<string>('{}')
  const [routedInvokeRes, setRoutedInvokeRes] = useState<McpToolInvokeResponse | null>(null)
  const [shelfCatalog, setShelfCatalog] = useState<PacksSkillsCatalogResponse>(() => getStaticPacksSkillsCatalog('all'))
  const [shelfKind, setShelfKind] = useState<'packs' | 'skills' | 'bricks'>('packs')
  const [shelfQuery, setShelfQuery] = useState('')

  const runRoutedMcpSearch = useCallback(
    async (overrides?: { q?: string; module?: string; agent?: string; limit?: number }) => {
      const q = overrides?.q ?? routedQuery
      const mod = overrides?.module ?? routedModule
      const ag = overrides?.agent ?? routedAgent
      const lim = Math.min(MCP_MAX_ROUTED_SCHEMAS, Math.max(1, overrides?.limit ?? routedLimit))
      if (!isPlatformBridgeAvailable()) {
        setRoutedResult(getStaticMcpToolsSearch({ q, module: mod, agent: ag, limit: lim }))
        return
      }
      setBusy('routed:search')
      try {
        const res = await searchMcpTools({ q, module: mod, agent: ag, limit: lim })
        if (res.ok && res.data) {
          setRoutedResult(res.data)
        } else {
          setRoutedResult(getStaticMcpToolsSearch({ q, module: mod, agent: ag, limit: lim }))
        }
      } finally {
        setBusy(null)
      }
    },
    [routedAgent, routedLimit, routedModule, routedQuery],
  )

  const routedArgsValidation = useMemo(() => validateJsonObjectText(routedArgsJson), [routedArgsJson])

  const runRoutedMcpCall = useCallback(
    async (
      toolItem: McpRoutedToolItem,
      opts: { approved?: boolean; decisionCardId?: string } = {},
    ) => {
      const checkedArgs = validateJsonObjectText(routedArgsJson)
      if (!checkedArgs.ok) {
        setBanner({ kind: 'err', text: checkedArgs.error })
        return
      }
      const parsedArgs = checkedArgs.value
      setBusy(`routed:call:${toolItem.name}`)
      try {
        if (isPlatformBridgeAvailable()) {
          const res =
            opts.approved && opts.decisionCardId
              ? await approveMcpDecision(opts.decisionCardId)
              : await invokeMcpTool(toolItem.name, parsedArgs, {
                  agent: routedAgent || toolItem.owner_agent,
                  approved: opts.approved,
                  decision_card_id: opts.decisionCardId,
                  hop: 1,
                })
          if (res.data && (res.data.status || res.data.tool)) {
            setRoutedInvokeRes(res.data)
            setBanner({
              kind: res.data.ok ? 'ok' : res.data.status === 'pending_approval' ? 'info' : 'err',
              text:
                res.data.status === 'pending_approval'
                  ? `Write-Gated Decision Card staged (${res.data.decision_card_id}) — approve below to replay exact validated payload.`
                  : res.data.status === 'delegate_required'
                    ? `Out-of-envelope for @${routedAgent} — delegate via A2A to @${res.data.delegate_to}.`
                    : res.data.ok
                      ? `Executed ${toolItem.name} (${res.data.access || 'read'}) · :ignis verified.`
                      : res.data.error || `Call failed for ${toolItem.name}`,
            })
            return
          }
        }
        const preview = buildStaticMcpToolInvoke(toolItem.name, parsedArgs, {
          agent: routedAgent || toolItem.owner_agent,
          approved: opts.approved,
          decision_card_id: opts.decisionCardId,
          hop: 1,
        })
        setRoutedInvokeRes(preview)
        setBanner({
          kind: preview.ok ? 'info' : 'err',
          text:
            preview.status === 'pending_approval'
              ? `Write-Gated Decision Card ${preview.decision_card_id} staged (Static Preview) — click Approve & Replay to execute.`
              : preview.status === 'delegate_required'
                ? `Out-of-envelope — delegate to @${preview.delegate_to}.`
                : `Executed ${toolItem.name} (Static Preview · Connect local Aither bridge for live gateway execution).`,
        })
      } finally {
        setBusy(null)
      }
    },
    [routedAgent, routedArgsJson],
  )

  const handleRejectRoutedDecision = async (decisionCardId: string) => {
    setBusy(`routed:reject:${decisionCardId}`)
    try {
      if (isPlatformBridgeAvailable()) {
        await rejectMcpDecision(decisionCardId)
      }
      setRoutedInvokeRes((prev) =>
        prev && prev.decision_card_id === decisionCardId
          ? { ...prev, status: 'rejected', error: `Decision Card ${decisionCardId} rejected by operator.` }
          : prev,
      )
      setBanner({ kind: 'info', text: `Rejected Decision Card ${decisionCardId}.` })
    } finally {
      setBusy(null)
    }
  }

  const handleShelfAction = async (kind: 'packs' | 'skills' | 'bricks', id: string, action: 'enable' | 'disable' | 'info') => {
    setBusy(`shelf:${kind}:${id}`)
    try {
      if (isPlatformBridgeAvailable()) {
        const res = await runPacksSkillsAction(kind, id, action)
        setBanner({
          kind: res.ok ? 'ok' : 'err',
          text: res.ok ? `${kind}/${id}: ${action} complete (${res.data?.detail || 'ok'}).` : res.error || 'Action failed.',
        })
        const refreshed = await fetchPacksSkillsCatalog('all')
        if (refreshed.ok && refreshed.data) setShelfCatalog(refreshed.data)
        return
      }
      if (kind === 'packs' && (action === 'enable' || action === 'disable')) {
        setShelfCatalog((prev) => ({
          ...prev,
          packs: (prev.packs || []).map((p) => (p.id === id ? { ...p, enabled: action === 'enable' } : p)),
        }))
      }
      setBanner({
        kind: 'info',
        text: `${kind}/${id} (${action}) updated in Static Preview · Connect local Aither bridge for live adk execution.`,
      })
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    return agUiBus.subscribeBatched(
      (batch) => {
        setAguiPulseCount((c) => c + batch.length)
      },
      { skipWhenHidden: true },
    )
  }, [])

  const runStudioOpenCopilot = useCallback(async () => {
    if (!tierCaps.openCopilot) return
    const q = ocPrompt.trim() || 'Verify PR diff hygiene, TypeScript strictness, and unit test coverage'
    const runId = `oc_${Date.now().toString(36)}`
    setBusy('trinity:opencopilot')
    agUiBus.emit({
      type: 'RUN_STARTED',
      runId,
      agentId: 'opencopilot',
      label: `openCopilot (${ocLane})`,
    })
    try {
      const res = await dispatchOpenCopilotTask(q, { lane: ocLane, workspaceSlug: org, tier: tierCaps.id })
      setOcResult(res)
      agUiBus.emit({
        type: 'RUN_FINISHED',
        runId,
        agentId: 'opencopilot',
        label: res.routeLabel,
      })
      setBanner({
        kind: res.ok ? 'ok' : 'info',
        text: res.ok
          ? `${res.routeLabel} completed (${res.citations.length} reference${res.citations.length === 1 ? '' : 's'}).`
          : res.error || 'openCopilot returned an offline preview.',
      })
    } finally {
      setBusy(null)
    }
  }, [ocLane, ocPrompt, org, tierCaps.id, tierCaps.openCopilot])

  const runStudioA30 = useCallback(async () => {
    if (!tierCaps.a30Specialists) return
    const q = a30Prompt.trim() || 'Summarize key architecture & market trade-offs with primary citations'
    const resolvedSpec = a30Spec === 'auto' ? inferA30Specialist(q) : a30Spec
    const specMeta = getA30SpecialistMeta(resolvedSpec)
    const runId = `a30_${Date.now().toString(36)}`
    setBusy('trinity:a30')
    agUiBus.emit({
      type: 'A2A_HANDOFF',
      runId,
      agentId: `a30-${resolvedSpec}`,
      label: `a30.sh → ${specMeta.name} (${specMeta.role})`,
      detail: q.slice(0, 120),
    })
    try {
      const res = await askAitherSearchOrA30(q, { specialist: a30Spec, tier: tierCaps.id })
      setA30Result(res)
      agUiBus.emit({
        type: 'RUN_FINISHED',
        runId,
        agentId: `a30-${res.specialist || resolvedSpec}`,
        label: res.routeLabel,
      })
      setBanner({
        kind: res.ok ? 'ok' : 'info',
        text: res.ok
          ? `${res.routeLabel} answered with ${res.citations.length} cited source${res.citations.length === 1 ? '' : 's'}.`
          : res.error || `a30.sh (${specMeta.name}) unavailable right now.`,
      })
    } finally {
      setBusy(null)
    }
  }, [a30Prompt, a30Spec, tierCaps.a30Specialists, tierCaps.id])

  const spawnTrinityResultWindow = useCallback(
    (kind: 'opencopilot' | 'a30', result: TrinityAnswerResult) => {
      if (!onSpawnAgentWindow) return
      const isOc = kind === 'opencopilot'
      const title = isOc ? 'openCopilot · Verification Workspace' : `a30.sh · ${result.specialistName || 'Specialist'}`
      const surfaceId = `trinity_${kind}_${Date.now().toString(36)}`
      const a2uiSource = buildTrinityStudioA2ui({
        surfaceId,
        title,
        routeLabel: result.routeLabel,
        answer: result.answer,
        citations: result.citations,
      })
      onSpawnAgentWindow({
        title,
        subtitle: result.routeLabel,
        prompt: isOc ? ocPrompt || 'openCopilot task' : a30Prompt || 'a30.sh query',
        accent: isOc ? '#38BDF8' : '#A78BFA',
        agentId: isOc ? 'opencopilot' : `a30-${result.specialist || 'lyra'}`,
        agentName: isOc ? 'openCopilot' : result.specialistName || 'a30.sh',
        surfaceId,
        a2uiSource,
        trustTier: 'T1',
      })
    },
    [a30Prompt, ocPrompt, onSpawnAgentWindow],
  )

  const projectToolSchema = useCallback(
    async (toolDef: McpUiToolDef, activeOrg = org) => {
      setSelectedTool(toolDef)
      setLastInvoke(null)
      setPendingT2Gate(null)
      setBusy(`proj:${toolDef.pack}.${toolDef.tool}`)
      try {
        const res = await projectMcpUi({
          pack: toolDef.pack,
          tool: toolDef.tool,
          schema: toolDef.schema as Record<string, unknown>,
          org: activeOrg,
        })
        if (res.ok && res.data?.a2uiSource) {
          setProjectedSource(res.data.a2uiSource)
          setProjectedSurfaceId(res.data.surfaceId || `mcp_${toolDef.pack}_${toolDef.tool}`)
          setProjectedVia(res.data.via || 'a2ui-host')
          setProjectedHotbar(Array.isArray(res.data.hotbar_actions) ? res.data.hotbar_actions : [])
        } else {
          const fallback = buildClientMcpUiProjection(toolDef.pack, toolDef.tool, toolDef.schema, {
            org: activeOrg,
            trustTier: toolDef.trust_tier,
          })
          setProjectedSource(fallback.a2uiSource)
          setProjectedSurfaceId(fallback.surfaceId)
          setProjectedVia(fallback.via)
          setProjectedHotbar(fallback.hotbar_actions)
        }
      } finally {
        setBusy(null)
      }
    },
    [org],
  )

  const refreshAll = useCallback(
    async (targetOrg = org) => {
      if (!isPlatformBridgeAvailable()) {
        setAgents(getStaticA2aAgents(targetOrg).agents || [])
        setMcpCatalog(getStaticMcpUiCatalog(targetOrg))
        const cloud = await fetchOpenawHydraBundle(targetOrg)
        setBridgeOffline(!cloud.live)
        setBrief(cloud.brief || getStaticHydraOpsBrief(targetOrg))
        return
      }
      setLoading(true)
      try {
        const [agRes, tRes, evRes, catRes, brRes, rtRes, shRes] = await Promise.all([
          listA2aAgents(targetOrg),
          listA2aTasks(30),
          listA2aEvents(40),
          getMcpUiCatalog(targetOrg),
          getHydraOpsBrief(targetOrg),
          searchMcpTools({ limit: routedLimit }),
          fetchPacksSkillsCatalog('all'),
        ])
        let anyLive = false
        if (rtRes.ok && rtRes.data) {
          setRoutedResult(rtRes.data)
          anyLive = true
        }
        if (shRes.ok && shRes.data) {
          setShelfCatalog(shRes.data)
          anyLive = true
        }
        if (agRes.ok && Array.isArray(agRes.data?.agents) && agRes.data.agents.length > 0) {
          setAgents(agRes.data.agents)
          anyLive = true
        } else {
          setAgents(getStaticA2aAgents(targetOrg).agents || [])
        }
        if (tRes.ok && tRes.data) {
          setTasks(Array.isArray(tRes.data.tasks) ? tRes.data.tasks : [])
          setHandoffEdges(Array.isArray(tRes.data.edges) ? tRes.data.edges : [])
          anyLive = true
        }
        if (evRes.ok && Array.isArray(evRes.data?.events)) {
          setRecentEvents(evRes.data.events)
          anyLive = true
        }
        if (catRes.ok && Array.isArray(catRes.data?.tools) && catRes.data.tools.length > 0) {
          setMcpCatalog(catRes.data)
          anyLive = true
        } else {
          setMcpCatalog(getStaticMcpUiCatalog(targetOrg))
        }
        if (brRes.ok && brRes.data) {
          setBrief(brRes.data)
          anyLive = true
        } else {
          setBrief(getStaticHydraOpsBrief(targetOrg))
        }
        setBridgeOffline(!anyLive)
      } finally {
        setLoading(false)
      }
    },
    [org],
  )

  useEffect(() => {
    void refreshAll(org)
  }, [org, refreshAll])

  const summonAgentUi = useCallback(
    async (agent: A2aAgentCard, promptOverride?: string) => {
      const prompt = (promptOverride ?? agentPrompts[agent.id] ?? agent.suggested_prompts[0] ?? `Build workspace for ${agent.name}`).trim()
      const runId = `a2a_${Date.now().toString(36)}`
      setBusy(`summon:${agent.id}`)
      agUiBus.emit({
        type: 'RUN_STARTED',
        runId,
        agentId: agent.id,
        trustTier: agent.trust_tier_floor,
        label: `Summon ${agent.handle} UI`,
      })
      try {
        const res = await delegateA2aTask(agent.id, prompt, {
          org,
          generate_ui: true,
        })
        const data =
          res.ok && res.data?.a2uiSource
            ? res.data
            : buildClientA2aDelegatePreview(agent.id, prompt, { org })
        const isLive = Boolean(res.ok && res.data?.a2uiSource)

        if (data.task) {
          setTasks((prev) => [data.task!, ...prev.filter((t) => t.id !== data.task!.id)].slice(0, 30))
        }
        if (Array.isArray(data.agui_events)) {
          setRecentEvents((prev) => [...data.agui_events!, ...prev].slice(0, 40))
        }

        const primaryTool = agent.mcp_tools[0] || ''
        const dotIdx = primaryTool.indexOf('.')
        const fallbackBinding =
          dotIdx > 0
            ? { pack: primaryTool.slice(0, dotIdx), tool: primaryTool.slice(dotIdx + 1) }
            : undefined

        const spawnSpec: A2aSpawnWindowSpec = {
          title: data.title || agent.name,
          subtitle: isLive ? `${agent.handle} · Live A2A/1.0` : `${agent.handle} · Static Preview`,
          prompt,
          accent: data.accent || agent.accent,
          agentId: agent.id,
          agentName: agent.name,
          a2aTaskId: data.task?.id || data.task_id,
          surfaceId: data.surfaceId || `a2a_${agent.id}`,
          a2uiSource: data.a2uiSource,
          a2ui_messages: data.a2ui_messages,
          hotbar_actions: data.hotbar_actions,
          mcpBinding: data.mcp_binding || fallbackBinding,
          trustTier: data.trust_tier || agent.trust_tier_floor,
          handoffTargets: data.handoff_targets || agent.handoff_targets,
          receiptId: data.receipt_id || data.audit_event_id,
        }

        agUiBus.emit({
          type: 'A2UI_SURFACE',
          runId,
          agentId: agent.id,
          taskId: spawnSpec.a2aTaskId,
          surfaceId: spawnSpec.surfaceId,
          trustTier: spawnSpec.trustTier,
          label: `${agent.handle} UI spawned`,
        })
        agUiBus.emit({
          type: 'RUN_FINISHED',
          runId,
          agentId: agent.id,
          taskId: spawnSpec.a2aTaskId,
          label: `${agent.handle} ready`,
        })

        onSpawnAgentWindow?.(spawnSpec)
        setBanner({
          kind: isLive ? 'ok' : 'info',
          text: isLive
            ? `Summoned live ${agent.handle} A2UI window (${spawnSpec.a2aTaskId || 'ready'}) · awdit recorded.`
            : `Summoned ${agent.handle} interactive preview window (connect local Aither bridge for live ledger).`,
        })
      } finally {
        setBusy(null)
      }
    },
    [agentPrompts, onSpawnAgentWindow, org],
  )

  const executeHandoff = useCallback(
    async (fromId = handoffFrom, toId = handoffTo, directive = handoffPrompt) => {
      const cleanPrompt = directive.trim() || `Handoff from @${fromId} to @${toId}`
      const parentId = tasks[0]?.id || `task_root_${Date.now().toString(36)}`
      const runId = `ho_${Date.now().toString(36)}`
      setBusy('handoff')
      agUiBus.emit({
        type: 'A2A_HANDOFF',
        runId,
        agentId: toId,
        taskId: parentId,
        label: `@${fromId} → @${toId}`,
        detail: cleanPrompt.slice(0, 120),
      })
      try {
        const res = await handoffA2aTask({
          from_agent: fromId,
          to_agent: toId,
          parent_task_id: parentId,
          prompt: cleanPrompt,
          org,
          generate_ui: true,
        })
        const isLive = Boolean(res.ok && res.data?.a2uiSource)
        const data = isLive
          ? res.data
          : buildClientA2aDelegatePreview(toId, cleanPrompt, {
              org,
              parent_task_id: parentId,
              handoff_from: fromId,
            })

        const targetCard = agents.find((a) => a.id === toId)
        const edge: A2aHandoffEdge = data.handoff_edge || {
          id: `edge_${Date.now().toString(36)}`,
          from_agent: fromId,
          to_agent: toId,
          parent_task_id: parentId,
          child_task_id: data.task?.id || data.task_id,
          prompt: cleanPrompt,
          created_at: new Date().toISOString(),
        }
        setHandoffEdges((prev) => [edge, ...prev].slice(0, 30))
        if (data.task) {
          setTasks((prev) => [data.task!, ...prev.filter((t) => t.id !== data.task!.id)].slice(0, 30))
        }

        onSpawnAgentWindow?.({
          title: data.title || targetCard?.name || `@${toId}`,
          subtitle: `Handoff from @${fromId} · ${isLive ? 'Live A2A/1.0' : 'Static Preview'}`,
          prompt: cleanPrompt,
          accent: data.accent || targetCard?.accent || '#38BDF8',
          agentId: toId,
          agentName: targetCard?.name || toId,
          a2aTaskId: data.task?.id || data.task_id,
          surfaceId: data.surfaceId || `a2a_ho_${toId}`,
          a2uiSource: data.a2uiSource,
          a2ui_messages: data.a2ui_messages,
          hotbar_actions: data.hotbar_actions,
          mcpBinding: data.mcp_binding || undefined,
          trustTier: data.trust_tier || targetCard?.trust_tier_floor || 'T1',
          handoffTargets: data.handoff_targets || targetCard?.handoff_targets,
          receiptId: data.receipt_id || data.audit_event_id,
        })
        setBanner({
          kind: isLive ? 'ok' : 'info',
          text: `Handoff @${fromId} → @${toId} dispatched & target A2UI window spawned${isLive ? ' (live)' : ' (preview)'}.`,
        })
      } finally {
        setBusy(null)
      }
    },
    [agents, handoffFrom, handoffPrompt, handoffTo, onSpawnAgentWindow, org, tasks],
  )

  const executeMcpTool = useCallback(
    async (
      pack: string,
      tool: string,
      args: Record<string, unknown>,
      opts: { dryRun?: boolean; confirmT2?: boolean; approvalCardId?: string } = {},
    ) => {
      const runId = `mcp_${Date.now().toString(36)}`
      // Fail-closed client T2 approval & tenant scoping pre-gate before network dispatch
      const gate = evaluateMcpInvokeGate(pack, tool, args, {
        org,
        dryRun: opts.dryRun,
        confirmT2: opts.confirmT2,
        approvalCardId: opts.approvalCardId,
      })
      if (!gate.allowed) {
        const suggestedId = gate.suggestedCardId || `DC-${pack.toUpperCase().slice(0, 6)}-001`
        setPendingT2Gate({
          kind: 'mcp',
          pack,
          tool,
          arguments: args,
          suggestedCardId: suggestedId,
          reason: gate.reason || `Fail-closed T2 gate: ${pack}.${tool} requires confirm_t2 + Decision Card ID.`,
        })
        setT2CardIdInput(suggestedId)
        setT2ConfirmChecked(false)
        agUiBus.emit({
          type: 'APPROVAL_REQUIRED',
          runId,
          trustTier: 'T2',
          label: `T2 Gate: ${pack}.${tool}`,
          detail: suggestedId,
        })
        setBanner({
          kind: 'err',
          text: `T2 Approval Gate (fail-closed): confirm Decision Card ${suggestedId} to execute ${pack}.${tool}.`,
        })
        return
      }

      setBusy(`invoke:${pack}.${tool}`)
      agUiBus.emit({
        type: 'TOOL_CALL_START',
        runId,
        label: `${pack}.${tool}`,
        trustTier: gate.trustTier,
      })
      try {
        const res = await invokeMcpUiTool({
          pack,
          tool,
          arguments: args,
          org: gate.org,
          dry_run: opts.dryRun,
          confirm_t2: opts.confirmT2,
          approval_card_id: opts.approvalCardId,
        })
        const isLive = !res.offline
        const data = isLive
          ? res.data
          : buildClientMcpUiInvokePreview({
              pack,
              tool,
              arguments: args,
              org,
              dry_run: opts.dryRun,
              confirm_t2: opts.confirmT2,
              approval_card_id: opts.approvalCardId,
            })

        if (res.status === 403 || data?.approval_required || data?.error === 'approval_required') {
          const suggestedId = data?.approval_card_id || `DC-${pack.toUpperCase().slice(0, 6)}-${Date.now().toString(36).slice(-4).toUpperCase()}`
          setPendingT2Gate({
            kind: 'mcp',
            pack,
            tool,
            arguments: args,
            suggestedCardId: suggestedId,
            reason: data?.detail || `Fail-closed T2 gate: ${pack}.${tool} requires confirm_t2 + Decision Card ID.`,
          })
          setT2CardIdInput(suggestedId)
          setT2ConfirmChecked(false)
          agUiBus.emit({
            type: 'APPROVAL_REQUIRED',
            runId,
            trustTier: 'T2',
            label: `T2 Gate: ${pack}.${tool}`,
            detail: suggestedId,
          })
          setBanner({
            kind: 'err',
            text: `T2 Approval Gate (HTTP 403 fail-closed): confirm Decision Card ${suggestedId} to proceed.`,
          })
          return
        }

        setPendingT2Gate(null)
        setLastInvoke(data)
        agUiBus.emit({
          type: 'A2UI_SURFACE',
          runId,
          surfaceId: data.result_surface_id,
          trustTier: data.trust_tier,
          label: `${pack}.${tool} result ready`,
        })
        agUiBus.emit({
          type: 'RUN_FINISHED',
          runId,
          label: `${pack}.${tool} (${data.receipt_id || 'ok'})`,
        })
        setBanner({
          kind: isLive && res.ok ? 'ok' : res.offline ? 'info' : 'err',
          text: isLive
            ? res.ok
              ? `Executed ${pack}.${tool} · receipt ${data.receipt_id || data.audit_event_id || 'recorded'}.`
              : res.error || `Invocation failed for ${pack}.${tool}`
            : `Interactive Static Preview for ${pack}.${tool} (${data.receipt_id}) — connect local Aither bridge for live ledger write.`,
        })
      } finally {
        setBusy(null)
      }
    },
    [org, selectedTool.trust_tier],
  )

  const handleMcpA2uiEvent = useCallback(
    (_txt: string, msg: ActionMessage | ErrorMessage) => {
      if (!('action' in msg)) return
      const { name, context } = msg.action
      if (name === 'a2a_handoff') {
        const toAgent = String(context?.to_agent || selectedTool.agent_id || 'hydra-ops-agent')
        const directive = String(context?.prompt || `Follow up on ${selectedTool.pack}.${selectedTool.tool}`)
        void executeHandoff(selectedTool.agent_id || 'hydra', toAgent, directive)
        return
      }
      const isDry = name === 'mcp_dry_run' || context?.dry_run === true
      const cleanArgs: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(context || {})) {
        if (k !== 'pack' && k !== 'tool' && k !== 'trust_tier') cleanArgs[k] = v
      }
      void executeMcpTool(selectedTool.pack, selectedTool.tool, cleanArgs, { dryRun: isDry })
    },
    [executeHandoff, executeMcpTool, selectedTool],
  )

  const handleRunPlaybook = useCallback(
    async (
      playbookId: string,
      opts: { dryRun: boolean; confirmT2?: boolean; approvalCardId?: string },
    ) => {
      const runId = `pb_${Date.now().toString(36)}`
      setBusy(`pb:${playbookId}`)
      agUiBus.emit({
        type: 'TOOL_CALL_START',
        runId,
        agentId: 'hydra-ops-agent',
        label: `Playbook ${playbookId} (${opts.dryRun ? 'dry-run' : 'apply'})`,
      })
      try {
        const res = await runHydraPlaybook({
          org,
          playbook_id: playbookId,
          dry_run: opts.dryRun,
          confirm_t2: opts.confirmT2,
          approval_card_id: opts.approvalCardId,
        })
        const isLive = !res.offline
        const data = isLive
          ? res.data
          : buildStaticPlaybookPreview(playbookId, {
              org,
              dry_run: opts.dryRun,
              confirm_t2: opts.confirmT2,
              approval_card_id: opts.approvalCardId,
            })

        if (res.status === 403 || data?.approval_required || data?.error === 'approval_required') {
          const suggestedId = data?.approval_card_id || `DC-${playbookId.toUpperCase().slice(0, 8)}-001`
          setPendingT2Gate({
            kind: 'playbook',
            playbookId,
            suggestedCardId: suggestedId,
            reason: data?.detail || `Fail-closed Hard T2 floor: ${playbookId} requires confirm_t2 + Decision Card ID.`,
          })
          setT2CardIdInput(suggestedId)
          setT2ConfirmChecked(false)
          agUiBus.emit({
            type: 'APPROVAL_REQUIRED',
            runId,
            trustTier: 'T2',
            agentId: 'hydra-ops-agent',
            label: `Hard T2 Gate: ${playbookId}`,
            detail: suggestedId,
          })
          setBanner({
            kind: 'err',
            text: `Hard T2 Safety Gate: ${playbookId} blocked until Decision Card ${suggestedId} is explicitly confirmed.`,
          })
          return
        }

        setPendingT2Gate(null)
        setPlaybookResult(data)
        setBanner({
          kind: isLive && res.ok ? 'ok' : res.offline ? 'info' : 'err',
          text: data.summary || data.error || `Playbook ${playbookId} complete.`,
        })
        if (isLive && res.ok && !opts.dryRun) {
          void refreshAll(org)
        }
      } finally {
        setBusy(null)
      }
    },
    [org, refreshAll],
  )

  // Handle programmatic launch commands (from voice intents, ?scene=, Occupy Hydra cards)
  useEffect(() => {
    if (!launchCommand) return
    const nextOrg: 'acme' | 'aitherium' | 'occupysaas' | null =
      launchCommand.org === 'acme' || launchCommand.org === 'aitherium' || launchCommand.org === 'occupysaas'
        ? launchCommand.org
        : null
    if (nextOrg) setOrg(nextOrg)
    if (launchCommand.tab) {
      const reqTab = launchCommand.tab
      const allowedTab: A2aStudioTab =
        (reqTab === 'hydra' && !tierCaps.hydraBusiness) ||
        ((reqTab === 'mcp' || reqTab === 'shelf') && !tierCaps.openCopilot)
          ? 'a2a'
          : reqTab
      setTab(allowedTab)
    }
    if (launchCommand.summonAgentId) {
      const target =
        agents.find((a) => a.id === launchCommand.summonAgentId) ||
        getStaticA2aAgents(nextOrg || org).agents?.find((a) => a.id === launchCommand.summonAgentId)
      if (target) {
        void summonAgentUi(target, launchCommand.summonPrompt)
      }
    }
    if (launchCommand.mcpPack && launchCommand.mcpTool && tierCaps.openCopilot) {
      const allTools = mcpCatalog.tools || getStaticMcpUiCatalog(nextOrg || org).tools || []
      const match =
        allTools.find((t) => t.pack === launchCommand.mcpPack && t.tool === launchCommand.mcpTool) ||
        allTools.find((t) => t.pack === launchCommand.mcpPack)
      if (match) {
        setTab('mcp')
        setMcpPackFilter(match.pack)
        void projectToolSchema(match, nextOrg || org)
      }
    }
    if (launchCommand.playbookId && tierCaps.hydraBusiness) {
      setTab('hydra')
      void handleRunPlaybook(launchCommand.playbookId, { dryRun: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchCommand?.nonce])

  const handleSeedDemo = async () => {
    setBusy('seed')
    try {
      const r = await seedHydraDemo(org)
      if (r.ok && r.data?.ok) {
        setBanner({ kind: 'ok', text: r.data.summary || `Seeded all 10 Occupy Hydra heads + Morning Brief for '${org}'.` })
        await refreshAll(org)
      } else {
        setBrief(getStaticHydraOpsBrief(org))
        setBanner({
          kind: 'info',
          text: r.offline
            ? `Refreshed 10-Headed Occupy Hydra + Morning Brief preview for '${org}' (connect local Aither bridge for live SQLite seed).`
            : r.error || 'Seed failed.',
        })
      }
    } finally {
      setBusy(null)
    }
  }

  const handleApproveAllT1 = async () => {
    const pendingIds = (brief.t1_brief_cards || []).filter((c) => c.status === 'pending').map((c) => c.id)
    if (pendingIds.length === 0) return
    setBusy('t1_all')
    try {
      const r = isPlatformBridgeAvailable()
        ? await approveHydraT1Batch({ org, card_ids: pendingIds })
        : await (async () => {
            const c = await openawFetch<{ ok?: boolean; approved_count?: number; receipt_id?: string }>(
              `/api/projects/${encodeURIComponent(org)}/hydra-ops/brief/approve-batch`,
              { body: { card_ids: pendingIds } },
            )
            return c.ok ? { ok: true, offline: false, data: c.data } : { ok: false, offline: true, data: {} as { ok?: boolean; approved_count?: number; receipt_id?: string }, error: c.error }
          })()
      if (r.ok && r.data?.ok) {
        setBanner({
          kind: 'ok',
          text: `Approved ${r.data.approved_count ?? pendingIds.length} T1 card(s) · Receipt ${r.data.receipt_id || 'recorded'}.`,
        })
        await refreshAll(org)
      } else if (r.offline) {
        setBrief((prev) => ({
          ...prev,
          t1_brief_cards: (prev.t1_brief_cards || []).map((c) =>
            pendingIds.includes(c.id) ? { ...c, status: 'approved' } : c,
          ),
          earned_autonomy: (prev.earned_autonomy || []).map((ea) =>
            ea.current_tier === 'T1' ? { ...ea, runs: Math.min(ea.target_runs, ea.runs + 1) } : ea,
          ),
        }))
        setBanner({
          kind: 'info',
          text: `Preview approved ${pendingIds.length} T1 card(s) locally (connect local Aither bridge for live awdit receipt).`,
        })
      } else {
        setBanner({ kind: 'err', text: r.error || 'Failed to approve T1 batch.' })
      }
    } finally {
      setBusy(null)
    }
  }

  const handleDecideT2 = async (cardId: string, decision: 'approve' | 'reject', defaultCardId: string) => {
    const approvalId = (t2DecisionCardIds[cardId] ?? defaultCardId).trim()
    if (decision === 'approve' && !approvalId) {
      setBanner({ kind: 'err', text: 'Fail-closed T2 check: non-empty Decision Card ID is required to approve.' })
      return
    }
    setBusy(`t2:${cardId}`)
    try {
      const r = isPlatformBridgeAvailable()
        ? await decideHydraT2Card({
            org,
            card_id: cardId,
            decision,
            approval_card_id: approvalId,
          })
        : await (async () => {
            const c = await openawFetch<{ ok?: boolean; audit_event_id?: string; detail?: string }>(
              `/api/projects/${encodeURIComponent(org)}/hydra-ops/decisions/${encodeURIComponent(cardId)}/resolve`,
              { body: { decision, approval_card_id: approvalId } },
            )
            return c.ok ? { ok: true, offline: false, data: c.data } : { ok: false, offline: true, data: c.data, error: c.error }
          })()
      if (r.ok && r.data?.ok) {
        setBanner({
          kind: 'ok',
          text: `Decision Card ${approvalId} ${decision === 'approve' ? 'approved' : 'rejected'} · awdit ${r.data.audit_event_id || 'logged'}.`,
        })
        await refreshAll(org)
      } else if (r.offline) {
        setBrief((prev) => ({
          ...prev,
          t2_decision_cards: (prev.t2_decision_cards || []).map((c) =>
            c.id === cardId ? { ...c, status: decision === 'approve' ? 'approved' : 'rejected' } : c,
          ),
        }))
        setBanner({
          kind: 'info',
          text: `Preview ${decision} recorded for ${approvalId} (connect local Aither bridge for live enforcement).`,
        })
      } else {
        setBanner({ kind: 'err', text: r.data?.detail || r.error || 'T2 decision rejected.' })
      }
    } finally {
      setBusy(null)
    }
  }

  const handleRollbackReceipt = async (receiptId: string) => {
    setBusy(`rb:${receiptId}`)
    try {
      const r = isPlatformBridgeAvailable()
        ? await rollbackHydraReceipt({ org, receipt_id: receiptId })
        : await (async () => {
            const c = await openawFetch<{ ok?: boolean; summary?: string }>(
              `/api/projects/${encodeURIComponent(org)}/hydra-ops/receipts/${encodeURIComponent(receiptId)}/rollback`,
              { body: {} },
            )
            return c.ok ? { ok: true, offline: false, data: c.data } : { ok: false, offline: true, data: {} as { ok?: boolean; summary?: string }, error: c.error }
          })()
      if (r.ok && r.data?.ok) {
        setBanner({ kind: 'ok', text: r.data.summary || `Rolled back ${receiptId} · awdit rollback logged.` })
        await refreshAll(org)
      } else if (r.offline) {
        setBrief((prev) => ({
          ...prev,
          t0_receipts: (prev.t0_receipts || []).map((rc) =>
            rc.id === receiptId || rc.receipt_id === receiptId ? { ...rc, rolled_back: true } : rc,
          ),
        }))
        setBanner({
          kind: 'info',
          text: `Preview rollback marked for ${receiptId} (connect local Aither bridge to revert live SQLite ledger).`,
        })
      } else {
        setBanner({ kind: 'err', text: r.error || 'Rollback failed.' })
      }
    } finally {
      setBusy(null)
    }
  }

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase()
    return agents.filter((a) => {
      if (agentCategory !== 'all' && a.category !== agentCategory) return false
      if (!q) return true
      return (
        a.id.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.mcp_tools.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [agentCategory, agentSearch, agents])

  const allTools = mcpCatalog.tools || []
  const allPacks = mcpCatalog.packs || Array.from(new Set(allTools.map((t) => t.pack)))
  const filteredTools = useMemo(() => {
    const q = mcpSearch.trim().toLowerCase()
    return allTools.filter((t) => {
      if (mcpPackFilter !== 'all' && t.pack !== mcpPackFilter) return false
      if (!q) return true
      return (
        t.pack.toLowerCase().includes(q) ||
        t.tool.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      )
    })
  }, [allTools, mcpPackFilter, mcpSearch])

  const pendingT1Count = (brief.t1_brief_cards || []).filter((c) => c.status === 'pending').length
  const pendingT2Count = (brief.t2_decision_cards || []).filter((c) => c.status === 'pending').length

  const filteredShelfPacks = useMemo(() => {
    const q = shelfQuery.trim().toLowerCase()
    return (shelfCatalog.packs || []).filter(
      (p) => !q || p.id.toLowerCase().includes(q) || (p.summary || '').toLowerCase().includes(q),
    )
  }, [shelfCatalog.packs, shelfQuery])

  const filteredShelfSkills = useMemo(() => {
    const q = shelfQuery.trim().toLowerCase()
    return (shelfCatalog.skills || []).filter(
      (s) => !q || s.id.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q),
    )
  }, [shelfCatalog.skills, shelfQuery])

  const filteredShelfBricks = useMemo(() => {
    const q = shelfQuery.trim().toLowerCase()
    return (shelfCatalog.bricks || []).filter(
      (b) => !q || b.id.toLowerCase().includes(q) || (b.summary || '').toLowerCase().includes(q),
    )
  }, [shelfCatalog.bricks, shelfQuery])

  // Keyboard smoothness: Esc closes T2 modal -> dismisses banner -> clears active search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (pendingT2Gate) {
        e.preventDefault()
        e.stopPropagation()
        setPendingT2Gate(null)
        setT2FormError(null)
        return
      }
      if (banner) {
        e.preventDefault()
        e.stopPropagation()
        setBanner(null)
        return
      }
      if (effectiveTab === 'a2a' && agentSearch) {
        e.preventDefault()
        setAgentSearch('')
      } else if (effectiveTab === 'mcp' && (mcpSearch || routedQuery)) {
        e.preventDefault()
        setMcpSearch('')
        if (routedQuery) {
          setRoutedQuery('')
          void runRoutedMcpSearch({ q: '' })
        }
      } else if (effectiveTab === 'shelf' && shelfQuery) {
        e.preventDefault()
        setShelfQuery('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [agentSearch, banner, effectiveTab, mcpSearch, pendingT2Gate, routedQuery, runRoutedMcpSearch, shelfQuery])

  // Native touchpad gestures (`3f_down` / `close`) dismiss the Hard T2 gate before the studio window
  useEffect(() => {
    if (!pendingT2Gate) return
    return registerGestureDismissHandler('a2a-studio:t2-gate', 85, () => {
      setPendingT2Gate(null)
      setT2FormError(null)
      return true
    })
  }, [pendingT2Gate])

  const handleSubmitPendingT2 = (e: FormEvent) => {
    e.preventDefault()
    if (!pendingT2Gate) return
    const cardId = t2CardIdInput.trim()
    if (!cardId) {
      setT2FormError('Enter a non-empty Decision Card ID to confirm this Hard T2 action.')
      return
    }
    if (!t2ConfirmChecked) {
      setT2FormError('Check the explicit Hard T2 confirmation box before executing.')
      return
    }
    const gate = pendingT2Gate
    setT2FormError(null)
    setPendingT2Gate(null)
    if (gate.kind === 'mcp' && gate.pack && gate.tool) {
      void executeMcpTool(gate.pack, gate.tool, gate.arguments || {}, {
        dryRun: false,
        confirmT2: true,
        approvalCardId: cardId,
      })
    } else if (gate.kind === 'playbook' && gate.playbookId) {
      void handleRunPlaybook(gate.playbookId, {
        dryRun: false,
        confirmT2: true,
        approvalCardId: cardId,
      })
    }
  }

  return (
    <div
      data-a2a-mcp-studio="true"
      data-a2a-tier={tierCaps.id}
      className="relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--dg-fg,#f1f5f9)]"
      style={{ backgroundColor: 'var(--dg-bg-deep, #07080b)', contain: 'layout paint' }}
    >
      <style>{`
        @keyframes a2a-progress-slide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        @keyframes a2a-modal-enter {
          0% { opacity: 0; transform: translateY(8px) scale(0.98); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .a2a-progress-bar {
          animation: a2a-progress-slide 1.25s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .a2a-modal-panel {
          animation: a2a-modal-enter 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .a2a-progress-bar, .a2a-modal-panel { animation: none !important; }
        }
        [data-reduce-motion="true"] .a2a-progress-bar,
        [data-reduce-motion="true"] .a2a-modal-panel {
          animation: none !important;
        }
      `}</style>

      {/* Specular Obsidian DarkGlass top hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/[0.14] to-transparent" />

      {/* Non-jumping 2px top loading progress hairline */}
      <div className="relative h-0.5 w-full shrink-0 overflow-hidden bg-transparent" aria-hidden="true">
        {(loading || busy !== null) && (
          <div
            data-a2a-loading-bar="true"
            className="a2a-progress-bar h-full w-1/3 rounded-full"
            style={{ backgroundColor: accentHex || 'var(--dg-accent, #38bdf8)' }}
          />
        )}
      </div>

      {/* ── Aitherium Engineering Dark Glass Header ── */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] px-5 py-3"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)' }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
              A2A · MCP-to-UI · Occupy Hydra Studio
            </h2>
            <span
              title={bridgeOffline ? 'Running in interactive preview mode; connect local node for live execution' : 'Connected to live AitherOS local bridge'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                bridgeOffline
                  ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                  : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
              }`}
            >
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  bridgeOffline ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
              <span>{bridgeOffline ? 'Preview Mode · Connect Local Node' : 'Live · Bridge Connected'}</span>
            </span>
            <span
              data-agui-pulse-counter="true"
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]"
            >
              <Activity className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>AG-UI {aguiPulseCount}</span>
            </span>
            {tierCaps.allUnlocked && (
              <span
                data-fairies-all-unlocked="true"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] text-emerald-200"
              >
                <Sparkles className="h-3 w-3" strokeWidth={1.6} />
                <span>Fairies · All Unlocked</span>
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
            {agents.length} A2A Agents · {MASTER_CATALOG_COUNTS.mcp_modules} MCP Modules · {MASTER_CATALOG_COUNTS.mcp_tools.toLocaleString()} Tools (top-{MCP_MAX_ROUTED_SCHEMAS} routed) · {MASTER_CATALOG_COUNTS.packs} Packs · {MASTER_CATALOG_COUNTS.skills} Skills · {MASTER_CATALOG_COUNTS.bricks} Bricks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <div
            className="flex items-center rounded-lg border border-white/[0.09] p-0.5"
            style={DG_INSET_STYLE}
            role="group"
            aria-label="Organization switcher"
          >
            {ORG_OPTIONS.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={org === o}
                onClick={() => setOrg(o)}
                className={`rounded-md px-2.5 py-1 text-[10.5px] transition-colors ${FOCUS_RING} ${
                  org === o
                    ? 'bg-white/[0.1] font-medium text-[var(--dg-accent,#38bdf8)]'
                    : 'text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                {o}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-seed-hydra-demo="true"
            disabled={busy === 'seed'}
            onClick={() => void handleSeedDemo()}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
          >
            {busy === 'seed' ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} /> : <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />}
            <span>Seed Hydra Demo</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAll(org)}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} /> : <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Feedback Toast Strip ── */}
      {banner && (
        <div
          role={banner.kind === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-5 py-2 font-mono text-[11px] ${
            banner.kind === 'err'
              ? 'border-rose-400/25 bg-rose-500/[0.09] text-rose-200'
              : banner.kind === 'ok'
                ? 'border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200'
                : 'border-sky-400/20 bg-sky-500/[0.06] text-[var(--dg-fg-dim,#94a3b8)]'
          }`}
        >
          <span className="min-w-0 truncate">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className={`shrink-0 rounded-md p-1 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* ── Underline Segmented Studio Tabs ── */}
      <div
        role="tablist"
        aria-label="A2A and MCP Studio sections"
        className="flex shrink-0 flex-wrap items-center gap-5 border-b border-white/[0.08] px-5"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 64%, transparent)' }}
      >
        {(
          [
            { id: 'a2a' as A2aStudioTab, label: `A2A Agents & Dynamic UIs (${agents.length})`, icon: Bot, visible: true },
            { id: 'mcp' as A2aStudioTab, label: `MCP-to-UI Studio (${MASTER_CATALOG_COUNTS.mcp_tools.toLocaleString()} Routed)`, icon: Wrench, visible: tierCaps.openCopilot },
            { id: 'hydra' as A2aStudioTab, label: `Hydra Ops · Morning Brief (${pendingT1Count} T1 · ${pendingT2Count} T2)`, icon: ShieldCheck, visible: tierCaps.hydraBusiness },
            { id: 'shelf' as A2aStudioTab, label: `37 Packs · 112 Skills · 102 Bricks`, icon: Layers, visible: tierCaps.openCopilot },
          ] as const
        )
          .filter((t) => t.visible)
          .map((t) => {
          const Icon = t.icon
          const active = effectiveTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-a2a-studio-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-[12px] font-medium transition-colors ${FOCUS_RING} ${
                active
                  ? 'border-[var(--dg-accent,#38bdf8)] text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: active ? 'var(--dg-accent, #38bdf8)' : undefined }} />
              <span>{t.label}</span>
            </button>
          )
        })}
        {onOpenWindow && tierCaps.hydraBusiness && (
          <div className="ml-auto flex items-center py-1">
            <button
              type="button"
              onClick={() => onOpenWindow('occupysaas')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10.5px] text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.05] hover:underline ${FOCUS_RING}`}
            >
              <Layers className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>10-Headed Hydra →</span>
            </button>
          </div>
        )}
      </div>

      {/* ── Tab Body ── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-14">
        {/* ════════════════════════════════════════════════════════════════
            TAB 1: A2A AGENTS & DYNAMIC UIs (Agent Cards + Handoff Studio)
           ════════════════════════════════════════════════════════════════ */}
        {effectiveTab === 'a2a' && (
          <div className="space-y-4" data-a2a-panel="a2a">
            {/* Native Sovereign Trinity Engines Deck (tier-progressive: openCopilot in AitherOS+, a30.sh in UprizeOS+) */}
            {tierCaps.openCopilot || tierCaps.a30Specialists ? (
              <div
                data-trinity-studio-deck="true"
                className={`grid gap-3 ${tierCaps.openCopilot && tierCaps.a30Specialists ? 'lg:grid-cols-2' : 'grid-cols-1'}`}
              >
                {tierCaps.openCopilot && (
                  <form
                    data-trinity-studio-card="opencopilot"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void runStudioOpenCopilot()
                    }}
                    className="flex flex-col justify-between rounded-2xl border border-sky-400/25 p-4 transition-colors hover:border-sky-400/45"
                    style={DG_CARD_STYLE}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Code2 className="h-3.5 w-3.5 text-sky-300" strokeWidth={1.7} />
                            <h3 className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">openCopilot</h3>
                            <span className="font-mono text-[10px] text-sky-300">opencopilot.dev</span>
                          </div>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                            Sovereign Fusion &amp; BYOK coding, architecture review, and fail-closed PR verification lanes.
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200">
                          Fusion · BYOK
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[9.5px]">
                        {OPENCOPILOT_LANES.map((ln) => {
                          const active = ocLane === ln.id
                          return (
                            <button
                              key={ln.id}
                              type="button"
                              aria-pressed={active}
                              data-studio-oc-lane={ln.id}
                              title={`${ln.summary} (${ln.costHint})`}
                              onClick={() => setOcLane(ln.id)}
                              className={`rounded-[6px] border px-2 py-0.5 transition-colors ${FOCUS_RING} ${
                                active
                                  ? 'border-sky-400/55 bg-sky-500/20 font-semibold text-sky-100'
                                  : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/20 hover:text-[var(--dg-fg,#f1f5f9)]'
                              }`}
                            >
                              {ln.label}
                            </button>
                          )
                        })}
                      </div>

                      <input
                        aria-label="Directive for openCopilot"
                        value={ocPrompt}
                        onChange={(e) => setOcPrompt(e.target.value)}
                        placeholder="Verify PR diff hygiene, audit types, or plan a refactor…"
                        className={`mt-2.5 w-full rounded-lg border border-white/[0.10] px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                        style={DG_INSET_STYLE}
                      />

                      {ocResult && (
                        <div
                          data-studio-oc-result="true"
                          className="mt-2.5 rounded-xl border border-white/[0.08] bg-[#07080b]/90 p-2.5 text-[11px] text-[#e2e8f0]"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] text-sky-300">
                            <span>{ocResult.routeLabel}</span>
                            {onSpawnAgentWindow && ocResult.ok && (
                              <button
                                type="button"
                                onClick={() => spawnTrinityResultWindow('opencopilot', ocResult)}
                                className="inline-flex items-center gap-1 rounded-[6px] border border-sky-400/35 bg-sky-500/12 px-1.5 py-0.5 text-sky-100 hover:bg-sky-500/22"
                              >
                                <ExternalLink className="h-2.5 w-2.5" />
                                <span>Pop Window</span>
                              </button>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[#cbd5e1]">
                            {ocResult.ok ? ocResult.answer : ocResult.error}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <button
                        type="submit"
                        data-run-studio-opencopilot="true"
                        disabled={busy === 'trinity:opencopilot'}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#38bdf8] px-2.5 py-1.5 font-semibold text-slate-950 transition-[opacity,transform] hover:opacity-90 active:scale-[0.985] disabled:opacity-50 ${FOCUS_RING}`}
                      >
                        {busy === 'trinity:opencopilot' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                        <span>Run openCopilot</span>
                      </button>
                    </div>
                  </form>
                )}

                {tierCaps.a30Specialists && (
                  <form
                    data-trinity-studio-card="a30"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void runStudioA30()
                    }}
                    className="flex flex-col justify-between rounded-2xl border border-violet-400/25 p-4 transition-colors hover:border-violet-400/45"
                    style={DG_CARD_STYLE}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Compass className="h-3.5 w-3.5 text-violet-300" strokeWidth={1.7} />
                            <h3 className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">a30.sh · AitherSearch</h3>
                            <span className="font-mono text-[10px] text-violet-300">5-Specialist A2A</span>
                          </div>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                            Local-first AitherSearch cited answers with seamless escalation to Plutus, Themis, Lyra, Hera &amp; Vera.
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-violet-400/35 bg-violet-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-violet-200">
                          Cited A2A
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[9.5px]">
                        <button
                          type="button"
                          aria-pressed={a30Spec === 'auto'}
                          data-studio-a30-spec="auto"
                          onClick={() => setA30Spec('auto')}
                          className={`rounded-[6px] border px-2 py-0.5 transition-colors ${FOCUS_RING} ${
                            a30Spec === 'auto'
                              ? 'border-violet-400/55 bg-violet-500/20 font-semibold text-violet-100'
                              : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/20 hover:text-[var(--dg-fg,#f1f5f9)]'
                          }`}
                        >
                          Auto
                        </button>
                        {A30_SPECIALISTS.map((sp) => {
                          const active = a30Spec === sp.id
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              aria-pressed={active}
                              data-studio-a30-spec={sp.id}
                              title={`${sp.name} · ${sp.role} — ${sp.hint}`}
                              onClick={() => setA30Spec(sp.id)}
                              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 transition-colors ${FOCUS_RING} ${
                                active
                                  ? 'border-violet-400/55 bg-violet-500/20 font-semibold text-violet-100'
                                  : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/20 hover:text-[var(--dg-fg,#f1f5f9)]'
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

                      <input
                        aria-label="Question for a30.sh specialists"
                        value={a30Prompt}
                        onChange={(e) => setA30Prompt(e.target.value)}
                        placeholder="Ask AitherSearch or Plutus, Themis, Lyra, Hera, Vera…"
                        className={`mt-2.5 w-full rounded-lg border border-white/[0.10] px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                        style={DG_INSET_STYLE}
                      />

                      {a30Result && (
                        <div
                          data-studio-a30-result="true"
                          className="mt-2.5 rounded-xl border border-white/[0.08] bg-[#07080b]/90 p-2.5 text-[11px] text-[#e2e8f0]"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] text-violet-300">
                            <span>{a30Result.routeLabel}</span>
                            {onSpawnAgentWindow && a30Result.ok && (
                              <button
                                type="button"
                                onClick={() => spawnTrinityResultWindow('a30', a30Result)}
                                className="inline-flex items-center gap-1 rounded-[6px] border border-violet-400/35 bg-violet-500/12 px-1.5 py-0.5 text-violet-100 hover:bg-violet-500/22"
                              >
                                <ExternalLink className="h-2.5 w-2.5" />
                                <span>Pop Window</span>
                              </button>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[#cbd5e1]">
                            {a30Result.ok ? a30Result.answer : a30Result.error}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <button
                        type="submit"
                        data-run-studio-a30="true"
                        disabled={busy === 'trinity:a30'}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#a78bfa] px-2.5 py-1.5 font-semibold text-slate-950 transition-[opacity,transform] hover:opacity-90 active:scale-[0.985] disabled:opacity-50 ${FOCUS_RING}`}
                      >
                        {busy === 'trinity:a30' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Compass className="h-3 w-3" />
                        )}
                        <span>Ask a30.sh Specialist</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div
                data-trinity-homeos-notice="true"
                className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-100"
              >
                HearthOS keeps your space calm with Hearth (openAW) and local AitherSearch. Developer coding lanes and Hydra Business A2A engines unlock in AitherOS and UprizeOS.
              </div>
            )}

            {/* Filter & Category Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                {(
                  [
                    { id: 'all', label: `All (${agents.length})` },
                    { id: 'spirit', label: `Core Spirits (${agents.filter((a) => a.category === 'spirit').length})` },
                    { id: 'hydra_head', label: `10 Hydra Heads (${agents.filter((a) => a.category === 'hydra_head').length})` },
                    { id: 'autopilot', label: `Autopilot (${agents.filter((a) => a.category === 'autopilot').length})` },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={agentCategory === cat.id}
                    onClick={() => setAgentCategory(cat.id)}
                    className={`rounded-full border px-2.5 py-1 transition-colors ${FOCUS_RING} ${
                      agentCategory === cat.id
                        ? 'border-sky-400/50 bg-sky-500/18 font-semibold text-sky-100'
                        : 'border-white/[0.09] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.6} />
                <input
                  aria-label="Filter agents or MCP tools"
                  value={agentSearch}
                  onChange={(e) => setAgentSearch(e.target.value)}
                  placeholder="Filter agents or MCP tools…"
                  className={`w-full rounded-lg border border-white/[0.11] py-1.5 pl-8 pr-7 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING}`}
                  style={DG_INSET_STYLE}
                />
                {agentSearch && (
                  <button
                    type="button"
                    aria-label="Clear agent filter"
                    onClick={() => setAgentSearch('')}
                    className="absolute right-2 top-1.5 rounded p-0.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                )}
              </div>
            </div>

            {/* A2A Agent Cards Grid */}
            {filteredAgents.length === 0 ? (
              <div
                data-a2a-agents-empty="true"
                className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] px-6 py-10 text-center"
                style={DG_CARD_STYLE}
              >
                <Bot className="h-7 w-7 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.5} />
                <p className="mt-2.5 text-sm font-medium text-[var(--dg-fg,#f1f5f9)]">No matching A2A agents</p>
                <p className="mt-1 max-w-md text-xs text-[var(--dg-muted,#7b8ba1)]">
                  No agent cards matched &ldquo;{agentSearch || agentCategory}&rdquo;. Clear filters to inspect all {agents.length} agents.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAgentSearch('')
                    setAgentCategory('all')
                  }}
                  className={`mt-3 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-medium text-sky-100 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
                >
                  Reset Agent Filters
                </button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredAgents.map((agent) => (
                  <form
                    key={agent.id}
                    data-a2a-agent-card={agent.id}
                    onSubmit={(e) => {
                      e.preventDefault()
                      void summonAgentUi(agent)
                    }}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.08] p-3.5 transition-colors hover:border-white/[0.18]"
                    style={DG_CARD_STYLE}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 rounded-full"
                              style={{ backgroundColor: agent.accent }}
                            />
                            <h3 className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{agent.name}</h3>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                            <span style={{ color: agent.accent }}>{agent.handle}</span>
                            <span className="text-[var(--dg-muted,#7b8ba1)]">·</span>
                            <span className="text-[var(--dg-fg-dim,#94a3b8)]">{agent.role}</span>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${trustBadgeClass(agent.trust_tier_floor)}`}
                        >
                          {agent.trust_tier_floor}
                        </span>
                      </div>

                      <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{agent.description}</p>

                      {/* MCP Tool Badges */}
                      <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[9.5px]">
                        {agent.mcp_tools.map((toolFull) => {
                          const dot = toolFull.indexOf('.')
                          const p = dot > 0 ? toolFull.slice(0, dot) : 'hydra-ops'
                          const t = dot > 0 ? toolFull.slice(dot + 1) : toolFull
                          return (
                            <button
                              key={toolFull}
                              type="button"
                              onClick={() => {
                                const match = allTools.find((x) => x.pack === p && x.tool === t)
                                setTab('mcp')
                                setMcpPackFilter(p)
                                if (match) void projectToolSchema(match)
                              }}
                              className={`inline-flex items-center gap-1 rounded-md border border-white/[0.08] px-1.5 py-0.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/25 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                              style={DG_INSET_STYLE}
                              title={`Open ${toolFull} in MCP-to-UI Studio`}
                            >
                              <Wrench className="h-3 w-3" strokeWidth={1.6} />
                              <span>{toolFull}</span>
                            </button>
                          )
                        })}
                      </div>

                      {/* Custom directive input (press Enter to summon) */}
                      <input
                        aria-label={`Custom directive for ${agent.name}`}
                        value={agentPrompts[agent.id] ?? ''}
                        onChange={(e) => setAgentPrompts((prev) => ({ ...prev, [agent.id]: e.target.value }))}
                        placeholder={agent.suggested_prompts[0] || `Directive for ${agent.handle}…`}
                        className={`mt-2.5 w-full rounded-lg border border-white/[0.09] px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING}`}
                        style={DG_INSET_STYLE}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <button
                        type="submit"
                        data-summon-agent={agent.id}
                        disabled={busy === `summon:${agent.id}`}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-slate-950 transition-[opacity,transform] hover:opacity-90 active:scale-[0.985] disabled:opacity-50 ${FOCUS_RING}`}
                        style={{ backgroundColor: agent.accent }}
                      >
                        {busy === `summon:${agent.id}` ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        <span>Summon Agent UI</span>
                      </button>
                      {agent.handoff_targets[0] && (
                        <button
                          type="button"
                          onClick={() => {
                            setHandoffFrom(agent.id)
                            setHandoffTo(agent.handoff_targets[0])
                            setHandoffPrompt(`Hand off context from ${agent.handle} to @${agent.handoff_targets[0]}`)
                          }}
                          className={`rounded-lg border border-white/[0.11] bg-white/[0.03] px-2 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-sky-400/45 hover:text-sky-200 ${FOCUS_RING}`}
                          title={`Stage handoff to @${agent.handoff_targets[0]}`}
                        >
                          → @{agent.handoff_targets[0].replace(/-agent$/, '')}
                        </button>
                      )}
                    </div>
                  </form>
                ))}
              </div>
            )}

            {/* A2A Handoff Studio + Live Task & Handoff Trace */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section
                data-a2a-handoff-studio="true"
                className="space-y-3 rounded-2xl border border-white/[0.08] p-4"
                style={DG_CARD_STYLE}
              >
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" />
                    <span>A2A Handoff Studio</span>
                  </h3>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    Dispatch a verified parent→child A2A handoff edge, emit A2A_HANDOFF on AG-UI, and spawn the target agent&apos;s dynamic UI window.
                  </p>
                </div>

                {/* 1-Click Preset Chains */}
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {HANDOFF_PRESET_CHAINS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-handoff-preset={preset.id}
                      onClick={() => {
                        setHandoffFrom(preset.from)
                        setHandoffTo(preset.to)
                        setHandoffPrompt(preset.prompt)
                        void executeHandoff(preset.from, preset.to, preset.prompt)
                      }}
                      className={`flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-sky-200 transition-colors hover:bg-sky-500/22 ${FOCUS_RING}`}
                    >
                      <Play className="h-2.5 w-2.5" />
                      <span>{preset.label}</span>
                      <span className="rounded bg-black/40 px-1 text-[8.5px] text-[var(--dg-fg-dim,#94a3b8)]">{preset.badge}</span>
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void executeHandoff()
                  }}
                  className="space-y-2.5"
                >
                  <div className="grid items-center gap-2 font-mono text-[11px] sm:grid-cols-[1fr_auto_1fr]">
                    <select
                      aria-label="From agent"
                      value={handoffFrom}
                      onChange={(e) => setHandoffFrom(e.target.value)}
                      className={`rounded-lg border border-white/[0.11] px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                      style={DG_INSET_STYLE}
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>{a.handle} ({a.role.split('·')[0].trim()})</option>
                      ))}
                    </select>
                    <ArrowRight className="mx-auto h-4 w-4 text-[var(--dg-accent,#38bdf8)]" />
                    <select
                      aria-label="To agent"
                      value={handoffTo}
                      onChange={(e) => setHandoffTo(e.target.value)}
                      className={`rounded-lg border border-white/[0.11] px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                      style={DG_INSET_STYLE}
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>{a.handle} ({a.role.split('·')[0].trim()})</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                    <input
                      aria-label="Handoff directive"
                      value={handoffPrompt}
                      onChange={(e) => setHandoffPrompt(e.target.value)}
                      placeholder="Handoff directive & context envelope summary…"
                      className={`min-w-[200px] flex-1 rounded-lg border border-white/[0.11] px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                      style={DG_INSET_STYLE}
                    />
                    <button
                      type="submit"
                      data-execute-handoff="true"
                      disabled={busy === 'handoff'}
                      className={`flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 font-semibold text-sky-100 transition-colors hover:bg-sky-500/30 disabled:opacity-45 ${FOCUS_RING}`}
                    >
                      {busy === 'handoff' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      <span>Execute Handoff</span>
                    </button>
                  </div>
                </form>
              </section>

              <section
                data-a2a-trace="true"
                className="space-y-2.5 rounded-2xl border border-white/[0.08] p-4 font-mono text-[10.5px]"
                style={DG_CARD_STYLE}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Live A2A Task &amp; Handoff Trace ({tasks.length} tasks · {handoffEdges.length} edges)
                  </h3>
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                    {recentEvents.length} AG-UI events
                  </span>
                </div>
                {handoffEdges.length > 0 && (
                  <div className="space-y-1">
                    {handoffEdges.slice(0, 4).map((e, i) => (
                      <div key={e.id || i} className="flex items-center justify-between rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-[10px]">
                        <span className="text-sky-200">
                          @{e.from_agent} → @{e.to_agent}
                        </span>
                        <span className="truncate pl-2 text-[var(--dg-fg-dim,#94a3b8)]">{e.prompt || e.child_task_id}</span>
                      </div>
                    ))}
                  </div>
                )}
                {tasks.length === 0 ? (
                  <div
                    data-a2a-trace-empty="true"
                    className="rounded-xl border border-dashed border-white/[0.11] p-4 text-center"
                    style={DG_INSET_STYLE}
                  >
                    <p className="text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      No A2A tasks streamed yet. Summon any agent card or run a preset handoff chain to populate live task &amp; edge telemetry.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      {agents[0] && (
                        <button
                          type="button"
                          onClick={() => void summonAgentUi(agents[0])}
                          className={`rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-100 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
                        >
                          Summon {agents[0].handle} UI
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const chain = HANDOFF_PRESET_CHAINS[0]
                          setHandoffFrom(chain.from)
                          setHandoffTo(chain.to)
                          setHandoffPrompt(chain.prompt)
                          void executeHandoff(chain.from, chain.to, chain.prompt)
                        }}
                        className={`rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                      >
                        Run Revenue Chain
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto">
                    {tasks.slice(0, 8).map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] px-2.5 py-1.5" style={DG_INSET_STYLE}>
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--dg-accent,#38bdf8)]">@{t.agent}</span>
                          {t.handoff_from && <span className="ml-1.5 text-sky-300">← @{t.handoff_from}</span>}
                          <div className="truncate text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">{t.prompt}</div>
                        </div>
                        <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[9px] uppercase text-emerald-200">
                          {t.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 2: MCP-TO-UI STUDIO (2-Hop Routed 2,568-Tool Gateway + A2UI v0.9)
           ════════════════════════════════════════════════════════════════ */}
        {effectiveTab === 'mcp' && tierCaps.openCopilot && (
          <div className="space-y-4" data-a2a-panel="mcp">
            {/* 6-Layer 2-Hop Routed MCP Gateway — Obsidian DarkGlass Hairline Table */}
            <section
              data-routed-mcp-gateway="true"
              className="overflow-hidden rounded-2xl border border-white/[0.08]"
              style={DG_CARD_STYLE}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--dg-fg,#f1f5f9)]">
                      AitherMCPGateway · 2-Hop Routed Discovery
                    </h3>
                    <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                      {routedResult.total_modules ?? MASTER_CATALOG_COUNTS.mcp_modules} Modules · {(routedResult.total_tools ?? MASTER_CATALOG_COUNTS.mcp_tools).toLocaleString()} Tools · --routed top {routedLimit}/{MCP_MAX_ROUTED_SCHEMAS} · {(routedResult.hygiene?.tool_reach_score ?? 97.4).toFixed(1)}% reach · {routedResult.hygiene?.decoy_quarantined_count ?? 4} quarantined
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    {(routedResult.meta_tools || MCP_META_TOOLS).join(' · ')} · Read-Auto (≤4 hops) vs Write-Gated Decision Cards
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('shelf')}
                  className={`rounded-md px-2 py-1 font-mono text-[10.5px] text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.05] hover:underline ${FOCUS_RING}`}
                >
                  37 Packs · 112 Skills · 102 Bricks →
                </button>
              </div>

              {/* Routed Search + Agent Capability Envelope Filter + Top-K (5..8) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void runRoutedMcpSearch()
                }}
                className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] px-4 py-2.5 font-mono text-[11px]"
              >
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.6} />
                  <input
                    aria-label="Search routed MCP tools"
                    value={routedQuery}
                    onChange={(e) => setRoutedQuery(e.target.value)}
                    placeholder="aither_find_tools across 336 modules / 2,568 tools…"
                    className={`w-full rounded-lg border border-white/[0.1] py-1.5 pl-8 pr-2.5 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                    style={DG_INSET_STYLE}
                  />
                </div>
                <select
                  aria-label="Agent capability envelope"
                  value={routedAgent}
                  onChange={(e) => {
                    setRoutedAgent(e.target.value)
                    void runRoutedMcpSearch({ agent: e.target.value })
                  }}
                  className={`rounded-lg border border-white/[0.11] px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  style={DG_INSET_STYLE}
                >
                  <option value="">All Envelopes</option>
                  {Object.keys(AGENT_CAPABILITY_ENVELOPES).map((ag) => (
                    <option key={ag} value={ag}>
                      @{ag} ({AGENT_CAPABILITY_ENVELOPES[ag].allowed_namespaces.slice(0, 2).join(', ')})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Module filter"
                  value={routedModule}
                  onChange={(e) => {
                    setRoutedModule(e.target.value)
                    void runRoutedMcpSearch({ module: e.target.value })
                  }}
                  className={`rounded-lg border border-white/[0.11] px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  style={DG_INSET_STYLE}
                >
                  <option value="">All 336 Modules</option>
                  {(routedResult.modules || []).map((m) => (
                    <option key={m.module} value={m.module}>
                      {m.module} ({m.tool_count})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Schema cap"
                  value={routedLimit}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    setRoutedLimit(n)
                    void runRoutedMcpSearch({ limit: n })
                  }}
                  className={`rounded-lg border border-white/[0.11] px-2 py-1.5 text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  style={DG_INSET_STYLE}
                >
                  {[5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>Top {n}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className={`rounded-lg bg-[var(--dg-accent,#38bdf8)] px-3 py-1.5 font-semibold text-[#07080B] transition-[opacity,transform] hover:opacity-90 active:scale-[0.985] ${FOCUS_RING}`}
                >
                  Find Tools
                </button>
              </form>

              {/* Active Envelope Badge OR Out-of-Domain A2A Delegation Notice */}
              {routedResult.envelope && (
                <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] px-4 py-2 font-mono text-[9.5px]">
                  <span className="text-[var(--dg-muted,#7b8ba1)]">Envelope @{routedResult.envelope.agent}:</span>
                  {routedResult.envelope.allowed_namespaces.map((ns) => (
                    <span key={ns} className="rounded-md border border-sky-400/35 bg-sky-500/12 px-1.5 py-0.5 text-sky-200">
                      {ns}
                    </span>
                  ))}
                </div>
              )}
              {routedResult.delegate_to && (
                <div
                  data-routed-delegate-banner="true"
                  className="mx-4 mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2 font-mono text-[10.5px] text-amber-200"
                >
                  <span>{routedResult.delegation_reason || `Out-of-domain request — delegate via A2A to @${routedResult.delegate_to}.`}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoutedAgent(routedResult.delegate_to || '')
                      void runRoutedMcpSearch({ agent: routedResult.delegate_to || '' })
                    }}
                    className={`rounded-lg border border-amber-400/55 bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-100 transition-colors hover:bg-amber-500/30 ${FOCUS_RING}`}
                  >
                    Switch to @{routedResult.delegate_to} Envelope
                  </button>
                </div>
              )}

              {/* Hairline Tool Rows */}
              {(routedResult.tools || []).length === 0 ? (
                <div data-routed-tools-empty="true" className="px-4 py-8 text-center">
                  <p className="text-xs font-medium text-[var(--dg-fg,#f1f5f9)]">No routed tools matched this query</p>
                  <p className="mt-1 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                    Broaden your search or clear module and agent envelope filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRoutedQuery('')
                      setRoutedModule('')
                      setRoutedAgent('')
                      void runRoutedMcpSearch({ q: '', module: '', agent: '' })
                    }}
                    className={`mt-3 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1 font-mono text-[10.5px] font-medium text-sky-100 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
                  >
                    Reset Gateway Filters
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {(routedResult.tools || []).map((rt) => {
                    const isWrite = rt.access === 'write' || rt.requires_approval
                    return (
                      <div
                        key={rt.name}
                        data-routed-mcp-tool={rt.name}
                        className="group flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.025]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                              {rt.name}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                              {rt.module} · @{rt.owner_agent || 'aither'}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {rt.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5 font-mono text-[10px]">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${
                              isWrite
                                ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                                : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                            }`}
                          >
                            <span className={`inline-block h-1.5 w-1.5 rounded-full ${isWrite ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                            <span>{isWrite ? 'GATE' : 'READ'}</span>
                          </span>
                          <button
                            type="button"
                            disabled={busy === `routed:call:${rt.name}` || !routedArgsValidation.ok}
                            onClick={() => void runRoutedMcpCall(rt)}
                            className={`rounded-md border border-transparent px-2 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.12] hover:bg-white/[0.06] group-hover:text-[var(--dg-accent,#38bdf8)] disabled:opacity-45 ${FOCUS_RING}`}
                          >
                            {isWrite ? 'Stage ↵' : 'Run ↵'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Progressive Disclosure: Advanced JSON Arguments (tucked behind Details) */}
              <details
                data-a2a-mcp-args-details="true"
                className="group border-t border-white/[0.07] px-4 py-2 font-mono text-[10.5px]"
                style={DG_INSET_STYLE}
              >
                <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}>
                  <span className="inline-flex items-center gap-1.5">
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)] transition-transform group-open:rotate-180" />
                    <span>Details · Advanced Routed JSON Arguments</span>
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
                      routedArgsValidation.ok
                        ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                        : 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                    }`}
                  >
                    {routedArgsValidation.ok ? 'Valid JSON' : 'Invalid JSON'}
                  </span>
                </summary>
                <div className="mt-2 space-y-1.5 pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="a2a-routed-args-input" className="text-[var(--dg-muted,#7b8ba1)]">
                      args JSON:
                    </label>
                    <input
                      id="a2a-routed-args-input"
                      value={routedArgsJson}
                      onChange={(e) => setRoutedArgsJson(e.target.value)}
                      aria-invalid={!routedArgsValidation.ok}
                      className={`min-w-[220px] flex-1 rounded-lg border px-2.5 py-1 text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING} ${
                        routedArgsValidation.ok ? 'border-white/[0.1]' : 'border-rose-400/55'
                      }`}
                      style={DG_CARD_STYLE}
                    />
                  </div>
                  {!routedArgsValidation.ok && (
                    <p role="alert" className="text-[10px] text-rose-300">
                      {routedArgsValidation.error}
                    </p>
                  )}
                </div>
              </details>

              {routedInvokeRes && (
                <div
                  data-routed-lora-trace="true"
                  className="mx-4 my-3 space-y-2 rounded-xl border border-white/[0.1] p-3 font-mono text-[10px]"
                  style={DG_INSET_STYLE}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      3-Step LoRA Trace · {routedInvokeRes.tool} ({routedInvokeRes.status})
                    </span>
                    {routedInvokeRes.awtoll && (
                      <span className="text-[var(--dg-muted,#7b8ba1)]">
                        awtoll: {routedInvokeRes.awtoll.latency_ms ?? 0}ms · ~{routedInvokeRes.awtoll.est_tokens ?? 0} tok
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(routedInvokeRes.lora_trace || []).map((st, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg border border-sky-400/30 px-2 py-1 text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]"
                        style={DG_CARD_STYLE}
                      >
                        <strong className="text-[var(--dg-accent,#38bdf8)]">{st.adapter}</strong> [{st.status}] {st.detail}
                      </span>
                    ))}
                  </div>
                  {routedInvokeRes.status === 'pending_approval' && routedInvokeRes.decision_card_id && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-rose-100">
                      <span>
                        Decision Card <strong>{routedInvokeRes.decision_card_id}</strong> staged — approve to replay exact validated call.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-routed-approve-replay="true"
                          onClick={() => {
                            const matched =
                              (routedResult.tools || []).find((t) => t.name === routedInvokeRes.tool) || {
                                name: routedInvokeRes.tool || '',
                                module: 'gateway',
                              }
                            void runRoutedMcpCall(matched, {
                              approved: true,
                              decisionCardId: routedInvokeRes.decision_card_id || undefined,
                            })
                          }}
                          className={`rounded-lg border border-emerald-400/55 bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/30 ${FOCUS_RING}`}
                        >
                          Approve &amp; Replay
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRejectRoutedDecision(routedInvokeRes.decision_card_id!)}
                          className={`rounded-lg border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-rose-100 transition-colors hover:bg-rose-500/30 ${FOCUS_RING}`}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* MCP-to-UI A2UI v0.9 Schema Projector */}
            <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
              {/* Left Rail: Filterable Pack & Tool Catalog */}
              <aside
                className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] p-3.5"
                style={DG_CARD_STYLE}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--dg-accent,#38bdf8)]">
                    MCP Tool Catalog ({filteredTools.length}/{allTools.length})
                  </span>
                  <span className="font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{allPacks.length} packs</span>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.6} />
                  <input
                    aria-label="Search MCP catalog pack or tool"
                    value={mcpSearch}
                    onChange={(e) => setMcpSearch(e.target.value)}
                    placeholder="Search pack or tool…"
                    className={`w-full rounded-lg border border-white/[0.11] py-1.5 pl-8 pr-7 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                    style={DG_INSET_STYLE}
                  />
                  {mcpSearch && (
                    <button
                      type="button"
                      aria-label="Clear tool search"
                      onClick={() => setMcpSearch('')}
                      className="absolute right-2 top-1.5 rounded p-0.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </button>
                  )}
                </div>

                {/* Pack Filter Pills */}
                <div className="flex flex-wrap gap-1 font-mono text-[9.5px]">
                  <button
                    type="button"
                    aria-pressed={mcpPackFilter === 'all'}
                    onClick={() => setMcpPackFilter('all')}
                    className={`rounded-full border px-2 py-0.5 transition-colors ${FOCUS_RING} ${
                      mcpPackFilter === 'all'
                        ? 'border-sky-400/50 bg-sky-500/18 font-semibold text-sky-100'
                        : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    all
                  </button>
                  {allPacks.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={mcpPackFilter === p}
                      data-mcp-pack-filter={p}
                      onClick={() => setMcpPackFilter(p)}
                      className={`rounded-full border px-2 py-0.5 transition-colors ${FOCUS_RING} ${
                        mcpPackFilter === p
                          ? 'border-sky-400/50 bg-sky-500/18 font-semibold text-sky-100'
                          : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                {/* Tool List */}
                <div className="max-h-[430px] space-y-1.5 overflow-y-auto pr-0.5">
                  {filteredTools.length === 0 ? (
                    <div
                      data-mcp-catalog-empty="true"
                      className="rounded-xl border border-dashed border-white/[0.11] p-4 text-center"
                      style={DG_INSET_STYLE}
                    >
                      <p className="text-xs font-medium text-[var(--dg-fg,#f1f5f9)]">No matching tools</p>
                      <button
                        type="button"
                        onClick={() => {
                          setMcpSearch('')
                          setMcpPackFilter('all')
                        }}
                        className={`mt-2 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] font-medium text-sky-100 hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        Show All MCP Tools
                      </button>
                    </div>
                  ) : (
                    filteredTools.map((t) => {
                      const isSel = selectedTool.pack === t.pack && selectedTool.tool === t.tool
                      return (
                        <button
                          key={`${t.pack}.${t.tool}`}
                          type="button"
                          data-mcp-tool-item={`${t.pack}.${t.tool}`}
                          onClick={() => void projectToolSchema(t)}
                          className={`w-full rounded-xl border p-2.5 text-left transition-colors ${FOCUS_RING} ${
                            isSel
                              ? 'border-sky-400/50 bg-sky-500/14'
                              : 'border-white/[0.07] hover:border-white/[0.18]'
                          }`}
                          style={isSel ? undefined : DG_INSET_STYLE}
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="truncate font-semibold text-[var(--dg-fg,#f1f5f9)]">
                              {t.pack}.{t.tool}
                            </span>
                            <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[8.5px] font-semibold ${trustBadgeClass(t.trust_tier)}`}>
                              {t.trust_tier}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)]">{t.title}</div>
                          <div className="mt-0.5 line-clamp-2 text-[10px] text-[var(--dg-muted,#7b8ba1)]">{t.description}</div>
                        </button>
                      )
                    })
                  )}
                </div>

                {/* Honest Local MCP Server Probes */}
                {mcpCatalog.live_servers && (
                  <div className="border-t border-white/[0.07] pt-2.5 font-mono text-[9.5px]">
                    <div className="mb-1.5 uppercase tracking-wider text-[var(--dg-muted,#7b8ba1)]">Local MCP Daemons</div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(mcpCatalog.live_servers).map(([name, info]) => (
                        <span
                          key={name}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${
                            info?.reachable
                              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                              : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-muted,#7b8ba1)]'
                          }`}
                        >
                          <span
                            className={`inline-block h-1.5 w-1.5 rounded-full ${
                              info?.reachable ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          />
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </aside>

              {/* Right Workspace: Live Schema -> A2UI Form + Invocation + Result Surface */}
              <div className="min-w-0 space-y-3">
                <section className="rounded-2xl border border-white/[0.08] p-4" style={DG_CARD_STYLE}>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.07] pb-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--dg-fg,#f1f5f9)]">
                          {selectedTool.title}
                        </h3>
                        <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-accent,#38bdf8)]">
                          {selectedTool.pack}.{selectedTool.tool}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${trustBadgeClass(selectedTool.trust_tier)}`}>
                          {selectedTool.trust_tier}
                        </span>
                        <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                          {projectedVia}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--dg-muted,#7b8ba1)]">{selectedTool.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <button
                        type="button"
                        data-mcp-popout-window="true"
                        onClick={() =>
                          onSpawnAgentWindow?.({
                            title: `MCP · ${selectedTool.title}`,
                            subtitle: `${selectedTool.pack}.${selectedTool.tool} · ${projectedVia}`,
                            prompt: `MCP Tool ${selectedTool.pack}.${selectedTool.tool}`,
                            accent: '#38BDF8',
                            agentId: selectedTool.agent_id || 'hydra',
                            agentName: selectedTool.agent_id ? `@${selectedTool.agent_id}` : 'MCP-to-UI',
                            surfaceId: projectedSurfaceId,
                            a2uiSource: projectedSource,
                            hotbar_actions: projectedHotbar,
                            mcpBinding: { pack: selectedTool.pack, tool: selectedTool.tool },
                            trustTier: selectedTool.trust_tier,
                            handoffTargets: ['hydra-ops-agent', 'whisperwell-agent'],
                          })
                        }
                        className={`flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Pop Out as Dynamic Window</span>
                      </button>
                      <button
                        type="button"
                        data-mcp-handoff-agent="true"
                        onClick={() =>
                          void executeHandoff(
                            selectedTool.agent_id || 'hydra',
                            'hydra-ops-agent',
                            `Inspect and orchestrate ${selectedTool.pack}.${selectedTool.tool} for org ${org}`,
                          )
                        }
                        className={`flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-semibold text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-sky-400/40 hover:text-sky-200 ${FOCUS_RING}`}
                      >
                        <Send className="h-3 w-3" />
                        <span>Hand Off to Agent</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Compiled A2UI v0.9 Form */}
                  <div className="mt-3" data-mcp-projected-surface="true">
                    <A2uiBlock source={projectedSource} onEvent={handleMcpA2uiEvent} />
                  </div>

                  {/* F1–F10 Hotbar Actions */}
                  {projectedHotbar.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <span className="text-[var(--dg-muted,#7b8ba1)]">Hotbar:</span>
                      {projectedHotbar.map((act, i) => (
                        <button
                          key={act.id || i}
                          type="button"
                          disabled={busy !== null}
                          onClick={() =>
                            void executeMcpTool(
                              selectedTool.pack,
                              selectedTool.tool,
                              { org },
                              { dryRun: act.actionName === 'mcp_dry_run' },
                            )
                          }
                          className={`rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-sky-200 transition-colors hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          {act.key || `F${i + 1}`} · {act.label || act.actionName}
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* Live Result A2UI Surface + awdit Receipt */}
                {lastInvoke && (
                  <section
                    data-mcp-invoke-result="true"
                    className="space-y-2.5 rounded-2xl border border-emerald-400/30 p-4"
                    style={DG_CARD_STYLE}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px]">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="font-semibold text-[var(--dg-fg,#f1f5f9)]">
                          Invocation Receipt · {lastInvoke.pack}.{lastInvoke.tool}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[9.5px]">
                        {lastInvoke.receipt_id && (
                          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 py-0.5 text-emerald-200">
                            receipt: {lastInvoke.receipt_id}
                          </span>
                        )}
                        {lastInvoke.audit_event_id && (
                          <span className="rounded-full border border-sky-400/30 bg-sky-500/12 px-2 py-0.5 text-sky-200">
                            awdit: {lastInvoke.audit_event_id}
                          </span>
                        )}
                      </div>
                    </div>
                    {lastInvoke.result_a2uiSource && (
                      <A2uiBlock source={lastInvoke.result_a2uiSource} onEvent={handleMcpA2uiEvent} />
                    )}
                    {Array.isArray(lastInvoke.suggested_handoffs) && lastInvoke.suggested_handoffs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 font-mono text-[10px]">
                        <span className="text-[var(--dg-muted,#7b8ba1)]">Suggested A2A Handoffs:</span>
                        {lastInvoke.suggested_handoffs.map((h) => (
                          <button
                            key={`${h.agent}_${h.label}`}
                            type="button"
                            onClick={() => void executeHandoff(selectedTool.agent_id || 'hydra', h.agent, h.prompt)}
                            className={`rounded-full border border-sky-400/35 bg-sky-500/12 px-2.5 py-0.5 text-sky-200 transition-colors hover:bg-sky-500/22 ${FOCUS_RING}`}
                          >
                            → @{h.agent} · {h.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <details data-a2a-invoke-json-details="true" className="group font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                      <summary className={`inline-flex cursor-pointer list-none items-center gap-1.5 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}>
                        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                        <span>Details · Inspect raw JSON payload</span>
                      </summary>
                      <div className="mt-2 space-y-1.5">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleCopyText('invoke-json', JSON.stringify(lastInvoke.result ?? lastInvoke, null, 2))}
                            className={`inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                          >
                            {copiedKey === 'invoke-json' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedKey === 'invoke-json' ? 'Copied' : 'Copy JSON'}</span>
                          </button>
                        </div>
                        <pre className="max-h-40 overflow-auto rounded-lg border border-white/[0.08] p-2.5 text-[10px] text-[var(--dg-fg-dim,#94a3b8)]" style={DG_INSET_STYLE}>
                          {JSON.stringify(lastInvoke.result ?? lastInvoke, null, 2)}
                        </pre>
                      </div>
                    </details>
                  </section>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 4: PLATFORM SHELF (37 awpack Packs · 112 awskills · 102 aw* Bricks)
           ════════════════════════════════════════════════════════════════ */}
        {effectiveTab === 'shelf' && tierCaps.openCopilot && (
          <div className="space-y-4" data-a2a-panel="shelf">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-2">
              <div role="tablist" aria-label="Platform shelf categories" className="flex flex-wrap items-center gap-5 font-mono text-[11px]">
                {(
                  [
                    { id: 'packs' as const, label: `37 awpack Packs (${(shelfCatalog.packs || []).length})` },
                    { id: 'skills' as const, label: `112 awskills (${(shelfCatalog.skills || []).length})` },
                    { id: 'bricks' as const, label: `102 aw* Bricks (${(shelfCatalog.bricks || []).length})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={shelfKind === item.id}
                    data-shelf-kind={item.id}
                    onClick={() => setShelfKind(item.id)}
                    className={`-mb-2.5 border-b-2 pb-2 transition-colors ${FOCUS_RING} ${
                      shelfKind === item.id
                        ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.6} />
                <input
                  aria-label={`Filter ${shelfKind}`}
                  value={shelfQuery}
                  onChange={(e) => setShelfQuery(e.target.value)}
                  placeholder={`Filter ${shelfKind}…`}
                  className={`w-full rounded-lg border border-white/[0.11] py-1.5 pl-8 pr-7 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  style={DG_INSET_STYLE}
                />
                {shelfQuery && (
                  <button
                    type="button"
                    aria-label="Clear shelf search"
                    onClick={() => setShelfQuery('')}
                    className="absolute right-2 top-1.5 rounded p-0.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                )}
              </div>
            </div>

            {shelfKind === 'packs' && (
              filteredShelfPacks.length === 0 ? (
                <div
                  data-shelf-empty="true"
                  className="rounded-2xl border border-dashed border-white/[0.12] px-6 py-10 text-center"
                  style={DG_CARD_STYLE}
                >
                  <p className="text-sm font-medium text-[var(--dg-fg,#f1f5f9)]">No matching awpack packs</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                    No packs matched &ldquo;{shelfQuery}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShelfQuery('')}
                    className={`mt-3 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-medium text-sky-100 hover:bg-sky-500/25 ${FOCUS_RING}`}
                  >
                    Clear Search Filter
                  </button>
                </div>
              ) : (
                <section
                  className="overflow-hidden rounded-2xl border border-white/[0.08]"
                  style={DG_CARD_STYLE}
                >
                  <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x">
                    {filteredShelfPacks.map((p) => (
                      <div
                        key={p.id}
                        data-shelf-pack={p.id}
                        className="group flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.025]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                            <span className="font-semibold text-[var(--dg-fg,#f1f5f9)]">{p.id}</span>
                            <span className="text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                              v{p.version} · {p.tool_count ?? 0} tools · {p.license}
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[8.5px] uppercase ${
                                p.enabled
                                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                  : 'border-white/[0.08] bg-white/[0.03] text-[var(--dg-muted,#7b8ba1)]'
                              }`}
                            >
                              {p.enabled ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">{p.summary}</p>
                        </div>
                        <button
                          type="button"
                          disabled={busy === `shelf:packs:${p.id}`}
                          onClick={() => void handleShelfAction('packs', p.id, p.enabled ? 'disable' : 'enable')}
                          className={`shrink-0 rounded-md px-2 py-1 font-mono text-[10.5px] transition-colors hover:bg-white/[0.05] hover:underline disabled:opacity-45 ${FOCUS_RING}`}
                          style={{ color: p.enabled ? 'var(--dg-warn, #f5a642)' : 'var(--dg-accent, #38bdf8)' }}
                        >
                          {p.enabled ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )
            )}

            {shelfKind === 'skills' && (
              filteredShelfSkills.length === 0 ? (
                <div
                  data-shelf-empty="true"
                  className="rounded-2xl border border-dashed border-white/[0.12] px-6 py-10 text-center"
                  style={DG_CARD_STYLE}
                >
                  <p className="text-sm font-medium text-[var(--dg-fg,#f1f5f9)]">No matching awskills</p>
                  <button
                    type="button"
                    onClick={() => setShelfQuery('')}
                    className={`mt-3 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-medium text-sky-100 hover:bg-sky-500/25 ${FOCUS_RING}`}
                  >
                    Clear Search Filter
                  </button>
                </div>
              ) : (
                <section
                  className="overflow-hidden rounded-2xl border border-white/[0.08]"
                  style={DG_CARD_STYLE}
                >
                  <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x">
                    {filteredShelfSkills.map((s) => (
                      <div key={s.id} data-shelf-skill={s.id} className="px-4 py-3 transition-colors hover:bg-white/[0.02]">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-semibold text-[var(--dg-accent,#38bdf8)]">{s.id}</span>
                          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[9px] text-[var(--dg-muted,#7b8ba1)]">awskill</span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">{s.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )
            )}

            {shelfKind === 'bricks' && (
              filteredShelfBricks.length === 0 ? (
                <div
                  data-shelf-empty="true"
                  className="rounded-2xl border border-dashed border-white/[0.12] px-6 py-10 text-center"
                  style={DG_CARD_STYLE}
                >
                  <p className="text-sm font-medium text-[var(--dg-fg,#f1f5f9)]">No matching aw* bricks</p>
                  <button
                    type="button"
                    onClick={() => setShelfQuery('')}
                    className={`mt-3 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-medium text-sky-100 hover:bg-sky-500/25 ${FOCUS_RING}`}
                  >
                    Clear Search Filter
                  </button>
                </div>
              ) : (
                <section
                  className="overflow-hidden rounded-2xl border border-white/[0.08]"
                  style={DG_CARD_STYLE}
                >
                  <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x">
                    {filteredShelfBricks.map((b) => (
                      <div key={b.id} data-shelf-brick={b.id} className="px-4 py-3 transition-colors hover:bg-white/[0.02]">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-semibold text-[var(--dg-fg,#f1f5f9)]">{b.id}</span>
                          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                            {b.layer || 'brick'} · {b.status || 'public'}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">{b.summary}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 3: HYDRA OPS · 60-SECOND MORNING BRIEF (T0/T1/T2 + PLAYBOOKS)
           ════════════════════════════════════════════════════════════════ */}
        {effectiveTab === 'hydra' && tierCaps.hydraBusiness && (
          <div className="space-y-4" data-a2a-panel="hydra">
            {/* Top Row: T1 Pending Batch + T2 Fail-Closed Decision Cards */}
            <div className="grid gap-4 lg:grid-cols-2">
              {/* T1 Morning Brief Batch */}
              <section
                data-hydra-t1-batch="true"
                className="space-y-3 rounded-2xl border border-amber-400/25 p-4"
                style={DG_CARD_STYLE}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                      <span>T1 Pending Batch · 60-Second Morning Brief ({pendingT1Count})</span>
                    </h3>
                    <p className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                      High-confidence autonomous proposals queued for 1-click morning batch approval.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-hydra-approve-all-t1="true"
                    disabled={pendingT1Count === 0 || busy === 't1_all'}
                    onClick={() => void handleApproveAllT1()}
                    className={`flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/18 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/28 disabled:opacity-40 ${FOCUS_RING}`}
                  >
                    {busy === 't1_all' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>1-Click Approve All ({pendingT1Count})</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {(brief.t1_brief_cards || []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/[0.1] p-4 text-center" style={DG_INSET_STYLE}>
                      <p className="font-mono text-[11px] text-[var(--dg-muted,#7b8ba1)]">No T1 proposals queued.</p>
                      <button
                        type="button"
                        onClick={() => void handleSeedDemo()}
                        className={`mt-2 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] text-sky-100 hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        Seed Hydra Demo
                      </button>
                    </div>
                  ) : (
                    (brief.t1_brief_cards || []).map((card) => (
                      <div
                        key={card.id}
                        className="rounded-xl border border-white/[0.08] p-3"
                        style={DG_INSET_STYLE}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px]">
                              <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200">T1</span>
                              <span className="text-[var(--dg-accent,#38bdf8)]">{card.hydra_head}</span>
                              {card.confidence && <span className="text-emerald-300">{card.confidence}% conf</span>}
                            </div>
                            <div className="mt-1 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{card.title}</div>
                            <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">{card.summary}</p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                              card.status === 'approved'
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                            }`}
                          >
                            {card.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* T2 Fail-Closed Decision Cards */}
              <section
                data-hydra-t2-cards="true"
                className="space-y-3 rounded-2xl border border-rose-400/30 p-4"
                style={DG_CARD_STYLE}
              >
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                    <span>T2 Fail-Closed Decision Cards ({pendingT2Count})</span>
                  </h3>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    Hard safety floors — never auto-approved. Explicit Decision Card ID required for approval.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {(brief.t2_decision_cards || []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/[0.1] p-4 text-center" style={DG_INSET_STYLE}>
                      <p className="font-mono text-[11px] text-[var(--dg-muted,#7b8ba1)]">No Hard T2 cards awaiting sign-off.</p>
                    </div>
                  ) : (
                    (brief.t2_decision_cards || []).map((card) => {
                      const cardVal = t2DecisionCardIds[card.id] ?? card.approval_card_id
                      return (
                        <div
                          key={card.id}
                          data-hydra-t2-card={card.id}
                          className="space-y-2 rounded-xl border border-rose-400/25 p-3"
                          style={DG_INSET_STYLE}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px]">
                                <span className="rounded-md border border-rose-400/40 bg-rose-500/20 px-1.5 py-0.5 font-semibold text-rose-200">HARD T2</span>
                                <span className="text-rose-300">{card.approval_card_id}</span>
                                <span className="text-[var(--dg-muted,#7b8ba1)]">· {card.hydra_head}</span>
                              </div>
                              <div className="mt-1 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{card.title}</div>
                              <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">{card.summary}</p>
                              <p className="mt-1 font-mono text-[9.5px] text-rose-300/90">{card.risk_reason}</p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                                card.status === 'approved'
                                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                  : card.status === 'rejected'
                                    ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                                    : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                              }`}
                            >
                              {card.status}
                            </span>
                          </div>

                          {card.status === 'pending' && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault()
                                void handleDecideT2(card.id, 'approve', card.approval_card_id)
                              }}
                              className="space-y-1 font-mono text-[10px]"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  aria-label={`Decision Card ID for ${card.id}`}
                                  value={cardVal}
                                  onChange={(e) =>
                                    setT2DecisionCardIds((prev) => ({ ...prev, [card.id]: e.target.value }))
                                  }
                                  placeholder="DC-2026-..."
                                  className={`w-44 rounded-lg border border-rose-400/35 px-2.5 py-1 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                                  style={DG_CARD_STYLE}
                                />
                                <button
                                  type="submit"
                                  disabled={busy === `t2:${card.id}` || !cardVal.trim()}
                                  className={`rounded-lg border border-emerald-400/45 bg-emerald-500/18 px-2.5 py-1 font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/28 disabled:opacity-40 ${FOCUS_RING}`}
                                >
                                  Approve T2
                                </button>
                                <button
                                  type="button"
                                  disabled={busy === `t2:${card.id}`}
                                  onClick={() => void handleDecideT2(card.id, 'reject', card.approval_card_id)}
                                  className={`rounded-lg border border-rose-400/45 bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:opacity-40 ${FOCUS_RING}`}
                                >
                                  Reject
                                </button>
                              </div>
                              {!cardVal.trim() && (
                                <p className="text-[9.5px] text-rose-300">Decision Card ID is required to enable approval.</p>
                              )}
                            </form>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </section>
            </div>

            {/* Cross-App Playbooks (Dry-Run Preview -> Apply) */}
            <section
              data-hydra-playbooks="true"
              className="space-y-3 rounded-2xl border border-white/[0.08] p-4"
              style={DG_CARD_STYLE}
            >
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  <Cpu className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" />
                  <span>{(brief.playbooks || []).length} Cross-App Occupy Hydra Playbooks</span>
                </h3>
                <p className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                  Dry-run preview first, then apply with SHA-256 awdit receipt. Hard T2 playbooks enforce fail-closed Decision Card sign-off.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {(brief.playbooks || []).map((pb) => (
                  <div
                    key={pb.id}
                    data-hydra-playbook-card={pb.id}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] p-3"
                    style={DG_INSET_STYLE}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{pb.name}</span>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold ${trustBadgeClass(pb.trust_tier)}`}>
                          {pb.hard_t2 ? 'HARD T2' : pb.trust_tier}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{pb.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1 font-mono text-[9px]">
                        {pb.heads.map((h) => (
                          <span key={h} className="rounded-md border border-white/[0.07] bg-white/[0.04] px-1.5 py-0.5 text-sky-200">
                            {h}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <button
                        type="button"
                        data-playbook-dryrun={pb.id}
                        disabled={busy === `pb:${pb.id}`}
                        onClick={() => void handleRunPlaybook(pb.id, { dryRun: true })}
                        className={`flex-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        Dry-Run Preview
                      </button>
                      <button
                        type="button"
                        data-playbook-apply={pb.id}
                        disabled={busy === `pb:${pb.id}`}
                        onClick={() => void handleRunPlaybook(pb.id, { dryRun: false })}
                        className={`flex-1 rounded-lg border px-2.5 py-1.5 font-semibold transition-colors disabled:opacity-45 ${FOCUS_RING} ${
                          pb.hard_t2
                            ? 'border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                            : 'border-emerald-400/45 bg-emerald-500/18 text-emerald-100 hover:bg-emerald-500/28'
                        }`}
                      >
                        {pb.hard_t2 ? 'Gate & Apply' : 'Apply'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {playbookResult && (
                <div
                  data-hydra-playbook-result="true"
                  className="rounded-xl border border-emerald-400/30 p-3 font-mono text-[10.5px]"
                  style={DG_INSET_STYLE}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-200">{playbookResult.summary}</span>
                    {playbookResult.receipt_id && (
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 py-0.5 text-[9.5px] text-emerald-200">
                        {playbookResult.receipt_id}
                      </span>
                    )}
                  </div>
                  {Array.isArray(playbookResult.steps) && playbookResult.steps.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {playbookResult.steps.map((st, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] px-2.5 py-1 text-[10px]" style={DG_CARD_STYLE}>
                          <span>
                            <span className="text-[var(--dg-accent,#38bdf8)]">[{st.head}]</span>{' '}
                            <span className="text-[var(--dg-fg-dim,#94a3b8)]">{st.action}</span>
                          </span>
                          <span className="shrink-0 uppercase text-emerald-300">{st.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Bottom Row: T0 Receipts + Rollback AND Earned Autonomy */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section
                data-hydra-t0-receipts="true"
                className="space-y-2.5 rounded-2xl border border-white/[0.08] p-4"
                style={DG_CARD_STYLE}
              >
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>T0 Silent Autonomous Receipts &amp; 1-Click Rollback</span>
                </h3>
                <div className="space-y-2 font-mono text-[10.5px]">
                  {(brief.t0_receipts || []).map((rc) => (
                    <div
                      key={rc.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] p-2.5"
                      style={DG_INSET_STYLE}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[9.5px]">
                          <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-200">T0</span>
                          <span className="font-semibold text-[var(--dg-fg,#f1f5f9)]">{rc.action}</span>
                          {rc.sha256 && <span className="text-[var(--dg-muted,#7b8ba1)]">sha256:{rc.sha256.slice(0, 12)}…</span>}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">{rc.summary}</div>
                      </div>
                      {rc.rolled_back ? (
                        <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[9px] uppercase text-amber-200">
                          Rolled Back
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy === `rb:${rc.id}`}
                          onClick={() => void handleRollbackReceipt(rc.receipt_id || rc.id)}
                          className={`flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1 text-[10px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Rollback</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section
                data-hydra-earned-autonomy="true"
                className="space-y-2.5 rounded-2xl border border-white/[0.08] p-4"
                style={DG_CARD_STYLE}
              >
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  <Shield className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" />
                  <span>Earned Autonomy Progress (30 Approved Runs → T0 Eligibility)</span>
                </h3>
                <div className="space-y-2.5 font-mono text-[10.5px]">
                  {(brief.earned_autonomy || []).map((ea) => {
                    const pct = Math.min(100, Math.round((ea.runs / Math.max(1, ea.target_runs)) * 100))
                    return (
                      <div key={ea.workflow} className="rounded-xl border border-white/[0.08] p-2.5" style={DG_INSET_STYLE}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--dg-fg,#f1f5f9)]">{ea.label}</span>
                          <div className="flex items-center gap-1.5 text-[9.5px]">
                            <span className="text-[var(--dg-fg-dim,#94a3b8)]">{ea.runs}/{ea.target_runs} runs</span>
                            <span className="text-emerald-300">{ea.approval_pct}% ok</span>
                            <span className={`rounded-full border px-1.5 py-0.5 text-[8.5px] font-semibold ${trustBadgeClass(ea.current_tier)}`}>
                              {ea.current_tier}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: ea.current_tier === 'T2' ? '#F43F5E' : accentHex,
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            </div>

            {/* 4 Sovereign Foundation Roles Strip */}
            {Array.isArray(brief.sovereign_roles) && brief.sovereign_roles.length > 0 && (
              <section
                data-sovereign-foundation-roles="true"
                className="rounded-2xl border border-white/[0.08] p-4"
                style={DG_CARD_STYLE}
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">4 UprizeOS Sovereign Foundation Roles</h3>
                  <span className="font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">Shared with Server Manager &amp; openaw.org</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {brief.sovereign_roles.map((role) => (
                    <div key={role.id} className="rounded-xl border border-white/[0.08] p-2.5" style={DG_INSET_STYLE}>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{role.name}</span>
                        {role.plane2_isolated && (
                          <span className="rounded-md border border-rose-400/35 bg-rose-500/18 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-rose-200">
                            PLANE-2
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">{role.summary}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-[8.5px] text-sky-300">
                        {role.aw_bricks.map((b) => (
                          <span key={b} className="rounded bg-sky-500/12 px-1.5 py-0.5">{b}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* ── Fail-Closed T2 Decision Card Approval Modal (HTTP 403 approval_required) ── */}
      {pendingT2Gate && (
        <div
          data-t2-approval-modal="true"
          role="dialog"
          aria-modal="true"
          aria-labelledby="t2-gate-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPendingT2Gate(null)
              setT2FormError(null)
            }
          }}
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <form
            onSubmit={handleSubmitPendingT2}
            className="a2a-modal-panel relative w-full max-w-md space-y-3 rounded-2xl border border-rose-400/45 p-5 shadow-2xl"
            style={DG_MODAL_STYLE}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px rounded-t-2xl bg-gradient-to-r from-transparent via-rose-300/35 to-transparent" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
                <div>
                  <h3 id="t2-gate-modal-title" className="text-xs font-semibold uppercase tracking-wide text-rose-200">
                    Fail-Closed T2 Decision Card Gate
                  </h3>
                  <p className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    HTTP 403 approval_required · Explicit operator confirmation required
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close T2 approval dialog"
                onClick={() => {
                  setPendingT2Gate(null)
                  setT2FormError(null)
                }}
                className={`rounded-lg p-1 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-white/10 hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-2.5 font-mono text-[10.5px] text-rose-100">
              {pendingT2Gate.reason}
            </p>

            <label className="block space-y-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
              <span>Decision Card ID (required)</span>
              <input
                value={t2CardIdInput}
                onChange={(e) => {
                  setT2CardIdInput(e.target.value)
                  if (t2FormError) setT2FormError(null)
                }}
                placeholder={pendingT2Gate.suggestedCardId}
                className={`w-full rounded-lg border border-white/[0.15] px-2.5 py-1.5 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                style={DG_INSET_STYLE}
              />
            </label>

            <label className="flex cursor-pointer items-start gap-2 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
              <input
                type="checkbox"
                checked={t2ConfirmChecked}
                onChange={(e) => {
                  setT2ConfirmChecked(e.target.checked)
                  if (t2FormError) setT2FormError(null)
                }}
                className="mt-0.5 rounded border-white/25"
              />
              <span>
                I explicitly confirm this Hard T2 action (<code className="rounded bg-white/[0.08] px-1 py-0.5 text-rose-200">confirm_t2: true</code>) and awdit receipt.
              </span>
            </label>

            {t2FormError && (
              <p role="alert" className="rounded-lg border border-rose-400/35 bg-rose-500/12 px-2.5 py-1.5 font-mono text-[10px] text-rose-200">
                {t2FormError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1 font-mono text-[10.5px]">
              <button
                type="button"
                onClick={() => {
                  setPendingT2Gate(null)
                  setT2FormError(null)
                }}
                className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
              >
                Cancel (Esc)
              </button>
              <button
                type="submit"
                data-t2-confirm-submit="true"
                disabled={!t2ConfirmChecked || !t2CardIdInput.trim()}
                className={`rounded-lg border border-rose-400/60 bg-rose-500/25 px-3 py-1.5 font-semibold text-rose-100 transition-colors hover:bg-rose-500/35 disabled:opacity-40 ${FOCUS_RING}`}
              >
                Confirm &amp; Execute T2
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default A2aMcpStudioWindow
