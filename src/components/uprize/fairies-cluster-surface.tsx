'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bot, Globe2, Loader2, Network, Play, RefreshCw, Terminal, Zap } from 'lucide-react'
import { dispatchSwarmTriage, getEdgeWorkerTelemetry } from './platform-bridge'
import type { EdgeTriageResult, EdgeWorkerStatus, TelemetrySummaryResponse } from '@/lib/edge-triage'

export interface FairiesClusterSurfaceProps {
  onOpenSwarmBeadspace?: () => void
  onOpenEarth?: () => void
  onOpenGateway?: () => void
  onOpenTerminal?: () => void
  onSwitchTier?: (tier: 'aitheros' | 'uprizeos') => void
}

export function FairiesClusterSurface({
  onOpenSwarmBeadspace,
  onOpenEarth,
  onOpenGateway,
  onOpenTerminal,
  onSwitchTier,
}: FairiesClusterSurfaceProps) {
  const [telemetry, setTelemetry] = useState<TelemetrySummaryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [pureSpatial, setPureSpatial] = useState(false)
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

  const runQuickClusterDispatch = async () => {
    if (triageBusy) return
    setTriageBusy(true)
    try {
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

  return (
    <div
      data-fairies-cluster-surface="true"
      className="pointer-events-none flex h-full w-full flex-col justify-between overflow-hidden bg-transparent text-[#EEF4F8]"
    >
      {/* Top Translucent Spatial HUD Bar */}
      <div className="pointer-events-auto flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#07080B]/62 px-3.5 py-2 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/45 bg-amber-500/15 text-sm text-amber-300">
            ✦
          </span>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-white">
              <span>FAIRIES · THE Spatial OS</span>
              <span className="rounded-full border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200">
                a30.sh
              </span>
            </div>
            <div className="font-mono text-[10px] text-slate-300">
              1M WebGL2 Particles · Planet Earth · Spatial Constellation · GPU Fleet
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5 pr-1">
          <button
            type="button"
            onClick={() => setPureSpatial((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              pureSpatial
                ? 'border-amber-400/55 bg-amber-500/20 text-amber-100'
                : 'border-white/[0.12] bg-white/[0.06] text-slate-200 hover:border-sky-400/45'
            }`}
          >
            {pureSpatial ? '◈ Show HUD' : '✦ Pure Spatial'}
          </button>
          {onOpenEarth && (
            <button
              type="button"
              onClick={onOpenEarth}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              <Globe2 className="h-3 w-3" />
              <span>Planet Earth</span>
            </button>
          )}
          {onOpenSwarmBeadspace && (
            <button
              type="button"
              onClick={onOpenSwarmBeadspace}
              className="rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/45"
            >
              🐝 Swarm100K
            </button>
          )}
          {onOpenGateway && (
            <button
              type="button"
              onClick={onOpenGateway}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/45"
            >
              <Bot className="h-3 w-3 text-sky-300" />
              <span>Gateway</span>
            </button>
          )}
          {onOpenTerminal && (
            <button
              type="button"
              onClick={onOpenTerminal}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-sky-400/45"
            >
              <Terminal className="h-3 w-3 text-sky-300" />
              <span>&gt;_ awsh</span>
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

      {/* Center stays 100% open & unobstructed for 1M WebGL2 Particles + Spatial Constellation + Spinning Planet Earth */}

      {/* Bottom Translucent GPU Fleet Telemetry Strip */}
      {!pureSpatial && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#07080B]/62 px-3.5 py-2 backdrop-blur-xl">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {fleetWorkers.map((w) => (
              <div
                key={w.id}
                title={w.displayUrl}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.10] bg-[#0C0E14]/82 px-2.5 py-1.5"
              >
                <Network className="h-3 w-3 text-sky-400" />
                <span className="text-[11px] font-semibold text-white">{w.displayLabel}</span>
                <span className="rounded-full border border-sky-400/35 bg-sky-500/14 px-1.5 py-0.5 font-mono text-[9px] text-sky-200">
                  {w.online ? `${w.latency_ms}ms` : 'Ready'}
                </span>
              </div>
            ))}
            {triageResult && (
              <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 font-mono text-[10px] text-sky-200">
                <Zap className="h-3 w-3" />
                <span>
                  {triageResult.ok ? 'Swarm100K OK' : 'Swarm Fallback'}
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
