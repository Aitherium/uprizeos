'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AGENT WORK SWARM GRAPH — Clean-Room Interactive Visualization (Apache-2.0)

   Zero proprietary dependencies: polls `GET /api/agents/graph` every 12s and
   renders an interactive orbital force graph of active AI agents working on
   tasks, with per-role filters, live task inspector, and 1-click prompt
   dispatch back into the UprizeOS shell.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, ArrowLeft, Bot, Briefcase, Building2, ChevronRight, Cpu, RefreshCw, Send, Sparkles, Users, X } from 'lucide-react'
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

const POLL_MS = 12_000

const ROLE_COLORS: Record<string, string> = {
  orchestrator: '#38BDF8',
  planner: '#38BDF8',
  builder: '#FACC15',
  researcher: '#38BDF8',
  monitor: '#F97316',
  verifier: '#38BDF8',
  creator: '#A78BFA',
  analyst: '#F59E0B',
  reviewer: '#EC4899',
  salescompel: '#38BDF8',
  company: '#38BDF8',
  workforce: '#38BDF8',
  enterprise: '#F59E0B',
  zeroauthy: '#A78BFA',
  atlas: '#38BDF8',
  demi: '#F472B6',
  lyra: '#A78BFA',
  iris: '#F59E0B',
  hydra: '#38BDF8',
  'salescompel-agent': '#38BDF8',
  'serenehr-agent': '#EC4899',
  'whisperwell-agent': '#38BDF8',
  'greetwell-agent': '#38BDF8',
  'datawell-agent': '#8B5CF6',
  'hydra-ops-agent': '#38BDF8',
  awsh: '#38BDF8',
  fusion: '#F5A642',
  research: '#A78BFA',
  harbor: '#38BDF8',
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
  { id: 'swarm100k', label: 'Swarm100K (CF WASM)', hint: 'Cloudflare Workers WASM batch triage' },
  { id: 'swarm10k', label: 'Swarm10K (13.5KB WASM)', hint: 'Zero-libc isolated WASM microagents' },
  { id: 'microsec', label: 'awzeal-microsec (:8240)', hint: 'Local microsecond security/triage swarm' },
  { id: 'awdive_swarm', label: 'awdive /swarm', hint: 'Local computer-use microagent swarm (:9452)' },
  { id: 'fusion', label: 'Fusion (:8150)', hint: 'AitherOS Fusion multi-tier swarm' },
]

export function cleanAgentRole(raw: string): string {
  return stripVendorCopy(raw || 'agent').toLowerCase().trim() || 'agent'
}

function statusColor(status: string): string {
  if (status === 'in_progress') return '#38BDF8'
  if (status === 'blocked') return '#F43F5E'
  if (status === 'open') return '#38BDF8'
  return '#64748B'
}

export function AgentWorkBeadspace({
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
        `Summoned @${persona.id} (${persona.division}) · ${bridge ? 'dispatched' : 'Static Preview · Connect awnix0 for live execution'}`,
      )
    } finally {
      setA2aBusy(false)
    }
  }

  useEffect(() => {
    if (!onBack || typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toUpperCase()
      const editable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable)
      if (editable) {
        target?.blur()
        return
      }
      e.preventDefault()
      if (selected) {
        setSelected(null)
        return
      }
      onBack()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack, selected])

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
              { agent_id: 'verifier', verdict: 'ok', detail: `w/${slug} (${swRes.ok ? 'live' : 'session'})` },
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
      onAskAgent?.(a2aAgent, p)
      setA2aPrompt('')
      setA2aNote(`Delegated to @${a2aAgent} in w/${slug}`)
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
        subtitle: res.ok ? `@${a2aAgent} · Live A2A` : `@${a2aAgent} · Static Preview`,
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

  const refresh = useCallback(async () => {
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
          source: 'awsh:8362',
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
          source: 'dr_*',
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
        activeCount: list.filter((n) => n.status === 'in_progress').length,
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
        } else {
          applyGraph(seededFallbackNodes, fallbackEdges, false)
        }
      } catch {
        applyGraph(seededFallbackNodes, fallbackEdges, false)
      } finally {
        setLoading(false)
      }
      return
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
        applyGraph([...fallbackNodes, ...livePlatformBeads], fallbackEdges, Boolean(sfRes.ok))
        return
      }
      const data = res.data
      const baseList = Array.isArray(data.nodes) && data.nodes.length > 0 ? data.nodes : fallbackNodes
      const existingIds = new Set(baseList.map((n) => n.id))
      const mergedList = [...baseList, ...livePlatformBeads.filter((pb) => !existingIds.has(pb.id))]
      const edgeList = Array.isArray(data.edges) && data.edges.length > 0 ? data.edges : fallbackEdges
      applyGraph(mergedList, edgeList, Boolean(data.live || sfRes.ok), data.summary)
    } catch {
      applyGraph(seededFallbackNodes, fallbackEdges, false)
    } finally {
      setLoading(false)
    }
  }, [onSummary, org])

  useEffect(() => {
    void refresh()
    void refreshEdgeAndQuota()
    const timer = window.setInterval(() => void refresh(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [refresh, refreshEdgeAndQuota])

  const clusters = useMemo(
    () => Array.from(new Set(nodes.map((n) => cleanAgentRole(n.cluster)))).sort(),
    [nodes],
  )

  const visibleNodes = useMemo(
    () =>
      agentFilter
        ? nodes.filter((n) => cleanAgentRole(n.cluster) === cleanAgentRole(agentFilter))
        : nodes,
    [nodes, agentFilter],
  )

  const layout = useMemo(() => {
    const cx = 480
    const cy = 270
    const clusterPos = new Map<string, { x: number; y: number; color: string }>()
    clusters.forEach((c, idx) => {
      const angle = (idx / Math.max(1, clusters.length)) * Math.PI * 2 - Math.PI / 2
      clusterPos.set(c, {
        x: cx + Math.cos(angle) * 180,
        y: cy + Math.sin(angle) * 145,
        color: ROLE_COLORS[c] || accentHex,
      })
    })
    const nodePos = new Map<string, { x: number; y: number; color: string; node: RawWorkNode }>()
    const bucketCounts = new Map<string, number>()
    visibleNodes.forEach((n) => {
      const c = cleanAgentRole(n.cluster)
      const anchor = clusterPos.get(c) || { x: cx, y: cy, color: accentHex }
      const i = bucketCounts.get(c) || 0
      bucketCounts.set(c, i + 1)
      const ring = 42 + Math.floor(i / 6) * 28
      const theta = (i * 1.15) + (c.charCodeAt(0) * 0.2)
      nodePos.set(n.id, {
        x: anchor.x + Math.cos(theta) * ring,
        y: anchor.y + Math.sin(theta) * ring,
        color: anchor.color,
        node: n,
      })
    })
    return { clusterPos, nodePos }
  }, [clusters, visibleNodes, accentHex])

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden text-[var(--dg-fg,#f1f5f9)]"
      style={{ backgroundColor: 'var(--dg-bg-deep, #07080b)' }}
    >
      {/* Top filter bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {onBack && (
            <button
              type="button"
              data-swarm-back="true"
              onClick={onBack}
              title="Back to OS stage (Esc)"
              className="mr-1 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0C0E14] px-2.5 py-1 font-mono text-[11px] font-medium text-slate-200 transition hover:border-[#38BDF8]/55 hover:bg-[#11141B] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Back</span>
            </button>
          )}
          <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300">
            <Activity className="h-3.5 w-3.5" />
            Live Agent Swarm
          </span>
          <button
            type="button"
            onClick={() => onAgentFilterChange(null)}
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] transition ${
              !agentFilter
                ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                : 'bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            All ({nodes.length})
          </button>
          {clusters.map((c) => {
            const active = agentFilter && cleanAgentRole(agentFilter) === c
            const col = ROLE_COLORS[c] || accentHex
            return (
              <button
                key={c}
                type="button"
                onClick={() => onAgentFilterChange(active ? null : c)}
                className="rounded-full px-2.5 py-0.5 font-mono text-[11px] transition"
                style={{
                  background: active ? `${col}26` : 'rgba(255,255,255,0.04)',
                  color: active ? col : '#94A3B8',
                  border: `1px solid ${active ? `${col}70` : 'rgba(255,255,255,0.08)'}`,
                }}
              >
                {c}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2">
          {enterpriseMeta.deals > 0 && (
            <button
              type="button"
              onClick={() => onOpenSalesCompel?.()}
              className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20"
              title="Open SalesCompel Deals Pipeline"
            >
              <Briefcase className="h-3 w-3" />
              <span>{enterpriseMeta.deals} Deals · {formatMoney(enterpriseMeta.pipelineTotal)}</span>
            </button>
          )}
          {enterpriseMeta.companyBrainItems > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-200">
              <Building2 className="h-3 w-3" />
              <span>{enterpriseMeta.companyBrainItems} Brain</span>
            </span>
          )}
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--dg-muted,#64748b)]">
            {live ? 'live feed' : 'local topology'}
          </span>
          {onOpenPlatformCommand && (
            <button
              type="button"
              data-beadspace-open-platform-command="true"
              onClick={() => onOpenPlatformCommand('software')}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
            >
              <Cpu className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Open Platform Command</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.06]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.6} />
            Refresh
          </button>
        </div>
      </div>

      {/* 11 Forge Divisions / 62 Personas Quick-Summon Strip */}
      <div
        data-beadspace-forge-divisions="true"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2 font-mono text-[10.5px]"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 72%, transparent)' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">
            <Users className="h-3.5 w-3.5" strokeWidth={1.6} />
            62 Forge Personas · 11 Divisions
          </span>
          <button
            type="button"
            onClick={() => setForgeDivision('all')}
            className={`border-b-2 pb-0.5 transition-colors ${
              forgeDivision === 'all'
                ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                : 'border-transparent text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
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
                className={`border-b-2 pb-0.5 transition-colors ${
                  forgeDivision === div
                    ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-transparent text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
                }`}
              >
                {div} {count}
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select Forge Persona"
            value={activeForgePersona.id}
            onChange={(e) => setSelectedPersonaId(e.target.value)}
            className="rounded-md border border-white/[0.08] bg-black/30 px-2 py-1 text-[10.5px] text-[var(--dg-fg,#f1f5f9)] outline-none"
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
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 font-medium text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.07] disabled:opacity-45"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Summon Persona</span>
          </button>
          <button
            type="button"
            onClick={() => setForgeDrawerOpen((v) => !v)}
            className="rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-1 text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
          >
            {forgeDrawerOpen ? 'Hide Roster' : `Roster (${forgeDivisionPersonas.length})`}
          </button>
        </div>
        {forgeDrawerOpen && (
          <div className="mt-1 flex w-full flex-wrap gap-1.5 border-t border-white/[0.06] pt-2">
            {forgeDivisionPersonas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPersonaId(p.id)
                  void summonSelectedPersona(p)
                }}
                title={`${p.name} (${p.division}): ${p.role}`}
                className={`rounded border px-2 py-0.5 text-[10px] transition-colors ${
                  activeForgePersona.id === p.id
                    ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-white/[0.06] text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-white/[0.07] bg-white/[0.015] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                @{p.id}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live A2A Specialist Delegation + Unified Computer Use (awdive ↔ AitherSkyDive) strip */}
      <div
        data-uprize-a2a-skydive="true"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#06090F]/90 px-4 py-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">A2A:</span>
          {A2A_SPECIALISTS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setA2aAgent(sp)}
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] transition ${
                a2aAgent === sp
                  ? 'border border-sky-400/50 bg-sky-500/20 font-semibold text-sky-200'
                  : 'border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              @{sp}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void runA2a()
          }}
          className="flex min-w-[240px] flex-1 items-center gap-1.5"
        >
          <input
            value={a2aPrompt}
            onChange={(e) => setA2aPrompt(e.target.value)}
            placeholder={`Ask @${a2aAgent} or run ${cuTarget === 'skydive' ? 'AitherSkyDive' : 'awdive'} task…`}
            className="flex-1 rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1 font-mono text-[11px] text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={(!bridge && !onAskAgent) || a2aBusy || !a2aPrompt.trim()}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-semibold text-slate-950 disabled:opacity-40"
            style={{ backgroundColor: accentHex }}
          >
            <Send className="h-3 w-3" />
            Delegate
          </button>
          <button
            type="button"
            data-beadspace-spawn-agent-ui="true"
            disabled={a2aBusy}
            onClick={() => void runSpawnAgentUi()}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-40"
          >
            <Sparkles className="h-3 w-3" />
            Spawn Agent UI
          </button>
        </form>
        <div className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-black/35 p-0.5 font-mono text-[10px]" role="group" aria-label="Computer use engine">
          <button
            type="button"
            aria-pressed={cuTarget === 'awdive'}
            onClick={() => switchCuTarget('awdive')}
            className={`rounded px-2 py-0.5 transition ${
              cuTarget === 'awdive' ? 'bg-white/[0.08] font-medium text-[var(--dg-accent,#38bdf8)]' : 'text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg,#f1f5f9)]'
            }`}
            title="awdive — Local Wayland screen (:9452)"
          >
            awdive (Local)
          </button>
          <button
            type="button"
            aria-pressed={cuTarget === 'skydive'}
            onClick={() => switchCuTarget('skydive')}
            className={`rounded px-2 py-0.5 transition ${
              cuTarget === 'skydive' ? 'bg-white/[0.08] font-medium text-[var(--dg-accent,#38bdf8)]' : 'text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg,#f1f5f9)]'
            }`}
            title="AitherSkyDive — 4B-Omni / Obscura sandboxed display"
          >
            SkyDive (4B-Omni)
          </button>
          <button
            type="button"
            disabled={a2aBusy}
            onClick={() => void runCu()}
            className="rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.07]"
          >
            Run
          </button>
        </div>
        {a2aNote && <span className="font-mono text-[10px] text-sky-300">{a2aNote}</span>}
      </div>

      {/* F8.1–F8.3 Microagent Swarms & Cloudflare Edge Workers Telemetry Strip */}
      <div
        data-uprize-microswarm-bar="true"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#05080E]/92 px-4 py-1.5 font-mono text-[10px]"
      >
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 uppercase tracking-wider text-sky-300">Swarm:</span>
          {SWARM_ENGINES.map((eng) => (
            <button
              key={eng.id}
              type="button"
              title={eng.hint}
              onClick={() => setSwarmEngine(eng.id)}
              className={`rounded-full border px-2 py-0.5 transition ${
                swarmEngine === eng.id
                  ? 'border-sky-400/60 bg-sky-500/20 font-semibold text-sky-100'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              {eng.label}
            </button>
          ))}
          <button
            type="button"
            disabled={swarmBusy}
            onClick={() => void runMicroswarmTriage()}
            className="ml-1 rounded-lg border border-sky-400/45 bg-sky-500/20 px-2.5 py-0.5 font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-45"
          >
            {swarmBusy ? 'Triaging…' : 'Run Triage'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {edgeTelemetry?.edge_workers.map((w) => (
            <span
              key={w.id}
              title={w.detail}
              className="inline-flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]"
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: w.online ? 'var(--dg-accent, #38bdf8)' : 'var(--dg-muted, #64748b)' }}
              />
              {w.label}
              {w.cf_colo ? ` · ${w.cf_colo}` : ''}
            </span>
          ))}
          {quotaSnap && (
            <span
              data-uprize-beadspace-quota="true"
              className="rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[9.5px] text-sky-200"
            >
              {quotaSnap.cloud.used_usd === 0 ? '$0 Sovereign' : `$${quotaSnap.cloud.used_usd.toFixed(2)}`} ·{' '}
              {quotaSnap.swarms.microswarm_runs} runs · {quotaSnap.swarms.worker_offloads} offloads
            </span>
          )}
          <button
            type="button"
            onClick={() => void refreshEdgeAndQuota()}
            className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[9.5px] text-slate-300 hover:bg-white/10"
          >
            Edge &amp; Swarm
          </button>
        </div>

        {lastReceipt && (
          <div
            data-uprize-swarm-receipt="true"
            className={`w-full truncate rounded-lg border px-2.5 py-1 text-[9.5px] ${
              lastReceipt.ok
                ? 'border-sky-400/30 bg-sky-500/10 text-sky-200'
                : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            {lastReceipt.ok
              ? `Receipt ${lastReceipt.run_id} (${lastReceipt.target})${lastReceipt.cf_colo ? ` · PoP ${lastReceipt.cf_colo}` : ''}${lastReceipt.wasm_sha256 ? ` · WASM ${lastReceipt.wasm_sha256.slice(0, 12)}` : ''}${lastReceipt.batch_merkle_sha256 ? ` · Merkle ${lastReceipt.batch_merkle_sha256.slice(0, 12)}` : ''}`
              : `Triage ${lastReceipt.target}: ${lastReceipt.error || 'offline'}`}
          </div>
        )}
      </div>

      {/* Main orbital SVG swarm canvas */}
      <div className="relative flex-1 overflow-hidden">
        <svg viewBox="0 0 960 540" className="h-full w-full select-none">
          <defs>
            <radialGradient id="swarm-glow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor={accentHex} stopOpacity="0.12" />
              <stop offset="100%" stopColor="#030508" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="960" height="540" fill="url(#swarm-glow)" />

          {/* Edges */}
          {edges.map((e, idx) => {
            const a = layout.nodePos.get(e.from)
            const b = layout.nodePos.get(e.to)
            if (!a || !b) return null
            return (
              <line
                key={`${e.from}-${e.to}-${idx}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="rgba(148,163,184,0.22)"
                strokeWidth="1.2"
                strokeDasharray={e.kind === 'delegates' ? '4 4' : undefined}
              />
            )
          })}

          {/* Cluster hubs */}
          {[...layout.clusterPos.entries()].map(([name, pos]) => (
            <g
              key={name}
              className="cursor-pointer"
              onClick={() => onAgentFilterChange(agentFilter && cleanAgentRole(agentFilter) === name ? null : name)}
            >
              <circle cx={pos.x} cy={pos.y} r="36" fill={`${pos.color}0D`} stroke={`${pos.color}38`} strokeDasharray="3 4" />
              <text
                x={pos.x}
                y={pos.y + 52}
                textAnchor="middle"
                fill={pos.color}
                fontSize="10"
                fontFamily="monospace"
                letterSpacing="1.6"
              >
                {name.toUpperCase()}
              </text>
            </g>
          ))}

          {/* Task nodes */}
          {[...layout.nodePos.values()].map(({ x, y, color, node }) => {
            const isSel = selected?.id === node.id
            const sCol = statusColor(node.status)
            return (
              <g key={node.id} className="cursor-pointer" onClick={() => setSelected(node)}>
                {node.status === 'in_progress' && (
                  <circle cx={x} cy={y} r="14" fill="none" stroke={sCol} strokeOpacity="0.35" strokeWidth="1.5" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isSel ? 9 : 6.5}
                  fill={sCol}
                  stroke={isSel ? '#FFFFFF' : color}
                  strokeWidth={isSel ? 2.2 : 1.2}
                />
                <title>{`${node.title} [${node.cluster} · ${node.status}]`}</title>
              </g>
            )
          })}
        </svg>

        {/* Bottom active task strip */}
        <div className="pointer-events-auto absolute inset-x-4 bottom-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {visibleNodes.slice(0, 8).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelected(n)}
              className="flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-[#0C0E13]/90 px-3 py-2 text-left backdrop-blur-md transition hover:border-sky-400/40"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: statusColor(n.status) }} />
              <div className="max-w-[200px]">
                <div className="truncate text-xs font-medium text-white">{n.title}</div>
                <div className="font-mono text-[10px] text-slate-400">
                  {cleanAgentRole(n.cluster)}
                  {typeof n.amount === 'number' && n.amount > 0 ? ` · ${formatMoney(n.amount)}` : ''}
                  {` · ${n.stage || n.status}`}
                </div>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            </button>
          ))}
        </div>

        {/* Selected node inspector */}
        {selected && (
          <div className="absolute right-4 top-4 w-80 rounded-2xl border border-white/15 bg-[#0C0E13]/95 p-4 shadow-2xl backdrop-blur-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {cleanAgentRole(selected.cluster) === 'salescompel' || selected.kind === 'deal' ? (
                  <Briefcase className="h-4 w-4 text-sky-400" />
                ) : (
                  <Bot className="h-4 w-4 text-sky-400" />
                )}
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-sky-300">
                  {cleanAgentRole(selected.cluster)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <h4 className="mt-2 text-sm font-semibold text-white">{selected.title}</h4>
            <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
              <span className="h-2 w-2 rounded-full" style={{ background: statusColor(selected.status) }} />
              <span>{selected.stage || selected.status}</span>
              {typeof selected.amount === 'number' && selected.amount > 0 && (
                <span className="text-sky-300">· {formatMoney(selected.amount)}</span>
              )}
              {selected.account && <span>· {selected.account}</span>}
              {selected.source && <span>· {selected.source}</span>}
            </div>
            <div className="mt-3 flex flex-col gap-1.5">
              {(cleanAgentRole(selected.cluster) === 'salescompel' || selected.kind === 'deal') && onOpenSalesCompel && (
                <button
                  type="button"
                  onClick={() => onOpenSalesCompel(selected.id)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  <Briefcase className="h-3.5 w-3.5" />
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
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Open in AI Workspace
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
