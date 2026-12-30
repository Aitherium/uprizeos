'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bot, Cpu, ExternalLink, Globe2, Loader2, Network, Play, RefreshCw, Server, Terminal, Zap } from 'lucide-react'
import { dispatchSwarmTriage, getEdgeWorkerTelemetry, isPlatformBridgeAvailable } from './platform-bridge'
import {
  fetchOpenawFairiesClusterBundle,
  openawFetch,
  type OpenawFairiesClusterBundle,
} from './openaw-cloud-bridge'
import type { EdgeTriageResult, EdgeWorkerStatus, TelemetrySummaryResponse } from '@/lib/edge-triage'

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

export function FairiesClusterSurface({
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
  const [triageBusy, setTriageBusy] = useState(false)
  const [triageResult, setTriageResult] = useState<EdgeTriageResult | null>(null)
  const [a30Health, setA30Health] = useState<{ ok: boolean; clusterOs?: string; status?: string } | null>(null)

  const a30EngineUrl = (() => {
    const params = new URLSearchParams()
    params.set('embed', '1')
    params.set('from', 'fairies')
    params.set('workspace', org)
    if (initialQuery) params.set('q', initialQuery)
    if (initialSpecialist) params.set('specialist', initialSpecialist)
    return `https://a30.sh/?${params.toString()}`
  })()

  const refreshTelemetry = useCallback(async () => {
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
    } finally {
      setLoading(false)
    }
  }, [org])

  useEffect(() => {
    void refreshTelemetry()
  }, [refreshTelemetry])

  const runQuickClusterDispatch = async () => {
    if (triageBusy) return
    setTriageBusy(true)
    try {
      if (!isPlatformBridgeAvailable()) {
        const enc = encodeURIComponent(org)
        const [swRes, taskRes] = await Promise.all([
          openawFetch<Record<string, unknown>>(`/api/workspaces/${enc}/swarms/overview`),
          openawFetch<Record<string, unknown>>(`/api/workspaces/${enc}/a2a/tasks`, {
            body: {
              agent_id: 'atlas',
              title: 'FAIRIES Swarm100K cluster & fleet verification',
              prompt: 'Verify AitherMesh GPU node readiness and spatial cluster telemetry',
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
            { agent_id: 'cluster', verdict: 'ok', detail: `Fleet: ${cloudCluster?.fleetNodes.length ?? 0} node(s)` },
          ],
        })
        await refreshTelemetry()
        return
      }
      const res = await dispatchSwarmTriage({
        target: 'swarm100k',
        prompt: 'Verify AitherMesh GPU node readiness and spatial cluster telemetry',
        items: [
          { agent_id: 'node-rtx5090', payload: 'RTX 5090 awzeal-3fs online' },
          { agent_id: 'node-spark', payload: 'DGX Spark AitherApex 284B online' },
        ],
      })
      setTriageResult(res)
    } finally {
      setTriageBusy(false)
    }
  }

  const fleetWorkers = (telemetry?.edge_workers || []).map((w: EdgeWorkerStatus) => ({
    ...w,
    displayLabel: w.id === 'fairies-space' ? 'a30.sh Mesh' : w.label,
    displayUrl: w.id === 'fairies-space' ? 'https://a30.sh' : w.url,
  }))
  const cloudNodes = cloudCluster?.fleetNodes || []

  return (
    <div
      data-fairies-cluster-surface="true"
      className={`pointer-events-none flex h-full w-full flex-col justify-between overflow-hidden bg-transparent text-[#EEF4F8] ${adaptiveEnabled ? 'pb-[54px]' : ''}`}
    >
      {/* Top Translucent Spatial HUD Bar */}
      <div className="pointer-events-auto flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#07080B]/66 px-3.5 py-2 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/45 bg-amber-500/15 text-sm text-amber-300">
            ✦
          </span>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-white">
              <span>{activeWindowTitle || 'FAIRIES · THE Spatial OS'}</span>
              <span className="hidden rounded-md border border-white/[0.12] bg-black/40 px-1.5 py-0.5 font-mono text-[9.5px] font-normal text-slate-300 sm:inline-block">
                {userLabel || `operator@${org}`} · w/{org}
              </span>
              <a
                href={a30EngineUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open a30.sh in new tab"
                className="inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <span>{a30Health?.clusterOs ? `a30.sh · ${a30Health.clusterOs}` : 'a30.sh'}</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
            <div className="font-mono text-[10px] text-slate-300">
              1M WebGL2 Particles · Planet Earth · GPU Fabric · Swarms · w/{org}
              {initialFrom ? ` · via ${initialFrom}` : ''}
              {initialSpecialist ? ` · @${initialSpecialist}` : ''}
              {initialQuery ? ` · “${initialQuery.slice(0, 32)}”` : ''}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5 pr-1">
          {!adaptiveEnabled && onToggleAdaptiveEnabled && (
            <button
              type="button"
              data-adaptive-toggle="true"
              data-adaptive-reenable="true"
              onClick={onToggleAdaptiveEnabled}
              title="Adaptive Action Bar is OFF — click to enable"
              className="rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2 py-1 font-mono text-[10px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
            >
              ✦ Adaptive (Off)
            </button>
          )}
          <button
            type="button"
            onClick={() => setPureSpatial((v) => !v)}
            className={`rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition ${
              pureSpatial
                ? 'border-amber-400/55 bg-amber-500/20 text-amber-100'
                : 'border-white/[0.12] bg-white/[0.06] text-slate-200 hover:border-sky-400/45'
            }`}
          >
            {pureSpatial ? '◈ Show HUD' : '✦ Pure Spatial'}
          </button>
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
            title="Open Full-Platform AitherNet Universe, L0-L12 NeuralNet & AitherPulse (WS4)"
            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <Network className="h-3 w-3 text-sky-300" />
            <span>NeuralNet · WS4</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('fabric'); onSelectVerb?.('fabric')
              onRunAiPrompt?.(`Inspect FAIRIES GPU Cluster Fabric, NVML VRAM telemetry, and MicroScheduler routes for workspace ${org}`, 'fabric')
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/45"
          >
            <Zap className="h-3 w-3 text-sky-300" />
            <span>Fabric</span>
          </button>
          {onOpenSwarmBeadspace && (
            <button
              type="button"
              onClick={() => {
                onTrackAdaptive?.('swarms'); onSelectVerb?.('swarms')
                onOpenSwarmBeadspace()
              }}
              className="rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/45"
            >
              🐝 Swarms
            </button>
          )}
          {onOpenA30Engine && (
            <button
              type="button"
              data-fairies-a30-engine="true"
              onClick={() => { onTrackAdaptive?.('a30_a2a'); onOpenA30Engine(a30EngineUrl) }}
              title="Open live A2A Engine · a30.sh inside FAIRIES OS"
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              <Zap className="h-3 w-3 text-sky-300" />
              <span>A2A Engine · a30.sh</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('models'); onSelectVerb?.('models')
              onOpenGateway?.()
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/45"
          >
            <Cpu className="h-3 w-3 text-sky-300" />
            <span>Models / awzeal</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('mesh'); onSelectVerb?.('mesh')
              if (onOpenServerManager) onOpenServerManager()
              else onRunAiPrompt?.(`Inspect AitherMesh WireGuard RTT and awboot PXE cluster nodes for workspace ${org}`, 'mesh')
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/45"
          >
            <Server className="h-3 w-3 text-sky-300" />
            <span>Mesh / PXE</span>
          </button>
          {onOpenEarth && (
            <button
              type="button"
              onClick={() => {
                onTrackAdaptive?.('earth'); onSelectVerb?.('osint_earth')
                onOpenEarth()
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              <Globe2 className="h-3 w-3" />
              <span>OSINT / Earth</span>
            </button>
          )}
          {onOpenTerminal && (
            <button
              type="button"
              onClick={() => { onTrackAdaptive?.('terminal'); onOpenTerminal() }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 py-1 font-mono text-[10.5px] text-slate-200 hover:border-sky-400/45"
            >
              <Terminal className="h-3 w-3 text-sky-300" />
              <span>awsh</span>
            </button>
          )}
          {onSwitchTier && (
            <button
              type="button"
              onClick={() => onSwitchTier('uprizeos')}
              className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              ▲ Work OS
            </button>
          )}
        </div>
      </div>

      {/* Center stays 100% open & unobstructed for 1M WebGL2 Particles + Spatial Constellation + Spinning Planet Earth */}

      {/* Bottom Translucent GPU Fleet Telemetry Strip */}
      {!pureSpatial && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#07080B]/66 px-3.5 py-2 backdrop-blur-xl">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {cloudNodes.map((n) => (
              <button
                key={n.id}
                type="button"
                title={n.endpoint || n.name}
                onClick={() => onOpenServerManager?.()}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.10] bg-[#0C0E14]/82 px-2.5 py-1.5 text-left transition hover:border-sky-400/45"
              >
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                <span className="text-[11px] font-semibold text-white">{n.name}</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {n.gpu || n.role || n.status}
                  {typeof n.latencyMs === 'number' ? ` · ${n.latencyMs}ms` : ''}
                </span>
              </button>
            ))}
            {fleetWorkers.map((w) => (
              <button
                key={w.id}
                type="button"
                title={w.displayUrl}
                onClick={() => onOpenGateway?.()}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.10] bg-[#0C0E14]/82 px-2.5 py-1.5 text-left transition hover:border-sky-400/45"
              >
                <span className={`h-2 w-2 rounded-full ${w.online ? 'bg-sky-400' : 'bg-slate-500'}`} />
                <span className="text-[11px] font-semibold text-white">{w.displayLabel}</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {w.online ? `${w.latency_ms}ms` : w.cf_colo || 'ready'}
                </span>
              </button>
            ))}
            {cloudNodes.length === 0 && fleetWorkers.length === 0 && (
              <button
                type="button"
                onClick={() => void refreshTelemetry()}
                className="flex items-center gap-2 font-mono text-[10.5px] text-slate-300 hover:text-white"
              >
                <Network className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  {cloudCluster?.live
                    ? `w/${org} · ${cloudCluster.agents.length} A2A agents · ${cloudCluster.mcpServers.length} MCP servers`
                    : 'GPU Cluster Fabric ready — click Probe or select any capability above'}
                </span>
              </button>
            )}
            {triageResult && (
              <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 font-mono text-[10px] text-sky-200">
                <Zap className="h-3 w-3" />
                <span>
                  {triageResult.ok ? 'Swarm100K Live' : 'Swarm Checked'}
                  {triageResult.cf_colo ? ` · ${triageResult.cf_colo}` : ''}
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void refreshTelemetry()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/45"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Probe</span>
            </button>
            <button
              type="button"
              disabled={triageBusy}
              onClick={() => void runQuickClusterDispatch()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-2.5 py-1 text-[10.5px] font-bold text-[#03101E] hover:brightness-110 disabled:opacity-50"
            >
              {triageBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
              <span>Dispatch Swarm100K</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
