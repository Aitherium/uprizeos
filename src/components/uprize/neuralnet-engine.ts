/**
 * FAIRIES Unified Platform NeuralNet + AitherNet Universe + AitherPulse Engine.
 *
 * Pure TypeScript core combining:
 *  - `NeuralNetFrameV1` (`aither.fairies-neuralnet/1`) contract
 *  - 4-level Semantic Zoom State Machine (`Z0 universe -> Z1 neuralnet -> Z2 constellation` + `Z3 inspector`)
 *    with pinch/wheel hysteresis (`ENTER_RATIO = 2.4`, `EXIT_RATIO = 0.55`) matching Veil's `zoom-machine.ts`
 *  - Deterministic concentric L0-L12 ring layout (`ringLayout`) & Z0 Galaxy / Z2 Constellation layouts
 *  - `awkit`-compatible `NeuralFxQueue` for 60fps synapse light-pulse rendering without React re-render storms
 *  - 5 Diagnostic Lenses (`topology | pulse_pain | flux_traffic | silicon | agents`) + 2-hop blast-radius closure
 *  - `⌘K` Neural Jump fuzzy search across meshes, layers, services, GPUs, agents, and active Pulse pain signals
 *
 * Strict Aitherium Engineering Dark Glass palette (ZERO cyan / ZERO teal):
 *  - Obsidian `#07080B` / `#0C0E14`, Electric Blue `#38BDF8`, Amber `#F5A642`,
 *    Crimson `#EF4444`, Violet `#A78BFA`, Emerald `#34D399`.
 */

export type NeuralNodeKind = 'mesh' | 'gpu' | 'layer' | 'service' | 'agent'
export type NeuralHealth = 'ok' | 'degraded' | 'down' | 'starting' | 'parked' | 'unknown'
export type DiagnosticLens = 'topology' | 'pulse_pain' | 'flux_traffic' | 'silicon' | 'agents'
export type ZoomLevel = 'universe' | 'neuralnet' | 'constellation'

export interface NeuralDeepLink {
  surface: 'platform_software' | 'platform_research' | 'platform_silicon' | 'beadspace' | 'earth' | 'a2a_studio' | 'terminal'
  label: string
}

export interface NeuralNode {
  id: string
  label: string
  kind: NeuralNodeKind
  layer: string
  pillar: string
  parent_id: string | null
  health: NeuralHealth
  role: string
  metric?: string
  container?: string
  host?: string
  port?: number | null
  gpu?: boolean
  vram_gb?: number
  model?: string
  rtt_ms?: number
  division?: string
  criticality?: string
  unit_status?: string | null
  service_count?: number
  has_mailbox?: boolean
  flux_inbox: number
  flux_rps: number
  flux_dropped: number
  pain_score: number
  deps: string[]
  dependents: string[]
  deep_link: NeuralDeepLink
}

export interface NeuralEdge {
  from: string
  to: string
  kind: 'dep' | 'flux' | 'mesh' | 'gpu' | 'a2a'
  rps: number
  hot: boolean
}

export interface NeuralLayerSummary {
  id: string
  name: string
  pillar: string
  service_count: number
  healthy_count: number
  degraded_count: number
  pain_score: number
  flux_rps: number
  flux_dropped: number
  health: NeuralHealth
}

export interface PulsePainPoint {
  id: string
  category: string
  severity: number
  message: string
  source: string
  target_node_id: string
  acked: boolean
  snoozed: boolean
  snoozed_until?: number | null
}

export interface PulseHistorySample {
  ts: number
  cpu: number
  mem: number
  pain: number
  epm: number
}

export interface PulseEventItem {
  id: string
  type?: string
  source?: string
  priority?: string
  timestamp?: string
  summary?: string
  data?: Record<string, unknown>
}

export interface PulseSnapshot {
  source: string
  cpu_percent: number
  memory_percent: number
  memory_mb: number
  disk_percent: number
  events_per_minute: number
  total_pain_score: number
  pain_level: 'calm' | 'low' | 'medium' | 'high' | 'critical' | string
  active_pain_signals: number
  pain_points: PulsePainPoint[]
  recent_events: PulseEventItem[]
  history: PulseHistorySample[]
}

export interface NeuralNetTotals {
  meshes: number
  devices: number
  devices_online: string | number
  inference_per_sec: number | null
  layers: number
  services_total: number
  services_healthy: number
  services_degraded: number
  nodes_total: number
  edges_total: number
  flux_mailboxes: number
  flux_rps: number
  flux_dropped_rps: number
  active_pain_signals: number
  total_pain_score: number
}

export interface NeuralNetFrameV1 {
  ok: boolean
  schema: string
  seq: number
  generated_at: string
  mode: string
  sources: Record<string, string>
  totals: NeuralNetTotals
  pulse: PulseSnapshot
  layers: NeuralLayerSummary[]
  nodes: NeuralNode[]
  edges: NeuralEdge[]
}

export interface NeuralNetDeltaV1 {
  ok: boolean
  schema: string
  since_seq: number
  seq: number
  generated_at: string
  mode: string
  totals: NeuralNetTotals
  pulse: PulseSnapshot
  layers: NeuralLayerSummary[]
  hot_nodes: Array<{
    id: string
    health: NeuralHealth
    pain_score: number
    flux_rps: number
    flux_dropped: number
    flux_inbox: number
  }>
}

export interface NeuralVerbResult {
  ok: boolean
  action?: string
  error?: string
  status?: string
  pain_id?: string
  node_id?: string
  reachable?: boolean
  rtt_ms?: number
  host?: string
  port?: number
  detail?: string
  decision_card_id?: string
  summary?: string
}

// Strict Dark Glass tokens (ZERO teal/cyan)
export const NEURAL_COLORS = {
  obsidianBg: '#07080B',
  surface: '#0C0E14',
  graphite: '#13151A',
  electricBlue: '#38BDF8',
  electricBlueDeep: '#0284C7',
  amber: '#F5A642',
  crimson: '#EF4444',
  violet: '#A78BFA',
  emerald: '#34D399',
  slateMuted: '#94A3B8',
  slateDim: '#475569',
  white: '#F8FAFC',
} as const

export const LAYER_ORDER = [
  'L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10', 'L11', 'L12',
] as const

export const LAYER_LABELS: Record<string, string> = {
  L0: 'Substrate',
  L1: 'Control + Trust',
  L2: 'Context',
  L3: 'Cognition',
  L4: 'Execution',
  L5: 'Agents',
  L6: 'Model Serving',
  L7: 'Autonomics',
  L8: 'Security Ops',
  L9: 'Training',
  L10: 'Mesh',
  L11: 'Surfaces',
  L12: 'Access Edge',
}

export interface LayerMeta {
  id: string
  label: string
  shortDesc: string
  fluxRole: string
  accent: string
}

export const LAYER_META: Record<string, LayerMeta> = {
  L0: {
    id: 'L0',
    label: 'Substrate',
    shortDesc: 'Core event bus and distributed storage forming the neural floor.',
    fluxRole: 'Carries AitherFlux mailbox packets and persistent RAID state across nodes.',
    accent: NEURAL_COLORS.electricBlue,
  },
  L1: {
    id: 'L1',
    label: 'Control + Trust',
    shortDesc: 'Fleet orchestration, AitherPulse vital signs, and policy governance.',
    fluxRole: 'Monitors pain signals, schedules health checks, and gates remediation.',
    accent: NEURAL_COLORS.electricBlue,
  },
  L2: {
    id: 'L2',
    label: 'Context',
    shortDesc: 'Linked memory and evidence graphs grounding decisions in real state.',
    fluxRole: 'Indexes telemetry and workspace knowledge for fast semantic recall.',
    accent: NEURAL_COLORS.electricBlue,
  },
  L3: {
    id: 'L3',
    label: 'Cognition',
    shortDesc: 'Predictive world models (JEPA) and simulation rollouts.',
    fluxRole: 'Forecasts state transitions and scores candidate action trajectories.',
    accent: NEURAL_COLORS.violet,
  },
  L4: {
    id: 'L4',
    label: 'Execution',
    shortDesc: 'Shell runtimes, PTY harnesses, and semantic MCP tool gateways.',
    fluxRole: 'Dispatches bounded tool invocations and collects structured receipts.',
    accent: NEURAL_COLORS.electricBlue,
  },
  L5: {
    id: 'L5',
    label: 'Agents',
    shortDesc: 'Autonomous Forge personas and A2A multi-agent coordinators.',
    fluxRole: 'Routes task handoffs and swarm messages across specialized agents.',
    accent: NEURAL_COLORS.violet,
  },
  L6: {
    id: 'L6',
    label: 'Model Serving',
    shortDesc: 'Sovereign local GPU inference lanes and MicroScheduler routing.',
    fluxRole: 'Balances token streams across RTX 5090, DGX Spark, and laptop silicon.',
    accent: NEURAL_COLORS.amber,
  },
  L7: {
    id: 'L7',
    label: 'Autonomics',
    shortDesc: 'Deterministic wake schedules, self-healing loops, and sleep migration.',
    fluxRole: 'Triggers periodic maintenance and hands workloads off before sleep.',
    accent: NEURAL_COLORS.emerald,
  },
  L8: {
    id: 'L8',
    label: 'Security Ops',
    shortDesc: 'Zero-libc threat telemetry, STIX firewalling, and runtime posture.',
    fluxRole: 'Inspects anomalous traffic and isolates compromised endpoints.',
    accent: NEURAL_COLORS.crimson,
  },
  L9: {
    id: 'L9',
    label: 'Training',
    shortDesc: 'LoRA fine-tuning, quantization pipelines, and silicon benchmarks.',
    fluxRole: 'Evaluates throughput regressions and promotes calibrated weights.',
    accent: NEURAL_COLORS.amber,
  },
  L10: {
    id: 'L10',
    label: 'Mesh',
    shortDesc: 'Encrypted Headscale/WireGuard AitherMesh overlay connecting peers.',
    fluxRole: 'Maintains private low-latency tunnels across home, workstation, and cloud.',
    accent: NEURAL_COLORS.electricBlue,
  },
  L11: {
    id: 'L11',
    label: 'Surfaces',
    shortDesc: 'Spatial OS shells, Fairies NeuralNet, and interactive operator apps.',
    fluxRole: 'Streams live telemetry snapshots and translates gestures into intents.',
    accent: NEURAL_COLORS.electricBlue,
  },
  L12: {
    id: 'L12',
    label: 'Access Edge',
    shortDesc: 'Public edge gateways, TLS relays, and authenticated external entry.',
    fluxRole: 'Terminates edge connections cleanly and guards origin services.',
    accent: NEURAL_COLORS.emerald,
  },
}

export interface HumanDiagnostic {
  headline: string
  detail: string
  tone: 'healthy' | 'warn' | 'critical'
}

export function describeNodeFlux(node: NeuralNode): HumanDiagnostic {
  if (node.health === 'down') {
    return {
      headline: 'Service offline',
      detail: 'Node is not reporting live heartbeats. Probe live or inspect upstream dependencies.',
      tone: 'critical',
    }
  }
  if (node.flux_dropped > 0) {
    return {
      headline: `Dropping ${node.flux_dropped.toFixed(1)} Flux/s`,
      detail: `Mailbox overflow or downstream stall (${node.flux_inbox} queued). Enable Blast Radius to isolate consumers.`,
      tone: 'critical',
    }
  }
  if (node.pain_score >= 0.7) {
    return {
      headline: `High AitherPulse alert (${Math.round(node.pain_score * 100)}%)`,
      detail: 'Active critical signal requires triage or remediation approval.',
      tone: 'critical',
    }
  }
  if (node.health === 'degraded' || node.pain_score >= 0.35 || node.flux_inbox >= 250) {
    return {
      headline: node.flux_inbox >= 250 ? `Backpressure (${node.flux_inbox} queued)` : 'Elevated pressure',
      detail: 'Throughput is active but approaching saturation; watch downstream latency.',
      tone: 'warn',
    }
  }
  if (node.flux_rps > 0) {
    return {
      headline: `Streaming ${node.flux_rps.toFixed(1)} Flux/s`,
      detail: `Healthy flow with ${node.flux_inbox} queued and zero dropped packets.`,
      tone: 'healthy',
    }
  }
  return {
    headline: 'Calm & healthy',
    detail: 'Connected to AitherFlux with zero queued backlog or alerts.',
    tone: 'healthy',
  }
}

export function describeLayerFlux(
  layerId: string,
  frame: NeuralNetFrameV1,
): { title: string; summary: string; fluxText: string; healthTone: 'healthy' | 'warn' | 'critical' } {
  const meta = LAYER_META[layerId]
  const summary = frame.layers.find((l) => l.id === layerId)
  const title = meta ? `${layerId} · ${meta.label}` : layerId
  const desc = meta?.shortDesc || 'Platform service layer'
  if (!summary) {
    return { title, summary: desc, fluxText: 'No live telemetry yet', healthTone: 'healthy' }
  }
  const healthTone: 'healthy' | 'warn' | 'critical' =
    summary.health === 'down' || summary.flux_dropped > 0 || summary.pain_score >= 0.7
      ? 'critical'
      : summary.degraded_count > 0 || summary.pain_score >= 0.35
        ? 'warn'
        : 'healthy'
  const fluxText =
    summary.flux_dropped > 0
      ? `${summary.healthy_count}/${summary.service_count} ok · ${summary.flux_rps.toFixed(1)}/s (${summary.flux_dropped.toFixed(1)}/s dropped)`
      : `${summary.healthy_count}/${summary.service_count} healthy · ${summary.flux_rps.toFixed(1)} Flux/s`
  return { title, summary: desc, fluxText, healthTone }
}

// ── 2D Spatial Camera Damped Inertia & Cursor-Anchored Zoom Physics ──

export const CAMERA_MIN_K = 0.28
export const CAMERA_MAX_K = 3.8

export interface Camera2DState {
  x: number
  y: number
  k: number
  targetX: number
  targetY: number
  targetK: number
  vx: number
  vy: number
}

export function createCameraState(k = 1): Camera2DState {
  const clamped = clampCameraZoom(k)
  return { x: 0, y: 0, k: clamped, targetX: 0, targetY: 0, targetK: clamped, vx: 0, vy: 0 }
}

export function clampCameraZoom(k: number): number {
  if (!Number.isFinite(k)) return 1
  return Math.max(CAMERA_MIN_K, Math.min(CAMERA_MAX_K, k))
}

/**
 * Zooms the camera smoothly toward a screen-space cursor position so the world point
 * beneath the pointer stays anchored during wheel or trackpad pinch gestures.
 */
export function zoomCameraAtScreenPoint(
  cam: Camera2DState,
  factor: number,
  screenX: number,
  screenY: number,
  viewportW: number,
  viewportH: number,
): number {
  const prevK = cam.targetK
  const nextK = clampCameraZoom(prevK * factor)
  if (Math.abs(nextK - prevK) < 1e-6) return nextK

  const ox = screenX - viewportW * 0.5
  const oy = screenY - viewportH * 0.5
  const worldX = ox / prevK + cam.targetX
  const worldY = oy / prevK + cam.targetY

  cam.targetK = nextK
  cam.targetX = worldX - ox / nextK
  cam.targetY = worldY - oy / nextK
  cam.vx *= 0.4
  cam.vy *= 0.4
  return nextK
}

/**
 * Advances damped spring interpolation + release glide inertia for the 2D spatial canvas.
 * Returns `true` while the camera still has perceptible motion, `false` once settled.
 */
export function stepDampedCamera(
  cam: Camera2DState,
  dtSec: number,
  opts?: { reducedMotion?: boolean; dragging?: boolean },
): boolean {
  const dt = Math.min(0.06, Math.max(0.001, dtSec))
  if (opts?.reducedMotion) {
    cam.vx = 0
    cam.vy = 0
    cam.x = cam.targetX
    cam.y = cam.targetY
    cam.k = cam.targetK
    return false
  }

  let hasInertia = false
  if (!opts?.dragging) {
    const speed = Math.hypot(cam.vx, cam.vy)
    if (speed > 0.6) {
      cam.targetX += cam.vx * dt
      cam.targetY += cam.vy * dt
      const dragDecay = Math.exp(-5.8 * dt)
      cam.vx *= dragDecay
      cam.vy *= dragDecay
      hasInertia = true
    } else {
      cam.vx = 0
      cam.vy = 0
    }
  }

  const ease = 1 - Math.exp(-11.5 * dt)
  cam.x += (cam.targetX - cam.x) * ease
  cam.y += (cam.targetY - cam.y) * ease
  cam.k += (cam.targetK - cam.k) * ease

  const dx = Math.abs(cam.targetX - cam.x)
  const dy = Math.abs(cam.targetY - cam.y)
  const dk = Math.abs(cam.targetK - cam.k)
  if (dx < 0.04 && dy < 0.04 && dk < 0.0004 && !hasInertia) {
    cam.x = cam.targetX
    cam.y = cam.targetY
    cam.k = cam.targetK
    return false
  }
  return true
}

export const DIAGNOSTIC_LENSES: ReadonlyArray<{ id: DiagnosticLens; label: string; hint: string }> = [
  { id: 'topology', label: 'Topology', hint: 'Full AitherNet Universe & L0–L12 dependency graph' },
  { id: 'pulse_pain', label: 'Pulse Pain', hint: 'Isolate active AitherPulse alerts & blast radius' },
  { id: 'flux_traffic', label: 'Flux Traffic', hint: 'Highlight active AitherFlux mailboxes & firing synapses' },
  { id: 'silicon', label: 'Silicon', hint: 'Highlight GPU racks, awzeal model lanes & VRAM consumers' },
  { id: 'agents', label: 'Agents', hint: 'Highlight 62 Forge personas, L5 agents & A2A links' },
]

// ── 4-Level Semantic Zoom State Machine (Z0 Universe -> Z1 NeuralNet -> Z2 Constellation + Z3 Inspector) ──

export const ENTER_RATIO = 2.4
export const EXIT_RATIO = 0.55

export interface NeuralZoomState {
  level: ZoomLevel
  selectedLayer: string | null
  inspectedNodeId: string | null
  transition: 'in' | 'out' | null
}

export const INITIAL_ZOOM_STATE: NeuralZoomState = {
  level: 'universe',
  selectedLayer: null,
  inspectedNodeId: null,
  transition: null,
}

export type NeuralZoomAction =
  | { type: 'enter_neuralnet' }
  | { type: 'enter_layer'; layer: string }
  | { type: 'inspect_node'; nodeId: string | null; layer?: string | null }
  | { type: 'exit' }
  | { type: 'goto_level'; level: ZoomLevel; layer?: string | null }
  | { type: 'gesture'; k: number; fitK: number; nearNodeId: string | null; nearLayer?: string | null }

export function reduceNeuralZoom(state: NeuralZoomState, action: NeuralZoomAction): NeuralZoomState {
  switch (action.type) {
    case 'enter_neuralnet':
      return { level: 'neuralnet', selectedLayer: null, inspectedNodeId: state.inspectedNodeId, transition: 'in' }

    case 'enter_layer': {
      const lay = action.layer.toUpperCase()
      if (!LAYER_LABELS[lay]) return state
      return { level: 'constellation', selectedLayer: lay, inspectedNodeId: state.inspectedNodeId, transition: 'in' }
    }

    case 'inspect_node': {
      if (!action.nodeId) return { ...state, inspectedNodeId: null }
      if (action.layer && LAYER_LABELS[action.layer.toUpperCase()]) {
        return {
          level: 'constellation',
          selectedLayer: action.layer.toUpperCase(),
          inspectedNodeId: action.nodeId,
          transition: state.level === 'constellation' && state.selectedLayer === action.layer.toUpperCase() ? null : 'in',
        }
      }
      return { ...state, inspectedNodeId: action.nodeId }
    }

    case 'goto_level': {
      if (action.level === 'universe') {
        return { level: 'universe', selectedLayer: null, inspectedNodeId: null, transition: 'out' }
      }
      if (action.level === 'neuralnet') {
        return {
          level: 'neuralnet',
          selectedLayer: null,
          inspectedNodeId: state.inspectedNodeId,
          transition: state.level === 'universe' ? 'in' : 'out',
        }
      }
      const lay = (action.layer || state.selectedLayer || 'L6').toUpperCase()
      return {
        level: 'constellation',
        selectedLayer: LAYER_LABELS[lay] ? lay : 'L6',
        inspectedNodeId: state.inspectedNodeId,
        transition: 'in',
      }
    }

    case 'exit': {
      if (state.level === 'constellation') {
        return { level: 'neuralnet', selectedLayer: null, inspectedNodeId: null, transition: 'out' }
      }
      if (state.level === 'neuralnet') {
        return { level: 'universe', selectedLayer: null, inspectedNodeId: null, transition: 'out' }
      }
      return { ...state, inspectedNodeId: null, transition: null }
    }

    case 'gesture': {
      const ratio = action.fitK > 0 ? action.k / action.fitK : 1
      if (ratio >= ENTER_RATIO) {
        if (state.level === 'universe') {
          if (action.nearNodeId?.startsWith('layer:')) {
            const lay = action.nearNodeId.slice(6).toUpperCase()
            if (LAYER_LABELS[lay]) {
              return { level: 'constellation', selectedLayer: lay, inspectedNodeId: null, transition: 'in' }
            }
          }
          return { level: 'neuralnet', selectedLayer: null, inspectedNodeId: null, transition: 'in' }
        }
        if (state.level === 'neuralnet') {
          const lay = (action.nearLayer || (action.nearNodeId?.startsWith('layer:') ? action.nearNodeId.slice(6) : '') || 'L6').toUpperCase()
          if (LAYER_LABELS[lay]) {
            return { level: 'constellation', selectedLayer: lay, inspectedNodeId: null, transition: 'in' }
          }
        }
      }
      if (ratio <= EXIT_RATIO) {
        if (state.level === 'constellation') {
          return { level: 'neuralnet', selectedLayer: null, inspectedNodeId: null, transition: 'out' }
        }
        if (state.level === 'neuralnet') {
          return { level: 'universe', selectedLayer: null, inspectedNodeId: null, transition: 'out' }
        }
      }
      return state
    }
  }
}

export interface NeuralBreadcrumbItem {
  id: string
  label: string
  level: ZoomLevel
  layer?: string | null
  nodeId?: string | null
}

export function buildBreadcrumbs(state: NeuralZoomState, nodeById: Map<string, NeuralNode>): NeuralBreadcrumbItem[] {
  const crumbs: NeuralBreadcrumbItem[] = [
    { id: 'crumb-z0', label: 'AitherNet Universe', level: 'universe', layer: null, nodeId: null },
  ]
  if (state.level === 'neuralnet' || state.level === 'constellation') {
    crumbs.push({ id: 'crumb-z1', label: 'Aitherium Core (L0–L12)', level: 'neuralnet', layer: null, nodeId: null })
  }
  if (state.level === 'constellation' && state.selectedLayer) {
    crumbs.push({
      id: `crumb-z2-${state.selectedLayer}`,
      label: `${state.selectedLayer} · ${LAYER_LABELS[state.selectedLayer] || state.selectedLayer}`,
      level: 'constellation',
      layer: state.selectedLayer,
      nodeId: null,
    })
  }
  if (state.inspectedNodeId) {
    const node = nodeById.get(state.inspectedNodeId)
    crumbs.push({
      id: `crumb-z3-${state.inspectedNodeId}`,
      label: node ? node.label : state.inspectedNodeId,
      level: state.level,
      layer: state.selectedLayer,
      nodeId: state.inspectedNodeId,
    })
  }
  return crumbs
}

// ── Blast-Radius & Diagnostic Lens Filtering ──

export interface BlastRadiusResult {
  focusId: string | null
  upstream: Set<string>
  downstream: Set<string>
  all: Set<string>
}

export function computeBlastRadius(nodes: NeuralNode[], edges: NeuralEdge[], focusId: string | null): BlastRadiusResult {
  const upstream = new Set<string>()
  const downstream = new Set<string>()
  const all = new Set<string>()
  if (!focusId) return { focusId: null, upstream, downstream, all }

  all.add(focusId)
  const outMap = new Map<string, string[]>()
  const inMap = new Map<string, string[]>()
  for (const e of edges) {
    if (!outMap.has(e.from)) outMap.set(e.from, [])
    outMap.get(e.from)!.push(e.to)
    if (!inMap.has(e.to)) inMap.set(e.to, [])
    inMap.get(e.to)!.push(e.from)
  }
  for (const n of nodes) {
    if (n.id === focusId) {
      for (const d of n.deps || []) {
        upstream.add(d)
        all.add(d)
      }
      for (const dep of n.dependents || []) {
        downstream.add(dep)
        all.add(dep)
      }
    }
  }
  // 2-hop upstream & downstream expansion
  const upHop1 = new Set([...upstream, ...(outMap.get(focusId) || [])])
  for (const u of upHop1) {
    upstream.add(u)
    all.add(u)
    for (const u2 of outMap.get(u) || []) {
      upstream.add(u2)
      all.add(u2)
    }
  }
  const downHop1 = new Set([...downstream, ...(inMap.get(focusId) || [])])
  for (const d of downHop1) {
    downstream.add(d)
    all.add(d)
    for (const d2 of inMap.get(d) || []) {
      downstream.add(d2)
      all.add(d2)
    }
  }
  return { focusId, upstream, downstream, all }
}

export function nodeHealthColor(node: NeuralNode): string {
  if (node.health === 'down' || node.flux_dropped > 0 || node.pain_score >= 0.7) return NEURAL_COLORS.crimson
  if (node.health === 'degraded' || node.pain_score >= 0.35 || node.flux_inbox >= 250) return NEURAL_COLORS.amber
  if (node.kind === 'gpu' || node.gpu) return NEURAL_COLORS.amber
  if (node.kind === 'agent' || node.layer === 'L3' || node.layer === 'L5') return NEURAL_COLORS.violet
  if (node.kind === 'mesh') return NEURAL_COLORS.electricBlue
  if (node.health === 'ok') return NEURAL_COLORS.electricBlue
  return NEURAL_COLORS.slateMuted
}

export function evaluateNodeLens(
  node: NeuralNode,
  lens: DiagnosticLens,
  blast: BlastRadiusResult,
  painNodeIds: Set<string>,
): { opacity: number; emphasized: boolean; ringColor: string | null } {
  if (blast.focusId) {
    if (node.id === blast.focusId) return { opacity: 1, emphasized: true, ringColor: NEURAL_COLORS.electricBlue }
    if (blast.upstream.has(node.id)) return { opacity: 0.95, emphasized: true, ringColor: NEURAL_COLORS.amber }
    if (blast.downstream.has(node.id)) return { opacity: 0.95, emphasized: true, ringColor: NEURAL_COLORS.violet }
    return { opacity: 0.16, emphasized: false, ringColor: null }
  }

  switch (lens) {
    case 'pulse_pain': {
      const hasPain = painNodeIds.has(node.id) || node.pain_score > 0 || node.health === 'degraded' || node.health === 'down' || node.flux_dropped > 0
      if (hasPain) {
        return {
          opacity: 1,
          emphasized: true,
          ringColor: node.pain_score >= 0.7 || node.health === 'down' ? NEURAL_COLORS.crimson : NEURAL_COLORS.amber,
        }
      }
      if (node.kind === 'mesh') return { opacity: 0.45, emphasized: false, ringColor: null }
      return { opacity: 0.16, emphasized: false, ringColor: null }
    }
    case 'flux_traffic': {
      const active = node.flux_rps > 0 || node.flux_dropped > 0 || node.has_mailbox || node.id === 'svc:Flux' || node.kind === 'mesh'
      return {
        opacity: active ? 1 : 0.18,
        emphasized: node.flux_rps > 0 || node.flux_dropped > 0 || node.id === 'svc:Flux',
        ringColor: node.flux_dropped > 0 ? NEURAL_COLORS.crimson : node.flux_rps > 0 ? NEURAL_COLORS.electricBlue : null,
      }
    }
    case 'silicon': {
      const isSilicon = node.kind === 'gpu' || Boolean(node.gpu) || node.layer === 'L6' || node.layer === 'L9' || node.id === 'mesh:aitherium-core'
      return {
        opacity: isSilicon ? 1 : 0.16,
        emphasized: node.kind === 'gpu' || Boolean(node.gpu),
        ringColor: isSilicon ? NEURAL_COLORS.amber : null,
      }
    }
    case 'agents': {
      const isAgent = node.kind === 'agent' || node.layer === 'L5' || node.layer === 'L3' || node.id === 'svc:MCPGateway' || node.id === 'mesh:world-model'
      return {
        opacity: isAgent ? 1 : 0.16,
        emphasized: node.kind === 'agent' || node.layer === 'L5',
        ringColor: isAgent ? NEURAL_COLORS.violet : null,
      }
    }
    case 'topology':
    default:
      return {
        opacity: 1,
        emphasized: node.pain_score > 0 || node.health === 'degraded' || node.health === 'down',
        ringColor: node.pain_score >= 0.7 ? NEURAL_COLORS.crimson : node.pain_score > 0 ? NEURAL_COLORS.amber : null,
      }
  }
}

// ── Deterministic Spatial Layouts (Z0 Universe, Z1 Concentric L0–L12, Z2 Constellation) ──

export interface PositionedNeuron {
  node: NeuralNode
  x: number
  y: number
  radius: number
  isSatellite?: boolean
}

export interface NeuralLayoutResult {
  neurons: PositionedNeuron[]
  byId: Map<string, PositionedNeuron>
  rings: Array<{ radius: number; label: string; layerId?: string; color: string }>
}

export function computeNeuralLayout(frame: NeuralNetFrameV1, zoom: NeuralZoomState): NeuralLayoutResult {
  const neurons: PositionedNeuron[] = []
  const byId = new Map<string, PositionedNeuron>()
  const rings: Array<{ radius: number; label: string; layerId?: string; color: string }> = []

  const add = (node: NeuralNode, x: number, y: number, radius: number, isSatellite = false) => {
    if (byId.has(node.id)) return
    const p: PositionedNeuron = { node, x, y, radius, isSatellite }
    neurons.push(p)
    byId.set(node.id, p)
  }

  if (zoom.level === 'universe') {
    const core = frame.nodes.find((n) => n.id === 'mesh:aitherium-core')
    if (core) add(core, 0, 0, 32)

    // Inner silicon ring (offset cleanly from 12-o'clock ring caption)
    const gpus = frame.nodes.filter((n) => n.kind === 'gpu')
    const gpuR = 138
    rings.push({ radius: gpuR, label: 'SILICON FABRIC', color: 'rgba(245,166,66,0.22)' })
    gpus.forEach((g, idx) => {
      const a = -Math.PI / 2 + 0.42 + (idx * Math.PI * 2) / Math.max(1, gpus.length)
      add(g, Math.cos(a) * gpuR, Math.sin(a) * gpuR, 17)
    })

    // Mid ring: World Model spiral + Federation meshes (top-right clear arc)
    const otherMeshes = frame.nodes.filter((n) => n.kind === 'mesh' && n.id !== 'mesh:aitherium-core')
    const meshR = 216
    rings.push({ radius: meshR, label: 'AITHERNET FEDERATION & JEPA', color: 'rgba(167,139,250,0.20)' })
    otherMeshes.forEach((m, idx) => {
      const a = -Math.PI / 4 + (idx * Math.PI * 2) / Math.max(2, otherMeshes.length)
      add(m, Math.cos(a) * meshR, Math.sin(a) * meshR, 19)
    })

    // Outer halo: all 13 L0..L12 layer gateways (offset slightly so 12-o'clock halo label stays unobstructed)
    const layerNodes = LAYER_ORDER
      .map((lid) => frame.nodes.find((n) => n.id === `layer:${lid}`))
      .filter((n): n is NeuralNode => Boolean(n))
    const haloR = 312
    rings.push({ radius: haloR, label: 'L0–L12 PLATFORM NEURALNET HALO', color: 'rgba(56,189,248,0.22)' })
    layerNodes.forEach((ln, idx) => {
      const a = -Math.PI / 2 + 0.24 + (idx * Math.PI * 2) / Math.max(1, layerNodes.length)
      add(ln, Math.cos(a) * haloR, Math.sin(a) * haloR, 14)
    })

    return { neurons, byId, rings }
  }

  if (zoom.level === 'neuralnet') {
    const core = frame.nodes.find((n) => n.id === 'mesh:aitherium-core')
    if (core) add(core, 0, 0, 22)

    // 13 concentric orbital rings (L0 inner -> L12 outer)
    const baseR = 68
    const stepR = 31
    LAYER_ORDER.forEach((lid, li) => {
      const r = baseR + li * stepR
      const layerSvcs = frame.nodes.filter((n) => n.kind === 'service' && n.layer === lid)
      const layerSummary = frame.layers.find((l) => l.id === lid)
      const ringColor =
        layerSummary && layerSummary.pain_score >= 0.4
          ? 'rgba(239,68,68,0.26)'
          : li === 6
            ? 'rgba(245,166,66,0.22)'
            : li === 5 || li === 3
              ? 'rgba(167,139,250,0.20)'
              : 'rgba(56,189,248,0.13)'
      rings.push({ radius: r, label: `${lid} ${LAYER_LABELS[lid]}`, layerId: lid, color: ringColor })

      // Spiral layer anchor chips evenly across all 4 quadrants so zero labels stack vertically
      const anchorNode = frame.nodes.find((n) => n.id === `layer:${lid}`)
      const startAngle = -Math.PI * 0.88 + li * 0.48
      if (anchorNode) {
        add(anchorNode, Math.cos(startAngle) * r, Math.sin(startAngle) * r, 9.5)
      }

      const count = layerSvcs.length
      layerSvcs.forEach((svc, si) => {
        const a = startAngle + ((si + 1) / (count + 1)) * Math.PI * 2
        const rad = svc.criticality === 'critical' ? 7.2 : svc.pain_score > 0 ? 8.2 : svc.gpu ? 6.5 : 5.0
        add(svc, Math.cos(a) * r, Math.sin(a) * r, rad)
      })
    })

    // Place silicon hubs in the wide-open left/lower-left corridor so zero labels overlap L6–L8 layer anchors
    const gpus = frame.nodes.filter((n) => n.kind === 'gpu')
    const gpuRingR = baseR + 6 * stepR + 14
    gpus.forEach((g, idx) => {
      const a = 2.15 + idx * 0.5
      add(g, Math.cos(a) * gpuRingR, Math.sin(a) * gpuRingR, 10)
    })

    return { neurons, byId, rings }
  }

  // Z2 Constellation: focused layer + its services/agents/GPUs + cross-layer dependency satellites
  const targetLayer = zoom.selectedLayer || 'L6'
  const layerCenter = frame.nodes.find((n) => n.id === `layer:${targetLayer}`)
  if (layerCenter) add(layerCenter, 0, 0, 26)

  const primaries = frame.nodes.filter(
    (n) =>
      n.layer === targetLayer &&
      (n.kind === 'service' || n.kind === 'agent' || n.kind === 'gpu'),
  )
  const innerCap = Math.min(primaries.length, 16)
  const innerR = 148
  const outerR = 238
  rings.push({ radius: innerR, label: `${targetLayer} · ${LAYER_LABELS[targetLayer] || targetLayer}`, layerId: targetLayer, color: 'rgba(56,189,248,0.24)' })
  if (primaries.length > innerCap) {
    rings.push({ radius: outerR, label: `${targetLayer} EXTENDED RING`, layerId: targetLayer, color: 'rgba(56,189,248,0.14)' })
  }

  // Offset ring start angles cleanly away from 12 o'clock (-π/2) so ring captions never collide with nodes
  const innerStartA = -Math.PI / 2 + (innerCap <= 1 ? 0.65 : Math.PI / innerCap)
  const remCount = Math.max(1, primaries.length - innerCap)
  const outerStartA = -Math.PI / 2 + (remCount <= 1 ? 0.72 : Math.PI / remCount) + 0.14

  primaries.forEach((n, idx) => {
    if (idx < innerCap) {
      const a = innerStartA + (idx * Math.PI * 2) / Math.max(1, innerCap)
      add(n, Math.cos(a) * innerR, Math.sin(a) * innerR, n.kind === 'gpu' || n.kind === 'agent' ? 13 : n.criticality === 'critical' ? 11.5 : 9)
    } else {
      const a = outerStartA + ((idx - innerCap) * Math.PI * 2) / remCount
      add(n, Math.cos(a) * outerR, Math.sin(a) * outerR, n.criticality === 'critical' ? 10 : 8)
    }
  })

  // Cross-layer satellite bridges (direct deps & dependents outside this layer)
  const satIds = new Set<string>()
  for (const p of primaries) {
    for (const d of p.deps || []) if (!byId.has(d)) satIds.add(d)
    for (const dp of p.dependents || []) if (!byId.has(dp)) satIds.add(dp)
  }
  const nodeMap = new Map(frame.nodes.map((n) => [n.id, n]))
  const satellites = Array.from(satIds)
    .map((id) => nodeMap.get(id))
    .filter((n): n is NeuralNode => Boolean(n))
    .slice(0, 24)
  if (satellites.length > 0) {
    const satR = primaries.length > innerCap ? 330 : 275
    rings.push({ radius: satR, label: 'CROSS-LAYER BRIDGES', color: 'rgba(148,163,184,0.16)' })
    const satStartA = -Math.PI / 2 + (satellites.length <= 1 ? 0.65 : Math.max(0.45, Math.PI / (satellites.length * 1.4)))
    satellites.forEach((s, idx) => {
      const a = satStartA + (idx * Math.PI * 2) / satellites.length
      add(s, Math.cos(a) * satR, Math.sin(a) * satR, 8.5, true)
    })
  }

  return { neurons, byId, rings }
}

// ── ⌘K Fuzzy Neural Jump Search ──

export interface NeuralSearchHit {
  node: NeuralNode
  score: number
  reason: string
}

function isSubsequence(needle: string, haystack: string): boolean {
  if (!needle || needle.length > haystack.length) return false
  let ni = 0
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) ni++
  }
  return ni === needle.length
}

export function searchNeuralNodes(frame: NeuralNetFrameV1, query: string, limit = 14): NeuralSearchHit[] {
  const q = query.trim().toLowerCase()
  const painTargetIds = new Set(
    (frame.pulse?.pain_points || []).filter((p) => !p.snoozed).map((p) => p.target_node_id),
  )

  if (!q) {
    const featured = frame.nodes
      .map((n) => {
        let score = 0
        let reason = `${n.layer} · ${n.kind}`
        if (painTargetIds.has(n.id) || n.pain_score > 0) {
          score += 100 + n.pain_score * 50
          reason = 'Active AitherPulse pain'
        } else if (n.kind === 'gpu') {
          score += 75
          reason = `Silicon · ${n.vram_gb || 0}GB`
        } else if (n.kind === 'mesh') {
          score += 70
          reason = 'AitherNet Galaxy'
        } else if (n.kind === 'layer') {
          score += 55
          reason = `${n.service_count || 0} services`
        } else if (n.criticality === 'critical') {
          score += 45
          reason = `${n.layer} critical`
        }
        return { node: n, score, reason }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
    return featured.slice(0, limit)
  }

  const hits: NeuralSearchHit[] = []
  for (const n of frame.nodes) {
    const lbl = n.label.toLowerCase()
    const idl = n.id.toLowerCase()
    const lay = n.layer.toLowerCase()
    const layerLabel = (LAYER_LABELS[n.layer] || '').toLowerCase()
    const role = (n.role || '').toLowerCase()
    const portStr = n.port ? String(n.port) : ''
    let score = 0
    let reason = `${n.layer} · ${n.kind}`
    if (lbl === q || idl === q) {
      score = 120
      reason = 'Exact match'
    } else if (lbl.startsWith(q)) {
      score = 95
      reason = `${n.layer} · prefix`
    } else if (lay === q) {
      score = n.kind === 'layer' ? 110 : 72
      reason = `Layer ${n.layer}`
    } else if (portStr && portStr === q) {
      score = 105
      reason = `Endpoint · ${n.layer}`
    } else if (lbl.includes(q) || idl.includes(q)) {
      score = 78
      reason = `${n.layer} · name`
    } else if (layerLabel && layerLabel.includes(q)) {
      score = n.kind === 'layer' ? 88 : 58
      reason = `${n.layer} · ${LAYER_LABELS[n.layer]}`
    } else if (role.includes(q) || (n.model || '').toLowerCase().includes(q) || (n.division || '').toLowerCase().includes(q)) {
      score = 52
      reason = 'Role / capability'
    } else if (q === 'pain' || q === 'alert' || q === 'error') {
      if (painTargetIds.has(n.id) || n.pain_score > 0 || n.health === 'degraded' || n.health === 'down') {
        score = 98
        reason = 'Active Pulse alert'
      }
    } else if (q === 'gpu' || q === 'silicon') {
      if (n.kind === 'gpu' || n.gpu || n.layer === 'L6') {
        score = n.kind === 'gpu' ? 92 : 66
        reason = `Silicon · ${n.layer}`
      }
    } else if (q === 'flux') {
      if (n.flux_rps > 0 || n.has_mailbox || n.id === 'svc:Flux') {
        score = n.id === 'svc:Flux' ? 115 : 64
        reason = `${n.flux_rps.toFixed(1)} Flux/s`
      }
    } else if (q.length >= 2 && isSubsequence(q, lbl)) {
      score = 40
      reason = `${n.layer} · fuzzy`
    }
    if (score > 0) {
      if (painTargetIds.has(n.id)) score += 15
      hits.push({ node: n, score, reason })
    }
  }
  hits.sort((a, b) => b.score - a.score || a.node.label.localeCompare(b.node.label))
  return hits.slice(0, limit)
}

// ── awkit-compatible 60fps Synapse Pulse FX Queue ──

export interface SynapsePulseFx {
  fromId: string
  toId: string
  progress: number
  speed: number
  color: string
  hot: boolean
}

export class NeuralFxQueue {
  private pulses: SynapsePulseFx[] = []
  private readonly maxPulses: number

  constructor(maxPulses = 96) {
    this.maxPulses = maxPulses
  }

  emit(fromId: string, toId: string, color: string, hot = false): void {
    if (this.pulses.length >= this.maxPulses) {
      this.pulses.shift()
    }
    this.pulses.push({
      fromId,
      toId,
      progress: 0,
      speed: hot ? 0.55 + Math.random() * 0.35 : 0.28 + Math.random() * 0.2,
      color,
      hot,
    })
  }

  step(dtSec: number): readonly SynapsePulseFx[] {
    const dt = Math.min(0.08, Math.max(0.001, dtSec))
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i].progress += this.pulses[i].speed * dt
      if (this.pulses[i].progress >= 1) {
        this.pulses.splice(i, 1)
      }
    }
    return this.pulses
  }

  get activeCount(): number {
    return this.pulses.length
  }

  clear(): void {
    this.pulses = []
  }
}

// ── Built-in Client Blueprint Fallback & Live Bridge Client ──

export function buildFallbackNeuralNetFrame(): NeuralNetFrameV1 {
  const now = new Date().toISOString()
  const nowSec = Math.floor(Date.now() / 1000)
  const nodes: NeuralNode[] = [
    {
      id: 'mesh:aitherium-core',
      label: 'Aitherium Core',
      kind: 'mesh',
      layer: 'L10',
      pillar: 'mesh',
      parent_id: null,
      health: 'ok',
      role: 'Primary sovereign mesh · L0–L12 platform backbone',
      metric: '3 silicon nodes · 374 Flux mailboxes',
      flux_inbox: 0,
      flux_rps: 1.2,
      flux_dropped: 0,
      pain_score: 0,
      deps: [],
      dependents: ['gpu:rtx5090', 'gpu:dgx-spark', 'gpu:onyx-zero', 'mesh:world-model'],
      deep_link: { surface: 'platform_software', label: 'Open Platform Command' },
    },
    {
      id: 'mesh:world-model',
      label: 'World Model · JEPA Spiral',
      kind: 'mesh',
      layer: 'L3',
      pillar: 'cognition',
      parent_id: 'mesh:aitherium-core',
      health: 'ok',
      role: 'LeWorldModel predictive rollout & learning spiral',
      metric: 'JEPA active',
      flux_inbox: 0,
      flux_rps: 0.4,
      flux_dropped: 0,
      pain_score: 0,
      deps: ['mesh:aitherium-core'],
      dependents: [],
      deep_link: { surface: 'platform_research', label: 'Open Research Engine' },
    },
    {
      id: 'gpu:rtx5090',
      label: 'RTX 5090 · Fleet Host',
      kind: 'gpu',
      layer: 'L6',
      pillar: 'silicon',
      parent_id: 'mesh:aitherium-core',
      health: 'ok',
      role: 'Primary $0 local AitherZeal-35B v3 + 8 LoRAs',
      port: 8126,
      gpu: true,
      vram_gb: 32,
      model: 'AitherZeal-35B v3',
      metric: '32 GB · AitherZeal-35B v3',
      flux_inbox: 0,
      flux_rps: 0.8,
      flux_dropped: 0,
      pain_score: 0,
      deps: ['mesh:aitherium-core'],
      dependents: ['svc:AitherRouter'],
      deep_link: { surface: 'platform_silicon', label: 'Open Silicon Fabric' },
    },
    {
      id: 'gpu:dgx-spark',
      label: 'DGX Spark · 128GB Unified',
      kind: 'gpu',
      layer: 'L6',
      pillar: 'silicon',
      parent_id: 'mesh:aitherium-core',
      health: 'ok',
      role: 'Engineer-35B + Bonsai-2.5-27B + QAT + PXE',
      port: 8124,
      gpu: true,
      vram_gb: 128,
      model: 'AitherZeal-35B-Engineer',
      metric: '128 GB · Engineer + Bonsai',
      flux_inbox: 0,
      flux_rps: 0.5,
      flux_dropped: 0,
      pain_score: 0,
      deps: ['mesh:aitherium-core'],
      dependents: ['svc:AitherRouter'],
      deep_link: { surface: 'platform_silicon', label: 'Open Silicon Fabric' },
    },
    {
      id: 'gpu:onyx-zero',
      label: 'Onyx Zero · RTX 5070 Laptop',
      kind: 'gpu',
      layer: 'L6',
      pillar: 'silicon',
      parent_id: 'mesh:aitherium-core',
      health: 'ok',
      role: 'AitherCore-14B Anima Omni mobile workstation',
      port: 10000,
      gpu: true,
      vram_gb: 8,
      model: 'AitherCore-14B Anima Omni',
      metric: '8 GB · AitherCore-14B Omni',
      flux_inbox: 0,
      flux_rps: 0.3,
      flux_dropped: 0,
      pain_score: 0,
      deps: ['mesh:aitherium-core'],
      dependents: [],
      deep_link: { surface: 'platform_silicon', label: 'Open Silicon Fabric' },
    },
  ]

  const seedServices: Array<{ key: string; layer: string; role: string; port: number; deps: string[]; gpu?: boolean }> = [
    { key: 'Flux', layer: 'L0', role: '374-mailbox event & neural bus', port: 8117, deps: [] },
    { key: 'Strata', layer: 'L0', role: 'Distributed mesh RAID storage', port: 8138, deps: ['Flux'] },
    { key: 'Genesis', layer: 'L1', role: 'Fleet orchestrator & mission control', port: 8001, deps: ['Flux'] },
    { key: 'Pulse', layer: 'L1', role: 'AitherPulse vital signs & pain engine', port: 8081, deps: ['Flux'] },
    { key: 'AitherBrain', layer: 'L2', role: 'Linked evidence knowledge graph', port: 8118, deps: ['Strata', 'Flux'] },
    { key: 'AitherWorldModel', layer: 'L3', role: 'JEPA predictive rollout model', port: 8197, deps: ['AitherBrain', 'Flux'], gpu: true },
    { key: 'AitherShell', layer: 'L4', role: 'Multi-harness awsh PTY daemon', port: 8362, deps: ['Genesis', 'Flux'] },
    { key: 'MCPGateway', layer: 'L4', role: '2-hop semantic MCP gateway (2,568 tools)', port: 8182, deps: ['Flux'] },
    { key: 'AitherPrime', layer: 'L5', role: 'Prime Spirit orchestrator', port: 10001, deps: ['MCPGateway', 'AitherRouter'] },
    { key: 'Demiurge', layer: 'L5', role: 'Code architecture & Forge agent', port: 10011, deps: ['AitherShell', 'MCPGateway'] },
    { key: 'AitherRouter', layer: 'L6', role: '$0 sovereign MicroScheduler router', port: 8150, deps: ['Flux'], gpu: true },
    { key: 'Awrise', layer: 'L7', role: 'Deterministic scheduled wake engine', port: 8165, deps: ['Genesis', 'Pulse'] },
    { key: 'AitherMicroSec', layer: 'L8', role: 'Zero-libc threat intel & STIX firewall', port: 8240, deps: ['Flux', 'Pulse'] },
    { key: 'AitherBench', layer: 'L9', role: 'Harbor & batch=1 silicon benchmark lab', port: 8191, deps: ['AitherRouter'] },
    { key: 'MeshCore', layer: 'L10', role: 'Headscale/WireGuard AitherMesh core', port: 8125, deps: ['Genesis'] },
    { key: 'FAIRIES', layer: 'L11', role: 'Spatial AI Supercomputer OS', port: 47940, deps: ['AitherRouter', 'MCPGateway', 'Pulse'] },
    { key: 'TunnelEdge', layer: 'L12', role: 'Cloudflare edge & a30.sh / fairies.space', port: 443, deps: ['FAIRIES', 'AitherMicroSec'] },
  ]

  const edges: NeuralEdge[] = [
    { from: 'mesh:world-model', to: 'mesh:aitherium-core', kind: 'mesh', rps: 0.4, hot: true },
    { from: 'gpu:rtx5090', to: 'mesh:aitherium-core', kind: 'gpu', rps: 1, hot: true },
    { from: 'gpu:dgx-spark', to: 'mesh:aitherium-core', kind: 'gpu', rps: 1, hot: true },
    { from: 'gpu:onyx-zero', to: 'mesh:aitherium-core', kind: 'gpu', rps: 1, hot: true },
  ]

  const layers: NeuralLayerSummary[] = LAYER_ORDER.map((lid) => {
    const svcs = seedServices.filter((s) => s.layer === lid)
    nodes.push({
      id: `layer:${lid}`,
      label: `${lid} · ${LAYER_LABELS[lid]}`,
      kind: 'layer',
      layer: lid,
      pillar: lid.toLowerCase(),
      parent_id: 'mesh:aitherium-core',
      health: 'ok',
      role: `${svcs.length} core services in ${LAYER_LABELS[lid]}`,
      service_count: svcs.length,
      metric: `${svcs.length} svcs · ok`,
      flux_inbox: 0,
      flux_rps: 0.2,
      flux_dropped: 0,
      pain_score: 0,
      deps: ['mesh:aitherium-core'],
      dependents: svcs.map((s) => `svc:${s.key}`),
      deep_link: { surface: lid === 'L6' ? 'platform_silicon' : lid === 'L5' ? 'beadspace' : 'platform_software', label: `Open ${LAYER_LABELS[lid]}` },
    })
    edges.push({ from: `layer:${lid}`, to: 'mesh:aitherium-core', kind: 'dep', rps: 0.2, hot: false })
    for (const s of svcs) {
      nodes.push({
        id: `svc:${s.key}`,
        label: s.key,
        kind: 'service',
        layer: lid,
        pillar: lid.toLowerCase(),
        parent_id: `layer:${lid}`,
        health: 'ok',
        role: s.role,
        port: s.port,
        gpu: Boolean(s.gpu),
        criticality: 'critical',
        has_mailbox: true,
        flux_inbox: 0,
        flux_rps: 0.3,
        flux_dropped: 0,
        pain_score: 0,
        deps: s.deps.map((d) => `svc:${d}`),
        dependents: [],
        deep_link: { surface: lid === 'L6' ? 'platform_silicon' : lid === 'L5' ? 'beadspace' : 'platform_software', label: `Open ${LAYER_LABELS[lid]}` },
      })
      for (const d of s.deps) {
        edges.push({ from: `svc:${s.key}`, to: `svc:${d}`, kind: 'flux', rps: 0.3, hot: true })
      }
    }
    return {
      id: lid,
      name: LAYER_LABELS[lid],
      pillar: lid.toLowerCase(),
      service_count: svcs.length,
      healthy_count: svcs.length,
      degraded_count: 0,
      pain_score: 0,
      flux_rps: 0.3,
      flux_dropped: 0,
      health: 'ok',
    }
  })

  // Backfill bidirectional downstream dependents so 1-click Inspector traversal works in blueprint mode
  const byId = new Map(nodes.map((n) => [n.id, n]))
  for (const n of nodes) {
    if (n.kind !== 'service') continue
    for (const depId of n.deps) {
      const target = byId.get(depId)
      if (target && !target.dependents.includes(n.id)) {
        target.dependents.push(n.id)
      }
    }
  }

  const totalFluxRps = Number(
    nodes.reduce((acc, n) => acc + (n.kind === 'service' ? n.flux_rps : 0), 0).toFixed(1),
  )

  return {
    ok: true,
    schema: 'aither.fairies-neuralnet/1',
    seq: 1,
    generated_at: now,
    mode: 'client_blueprint',
    sources: { services: 'client_blueprint', galaxy: 'client_blueprint', flux: 'client_blueprint', pulse: 'client_blueprint' },
    totals: {
      meshes: 1,
      devices: 3,
      devices_online: '3',
      inference_per_sec: null,
      layers: 13,
      services_total: seedServices.length,
      services_healthy: seedServices.length,
      services_degraded: 0,
      nodes_total: nodes.length,
      edges_total: edges.length,
      flux_mailboxes: 374,
      flux_rps: totalFluxRps,
      flux_dropped_rps: 0,
      active_pain_signals: 0,
      total_pain_score: 0,
    },
    pulse: {
      source: 'client_blueprint',
      cpu_percent: 0,
      memory_percent: 0,
      memory_mb: 0,
      disk_percent: 0,
      events_per_minute: 0,
      total_pain_score: 0,
      pain_level: 'calm',
      active_pain_signals: 0,
      pain_points: [],
      recent_events: [],
      history: [{ ts: nowSec, cpu: 0, mem: 0, pain: 0, epm: 0 }],
    },
    layers,
    nodes,
    edges,
  }
}

export function applyNeuralNetDelta(frame: NeuralNetFrameV1, delta: NeuralNetDeltaV1): NeuralNetFrameV1 {
  const hotById = new Map(delta.hot_nodes.map((h) => [h.id, h]))
  const nodes = frame.nodes.map((n) => {
    const h = hotById.get(n.id)
    if (!h) {
      if (n.flux_rps > 0 || n.pain_score > 0) {
        return { ...n, flux_rps: 0, flux_dropped: 0, pain_score: 0, health: n.health === 'degraded' ? ('ok' as NeuralHealth) : n.health }
      }
      return n
    }
    return {
      ...n,
      health: h.health,
      pain_score: h.pain_score,
      flux_rps: h.flux_rps,
      flux_dropped: h.flux_dropped,
      flux_inbox: h.flux_inbox,
    }
  })
  return {
    ...frame,
    seq: delta.seq,
    generated_at: delta.generated_at,
    mode: delta.mode,
    totals: delta.totals,
    pulse: delta.pulse,
    layers: delta.layers.length > 0 ? delta.layers : frame.layers,
    nodes,
  }
}

export async function fetchNeuralNetSnapshot(force = false): Promise<NeuralNetFrameV1 | null> {
  try {
    const res = await fetch(`/api/neuralnet/snapshot${force ? '?force=1' : ''}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const data = (await res.json()) as NeuralNetFrameV1
    if (data && data.ok && Array.isArray(data.nodes) && data.nodes.length > 0) {
      return data
    }
    return null
  } catch {
    return null
  }
}

export async function fetchNeuralNetDelta(sinceSeq: number): Promise<NeuralNetDeltaV1 | null> {
  try {
    const res = await fetch(`/api/neuralnet/delta?since_seq=${encodeURIComponent(String(sinceSeq))}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    })
    if (!res.ok) return null
    const data = (await res.json()) as NeuralNetDeltaV1
    if (data && data.ok && typeof data.seq === 'number') {
      return data
    }
    return null
  } catch {
    return null
  }
}

export async function postNeuralNetVerb(action: string, payload: Record<string, unknown> = {}): Promise<NeuralVerbResult> {
  try {
    const res = await fetch('/api/neuralnet/verb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload, ...payload }),
      signal: AbortSignal.timeout(5000),
    })
    const data = (await res.json().catch(() => ({}))) as NeuralVerbResult
    if (!res.ok) {
      return { ok: false, action, error: data.error || `HTTP ${res.status}` }
    }
    return { ...data, ok: data.ok !== false }
  } catch (err) {
    return { ok: false, action, error: err instanceof Error ? err.message : 'network_error' }
  }
}
