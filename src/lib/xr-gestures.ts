'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS SPATIAL XR GESTURE ENGINE — Client-Side + Host-Bridged Parity

   Provides zero-latency spatial computer-use inputs for XREAL Aura (Android XR)
   and XREAL Air / One / 1S optical-see-through AR glasses:
     • $1 Unistroke Air-Rune Recognizer (exact geometric parity with awnix-glyph-cast
       & awnix-xr, plus user-taught custom runes persisted in localStorage)
     • 4-Bank Tactical Air-Stratagems (COMMAND / SPIRITS / TACTICAL / CAPTURE)
     • Head-Pose IMU Gesture Detector (opt-in workspace head-pan, nod-confirm,
       shake-dismiss with hysteresis & cooldown)
     • Multi-finger Compute Puck / Hand-Pinch swipe classifier (3F/4F parity)
     • Optical-See-Through XR Preferences (prism_clear / spatial_swarm / void_focus,
       FOV safe-area margin, UI scale 90%–130%, contrast boost, paired awnix-xr host)
   ═══════════════════════════════════════════════════════════════════════════ */

export type XrBackdropMode = 'prism_clear' | 'spatial_swarm' | 'void_focus'
export type XrContrastPreset = 'prism' | 'daylight' | 'cinema'
export type XrStratagemBank = 'command' | 'spirits' | 'tactical' | 'capture'
export type XrArrowDir = 'U' | 'D' | 'L' | 'R'

export interface XrOpticsConfig {
  enabled: boolean
  backdrop: XrBackdropMode
  contrast: XrContrastPreset
  scalePct: 90 | 100 | 115 | 130
  fovSafeMargin: boolean
  pinchTargets: boolean
  imuEnabled: boolean
  imuHeadPanWorkspace: boolean
  imuNodConfirm: boolean
  remoteHostUrl: string
  remoteToken: string
}

export const DEFAULT_XR_OPTICS: XrOpticsConfig = {
  enabled: false,
  backdrop: 'prism_clear',
  contrast: 'prism',
  scalePct: 115,
  fovSafeMargin: true,
  pinchTargets: true,
  imuEnabled: false,
  imuHeadPanWorkspace: false,
  imuNodConfirm: false,
  remoteHostUrl: '',
  remoteToken: '',
}

export const XR_OPTICS_STORAGE_KEY = 'uprize:xr-optics:v1'
export const XR_RUNES_STORAGE_KEY = 'uprize:xr-runes:v1'

export function loadXrOpticsConfig(): XrOpticsConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_XR_OPTICS }
  try {
    const raw = window.localStorage.getItem(XR_OPTICS_STORAGE_KEY)
    const legacy = window.localStorage.getItem('uprize:xr-glass') === '1'
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<XrOpticsConfig>
      return { ...DEFAULT_XR_OPTICS, ...parsed, enabled: Boolean(parsed.enabled ?? legacy) }
    }
    return { ...DEFAULT_XR_OPTICS, enabled: legacy }
  } catch {
    return { ...DEFAULT_XR_OPTICS }
  }
}

export function saveXrOpticsConfig(cfg: XrOpticsConfig): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(XR_OPTICS_STORAGE_KEY, JSON.stringify(cfg))
    if (cfg.enabled) window.localStorage.setItem('uprize:xr-glass', '1')
    else window.localStorage.removeItem('uprize:xr-glass')
  } catch {
    /* ignore */
  }
}

/** Detect XREAL Aura / Android XR runtime or explicit ?xr=1 query param. */
export function detectXrLaunchHint(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const sp = new URLSearchParams(window.location.search)
    if (sp.get('xr') === '1' || sp.get('mode') === 'xr' || sp.get('glasses') === '1') return true
    const ua = (navigator.userAgent || '').toLowerCase()
    if (ua.includes('xreal') || ua.includes('android xr') || ua.includes('project aura')) return true
  } catch {
    /* ignore */
  }
  return false
}

// ---------------------------------------------------------------------------
// $1 Unistroke Air-Rune Recognizer (exact geometry parity with awnix-xr)
// ---------------------------------------------------------------------------

export type Pt2 = readonly [number, number]

export interface XrRuneSpec {
  id: string
  name: string
  glyph: string
  action: string
  remoteCmd?: string
  templates: Pt2[][]
}

const R_N = 64
const R_SIZE = 250
const R_HALF_DIAG = 0.5 * Math.hypot(R_SIZE, R_SIZE)
const R_PHI = 0.5 * (-1 + Math.sqrt(5))
const R_ANGLE_PREC = (2 * Math.PI) / 180

function pathLen(pts: readonly Pt2[]): number {
  let d = 0
  for (let i = 1; i < pts.length; i++) {
    d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  return d
}

function resample(pts: readonly Pt2[], n = R_N): Pt2[] {
  if (pts.length < 2) return Array.from({ length: n }, () => pts[0] ?? ([0, 0] as Pt2))
  const work: [number, number][] = pts.map(([x, y]) => [x, y])
  const step = pathLen(work) / (n - 1)
  if (step <= 1e-6) return Array.from({ length: n }, () => work[0])
  let accum = 0
  const out: Pt2[] = [work[0]]
  let i = 1
  while (i < work.length) {
    const d = Math.hypot(work[i][0] - work[i - 1][0], work[i][1] - work[i - 1][1])
    if (accum + d >= step && d > 1e-9) {
      const t = (step - accum) / d
      const q: [number, number] = [
        work[i - 1][0] + t * (work[i][0] - work[i - 1][0]),
        work[i - 1][1] + t * (work[i][1] - work[i - 1][1]),
      ]
      out.push(q)
      work.splice(i, 0, q)
      accum = 0
    } else {
      accum += d
    }
    i++
  }
  while (out.length < n) out.push(work[work.length - 1])
  return out.slice(0, n)
}

function centroid(pts: readonly Pt2[]): [number, number] {
  const n = Math.max(1, pts.length)
  let sx = 0
  let sy = 0
  for (const [x, y] of pts) {
    sx += x
    sy += y
  }
  return [sx / n, sy / n]
}

function rotateBy(pts: readonly Pt2[], rad: number): Pt2[] {
  const [cx, cy] = centroid(pts)
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return pts.map(([x, y]) => [(x - cx) * c - (y - cy) * s + cx, (x - cx) * s + (y - cy) * c + cy] as const)
}

function normalizeStroke(pts: readonly Pt2[]): Pt2[] {
  let r = resample(pts, R_N)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const [x, y] of r) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const w = Math.max(1e-3, maxX - minX)
  const h = Math.max(1e-3, maxY - minY)
  if (Math.min(w, h) / Math.max(w, h) < 0.22) {
    const sc = R_SIZE / Math.max(w, h)
    r = r.map(([x, y]) => [x * sc, y * sc] as const)
  } else {
    r = r.map(([x, y]) => [(x * R_SIZE) / w, (y * R_SIZE) / h] as const)
  }
  const [cx, cy] = centroid(r)
  return r.map(([x, y]) => [x - cx, y - cy] as const)
}

function pathDist(a: readonly Pt2[], b: readonly Pt2[]): number {
  let s = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i++) s += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1])
  return s / Math.max(1, n)
}

function bestAngleDist(pts: readonly Pt2[], tmpl: readonly Pt2[]): number {
  let a = (-24 * Math.PI) / 180
  let b = (24 * Math.PI) / 180
  let x1 = R_PHI * a + (1 - R_PHI) * b
  let f1 = pathDist(rotateBy(pts, x1), tmpl)
  let x2 = (1 - R_PHI) * a + R_PHI * b
  let f2 = pathDist(rotateBy(pts, x2), tmpl)
  while (Math.abs(b - a) > R_ANGLE_PREC) {
    if (f1 < f2) {
      b = x2
      x2 = x1
      f2 = f1
      x1 = R_PHI * a + (1 - R_PHI) * b
      f1 = pathDist(rotateBy(pts, x1), tmpl)
    } else {
      a = x1
      x1 = x2
      f1 = f2
      x2 = (1 - R_PHI) * a + R_PHI * b
      f2 = pathDist(rotateBy(pts, x2), tmpl)
    }
  }
  return Math.min(f1, f2)
}

function circlePts(): Pt2[] {
  return Array.from({ length: 37 }, (_, i) => {
    const t = (i * 2 * Math.PI) / 36
    return [Math.round((125 + 100 * Math.cos(t)) * 10) / 10, Math.round((125 + 100 * Math.sin(t)) * 10) / 10] as const
  })
}

function cArcPts(): Pt2[] {
  const out: Pt2[] = []
  for (let deg = 45; deg < 320; deg += 12) {
    const rad = (deg * Math.PI) / 180
    out.push([Math.round((135 + 95 * Math.cos(rad)) * 10) / 10, Math.round((125 + 95 * Math.sin(rad)) * 10) / 10])
  }
  return out
}

export const STARTER_XR_RUNES: readonly XrRuneSpec[] = [
  { id: 'circle', name: 'Aither Copilot', glyph: '○', action: 'uprize.copilot', remoteCmd: 'awnix-open-app http://127.0.0.1:9446/chat', templates: [circlePts()] },
  { id: 'triangle', name: 'Live Agents 3D', glyph: '△', action: 'uprize.ws2', remoteCmd: 'awnix-stage-cascade toggle', templates: [[[125, 25], [225, 210], [25, 210], [125, 25]]] },
  { id: 'bolt', name: 'Agent Drive / Do', glyph: '⚡', action: 'uprize.agent_do', remoteCmd: 'awnix-agent-do', templates: [[[40, 40], [210, 40], [40, 210], [210, 210]]] },
  { id: 'check', name: 'Voice & Dictate', glyph: '✓', action: 'uprize.voice', remoteCmd: 'awnix-dictate toggle', templates: [[[35, 130], [105, 210], [220, 40]]] },
  { id: 'square', name: 'Files & Strata', glyph: '□', action: 'uprize.files', remoteCmd: 'awnix-strata-files', templates: [[[35, 35], [215, 35], [215, 215], [35, 215], [35, 35]]] },
  { id: 'scurve', name: '3D Earth Globe', glyph: 'S', action: 'uprize.ws3', remoteCmd: 'awnix-screenshot vision', templates: [[[200, 50], [120, 30], [55, 65], [70, 115], [165, 135], [205, 180], [140, 220], [50, 205]]] },
  { id: 'carc', name: 'Settings & XR', glyph: 'C', action: 'uprize.settings', remoteCmd: 'awnix-console-app', templates: [cArcPts()] },
  { id: 'caret', name: 'Radial Wheel', glyph: '^', action: 'uprize.radial', remoteCmd: 'awnix-radial', templates: [[[35, 200], [125, 40], [215, 200]]] },
  { id: 'm_arch', name: 'Spread 3D Arc', glyph: 'M', action: 'uprize.spread_arc', remoteCmd: 'awnix-mission-control', templates: [[[35, 210], [35, 45], [125, 145], [215, 45], [215, 210]]] },
  { id: 'alpha', name: 'Terminal / Shell', glyph: 'α', action: 'uprize.terminal', remoteCmd: 'awdesk terminal', templates: [[[210, 55], [115, 195], [45, 145], [115, 65], [215, 205]]] },
]

export function loadXrRunes(): XrRuneSpec[] {
  if (typeof window === 'undefined') return [...STARTER_XR_RUNES]
  try {
    const raw = window.localStorage.getItem(XR_RUNES_STORAGE_KEY)
    if (raw) {
      const custom = JSON.parse(raw) as XrRuneSpec[]
      if (Array.isArray(custom) && custom.length > 0) {
        const byId = new Map<string, XrRuneSpec>()
        for (const r of STARTER_XR_RUNES) byId.set(r.id, r)
        for (const r of custom) if (r && r.id && Array.isArray(r.templates)) byId.set(r.id, r)
        return [...byId.values()]
      }
    }
  } catch {
    /* ignore */
  }
  return [...STARTER_XR_RUNES]
}

export function saveCustomXrRune(rune: XrRuneSpec): XrRuneSpec[] {
  const all = loadXrRunes()
  const next = [...all.filter((r) => r.id !== rune.id), rune]
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(XR_RUNES_STORAGE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  return next
}

export function recognizeAirRune(
  pts: readonly Pt2[],
  runes: readonly XrRuneSpec[],
  minScore = 0.68,
): { matched: boolean; score: number; rune?: XrRuneSpec; closest?: XrRuneSpec } {
  if (pts.length < 3 || pathLen(pts) < 14) return { matched: false, score: 0 }
  const cand = normalizeStroke(pts)
  const candRev = normalizeStroke([...pts].reverse())
  let best: XrRuneSpec | undefined
  let bestDist = Infinity
  for (const rune of runes) {
    for (const tmpl of rune.templates) {
      if (tmpl.length < 3) continue
      const nt = normalizeStroke(tmpl)
      const d = Math.min(bestAngleDist(cand, nt), bestAngleDist(candRev, nt))
      if (d < bestDist) {
        bestDist = d
        best = rune
      }
    }
  }
  const score = Math.max(0, Math.min(1, 1 - bestDist / R_HALF_DIAG))
  if (!best || score < minScore) return { matched: false, score: Math.round(score * 1000) / 1000, closest: best }
  return { matched: true, score: Math.round(score * 1000) / 1000, rune: best, closest: best }
}

// ---------------------------------------------------------------------------
// Tactical 4-Bank Air-Stratagem Catalog (Prefix-Free per Bank)
// ---------------------------------------------------------------------------

export interface XrStratagemItem {
  id: string
  bank: XrStratagemBank
  label: string
  icon: string
  seq: readonly XrArrowDir[]
  action: string
  desc: string
}

export const ARROW_GLYPH: Record<XrArrowDir, string> = { U: '↑', D: '↓', L: '←', R: '→' }

export const XR_STRATAGEMS: readonly XrStratagemItem[] = [
  // COMMAND bank
  { id: 'call_copilot', bank: 'command', label: 'Aither Copilot', icon: '✦', seq: ['U', 'R', 'D', 'D'], action: 'uprize.copilot', desc: 'Open Spatial Copilot & Chat' },
  { id: 'call_dictate', bank: 'command', label: 'Voice Dictate', icon: '🎙', seq: ['D', 'U', 'L', 'R'], action: 'uprize.voice', desc: 'Hands-free voice command / Whisper STT' },
  { id: 'call_radial', bank: 'command', label: 'Radial Wheel', icon: '◎', seq: ['U', 'L', 'D', 'R'], action: 'uprize.radial', desc: 'Summon 2-tier Spirit Constellation' },
  { id: 'call_brain', bank: 'command', label: 'Two-Tier Brain', icon: '◈', seq: ['R', 'U', 'R', 'D'], action: 'uprize.brain', desc: 'Memory, Search, Deep Research & CodeGraph' },
  { id: 'call_terminal', bank: 'command', label: 'AitherShell', icon: '⌨', seq: ['L', 'R', 'D', 'U'], action: 'uprize.terminal', desc: 'Spawn spatial terminal window' },
  { id: 'call_browser', bank: 'command', label: 'Spatial Browser', icon: '🌐', seq: ['R', 'D', 'L', 'U'], action: 'uprize.browser', desc: 'Open sovereign web frame' },
  // SPIRITS bank
  { id: 'spirit_beadspace', bank: 'spirits', label: 'BeadSpace Swarm', icon: '❖', seq: ['U', 'U', 'R'], action: 'uprize.ws2', desc: 'Jump to Workspace 2 Live Agents 3D' },
  { id: 'spirit_agent_do', bank: 'spirits', label: 'Aither Agent-Do', icon: '⚡', seq: ['U', 'D', 'R', 'U'], action: 'uprize.agent_do', desc: 'Operate desktop window with 2,060 MCP tools' },
  { id: 'spirit_mcp_ui', bank: 'spirits', label: 'MCP-to-UI Forge', icon: '⚙', seq: ['R', 'R', 'U'], action: 'uprize.mcp_ui', desc: 'Project dynamic A2UI workspace' },
  { id: 'spirit_crm', bank: 'spirits', label: 'SalesCompel CRM', icon: '💼', seq: ['D', 'R', 'R'], action: 'uprize.crm', desc: 'Open 5-column Sovereign CRM Kanban' },
  { id: 'spirit_proton', bank: 'spirits', label: 'Proton Sovereign', icon: '🛡', seq: ['L', 'L', 'U'], action: 'uprize.proton', desc: 'Open Mail, Pass SoD, Drive & VPN Suite' },
  // TACTICAL bank
  { id: 'tac_spread', bank: 'tactical', label: '3D Spatial Arc', icon: '◫', seq: ['L', 'U', 'R'], action: 'uprize.spread_arc', desc: 'Arrange all open windows in 70° FOV arc' },
  { id: 'tac_snap_l', bank: 'tactical', label: 'Snap Left Half', icon: '◧', seq: ['L', 'L', 'D'], action: 'host.window.snap_left', desc: 'Snap active window left' },
  { id: 'tac_snap_r', bank: 'tactical', label: 'Snap Right Half', icon: '◨', seq: ['R', 'R', 'D'], action: 'host.window.snap_right', desc: 'Snap active window right' },
  { id: 'tac_max', bank: 'tactical', label: 'Maximize Window', icon: '⛶', seq: ['U', 'U', 'U'], action: 'host.window.maximize', desc: 'Maximize active window cleanly' },
  { id: 'tac_stage', bank: 'tactical', label: 'Stage / Park', icon: '↓', seq: ['D', 'D', 'D'], action: 'host.window.minimize', desc: 'Park active window to Stage Strip' },
  { id: 'tac_mission', bank: 'tactical', label: 'Mission Control', icon: '⊞', seq: ['U', 'L', 'U'], action: 'host.mission_control', desc: 'Overview all windows & workspaces' },
  // CAPTURE bank
  { id: 'cap_earth', bank: 'capture', label: '3D Living Globe', icon: '🌍', seq: ['U', 'R', 'U'], action: 'uprize.ws3', desc: 'Jump to Workspace 3 ShadowBroker Earth' },
  { id: 'cap_vision', bank: 'capture', label: 'Vision Screen Ask', icon: '👁', seq: ['D', 'L', 'D'], action: 'host.vision.ask', desc: 'Analyze current screen via Vision AI' },
  { id: 'cap_void', bank: 'capture', label: 'Void Focus Optics', icon: '🥽', seq: ['D', 'U', 'D'], action: 'xr.cycle_backdrop', desc: 'Cycle Prism Clear / Swarm / Void Focus' },
  { id: 'cap_vmon', bank: 'capture', label: '+ Virtual XR Mon', icon: '🖥', seq: ['R', 'U', 'L'], action: 'host.virtual_monitor_add', desc: 'Create extra headless XR workspace monitor' },
]

export function formatStratSeq(seq: readonly XrArrowDir[]): string {
  return seq.map((d) => ARROW_GLYPH[d]).join('')
}

export function classifyFlickDir(dx: number, dy: number, minPx = 28): XrArrowDir | null {
  if (Math.hypot(dx, dy) < minPx) return null
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'R' : 'L'
  return dy < 0 ? 'U' : 'D'
}

export function classifyMultiSwipe(fingers: number, dx: number, dy: number, minPx = 48): string | null {
  if (fingers < 3 || Math.hypot(dx, dy) < minPx) return null
  const horiz = Math.abs(dx) >= Math.abs(dy)
  if (fingers === 3) {
    if (horiz) return dx > 0 ? 'workspace.prev' : 'workspace.next'
    return dy < 0 ? 'window.maximize' : 'window.minimize'
  }
  if (horiz) return dx > 0 ? 'layer.next' : 'layer.prev'
  return dy < 0 ? 'mission_control' : 'stage.toggle'
}

/** Parse `aither://xr?host=...&port=9455&token=...` into base URL + token (private hosts only). */
export function parseXrPairString(raw: string): { baseUrl: string; token: string } | null {
  const s = raw.trim()
  if (!s) return null
  try {
    if (s.startsWith('aither://xr?')) {
      const sp = new URLSearchParams(s.slice('aither://xr?'.length))
      const host = (sp.get('host') || sp.get('mesh') || sp.get('lan') || '').trim()
      const port = Number(sp.get('port') || '9455')
      const token = (sp.get('token') || '').trim()
      if (!isPrivateXrHost(host) || !Number.isFinite(port) || port < 1024 || port > 65535) return null
      return { baseUrl: `http://${host}:${port}`, token }
    }
    const u = new URL(s)
    if (!isPrivateXrHost(u.hostname)) return null
    const tok = u.searchParams.get('token') || ''
    return { baseUrl: `${u.protocol}//${u.host}`, token: tok }
  } catch {
    return null
  }
}

export function isPrivateXrHost(host: string): boolean {
  const h = host.trim().toLowerCase()
  if (h === '127.0.0.1' || h === 'localhost') return true
  const parts = h.split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false
  if (parts[0] === 10) return true
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true
  if (parts[0] === 192 && parts[1] === 168) return true
  if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true
  return false
}
