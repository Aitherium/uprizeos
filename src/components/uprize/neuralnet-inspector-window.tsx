'use client'

/**
 * Z3 Floating DarkGlass Operator Inspector Window for FAIRIES Platform NeuralNet.
 *
 * Strictly obeys LAW #0 (real draggable, viewport-clamped, minimizable, closable
 * floating OS window — never a static webpage panel) and Aitherium Obsidian DarkGlass
 * (`Inter` + `JetBrains Mono`, `#07080b`/`#090b10`/`#0c0e13`, Electric Blue `#38bdf8`,
 * Amber `#f5a642`, Emerald `#34d399`, Danger `#f87171`/`#ef4444`, zero cyan/teal,
 * zero Apple traffic lights).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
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
  LAYER_META,
  LAYER_ORDER,
  NEURAL_COLORS,
  describeLayerFlux,
  describeNodeFlux,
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
  isEmbedded?: boolean
  topOffsetPx?: number
  canGoBack?: boolean
  onGoBack?: () => void
  onToggleBlastRadius: () => void
  onNavigateNode: (nodeId: string) => void
  onEnterLayer: (layerId: string) => void
  onDeepLink: (surface: NeuralDeepLink['surface'], node: NeuralNode) => void
  onRefreshSnapshot: () => void
  onClose: () => void
}

export function clampInspectorOffset(
  offset: { x: number; y: number },
  viewportW: number,
  viewportH: number,
  panelW: number,
  panelH: number,
  topAnchor: number,
  rightAnchor = 16,
): { x: number; y: number } {
  const minX = -(Math.max(0, viewportW - rightAnchor - panelW) - 12)
  const maxX = Math.max(0, rightAnchor - 8)
  const minY = -(Math.max(0, topAnchor - 12))
  const maxY = Math.max(0, viewportH - topAnchor - Math.min(panelH, 120) - 24)
  return {
    x: Math.max(Math.min(minX, 0), Math.min(maxX, offset.x)),
    y: Math.max(minY, Math.min(maxY, offset.y)),
  }
}

export function NeuralNetInspectorWindow({
  frame,
  node,
  blastRadiusActive,
  isEmbedded = false,
  topOffsetPx = 76,
  canGoBack = false,
  onGoBack,
  onToggleBlastRadius,
  onNavigateNode,
  onEnterLayer,
  onDeepLink,
  onRefreshSnapshot,
  onClose,
}: NeuralNetInspectorWindowProps) {
  const [minimized, setMinimized] = useState(false)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [verbBusy, setVerbBusy] = useState<string | null>(null)
  const [verbResult, setVerbResult] = useState<NeuralVerbResult | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [showAllDeps, setShowAllDeps] = useState(false)
  const [showAllDependents, setShowAllDependents] = useState(false)

  const panelRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    origX: number
    origY: number
  } | null>(null)

  // Clear transient action results and list expansion when switching to a different neuron
  useEffect(() => {
    setVerbResult(null)
    setShowAllDeps(false)
    setShowAllDependents(false)
  }, [node.id])

  // Re-clamp floating position smoothly on viewport resize so window never goes off-screen
  useEffect(() => {
    const onResize = () => {
      const rect = panelRef.current?.getBoundingClientRect()
      const parentRect = (panelRef.current?.offsetParent as HTMLElement | null)?.getBoundingClientRect()
      const vw = parentRect?.width || window.innerWidth
      const vh = parentRect?.height || window.innerHeight
      const pw = rect?.width || 384
      const ph = rect?.height || 420
      setPos((cur) => clampInspectorOffset(cur, vw, vh, pw, ph, topOffsetPx))
    }
    window.addEventListener('resize', onResize, { passive: true })
    return () => window.removeEventListener('resize', onResize)
  }, [topOffsetPx])

  const nodeMap = useMemo(() => new Map(frame.nodes.map((n) => [n.id, n])), [frame.nodes])
  const layerMap = useMemo(() => new Map(frame.layers.map((l) => [l.id, l])), [frame.layers])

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

  const nodeFluxDiag = useMemo(() => describeNodeFlux(node), [node])
  const layerInfo = LAYER_META[node.layer]
  const layerFluxDiag = useMemo(() => describeLayerFlux(node.layer, frame), [node.layer, frame])

  const onHeaderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Ignore synthetic event environments
      }
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origX: pos.x,
        origY: pos.y,
      }
    },
    [pos.x, pos.y],
  )

  const onHeaderPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return
      const dx = e.clientX - dragRef.current.startX
      const dy = e.clientY - dragRef.current.startY
      const rect = panelRef.current?.getBoundingClientRect()
      const parentRect = (panelRef.current?.offsetParent as HTMLElement | null)?.getBoundingClientRect()
      const vw = parentRect?.width || window.innerWidth
      const vh = parentRect?.height || window.innerHeight
      const pw = rect?.width || 384
      const ph = rect?.height || 420
      const clamped = clampInspectorOffset(
        { x: dragRef.current.origX + dx, y: dragRef.current.origY + dy },
        vw,
        vh,
        pw,
        ph,
        topOffsetPx,
      )
      setPos(clamped)
    },
    [topOffsetPx],
  )

  const onHeaderPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      try {
        e.currentTarget.releasePointerCapture(dragRef.current.pointerId)
      } catch {
        // Ignore if already released
      }
      dragRef.current = null
    }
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
  const sparkData = useMemo(() => {
    if (history.length < 2) return null
    const w = 220
    const h = 34
    const pts = history.map((s, idx) => {
      const x = (idx / Math.max(1, history.length - 1)) * w
      const pct = Math.max(0, Math.min(100, s.cpu || s.mem || 0))
      const y = h - (pct / 100) * (h - 6) - 3
      return { x, y, pct }
    })
    const line = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ')
    const area = `${line} L${w},${h} L0,${h} Z`
    const latest = pts[pts.length - 1]?.pct ?? 0
    return { line, area, latest }
  }, [history])

  const hasTechnicalDetails = Boolean(
    node.port || node.container || node.host || node.unit_status || node.metric,
  )
  const visibleDeps = showAllDeps ? depsNodes : depsNodes.slice(0, 10)
  const visibleDependents = showAllDependents ? dependentNodes : dependentNodes.slice(0, 10)
  const bottomClearance = isEmbedded ? 104 : 162

  return (
    <div
      ref={panelRef}
      role="region"
      aria-label={`NeuralNet Inspector: ${node.label}`}
      data-neuralnet-inspector="true"
      data-inspected-node={node.id}
      className="pointer-events-auto absolute right-4 z-[38] flex flex-col overflow-hidden rounded-2xl border border-white/[0.11] bg-[#090b10]/96 text-[#f1f5f9] shadow-[0_24px_68px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
      style={{
        top: topOffsetPx,
        width: minimized ? 286 : 'min(388px, calc(100% - 32px))',
        maxHeight: minimized ? 46 : `calc(100% - ${topOffsetPx + bottomClearance}px)`,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        contain: 'layout paint',
        fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)',
        backgroundColor: 'var(--dg-glass-bg, rgba(9, 11, 16, 0.96))',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
    >
      {/* Draggable Obsidian DarkGlass OS Window Titlebar */}
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={onHeaderPointerUp}
        onPointerCancel={onHeaderPointerUp}
        onDoubleClick={() => setMinimized((v) => !v)}
        className="flex cursor-grab select-none items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0c0e13]/95 px-3 py-2 active:cursor-grabbing"
        style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          {canGoBack && onGoBack && (
            <button
              type="button"
              onClick={onGoBack}
              aria-label="Previous inspected neuron"
              title="Back to previous neuron"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.04] text-[#94a3b8] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#38bdf8]/45 hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
          />
          <span className="truncate text-[12.5px] font-semibold tracking-tight text-[#f1f5f9]">
            {node.label}
          </span>
          <span className="shrink-0 rounded-[6px] border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#94a3b8]">
            {node.layer}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            aria-label={minimized ? 'Restore Inspector' : 'Minimize Inspector'}
            title={minimized ? 'Restore Inspector' : 'Minimize Inspector'}
            className="flex h-6 w-6 items-center justify-center rounded-lg border border-transparent text-[#94a3b8] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white/[0.12] hover:bg-white/[0.06] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inspector"
            title="Close Inspector (Esc)"
            className="flex h-6 w-6 items-center justify-center rounded-lg border border-transparent text-[#94a3b8] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#f87171]/35 hover:bg-[#f87171]/15 hover:text-[#f87171] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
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
                className="rounded-[6px] px-1.5 py-0.5 font-semibold uppercase"
                style={{
                  backgroundColor: `${accent}1F`,
                  color: accent,
                  border: `1px solid ${accent}4D`,
                }}
              >
                {node.health}
              </span>
              <span className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 text-[#f1f5f9]">
                {node.kind}
              </span>
              <span className="rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 text-[#94a3b8]">
                {LAYER_LABELS[node.layer] || node.layer}
              </span>
              {node.gpu ? (
                <span className="rounded-[6px] border border-[#f5a642]/35 bg-[#f5a642]/12 px-1.5 py-0.5 text-[#f5a642]">
                  Silicon{node.vram_gb ? ` · ${node.vram_gb}GB` : ''}
                </span>
              ) : null}
            </div>
            <p className="text-[12px] leading-relaxed text-[#f1f5f9]/90">{node.role}</p>
            {node.model && (
              <div className="font-mono text-[10.5px] text-[#f5a642]">Model · {node.model}</div>
            )}

            {/* Collapsible Runtime Details keeps raw ports / units out of default clutter */}
            {hasTechnicalDetails && (
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setDetailsOpen((v) => !v)}
                  aria-expanded={detailsOpen}
                  className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 font-mono text-[10px] text-[#94a3b8] transition duration-150 hover:bg-white/[0.05] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                >
                  {detailsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  <span>Runtime details</span>
                </button>
                {detailsOpen && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 rounded-lg border border-white/[0.07] bg-[#07080b]/85 px-2.5 py-1.5 font-mono text-[10px] text-[#94a3b8] tabular-nums">
                    {node.port ? <span>endpoint :{node.port}</span> : null}
                    {node.host ? <span>host {node.host}</span> : null}
                    {node.container ? <span>ctr {node.container}</span> : null}
                    {node.unit_status ? <span>unit {node.unit_status}</span> : null}
                    {node.metric ? <span>{node.metric}</span> : null}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Primary Action Strip */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleBlastRadius}
              aria-pressed={blastRadiusActive}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                blastRadiusActive
                  ? 'border-[#38bdf8]/55 bg-[#38bdf8]/18 text-[#f1f5f9]'
                  : 'border-white/[0.10] bg-white/[0.04] text-[#f1f5f9] hover:border-[#38bdf8]/40 hover:bg-[#38bdf8]/10'
              }`}
            >
              <Radio className="h-3.5 w-3.5 text-[#38bdf8]" />
              {blastRadiusActive ? 'Blast Radius ON' : 'Blast Radius'}
            </button>
            <button
              type="button"
              disabled={verbBusy !== null}
              onClick={() => void runVerb('probe_node', { node_id: node.id, host: node.host, port: node.port })}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#f1f5f9] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#34d399]/45 hover:bg-[#34d399]/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#34d399] ${verbBusy === 'probe_node' ? 'animate-spin' : ''}`} />
              Probe Live
            </button>
            <button
              type="button"
              onClick={() => onDeepLink(node.deep_link.surface, node)}
              className="col-span-2 flex items-center justify-between rounded-lg border border-[#38bdf8]/35 bg-[#38bdf8]/14 px-3 py-1.5 text-[11.5px] font-semibold text-[#f1f5f9] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#38bdf8]/60 hover:bg-[#38bdf8]/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              <span className="flex items-center gap-1.5">
                {node.deep_link.surface === 'platform_silicon' ? (
                  <Cpu className="h-3.5 w-3.5 text-[#f5a642]" />
                ) : node.deep_link.surface === 'terminal' ? (
                  <Terminal className="h-3.5 w-3.5 text-[#38bdf8]" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#38bdf8]" />
                )}
                {node.deep_link.label}
              </span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </button>
          </div>

          {verbResult && (
            <div
              role="status"
              className={`rounded-lg border px-2.5 py-2 font-mono text-[10.5px] ${
                verbResult.ok
                  ? 'border-[#34d399]/35 bg-[#34d399]/10 text-[#34d399]'
                  : 'border-[#f5a642]/40 bg-[#f5a642]/12 text-[#f5a642]'
              }`}
            >
              {verbResult.action === 'probe_node'
                ? verbResult.reachable
                  ? `Reachable · ${verbResult.rtt_ms ?? 0}ms round-trip`
                  : verbResult.detail || `Unreachable (${verbResult.rtt_ms ?? 0}ms)`
                : verbResult.summary || verbResult.error || `${verbResult.action}: ${verbResult.ok ? 'recorded' : 'failed'}`}
            </div>
          )}

          {/* L0–L12 Architecture Ladder & Human-Readable Layer Context */}
          <div
            data-inspector-layer-ladder="true"
            className="rounded-xl border border-white/[0.08] bg-[#0c0e13] p-2.5"
            style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
          >
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#94a3b8]">
              <span className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[#38bdf8]" />
                L0–L12 Stack Position
              </span>
              <span className="text-[#f1f5f9]">{layerFluxDiag.title}</span>
            </div>
            <div
              className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-0.5 py-1"
              role="group"
              aria-label="L0 to L12 layer selector"
            >
              {LAYER_ORDER.map((lid) => {
                const summary = layerMap.get(lid)
                const isCurrent = lid === node.layer
                const toneColor =
                  summary && (summary.flux_dropped > 0 || summary.pain_score >= 0.7 || summary.health === 'down')
                    ? NEURAL_COLORS.crimson
                    : summary && (summary.degraded_count > 0 || summary.pain_score >= 0.35)
                      ? NEURAL_COLORS.amber
                      : summary && summary.flux_rps > 0
                        ? NEURAL_COLORS.electricBlue
                        : '#334155'
                return (
                  <button
                    key={lid}
                    type="button"
                    onClick={() => onEnterLayer(lid)}
                    title={`${lid} · ${LAYER_LABELS[lid]} — ${LAYER_META[lid]?.shortDesc || ''}`}
                    aria-label={`Focus ${lid} ${LAYER_LABELS[lid]}`}
                    className={`flex h-5 flex-col items-center justify-center rounded-[6px] border font-mono text-[8px] transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                      isCurrent
                        ? 'border-[#38bdf8]/70 bg-[#38bdf8]/20 font-bold text-[#f1f5f9]'
                        : 'border-white/[0.06] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.18] hover:text-[#f1f5f9]'
                    }`}
                  >
                    <span
                      className="mb-0.5 h-1 w-2.5 rounded-full"
                      style={{ backgroundColor: toneColor, opacity: isCurrent ? 1 : 0.72 }}
                    />
                    <span>{lid.slice(1)}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-[#94a3b8]">
              {layerInfo ? `${layerInfo.shortDesc} ${layerInfo.fluxRole}` : layerFluxDiag.summary}
            </p>
            <div className="mt-1 font-mono text-[10px] tabular-nums text-[#7b8ba1]">
              {layerFluxDiag.fluxText}
            </div>
          </div>

          {/* Flux & AitherPulse Telemetry Card */}
          <div
            className="rounded-xl border border-white/[0.08] bg-[#0c0e13] p-2.5"
            style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
          >
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#94a3b8]">
              <span className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[#38bdf8]" />
                AitherFlux &amp; AitherPulse
              </span>
              <span className="text-[#7b8ba1]">{(frame.pulse?.source || 'telemetry').replace(/_/g, ' ')}</span>
            </div>

            {/* Plain-English Flux Diagnosis */}
            <div
              className={`mb-2 rounded-lg border px-2 py-1.5 text-[11px] ${
                nodeFluxDiag.tone === 'critical'
                  ? 'border-[#f87171]/35 bg-[#f87171]/10 text-[#f1f5f9]'
                  : nodeFluxDiag.tone === 'warn'
                    ? 'border-[#f5a642]/35 bg-[#f5a642]/10 text-[#f1f5f9]'
                    : 'border-white/[0.07] bg-[#07080b]/70 text-[#f1f5f9]'
              }`}
            >
              <div className="font-semibold">{nodeFluxDiag.headline}</div>
              <div className="mt-0.5 text-[10.5px] leading-snug text-[#94a3b8]">{nodeFluxDiag.detail}</div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <div className="text-[9.5px] text-[#94a3b8]">FLUX RPS</div>
                <div className="font-semibold text-[#38bdf8]">{node.flux_rps.toFixed(1)}/s</div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <div className="text-[9.5px] text-[#94a3b8]">INBOX</div>
                <div className={`font-semibold ${node.flux_inbox >= 250 ? 'text-[#f5a642]' : 'text-[#f1f5f9]'}`}>
                  {node.flux_inbox}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                <div className="text-[9.5px] text-[#94a3b8]">DROPPED</div>
                <div className={`font-semibold ${node.flux_dropped > 0 ? 'text-[#f87171]' : 'text-[#34d399]'}`}>
                  {node.flux_dropped.toFixed(1)}/s
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 font-mono text-[10.5px] tabular-nums text-[#94a3b8]">
              <span>CPU {frame.pulse?.cpu_percent ?? 0}%</span>
              <span>MEM {frame.pulse?.memory_percent ?? 0}%</span>
              <span>DSK {frame.pulse?.disk_percent ?? 0}%</span>
              <span>PAIN {((frame.pulse?.total_pain_score ?? 0) * 100).toFixed(0)}%</span>
            </div>
            {sparkData && (
              <div className="mt-1.5">
                <div className="mb-0.5 flex items-center justify-between font-mono text-[9.5px] tabular-nums text-[#7b8ba1]">
                  <span>Pulse load trend</span>
                  <span>{Math.round(sparkData.latest)}%</span>
                </div>
                <svg viewBox="0 0 220 34" className="h-8 w-full overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="nn-spark-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={NEURAL_COLORS.electricBlue} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={NEURAL_COLORS.electricBlue} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={sparkData.area} fill="url(#nn-spark-fill)" />
                  <path d={sparkData.line} fill="none" stroke={NEURAL_COLORS.electricBlue} strokeWidth="1.6" />
                </svg>
              </div>
            )}
          </div>

          {/* Active AitherPulse Pain Signals */}
          {relatedPain.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-[#f87171]/35 bg-[#f87171]/[0.08] p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#f87171]">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  AitherPulse Pain ({relatedPain.length})
                </span>
              </div>
              {relatedPain.map((pt) => (
                <div key={pt.id} className="space-y-1.5 rounded-lg border border-white/[0.08] bg-[#090b10]/90 p-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[11.5px] font-medium text-[#f1f5f9]">{pt.message}</div>
                    <span className="shrink-0 rounded-[6px] bg-[#f87171]/20 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#f87171]">
                      {(pt.severity * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <button
                      type="button"
                      disabled={verbBusy !== null}
                      onClick={() => void runVerb('ack_pain', { pain_id: pt.id })}
                      className="rounded-[6px] border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 text-[#f1f5f9] transition duration-150 hover:border-[#38bdf8]/45 hover:text-[#38bdf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      {pt.acked ? 'Acked' : 'Ack'}
                    </button>
                    <button
                      type="button"
                      disabled={verbBusy !== null}
                      onClick={() => void runVerb('snooze_pain', { pain_id: pt.id, minutes: 15 })}
                      className="rounded-[6px] border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 text-[#f1f5f9] transition duration-150 hover:border-[#f5a642]/45 hover:text-[#f5a642] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      {pt.snoozed ? 'Snoozed' : 'Snooze 15m'}
                    </button>
                    <button
                      type="button"
                      disabled={verbBusy !== null}
                      onClick={() => void runVerb('resolve_pain', { pain_id: pt.id })}
                      className="rounded-[6px] border border-[#34d399]/35 bg-[#34d399]/12 px-2 py-0.5 text-[#34d399] transition duration-150 hover:bg-[#34d399]/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 1-Click Graph Traversal: Upstream Deps <- [Node] -> Downstream Dependents */}
          <div
            className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0c0e13] p-2.5"
            style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
          >
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#94a3b8]">
              <span>Graph Traversal</span>
              {node.kind !== 'layer' && LAYER_LABELS[node.layer] && (
                <button
                  type="button"
                  onClick={() => onEnterLayer(node.layer)}
                  className="flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[#38bdf8] transition duration-150 hover:bg-[#38bdf8]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                >
                  <Layers className="h-3 w-3" />
                  Focus {node.layer}
                </button>
              )}
            </div>
            <div>
              <div className="mb-1 flex items-center gap-1 font-mono text-[10px] text-[#f5a642]">
                <ArrowUpRight className="h-3 w-3" />
                Upstream Deps ({depsNodes.length})
              </div>
              {depsNodes.length === 0 ? (
                <div className="font-mono text-[10.5px] text-[#7b8ba1]">Root neuron · no upstream dependencies</div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {visibleDeps.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onNavigateNode(d.id)}
                      className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#f5a642]/28 bg-[#f5a642]/10 px-2 py-0.5 font-mono text-[10.5px] text-[#f1f5f9] transition duration-150 hover:border-[#f5a642]/60 hover:bg-[#f5a642]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: nodeHealthColor(d) }}
                      />
                      <span>{d.label}</span>
                      <span className="text-[9px] text-[#94a3b8]">{d.layer}</span>
                    </button>
                  ))}
                  {depsNodes.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllDeps((v) => !v)}
                      className="rounded-[6px] border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#94a3b8] hover:text-[#f1f5f9]"
                    >
                      {showAllDeps ? 'Show less' : `+${depsNodes.length - 10} more`}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div>
              <div className="mb-1 flex items-center gap-1 font-mono text-[10px] text-[#a78bfa]">
                <ArrowDownRight className="h-3 w-3" />
                Downstream Dependents ({dependentNodes.length})
              </div>
              {dependentNodes.length === 0 ? (
                <div className="font-mono text-[10.5px] text-[#7b8ba1]">Edge consumer · no downstream dependents</div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {visibleDependents.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onNavigateNode(d.id)}
                      className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#a78bfa]/28 bg-[#a78bfa]/10 px-2 py-0.5 font-mono text-[10.5px] text-[#f1f5f9] transition duration-150 hover:border-[#a78bfa]/60 hover:bg-[#a78bfa]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: nodeHealthColor(d) }}
                      />
                      <span>{d.label}</span>
                      <span className="text-[9px] text-[#94a3b8]">{d.layer}</span>
                    </button>
                  ))}
                  {dependentNodes.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllDependents((v) => !v)}
                      className="rounded-[6px] border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#94a3b8] hover:text-[#f1f5f9]"
                    >
                      {showAllDependents ? 'Show less' : `+${dependentNodes.length - 10} more`}
                    </button>
                  )}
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
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[10.5px] text-[#f1f5f9] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#f5a642]/45 hover:bg-[#f5a642]/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[#f5a642]" />
              Stage Ignis Triage
            </button>
            <span className="flex items-center gap-1 font-mono text-[10px] text-[#7b8ba1]">
              <CheckCircle2 className="h-3 w-3 text-[#34d399]" />
              Decision-Card gated
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
