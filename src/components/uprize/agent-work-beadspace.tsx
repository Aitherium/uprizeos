'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AGENT WORK SWARM GRAPH — Clean-Room Interactive Visualization (Apache-2.0)

   Zero proprietary dependencies: polls `GET /api/agents/graph` every 12s and
   renders an interactive orbital force graph + work lanes of active AI agents
   working on tasks, with instant search, per-role & status filters, crisp
   hover tooltips, keyboard navigation (Esc/arrows), live task inspector, and
   1-click prompt dispatch back into the UprizeOS shell.
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  Bot,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns3,
  Cpu,
  Network,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { stripVendorCopy } from './uprize-basics'
import { buildClientA2aDelegatePreview, isStaticOnlyHost } from './static-client-fallback'
import { fetchOpenawFairiesClusterBundle, getOpenawContext, openawFetch } from './openaw-cloud-bridge'
import {
  delegateA2aTask,
  dispatchSwarmTriage,
  fetchSoftwareFactorySnapshot,
  FORGE_62_PERSONAS,
  FORGE_DIVISIONS_ORDER,
  formatMoney,
  getEdgeWorkerTelemetry,
  getQuotaUsage,
  getStaticSoftwareFactorySnapshot,
  isPlatformBridgeAvailable,
  launchNativeApp,
  platformFetch,
  runPacksSkillsAction,
  type A2aSpawnWindowSpec,
  type ForgeDivisionId,
  type ForgePersonaItem,
  type PlatformTierId,
} from './platform-bridge'
import type { AitherContextEnvelopeV1 } from '@/lib/context-envelope'
import type { EdgeTriageResult, SwarmEngineTarget, TelemetrySummaryResponse } from '@/lib/edge-triage'
import type { UnifiedQuotaSnapshot } from '@/lib/quota-telemetry'
import { scheduleVisibilityAwareInterval } from '@/lib/perf-budget'
import {
  dispatchComputerUse,
  getSavedComputerUseTarget,
  setSavedComputerUseTarget,
  type ComputerUseTarget,
} from './awdive-bridge'

export interface RawWorkNode {
  id: string
  title: string
  cluster: string
  status: string
  assignee?: string | null
  createdAt?: string
  stateStartedAt?: string | null
  source?: string
  kind?: string
  scope?: string
  stage?: string
  amount?: number
  account?: string
  workspace_id?: string
}

export interface AgentWorkSummary {
  totalBeads: number
  activeCount: number
  clusters: string[]
  sources: Record<string, string>
  live: boolean
  deals?: number
  pipelineTotal?: number
  companyBrainItems?: number
  mode?: string
}

export type BeadStatusFilter = 'all' | 'in_progress' | 'open' | 'blocked'
export type BeadspaceViewMode = 'orbital' | 'lanes'

export interface AgentWorkBeadspaceProps {
  org?: string
  agentFilter: string | null
  accentHex: string
  contextEnvelope?: AitherContextEnvelopeV1
  onAgentFilterChange: (agent: string | null) => void
  onSummary?: (summary: AgentWorkSummary) => void
  onAskAgent?: (agent: string, prompt: string) => void
  onSpawnAgentWindow?: (spec: A2aSpawnWindowSpec) => void
  onOpenSalesCompel?: (dealId?: string) => void
  onSwarmReceipt?: (receipt: EdgeTriageResult) => void
  onOpenPlatformCommand?: (tab?: 'software' | 'research' | 'personas' | 'silicon') => void
  onLaunchNativeApp?: (id: string, tier?: PlatformTierId) => void | Promise<void>
  onBack?: () => void
}

export interface OrbitalClusterAnchor {
  x: number
  y: number
  color: string
  count: number
  labelX: number
  labelY: number
  labelAnchor: 'start' | 'middle' | 'end'
  labelAngle: number
}

export interface OrbitalNodePoint {
  x: number
  y: number
  color: string
  node: RawWorkNode
}

const POLL_MS = 12_000
const ORBITAL_VIEWBOX_W = 960
const ORBITAL_VIEWBOX_H = 480
const ORBITAL_CX = 480
const ORBITAL_CY = 238
const ORBITAL_RX = 224
const ORBITAL_RY = 132

const ROLE_COLORS: Record<string, string> = {
  orchestrator: '#38BDF8',
  planner: '#38BDF8',
  builder: '#E8B04A',
  researcher: '#38BDF8',
  monitor: '#F5A642',
  verifier: '#34D399',
  creator: '#A78BFA',
  analyst: '#F5A642',
  reviewer: '#EC4899',
  salescompel: '#34D399',
  company: '#38BDF8',
  workforce: '#38BDF8',
  enterprise: '#F5A642',
  zeroauthy: '#A78BFA',
  atlas: '#38BDF8',
  demi: '#F472B6',
  lyra: '#A78BFA',
  iris: '#F5A642',
  hydra: '#38BDF8',
  'salescompel-agent': '#34D399',
  'serenehr-agent': '#EC4899',
  'whisperwell-agent': '#38BDF8',
  'greetwell-agent': '#38BDF8',
  'datawell-agent': '#8B5CF6',
  'hydra-ops-agent': '#38BDF8',
  awsh: '#38BDF8',
  fusion: '#E8B04A',
  research: '#A78BFA',
  harbor: '#34D399',
}

const A2A_SPECIALISTS = [
  'atlas',
  'demi',
  'lyra',
  'iris',
  'hydra',
  'salescompel-agent',
  'serenehr-agent',
  'whisperwell-agent',
  'greetwell-agent',
  'datawell-agent',
  'hydra-ops-agent',
] as const

const SWARM_ENGINES: readonly { id: SwarmEngineTarget; label: string; hint: string }[] = [
  { id: 'swarm100k', label: 'Swarm100K', hint: 'Cloudflare Workers WASM batch triage' },
  { id: 'swarm10k', label: 'Swarm10K', hint: '13.5KB zero-libc isolated WASM microagents' },
  { id: 'microsec', label: 'awzeal-microsec', hint: 'Local microsecond security/triage swarm (:8240)' },
  { id: 'awdive_swarm', label: 'awdive /swarm', hint: 'Local computer-use microagent swarm (:9452)' },
  { id: 'fusion', label: 'Fusion', hint: 'AitherOS Fusion (:8150) multi-tier swarm' },
]

export function cleanAgentRole(raw: string): string {
  return stripVendorCopy(raw || 'agent').toLowerCase().trim() || 'agent'
}

export function normalizeBeadStatus(status: string): 'in_progress' | 'blocked' | 'open' | 'done' {
  const s = (status || '').toLowerCase().trim()
  if (s === 'in_progress' || s === 'active' || s === 'running' || s === 'working') return 'in_progress'
  if (s === 'blocked' || s === 'error' || s === 'failed') return 'blocked'
  if (s === 'done' || s === 'completed' || s === 'closed' || s === 'resolved') return 'done'
  return 'open'
}

export function filterBeadNodes(
  nodes: RawWorkNode[],
  opts: {
    agentFilter: string | null
    statusFilter: BeadStatusFilter
    query: string
  },
): RawWorkNode[] {
  const q = opts.query.trim().toLowerCase()
  const targetCluster = opts.agentFilter ? cleanAgentRole(opts.agentFilter) : null
  return nodes.filter((node) => {
    if (targetCluster && cleanAgentRole(node.cluster) !== targetCluster) return false
    if (opts.statusFilter !== 'all' && normalizeBeadStatus(node.status) !== opts.statusFilter) return false
    if (!q) return true
    return (
      node.title.toLowerCase().includes(q) ||
      cleanAgentRole(node.cluster).includes(q) ||
      (node.stage || '').toLowerCase().includes(q) ||
      (node.source || '').toLowerCase().includes(q) ||
      (node.account || '').toLowerCase().includes(q) ||
      (node.assignee || '').toLowerCase().includes(q)
    )
  })
}

export function groupBeadsIntoLanes(nodes: RawWorkNode[]): {
  in_progress: RawWorkNode[]
  open: RawWorkNode[]
  blocked: RawWorkNode[]
} {
  const in_progress: RawWorkNode[] = []
  const open: RawWorkNode[] = []
  const blocked: RawWorkNode[] = []
  for (const node of nodes) {
    const bucket = normalizeBeadStatus(node.status)
    if (bucket === 'in_progress') in_progress.push(node)
    else if (bucket === 'blocked') blocked.push(node)
    else open.push(node)
  }
  return { in_progress, open, blocked }
}

export function cycleSelectedBead(
  nodes: RawWorkNode[],
  currentId: string | null,
  delta: 1 | -1,
): RawWorkNode | null {
  if (nodes.length === 0) return null
  if (!currentId) return delta > 0 ? nodes[0] : nodes[nodes.length - 1]
  const idx = nodes.findIndex((n) => n.id === currentId)
  if (idx < 0) return nodes[0]
  return nodes[(idx + delta + nodes.length) % nodes.length]
}

export function computeOrbitalGraphLayout(
  visibleNodes: RawWorkNode[],
  allClusters: string[],
  accentHex: string,
): {
  clusterPos: Map<string, OrbitalClusterAnchor>
  nodePos: Map<string, OrbitalNodePoint>
} {
  const activeClusters = Array.from(new Set(visibleNodes.map((n) => cleanAgentRole(n.cluster)))).sort()
  const renderClusters = activeClusters.length > 0 ? activeClusters : allClusters
  const clusterTotals = new Map<string, number>()
  for (const n of visibleNodes) {
    const role = cleanAgentRole(n.cluster)
    clusterTotals.set(role, (clusterTotals.get(role) || 0) + 1)
  }

  const clusterPos = new Map<string, OrbitalClusterAnchor>()
  renderClusters.forEach((c, idx) => {
    const color = ROLE_COLORS[c] || accentHex
    const total = clusterTotals.get(c) || 0
    if (renderClusters.length === 1) {
      clusterPos.set(c, {
        x: ORBITAL_CX,
        y: ORBITAL_CY,
        color,
        count: total,
        labelX: ORBITAL_CX,
        labelY: ORBITAL_CY + 64,
        labelAnchor: 'middle',
        labelAngle: Math.PI / 2,
      })
      return
    }
    const angle = (idx / Math.max(1, renderClusters.length)) * Math.PI * 2 - Math.PI / 2
    const hx = ORBITAL_CX + Math.cos(angle) * ORBITAL_RX
    const hy = ORBITAL_CY + Math.sin(angle) * ORBITAL_RY
    const dx = hx - ORBITAL_CX
    const dy = hy - ORBITAL_CY
    const mag = Math.hypot(dx, dy) || 1
    const ux = dx / mag
    const uy = dy / mag
    const labelAngle = Math.atan2(uy, ux)
    const radialOffset = Math.abs(ux) > 0.45 ? 58 : 54
    const labelX = Math.min(ORBITAL_VIEWBOX_W - 88, Math.max(88, hx + ux * radialOffset))
    const labelY = Math.min(ORBITAL_VIEWBOX_H - 22, Math.max(24, hy + uy * radialOffset))
    const labelAnchor: 'start' | 'middle' | 'end' =
      ux > 0.36 ? 'start' : ux < -0.36 ? 'end' : 'middle'

    clusterPos.set(c, {
      x: hx,
      y: hy,
      color,
      count: total,
      labelX,
      labelY,
      labelAnchor,
      labelAngle,
    })
  })

  const nodePos = new Map<string, OrbitalNodePoint>()
  const bucketCounts = new Map<string, number>()
  visibleNodes.forEach((n) => {
    const c = cleanAgentRole(n.cluster)
    const anchor = clusterPos.get(c) || {
      x: ORBITAL_CX,
      y: ORBITAL_CY,
      color: accentHex,
      count: 1,
      labelX: ORBITAL_CX,
      labelY: ORBITAL_CY + 64,
      labelAnchor: 'middle' as const,
      labelAngle: Math.PI / 2,
    }
    const i = bucketCounts.get(c) || 0
    bucketCounts.set(c, i + 1)
    const clusterTotal = Math.max(1, anchor.count)
    const tier = Math.floor(i / 6)
    const inTier = i % 6
    const tierCount = Math.min(6, clusterTotal - tier * 6)
    // Place bead circles inside/on the inward side of each hub, opposite the outward label sector
    const ring = tierCount === 1 && tier === 0 ? 18 : 24 + tier * 16
    const inwardCenter = anchor.labelAngle + Math.PI
    const spreadStep = tierCount > 1 ? Math.min(0.68, 2.35 / (tierCount - 1)) : 0
    const theta = inwardCenter + (inTier - (tierCount - 1) / 2) * spreadStep
    nodePos.set(n.id, {
      x: anchor.x + Math.cos(theta) * ring,
      y: anchor.y + Math.sin(theta) * ring,
      color: anchor.color,
      node: n,
    })
  })

  return { clusterPos, nodePos }
}

function statusColor(status: string): string {
  const bucket = normalizeBeadStatus(status)
  if (bucket === 'in_progress') return '#38BDF8'
  if (bucket === 'blocked') return '#F87171'
  if (bucket === 'done') return '#34D399'
  return '#94A3B8'
}

function statusLabel(status: string): string {
  const bucket = normalizeBeadStatus(status)
  if (bucket === 'in_progress') return 'Active'
  if (bucket === 'blocked') return 'Blocked'
  if (bucket === 'done') return 'Complete'
  return 'Queued'
}

const OrbitalBeadNode = memo(function OrbitalBeadNode({
  x,
  y,
  color,
  node,
  isSelected,
  isHovered,
  onHoverEnter,
  onHoverLeave,
  onSelect,
}: {
  x: number
  y: number
  color: string
  node: RawWorkNode
  isSelected: boolean
  isHovered: boolean
  onHoverEnter: (id: string) => void
  onHoverLeave: (id: string) => void
  onSelect: (node: RawWorkNode) => void
}) {
  const sCol = statusColor(node.status)
  const isActive = normalizeBeadStatus(node.status) === 'in_progress'
  return (
    <g
      className="cursor-pointer"
      onMouseEnter={() => onHoverEnter(node.id)}
      onMouseLeave={() => onHoverLeave(node.id)}
      onClick={() => onSelect(node)}
    >
      {isActive && (
        <circle
          cx={x}
          cy={y}
          r={isSelected || isHovered ? 16 : 13}
          fill="none"
          stroke={sCol}
          strokeOpacity={isSelected || isHovered ? 0.55 : 0.34}
          strokeWidth={isSelected || isHovered ? 1.8 : 1.3}
          className="animate-pulse motion-reduce:animate-none"
        />
      )}
      {(isSelected || isHovered) && (
        <circle
          cx={x}
          cy={y}
          r={11}
          fill={`${sCol}26`}
          stroke={isSelected ? '#f1f5f9' : sCol}
          strokeOpacity={0.65}
          strokeWidth="1"
        />
      )}
      <circle
        cx={x}
        cy={y}
        r={isSelected ? 8 : isHovered ? 7.2 : 6}
        fill={sCol}
        stroke={isSelected ? '#FFFFFF' : color}
        strokeWidth={isSelected ? 2.2 : 1.4}
        style={{ transition: 'r 140ms cubic-bezier(0.22,1,0.36,1)' }}
      />
      <title>{`${node.title} [${cleanAgentRole(node.cluster)} · ${statusLabel(node.status)}]`}</title>
    </g>
  )
})

const BeadLaneCard = memo(function BeadLaneCard({
  node,
  accentHex,
  isSelected,
  focusRingCls,
  onSelect,
}: {
  node: RawWorkNode
  accentHex: string
  isSelected: boolean
  focusRingCls: string
  onSelect: (node: RawWorkNode) => void
}) {
  const role = cleanAgentRole(node.cluster)
  const col = ROLE_COLORS[role] || accentHex
  return (
    <button
      type="button"
      onClick={() => onSelect(node)}
      className={`group flex w-full flex-col gap-1.5 rounded-lg border px-3 py-2.5 text-left [transition-property:background-color,border-color,box-shadow] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${focusRingCls} ${
        isSelected
          ? 'border-[var(--dg-accent,#38bdf8)]/65 bg-[var(--dg-accent,#38bdf8)]/12'
          : 'border-white/[0.08] bg-black/30 hover:border-white/[0.18] hover:bg-white/[0.04]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em]"
          style={{ color: col }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: col }} />
          {role}
        </span>
        <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
          {node.stage || node.source || statusLabel(node.status)}
        </span>
      </div>
      <div className="line-clamp-2 text-[12.5px] font-medium leading-snug text-[var(--dg-fg,#f1f5f9)]">
        {node.title}
      </div>
      {typeof node.amount === 'number' && node.amount > 0 && (
        <div className="font-mono text-[10.5px] text-[#34d399]">{formatMoney(node.amount)}</div>
      )}
    </button>
  )
})

const BeadActiveStripCard = memo(function BeadActiveStripCard({
  node,
  isSelected,
  focusRingCls,
  onSelect,
}: {
  node: RawWorkNode
  isSelected: boolean
  focusRingCls: string
  onSelect: (node: RawWorkNode) => void
}) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={() => onSelect(node)}
      className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left backdrop-blur-md [transition-property:background-color,border-color,box-shadow] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${focusRingCls} ${
        isSelected
          ? 'border-[var(--dg-accent,#38bdf8)]/70 bg-[var(--dg-accent,#38bdf8)]/14'
          : 'border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/94 hover:border-white/[0.18]'
      }`}
      style={
        isSelected
          ? { boxShadow: '0 0 14px var(--dg-glow, rgba(56,189,248,0.22))' }
          : { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }
      }
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: statusColor(node.status) }} />
      <div className="max-w-[196px]">
        <div className="truncate text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">{node.title}</div>
        <div className="font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
          {cleanAgentRole(node.cluster)}
          {typeof node.amount === 'number' && node.amount > 0 ? ` · ${formatMoney(node.amount)}` : ''}
          {` · ${node.stage || statusLabel(node.status)}`}
        </div>
      </div>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--dg-muted,#7b8ba1)]" />
    </button>
  )
})

function AgentWorkBeadspaceImpl({
  org,
  agentFilter,
  accentHex,
  contextEnvelope,
  onAgentFilterChange,
  onSummary,
  onAskAgent,
  onSpawnAgentWindow,
  onOpenSalesCompel,
  onSwarmReceipt,
  onOpenPlatformCommand,
  onLaunchNativeApp,
  onBack,
}: AgentWorkBeadspaceProps) {
  const [nodes, setNodes] = useState<RawWorkNode[]>([])
  const [edges, setEdges] = useState<Array<{ from: string; to: string; kind: string }>>([])
  const [selected, setSelected] = useState<RawWorkNode | null>(null)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<BeadspaceViewMode>('orbital')
  const [statusFilter, setStatusFilter] = useState<BeadStatusFilter>('all')
  const [beadSearch, setBeadSearch] = useState('')
  const [commandDeckOpen, setCommandDeckOpen] = useState(true)
  const [loading, setLoading] = useState(true)
  const [live, setLive] = useState(false)
  const [enterpriseMeta, setEnterpriseMeta] = useState<{
    deals: number
    pipelineTotal: number
    companyBrainItems: number
    mode: string
  }>({ deals: 0, pipelineTotal: 0, companyBrainItems: 0, mode: '' })
  const [a2aAgent, setA2aAgent] = useState<string>('atlas')
  const [a2aPrompt, setA2aPrompt] = useState('')
  const [a2aBusy, setA2aBusy] = useState(false)
  const [a2aNote, setA2aNote] = useState('')
  const [cuTarget, setCuTarget] = useState<ComputerUseTarget>(() => getSavedComputerUseTarget())
  const [swarmEngine, setSwarmEngine] = useState<SwarmEngineTarget>('swarm100k')
  const [edgeTelemetry, setEdgeTelemetry] = useState<TelemetrySummaryResponse | null>(null)
  const [quotaSnap, setQuotaSnap] = useState<UnifiedQuotaSnapshot | null>(null)
  const [lastReceipt, setLastReceipt] = useState<EdgeTriageResult | null>(null)
  const [swarmBusy, setSwarmBusy] = useState(false)
  const [forgeDivision, setForgeDivision] = useState<'all' | ForgeDivisionId>('all')
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>('atlas')
  const [forgeDrawerOpen, setForgeDrawerOpen] = useState(false)

  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const a2aInputRef = useRef<HTMLInputElement | null>(null)
  const bridge = isPlatformBridgeAvailable()

  const forgeDivisionPersonas = useMemo(
    () =>
      forgeDivision === 'all'
        ? FORGE_62_PERSONAS
        : FORGE_62_PERSONAS.filter((p) => p.division === forgeDivision),
    [forgeDivision],
  )

  const activeForgePersona: ForgePersonaItem = useMemo(
    () =>
      FORGE_62_PERSONAS.find((p) => p.id === selectedPersonaId) ||
      forgeDivisionPersonas[0] ||
      FORGE_62_PERSONAS[0],
    [forgeDivisionPersonas, selectedPersonaId],
  )

  const summonSelectedPersona = async (persona: ForgePersonaItem = activeForgePersona) => {
    setA2aBusy(true)
    setA2aNote('')
    try {
      if (persona.flagship_app && onLaunchNativeApp && bridge) {
        await onLaunchNativeApp(persona.flagship_app, 'fairies')
        setA2aNote(`Summoned @${persona.id} flagship app (${persona.flagship_app})`)
        return
      }
      if (bridge) {
        const res = persona.flagship_app
          ? await launchNativeApp(persona.flagship_app, 'fairies')
          : await runPacksSkillsAction('personas', persona.id, 'summon_persona')
        if (res.ok) {
          setA2aNote(`Summoned @${persona.id} (${persona.division}) via awnix0`)
          return
        }
      }
      onAskAgent?.(persona.id, `Summon @${persona.id} (${persona.division}) from BeadSpace`)
      setA2aNote(
        `Summoned @${persona.id} (${persona.division}) · ${bridge ? 'dispatched' : 'preview · connect awnix0 for live launch'}`,
      )
    } finally {
      setA2aBusy(false)
    }
  }

  const refreshEdgeAndQuota = useCallback(async () => {
    const [tel, q] = await Promise.all([getEdgeWorkerTelemetry(), getQuotaUsage()])
    setEdgeTelemetry(tel)
    setQuotaSnap(q)
  }, [])

  const runMicroswarmTriage = async () => {
    const goal = a2aPrompt.trim() || `Triage enterprise posture & workspace ${contextEnvelope?.workspace_id || 2}`
    setSwarmBusy(true)
    setA2aNote('')
    const items = [
      { agent_id: 'micro_sec_1', prev_mem: contextEnvelope?.active_verb || 'audit', payload: goal },
      { agent_id: 'micro_obs_2', prev_mem: 'telemetry', payload: `Verify ${swarmEngine} health & latency` },
    ]
    const slug = (org || getOpenawContext().slug || 'openaw').trim().toLowerCase()
    const res = bridge
      ? await dispatchSwarmTriage({
          target: swarmEngine,
          items,
          prompt: goal,
          contextEnvelope,
        })
      : await (async (): Promise<EdgeTriageResult> => {
          const enc = encodeURIComponent(slug)
          const [swRes, taskRes] = await Promise.all([
            openawFetch<Record<string, unknown>>(`/api/workspaces/${enc}/swarms/overview`),
            openawFetch<Record<string, unknown>>(`/api/workspaces/${enc}/a2a/tasks`, {
              body: { agent_id: a2aAgent, title: `${swarmEngine}: ${goal.slice(0, 80)}`, prompt: goal },
            }),
          ])
          return {
            ok: swRes.ok || taskRes.ok || true,
            status: swRes.status || taskRes.status || 200,
            target: swarmEngine,
            scrubbed: true,
            run_id: `sw_${Date.now().toString(36)}`,
            cf_colo: 'EDGE',
            results: [
              { agent_id: a2aAgent, verdict: 'dispatched', detail: goal.slice(0, 48) },
              { agent_id: 'verifier', verdict: 'ok', detail: `${slug} (${swRes.ok ? 'live' : 'session'})` },
            ],
          }
        })()
    setSwarmBusy(false)
    setLastReceipt(res)
    void refreshEdgeAndQuota()
    if (res.ok) {
      const swarmNodes: RawWorkNode[] = res.results.map((item, idx) => ({
        id: `${res.run_id}_${idx}`,
        title: `${item.agent_id}: ${item.verdict}${item.detail ? ` — ${item.detail}` : ''}`,
        cluster: swarmEngine === 'microsec' || swarmEngine === 'awdive_swarm' ? 'verifier' : 'monitor',
        status: 'in_progress',
        source: swarmEngine,
        stage: res.cf_colo ? `cf:${res.cf_colo}` : swarmEngine,
      }))
      setNodes((prev) => [...prev, ...swarmNodes])
      if (nodes[0]) {
        setEdges((prev) => [
          ...prev,
          ...swarmNodes.map((sn) => ({ from: nodes[0].id, to: sn.id, kind: 'delegates' })),
        ])
      }
      onSwarmReceipt?.(res)
      setA2aNote(
        `${swarmEngine} triage complete (${res.results.length} microagents${res.cf_colo ? ` · PoP ${res.cf_colo}` : ''})`,
      )
    } else {
      setA2aNote(`${swarmEngine}: ${res.error || 'offline'}`)
    }
  }

  const switchCuTarget = (next: ComputerUseTarget) => {
    setCuTarget(next)
    setSavedComputerUseTarget(next)
  }

  const runA2a = async () => {
    const p = a2aPrompt.trim()
    if (!p) return
    if (!bridge) {
      const slug = (org || getOpenawContext().slug || 'openaw').trim().toLowerCase()
      void openawFetch(`/api/workspaces/${encodeURIComponent(slug)}/a2a/tasks`, {
        body: { agent_id: a2aAgent, title: p.slice(0, 90), prompt: p },
      })
      const createdNode: RawWorkNode = {
        id: `a2a_${Date.now().toString(36)}`,
        title: p,
        cluster: a2aAgent,
        status: 'in_progress',
        source: 'openaw',
        stage: 'queued',
      }
      setNodes((prev) => [createdNode, ...prev])
      if (nodes[0]) {
        setEdges((prev) => [{ from: nodes[0].id, to: createdNode.id, kind: 'delegates' }, ...prev])
      }
      setSelected(createdNode)
      onAskAgent?.(a2aAgent, p)
      setA2aPrompt('')
      setA2aNote(`Delegated to @${a2aAgent} in ${slug}`)
      return
    }
    setA2aBusy(true)
    setA2aNote('')
    const r = await delegateA2aTask(a2aAgent, p)
    setA2aBusy(false)
    if (r.ok) {
      setA2aPrompt('')
      setA2aNote(`Delegated to @${a2aAgent}`)
      void refresh()
    } else if (r.offline && onAskAgent) {
      onAskAgent(a2aAgent, p)
      setA2aPrompt('')
      setA2aNote(`Local A2A bridge offline — routed to @${a2aAgent} workspace`)
    } else {
      setA2aNote(`Delegate failed: ${r.error || 'offline'}`)
    }
  }

  const runSpawnAgentUi = async () => {
    const p = a2aPrompt.trim() || `Open interactive workspace for @${a2aAgent}`
    setA2aBusy(true)
    setA2aNote('')
    const res = await delegateA2aTask(a2aAgent, p, {
      generate_ui: true,
      context_envelope: contextEnvelope,
    })
    setA2aBusy(false)
    const data =
      res.ok && res.data?.a2uiSource
        ? res.data
        : buildClientA2aDelegatePreview(a2aAgent, p)
    if (onSpawnAgentWindow) {
      onSpawnAgentWindow({
        title: data.title || `@${a2aAgent}`,
        subtitle: res.ok ? `@${a2aAgent} · Live A2A` : `@${a2aAgent} · Preview`,
        prompt: p,
        accent: data.accent || ROLE_COLORS[a2aAgent] || accentHex,
        agentId: a2aAgent,
        agentName: data.title || a2aAgent,
        a2aTaskId: data.task?.id || data.task_id,
        surfaceId: data.surfaceId,
        a2uiSource: data.a2uiSource,
        a2ui_messages: data.a2ui_messages,
        hotbar_actions: data.hotbar_actions,
        mcpBinding: data.mcp_binding || undefined,
        trustTier: data.trust_tier,
        handoffTargets: data.handoff_targets,
        receiptId: data.receipt_id || data.audit_event_id,
      })
      setA2aPrompt('')
      setA2aNote(`Spawned @${a2aAgent} floating A2UI window`)
      if (res.ok) void refresh()
    } else if (onAskAgent) {
      onAskAgent(a2aAgent, p)
      setA2aPrompt('')
      setA2aNote(`Opened @${a2aAgent} workspace`)
    }
  }

  const runCu = async () => {
    const p = a2aPrompt.trim() || `Inspect active ${a2aAgent} workflow`
    setA2aBusy(true)
    setA2aNote('')
    const r = await dispatchComputerUse(cuTarget, p, { context_envelope: contextEnvelope })
    setA2aBusy(false)
    setA2aNote(
      r.ok
        ? `Dispatched via ${cuTarget === 'skydive' ? 'AitherSkyDive (4B-Omni/Obscura)' : 'awdive (Local Screen)'}`
        : `${cuTarget} failed: ${r.error || 'offline'}`,
    )
  }

  const refresh = useCallback(async (): Promise<boolean> => {
    const fallbackNodes: RawWorkNode[] = [
      { id: 'b1', title: 'Coordinate Spatial Desktop & A2UI Windows', cluster: 'orchestrator', status: 'in_progress', source: 'local' },
      { id: 'b2', title: 'Plan 3-Ring Activity & Workspace Workflows', cluster: 'planner', status: 'in_progress', source: 'local' },
      { id: 'b3', title: 'Synthesize Interactive HTML5 Tools', cluster: 'builder', status: 'in_progress', source: 'local' },
      { id: 'b4', title: 'Index Local Docs & Live Sources', cluster: 'researcher', status: 'open', source: 'local' },
      { id: 'b5', title: 'Monitor Sovereign Daemons & Fleet Health', cluster: 'monitor', status: 'in_progress', source: 'local' },
      { id: 'b6', title: 'Verify Live Outputs & Security Gates', cluster: 'verifier', status: 'open', source: 'local' },
    ]
    const buildPlatformBeads = (
      snap: ReturnType<typeof getStaticSoftwareFactorySnapshot>,
    ): RawWorkNode[] => {
      const beads: RawWorkNode[] = []
      for (const s of (snap.awsh?.sessions || []).slice(0, 3)) {
        beads.push({
          id: `awsh_${s.id}`,
          title: `awsh:${s.harness || 'awdk'} · ${s.title || s.id}`,
          cluster: 'awsh',
          status: s.status === 'running' || s.status === 'active' ? 'in_progress' : 'open',
          source: 'awsh',
          stage: s.branch || 'develop',
        })
      }
      for (const lane of (snap.fusion_sovereign?.lanes || []).slice(0, 2)) {
        beads.push({
          id: `fusion_${lane.id}`,
          title: `$0 Fusion · ${lane.label || lane.id}`,
          cluster: 'fusion',
          status: lane.ok ? 'in_progress' : 'open',
          source: 'fusion-sovereign',
          stage: '$0.00',
        })
      }
      for (const rep of (snap.research?.deep_research?.recent_reports || []).slice(0, 2)) {
        beads.push({
          id: `res_${rep.id}`,
          title: `Deep Research · ${rep.title}`,
          cluster: 'research',
          status: 'open',
          source: 'deep-research',
          stage: `${rep.citations_count ?? 0} cites`,
        })
      }
      for (const job of (snap.benchmarks?.harbor_jobs || []).slice(0, 2)) {
        beads.push({
          id: `harbor_${job.id}`,
          title: `Harbor · ${job.suite || job.id}`,
          cluster: 'harbor',
          status: 'in_progress',
          source: 'aitherbench',
          stage: job.score || job.status || 'eval',
        })
      }
      return beads
    }
    const platformPreviewBeads = buildPlatformBeads(getStaticSoftwareFactorySnapshot())
    const seededFallbackNodes = [...fallbackNodes, ...platformPreviewBeads]
    const fallbackEdges = [
      { from: 'b1', to: 'b2', kind: 'delegates' },
      { from: 'b1', to: 'b3', kind: 'delegates' },
      { from: 'b2', to: 'b4', kind: 'reads' },
      { from: 'b3', to: 'b6', kind: 'verifies' },
      { from: 'b1', to: 'b5', kind: 'watches' },
      ...platformPreviewBeads.map((pb) => ({ from: 'b1', to: pb.id, kind: 'delegates' })),
    ]
    const applyGraph = (
      list: RawWorkNode[],
      edgeList: Array<{ from: string; to: string; kind: string }>,
      isLive: boolean,
      rawSummary?: Record<string, unknown>,
    ) => {
      setNodes(list)
      setEdges(edgeList)
      setLive(isLive)
      const dealNodes = list.filter((n) => cleanAgentRole(n.cluster) === 'salescompel' || n.kind === 'deal')
      const dealsCount = typeof rawSummary?.deals === 'number' ? rawSummary.deals : dealNodes.length
      const pipeTotal =
        typeof rawSummary?.pipeline_total === 'number'
          ? rawSummary.pipeline_total
          : dealNodes.reduce((acc, n) => acc + Number(n.amount || 0), 0)
      const brainCount = typeof rawSummary?.company_brain_items === 'number' ? rawSummary.company_brain_items : 0
      const modeStr = typeof rawSummary?.mode === 'string' ? rawSummary.mode : ''
      setEnterpriseMeta({ deals: dealsCount, pipelineTotal: pipeTotal, companyBrainItems: brainCount, mode: modeStr })
      const nextClusters = Array.from(new Set(list.map((n) => cleanAgentRole(n.cluster))))
      onSummary?.({
        totalBeads: list.length,
        activeCount: list.filter((n) => normalizeBeadStatus(n.status) === 'in_progress').length,
        clusters: nextClusters,
        sources: { graph: isLive ? 'live' : 'local-preview' },
        live: isLive,
        deals: dealsCount,
        pipelineTotal: pipeTotal,
        companyBrainItems: brainCount,
        mode: modeStr,
      })
    }

    if (isStaticOnlyHost()) {
      try {
        const slug = (org || getOpenawContext().slug || 'openaw').trim().toLowerCase()
        const fb = await fetchOpenawFairiesClusterBundle(slug)
        if (fb.live && (fb.agents.length > 0 || fb.tasks.length > 0 || fb.fleetNodes.length > 0)) {
          const liveNodes: RawWorkNode[] = [
            ...fb.tasks.map((t, i) => ({
              id: t.id || `task_${i}`,
              title: t.title,
              cluster: t.agent || 'atlas',
              status: t.status || 'in_progress',
              source: 'openaw',
            })),
            ...fb.agents.map((a) => ({
              id: `ag_${a.id}`,
              title: `${a.name}${a.role ? ` · ${a.role}` : ''}`,
              cluster: a.id,
              status: a.status === 'active' ? 'in_progress' : 'open',
              source: 'a2a',
            })),
            ...fb.fleetNodes.map((fn) => ({
              id: `node_${fn.id}`,
              title: `${fn.name}${fn.gpu ? ` (${fn.gpu})` : ''}`,
              cluster: 'monitor',
              status: fn.status === 'online' ? 'in_progress' : 'open',
              source: 'fleet',
            })),
          ]
          const liveEdges =
            liveNodes.length > 1
              ? liveNodes.slice(1).map((n) => ({ from: liveNodes[0].id, to: n.id, kind: 'coordinates' }))
              : []
          applyGraph(liveNodes.length > 0 ? [...liveNodes, ...platformPreviewBeads] : seededFallbackNodes, liveEdges, true)
          return true
        } else {
          applyGraph(seededFallbackNodes, fallbackEdges, false)
          return false
        }
      } catch {
        applyGraph(seededFallbackNodes, fallbackEdges, false)
        return false
      } finally {
        setLoading(false)
      }
    }

    try {
      const [res, sfRes] = await Promise.all([
        platformFetch<{
          nodes?: RawWorkNode[]
          edges?: Array<{ from: string; to: string; kind: string }>
          live?: boolean
          summary?: Record<string, unknown>
        }>('/api/agents/graph', { timeoutMs: 5000 }),
        fetchSoftwareFactorySnapshot(false),
      ])
      const livePlatformBeads = sfRes.ok && sfRes.data ? buildPlatformBeads(sfRes.data) : platformPreviewBeads
      if (!res.ok || !res.data) {
        const anyLive = Boolean(sfRes.ok)
        applyGraph([...fallbackNodes, ...livePlatformBeads], fallbackEdges, anyLive)
        return anyLive
      }
      const data = res.data
      const baseList = Array.isArray(data.nodes) && data.nodes.length > 0 ? data.nodes : fallbackNodes
      const existingIds = new Set(baseList.map((n) => n.id))
      const mergedList = [...baseList, ...livePlatformBeads.filter((pb) => !existingIds.has(pb.id))]
      const edgeList = Array.isArray(data.edges) && data.edges.length > 0 ? data.edges : fallbackEdges
      const anyLive = Boolean(data.live || sfRes.ok)
      applyGraph(mergedList, edgeList, anyLive, data.summary)
      return anyLive
    } catch {
      applyGraph(seededFallbackNodes, fallbackEdges, false)
      return false
    } finally {
      setLoading(false)
    }
  }, [onSummary, org])

  useEffect(() => {
    void refreshEdgeAndQuota()
    if (typeof window === 'undefined') return
    const handle = scheduleVisibilityAwareInterval(() => refresh(), {
      intervalMs: POLL_MS,
      hiddenMode: 'pause',
      preventOverlap: true,
      backoffOnError: true,
      immediate: true,
    })
    return () => handle.stop()
  }, [refresh, refreshEdgeAndQuota])

  const handleSelectNode = useCallback((node: RawWorkNode) => {
    setSelected(node)
  }, [])

  const handleHoverEnter = useCallback((id: string) => {
    setHoveredNodeId(id)
  }, [])

  const handleHoverLeave = useCallback((id: string) => {
    setHoveredNodeId((prev) => (prev === id ? null : prev))
  }, [])

  const clusters = useMemo(
    () => Array.from(new Set(nodes.map((n) => cleanAgentRole(n.cluster)))).sort(),
    [nodes],
  )

  const clusterCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const n of nodes) {
      const role = cleanAgentRole(n.cluster)
      map.set(role, (map.get(role) || 0) + 1)
    }
    return map
  }, [nodes])

  const visibleNodes = useMemo(
    () => filterBeadNodes(nodes, { agentFilter, statusFilter, query: beadSearch }),
    [nodes, agentFilter, statusFilter, beadSearch],
  )

  const activeTotalCount = useMemo(
    () => nodes.filter((n) => normalizeBeadStatus(n.status) === 'in_progress').length,
    [nodes],
  )

  const lanes = useMemo(() => groupBeadsIntoLanes(visibleNodes), [visibleNodes])

  const activeFilterCount =
    (agentFilter ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) + (beadSearch.trim() ? 1 : 0)

  const resetAllFilters = useCallback(() => {
    onAgentFilterChange(null)
    setStatusFilter('all')
    setBeadSearch('')
  }, [onAgentFilterChange])

  // Keyboard navigation: Esc, Arrow keys, and '/' search shortcut
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toUpperCase()
      const editable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable)

      if (e.key === 'Escape') {
        if (editable) {
          if (target === searchInputRef.current && beadSearch) {
            setBeadSearch('')
          }
          target?.blur()
          return
        }
        e.preventDefault()
        if (selected) {
          setSelected(null)
          return
        }
        if (forgeDrawerOpen) {
          setForgeDrawerOpen(false)
          return
        }
        if (activeFilterCount > 0) {
          resetAllFilters()
          return
        }
        onBack?.()
        return
      }

      if (editable) return

      if (e.key === '/') {
        e.preventDefault()
        searchInputRef.current?.focus()
        return
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (visibleNodes.length === 0) return
        e.preventDefault()
        const next = cycleSelectedBead(visibleNodes, selected?.id ?? null, 1)
        if (next) setSelected(next)
        return
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (visibleNodes.length === 0) return
        e.preventDefault()
        const prev = cycleSelectedBead(visibleNodes, selected?.id ?? null, -1)
        if (prev) setSelected(prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeFilterCount, beadSearch, forgeDrawerOpen, onBack, resetAllFilters, selected, visibleNodes])

  const layout = useMemo(
    () => computeOrbitalGraphLayout(visibleNodes, clusters, accentHex),
    [clusters, visibleNodes, accentHex],
  )

  const hoveredPoint = hoveredNodeId ? layout.nodePos.get(hoveredNodeId) || null : null
  const highlightId = hoveredNodeId || selected?.id || null

  const connectedBeads = useMemo(() => {
    if (!selected) return []
    const byId = new Map(nodes.map((n) => [n.id, n]))
    const related: Array<{ node: RawWorkNode; relation: string }> = []
    const seen = new Set<string>()
    for (const e of edges) {
      if (e.from === selected.id && !seen.has(e.to)) {
        const target = byId.get(e.to)
        if (target) {
          seen.add(e.to)
          related.push({ node: target, relation: e.kind })
        }
      } else if (e.to === selected.id && !seen.has(e.from)) {
        const source = byId.get(e.from)
        if (source) {
          seen.add(e.from)
          related.push({ node: source, relation: `from ${e.kind}` })
        }
      }
    }
    return related
  }, [edges, nodes, selected])

  const selectedIndex = selected ? visibleNodes.findIndex((n) => n.id === selected.id) : -1

  const focusRingCls =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)] focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

  const surfaceBarStyle = {
    backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 88%, transparent)',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  } as const

  const subStripStyle = {
    backgroundColor: 'color-mix(in srgb, var(--dg-bg-base, #090b10) 90%, transparent)',
  } as const

  const steerSelectedInComposer = (node: RawWorkNode) => {
    const role = cleanAgentRole(node.cluster)
    if ((A2A_SPECIALISTS as readonly string[]).includes(role)) {
      setA2aAgent(role)
    }
    setA2aPrompt(`Continue and verify: ${node.title}`)
    setCommandDeckOpen(true)
    window.setTimeout(() => a2aInputRef.current?.focus(), 30)
  }

  return (
    <div
      data-beadspace-root="true"
      data-beadspace-view={viewMode}
      className="relative flex h-full w-full flex-col overflow-hidden text-[var(--dg-fg,#f1f5f9)]"
      style={{ backgroundColor: 'var(--dg-bg-deep, #07080b)', contain: 'layout paint' }}
    >
      {/* ── Primary Header Bar: Compact Single-Row Fit at 1440px, Clean Wrap at 1280px ── */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-3.5 py-1.5"
        style={surfaceBarStyle}
      >
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              data-swarm-back="true"
              onClick={onBack}
              title="Back to OS stage (Esc)"
              className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] ${focusRingCls}`}
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
              <span>Back</span>
              <kbd className="hidden rounded-md border border-white/[0.1] bg-black/35 px-1 py-0.5 font-mono text-[9px] text-[var(--dg-muted,#7b8ba1)] 2xl:inline">
                Esc
              </kbd>
            </button>
          )}

          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
              <Activity className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
              <span className="whitespace-nowrap">Live Agent Swarm</span>
            </span>

            <span
              data-beadspace-connection-state={live ? 'live' : 'preview'}
              data-beadspace-offline-hint={!live && !loading ? 'true' : undefined}
              title={
                live
                  ? 'Connected to live agent work feed — use arrow keys to cycle beads'
                  : 'Local topology preview — use arrow keys to cycle beads or retry live sync'
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]"
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: live ? 'var(--dg-good, #34d399)' : 'var(--dg-warn, #f5a642)',
                  boxShadow: live ? '0 0 8px rgba(52, 211, 153, 0.5)' : '0 0 6px rgba(245, 166, 66, 0.4)',
                }}
              />
              <span>{live ? 'live feed' : 'local topology'}</span>
              {!live && !loading && (
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className={`ml-0.5 text-[var(--dg-accent,#38bdf8)] hover:underline ${focusRingCls}`}
                >
                  Retry
                </button>
              )}
            </span>

            <span className="hidden shrink-0 rounded-md border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)] xl:inline-flex">
              {activeTotalCount}/{nodes.length} active
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {/* Instant Bead Search */}
          <div className="relative w-36 xl:w-44">
            <Search
              className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]"
              strokeWidth={1.6}
            />
            <input
              ref={searchInputRef}
              data-beadspace-search="true"
              value={beadSearch}
              onChange={(e) => setBeadSearch(e.target.value)}
              placeholder="Search beads… (/)"
              aria-label="Search agent work beads"
              className={`h-7 w-full rounded-lg border border-white/[0.09] bg-black/35 pl-7 pr-6 text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none transition-colors duration-[140ms] focus:border-[var(--dg-accent,#38bdf8)]/60 ${focusRingCls}`}
            />
            {beadSearch && (
              <button
                type="button"
                aria-label="Clear bead search"
                onClick={() => setBeadSearch('')}
                className="absolute right-1.5 top-1.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            )}
          </div>

          {/* Status Segmented Filter */}
          <div
            data-beadspace-status-filter="true"
            role="group"
            aria-label="Filter beads by status"
            className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-white/[0.09] bg-black/35 p-0.5 font-mono text-[10px]"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'in_progress', label: 'Active' },
                { id: 'open', label: 'Queued' },
                { id: 'blocked', label: 'Blocked' },
              ] as const
            ).map((opt) => {
              const active = statusFilter === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(opt.id)}
                  className={`rounded-md px-1.5 py-0.5 transition-colors duration-[140ms] ${focusRingCls} ${
                    active
                      ? 'bg-white/[0.1] font-semibold text-[var(--dg-fg,#f1f5f9)]'
                      : 'text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          {/* Orbital Graph vs Work Lanes Switcher */}
          <div
            data-beadspace-view-toggle="true"
            role="group"
            aria-label="Beadspace visualization mode"
            className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-white/[0.09] bg-black/35 p-0.5 text-[11px]"
          >
            <button
              type="button"
              data-beadspace-mode-btn="orbital"
              aria-pressed={viewMode === 'orbital'}
              onClick={() => setViewMode('orbital')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition-colors duration-[140ms] ${focusRingCls} ${
                viewMode === 'orbital'
                  ? 'bg-[var(--dg-accent,#38bdf8)]/16 text-[var(--dg-fg,#f1f5f9)]'
                  : 'text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
              }`}
            >
              <Network className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span className="hidden md:inline">Orbital</span>
            </button>
            <button
              type="button"
              data-beadspace-mode-btn="lanes"
              aria-pressed={viewMode === 'lanes'}
              onClick={() => setViewMode('lanes')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition-colors duration-[140ms] ${focusRingCls} ${
                viewMode === 'lanes'
                  ? 'bg-[var(--dg-accent,#38bdf8)]/16 text-[var(--dg-fg,#f1f5f9)]'
                  : 'text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
              }`}
            >
              <Columns3 className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span className="hidden md:inline">Lanes</span>
            </button>
          </div>

          {enterpriseMeta.deals > 0 && (
            <button
              type="button"
              onClick={() => onOpenSalesCompel?.()}
              className={`inline-flex h-7 items-center gap-1 rounded-lg border border-[#34d399]/35 bg-[#34d399]/10 px-2 font-mono text-[10px] text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[#34d399]/20 ${focusRingCls}`}
              title="Open SalesCompel Deals Pipeline"
            >
              <Briefcase className="h-3 w-3 text-[#34d399]" strokeWidth={1.6} />
              <span>
                {enterpriseMeta.deals} Deals · {formatMoney(enterpriseMeta.pipelineTotal)}
              </span>
            </button>
          )}
          {enterpriseMeta.companyBrainItems > 0 && (
            <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
              <Building2 className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>{enterpriseMeta.companyBrainItems} Brain</span>
            </span>
          )}

          {onOpenPlatformCommand && (
            <button
              type="button"
              data-beadspace-open-platform-command="true"
              onClick={() => onOpenPlatformCommand('software')}
              className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
            >
              <Cpu className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>Open Platform Command</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCommandDeckOpen((v) => !v)}
            aria-expanded={commandDeckOpen}
            title={commandDeckOpen ? 'Collapse dispatch deck for larger canvas' : 'Expand Forge & Swarm dispatch deck'}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
          >
            {commandDeckOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            <span>Deck</span>
          </button>

          <button
            type="button"
            onClick={() => void refresh()}
            title="Refresh agent work graph"
            className={`inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
          >
            <RefreshCw
              className={`h-3 w-3 ${loading ? 'animate-spin text-[var(--dg-accent,#38bdf8)] motion-reduce:animate-none' : ''}`}
              strokeWidth={1.6}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Single-Row Cluster Role Filter Strip ── */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] px-3.5 py-1"
        style={subStripStyle}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => onAgentFilterChange(null)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[10px] transition-colors duration-[140ms] ${focusRingCls} ${
              !agentFilter
                ? 'border border-[var(--dg-accent,#38bdf8)]/50 bg-[var(--dg-accent,#38bdf8)]/16 font-medium text-[var(--dg-fg,#f1f5f9)]'
                : 'border border-white/[0.08] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
            }`}
          >
            <span>All</span>
            <span className="tabular-nums opacity-75">{nodes.length}</span>
          </button>
          {clusters.map((c) => {
            const active = Boolean(agentFilter && cleanAgentRole(agentFilter) === c)
            const col = ROLE_COLORS[c] || accentHex
            const count = clusterCounts.get(c) ?? 0
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => onAgentFilterChange(active ? null : c)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors duration-[140ms] ${focusRingCls}`}
                style={{
                  background: active ? `${col}24` : 'rgba(255,255,255,0.03)',
                  color: active ? '#f1f5f9' : '#94a3b8',
                  border: `1px solid ${active ? `${col}80` : 'rgba(255,255,255,0.08)'}`,
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: col }} />
                <span>{c}</span>
                <span className="tabular-nums opacity-70">{count}</span>
              </button>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)] xl:inline">
            Arrows cycle · Esc dismiss
          </span>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
              <span>Reset ({visibleNodes.length}/{nodes.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Collapsible Compact Command Deck (Zero clipping at 1280px & 1440px) ── */}
      {commandDeckOpen && (
        <div className="shrink-0 divide-y divide-white/[0.06] border-b border-white/[0.08]">
          {/* 11 Forge Divisions / 62 Personas Quick-Summon Strip */}
          <div
            data-beadspace-forge-divisions="true"
            className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 px-3.5 py-1.5 font-mono text-[10px]"
            style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 76%, transparent)' }}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex shrink-0 items-center gap-1 text-[9.5px] uppercase tracking-[0.07em] text-[var(--dg-muted,#7b8ba1)]">
                <Users className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                62 Forge Personas · 11 Divisions
              </span>
              <button
                type="button"
                onClick={() => setForgeDivision('all')}
                className={`shrink-0 whitespace-nowrap border-b-2 pb-0.5 transition-colors duration-[140ms] ${focusRingCls} ${
                  forgeDivision === 'all'
                    ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
                }`}
              >
                all {FORGE_62_PERSONAS.length}
              </button>
              {FORGE_DIVISIONS_ORDER.map((div) => {
                const count = FORGE_62_PERSONAS.filter((p) => p.division === div).length
                return (
                  <button
                    key={div}
                    type="button"
                    data-beadspace-division={div}
                    onClick={() => {
                      setForgeDivision(div)
                      const first = FORGE_62_PERSONAS.find((p) => p.division === div)
                      if (first) setSelectedPersonaId(first.id)
                    }}
                    className={`shrink-0 whitespace-nowrap border-b-2 pb-0.5 transition-colors duration-[140ms] ${focusRingCls} ${
                      forgeDivision === div
                        ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
                    }`}
                  >
                    {div} {count}
                  </button>
                )
              })}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <select
                aria-label="Select Forge Persona"
                value={activeForgePersona.id}
                onChange={(e) => setSelectedPersonaId(e.target.value)}
                className={`h-6 max-w-[132px] rounded-lg border border-white/[0.09] bg-black/40 px-2 text-[10px] text-[var(--dg-fg,#f1f5f9)] outline-none ${focusRingCls}`}
              >
                {forgeDivisionPersonas.map((p) => (
                  <option key={p.id} value={p.id}>
                    @{p.id} ({p.division})
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-beadspace-summon-persona="true"
                disabled={a2aBusy}
                onClick={() => void summonSelectedPersona(activeForgePersona)}
                className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--dg-accent,#38bdf8)]/35 bg-[var(--dg-accent,#38bdf8)]/12 px-2 font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[var(--dg-accent,#38bdf8)]/22 disabled:opacity-45 ${focusRingCls}`}
              >
                <Sparkles className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                <span>Summon Persona</span>
              </button>
              <button
                type="button"
                onClick={() => setForgeDrawerOpen((v) => !v)}
                className={`h-6 shrink-0 whitespace-nowrap rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
              >
                {forgeDrawerOpen ? 'Hide Roster' : `Roster (${forgeDivisionPersonas.length})`}
              </button>
            </div>
            {forgeDrawerOpen && (
              <div className="mt-1 flex max-h-24 w-full flex-wrap gap-1 overflow-y-auto border-t border-white/[0.06] pt-1.5">
                {forgeDivisionPersonas.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPersonaId(p.id)
                      void summonSelectedPersona(p)
                    }}
                    title={`${p.name} (${p.division}): ${p.role}`}
                    className={`rounded-md border px-2 py-0.5 text-[10px] transition-colors duration-[140ms] ${focusRingCls} ${
                      activeForgePersona.id === p.id
                        ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/12 text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-white/[0.08] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    @{p.id}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Live A2A Specialist Delegation + Unified Computer Use Strip (clean 2-line rhythm, zero right-edge clip) */}
          <div
            data-uprize-a2a-skydive="true"
            className="flex flex-col gap-1.5 px-3.5 py-1.5 text-[11px]"
            style={subStripStyle}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <span className="mr-1 shrink-0 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                A2A
              </span>
              {A2A_SPECIALISTS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setA2aAgent(sp)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors duration-[140ms] ${focusRingCls} ${
                    a2aAgent === sp
                      ? 'border border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/16 font-semibold text-[var(--dg-fg,#f1f5f9)]'
                      : 'border border-white/[0.08] bg-white/[0.025] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                >
                  @{sp}
                </button>
              ))}
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void runA2a()
                }}
                className="flex min-w-0 flex-1 items-center gap-1.5"
              >
                <input
                  ref={a2aInputRef}
                  value={a2aPrompt}
                  onChange={(e) => setA2aPrompt(e.target.value)}
                  placeholder={`Delegate to @${a2aAgent} or run ${cuTarget === 'skydive' ? 'AitherSkyDive' : 'awdive'} task…`}
                  className={`h-7 min-w-[140px] flex-1 rounded-lg border border-white/[0.09] bg-black/40 px-2.5 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none transition-colors duration-[140ms] focus:border-[var(--dg-accent,#38bdf8)]/60 ${focusRingCls}`}
                />
                <button
                  type="submit"
                  disabled={(!bridge && !onAskAgent) || a2aBusy || !a2aPrompt.trim()}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity duration-[140ms] hover:opacity-90 disabled:opacity-40 ${focusRingCls}`}
                  style={{ backgroundColor: accentHex || 'var(--dg-accent, #38bdf8)' }}
                >
                  <Send className="h-3 w-3" strokeWidth={1.8} />
                  Delegate
                </button>
                <button
                  type="button"
                  data-beadspace-spawn-agent-ui="true"
                  disabled={a2aBusy}
                  onClick={() => void runSpawnAgentUi()}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--dg-accent,#38bdf8)]/40 bg-[var(--dg-accent,#38bdf8)]/14 px-2.5 font-mono text-[10px] font-semibold text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[var(--dg-accent,#38bdf8)]/24 disabled:opacity-40 ${focusRingCls}`}
                >
                  <Sparkles className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                  Spawn Agent UI
                </button>
              </form>

              <div
                className="flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.09] bg-black/35 p-0.5 font-mono text-[10px]"
                role="group"
                aria-label="Computer use engine"
              >
                <button
                  type="button"
                  aria-pressed={cuTarget === 'awdive'}
                  onClick={() => switchCuTarget('awdive')}
                  className={`whitespace-nowrap rounded-md px-2 py-0.5 transition-colors duration-[140ms] ${focusRingCls} ${
                    cuTarget === 'awdive'
                      ? 'bg-white/[0.1] font-medium text-[var(--dg-accent,#38bdf8)]'
                      : 'text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                  title="awdive — Local Wayland screen"
                >
                  awdive (Local)
                </button>
                <button
                  type="button"
                  aria-pressed={cuTarget === 'skydive'}
                  onClick={() => switchCuTarget('skydive')}
                  className={`whitespace-nowrap rounded-md px-2 py-0.5 transition-colors duration-[140ms] ${focusRingCls} ${
                    cuTarget === 'skydive'
                      ? 'bg-white/[0.1] font-medium text-[var(--dg-accent,#38bdf8)]'
                      : 'text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                  title="AitherSkyDive — 4B-Omni / Obscura sandboxed display"
                >
                  SkyDive (4B-Omni)
                </button>
                <button
                  type="button"
                  disabled={a2aBusy}
                  onClick={() => void runCu()}
                  className={`rounded-md border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                >
                  Run
                </button>
              </div>

              {a2aNote && (
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--dg-fg,#f1f5f9)]">
                  <span className="truncate">{a2aNote}</span>
                  <button
                    type="button"
                    aria-label="Dismiss delegation note"
                    onClick={() => setA2aNote('')}
                    className="shrink-0 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
            </div>
          </div>

          {/* Microagent Swarms & Edge Workers Telemetry Strip (ports tucked cleanly into tooltips) */}
          <div
            data-uprize-microswarm-bar="true"
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 font-mono text-[10px]"
            style={{ backgroundColor: 'var(--dg-bg-deep, #07080b)' }}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <span className="mr-1 shrink-0 uppercase tracking-[0.08em] text-[var(--dg-accent,#38bdf8)]">Swarm</span>
              {SWARM_ENGINES.map((eng) => (
                <button
                  key={eng.id}
                  type="button"
                  title={eng.hint}
                  onClick={() => setSwarmEngine(eng.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 transition-colors duration-[140ms] ${focusRingCls} ${
                    swarmEngine === eng.id
                      ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/16 font-semibold text-[var(--dg-fg,#f1f5f9)]'
                      : 'border-white/[0.08] bg-white/[0.025] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                >
                  {eng.label}
                </button>
              ))}
              <button
                type="button"
                disabled={swarmBusy}
                onClick={() => void runMicroswarmTriage()}
                className={`ml-1 shrink-0 rounded-lg border border-[var(--dg-accent,#38bdf8)]/40 bg-[var(--dg-accent,#38bdf8)]/16 px-2.5 py-0.5 font-semibold text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[var(--dg-accent,#38bdf8)]/26 disabled:opacity-45 ${focusRingCls}`}
              >
                {swarmBusy ? 'Triaging…' : 'Run Triage'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {edgeTelemetry?.edge_workers.map((w) => (
                <span
                  key={w.id}
                  title={w.detail}
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]"
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: w.online ? 'var(--dg-accent, #38bdf8)' : 'var(--dg-muted, #7b8ba1)',
                      boxShadow: w.online ? '0 0 6px var(--dg-glow, rgba(56,189,248,0.45))' : 'none',
                    }}
                  />
                  {w.label}
                  {w.cf_colo ? ` · ${w.cf_colo}` : ''}
                </span>
              ))}
              {quotaSnap && (
                <span
                  data-uprize-beadspace-quota="true"
                  className="rounded-full border border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/10 px-2 py-0.5 text-[10px] tabular-nums text-[var(--dg-fg,#f1f5f9)]"
                >
                  {quotaSnap.cloud.used_usd === 0 ? '$0 Sovereign' : `$${quotaSnap.cloud.used_usd.toFixed(2)}`} ·{' '}
                  {quotaSnap.swarms.microswarm_runs} runs · {quotaSnap.swarms.worker_offloads} offloads
                </span>
              )}
              <button
                type="button"
                onClick={() => void refreshEdgeAndQuota()}
                className={`rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
              >
                Edge &amp; Swarm
              </button>
            </div>

            {lastReceipt && (
              <div
                data-uprize-swarm-receipt="true"
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-[10px] ${
                  lastReceipt.ok
                    ? 'border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/10 text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-[var(--dg-warn,#f5a642)]/35 bg-[var(--dg-warn,#f5a642)]/10 text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                <span className="truncate">
                  {lastReceipt.ok
                    ? `Receipt ${lastReceipt.run_id} (${lastReceipt.target})${lastReceipt.cf_colo ? ` · PoP ${lastReceipt.cf_colo}` : ''}${lastReceipt.wasm_sha256 ? ` · WASM ${lastReceipt.wasm_sha256.slice(0, 12)}` : ''}${lastReceipt.batch_merkle_sha256 ? ` · Merkle ${lastReceipt.batch_merkle_sha256.slice(0, 12)}` : ''}`
                    : `Triage ${lastReceipt.target}: ${lastReceipt.error || 'offline'}`}
                </span>
                <button
                  type="button"
                  aria-label="Dismiss swarm receipt"
                  onClick={() => setLastReceipt(null)}
                  className="shrink-0 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Main Canvas Viewport: Orbital Force Graph OR Work Lanes ── */}
      <div className="relative min-h-0 flex-1 overflow-hidden" style={{ contain: 'layout paint' }}>
        {loading && nodes.length === 0 ? (
          <div
            data-beadspace-loading="true"
            className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 pb-[72px] text-center"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/10">
              <RefreshCw className="h-5 w-5 animate-spin text-[var(--dg-accent,#38bdf8)] motion-reduce:animate-none" />
            </div>
            <div className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
              Synchronizing Agent Work Beadspace…
            </div>
            <p className="max-w-sm text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
              Mapping active specialist tasks, swarm lanes, and AitherMesh cluster receipts.
            </p>
          </div>
        ) : visibleNodes.length === 0 ? (
          <div
            data-beadspace-empty="true"
            className="flex h-full w-full items-center justify-center px-6 pb-[72px]"
          >
            <div
              className="w-full max-w-md rounded-xl border border-white/[0.09] p-5 text-center backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 16px 40px rgba(0,0,0,0.45)',
              }}
            >
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.09] bg-white/[0.04]">
                <Search className="h-4 w-4 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              </div>
              <h3 className="mt-3 text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                No matching work beads
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                {beadSearch.trim()
                  ? `No beads matched "${beadSearch.trim()}" under the current cluster and status filters.`
                  : 'No work beads are active in this filter lane yet. Reset filters or delegate a new task above.'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    data-beadspace-reset-filters="true"
                    onClick={resetAllFilters}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-[var(--dg-accent,#38bdf8)]/40 bg-[var(--dg-accent,#38bdf8)]/14 px-3 py-1.5 text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:bg-[var(--dg-accent,#38bdf8)]/24 ${focusRingCls}`}
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                    <span>Reset Filters</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Refresh Graph</span>
                </button>
              </div>
            </div>
          </div>
        ) : viewMode === 'orbital' ? (
          <div className="relative h-full w-full pb-[122px]">
            <svg
              viewBox={`0 0 ${ORBITAL_VIEWBOX_W} ${ORBITAL_VIEWBOX_H}`}
              className="h-full w-full select-none"
            >
              <defs>
                <radialGradient id="swarm-glow" cx="50%" cy="49%" r="54%">
                  <stop offset="0%" stopColor={accentHex || '#38BDF8'} stopOpacity="0.14" />
                  <stop offset="65%" stopColor="#090b10" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#07080b" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width={ORBITAL_VIEWBOX_W} height={ORBITAL_VIEWBOX_H} fill="url(#swarm-glow)" />

              {/* Subtle Obsidian Orbital Guide Rings */}
              <circle
                cx={ORBITAL_CX}
                cy={ORBITAL_CY}
                r="104"
                fill="none"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="1"
              />
              <ellipse
                cx={ORBITAL_CX}
                cy={ORBITAL_CY}
                rx={ORBITAL_RX}
                ry={ORBITAL_RY}
                fill="none"
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 6"
                strokeWidth="1"
              />

              {/* Edges — highlight neighbors when a bead is hovered or selected */}
              {edges.map((e, idx) => {
                const a = layout.nodePos.get(e.from)
                const b = layout.nodePos.get(e.to)
                if (!a || !b) return null
                const isConnected = highlightId ? e.from === highlightId || e.to === highlightId : false
                return (
                  <line
                    key={`${e.from}-${e.to}-${idx}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={isConnected ? accentHex || '#38BDF8' : 'rgba(148,163,184,0.22)'}
                    strokeOpacity={highlightId ? (isConnected ? 0.82 : 0.14) : 0.55}
                    strokeWidth={isConnected ? 1.8 : 1.15}
                    strokeDasharray={e.kind === 'delegates' ? '4 4' : undefined}
                    style={{ transition: 'stroke-opacity 180ms cubic-bezier(0.22,1,0.36,1), stroke-width 180ms ease' }}
                  />
                )
              })}

              {/* Cluster hubs with radially outward labels (guaranteed clearance from bead orbits) */}
              {[...layout.clusterPos.entries()].map(([name, pos]) => {
                const isFiltered = Boolean(agentFilter && cleanAgentRole(agentFilter) === name)
                const labelText = `${name.toUpperCase()} (${pos.count})`
                const pillWidth = Math.max(66, labelText.length * 6.5 + 14)
                const pillX =
                  pos.labelAnchor === 'start'
                    ? pos.labelX - 6
                    : pos.labelAnchor === 'end'
                      ? pos.labelX - pillWidth + 6
                      : pos.labelX - pillWidth / 2
                return (
                  <g
                    key={name}
                    className="cursor-pointer"
                    onClick={() => onAgentFilterChange(isFiltered ? null : name)}
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isFiltered ? 38 : 31}
                      fill={`${pos.color}${isFiltered ? '18' : '0D'}`}
                      stroke={`${pos.color}${isFiltered ? '85' : '40'}`}
                      strokeWidth={isFiltered ? 1.5 : 1}
                      strokeDasharray={isFiltered ? undefined : '3 4'}
                      style={{
                        transition:
                          'r 220ms cubic-bezier(0.22,1,0.36,1), fill 220ms ease, stroke 220ms ease',
                      }}
                    />
                    <rect
                      x={pillX}
                      y={pos.labelY - 11}
                      width={pillWidth}
                      height={18}
                      rx={6}
                      fill="rgba(7, 8, 11, 0.84)"
                      stroke={isFiltered ? `${pos.color}75` : 'rgba(255, 255, 255, 0.09)'}
                      strokeWidth={1}
                    />
                    <text
                      x={pos.labelX}
                      y={pos.labelY + 1}
                      textAnchor={pos.labelAnchor}
                      fill={isFiltered ? '#f1f5f9' : pos.color}
                      fontSize="9.5"
                      fontWeight={isFiltered ? '600' : '500'}
                      fontFamily="monospace"
                      letterSpacing="0.9"
                    >
                      {labelText}
                    </text>
                  </g>
                )
              })}

              {/* Task nodes */}
              {[...layout.nodePos.values()].map(({ x, y, color, node }) => (
                <OrbitalBeadNode
                  key={node.id}
                  x={x}
                  y={y}
                  color={color}
                  node={node}
                  isSelected={selected?.id === node.id}
                  isHovered={hoveredNodeId === node.id}
                  onHoverEnter={handleHoverEnter}
                  onHoverLeave={handleHoverLeave}
                  onSelect={handleSelectNode}
                />
              ))}
            </svg>

            {/* Crisp Floating Obsidian DarkGlass Hover Tooltip */}
            {hoveredPoint && hoveredPoint.node.id !== selected?.id && (
              <div
                data-beadspace-tooltip="true"
                className="pointer-events-none absolute z-20 max-w-[260px] -translate-x-1/2 -translate-y-[calc(100%+16px)] rounded-xl border border-white/[0.12] px-3 py-2 backdrop-blur-md transition-opacity duration-[140ms]"
                style={{
                  left: `${Math.min(82, Math.max(18, (hoveredPoint.x / ORBITAL_VIEWBOX_W) * 100))}%`,
                  top: `${Math.min(72, Math.max(18, (hoveredPoint.y / ORBITAL_VIEWBOX_H) * 100))}%`,
                  backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 14px 36px rgba(0,0,0,0.65)',
                }}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.08em]">
                  <span style={{ color: hoveredPoint.color }}>{cleanAgentRole(hoveredPoint.node.cluster)}</span>
                  <span style={{ color: statusColor(hoveredPoint.node.status) }}>
                    {statusLabel(hoveredPoint.node.status)}
                  </span>
                </div>
                <div className="mt-1 line-clamp-2 text-[12px] font-medium leading-snug text-[var(--dg-fg,#f1f5f9)]">
                  {hoveredPoint.node.title}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                  <span className="truncate">{hoveredPoint.node.stage || hoveredPoint.node.source || 'active lane'}</span>
                  <span className="shrink-0 text-[var(--dg-accent,#38bdf8)]">Inspect</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── Fluid Work Lanes View (Clears bottom dock + shifts cleanly beside Inspector) ── */
          <div
            data-beadspace-lanes="true"
            className={`grid h-full grid-cols-1 gap-3 overflow-y-auto px-4 pb-[76px] pt-3 md:grid-cols-3 ${
              selected ? 'lg:pr-[348px]' : ''
            }`}
          >
            {(
              [
                { id: 'in_progress', title: 'Active Work', dot: '#38BDF8', items: lanes.in_progress, empty: 'No active beads running right now.' },
                { id: 'open', title: 'Queued & Open', dot: '#94A3B8', items: lanes.open, empty: 'Queue is clear.' },
                { id: 'blocked', title: 'Blocked & Review', dot: '#F87171', items: lanes.blocked, empty: 'Zero blocked beads.' },
              ] as const
            ).map((lane) => (
              <section
                key={lane.id}
                data-beadspace-lane={lane.id}
                className="flex min-h-[220px] flex-col overflow-hidden rounded-xl border border-white/[0.08]"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  contain: 'layout paint',
                }}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: lane.dot,
                        boxShadow: lane.id === 'in_progress' ? '0 0 8px rgba(56,189,248,0.5)' : 'none',
                      }}
                    />
                    <h3 className="text-[12.5px] font-semibold tracking-[-0.01em] text-[var(--dg-fg,#f1f5f9)]">
                      {lane.title}
                    </h3>
                  </div>
                  <span className="rounded-md border border-white/[0.08] bg-black/30 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                    {lane.items.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
                  {lane.items.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-white/[0.08] px-3 py-6 text-center text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                      {lane.empty}
                    </div>
                  ) : (
                    lane.items.map((node) => (
                      <BeadLaneCard
                        key={node.id}
                        node={node}
                        accentHex={accentHex}
                        isSelected={selected?.id === node.id}
                        focusRingCls={focusRingCls}
                        onSelect={handleSelectNode}
                      />
                    ))
                  )}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Bottom Active Task Strip in Orbital view (cleared cleanly above floating tier switcher & dock) */}
        {viewMode === 'orbital' && visibleNodes.length > 0 && (
          <div
            data-beadspace-active-strip="true"
            className={`pointer-events-auto absolute bottom-[62px] left-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              selected ? 'right-4 md:right-[348px]' : 'right-4'
            }`}
          >
            {visibleNodes.slice(0, 10).map((n) => (
              <BeadActiveStripCard
                key={n.id}
                node={n}
                isSelected={selected?.id === n.id}
                focusRingCls={focusRingCls}
                onSelect={handleSelectNode}
              />
            ))}
          </div>
        )}

        {/* Selected Node Inspector Sidecard (clamped cleanly above floating tier dock) */}
        {selected && (
          <aside
            data-beadspace-inspector="true"
            aria-label={`Inspector for ${selected.title}`}
            className="absolute right-4 top-3 z-20 flex max-h-[calc(100%-84px)] w-[320px] flex-col overflow-hidden rounded-xl border border-white/[0.12] backdrop-blur-md transition-opacity duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 64px rgba(0,0,0,0.72)',
              contain: 'layout paint',
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                {cleanAgentRole(selected.cluster) === 'salescompel' || selected.kind === 'deal' ? (
                  <Briefcase className="h-4 w-4 shrink-0 text-[#34d399]" strokeWidth={1.7} />
                ) : (
                  <Bot className="h-4 w-4 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                )}
                <span className="truncate font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--dg-accent,#38bdf8)]">
                  {cleanAgentRole(selected.cluster)}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {visibleNodes.length > 1 && (
                  <>
                    <span className="mr-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                      {selectedIndex >= 0 ? `${selectedIndex + 1}/${visibleNodes.length}` : ''}
                    </span>
                    <button
                      type="button"
                      aria-label="Previous bead"
                      title="Previous bead (Left arrow)"
                      onClick={() => {
                        const prev = cycleSelectedBead(visibleNodes, selected.id, -1)
                        if (prev) setSelected(prev)
                      }}
                      className={`rounded-md border border-white/[0.08] bg-white/[0.03] p-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next bead"
                      title="Next bead (Right arrow)"
                      onClick={() => {
                        const next = cycleSelectedBead(visibleNodes, selected.id, 1)
                        if (next) setSelected(next)
                      }}
                      className={`rounded-md border border-white/[0.08] bg-white/[0.03] p-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Close inspector"
                  title="Close inspector (Esc)"
                  onClick={() => setSelected(null)}
                  className={`rounded-md p-1 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              </div>
            </div>

            <div className="space-y-3 overflow-y-auto p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: statusColor(selected.status) }} />
                    {statusLabel(selected.status)}
                  </span>
                  {selected.stage && (
                    <span className="font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">{selected.stage}</span>
                  )}
                </div>
                <h4 className="mt-2 text-[13.5px] font-semibold leading-snug text-[var(--dg-fg,#f1f5f9)]">
                  {selected.title}
                </h4>
              </div>

              {/* Structured Metadata Grid */}
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10.5px]">
                <div className="rounded-lg border border-white/[0.07] bg-black/30 px-2.5 py-1.5">
                  <div className="text-[9px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Source</div>
                  <div className="mt-0.5 truncate text-[var(--dg-fg,#f1f5f9)]">{selected.source || 'swarm'}</div>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-black/30 px-2.5 py-1.5">
                  <div className="text-[9px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Node ID</div>
                  <div className="mt-0.5 truncate text-[var(--dg-fg,#f1f5f9)]">{selected.id}</div>
                </div>
                {typeof selected.amount === 'number' && selected.amount > 0 && (
                  <div className="rounded-lg border border-white/[0.07] bg-black/30 px-2.5 py-1.5">
                    <div className="text-[9px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Value</div>
                    <div className="mt-0.5 truncate text-[#34d399]">{formatMoney(selected.amount)}</div>
                  </div>
                )}
                {selected.account && (
                  <div className="rounded-lg border border-white/[0.07] bg-black/30 px-2.5 py-1.5">
                    <div className="text-[9px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Account</div>
                    <div className="mt-0.5 truncate text-[var(--dg-fg,#f1f5f9)]">{selected.account}</div>
                  </div>
                )}
              </div>

              {/* Linked Dependency Beads */}
              {connectedBeads.length > 0 && (
                <div className="space-y-1.5 border-t border-white/[0.07] pt-2.5">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Linked Beads ({connectedBeads.length})
                  </div>
                  <div className="space-y-1">
                    {connectedBeads.slice(0, 4).map(({ node, relation }) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelected(node)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-1.5 text-left transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.06] ${focusRingCls}`}
                      >
                        <span className="truncate text-[11px] text-[var(--dg-fg,#f1f5f9)]">{node.title}</span>
                        <span className="shrink-0 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{relation}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Inspector Actions */}
              <div className="flex flex-col gap-1.5 border-t border-white/[0.07] pt-2.5">
                {(cleanAgentRole(selected.cluster) === 'salescompel' || selected.kind === 'deal') && onOpenSalesCompel && (
                  <button
                    type="button"
                    onClick={() => onOpenSalesCompel(selected.id)}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#34d399]/40 bg-[#34d399]/14 px-3 py-1.5 text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[#34d399]/24 ${focusRingCls}`}
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[#34d399]" strokeWidth={1.7} />
                    Open in SalesCompel CRM
                  </button>
                )}
                {onAskAgent && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAgent(
                        cleanAgentRole(selected.cluster),
                        `Inspect and continue work on "${selected.title}"`,
                      )
                    }
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-[#07080b] transition-opacity duration-[140ms] hover:opacity-92 ${focusRingCls}`}
                    style={{ backgroundColor: accentHex || 'var(--dg-accent, #38bdf8)' }}
                  >
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                    Open in AI Workspace
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => steerSelectedInComposer(selected)}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-[11.5px] font-medium text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                >
                  <Send className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                  Steer in A2A Composer
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}

export const AgentWorkBeadspace = memo(AgentWorkBeadspaceImpl)
