'use client'

/**
 * FAIRIES Navigable Full-Platform NeuralNet Universe + AitherPulse Canvas.
 *
 * Renders transparently over FAIRIES's 1M-particle WebGL2 starfield with:
 *  - 4-level Semantic Zoom (`Z0 Galaxy -> Z1 L0-L12 NeuralNet -> Z2 Constellation -> Z3 Floating Inspector`)
 *    with pan/zoom/scroll hysteresis (`ENTER_RATIO = 2.4`, `EXIT_RATIO = 0.55`)
 *  - Silky 60fps HiDPI Canvas2D rendering (`ResizeObserver` + DPR cap <= 2, cached
 *    gradients/visible-edges, zero shadowBlur jank, tab-hidden & reduced-motion RAF pause,
 *    clean backing-store disposal on unmount)
 *  - Cursor-anchored smooth wheel zoom + damped inertia glide panning
 *  - Glassmorphic floating node tooltips + collapsible L0–L12 Flux & Synapse Legend
 *  - Path Breadcrumb (`AitherNet Universe > Aitherium Core > L6 Model Serving > ...`)
 *  - 5 Diagnostic Lenses (`Topology | Pulse Pain | Flux Traffic | Silicon | Agents`)
 *  - Live AitherPulse Vital Pill (click to fly straight to top active pain neuron)
 *  - `⌘K` Neural Jump fuzzy search across all neurons, layers, GPUs, agents & alerts
 *  - Z3 Floating DarkGlass Operator Inspector with viewport-safe docking (zero overlap)
 *
 * Zero cyan / zero teal — pure Aitherium Obsidian DarkGlass.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { registerGestureDismissHandler } from '../../lib/uprize-gestures'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Command,
  Crosshair,
  Layers,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  DIAGNOSTIC_LENSES,
  INITIAL_ZOOM_STATE,
  LAYER_LABELS,
  LAYER_META,
  LAYER_ORDER,
  NEURAL_COLORS,
  NeuralFxQueue,
  applyNeuralNetDelta,
  buildBreadcrumbs,
  buildFallbackNeuralNetFrame,
  computeBlastRadius,
  computeNeuralLayout,
  createCameraState,
  describeNodeFlux,
  evaluateNodeLens,
  fetchNeuralNetDelta,
  fetchNeuralNetSnapshot,
  nodeHealthColor,
  reduceNeuralZoom,
  searchNeuralNodes,
  stepDampedCamera,
  zoomCameraAtScreenPoint,
  type Camera2DState,
  type DiagnosticLens,
  type NeuralDeepLink,
  type NeuralNetFrameV1,
  type NeuralNode,
  type NeuralZoomState,
  type PositionedNeuron,
  type ZoomLevel,
} from './neuralnet-engine'
import {
  createLruMemoizer,
  getAdaptiveFrameBudgetMs,
  isPageHidden,
  scheduleVisibilityAwareInterval,
  subscribePageVisibility,
} from '@/lib/perf-budget'
import { NeuralNetInspectorWindow } from './neuralnet-inspector-window'

export const MAX_NEURAL_DPR = 2
export const NEURAL_IDLE_AFTER_MS = 1800

function readCanvasReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  const mediaMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const attrMatch =
    typeof document !== 'undefined' &&
    document.documentElement?.getAttribute('data-reduce-motion') === 'true'
  return mediaMatch || attrMatch
}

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
  const [hoveredInfo, setHoveredInfo] = useState<{ node: NeuralNode; screenX: number; screenY: number } | null>(null)
  const [legendOpen, setLegendOpen] = useState(false)
  const [jumpOpen, setJumpOpen] = useState(false)
  const [jumpQuery, setJumpQuery] = useState('')
  const [jumpIdx, setJumpIdx] = useState(0)
  const [nodeHistory, setNodeHistory] = useState<string[]>([])
  const [topRailClearance, setTopRailClearance] = useState(76)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const topRailRef = useRef<HTMLDivElement | null>(null)
  const jumpListRef = useRef<HTMLDivElement | null>(null)

  const viewportRef = useRef({ width: 1280, height: 800, dpr: 1 })
  const cameraRef = useRef<Camera2DState>({ ...createCameraState(1), y: 36, targetY: 36 })
  const dragRef = useRef<{
    active: boolean
    moved: boolean
    pointerId: number | null
    startX: number
    startY: number
    lastX: number
    lastY: number
    lastTs: number
    camX: number
    camY: number
  }>({
    active: false,
    moved: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTs: 0,
    camX: 0,
    camY: 0,
  })
  const fxQueueRef = useRef<NeuralFxQueue>(new NeuralFxQueue(96))
  const seqRef = useRef<number>(0)
  const wakeRenderRef = useRef<(() => void) | null>(null)
  const markActiveRef = useRef<(() => void) | null>(null)

  // Initial live snapshot + visibility-aware incremental delta polling (auto-pauses when hidden & backs off offline)
  const refreshSnapshot = useCallback(
    async (force = false): Promise<boolean> => {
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
        return true
      }
      return false
    },
    [onTelemetrySummary],
  )

  useEffect(() => {
    let alive = true
    void refreshSnapshot(true)
    const poller = scheduleVisibilityAwareInterval(
      async () => {
        if (!alive) return true
        if (seqRef.current <= 0) {
          return refreshSnapshot(false)
        }
        const delta = await fetchNeuralNetDelta(seqRef.current)
        if (!alive || !delta) return false
        seqRef.current = delta.seq
        setFrame((cur) => applyNeuralNetDelta(cur, delta))
        onTelemetrySummary?.({
          servicesTotal: delta.totals.services_total,
          fluxMailboxes: delta.totals.flux_mailboxes,
          painLevel: delta.pulse.pain_level,
          activePain: delta.pulse.active_pain_signals,
          mode: delta.mode,
        })
        return true
      },
      {
        intervalMs: 2500,
        hiddenMode: 'pause',
        preventOverlap: true,
        backoffOnError: true,
        maxBackoffMs: 30_000,
      },
    )
    return () => {
      alive = false
      poller.stop()
    }
  }, [refreshSnapshot, onTelemetrySummary])

  const nodeMap = useMemo(() => new Map(frame.nodes.map((n) => [n.id, n])), [frame.nodes])
  const layerMap = useMemo(() => new Map(frame.layers.map((l) => [l.id, l])), [frame.layers])
  const layout = useMemo(() => computeNeuralLayout(frame, zoomState), [frame, zoomState])
  const visibleEdges = useMemo(
    () => frame.edges.filter((e) => layout.byId.has(e.from) && layout.byId.has(e.to)),
    [frame.edges, layout],
  )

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

  // Sync live state into refs so the 60fps RAF loop never restarts on hover/delta ticks
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const visibleEdgesRef = useRef(visibleEdges)
  visibleEdgesRef.current = visibleEdges
  const blastRef = useRef(blast)
  blastRef.current = blast
  const lensRef = useRef(lens)
  lensRef.current = lens
  const painNodeIdsRef = useRef(painNodeIds)
  painNodeIdsRef.current = painNodeIds
  const zoomStateRef = useRef(zoomState)
  zoomStateRef.current = zoomState
  const hoveredIdRef = useRef<string | null>(null)
  hoveredIdRef.current = hoveredInfo?.node.id ?? null

  useEffect(() => {
    markActiveRef.current?.()
    wakeRenderRef.current?.()
  }, [layout, visibleEdges, blast, lens, painNodeIds, zoomState, hoveredInfo])

  // Observe top rail height so Z3 floating inspector never overlaps wrapped controls
  useEffect(() => {
    const rail = topRailRef.current
    if (!rail || typeof ResizeObserver === 'undefined') return
    const updateClearance = () => {
      const h = rail.getBoundingClientRect().height
      if (h > 0) setTopRailClearance(Math.ceil(h + 20))
    }
    updateClearance()
    const ro = new ResizeObserver(updateClearance)
    ro.observe(rail)
    return () => ro.disconnect()
  }, [])

  // Compute responsive fit scale with generous clearance for top rail & bottom chrome at 1280×800 and 1440×900
  const computeFitScale = useCallback((lvl: ZoomLevel) => {
    const w = viewportRef.current.width || wrapRef.current?.clientWidth || 1280
    const h = viewportRef.current.height || wrapRef.current?.clientHeight || 800
    const span = lvl === 'neuralnet' ? 960 : lvl === 'constellation' ? 740 : 720
    const usableW = Math.max(320, w - 96)
    const usableH = Math.max(260, h - 270)
    return Math.max(0.42, Math.min(1.12, Math.min(usableW, usableH) / span))
  }, [])

  const resetCameraToFit = useCallback(
    (lvl: ZoomLevel, centerX = 0, centerY?: number) => {
      const k = computeFitScale(lvl)
      const defaultCenterY = lvl === 'universe' ? 36 : lvl === 'neuralnet' ? 28 : 22
      const cam = cameraRef.current
      cam.targetX = centerX
      cam.targetY = centerY ?? defaultCenterY
      cam.targetK = k
      cam.vx = 0
      cam.vy = 0
      markActiveRef.current?.()
      wakeRenderRef.current?.()
    },
    [computeFitScale],
  )

  useEffect(() => {
    resetCameraToFit(zoomState.level)
  }, [zoomState.level, zoomState.selectedLayer, resetCameraToFit])

  const navigateToNode = useCallback(
    (nodeId: string, recordHistory = true) => {
      const target = nodeMap.get(nodeId)
      if (!target) return
      if (recordHistory && zoomStateRef.current.inspectedNodeId && zoomStateRef.current.inspectedNodeId !== nodeId) {
        setNodeHistory((prev) => [...prev.slice(-15), zoomStateRef.current.inspectedNodeId!])
      }
      setJumpOpen(false)
      setJumpQuery('')
      setHoveredInfo(null)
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

  const handleGoBackNode = useCallback(() => {
    setNodeHistory((prev) => {
      if (prev.length === 0) return prev
      const previousId = prev[prev.length - 1]
      queueMicrotask(() => navigateToNode(previousId, false))
      return prev.slice(0, -1)
    })
  }, [navigateToNode])

  const handleEnterLayer = useCallback(
    (layerId: string) => {
      setHoveredInfo(null)
      setZoomState((cur) => reduceNeuralZoom(cur, { type: 'enter_layer', layer: layerId }))
      resetCameraToFit('constellation')
    },
    [resetCameraToFit],
  )

  const stepZoomButton = useCallback(
    (factor: number) => {
      const { width, height } = viewportRef.current
      const nextK = zoomCameraAtScreenPoint(cameraRef.current, factor, width * 0.5, height * 0.5, width, height)
      const curZoom = zoomStateRef.current
      const fitK = computeFitScale(curZoom.level)
      const nextZoom = reduceNeuralZoom(curZoom, {
        type: 'gesture',
        k: nextK,
        fitK,
        nearNodeId: curZoom.inspectedNodeId,
        nearLayer: curZoom.selectedLayer,
      })
      if (nextZoom.level !== curZoom.level || nextZoom.selectedLayer !== curZoom.selectedLayer) {
        setZoomState(nextZoom)
      }
      markActiveRef.current?.()
      wakeRenderRef.current?.()
    },
    [computeFitScale],
  )

  // Keep selected Neural Jump search result scrolled into view
  useEffect(() => {
    if (!jumpOpen || !jumpListRef.current) return
    const activeEl = jumpListRef.current.querySelector<HTMLElement>(`[data-jump-idx="${jumpIdx}"]`)
    activeEl?.scrollIntoView?.({ block: 'nearest' })
  }, [jumpIdx, jumpOpen])

  // Keyboard shortcuts: ⌘K / Ctrl+K Neural Jump, Esc closes modal/legend/inspector/climbs up, +/-/0 zoom, L legend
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

      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) return

      if (e.key === 'Escape') {
        if (legendOpen) {
          setLegendOpen(false)
        } else if (zoomState.inspectedNodeId) {
          setZoomState((cur) => ({ ...cur, inspectedNodeId: null }))
          setBlastRadiusOn(false)
          setNodeHistory([])
        } else if (zoomState.level !== 'universe') {
          setZoomState((cur) => reduceNeuralZoom(cur, { type: 'exit' }))
        }
        return
      }

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault()
          stepZoomButton(1.22)
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault()
          stepZoomButton(0.82)
        } else if (e.key === '0') {
          e.preventDefault()
          resetCameraToFit(zoomStateRef.current.level)
        } else if (e.key.toLowerCase() === 'l') {
          e.preventDefault()
          setLegendOpen((v) => !v)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [jumpOpen, jumpIdx, searchHits, navigateToNode, zoomState.inspectedNodeId, zoomState.level, legendOpen, stepZoomButton, resetCameraToFit])

  // Native touchpad gestures (`3f_down` / `close`) dismiss Jump palette, Legend, or Z3 Inspector gracefully
  useEffect(() => {
    if (!jumpOpen && !legendOpen && !zoomState.inspectedNodeId) return
    const priority = jumpOpen ? 80 : 64
    return registerGestureDismissHandler('neuralnet:overlay', priority, () => {
      if (jumpOpen) {
        setJumpOpen(false)
        return true
      }
      if (legendOpen) {
        setLegendOpen(false)
        return true
      }
      if (zoomState.inspectedNodeId) {
        setZoomState((cur) => ({ ...cur, inspectedNodeId: null }))
        setBlastRadiusOn(false)
        setNodeHistory([])
        return true
      }
      return false
    })
  }, [jumpOpen, legendOpen, zoomState.inspectedNodeId])

  // Screen <-> World hit-testing
  const pickNeuronAt = useCallback((clientX: number, clientY: number): { hit: PositionedNeuron; sx: number; sy: number } | null => {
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
    return best ? { hit: best, sx, sy } : null
  }, [])

  // Native non-passive wheel listener for smooth cursor-anchored zoom (zero passive-listener console warnings!)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const sx = e.clientX - rect.left
      const sy = e.clientY - rect.top
      const normDelta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY
      const clampedDelta = Math.max(-160, Math.min(160, normDelta))
      const factor = Math.exp(-clampedDelta * (e.ctrlKey ? 0.0045 : 0.0018))

      const nextK = zoomCameraAtScreenPoint(cameraRef.current, factor, sx, sy, rect.width, rect.height)
      const curZoom = zoomStateRef.current
      const fitK = computeFitScale(curZoom.level)
      const picked = pickNeuronAt(e.clientX, e.clientY)
      const nextZoom = reduceNeuralZoom(curZoom, {
        type: 'gesture',
        k: nextK,
        fitK,
        nearNodeId: picked?.hit.node.id || null,
        nearLayer: picked?.hit.node.layer || null,
      })
      if (nextZoom.level !== curZoom.level || nextZoom.selectedLayer !== curZoom.selectedLayer) {
        setZoomState(nextZoom)
      }
      markActiveRef.current?.()
      wakeRenderRef.current?.()
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [computeFitScale, pickNeuronAt])

  // Pointer drag pan with damped release inertia
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointers may not support capture
    }
    cameraRef.current.vx = 0
    cameraRef.current.vy = 0
    dragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTs: performance.now(),
      camX: cameraRef.current.targetX,
      camY: cameraRef.current.targetY,
    }
    setHoveredInfo(null)
    markActiveRef.current?.()
    wakeRenderRef.current?.()
  }, [])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragRef.current.active) {
        const now = performance.now()
        const moveDt = Math.max(0.008, (now - dragRef.current.lastTs) / 1000)
        const totalDx = e.clientX - dragRef.current.startX
        const totalDy = e.clientY - dragRef.current.startY
        if (Math.hypot(totalDx, totalDy) > 4) dragRef.current.moved = true

        const stepDx = e.clientX - dragRef.current.lastX
        const stepDy = e.clientY - dragRef.current.lastY
        const k = Math.max(0.25, cameraRef.current.k)
        cameraRef.current.targetX = dragRef.current.camX - totalDx / k
        cameraRef.current.targetY = dragRef.current.camY - totalDy / k

        // Smooth velocity estimate in world units/sec for fluid glide inertia on release
        const instVx = -stepDx / (k * moveDt)
        const instVy = -stepDy / (k * moveDt)
        cameraRef.current.vx = Math.max(-1800, Math.min(1800, cameraRef.current.vx * 0.45 + instVx * 0.55))
        cameraRef.current.vy = Math.max(-1800, Math.min(1800, cameraRef.current.vy * 0.45 + instVy * 0.55))

        dragRef.current.lastX = e.clientX
        dragRef.current.lastY = e.clientY
        dragRef.current.lastTs = now
        markActiveRef.current?.()
        wakeRenderRef.current?.()
        return
      }
      const picked = pickNeuronAt(e.clientX, e.clientY)
      if (!picked) {
        if (hoveredIdRef.current !== null) setHoveredInfo(null)
        return
      }
      const { hit, sx, sy } = picked
      if (hoveredIdRef.current !== hit.node.id) {
        setHoveredInfo({ node: hit.node, screenX: sx, screenY: sy })
      } else {
        setHoveredInfo((prev) => (prev ? { ...prev, screenX: sx, screenY: sy } : { node: hit.node, screenX: sx, screenY: sy }))
      }
    },
    [pickNeuronAt],
  )

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const wasMoved = dragRef.current.moved
      const ptrId = dragRef.current.pointerId
      dragRef.current.active = false
      dragRef.current.pointerId = null
      if (ptrId !== null) {
        try {
          e.currentTarget.releasePointerCapture(ptrId)
        } catch {
          // Ignore if already released
        }
      }
      if (wasMoved) {
        // Decay stale velocity if user paused before lifting mouse
        if (performance.now() - dragRef.current.lastTs > 70) {
          cameraRef.current.vx = 0
          cameraRef.current.vy = 0
        }
        wakeRenderRef.current?.()
        return
      }
      cameraRef.current.vx = 0
      cameraRef.current.vy = 0
      const picked = pickNeuronAt(e.clientX, e.clientY)
      if (!picked) return
      const n = picked.hit.node
      if (zoomStateRef.current.level === 'universe' && n.id === 'mesh:aitherium-core') {
        setZoomState({ level: 'neuralnet', selectedLayer: null, inspectedNodeId: n.id, transition: 'in' })
        return
      }
      if (n.kind === 'layer') {
        setZoomState({ level: 'constellation', selectedLayer: n.layer, inspectedNodeId: n.id, transition: 'in' })
        return
      }
      setZoomState((cur) => ({ ...cur, inspectedNodeId: n.id }))
    },
    [pickNeuronAt],
  )

  const handlePointerCancel = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const ptrId = dragRef.current.pointerId
    dragRef.current.active = false
    dragRef.current.pointerId = null
    cameraRef.current.vx = 0
    cameraRef.current.vy = 0
    if (ptrId !== null) {
      try {
        e.currentTarget.releasePointerCapture(ptrId)
      } catch {
        // Ignore
      }
    }
  }, [])

  const handlePointerLeave = useCallback(() => {
    if (!dragRef.current.active && hoveredIdRef.current !== null) {
      setHoveredInfo(null)
    }
  }, [])

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const picked = pickNeuronAt(e.clientX, e.clientY)
      if (!picked) {
        resetCameraToFit(zoomStateRef.current.level)
        return
      }
      const n = picked.hit.node
      if (n.kind === 'mesh') {
        setZoomState({ level: 'neuralnet', selectedLayer: null, inspectedNodeId: n.id, transition: 'in' })
      } else if (LAYER_LABELS[n.layer]) {
        setZoomState({ level: 'constellation', selectedLayer: n.layer, inspectedNodeId: n.id, transition: 'in' })
      }
    },
    [pickNeuronAt, resetCameraToFit],
  )

  // 60fps active -> 30fps idle HiDPI Spatial Render Loop (ResizeObserver, visibility pause, reduced-motion, LRU text cache)
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let disposed = false
    let raf = 0
    let lastTs = performance.now()
    let lastPaintTs = 0
    let lastInteractionTs = performance.now()
    let emitAccum = 0
    let reduceMotion = readCanvasReducedMotion()
    let cachedVig: { w: number; h: number; level: ZoomLevel; grad: CanvasGradient } | null = null
    const textWidthCache = createLruMemoizer<string, number>(512)

    const measureCachedTextWidth = (font: string, text: string): number => {
      const key = `${font}|${text}`
      return textWidthCache.getOrCompute(key, () => {
        ctx.font = font
        return ctx.measureText(text).width
      })
    }

    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null

    const resizeBackingStore = () => {
      const cw = Math.max(1, Math.round(wrap.clientWidth))
      const ch = Math.max(1, Math.round(wrap.clientHeight))
      const dpr = Math.max(1, Math.min(MAX_NEURAL_DPR, window.devicePixelRatio || 1))
      viewportRef.current = { width: cw, height: ch, dpr }
      const targetW = Math.round(cw * dpr)
      const targetH = Math.round(ch * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
        cachedVig = null
      }
      lastPaintTs = 0
      scheduleDraw()
    }

    const paintFrame = (now: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now

      const { width: cw, height: ch, dpr } = viewportRef.current
      if (cw <= 0 || ch <= 0) return

      const cam = cameraRef.current
      const camMoving = stepDampedCamera(cam, dt, {
        reducedMotion: reduceMotion,
        dragging: dragRef.current.active,
      })

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cw, ch)

      const curZoom = zoomStateRef.current
      const curLayout = layoutRef.current
      const curEdges = visibleEdgesRef.current
      const curBlast = blastRef.current
      const curLens = lensRef.current
      const curPainIds = painNodeIdsRef.current
      const curHovered = hoveredIdRef.current
      const curSelected = curZoom.inspectedNodeId

      // Cached obsidian radial vignette so neurons pop cleanly over the WebGL2 starfield
      if (!cachedVig || cachedVig.w !== cw || cachedVig.h !== ch || cachedVig.level !== curZoom.level) {
        const vig = ctx.createRadialGradient(
          cw / 2,
          ch / 2,
          Math.min(cw, ch) * 0.12,
          cw / 2,
          ch / 2,
          Math.max(cw, ch) * 0.68,
        )
        const innerAlpha = curZoom.level === 'universe' ? 0.36 : 0.56
        vig.addColorStop(0, `rgba(7, 8, 11, ${innerAlpha})`)
        vig.addColorStop(1, 'rgba(7, 8, 11, 0.84)')
        cachedVig = { w: cw, h: ch, level: curZoom.level, grad: vig }
      }
      ctx.fillStyle = cachedVig.grad
      ctx.fillRect(0, 0, cw, ch)

      ctx.save()
      ctx.translate(cw / 2, ch / 2)
      ctx.scale(cam.k, cam.k)
      ctx.translate(-cam.x, -cam.y)

      // 1. Concentric orbital guides
      const ringLabelFont = '600 9.5px "JetBrains Mono", ui-monospace, monospace'
      for (const ring of curLayout.rings) {
        ctx.beginPath()
        ctx.arc(0, 0, ring.radius, 0, Math.PI * 2)
        ctx.strokeStyle = ring.color
        ctx.lineWidth = 1 / Math.max(0.6, cam.k)
        ctx.setLineDash([4, 6])
        ctx.stroke()
        ctx.setLineDash([])

        if (curZoom.level !== 'neuralnet') {
          ctx.font = ringLabelFont
          ctx.textAlign = 'center'
          const tw = measureCachedTextWidth(ringLabelFont, ring.label)
          const ry = -ring.radius - 8
          ctx.fillStyle = 'rgba(7, 8, 11, 0.84)'
          ctx.fillRect(-tw / 2 - 5, ry - 9, tw + 10, 13)
          ctx.fillStyle = 'rgba(148, 163, 184, 0.88)'
          ctx.fillText(ring.label, 0, ry)
        }
      }

      // 2. Visible synapse edges (curved quadratic arcs, zero per-frame filter allocations)
      if (!reduceMotion) {
        emitAccum += dt
        if (emitAccum >= 0.24 && curEdges.length > 0) {
          emitAccum = 0
          const count = Math.min(3, curEdges.length)
          for (let i = 0; i < count; i++) {
            const e = curEdges[Math.floor(Math.random() * curEdges.length)]
            const color =
              e.kind === 'gpu'
                ? NEURAL_COLORS.amber
                : e.kind === 'a2a'
                  ? NEURAL_COLORS.violet
                  : NEURAL_COLORS.electricBlue
            fxQueueRef.current.emit(e.from, e.to, color, e.hot || e.rps > 0)
          }
        }
      }

      for (const edge of curEdges) {
        const a = curLayout.byId.get(edge.from)
        const b = curLayout.byId.get(edge.to)
        if (!a || !b) continue
        const inFocus =
          (curSelected && (edge.from === curSelected || edge.to === curSelected)) ||
          (curHovered && (edge.from === curHovered || edge.to === curHovered)) ||
          (curBlast.focusId && curBlast.all.has(edge.from) && curBlast.all.has(edge.to))

        const mx = (a.x + b.x) * 0.5 - (b.y - a.y) * 0.11
        const my = (a.y + b.y) * 0.5 + (b.x - a.x) * 0.11

        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.quadraticCurveTo(mx, my, b.x, b.y)
        if (inFocus) {
          ctx.strokeStyle =
            edge.kind === 'gpu'
              ? 'rgba(245, 166, 66, 0.78)'
              : edge.kind === 'a2a'
                ? 'rgba(167, 139, 250, 0.78)'
                : 'rgba(56, 189, 248, 0.84)'
          ctx.lineWidth = 1.9 / Math.max(0.65, cam.k)
        } else {
          const baseAlpha = curBlast.focusId || curLens === 'pulse_pain' ? 0.05 : edge.hot ? 0.24 : 0.12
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

      // 3. Animated 60fps synapse signal pulses with smooth glowing comet tails (no expensive shadowBlur)
      if (!reduceMotion) {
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

          // Subtle trailing tail
          const tailT = Math.max(0, t - 0.08)
          const tailInv = 1 - tailT
          const tx = tailInv * tailInv * a.x + 2 * tailInv * tailT * mx + tailT * tailT * b.x
          const ty = tailInv * tailInv * a.y + 2 * tailInv * tailT * my + tailT * tailT * b.y
          ctx.beginPath()
          ctx.moveTo(tx, ty)
          ctx.lineTo(px, py)
          ctx.strokeStyle = p.color
          ctx.globalAlpha = p.hot ? 0.5 : 0.3
          ctx.lineWidth = p.hot ? 2.1 : 1.4
          ctx.stroke()

          // Outer soft halo
          ctx.beginPath()
          ctx.arc(px, py, p.hot ? 6.2 : 4.2, 0, Math.PI * 2)
          ctx.fillStyle = p.color
          ctx.globalAlpha = p.hot ? 0.24 : 0.16
          ctx.fill()

          // Crisp hot core
          ctx.beginPath()
          ctx.arc(px, py, p.hot ? 2.7 : 1.9, 0, Math.PI * 2)
          ctx.fillStyle = p.hot ? '#F1F5F9' : p.color
          ctx.globalAlpha = 0.96
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }

      // 4. Neurons (nodes) + LOD-decluttered labels (zero shadowBlur Gaussian stalls)
      const pulseWave = reduceMotion ? 0.4 : 0.5 + 0.5 * Math.sin(now * 0.0045)
      for (const p of curLayout.neurons) {
        const { node, x, y, radius } = p
        const ev = evaluateNodeLens(node, curLens, curBlast, curPainIds)
        const isSel = node.id === curSelected
        const isHov = node.id === curHovered
        const color = nodeHealthColor(node)
        const alpha = isSel || isHov ? 1 : ev.opacity

        ctx.save()
        ctx.globalAlpha = alpha

        // Lightweight luminous ambient halo (replaces costly shadowBlur for rock-solid 60fps)
        if (isSel || isHov || ev.emphasized || node.kind === 'mesh') {
          ctx.beginPath()
          ctx.arc(x, y, radius + (isSel || isHov ? 9 : 6), 0, Math.PI * 2)
          ctx.fillStyle = `${color}22`
          ctx.fill()
        }

        // Pain / Active ring pulse
        if (ev.ringColor || isSel || isHov) {
          const ringC = isSel ? NEURAL_COLORS.electricBlue : ev.ringColor || color
          ctx.beginPath()
          ctx.arc(x, y, radius + 4 + (ev.emphasized ? pulseWave * 4.2 : 1.5), 0, Math.PI * 2)
          ctx.strokeStyle = ringC
          ctx.lineWidth = isSel ? 2.1 : 1.4
          ctx.stroke()
        }

        // Core obsidian disc + crisp 1.4-2.2px rim
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fillStyle =
          node.kind === 'mesh' ? '#0C1220' : p.isSatellite ? '#0B0D14' : '#090B10'
        ctx.fill()
        ctx.lineWidth = node.kind === 'mesh' || isSel ? 2.2 : 1.4
        ctx.strokeStyle = color
        ctx.stroke()

        // Inner bright nucleus
        ctx.beginPath()
        ctx.arc(x, y, Math.max(2.2, radius * 0.36), 0, Math.PI * 2)
        ctx.fillStyle = isHov || isSel ? NEURAL_COLORS.white : color
        ctx.fill()

        // LOD label decluttering: never draw 250 overlapping labels simultaneously
        const showLabel =
          isSel ||
          isHov ||
          curZoom.level === 'universe' ||
          curZoom.level === 'constellation' ||
          node.kind === 'mesh' ||
          node.kind === 'gpu' ||
          node.kind === 'layer' ||
          ev.emphasized ||
          (cam.k >= 1.35 && node.criticality === 'critical')

        if (showLabel) {
          const labelFont =
            node.kind === 'mesh' || isSel
              ? '600 11.5px Inter, system-ui, sans-serif'
              : '500 10px "JetBrains Mono", ui-monospace, monospace'
          ctx.font = labelFont
          ctx.textAlign = 'center'
          const lbl = node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label
          const tw = measureCachedTextWidth(labelFont, lbl)
          const ly = y + radius + 13
          ctx.fillStyle = 'rgba(7, 8, 11, 0.86)'
          ctx.fillRect(x - tw / 2 - 4, ly - 9, tw + 8, 13)
          ctx.fillStyle = isSel || isHov ? NEURAL_COLORS.white : '#CBD5E1'
          ctx.fillText(lbl, x, ly)
        }

        ctx.restore()
      }

      ctx.restore()

      if (!reduceMotion || camMoving) {
        raf = requestAnimationFrame(tick)
      }
    }

    const tick = (now: number) => {
      raf = 0
      if (disposed || isPageHidden()) return
      const cam = cameraRef.current
      const isIdle =
        !dragRef.current.active &&
        Math.abs(cam.vx) <= 0.6 &&
        Math.abs(cam.vy) <= 0.6 &&
        Math.abs(cam.targetX - cam.x) <= 0.1 &&
        Math.abs(cam.targetY - cam.y) <= 0.1 &&
        Math.abs(cam.targetK - cam.k) <= 0.001 &&
        now - lastInteractionTs > NEURAL_IDLE_AFTER_MS
      const budgetMs = getAdaptiveFrameBudgetMs({
        idle: isIdle,
        hidden: false,
        reducedMotion: reduceMotion,
      })
      if (Number.isFinite(budgetMs) && lastPaintTs > 0 && now - lastPaintTs < budgetMs - 1) {
        raf = requestAnimationFrame(tick)
        return
      }
      lastPaintTs = now
      paintFrame(now)
    }

    const scheduleDraw = () => {
      if (disposed || isPageHidden()) return
      if (raf) return
      lastTs = performance.now()
      raf = requestAnimationFrame(tick)
    }

    markActiveRef.current = () => {
      lastInteractionTs = performance.now()
      lastPaintTs = 0
    }
    wakeRenderRef.current = scheduleDraw
    resizeBackingStore()

    const ro = new ResizeObserver(resizeBackingStore)
    ro.observe(wrap)

    const onVisibility = () => {
      if (isPageHidden()) {
        if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
        }
      } else {
        lastPaintTs = 0
        scheduleDraw()
      }
    }
    const onMotionChange = () => {
      reduceMotion = readCanvasReducedMotion()
      if (reduceMotion) fxQueueRef.current.clear()
      lastPaintTs = 0
      scheduleDraw()
    }

    document.addEventListener('visibilitychange', onVisibility)
    const unsubVis = subscribePageVisibility(onVisibility)
    mql?.addEventListener?.('change', onMotionChange)
    const mo =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(onMotionChange) : null
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })

    return () => {
      disposed = true
      wakeRenderRef.current = null
      markActiveRef.current = null
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      mo?.disconnect()
      unsubVis()
      document.removeEventListener('visibilitychange', onVisibility)
      mql?.removeEventListener?.('change', onMotionChange)
      textWidthCache.clear()
      fxQueueRef.current.clear()
      canvas.width = 0
      canvas.height = 0
    }
  }, [])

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

  const hoveredTooltip = useMemo(() => {
    if (!hoveredInfo) return null
    if (inspectedNode && hoveredInfo.node.id === inspectedNode.id) return null
    const diag = describeNodeFlux(hoveredInfo.node)
    const vw = viewportRef.current.width || 1280
    const vh = viewportRef.current.height || 800
    const maxRight = inspectedNode ? Math.max(260, vw - 432) : vw - 252
    const left = Math.max(16, Math.min(maxRight, hoveredInfo.screenX + 16))
    const top = Math.max(topRailClearance + 4, Math.min(vh - 180, hoveredInfo.screenY - 22))
    const hint =
      hoveredInfo.node.kind === 'layer'
        ? `Click to enter ${hoveredInfo.node.layer} constellation`
        : hoveredInfo.node.id === 'mesh:aitherium-core' && zoomState.level === 'universe'
          ? 'Click to expand L0–L12 NeuralNet'
          : 'Click to inspect & traverse graph'
    return { node: hoveredInfo.node, diag, left, top, hint }
  }, [hoveredInfo, inspectedNode, topRailClearance, zoomState.level])

  return (
    <div
      ref={wrapRef}
      data-fairies-neuralnet="true"
      data-neuralnet-level={zoomState.level}
      data-neuralnet-lens={lens}
      className="pointer-events-auto absolute inset-0 z-[10] overflow-hidden select-none"
      style={{
        fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)',
        backgroundColor: 'transparent',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
    >
      {/* Interactive Full-Bleed NeuralNet Canvas */}
      <canvas
        ref={canvasRef}
        aria-label="Fairies Platform NeuralNet Universe Canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onDoubleClick={handleDoubleClick}
        style={{ touchAction: 'none' }}
        className={`h-full w-full touch-none ${hoveredInfo ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Top Floating Obsidian DarkGlass Navigation & Lens Rail */}
      <div
        ref={topRailRef}
        className="pointer-events-none absolute inset-x-4 top-3 z-[22] flex flex-wrap items-center justify-between gap-2"
      >
        {/* Left: Back + Breadcrumb Path */}
        <div
          className="pointer-events-auto flex max-w-full items-center gap-1.5 rounded-xl border border-white/[0.10] bg-[#090b10]/94 px-2.5 py-1.5 shadow-[0_14px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md lg:max-w-[440px] xl:max-w-[500px]"
          style={{ backgroundColor: 'var(--dg-glass-bg, rgba(9, 11, 16, 0.94))', contain: 'layout paint' }}
        >
          <button
            type="button"
            onClick={() => {
              if (zoomState.level !== 'universe') {
                setZoomState((cur) => reduceNeuralZoom(cur, { type: 'exit' }))
              } else {
                onBackToOrbital()
              }
            }}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-[#f1f5f9] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#38bdf8]/45 hover:text-[#38bdf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <ArrowLeft className="h-3 w-3" />
            {zoomState.level === 'universe' ? 'Orbital' : 'Up'}
          </button>
          <nav
            aria-label="NeuralNet path"
            className="flex min-w-0 items-center gap-1 overflow-x-auto font-mono text-[11px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-[#7b8ba1]" />}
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
                  className={`shrink-0 rounded-[6px] px-1.5 py-0.5 transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                    idx === breadcrumbs.length - 1
                      ? 'bg-[#38bdf8]/16 font-semibold text-[#f1f5f9]'
                      : 'text-[#94a3b8] hover:bg-white/[0.05] hover:text-[#f1f5f9]'
                  }`}
                >
                  {crumb.label}
                </button>
              </React.Fragment>
            ))}
          </nav>
        </div>

        {/* Center: 5 Diagnostic Lenses */}
        <div
          data-neuralnet-lenses="true"
          role="tablist"
          aria-label="Diagnostic lenses"
          className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-white/[0.10] bg-[#090b10]/94 p-1 shadow-[0_14px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
          style={{ backgroundColor: 'var(--dg-glass-bg, rgba(9, 11, 16, 0.94))', contain: 'layout paint' }}
        >
          {DIAGNOSTIC_LENSES.map((item) => {
            const active = lens === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={item.hint}
                onClick={() => setLens(item.id)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-medium transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                  active
                    ? item.id === 'pulse_pain'
                      ? 'bg-[#f87171]/20 text-[#f1f5f9] ring-1 ring-[#f87171]/45'
                      : item.id === 'silicon'
                        ? 'bg-[#f5a642]/20 text-[#f1f5f9] ring-1 ring-[#f5a642]/45'
                        : item.id === 'agents'
                          ? 'bg-[#a78bfa]/20 text-[#f1f5f9] ring-1 ring-[#a78bfa]/45'
                          : 'bg-[#38bdf8]/20 text-[#f1f5f9] ring-1 ring-[#38bdf8]/45'
                    : 'text-[#94a3b8] hover:bg-white/[0.05] hover:text-[#f1f5f9]'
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
            className="flex items-center gap-2 rounded-xl border border-white/[0.10] bg-[#090b10]/94 px-3 py-1.5 font-mono text-[11px] tabular-nums text-[#f1f5f9] shadow-[0_14px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#38bdf8]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: pulseDotColor, boxShadow: `0 0 8px ${pulseDotColor}` }}
            />
            <Activity className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span>
              Pulse{' '}
              {frame.pulse?.active_pain_signals > 0
                ? `${frame.pulse.active_pain_signals} alert${frame.pulse.active_pain_signals === 1 ? '' : 's'}`
                : 'calm'}
            </span>
            <span className="hidden text-[#94a3b8] 2xl:inline">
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
            className="flex items-center gap-1.5 rounded-xl border border-[#38bdf8]/40 bg-[#0d1c29]/95 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#f1f5f9] shadow-[0_14px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#102638] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <Search className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span>Jump</span>
            <kbd className="rounded-[6px] border border-[#38bdf8]/35 bg-[#07080b]/80 px-1.5 py-0.2 text-[9.5px] text-[#38bdf8]">
              Ctrl+K
            </kbd>
          </button>
        </div>
      </div>

      {/* Crisp Glassmorphic Floating Hover Tooltip */}
      {hoveredTooltip && (
        <div
          role="tooltip"
          data-neuralnet-tooltip="true"
          className="pointer-events-none absolute z-[26] w-[248px] rounded-xl border border-white/[0.12] bg-[#090b10]/96 px-3 py-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] transition-opacity duration-150"
          style={{ left: hoveredTooltip.left, top: hoveredTooltip.top, contain: 'layout paint' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: nodeHealthColor(hoveredTooltip.node) }}
              />
              <span className="truncate text-[12px] font-semibold text-[#f1f5f9]">
                {hoveredTooltip.node.label}
              </span>
            </div>
            <span className="shrink-0 rounded-[6px] border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] text-[#94a3b8]">
              {hoveredTooltip.node.layer}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#94a3b8]">
            {hoveredTooltip.node.role}
          </p>
          <div className="mt-1.5 flex items-center justify-between border-t border-white/[0.07] pt-1.5 font-mono text-[10px] tabular-nums">
            <span
              className={
                hoveredTooltip.diag.tone === 'critical'
                  ? 'text-[#f87171]'
                  : hoveredTooltip.diag.tone === 'warn'
                    ? 'text-[#f5a642]'
                    : 'text-[#34d399]'
              }
            >
              {hoveredTooltip.diag.headline}
            </span>
            <span className="text-[#7b8ba1]">{hoveredTooltip.node.kind}</span>
          </div>
          <div className="mt-1 font-mono text-[9.5px] text-[#38bdf8]">{hoveredTooltip.hint}</div>
        </div>
      )}

      {/* Collapsible L0–L12 Flux & Synapse Legend Drawer (docked left, zero overlap with top rail/bottom bar/inspector) */}
      {legendOpen && (
        <div
          data-neuralnet-legend="true"
          role="region"
          aria-label="L0 to L12 Flux and Synapse Legend"
          className={`pointer-events-auto absolute left-4 z-[24] flex w-[min(324px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-white/[0.11] bg-[#090b10]/96 shadow-[0_24px_64px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md ${
            isEmbedded ? 'bottom-[110px]' : 'bottom-[calc(var(--awnix-bottom-inset,60px)+110px)]'
          }`}
          style={{
            maxHeight: `min(410px, calc(100vh - ${topRailClearance + (isEmbedded ? 132 : 196)}px))`,
            contain: 'layout paint',
          }}
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#0c0e13] px-3 py-2">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#f1f5f9]">
              <BookOpen className="h-3.5 w-3.5 text-[#38bdf8]" />
              <span>L0–L12 Flux Guide</span>
            </div>
            <button
              type="button"
              onClick={() => setLegendOpen(false)}
              aria-label="Close Flux Guide"
              className="flex h-6 w-6 items-center justify-center rounded-lg text-[#94a3b8] transition duration-150 hover:bg-white/[0.06] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="border-b border-white/[0.07] bg-[#07080b]/70 px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[#94a3b8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
                AitherFlux Bus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#f5a642]" />
                Silicon / GPU
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#a78bfa]" />
                Agents / A2A
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                Pulse Alert
              </span>
            </div>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {LAYER_ORDER.map((lid) => {
              const meta = LAYER_META[lid]
              const summary = layerMap.get(lid)
              const active = zoomState.level === 'constellation' && zoomState.selectedLayer === lid
              const dotColor =
                summary && (summary.flux_dropped > 0 || summary.pain_score >= 0.7 || summary.health === 'down')
                  ? NEURAL_COLORS.crimson
                  : summary && (summary.degraded_count > 0 || summary.pain_score >= 0.35)
                    ? NEURAL_COLORS.amber
                    : meta.accent
              return (
                <button
                  key={lid}
                  type="button"
                  onClick={() => handleEnterLayer(lid)}
                  className={`flex w-full flex-col gap-0.5 rounded-xl border px-2.5 py-1.5 text-left transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                    active
                      ? 'border-[#38bdf8]/50 bg-[#38bdf8]/14 text-[#f1f5f9]'
                      : 'border-white/[0.06] bg-[#0c0e13]/80 text-[#f1f5f9] hover:border-white/[0.16] hover:bg-[#141824]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dotColor }} />
                      <span>
                        {lid} · {meta.label}
                      </span>
                    </span>
                    <span className="text-[9.5px] text-[#94a3b8]">
                      {summary ? `${summary.healthy_count}/${summary.service_count} ok · ${summary.flux_rps.toFixed(1)}/s` : '—'}
                    </span>
                  </div>
                  <div className="text-[10.5px] leading-snug text-[#94a3b8]">{meta.shortDesc}</div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Bottom-Left Compact Zoom Level & Telemetry Pill (stays narrow, never crosses bottom-center L6/L7) */}
      <div
        data-neuralnet-zoom-dock="true"
        className={`pointer-events-auto absolute left-4 z-[20] flex max-w-[calc(100vw-32px)] items-center gap-2 rounded-xl border border-white/[0.10] bg-[#090b10]/94 px-2.5 py-1.5 font-mono text-[10.5px] text-[#f1f5f9] shadow-[0_14px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] ${
          isEmbedded ? 'bottom-[58px]' : 'bottom-[calc(var(--awnix-bottom-inset,60px)+58px)]'
        }`}
        style={{ backgroundColor: 'var(--dg-glass-bg, rgba(9, 11, 16, 0.94))', contain: 'layout paint' }}
      >
        <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0c0e13] p-0.5">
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
              className={`rounded-[6px] px-2 py-0.5 text-[10px] font-semibold transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                zoomState.level === z.id
                  ? 'bg-[#38bdf8]/20 text-[#f1f5f9] ring-1 ring-[#38bdf8]/45'
                  : 'text-[#94a3b8] hover:text-[#f1f5f9]'
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>

        <span className="hidden text-[#7b8ba1] sm:inline">|</span>
        <span className="hidden tabular-nums text-[#94a3b8] sm:inline">
          {frame.totals.services_total} svcs · {frame.totals.edges_total} synapses
        </span>
      </div>

      {/* Bottom-Right Compact Camera & L0–L12 Flux Guide Pill */}
      <div
        data-neuralnet-controls-dock="true"
        className={`pointer-events-auto absolute right-4 z-[20] flex items-center gap-1.5 rounded-xl border border-white/[0.10] bg-[#090b10]/94 px-2 py-1.5 font-mono text-[10.5px] text-[#f1f5f9] shadow-[0_14px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] ${
          isEmbedded ? 'bottom-[58px]' : 'bottom-[calc(var(--awnix-bottom-inset,60px)+58px)]'
        }`}
        style={{ backgroundColor: 'var(--dg-glass-bg, rgba(9, 11, 16, 0.94))', contain: 'layout paint' }}
      >
        <span className="hidden rounded-[6px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[9.5px] uppercase tracking-wider text-[#38bdf8] md:inline">
          {frame.mode.replace(/_/g, ' ')}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepZoomButton(0.82)}
            aria-label="Zoom out"
            title="Zoom out (-)"
            className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.03] text-[#94a3b8] transition duration-150 hover:border-[#38bdf8]/40 hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => stepZoomButton(1.22)}
            aria-label="Zoom in"
            title="Zoom in (+)"
            className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.03] text-[#94a3b8] transition duration-150 hover:border-[#38bdf8]/40 hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => resetCameraToFit(zoomState.level)}
            aria-label="Recenter camera"
            title="Recenter camera (0)"
            className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.03] text-[#94a3b8] transition duration-150 hover:border-[#38bdf8]/40 hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
          >
            <Crosshair className="h-3 w-3" />
          </button>
          <button
            type="button"
            data-neuralnet-legend-toggle="true"
            aria-expanded={legendOpen}
            onClick={() => setLegendOpen((v) => !v)}
            title="Toggle L0–L12 Flux Guide (L)"
            className={`inline-flex h-6 items-center gap-1 rounded-[6px] border px-2 text-[10px] font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
              legendOpen
                ? 'border-[#38bdf8]/50 bg-[#38bdf8]/18 text-[#f1f5f9]'
                : 'border-white/[0.08] bg-white/[0.03] text-[#94a3b8] hover:border-[#38bdf8]/40 hover:text-[#f1f5f9]'
            }`}
          >
            <BookOpen className="h-3 w-3 text-[#38bdf8]" />
            <span>Guide</span>
          </button>
        </div>
      </div>

      {/* Z3 Floating DarkGlass Operator Inspector OS Window */}
      {inspectedNode && (
        <NeuralNetInspectorWindow
          frame={frame}
          node={inspectedNode}
          blastRadiusActive={blastRadiusOn}
          isEmbedded={isEmbedded}
          topOffsetPx={topRailClearance}
          canGoBack={nodeHistory.length > 0}
          onGoBack={handleGoBackNode}
          onToggleBlastRadius={() => setBlastRadiusOn((v) => !v)}
          onNavigateNode={(id) => navigateToNode(id, true)}
          onEnterLayer={handleEnterLayer}
          onDeepLink={onDeepLink}
          onRefreshSnapshot={() => void refreshSnapshot(true)}
          onClose={() => {
            setZoomState((cur) => ({ ...cur, inspectedNodeId: null }))
            setBlastRadiusOn(false)
            setNodeHistory([])
          }}
        />
      )}

      {/* ⌘K Neural Jump Fuzzy Command Palette */}
      {jumpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Neural Jump Search"
          data-neuralnet-jump-modal="true"
          className="pointer-events-auto fixed inset-0 z-[45] flex items-start justify-center bg-[#07080b]/68 pt-20 backdrop-blur-md"
          onClick={() => setJumpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[min(576px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-white/[0.12] bg-[#090b10]/98 shadow-[0_28px_80px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-[#0c0e13] px-4 py-3">
              <Command className="h-4 w-4 text-[#38bdf8]" />
              <input
                autoFocus
                aria-label="Search neurons, layers, GPUs, agents, or alerts"
                value={jumpQuery}
                onChange={(e) => {
                  setJumpQuery(e.target.value)
                  setJumpIdx(0)
                }}
                placeholder="Jump to any service, layer (L0–L12), GPU, agent, or Pulse pain…"
                className="flex-1 bg-transparent font-mono text-[12.5px] text-[#f1f5f9] placeholder-[#7b8ba1] outline-none"
              />
              <button
                type="button"
                aria-label="Close Neural Jump"
                onClick={() => setJumpOpen(false)}
                className="rounded-lg p-1 text-[#94a3b8] transition duration-150 hover:bg-white/[0.06] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div ref={jumpListRef} className="max-h-80 overflow-y-auto p-1.5">
              {searchHits.length === 0 ? (
                <div className="px-3 py-6 text-center font-mono text-[11.5px] text-[#94a3b8]">
                  No matching neurons across {frame.nodes.length} indexed nodes. Try a layer like L6, “flux”, or “pain”.
                </div>
              ) : (
                searchHits.map((hit, idx) => {
                  const active = idx === jumpIdx
                  const c = nodeHealthColor(hit.node)
                  return (
                    <button
                      key={hit.node.id}
                      data-jump-idx={idx}
                      type="button"
                      onMouseEnter={() => setJumpIdx(idx)}
                      onClick={() => navigateToNode(hit.node.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                        active ? 'bg-[#38bdf8]/15 ring-1 ring-[#38bdf8]/40' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c }} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[12.5px] font-semibold text-[#f1f5f9]">
                              {hit.node.label}
                            </span>
                            <span className="rounded-[6px] border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.2 font-mono text-[9.5px] text-[#94a3b8]">
                              {hit.node.layer}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-[#94a3b8]">{hit.node.role}</div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-[#94a3b8]">
                        {hit.node.pain_score > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#f87171]">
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
            <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0c0e13] px-4 py-2 font-mono text-[10px] text-[#94a3b8]">
              <span className="flex items-center gap-2">
                <Layers className="h-3 w-3 text-[#38bdf8]" />
                Click any neuron to inspect · Double-click layer to dive in · Wheel zooms Z0↔Z2
              </span>
              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#f5a642]" />
                ↑↓ Enter · Esc
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
