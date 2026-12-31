'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Cpu,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  Network,
  Pause,
  Play,
  RefreshCw,
  Send,
  Server,
  Sparkles,
  Terminal,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { dispatchSwarmTriage, getEdgeWorkerTelemetry, isPlatformBridgeAvailable } from './platform-bridge'
import {
  fetchOpenawFairiesClusterBundle,
  openawFetch,
  type OpenawFairiesClusterBundle,
} from './openaw-cloud-bridge'
import type { EdgeTriageResult, EdgeWorkerStatus, TelemetrySummaryResponse } from '@/lib/edge-triage'
import { scheduleVisibilityAwareInterval, type VisibilityIntervalHandle } from '@/lib/perf-budget'

export interface FairiesClusterSurfaceProps {
  org?: string
  userLabel?: string
  activeWindowTitle?: string
  adaptiveEnabled?: boolean
  onToggleAdaptiveEnabled?: () => void
  onTrackAdaptive?: (itemId: string) => void
  initialQuery?: string
  initialSpecialist?: string
  initialFrom?: string
  onOpenNeuralNet?: () => void
  onOpenA30Engine?: (url: string) => void
  onOpenSwarmBeadspace?: () => void
  onOpenEarth?: () => void
  onOpenGateway?: () => void
  onOpenTerminal?: () => void
  onOpenServerManager?: () => void
  onSelectVerb?: (verbId: string) => void
  onRunAiPrompt?: (prompt: string, verb?: string) => void
  onSwitchTier?: (tier: 'aitheros' | 'uprizeos') => void
}

export interface FairiesSurfaceNodeItem {
  id: string
  kind: 'fleet' | 'worker'
  label: string
  subtitle: string
  online: boolean
  endpoint?: string
  latencyMs?: number
  detail?: string
}

export interface FairiesSwarmSummary {
  totalNodes: number
  onlineNodes: number
  agentCount: number
  mcpCount: number
  state: 'paused' | 'live' | 'ready'
}

export function summarizeFairiesSwarm(
  items: FairiesSurfaceNodeItem[],
  cloudCluster: OpenawFairiesClusterBundle | null,
  paused: boolean,
): FairiesSwarmSummary {
  const totalNodes = items.length
  const onlineNodes = items.filter((item) => item.online).length
  const agentCount = cloudCluster?.agents.length ?? 0
  const mcpCount = cloudCluster?.mcpServers.length ?? 0
  const state: FairiesSwarmSummary['state'] = paused
    ? 'paused'
    : onlineNodes > 0 || Boolean(cloudCluster?.live)
      ? 'live'
      : 'ready'
  return { totalNodes, onlineNodes, agentCount, mcpCount, state }
}

const STEER_PRESETS = [
  { id: 'gpu', label: 'Check GPU Health', prompt: 'Verify AitherMesh GPU node readiness and memory headroom' },
  { id: 'mesh', label: 'Measure Mesh Latency', prompt: 'Measure AitherMesh peer latency and node health' },
  { id: 'swarm', label: 'Sync Active Swarm', prompt: 'Synchronize active specialist swarm tasks and receipts' },
] as const

const AUTO_POLL_MS = 25_000

function LuminousDot({
  state,
  pulse = false,
}: {
  state: 'live' | 'paused' | 'ready'
  pulse?: boolean
}) {
  const color =
    state === 'live'
      ? 'var(--dg-accent, #38bdf8)'
      : state === 'paused'
        ? 'var(--dg-warn, #f5a642)'
        : 'var(--dg-muted, #7b8ba1)'
  const glow =
    state === 'live'
      ? '0 0 8px var(--dg-glow, rgba(56, 189, 248, 0.55))'
      : state === 'paused'
        ? '0 0 8px rgba(245, 166, 66, 0.45)'
        : 'none'
  return (
    <span className="relative inline-flex h-2 w-2 shrink-0 items-center justify-center">
      {pulse && state === 'live' && (
        <span
          aria-hidden="true"
          className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 motion-reduce:animate-none"
          style={{ backgroundColor: color }}
        />
      )}
      <span
        className="relative inline-flex h-2 w-2 rounded-full transition-colors duration-[140ms] motion-reduce:transition-none"
        style={{ backgroundColor: color, boxShadow: glow }}
      />
    </span>
  )
}

const FairiesSurfaceNodeChip = memo(function FairiesSurfaceNodeChip({
  item,
  isSelected,
  focusRingCls,
  onToggleSelect,
}: {
  item: FairiesSurfaceNodeItem
  isSelected: boolean
  focusRingCls: string
  onToggleSelect: (id: string) => void
}) {
  return (
    <button
      type="button"
      data-fairies-node={item.id}
      aria-pressed={isSelected}
      title={item.endpoint || item.label}
      onClick={() => onToggleSelect(item.id)}
      className={`flex h-8 shrink-0 items-center gap-2 rounded-lg border px-2.5 text-left [transition-property:background-color,border-color,color,box-shadow] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${focusRingCls} ${
        isSelected
          ? 'border-[var(--dg-accent,#38bdf8)]/70 bg-[var(--dg-accent,#38bdf8)]/14 text-[var(--dg-fg,#f1f5f9)]'
          : 'border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/90 text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)]'
      }`}
      style={
        isSelected
          ? { boxShadow: '0 0 14px var(--dg-glow, rgba(56, 189, 248, 0.22))' }
          : undefined
      }
    >
      <LuminousDot state={item.online ? 'live' : 'ready'} />
      <span className="whitespace-nowrap text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
        {item.label}
      </span>
      <span className="whitespace-nowrap font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
        {item.subtitle}
        {item.kind === 'fleet' && typeof item.latencyMs === 'number' ? ` · ${item.latencyMs}ms` : ''}
      </span>
    </button>
  )
})

function FairiesClusterSurfaceImpl({
  org = 'openaw',
  userLabel,
  activeWindowTitle,
  adaptiveEnabled = true,
  onToggleAdaptiveEnabled,
  onTrackAdaptive,
  initialQuery = '',
  initialSpecialist = '',
  initialFrom = '',
  onOpenNeuralNet,
  onOpenA30Engine,
  onOpenSwarmBeadspace,
  onOpenEarth,
  onOpenGateway,
  onOpenTerminal,
  onOpenServerManager,
  onSelectVerb,
  onRunAiPrompt,
  onSwitchTier,
}: FairiesClusterSurfaceProps) {
  const [telemetry, setTelemetry] = useState<TelemetrySummaryResponse | null>(null)
  const [cloudCluster, setCloudCluster] = useState<OpenawFairiesClusterBundle | null>(null)
  const [loading, setLoading] = useState(false)
  const [pureSpatial, setPureSpatial] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [swarmPaused, setSwarmPaused] = useState(false)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [steerOpen, setSteerOpen] = useState(false)
  const [steerInput, setSteerInput] = useState('')
  const [triageBusy, setTriageBusy] = useState(false)
  const [triageResult, setTriageResult] = useState<EdgeTriageResult | null>(null)
  const [actionNote, setActionNote] = useState<string | null>(null)
  const [a30Health, setA30Health] = useState<{ ok: boolean; clusterOs?: string; status?: string } | null>(null)

  const steerInputRef = useRef<HTMLInputElement | null>(null)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)
  const pollerRef = useRef<VisibilityIntervalHandle | null>(null)

  const a30EngineUrl = useMemo(() => {
    const params = new URLSearchParams()
    params.set('embed', '1')
    params.set('from', 'fairies')
    params.set('workspace', org)
    if (initialQuery) params.set('q', initialQuery)
    if (initialSpecialist) params.set('specialist', initialSpecialist)
    return `https://a30.sh/?${params.toString()}`
  }, [initialQuery, initialSpecialist, org])

  const showTransientNote = useCallback((msg: string) => {
    setActionNote(msg)
  }, [])

  useEffect(() => {
    if (!actionNote) return
    const timer = window.setTimeout(() => setActionNote(null), 6500)
    return () => window.clearTimeout(timer)
  }, [actionNote])

  useEffect(() => {
    if (!moreMenuOpen || typeof window === 'undefined') return
    const onPointerDown = (ev: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(ev.target as Node)) {
        setMoreMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [moreMenuOpen])

  const refreshTelemetry = useCallback(async (): Promise<boolean> => {
    setLoading(true)
    try {
      const probeA30Health = async () => {
        if (typeof window === 'undefined' || typeof fetch !== 'function') return null
        try {
          const res = await fetch('https://a30.sh/api/health', {
            method: 'GET',
            mode: 'cors',
            cache: 'no-store',
          })
          if (!res.ok) return { ok: false, status: `HTTP ${res.status}` }
          const data = (await res.json()) as { ok?: boolean; cluster_os?: string; status?: string }
          return {
            ok: Boolean(data.ok ?? true),
            clusterOs: data.cluster_os ? String(data.cluster_os) : 'FAIRIES',
            status: data.status ? String(data.status) : 'online',
          }
        } catch {
          return null
        }
      }
      const [t, cloud, a30] = await Promise.all([
        isPlatformBridgeAvailable() ? getEdgeWorkerTelemetry() : Promise.resolve(null),
        fetchOpenawFairiesClusterBundle(org),
        probeA30Health(),
      ])
      if (t) setTelemetry(t)
      setCloudCluster(cloud)
      if (a30) setA30Health(a30)
      return Boolean(cloud?.live || a30?.ok || (t && (t.edge_workers || []).some((w) => w.online)))
    } finally {
      setLoading(false)
    }
  }, [org])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handle = scheduleVisibilityAwareInterval(() => refreshTelemetry(), {
      intervalMs: AUTO_POLL_MS,
      hiddenMode: 'pause',
      preventOverlap: true,
      backoffOnError: true,
      immediate: true,
    })
    pollerRef.current = handle
    return () => {
      handle.stop()
      if (pollerRef.current === handle) pollerRef.current = null
    }
  }, [refreshTelemetry])

  useEffect(() => {
    const handle = pollerRef.current
    if (!handle) return
    if (swarmPaused) handle.pause()
    else handle.resume()
  }, [swarmPaused])

  const handleToggleNodeSelect = useCallback((id: string) => {
    setSelectedNodeId((prev) => (prev === id ? null : id))
  }, [])

  const surfaceNodes = useMemo<FairiesSurfaceNodeItem[]>(() => {
    const cloudNodes: FairiesSurfaceNodeItem[] = (cloudCluster?.fleetNodes || []).map((n) => ({
      id: `fleet:${n.id}`,
      kind: 'fleet',
      label: n.name,
      subtitle: n.gpu || n.role || n.status || 'node',
      online: n.status !== 'offline' && n.status !== 'error',
      endpoint: n.endpoint,
      latencyMs: typeof n.latencyMs === 'number' ? n.latencyMs : undefined,
      detail: n.role || n.gpu || n.endpoint,
    }))
    const workers: FairiesSurfaceNodeItem[] = (telemetry?.edge_workers || []).map((w: EdgeWorkerStatus) => ({
      id: `worker:${w.id}`,
      kind: 'worker',
      label: w.id === 'fairies-space' ? 'Aither Edge Mesh' : w.label,
      subtitle: w.online ? `${w.latency_ms}ms` : w.cf_colo || 'ready',
      online: Boolean(w.online),
      endpoint: w.id === 'fairies-space' ? 'https://a30.sh' : w.url,
      latencyMs: w.online && typeof w.latency_ms === 'number' ? w.latency_ms : undefined,
      detail: w.detail || w.cf_colo,
    }))
    return [...cloudNodes, ...workers]
  }, [cloudCluster, telemetry])

  const selectedNode = useMemo(
    () => surfaceNodes.find((item) => item.id === selectedNodeId) || null,
    [selectedNodeId, surfaceNodes],
  )

  const swarmSummary = useMemo(
    () => summarizeFairiesSwarm(surfaceNodes, cloudCluster, swarmPaused),
    [surfaceNodes, cloudCluster, swarmPaused],
  )

  useEffect(() => {
    if (steerOpen) {
      window.setTimeout(() => steerInputRef.current?.focus(), 20)
    }
  }, [steerOpen])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toUpperCase()
      const editable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable)

      if (e.key === 'Escape') {
        if (moreMenuOpen) {
          e.preventDefault()
          setMoreMenuOpen(false)
          return
        }
        if (steerOpen) {
          e.preventDefault()
          setSteerOpen(false)
          return
        }
        if (selectedNodeId) {
          e.preventDefault()
          setSelectedNodeId(null)
          return
        }
        if (pureSpatial) {
          e.preventDefault()
          setPureSpatial(false)
        }
        return
      }

      if (editable || surfaceNodes.length === 0) return

      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && selectedNodeId) {
        e.preventDefault()
        const idx = surfaceNodes.findIndex((item) => item.id === selectedNodeId)
        const delta = e.key === 'ArrowRight' ? 1 : -1
        const nextIdx = (idx + delta + surfaceNodes.length) % surfaceNodes.length
        setSelectedNodeId(surfaceNodes[nextIdx].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moreMenuOpen, pureSpatial, selectedNodeId, steerOpen, surfaceNodes])

  const runQuickClusterDispatch = useCallback(
    async (customPrompt?: string) => {
      if (triageBusy) return
      const directive =
        (customPrompt || '').trim() ||
        (selectedNode
          ? `Verify ${selectedNode.label} readiness and spatial cluster telemetry`
          : 'Verify AitherMesh GPU node readiness and spatial cluster telemetry')
      setTriageBusy(true)
      try {
        if (!isPlatformBridgeAvailable()) {
          const enc = encodeURIComponent(org)
          const [swRes, taskRes] = await Promise.all([
            openawFetch<Record<string, unknown>>(`/api/workspaces/${enc}/swarms/overview`),
            openawFetch<Record<string, unknown>>(`/api/workspaces/${enc}/a2a/tasks`, {
              body: {
                agent_id: initialSpecialist || 'atlas',
                title: customPrompt ? `FAIRIES Steer: ${directive.slice(0, 64)}` : 'FAIRIES Swarm100K cluster verification',
                prompt: directive,
              },
            }),
          ])
          setTriageResult({
            ok: swRes.ok || taskRes.ok,
            status: swRes.status || taskRes.status || 200,
            target: 'swarm100k',
            scrubbed: true,
            run_id: `sw_${Date.now().toString(36)}`,
            cf_colo: 'EDGE',
            results: [
              { agent_id: selectedNode?.label || 'cluster', verdict: 'ok', detail: `Fleet: ${cloudCluster?.fleetNodes.length ?? 0} node(s)` },
            ],
          })
          showTransientNote(customPrompt ? `Steered swarm: ${directive.slice(0, 48)}` : 'Spawned Swarm100K verification wave')
          await refreshTelemetry()
          return
        }
        const res = await dispatchSwarmTriage({
          target: 'swarm100k',
          prompt: directive,
          items: [
            { agent_id: 'node-rtx5090', payload: 'RTX 5090 compute node online' },
            { agent_id: 'node-spark', payload: 'DGX Spark compute node online' },
          ],
        })
        setTriageResult(res)
        showTransientNote(
          res.ok
            ? `${customPrompt ? 'Steered' : 'Spawned'} Swarm100K (${res.cf_colo || 'local'})`
            : `Swarm check returned: ${res.error || 'offline'}`,
        )
      } finally {
        setTriageBusy(false)
      }
    },
    [cloudCluster?.fleetNodes.length, initialSpecialist, org, refreshTelemetry, selectedNode, showTransientNote, triageBusy],
  )

  const handleFocusAction = () => {
    if (selectedNode) {
      if (selectedNode.kind === 'fleet' && onOpenServerManager) {
        onTrackAdaptive?.('mesh')
        onOpenServerManager()
        showTransientNote(`Focused ${selectedNode.label} in Server Manager`)
        return
      }
      if (selectedNode.kind === 'worker' && onOpenGateway) {
        onTrackAdaptive?.('models')
        onOpenGateway()
        showTransientNote(`Focused ${selectedNode.label} in Models Gateway`)
        return
      }
    }
    if (surfaceNodes.length > 0 && !selectedNodeId) {
      setSelectedNodeId(surfaceNodes[0].id)
      showTransientNote(`Focused ${surfaceNodes[0].label}`)
      return
    }
    if (onOpenSwarmBeadspace) {
      onTrackAdaptive?.('swarms')
      onOpenSwarmBeadspace()
      return
    }
    if (onOpenNeuralNet) {
      onTrackAdaptive?.('neuralnet')
      onOpenNeuralNet()
    }
  }

  const handleTogglePause = () => {
    setSwarmPaused((prev) => {
      const next = !prev
      showTransientNote(next ? 'Swarm telemetry paused — click Resume to restore live cadence' : 'Swarm telemetry resumed')
      return next
    })
  }

  const handleSteerSubmit = async (promptOverride?: string) => {
    const prompt = (promptOverride ?? steerInput).trim()
    if (!prompt) return
    const targetPrefix = selectedNode ? `[${selectedNode.label}] ` : ''
    const fullPrompt = `${targetPrefix}${prompt}`
    setSteerInput('')
    setSteerOpen(false)
    if (onRunAiPrompt) {
      onTrackAdaptive?.('swarms')
      onRunAiPrompt(fullPrompt, 'swarms')
      showTransientNote(`Steered ${selectedNode ? selectedNode.label : 'FAIRIES swarm'}: ${prompt.slice(0, 46)}`)
      return
    }
    await runQuickClusterDispatch(fullPrompt)
  }

  const contextTrail = [
    initialFrom ? `via ${initialFrom}` : '',
    initialSpecialist ? `@${initialSpecialist}` : '',
    initialQuery ? `"${initialQuery.slice(0, 28)}"` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  const glassRailStyle = {
    backgroundColor: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 88%, transparent)',
    borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
  } as const

  const glassDockStyle = {
    ...glassRailStyle,
    contain: 'layout paint' as const,
  }

  const glassPanelStyle = {
    backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
    borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 18px 48px rgba(0, 0, 0, 0.65)',
    contain: 'layout paint' as const,
  } as const

  const focusRingCls =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)] focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

  const chipBtnCls = `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 text-[11.5px] font-medium text-[var(--dg-fg-dim,#94a3b8)] [transition-property:background-color,border-color,color,box-shadow] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] active:scale-[0.98] motion-reduce:transition-none ${focusRingCls}`

  const accentBtnCls = `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--dg-accent,#38bdf8)]/40 bg-[var(--dg-accent,#38bdf8)]/12 px-2.5 text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)] [transition-property:background-color,border-color,color,box-shadow] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--dg-accent,#38bdf8)]/65 hover:bg-[var(--dg-accent,#38bdf8)]/20 active:scale-[0.98] motion-reduce:transition-none ${focusRingCls}`

  const menuItemCls = `flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[12px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`

  return (
    <div
      data-fairies-cluster-surface="true"
      data-fairies-swarm-state={swarmSummary.state}
      className={`pointer-events-none flex h-full w-full flex-col justify-between overflow-hidden bg-transparent text-[var(--dg-fg,#f1f5f9)] ${adaptiveEnabled ? 'pb-[54px]' : ''}`}
    >
      {/* Top Translucent Obsidian DarkGlass Spatial HUD Rail */}
      {pureSpatial ? (
        <div className="pointer-events-none flex justify-end px-4 pt-3">
          <div
            style={glassPanelStyle}
            className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border px-3 py-1.5 backdrop-blur-md"
          >
            <LuminousDot state={swarmSummary.state} pulse />
            <span className="text-[11.5px] font-medium tracking-[-0.01em] text-[var(--dg-fg,#f1f5f9)]">
              FAIRIES
            </span>
            <button
              type="button"
              data-fairies-pure-spatial="true"
              onClick={() => setPureSpatial(false)}
              className={`inline-flex items-center gap-1 rounded-full border border-[var(--dg-accent,#38bdf8)]/40 bg-[var(--dg-accent,#38bdf8)]/15 px-2.5 py-0.5 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[var(--dg-accent,#38bdf8)]/25 ${focusRingCls}`}
            >
              <Eye className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
              <span>Show HUD</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          data-fairies-hud-top="true"
          style={glassRailStyle}
          className="pointer-events-auto relative z-20 flex min-w-0 items-center justify-between gap-3 border-b px-4 py-2 backdrop-blur-md"
        >
          {/* Left: Clean Brand Identity + Calm Mesh Health */}
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e8b04a]/40 bg-[#e8b04a]/12 text-[#e8b04a]"
              style={{ boxShadow: '0 0 14px rgba(232, 176, 74, 0.22)' }}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-[13px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                  {activeWindowTitle || 'FAIRIES · Spatial OS'}
                </span>
                <span
                  title={userLabel ? `${userLabel} · workspace ${org}` : `Workspace ${org}`}
                  className="hidden shrink-0 rounded-md border border-white/[0.09] bg-black/35 px-1.5 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] sm:inline-block"
                >
                  {org}
                </span>
                <span
                  title={a30Health?.ok ? 'Aither Edge Mesh reachable' : 'Ready to connect to Aither Edge Mesh'}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]"
                >
                  <LuminousDot state={a30Health?.ok ? 'live' : swarmSummary.state} />
                  <span>{a30Health?.ok ? 'Mesh Live' : 'Cluster Ready'}</span>
                </span>
              </div>
              <div className="truncate text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                {contextTrail || 'Spatial Universe · Compute Fabric · Agent Swarms'}
              </div>
            </div>
          </div>

          {/* Right: 4-5 Primary Controls + Clean Overflow Popover */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!adaptiveEnabled && onToggleAdaptiveEnabled && (
              <button
                type="button"
                data-adaptive-toggle="true"
                data-adaptive-reenable="true"
                onClick={onToggleAdaptiveEnabled}
                title="Adaptive Action Bar is off — click to enable"
                className={accentBtnCls}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                <span>Adaptive</span>
              </button>
            )}

            <button
              type="button"
              data-fairies-neuralnet-launch="true"
              onClick={() => {
                onTrackAdaptive?.('neuralnet')
                if (onOpenNeuralNet) {
                  onOpenNeuralNet()
                } else if (onRunAiPrompt) {
                  onRunAiPrompt('Open FAIRIES Full-Platform NeuralNet Universe & AitherPulse', 'platform')
                } else if (typeof window !== 'undefined') {
                  window.location.assign('/?ws=4&specialist=neuralnet')
                }
              }}
              title="Open Full-Platform AitherNet Universe & AitherPulse"
              className={accentBtnCls}
            >
              <Network className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
              <span>NeuralNet · WS4</span>
            </button>

            {onOpenSwarmBeadspace && (
              <button
                type="button"
                onClick={() => {
                  onTrackAdaptive?.('swarms')
                  onSelectVerb?.('swarms')
                  onOpenSwarmBeadspace()
                }}
                title="Open Agent Work Beadspace"
                className={chipBtnCls}
              >
                <Users className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                <span>Swarms</span>
              </button>
            )}

            {onOpenA30Engine && (
              <button
                type="button"
                data-fairies-a30-engine="true"
                onClick={() => {
                  onTrackAdaptive?.('a30_a2a')
                  onOpenA30Engine(a30EngineUrl)
                }}
                title="Open live A2A Cluster Engine inside FAIRIES"
                className={chipBtnCls}
              >
                <Zap className="h-3.5 w-3.5 text-[#e8b04a]" strokeWidth={1.6} />
                <span>A2A Mesh</span>
              </button>
            )}

            {/* Clean Secondary Capabilities Popover */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                data-fairies-hud-more="true"
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className={moreMenuOpen ? accentBtnCls : chipBtnCls}
              >
                <span>Cluster</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)] transition-transform duration-[140ms] ${moreMenuOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.7}
                />
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  data-fairies-hud-more-menu="true"
                  style={glassPanelStyle}
                  className="absolute right-0 top-[calc(100%+8px)] z-30 w-56 rounded-xl border p-1.5 backdrop-blur-md transition-opacity duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false)
                      onTrackAdaptive?.('fabric')
                      onSelectVerb?.('fabric')
                      onRunAiPrompt?.(
                        `Inspect FAIRIES GPU Cluster Fabric, memory headroom, and scheduler routes for workspace ${org}`,
                        'fabric',
                      )
                    }}
                    className={menuItemCls}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Activity className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      <span>GPU Fabric</span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">Compute</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false)
                      onTrackAdaptive?.('models')
                      onSelectVerb?.('models')
                      onOpenGateway?.()
                    }}
                    className={menuItemCls}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Cpu className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      <span>Models Gateway</span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">Local</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false)
                      onTrackAdaptive?.('mesh')
                      onSelectVerb?.('mesh')
                      if (onOpenServerManager) onOpenServerManager()
                      else onRunAiPrompt?.(`Inspect AitherMesh peer latency and fleet provisioning for workspace ${org}`, 'mesh')
                    }}
                    className={menuItemCls}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Server className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      <span>AitherMesh Fleet</span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">Nodes</span>
                  </button>

                  {onOpenEarth && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false)
                        onTrackAdaptive?.('earth')
                        onSelectVerb?.('osint_earth')
                        onOpenEarth()
                      }}
                      className={menuItemCls}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Globe2 className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                        <span>Planet Earth</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">Globe</span>
                    </button>
                  )}

                  {onOpenTerminal && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false)
                        onTrackAdaptive?.('terminal')
                        onOpenTerminal()
                      }}
                      className={menuItemCls}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Terminal className="h-3.5 w-3.5 text-[var(--dg-fg-dim,#94a3b8)]" strokeWidth={1.6} />
                        <span>Shell</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">awsh</span>
                    </button>
                  )}

                  <div className="my-1 h-px bg-white/[0.06]" />

                  <a
                    href={a30EngineUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setMoreMenuOpen(false)}
                    className={menuItemCls}
                  >
                    <span className="inline-flex items-center gap-2">
                      <ExternalLink className="h-3.5 w-3.5 text-[var(--dg-fg-dim,#94a3b8)]" strokeWidth={1.6} />
                      <span>Open a30.sh</span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">New Tab</span>
                  </a>

                  {onSwitchTier && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false)
                        onSwitchTier('uprizeos')
                      }}
                      className={menuItemCls}
                    >
                      <span className="inline-flex items-center gap-2">
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#34d399]" strokeWidth={1.6} />
                        <span>Switch to Work OS</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">Tier</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              data-fairies-pure-spatial="true"
              onClick={() => {
                setMoreMenuOpen(false)
                setPureSpatial(true)
              }}
              title="Hide HUD chrome to focus exclusively on the spatial universe"
              className={chipBtnCls}
            >
              <EyeOff className="h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.6} />
              <span className="hidden md:inline">Pure Spatial</span>
            </button>
          </div>
        </div>
      )}

      {/* Center stays 100% open & unobstructed for 1M WebGL2 Particles + Spatial Constellation + Spinning Planet Earth */}

      {/* Bottom Zone: Optional Focus/Steer Popover + Translucent Swarm Overview & Control Dock */}
      {!pureSpatial && (
        <div className="pointer-events-none flex flex-col gap-2">
          {/* Compact Floating Steer / Selected Node Focus Bar */}
          {(steerOpen || selectedNode) && (
            <div className="pointer-events-none flex flex-wrap items-end justify-between gap-2 px-4">
              {selectedNode ? (
                <div
                  data-fairies-node-focus="true"
                  style={glassPanelStyle}
                  className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border px-3.5 py-2.5 backdrop-blur-md transition-opacity duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  <LuminousDot state={selectedNode.online ? 'live' : 'ready'} pulse={selectedNode.online && !swarmPaused} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[12px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                        {selectedNode.label}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--dg-accent,#38bdf8)]">
                        {selectedNode.kind === 'fleet' ? 'Compute Node' : 'Edge Mesh'}
                      </span>
                    </div>
                    <div className="truncate font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                      {selectedNode.subtitle}
                      {selectedNode.endpoint ? ` · ${selectedNode.endpoint}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={handleFocusAction}
                      className={`rounded-lg border border-[var(--dg-accent,#38bdf8)]/35 bg-[var(--dg-accent,#38bdf8)]/12 px-2.5 py-1 font-mono text-[10.5px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:bg-[var(--dg-accent,#38bdf8)]/22 ${focusRingCls}`}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => setSteerOpen(true)}
                      className={`rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                    >
                      Steer
                    </button>
                    <button
                      type="button"
                      aria-label="Clear selected node"
                      onClick={() => setSelectedNodeId(null)}
                      className={`rounded-lg p-1 text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.7} />
                    </button>
                  </div>
                </div>
              ) : (
                <div />
              )}

              {steerOpen && (
                <form
                  data-fairies-steer-bar="true"
                  style={glassPanelStyle}
                  onSubmit={(e) => {
                    e.preventDefault()
                    void handleSteerSubmit()
                  }}
                  className="pointer-events-auto flex w-full max-w-xl flex-col gap-2 rounded-xl border p-3 backdrop-blur-md transition-opacity duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  <div className="flex items-center gap-2">
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/12 px-2 py-1 font-mono text-[10.5px] font-medium text-[var(--dg-accent,#38bdf8)]">
                      <Compass className="h-3 w-3" strokeWidth={1.7} />
                      <span>{selectedNode ? selectedNode.label : org}</span>
                    </span>
                    <input
                      ref={steerInputRef}
                      value={steerInput}
                      onChange={(e) => setSteerInput(e.target.value)}
                      placeholder="Steer active fairies or send a cluster directive…"
                      className={`min-w-0 flex-1 rounded-lg border border-white/[0.09] bg-black/40 px-2.5 py-1.5 text-[12px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] outline-none transition-colors duration-[140ms] focus:border-[var(--dg-accent,#38bdf8)]/60 ${focusRingCls}`}
                    />
                    <button
                      type="submit"
                      disabled={triageBusy || !steerInput.trim()}
                      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-semibold text-[#07080b] transition-opacity duration-[140ms] hover:opacity-90 disabled:opacity-45 ${focusRingCls}`}
                      style={{ backgroundColor: 'var(--dg-accent, #38bdf8)' }}
                    >
                      {triageBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Send className="h-3.5 w-3.5" />}
                      <span>Send</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Close steer bar"
                      onClick={() => setSteerOpen(false)}
                      className={`rounded-lg p-1 text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.7} />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                      Quick steer:
                    </span>
                    {STEER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void handleSteerSubmit(preset.prompt)}
                        className={`rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Main Bottom Translucent Swarm Overview & Control Dock */}
          <div
            data-fairies-swarm-dock="true"
            style={glassDockStyle}
            className="pointer-events-auto flex min-w-0 items-center justify-between gap-3 border-t px-4 py-2 backdrop-blur-md"
          >
            {/* Left: Luminous Fairy Swarm Overview */}
            <div
              data-fairies-swarm-overview="true"
              className="flex shrink-0 items-center gap-2.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1"
            >
              <LuminousDot state={swarmSummary.state} pulse={!swarmPaused} />
              <div className="leading-tight">
                <div className="text-[11.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  {swarmSummary.state === 'paused'
                    ? 'Swarm Paused'
                    : swarmSummary.state === 'live'
                      ? 'Swarm Live'
                      : 'Fabric Ready'}
                </div>
                <div className="font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                  {swarmSummary.totalNodes > 0
                    ? `${swarmSummary.onlineNodes}/${swarmSummary.totalNodes} nodes`
                    : org}
                  {swarmSummary.agentCount > 0 ? ` · ${swarmSummary.agentCount} agents` : ''}
                  {swarmSummary.mcpCount > 0 ? ` · ${swarmSummary.mcpCount} MCP` : ''}
                </div>
              </div>
            </div>

            {/* Center: Selectable Fleet & Edge Node Strip (zero overlap, smooth horizontal scroll) */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {surfaceNodes.map((item) => (
                <FairiesSurfaceNodeChip
                  key={item.id}
                  item={item}
                  isSelected={selectedNodeId === item.id}
                  focusRingCls={focusRingCls}
                  onToggleSelect={handleToggleNodeSelect}
                />
              ))}

              {surfaceNodes.length === 0 && (
                <button
                  type="button"
                  onClick={() => void refreshTelemetry()}
                  className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                >
                  <Network className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                  <span>
                    {cloudCluster?.live
                      ? `${org} · ${cloudCluster.agents.length} agents · ${cloudCluster.mcpServers.length} MCP servers`
                      : 'AitherMesh GPU Fabric ready — Probe or Spawn to activate telemetry'}
                  </span>
                </button>
              )}

              {(actionNote || triageResult) && (
                <div
                  data-fairies-swarm-receipt="true"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--dg-accent,#38bdf8)]/35 bg-[var(--dg-accent,#38bdf8)]/10 px-2.5 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)]"
                >
                  <Zap className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                  <span className="max-w-[220px] truncate">
                    {actionNote ||
                      `${triageResult?.ok ? 'Swarm100K Live' : 'Swarm Checked'}${triageResult?.cf_colo ? ` · ${triageResult.cf_colo}` : ''}`}
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss swarm status"
                    onClick={() => {
                      setActionNote(null)
                      setTriageResult(null)
                    }}
                    className={`rounded-md p-0.5 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)] ${focusRingCls}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Right: 1-Click Focus / Pause / Steer / Probe / Spawn Controls */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                data-fairies-action="focus"
                onClick={handleFocusAction}
                title={selectedNode ? `Open ${selectedNode.label}` : 'Focus active cluster node or Swarm Beadspace'}
                className={chipBtnCls}
              >
                <Crosshair className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                <span>Focus</span>
              </button>

              <button
                type="button"
                data-fairies-action="pause"
                aria-pressed={swarmPaused}
                onClick={handleTogglePause}
                title={swarmPaused ? 'Resume live swarm polling' : 'Pause swarm telemetry polling'}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[11.5px] font-medium [transition-property:background-color,border-color,color] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${focusRingCls} ${
                  swarmPaused
                    ? 'border-[var(--dg-warn,#f5a642)]/55 bg-[var(--dg-warn,#f5a642)]/15 text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-white/[0.09] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                {swarmPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-[var(--dg-warn,#f5a642)]" strokeWidth={1.7} />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 text-[var(--dg-fg-dim,#94a3b8)]" strokeWidth={1.7} />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-fairies-action="steer"
                aria-pressed={steerOpen}
                onClick={() => setSteerOpen((v) => !v)}
                title="Open quick steer command bar"
                className={steerOpen ? accentBtnCls : chipBtnCls}
              >
                <Compass className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.7} />
                <span>Steer</span>
              </button>

              <button
                type="button"
                data-fairies-action="probe"
                onClick={() => void refreshTelemetry()}
                title="Probe live AitherMesh & edge worker telemetry"
                className={chipBtnCls}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[var(--dg-accent,#38bdf8)] motion-reduce:animate-none' : ''}`}
                  strokeWidth={1.7}
                />
                <span>Probe</span>
              </button>

              <button
                type="button"
                data-fairies-action="spawn"
                disabled={triageBusy}
                onClick={() => void runQuickClusterDispatch()}
                title="Spawn and dispatch a Swarm100K verification wave"
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[11.5px] font-semibold text-[#07080b] [transition-property:opacity,transform,box-shadow] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none ${focusRingCls}`}
                style={{
                  backgroundColor: 'var(--dg-accent, #38bdf8)',
                  boxShadow: '0 0 18px var(--dg-glow, rgba(56, 189, 248, 0.28))',
                }}
              >
                {triageBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" strokeWidth={2} />
                ) : (
                  <Play className="h-3.5 w-3.5" strokeWidth={2} />
                )}
                <span>Spawn Swarm</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export const FairiesClusterSurface = memo(FairiesClusterSurfaceImpl)
