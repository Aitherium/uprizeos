'use client'

/**
 * FAIRIES Navigable Full-Platform NeuralNet Universe + AitherPulse Canvas.
 *
 * Renders transparently over FAIRIES's 1M-particle WebGL2 starfield with:
 *  - 4-level Semantic Zoom (`Z0 Galaxy -> Z1 L0-L12 NeuralNet -> Z2 Constellation -> Z3 Floating Inspector`)
 *    with pan/zoom/scroll hysteresis (`ENTER_RATIO = 2.4`, `EXIT_RATIO = 0.55`)
 *  - 60fps high-DPI Canvas2D rendering of concentric L0-L12 orbital layers, curved
 *    dependency/Flux synapse arcs, glowing animated `NeuralFxQueue` light pulses,
 *    and LOD-decluttered `Inter` / `JetBrains Mono` labels
 *  - Path Breadcrumb (`AitherNet Universe > Aitherium Core > L6 Model Serving > ...`)
 *  - 5 Diagnostic Lenses (`Topology | Pulse Pain | Flux Traffic | Silicon | Agents`)
 *  - Live AitherPulse Vital Pill (click to fly straight to top active pain neuron!)
 *  - `⌘K` Neural Jump fuzzy search across all 250+ neurons, layers, GPUs, agents & alerts
 *  - Z3 Floating DarkGlass Operator Inspector with `Deps <- [Node] -> Dependents`
 *    1-click graph traversal, live Pulse actions, and bi-directional FAIRIES deep-links.
 *
 * Zero cyan / zero teal — pure Aitherium Engineering Dark Glass.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Command,
  Crosshair,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  DIAGNOSTIC_LENSES,
  INITIAL_ZOOM_STATE,
  LAYER_LABELS,
  NEURAL_COLORS,
  NeuralFxQueue,
  applyNeuralNetDelta,
  buildBreadcrumbs,
  buildFallbackNeuralNetFrame,
  computeBlastRadius,
  computeNeuralLayout,
  evaluateNodeLens,
  fetchNeuralNetDelta,
  fetchNeuralNetSnapshot,
  nodeHealthColor,
  reduceNeuralZoom,
  searchNeuralNodes,
  type DiagnosticLens,
  type NeuralDeepLink,
  type NeuralNetFrameV1,
  type NeuralNode,
  type NeuralZoomState,
  type PositionedNeuron,
  type ZoomLevel,
} from './neuralnet-engine'
import { NeuralNetInspectorWindow } from './neuralnet-inspector-window'

export interface NeuralNetUniverseCanvasProps {
  isEmbedded?: boolean
  onBackToOrbital: () => void
  onDeepLink: (surface: NeuralDeepLink['surface'], node: NeuralNode) => void
  onTelemetrySummary?: (summary: {
    servicesTotal: number
    fluxMailboxes: number
    painLevel: string
    activePain: number
    mode: string
  }) => void
}

export function NeuralNetUniverseCanvas({
  isEmbedded = false,
  onBackToOrbital,
  onDeepLink,
  onTelemetrySummary,
}: NeuralNetUniverseCanvasProps) {
  const [frame, setFrame] = useState<NeuralNetFrameV1>(() => buildFallbackNeuralNetFrame())
  const [zoomState, setZoomState] = useState<NeuralZoomState>(INITIAL_ZOOM_STATE)
  const [lens, setLens] = useState<DiagnosticLens>('topology')
  const [blastRadiusOn, setBlastRadiusOn] = useState(false)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [jumpOpen, setJumpOpen] = useState(false)
  const [jumpQuery, setJumpQuery] = useState('')
  const [jumpIdx, setJumpIdx] = useState(0)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const cameraRef = useRef({ x: 0, y: 0, k: 1, targetX: 0, targetY: 0, targetK: 1 })
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; camX: number; camY: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
  })
  const fxQueueRef = useRef<NeuralFxQueue>(new NeuralFxQueue(96))
  const seqRef = useRef<number>(0)
  const hoveredRef = useRef<string | null>(null)
  hoveredRef.current = hoveredId

  // Initial live snapshot + 2.5s incremental delta polling
  const refreshSnapshot = useCallback(async (force = false) => {
    const snap = await fetchNeuralNetSnapshot(force)
    if (snap) {
      seqRef.current = snap.seq
      setFrame(snap)
      onTelemetrySummary?.({
        servicesTotal: snap.totals.services_total,
        fluxMailboxes: snap.totals.flux_mailboxes,
        painLevel: snap.pulse.pain_level,
        activePain: snap.pulse.active_pain_signals,
        mode: snap.mode,
      })
    }
  }, [onTelemetrySummary])

  useEffect(() => {
    let alive = true
    void refreshSnapshot(true)
    const timer = window.setInterval(async () => {
      if (!alive) return
      if (seqRef.current <= 0) {
        await refreshSnapshot(false)
        return
      }
      const delta = await fetchNeuralNetDelta(seqRef.current)
      if (!alive || !delta) return
      seqRef.current = delta.seq
      setFrame((cur) => applyNeuralNetDelta(cur, delta))
      onTelemetrySummary?.({
        servicesTotal: delta.totals.services_total,
        fluxMailboxes: delta.totals.flux_mailboxes,
        painLevel: delta.pulse.pain_level,
        activePain: delta.pulse.active_pain_signals,
        mode: delta.mode,
      })
    }, 2500)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [refreshSnapshot, onTelemetrySummary])

  const nodeMap = useMemo(() => new Map(frame.nodes.map((n) => [n.id, n])), [frame.nodes])
  const layout = useMemo(() => computeNeuralLayout(frame, zoomState), [frame, zoomState])
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  const painNodeIds = useMemo(() => {
    const s = new Set<string>()
    for (const pt of frame.pulse?.pain_points || []) {
      if (!pt.snoozed && pt.target_node_id) s.add(pt.target_node_id)
    }
    return s
  }, [frame.pulse])

  const blast = useMemo(
    () => computeBlastRadius(frame.nodes, frame.edges, blastRadiusOn ? zoomState.inspectedNodeId : null),
    [frame.nodes, frame.edges, blastRadiusOn, zoomState.inspectedNodeId],
  )

  const breadcrumbs = useMemo(() => buildBreadcrumbs(zoomState, nodeMap), [zoomState, nodeMap])
  const inspectedNode = zoomState.inspectedNodeId ? nodeMap.get(zoomState.inspectedNodeId) || null : null
  const searchHits = useMemo(() => searchNeuralNodes(frame, jumpQuery, 14), [frame, jumpQuery])

  // Compute responsive fit scale whenever zoom level changes
  const computeFitScale = useCallback((lvl: ZoomLevel) => {
    const w = wrapRef.current?.clientWidth || 1280
    const h = wrapRef.current?.clientHeight || 800
    const span = lvl === 'neuralnet' ? 960 : lvl === 'constellation' ? 760 : 720
    return Math.max(0.45, Math.min(1.18, Math.min(w - 80, h - 180) / span))
  }, [])

  const resetCameraToFit = useCallback(
    (lvl: ZoomLevel, centerX = 0, centerY = 0) => {
      const k = computeFitScale(lvl)
      cameraRef.current.targetX = centerX
      cameraRef.current.targetY = centerY
      cameraRef.current.targetK = k
    },
    [computeFitScale],
  )

  useEffect(() => {
    resetCameraToFit(zoomState.level)
  }, [zoomState.level, zoomState.selectedLayer, resetCameraToFit])

  const navigateToNode = useCallback(
    (nodeId: string) => {
      const target = nodeMap.get(nodeId)
      if (!target) return
      setJumpOpen(false)
      setJumpQuery('')
      if (target.kind === 'mesh') {
        setZoomState({ level: 'universe', selectedLayer: null, inspectedNodeId: target.id, transition: 'out' })
        resetCameraToFit('universe')
        return
      }
      if (target.kind === 'layer') {
        setZoomState({ level: 'constellation', selectedLayer: target.layer, inspectedNodeId: target.id, transition: 'in' })
        resetCameraToFit('constellation')
        return
      }
      setZoomState({
        level: 'constellation',
        selectedLayer: LAYER_LABELS[target.layer] ? target.layer : 'L6',
        inspectedNodeId: target.id,
        transition: 'in',
      })
      resetCameraToFit('constellation')
    },
    [nodeMap, resetCameraToFit],
  )

  const handleEnterLayer = useCallback(
    (layerId: string) => {
      setZoomState((cur) => reduceNeuralZoom(cur, { type: 'enter_layer', layer: layerId }))
      resetCameraToFit('constellation')
    },
    [resetCameraToFit],
  )

  // Keyboard shortcuts: ⌘K / Ctrl+K Neural Jump, Esc closes jump -> inspector -> climbs up a level
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        e.stopPropagation()
        setJumpOpen((v) => !v)
        setJumpIdx(0)
        return
      }
      if (jumpOpen) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setJumpOpen(false)
          return
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setJumpIdx((i) => Math.min(Math.max(0, searchHits.length - 1), i + 1))
          return
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          setJumpIdx((i) => Math.max(0, i - 1))
          return
        }
        if (e.key === 'Enter' && searchHits[jumpIdx]) {
          e.preventDefault()
          navigateToNode(searchHits[jumpIdx].node.id)
          return
        }
        return
      }
      if (e.key === 'Escape') {
        if (zoomState.inspectedNodeId) {
          setZoomState((cur) => ({ ...cur, inspectedNodeId: null }))
          setBlastRadiusOn(false)
        } else if (zoomState.level !== 'universe') {
          setZoomState((cur) => reduceNeuralZoom(cur, { type: 'exit' }))
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [jumpOpen, jumpIdx, searchHits, navigateToNode, zoomState.inspectedNodeId, zoomState.level])

  // Screen <-> World hit-testing
  const pickNeuronAt = useCallback((clientX: number, clientY: number): PositionedNeuron | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    const cam = cameraRef.current
    const wx = (sx - rect.width / 2) / cam.k + cam.x
    const wy = (sy - rect.height / 2) / cam.k + cam.y

    let best: PositionedNeuron | null = null
    let bestDist = Infinity
    for (const p of layoutRef.current.neurons) {
      const dx = p.x - wx
      const dy = p.y - wy
      const d = Math.hypot(dx, dy)
      const hitR = Math.max(p.radius + 7, 13 / Math.max(0.5, cam.k))
      if (d <= hitR && d < bestDist) {
        best = p
        bestDist = d
      }
    }
    return best
  }, [])

  // Pointer & Wheel camera controls with hysteresis zoom transitions
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: cameraRef.current.targetX,
      camY: cameraRef.current.targetY,
    }
  }, [])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX
        const dy = e.clientY - dragRef.current.startY
        if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true
        cameraRef.current.targetX = dragRef.current.camX - dx / cameraRef.current.k
        cameraRef.current.targetY = dragRef.current.camY - dy / cameraRef.current.k
        return
      }
      const hit = pickNeuronAt(e.clientX, e.clientY)
      const nextId = hit ? hit.node.id : null
      if (nextId !== hoveredRef.current) setHoveredId(nextId)
    },
    [pickNeuronAt],
  )

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const wasMoved = dragRef.current.moved
      dragRef.current.active = false
      if (wasMoved) return
      const hit = pickNeuronAt(e.clientX, e.clientY)
      if (!hit) return
      const n = hit.node
      if (zoomState.level === 'universe' && n.id === 'mesh:aitherium-core') {
        setZoomState({ level: 'neuralnet', selectedLayer: null, inspectedNodeId: n.id, transition: 'in' })
        return
      }
      if (n.kind === 'layer') {
        setZoomState({ level: 'constellation', selectedLayer: n.layer, inspectedNodeId: n.id, transition: 'in' })
        return
      }
      setZoomState((cur) => ({ ...cur, inspectedNodeId: n.id }))
    },
    [pickNeuronAt, zoomState.level],
  )

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const hit = pickNeuronAt(e.clientX, e.clientY)
      if (!hit) {
        resetCameraToFit(zoomState.level)
        return
      }
      if (hit.node.kind === 'mesh') {
        setZoomState({ level: 'neuralnet', selectedLayer: null, inspectedNodeId: hit.node.id, transition: 'in' })
      } else if (LAYER_LABELS[hit.node.layer]) {
        setZoomState({ level: 'constellation', selectedLayer: hit.node.layer, inspectedNodeId: hit.node.id, transition: 'in' })
      }
    },
    [pickNeuronAt, resetCameraToFit, zoomState.level],
  )

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.13 : 0.885
      const nextK = Math.max(0.28, Math.min(3.8, cameraRef.current.targetK * factor))
      cameraRef.current.targetK = nextK
      const fitK = computeFitScale(zoomState.level)
      const hit = pickNeuronAt(e.clientX, e.clientY)
      const nextZoom = reduceNeuralZoom(zoomState, {
        type: 'gesture',
        k: nextK,
        fitK,
        nearNodeId: hit?.node.id || null,
        nearLayer: hit?.node.layer || null,
      })
      if (nextZoom.level !== zoomState.level || nextZoom.selectedLayer !== zoomState.selectedLayer) {
        setZoomState(nextZoom)
      }
    },
    [computeFitScale, pickNeuronAt, zoomState],
  )

  // 60fps High-DPI Spatial Render Loop
  useEffect(() => {
    let raf = 0
    let lastTs = performance.now()
    let emitAccum = 0

    const draw = (now: number) => {
      const dt = Math.min(0.06, (now - lastTs) / 1000)
      lastTs = now
      const canvas = canvasRef.current
      const wrap = wrapRef.current
      if (!canvas || !wrap) {
        raf = requestAnimationFrame(draw)
        return
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const cw = wrap.clientWidth
      const ch = wrap.clientHeight
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr)
        canvas.height = Math.round(ch * dpr)
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        raf = requestAnimationFrame(draw)
        return
      }

      // Smooth spring camera interpolation
      const cam = cameraRef.current
      const ease = 1 - Math.exp(-9.5 * dt)
      cam.x += (cam.targetX - cam.x) * ease
      cam.y += (cam.targetY - cam.y) * ease
      cam.k += (cam.targetK - cam.k) * ease

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cw, ch)

      // Subtle dark obsidian radial vignette so neurons pop cleanly over the 1M-particle WebGL2 starfield
      const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.12, cw / 2, ch / 2, Math.max(cw, ch) * 0.68)
      const innerAlpha = zoomState.level === 'universe' ? 0.36 : 0.56
      vig.addColorStop(0, `rgba(7, 8, 11, ${innerAlpha})`)
      vig.addColorStop(1, 'rgba(7, 8, 11, 0.82)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, cw, ch)

      ctx.save()
      ctx.translate(cw / 2, ch / 2)
      ctx.scale(cam.k, cam.k)
      ctx.translate(-cam.x, -cam.y)

      const curLayout = layoutRef.current
      const curHovered = hoveredRef.current
      const curSelected = zoomState.inspectedNodeId

      // 1. Concentric orbital guides
      for (const ring of curLayout.rings) {
        ctx.beginPath()
        ctx.arc(0, 0, ring.radius, 0, Math.PI * 2)
        ctx.strokeStyle = ring.color
        ctx.lineWidth = 1 / Math.max(0.6, cam.k)
        ctx.setLineDash([4, 6])
        ctx.stroke()
        ctx.setLineDash([])

        if (zoomState.level !== 'neuralnet') {
          ctx.font = '600 9.5px "JetBrains Mono", ui-monospace, monospace'
          ctx.fillStyle = 'rgba(148, 163, 184, 0.76)'
          ctx.textAlign = 'center'
          ctx.fillText(ring.label, 0, -ring.radius - 7)
        }
      }

      // 2. Visible synapse edges (curved quadratic arcs)
      const visibleEdges = frame.edges.filter((e) => curLayout.byId.has(e.from) && curLayout.byId.has(e.to))
      emitAccum += dt
      if (emitAccum >= 0.24 && visibleEdges.length > 0) {
        emitAccum = 0
        const hotCandidates = visibleEdges.filter((e) => e.hot || e.rps > 0 || e.kind === 'gpu' || e.kind === 'mesh')
        const pool = hotCandidates.length > 0 ? hotCandidates : visibleEdges
        const count = Math.min(3, pool.length)
        for (let i = 0; i < count; i++) {
          const e = pool[Math.floor(Math.random() * pool.length)]
          const color =
            e.kind === 'gpu'
              ? NEURAL_COLORS.amber
              : e.kind === 'a2a'
                ? NEURAL_COLORS.violet
                : NEURAL_COLORS.electricBlue
          fxQueueRef.current.emit(e.from, e.to, color, e.hot || e.rps > 0)
        }
      }

      for (const edge of visibleEdges) {
        const a = curLayout.byId.get(edge.from)
        const b = curLayout.byId.get(edge.to)
        if (!a || !b) continue
        const inFocus =
          (curSelected && (edge.from === curSelected || edge.to === curSelected)) ||
          (curHovered && (edge.from === curHovered || edge.to === curHovered)) ||
          (blast.focusId && blast.all.has(edge.from) && blast.all.has(edge.to))

        const mx = (a.x + b.x) * 0.5 - (b.y - a.y) * 0.11
        const my = (a.y + b.y) * 0.5 + (b.x - a.x) * 0.11

        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.quadraticCurveTo(mx, my, b.x, b.y)
        if (inFocus) {
          ctx.strokeStyle =
            edge.kind === 'gpu'
              ? 'rgba(245, 166, 66, 0.72)'
              : edge.kind === 'a2a'
                ? 'rgba(167, 139, 250, 0.72)'
                : 'rgba(56, 189, 248, 0.78)'
          ctx.lineWidth = 1.8 / Math.max(0.65, cam.k)
        } else {
          const baseAlpha = blast.focusId || lens === 'pulse_pain' ? 0.05 : edge.hot ? 0.24 : 0.11
          ctx.strokeStyle =
            edge.kind === 'gpu'
              ? `rgba(245, 166, 66, ${baseAlpha + 0.06})`
              : edge.kind === 'a2a'
                ? `rgba(167, 139, 250, ${baseAlpha + 0.04})`
                : `rgba(56, 189, 248, ${baseAlpha})`
          ctx.lineWidth = (edge.hot ? 1.15 : 0.75) / Math.max(0.65, cam.k)
        }
        ctx.stroke()
      }

      // 3. Animated 60fps synapse signal pulses (awkit FxQueue)
      const pulses = fxQueueRef.current.step(dt)
      for (const p of pulses) {
        const a = curLayout.byId.get(p.fromId)
        const b = curLayout.byId.get(p.toId)
        if (!a || !b) continue
        const t = p.progress
        const mx = (a.x + b.x) * 0.5 - (b.y - a.y) * 0.11
        const my = (a.y + b.y) * 0.5 + (b.x - a.x) * 0.11
        const inv = 1 - t
        const px = inv * inv * a.x + 2 * inv * t * mx + t * t * b.x
        const py = inv * inv * a.y + 2 * inv * t * my + t * t * b.y

        ctx.beginPath()
        ctx.arc(px, py, p.hot ? 3.1 : 2.1, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.shadowColor = p.color
        ctx.shadowBlur = p.hot ? 12 : 6
        ctx.fill()
        ctx.shadowBlur = 0
      }

      // 4. Neurons (nodes) + LOD-decluttered labels
      const pulseWave = 0.5 + 0.5 * Math.sin(now * 0.0045)
      for (const p of curLayout.neurons) {
        const { node, x, y, radius } = p
        const ev = evaluateNodeLens(node, lens, blast, painNodeIds)
        const isSel = node.id === curSelected
        const isHov = node.id === curHovered
        const color = nodeHealthColor(node)
        const alpha = isSel || isHov ? 1 : ev.opacity

        ctx.save()
        ctx.globalAlpha = alpha

        // Pain / Active ring pulse
        if (ev.ringColor || isSel || isHov) {
          const ringC = isSel ? NEURAL_COLORS.electricBlue : ev.ringColor || color
          ctx.beginPath()
          ctx.arc(x, y, radius + 4 + (ev.emphasized ? pulseWave * 4.5 : 1.5), 0, Math.PI * 2)
          ctx.strokeStyle = ringC
          ctx.lineWidth = isSel ? 2.2 : 1.5
          ctx.stroke()
        }

        // Core obsidian disc + crisp ring
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fillStyle =
          node.kind === 'mesh'
            ? '#0C1220'
            : p.isSatellite
              ? '#0B0D14'
              : '#090C13'
        ctx.fill()
        ctx.lineWidth = node.kind === 'mesh' || isSel ? 2.2 : 1.4
        ctx.strokeStyle = color
        ctx.shadowColor = color
        ctx.shadowBlur = isSel || isHov || ev.emphasized ? 16 : node.kind === 'mesh' ? 14 : 5
        ctx.stroke()
        ctx.shadowBlur = 0

        // Inner bright nucleus
        ctx.beginPath()
        ctx.arc(x, y, Math.max(2.2, radius * 0.36), 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()

        // LOD label decluttering: never draw 250 overlapping labels simultaneously
        const showLabel =
          isSel ||
          isHov ||
          zoomState.level === 'universe' ||
          zoomState.level === 'constellation' ||
          node.kind === 'mesh' ||
          node.kind === 'gpu' ||
          node.kind === 'layer' ||
          ev.emphasized ||
          (cam.k >= 1.35 && node.criticality === 'critical')

        if (showLabel) {
          ctx.font =
            node.kind === 'mesh' || isSel
              ? '600 11.5px Inter, system-ui, sans-serif'
              : '500 10px "JetBrains Mono", ui-monospace, monospace'
          ctx.textAlign = 'center'
          const lbl = node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label
          const tw = ctx.measureText(lbl).width
          const ly = y + radius + 13
          ctx.fillStyle = 'rgba(7, 8, 11, 0.84)'
          ctx.fillRect(x - tw / 2 - 4, ly - 9, tw + 8, 13)
          ctx.fillStyle = isSel || isHov ? NEURAL_COLORS.white : '#CBD5E1'
          ctx.fillText(lbl, x, ly)
        }

        ctx.restore()
      }

      ctx.restore()
      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [blast, frame.edges, lens, painNodeIds, zoomState.inspectedNodeId, zoomState.level])

  const topPain = useMemo(
    () => (frame.pulse?.pain_points || []).find((p) => !p.snoozed) || null,
    [frame.pulse],
  )

  const pulseDotColor =
    frame.pulse?.active_pain_signals > 0
      ? frame.pulse.pain_level === 'high' || frame.pulse.pain_level === 'critical'
        ? NEURAL_COLORS.crimson
        : NEURAL_COLORS.amber
      : NEURAL_COLORS.emerald

  return (
    <div
      ref={wrapRef}
      data-fairies-neuralnet="true"
      data-neuralnet-level={zoomState.level}
      data-neuralnet-lens={lens}
      className="pointer-events-auto absolute inset-0 z-[10] overflow-hidden select-none"
      style={{ fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)' }}
    >
      {/* Interactive Full-Bleed NeuralNet Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        className={`h-full w-full ${hoveredId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Top Floating DarkGlass Navigation & Lens Rail (single hairline strip, zero webpage bloat) */}
      <div className="pointer-events-none absolute inset-x-4 top-3 z-[22] flex flex-wrap items-center justify-between gap-2">
        {/* Left: Back + Breadcrumb Path */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/[0.10] bg-[#090B11]/90 px-2.5 py-1.5 shadow-xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => {
              if (zoomState.level !== 'universe') {
                setZoomState((cur) => reduceNeuralZoom(cur, { type: 'exit' }))
              } else {
                onBackToOrbital()
              }
            }}
            className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-slate-200 transition hover:border-sky-400/40 hover:text-sky-200"
          >
            <ArrowLeft className="h-3 w-3" />
            {zoomState.level === 'universe' ? 'Orbital' : 'Up'}
          </button>
          <div className="flex items-center gap-1 font-mono text-[11px]">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-600" />}
                <button
                  type="button"
                  onClick={() => {
                    if (crumb.nodeId) return
                    setZoomState({
                      level: crumb.level,
                      selectedLayer: crumb.layer || null,
                      inspectedNodeId: null,
                      transition: 'out',
                    })
                  }}
                  className={`rounded px-1.5 py-0.5 transition ${
                    idx === breadcrumbs.length - 1
                      ? 'bg-sky-500/15 font-semibold text-sky-200'
                      : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                  }`}
                >
                  {crumb.label}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Center: 5 Diagnostic Lenses */}
        <div
          data-neuralnet-lenses="true"
          className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-white/[0.10] bg-[#090B11]/90 p-1 shadow-xl backdrop-blur-xl"
        >
          {DIAGNOSTIC_LENSES.map((item) => {
            const active = lens === item.id
            return (
              <button
                key={item.id}
                type="button"
                title={item.hint}
                onClick={() => setLens(item.id)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-medium transition ${
                  active
                    ? item.id === 'pulse_pain'
                      ? 'bg-red-500/20 text-red-200 ring-1 ring-red-400/40'
                      : item.id === 'silicon'
                        ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                        : item.id === 'agents'
                          ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/40'
                          : 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        {/* Right: Live AitherPulse Pill + ⌘K Neural Jump */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-neuralnet-pulse-pill="true"
            onClick={() => {
              if (topPain) {
                setLens('pulse_pain')
                setBlastRadiusOn(true)
                navigateToNode(topPain.target_node_id)
              } else {
                navigateToNode('svc:Pulse')
              }
            }}
            title={topPain ? `Jump to active pain: ${topPain.message}` : 'Inspect AitherPulse vital signs'}
            className="flex items-center gap-2 rounded-xl border border-white/[0.10] bg-[#090B11]/90 px-3 py-1.5 font-mono text-[11px] tabular-nums text-slate-200 shadow-xl backdrop-blur-xl transition hover:border-sky-400/40"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: pulseDotColor, boxShadow: `0 0 8px ${pulseDotColor}` }}
            />
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            <span>
              Pulse {frame.pulse?.active_pain_signals > 0 ? `${frame.pulse.active_pain_signals} alert` : 'calm'}
            </span>
            <span className="hidden text-slate-500 xl:inline">
              · {frame.pulse?.cpu_percent ?? 0}% CPU · {frame.totals.flux_mailboxes} Flux
            </span>
          </button>

          <button
            type="button"
            data-neuralnet-jump-trigger="true"
            onClick={() => {
              setJumpOpen(true)
              setJumpIdx(0)
            }}
            className="flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-200 shadow-xl backdrop-blur-xl transition hover:bg-sky-500/25"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Jump</span>
            <kbd className="rounded border border-sky-300/30 bg-[#07080B]/70 px-1 py-0.2 text-[9.5px] text-sky-300">
              ⌘K
            </kbd>
          </button>
        </div>
      </div>

      {/* Bottom-Left Compact Zoom Level & Telemetry Strip (clear above bottom MMO bar / native hotbar) */}
      <div
        className={`pointer-events-auto absolute left-4 z-[20] flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.10] bg-[#090B11]/90 px-2.5 py-1.5 font-mono text-[10.5px] text-slate-300 shadow-xl backdrop-blur-xl ${
          isEmbedded ? 'bottom-[58px]' : 'bottom-[calc(var(--awnix-bottom-inset,60px)+58px)]'
        }`}
      >
        <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0C0E14] p-0.5">
          {(
            [
              { id: 'universe', label: 'Z0 Galaxy' },
              { id: 'neuralnet', label: 'Z1 L0–L12' },
              { id: 'constellation', label: `Z2 ${zoomState.selectedLayer || 'L6'}` },
            ] as const
          ).map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() =>
                setZoomState((cur) =>
                  reduceNeuralZoom(cur, { type: 'goto_level', level: z.id, layer: cur.selectedLayer || 'L6' }),
                )
              }
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                zoomState.level === z.id
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>

        <span className="text-slate-500">|</span>
        <span className="tabular-nums text-slate-300">
          {frame.totals.services_total} svcs · {frame.totals.edges_total} synapses · {frame.totals.meshes} mesh
          {frame.totals.meshes === 1 ? '' : 'es'}
        </span>
        <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[9.5px] uppercase tracking-wider text-sky-300">
          {frame.mode.replace(/_/g, ' ')}
        </span>
        <button
          type="button"
          onClick={() => resetCameraToFit(zoomState.level)}
          title="Recenter camera"
          className="rounded-md border border-white/[0.08] p-1 text-slate-400 hover:border-sky-400/35 hover:text-sky-200"
        >
          <Crosshair className="h-3 w-3" />
        </button>
      </div>

      {/* Z3 Floating DarkGlass Operator Inspector OS Window */}
      {inspectedNode && (
        <NeuralNetInspectorWindow
          frame={frame}
          node={inspectedNode}
          blastRadiusActive={blastRadiusOn}
          onToggleBlastRadius={() => setBlastRadiusOn((v) => !v)}
          onNavigateNode={navigateToNode}
          onEnterLayer={handleEnterLayer}
          onDeepLink={onDeepLink}
          onRefreshSnapshot={() => void refreshSnapshot(true)}
          onClose={() => {
            setZoomState((cur) => ({ ...cur, inspectedNodeId: null }))
            setBlastRadiusOn(false)
          }}
        />
      )}

      {/* ⌘K Neural Jump Fuzzy Command Palette */}
      {jumpOpen && (
        <div
          data-neuralnet-jump-modal="true"
          className="pointer-events-auto fixed inset-0 z-[45] flex items-start justify-center bg-black/55 pt-20 backdrop-blur-sm"
          onClick={() => setJumpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.12] bg-[#090B11]/98 shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-[#0C0E14] px-4 py-3">
              <Command className="h-4 w-4 text-sky-400" />
              <input
                autoFocus
                value={jumpQuery}
                onChange={(e) => {
                  setJumpQuery(e.target.value)
                  setJumpIdx(0)
                }}
                placeholder="Jump to any service, layer (L0–L12), GPU, agent, port, or Pulse pain…"
                className="flex-1 bg-transparent font-mono text-[12.5px] text-slate-100 placeholder-slate-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setJumpOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-1.5">
              {searchHits.length === 0 ? (
                <div className="px-3 py-6 text-center font-mono text-[11.5px] text-slate-500">
                  No matching neurons across {frame.nodes.length} indexed nodes.
                </div>
              ) : (
                searchHits.map((hit, idx) => {
                  const active = idx === jumpIdx
                  const c = nodeHealthColor(hit.node)
                  return (
                    <button
                      key={hit.node.id}
                      type="button"
                      onMouseEnter={() => setJumpIdx(idx)}
                      onClick={() => navigateToNode(hit.node.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition ${
                        active ? 'bg-sky-500/15 ring-1 ring-sky-400/35' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c }} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[12.5px] font-semibold text-slate-100">
                              {hit.node.label}
                            </span>
                            <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.2 font-mono text-[9.5px] text-slate-300">
                              {hit.node.layer}
                            </span>
                            {hit.node.port ? (
                              <span className="font-mono text-[10px] text-sky-300">:{hit.node.port}</span>
                            ) : null}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">{hit.node.role}</div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {hit.node.pain_score > 0 ? (
                          <span className="inline-flex items-center gap-1 text-red-300">
                            <AlertTriangle className="h-3 w-3" />
                            {hit.reason}
                          </span>
                        ) : (
                          hit.reason
                        )}
                      </span>
                    </button>
                  )
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0C0E14] px-4 py-2 font-mono text-[10px] text-slate-500">
              <span className="flex items-center gap-2">
                <Layers className="h-3 w-3 text-sky-400" />
                Click any neuron to inspect · Double-click layer to dive in · Wheel zooms Z0↔Z2
              </span>
              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-amber-400" />
                ↑↓ Enter · Esc
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
