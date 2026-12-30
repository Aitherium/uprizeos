'use client'

import { useCallback, useEffect, useState } from 'react'
import { Cpu, HardDrive, Loader2, Network, Play, RefreshCw, Zap } from 'lucide-react'
import { dispatchSwarmTriage, getEdgeWorkerTelemetry } from './platform-bridge'
import type { EdgeTriageResult, EdgeWorkerStatus, TelemetrySummaryResponse } from '@/lib/edge-triage'

export interface FairiesClusterSurfaceProps {
  onOpenSwarmBeadspace?: () => void
  onOpenTerminal?: () => void
  onReturnSpatial?: () => void
  onSwitchTier?: (tier: 'aitheros' | 'uprizeos') => void
}

const CLUSTER_PROFILES = [
  { id: 'dgx-spark-284b', label: 'DGX Spark · AitherApex 284B', vramGb: 128, bpw: 1.75, nodes: 1, runtime: 'awzeal-3fs' },
  { id: 'rtx5090-35b', label: 'RTX 5090 · AitherZeal 35B', vramGb: 32, bpw: 2.0, nodes: 1, runtime: 'awzeal-core' },
  { id: 'fleet-mesh-4x', label: '4-Node AitherMesh Pool', vramGb: 96, bpw: 1.75, nodes: 4, runtime: 'llama-rpc + 3fs' },
] as const

export function FairiesClusterSurface({
  onOpenSwarmBeadspace,
  onOpenTerminal,
  onReturnSpatial,
  onSwitchTier,
}: FairiesClusterSurfaceProps) {
  const [telemetry, setTelemetry] = useState<TelemetrySummaryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [profileId, setProfileId] = useState<string>(CLUSTER_PROFILES[0].id)
  const [contextLenK, setContextLenK] = useState(64)
  const [triagePrompt, setTriagePrompt] = useState('Verify KV-cache shard placement and rank mesh nodes')
  const [triageBusy, setTriageBusy] = useState(false)
  const [triageResult, setTriageResult] = useState<EdgeTriageResult | null>(null)

  const refreshTelemetry = useCallback(async () => {
    setLoading(true)
    try {
      const t = await getEdgeWorkerTelemetry()
      setTelemetry(t)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshTelemetry()
  }, [refreshTelemetry])

  const selectedProfile = CLUSTER_PROFILES.find((p) => p.id === profileId) ?? CLUSTER_PROFILES[0]
  const estKvGb = Math.max(0.8, Number(((contextLenK * 0.14) / Math.max(1, selectedProfile.nodes)).toFixed(2)))
  const estWeightsGb = profileId === 'dgx-spark-284b' ? 62.1 : profileId === 'rtx5090-35b' ? 8.9 : 24.4
  const estHeadroomGb = Math.max(0, Number((selectedProfile.vramGb - estWeightsGb - estKvGb).toFixed(1)))

  const runClusterDispatch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!triagePrompt.trim() || triageBusy) return
    setTriageBusy(true)
    try {
      const res = await dispatchSwarmTriage({
        target: 'swarm100k',
        prompt: triagePrompt.trim(),
        items: [
          { agent_id: 'node-rtx5090', payload: `RTX 5090 ${selectedProfile.runtime} ready` },
          { agent_id: 'node-spark', payload: `DGX Spark ${estWeightsGb}GB weights + ${estKvGb}GB KV` },
        ],
      })
      setTriageResult(res)
    } finally {
      setTriageBusy(false)
    }
  }

  return (
    <div
      data-fairies-cluster-surface="true"
      className="pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-[#07080B]/94 text-[#EEF4F8]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0C0E14]/95 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-sm text-amber-300">
            ✦
          </span>
          <div>
            <div className="text-xs font-bold tracking-wide text-white">
              FAIRIES · AI Supercomputer &amp; GPU Cluster OS
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              awboot PXE · awzeal-3fs KV Fabric · MoLoRA · Swarm100K Edge Compute
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void refreshTelemetry()}
            className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Probe Fabric</span>
          </button>
          {onOpenSwarmBeadspace && (
            <button
              type="button"
              onClick={onOpenSwarmBeadspace}
              className="rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/45"
            >
              🐝 Swarm Graph
            </button>
          )}
          {onOpenTerminal && (
            <button
              type="button"
              onClick={onOpenTerminal}
              className="rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/45"
            >
              &gt;_ awsh
            </button>
          )}
          {onReturnSpatial && (
            <button
              type="button"
              onClick={onReturnSpatial}
              className="rounded-lg border border-amber-400/45 bg-amber-500/18 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/28"
            >
              ✦ Spatial 1M + Earth
            </button>
          )}
          {onSwitchTier && (
            <button
              type="button"
              onClick={() => onSwitchTier('uprizeos')}
              className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              ▲ UprizeOS
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
        {/* Live Edge & Mesh Telemetry */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(telemetry?.edge_workers || []).map((w: EdgeWorkerStatus) => (
            <div
              key={w.id}
              className="rounded-xl border border-white/[0.08] bg-[#0C0E14] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Network className="h-3.5 w-3.5 text-sky-400" />
                  <span>{w.label}</span>
                </span>
                <span
                  className={`rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                    w.online
                      ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                      : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                  }`}
                >
                  {w.online ? `${w.latency_ms}ms` : 'Idle'}
                </span>
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-slate-400">{w.url}</div>
              <div className="mt-1 font-mono text-[10px] text-sky-300">
                {w.detail}{w.cf_colo ? ` · ${w.cf_colo}` : ''}
              </div>
            </div>
          ))}
        </div>

        {/* HPC VRAM & KV Fabric Planner */}
        <div className="rounded-2xl border border-white/[0.09] bg-[#0C0E14] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Cpu className="h-4 w-4 text-sky-400" />
              <span>HPC Cluster Memory &amp; 3FS KV-Cache Estimator</span>
            </div>
            <span className="font-mono text-[10px] text-amber-300">
              {selectedProfile.runtime} · {selectedProfile.bpw} bpw
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {CLUSTER_PROFILES.map((prof) => (
              <button
                key={prof.id}
                type="button"
                onClick={() => setProfileId(prof.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  profileId === prof.id
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-sky-400/35'
                }`}
              >
                {prof.label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
              <div className="font-mono text-[10px] text-slate-400">CONTEXT WINDOW</div>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="range"
                  min={8}
                  max={256}
                  step={8}
                  value={contextLenK}
                  onChange={(e) => setContextLenK(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
                <span className="font-mono text-xs font-bold text-sky-300">{contextLenK}K</span>
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
              <div className="font-mono text-[10px] text-slate-400">SHARDED WEIGHTS</div>
              <div className="mt-1 font-mono text-sm font-bold text-white">{estWeightsGb} GB</div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
              <div className="font-mono text-[10px] text-slate-400">KV CACHE / NODE</div>
              <div className="mt-1 font-mono text-sm font-bold text-sky-300">{estKvGb} GB</div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
              <div className="font-mono text-[10px] text-slate-400">VRAM HEADROOM</div>
              <div className="mt-1 font-mono text-sm font-bold text-sky-300">{estHeadroomGb} GB free</div>
            </div>
          </div>
        </div>

        {/* Swarm100K Cluster Dispatch */}
        <form onSubmit={(e) => void runClusterDispatch(e)} className="rounded-2xl border border-white/[0.09] bg-[#0C0E14] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-white">
            <HardDrive className="h-4 w-4 text-amber-300" />
            <span>Swarm100K Cluster Job Dispatch</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={triagePrompt}
              onChange={(e) => setTriagePrompt(e.target.value)}
              className="min-w-[220px] flex-1 rounded-xl border border-white/[0.12] bg-black/40 px-3 py-2 text-xs text-white focus:border-sky-400/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={triageBusy}
              className="flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#03101E] transition hover:brightness-110 disabled:opacity-50"
            >
              {triageBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              <span>{triageBusy ? 'Dispatching…' : 'Run on Swarm100K'}</span>
            </button>
          </div>
          {triageResult && (
            <div className="mt-3 rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 font-mono text-[11px] text-sky-100">
              <div className="flex items-center gap-1.5 font-bold">
                <Zap className="h-3.5 w-3.5 text-sky-300" />
                <span>
                  {triageResult.ok ? 'Cluster Dispatch Complete' : 'Cluster Fallback'} · target={triageResult.target || 'swarm100k'}
                  {triageResult.cf_colo ? ` · colo=${triageResult.cf_colo}` : ''}
                </span>
              </div>
              {triageResult.batch_merkle_sha256 && (
                <div className="mt-1 text-[10px] text-sky-300/80">
                  Merkle Receipt: {triageResult.batch_merkle_sha256}
                </div>
              )}
              {triageResult.error && (
                <div className="mt-1 text-[10px] text-amber-200">{triageResult.error}</div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
