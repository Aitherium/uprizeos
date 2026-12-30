'use client'

/**
 * Z3 Floating DarkGlass Operator Inspector Window for FAIRIES Platform NeuralNet.
 *
 * Strictly obeys LAW #0 (real draggable, minimizable, closable floating OS window,
 * never a static webpage panel) and Aitherium Engineering Dark Glass (`Inter` +
 * `JetBrains Mono`, Obsidian `#07080B`/`#0C0E14`, Electric Blue `#38BDF8`, Amber
 * `#F5A642`, Crimson `#EF4444`, zero cyan/teal).
 */

import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Layers,
  Minus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import {
  LAYER_LABELS,
  NEURAL_COLORS,
  nodeHealthColor,
  postNeuralNetVerb,
  type NeuralDeepLink,
  type NeuralNetFrameV1,
  type NeuralNode,
  type NeuralVerbResult,
} from './neuralnet-engine'

export interface NeuralNetInspectorWindowProps {
  frame: NeuralNetFrameV1
  node: NeuralNode
  blastRadiusActive: boolean
  onToggleBlastRadius: () => void
  onNavigateNode: (nodeId: string) => void
  onEnterLayer: (layerId: string) => void
  onDeepLink: (surface: NeuralDeepLink['surface'], node: NeuralNode) => void
  onRefreshSnapshot: () => void
  onClose: () => void
}

export function NeuralNetInspectorWindow({
  frame,
  node,
  blastRadiusActive,
  onToggleBlastRadius,
  onNavigateNode,
  onEnterLayer,
  onDeepLink,
  onRefreshSnapshot,
  onClose,
}: NeuralNetInspectorWindowProps) {
  const [minimized, setMinimized] = useState(false)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)
  const [verbBusy, setVerbBusy] = useState<string | null>(null)
  const [verbResult, setVerbResult] = useState<NeuralVerbResult | null>(null)

  const nodeMap = useMemo(() => new Map(frame.nodes.map((n) => [n.id, n])), [frame.nodes])

  const relatedPain = useMemo(() => {
    const pts = frame.pulse?.pain_points || []
    const exact = pts.filter((p) => p.target_node_id === node.id)
    if (exact.length > 0) return exact
    if (node.id === 'mesh:aitherium-core' || node.id === 'svc:Pulse' || node.kind === 'layer') {
      return pts.slice(0, 4)
    }
    return []
  }, [frame.pulse, node.id, node.kind])

  const depsNodes = useMemo(
    () => (node.deps || []).map((id) => nodeMap.get(id)).filter((n): n is NeuralNode => Boolean(n)),
    [node.deps, nodeMap],
  )
  const dependentNodes = useMemo(
    () => (node.dependents || []).map((id) => nodeMap.get(id)).filter((n): n is NeuralNode => Boolean(n)),
    [node.dependents, nodeMap],
  )

  const onHeaderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return
      e.currentTarget.setPointerCapture(e.pointerId)
      dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y }
    },
    [pos.x, pos.y],
  )

  const onHeaderPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setPos({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy })
  }, [])

  const onHeaderPointerUp = useCallback(() => {
    dragRef.current = null
  }, [])

  const runVerb = useCallback(
    async (action: string, payload: Record<string, unknown>) => {
      setVerbBusy(action)
      setVerbResult(null)
      const res = await postNeuralNetVerb(action, payload)
      setVerbResult(res)
      setVerbBusy(null)
      if (res.ok && (action === 'ack_pain' || action === 'snooze_pain' || action === 'resolve_pain')) {
        onRefreshSnapshot()
      }
    },
    [onRefreshSnapshot],
  )

  const accent = nodeHealthColor(node)
  const history = frame.pulse?.history || []
  const sparkPath = useMemo(() => {
    if (history.length < 2) return ''
    const w = 220
    const h = 34
    return history
      .map((s, idx) => {
        const x = (idx / Math.max(1, history.length - 1)) * w
        const pct = Math.max(0, Math.min(100, s.cpu || s.mem || 0))
        const y = h - (pct / 100) * (h - 4) - 2
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  }, [history])

  return (
    <div
      data-neuralnet-inspector="true"
      data-inspected-node={node.id}
      className="pointer-events-auto fixed right-5 top-[88px] z-[38] flex flex-col overflow-hidden rounded-xl border border-white/[0.11] bg-[#090B11]/95 text-slate-100 shadow-[0_24px_72px_rgba(0,0,0,0.78)] backdrop-blur-2xl"
      style={{
        width: minimized ? 290 : 'min(392px, calc(100vw - 32px))',
        maxHeight: minimized ? 46 : 'calc(100vh - 204px)',
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)',
      }}
    >
      {/* Draggable OS Window Titlebar */}
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        className="flex cursor-grab select-none items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0C0E14]/95 px-3 py-2 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
          />
          <span className="truncate text-[12.5px] font-semibold tracking-tight text-slate-100">
            {node.label}
          </span>
          <span className="shrink-0 rounded border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-300">
            {node.layer}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? 'Restore Inspector' : 'Minimize Inspector'}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-slate-400 transition hover:border-white/[0.1] hover:bg-white/[0.06] hover:text-slate-100"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close Inspector (Esc)"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-slate-400 transition hover:border-red-400/30 hover:bg-red-500/15 hover:text-red-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3.5 py-3 text-[12px]">
          {/* Identity & Status Row */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
              <span
                className="rounded px-1.5 py-0.5 font-semibold uppercase"
                style={{
                  backgroundColor: `${accent}1F`,
                  color: accent,
                  border: `1px solid ${accent}4D`,
                }}
              >
                {node.health}
              </span>
              <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-slate-300">
                {node.kind}
              </span>
              <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-slate-400">
                {LAYER_LABELS[node.layer] || node.layer}
              </span>
              {node.port ? (
                <span className="rounded border border-sky-400/25 bg-sky-500/10 px-1.5 py-0.5 text-sky-300">
                  :{node.port}
                </span>
              ) : null}
              {node.gpu ? (
                <span className="rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                  GPU{node.vram_gb ? ` · ${node.vram_gb}GB` : ''}
                </span>
              ) : null}
            </div>
            <p className="text-[12px] leading-relaxed text-slate-300">{node.role}</p>
            {(node.container || node.model || node.unit_status) && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10.5px] text-slate-400">
                {node.container ? <span>ctr: {node.container}</span> : null}
                {node.model ? <span className="text-amber-300/90">{node.model}</span> : null}
                {node.unit_status ? <span>unit: {node.unit_status}</span> : null}
              </div>
            )}
          </div>

          {/* Primary Action Strip */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleBlastRadius}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium transition ${
                blastRadiusActive
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border-white/[0.10] bg-white/[0.04] text-slate-200 hover:border-sky-400/35 hover:bg-sky-500/10'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {blastRadiusActive ? 'Blast Radius ON' : 'Blast Radius'}
            </button>
            <button
              type="button"
              disabled={verbBusy !== null}
              onClick={() => void runVerb('probe_node', { node_id: node.id, host: node.host, port: node.port })}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] font-medium text-slate-200 transition hover:border-emerald-400/40 hover:bg-emerald-500/10 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${verbBusy === 'probe_node' ? 'animate-spin' : ''}`} />
              Probe Live
            </button>
            <button
              type="button"
              onClick={() => onDeepLink(node.deep_link.surface, node)}
              className="col-span-2 flex items-center justify-between rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-[11.5px] font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              <span className="flex items-center gap-1.5">
                {node.deep_link.surface === 'platform_silicon' ? (
                  <Cpu className="h-3.5 w-3.5" />
                ) : node.deep_link.surface === 'terminal' ? (
                  <Terminal className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {node.deep_link.label}
              </span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </button>
          </div>

          {verbResult && (
            <div
              className={`rounded-lg border px-2.5 py-2 font-mono text-[10.5px] ${
                verbResult.ok
                  ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {verbResult.action === 'probe_node'
                ? verbResult.reachable
                  ? `REACHABLE ${verbResult.host ? `${verbResult.host}:${verbResult.port}` : ''} · ${verbResult.rtt_ms ?? 0}ms`
                  : verbResult.detail || `UNREACHABLE (${verbResult.rtt_ms ?? 0}ms)`
                : verbResult.summary || verbResult.error || `${verbResult.action}: ${verbResult.ok ? 'recorded' : 'failed'}`}
            </div>
          )}

          {/* Flux & Pulse Telemetry Card */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0C0E14] p-2.5">
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-sky-400" />
                Flux &amp; AitherPulse
              </span>
              <span className="text-slate-500">{frame.pulse?.source || 'telemetry'}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
              <div className="rounded border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <div className="text-[9.5px] text-slate-400">FLUX RPS</div>
                <div className="font-semibold text-sky-300">{node.flux_rps.toFixed(1)}/s</div>
              </div>
              <div className="rounded border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <div className="text-[9.5px] text-slate-400">INBOX</div>
                <div className={`font-semibold ${node.flux_inbox >= 250 ? 'text-amber-300' : 'text-slate-200'}`}>
                  {node.flux_inbox}
                </div>
              </div>
              <div className="rounded border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <div className="text-[9.5px] text-slate-400">DROPPED</div>
                <div className={`font-semibold ${node.flux_dropped > 0 ? 'text-red-400' : 'text-emerald-300'}`}>
                  {node.flux_dropped.toFixed(1)}/s
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 font-mono text-[10.5px] text-slate-300 tabular-nums">
              <span>CPU {frame.pulse?.cpu_percent ?? 0}%</span>
              <span>MEM {frame.pulse?.memory_percent ?? 0}%</span>
              <span>DSK {frame.pulse?.disk_percent ?? 0}%</span>
              <span>PAIN {((frame.pulse?.total_pain_score ?? 0) * 100).toFixed(0)}%</span>
            </div>
            {sparkPath && (
              <svg viewBox="0 0 220 34" className="mt-1.5 h-8 w-full overflow-visible">
                <path d={sparkPath} fill="none" stroke={NEURAL_COLORS.electricBlue} strokeWidth="1.5" />
              </svg>
            )}
          </div>

          {/* Active AitherPulse Pain Signals */}
          {relatedPain.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-red-500/30 bg-red-950/20 p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-red-300">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  AitherPulse Pain ({relatedPain.length})
                </span>
              </div>
              {relatedPain.map((pt) => (
                <div key={pt.id} className="space-y-1.5 rounded-md border border-white/[0.08] bg-[#090B11]/85 p-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[11.5px] font-medium text-slate-100">{pt.message}</div>
                    <span className="shrink-0 rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] text-red-300 tabular-nums">
                      {(pt.severity * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <button
                      type="button"
                      disabled={verbBusy !== null}
                      onClick={() => void runVerb('ack_pain', { pain_id: pt.id })}
                      className="rounded border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 text-slate-200 hover:border-sky-400/40 hover:text-sky-200"
                    >
                      {pt.acked ? 'Acked ✓' : 'Ack'}
                    </button>
                    <button
                      type="button"
                      disabled={verbBusy !== null}
                      onClick={() => void runVerb('snooze_pain', { pain_id: pt.id, minutes: 15 })}
                      className="rounded border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 text-slate-200 hover:border-amber-400/40 hover:text-amber-200"
                    >
                      {pt.snoozed ? 'Snoozed' : 'Snooze 15m'}
                    </button>
                    <button
                      type="button"
                      disabled={verbBusy !== null}
                      onClick={() => void runVerb('resolve_pain', { pain_id: pt.id })}
                      className="rounded border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200 hover:bg-emerald-500/20"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 1-Click Graph Traversal: Upstream Deps <- [Node] -> Downstream Dependents */}
          <div className="space-y-2 rounded-lg border border-white/[0.08] bg-[#0C0E14] p-2.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span>Graph Traversal</span>
              {node.kind !== 'layer' && LAYER_LABELS[node.layer] && (
                <button
                  type="button"
                  onClick={() => onEnterLayer(node.layer)}
                  className="flex items-center gap-1 text-sky-300 hover:text-sky-200"
                >
                  <Layers className="h-3 w-3" />
                  Focus {node.layer}
                </button>
              )}
            </div>
            <div>
              <div className="mb-1 flex items-center gap-1 font-mono text-[10px] text-amber-300/90">
                <ArrowUpRight className="h-3 w-3" />
                Upstream Deps ({depsNodes.length})
              </div>
              {depsNodes.length === 0 ? (
                <div className="font-mono text-[10.5px] text-slate-500">Root / no upstream deps</div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {depsNodes.slice(0, 12).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onNavigateNode(d.id)}
                      className="rounded border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10.5px] text-amber-200 transition hover:border-amber-300/60 hover:bg-amber-500/20"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="mb-1 flex items-center gap-1 font-mono text-[10px] text-violet-300/90">
                <ArrowDownRight className="h-3 w-3" />
                Downstream Dependents ({dependentNodes.length})
              </div>
              {dependentNodes.length === 0 ? (
                <div className="font-mono text-[10.5px] text-slate-500">Leaf / edge consumer</div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {dependentNodes.slice(0, 12).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onNavigateNode(d.id)}
                      className="rounded border border-violet-400/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10.5px] text-violet-200 transition hover:border-violet-300/60 hover:bg-violet-500/20"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Decision-Card-Gated Remediation */}
          <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2">
            <button
              type="button"
              disabled={verbBusy !== null}
              onClick={() => void runVerb('stage_remediation', { node_id: node.id, kind: 'ignis_triage' })}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[10.5px] text-slate-200 transition hover:border-amber-400/40 hover:bg-amber-500/10"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              Stage Ignis Triage
            </button>
            <span className="flex items-center gap-1 font-mono text-[10px] text-slate-500">
              <CheckCircle2 className="h-3 w-3 text-emerald-400/80" />
              Decision-Card gated
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
