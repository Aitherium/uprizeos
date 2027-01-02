/* ═══════════════════════════════════════════════════════════════════════════
   Pure OS Window Geometry, Smart Snap Zones & Focus-Cycling Helpers
   (UprizeOS · HearthOS · AitherOS · FAIRIES)

   Single source of truth for:
   - Whether the 38px top window-restore strip renders (and reserves top space)
   - Whether the bottom AdaptiveActionBar renders (and reserves bottom space)
   - Default maximized state & uncapped bounded floating window rectangles
   - Smart edge/half/quarter/full-canvas snap zone detection & preview rects
   - Viewport resize clamping & deterministic MRU Alt+Tab focus cycling
   ═══════════════════════════════════════════════════════════════════════════ */

export interface WorkspaceChromeInput {
  isEmbedded: boolean
  activeOsTier: string
  shellMode: string
  adaptiveBarEnabled: boolean
  openWindowCount: number
}

export interface WorkspaceChromeInsets {
  isWorkOrFairies: boolean
  showAdaptiveBar: boolean
  showWindowStrip: boolean
  topChromePx: number
  bottomChromePx: number
  layer1Class: string
}

export function computeWorkspaceChromeInsets(input: WorkspaceChromeInput): WorkspaceChromeInsets {
  const isWorkOrFairies =
    (input.activeOsTier === 'uprizeos' || input.activeOsTier === 'fairies') &&
    input.shellMode !== 'zen'
  const showAdaptiveBar = isWorkOrFairies
    ? input.adaptiveBarEnabled
    : !input.isEmbedded && input.adaptiveBarEnabled
  const showWindowStrip =
    input.openWindowCount > 0 && !(input.adaptiveBarEnabled && isWorkOrFairies)

  const topChromePx = input.isEmbedded
    ? showWindowStrip
      ? 38
      : 0
    : 34 + (showWindowStrip ? 38 : 0)
  const bottomChromePx = input.isEmbedded
    ? showAdaptiveBar
      ? 56
      : 0
    : showAdaptiveBar
      ? 62
      : 0

  const topCls = input.isEmbedded
    ? showWindowStrip
      ? 'top-[38px]'
      : 'top-0'
    : showWindowStrip
      ? 'top-[calc(var(--awnix-top-inset,34px)+38px)]'
      : 'top-[var(--awnix-top-inset,34px)]'

  const bottomCls = input.isEmbedded
    ? showAdaptiveBar
      ? 'bottom-[56px]'
      : 'bottom-0'
    : showAdaptiveBar
      ? 'bottom-[var(--awnix-bottom-inset,62px)]'
      : 'bottom-0'

  return {
    isWorkOrFairies,
    showAdaptiveBar,
    showWindowStrip,
    topChromePx,
    bottomChromePx,
    layer1Class: `${topCls} ${bottomCls}`,
  }
}

export interface WindowRectOptions {
  vw?: number
  vh?: number
  showWindowStrip?: boolean
  showAdaptiveBar?: boolean
}

export function shouldDefaultWindowMaximized(_embedded: boolean): boolean {
  return true
}

function resolveStageDimensions(embedded: boolean, opts?: WindowRectOptions) {
  const vw =
    typeof opts?.vw === 'number'
      ? opts.vw
      : typeof window !== 'undefined'
        ? window.innerWidth
        : 1280
  const vh =
    typeof opts?.vh === 'number'
      ? opts.vh
      : typeof window !== 'undefined'
        ? window.innerHeight
        : 800

  const showWindowStrip = Boolean(opts?.showWindowStrip)
  const showAdaptiveBar = opts?.showAdaptiveBar ?? true

  // Layer 1 is already inset by topChromePx and bottomChromePx; compute the
  // actual interior stage height once without double-subtracting chrome reserves.
  const topChromePx = embedded ? (showWindowStrip ? 38 : 0) : 34 + (showWindowStrip ? 38 : 0)
  const bottomChromePx = embedded ? (showAdaptiveBar ? 56 : 0) : showAdaptiveBar ? 62 : 0
  const stageW = Math.max(300, vw)
  const stageH = Math.max(220, vh - topChromePx - bottomChromePx)
  return {
    stageW,
    stageH,
    availW: Math.max(284, stageW - 16),
    availH: Math.max(204, stageH - 16),
  }
}

export function computeBoundedWindowRect(
  prefW: number,
  prefH: number,
  index: number,
  embedded: boolean,
  opts?: WindowRectOptions,
) {
  const { availW, availH } = resolveStageDimensions(embedded, opts)
  const w = Math.round(Math.min(availW, Math.max(prefW, Math.round(availW * 0.88))))
  const h = Math.round(Math.min(availH, Math.max(prefH, Math.round(availH * 0.88))))
  const step = (index % 4) * 18
  const maxX = Math.max(8, availW - w + 8)
  const maxY = Math.max(8, availH - h + 8)
  const baseX = availW < 760 ? 8 : Math.max(8, Math.round((availW - w) * 0.5) + 8)
  const x = Math.round(Math.max(8, Math.min(baseX + step, maxX)))
  const y = Math.round(Math.max(8, Math.min(8 + step, maxY)))
  return { x, y, w, h }
}

export function clampExistingWindowRect<T extends { x: number; y: number; w: number; h: number }>(
  win: T,
  embedded: boolean,
  opts?: WindowRectOptions,
): T {
  const { availW, availH } = resolveStageDimensions(embedded, opts)
  const minW = Math.min(340, availW)
  const minH = Math.min(240, availH)
  const w = Math.round(Math.max(minW, Math.min(win.w, availW)))
  const h = Math.round(Math.max(minH, Math.min(win.h, availH)))
  const x = Math.round(Math.max(8, Math.min(win.x, Math.max(8, availW - w + 8))))
  const y = Math.round(Math.max(8, Math.min(win.y, Math.max(8, availH - h + 8))))
  if (x === win.x && y === win.y && w === win.w && h === win.h) return win
  return { ...win, x, y, w, h }
}

/* ═══════════════════════════════════════════════════════════════════════════
   Smart Window Snapping (Left / Right / Quarters / Full Canvas / Center)
   ═══════════════════════════════════════════════════════════════════════════ */

export type WindowSnapZone =
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'maximize'
  | 'center'

export interface StageBounds {
  width: number
  height: number
  left?: number
  top?: number
}

export interface SnappedWindowRect {
  x: number
  y: number
  w: number
  h: number
  maximized: boolean
  zone: WindowSnapZone
}

export const WINDOW_SNAP_ZONE_LABELS: Record<WindowSnapZone, string> = {
  left: 'Snap Left Half',
  right: 'Snap Right Half',
  'top-left': 'Snap Top-Left Quarter',
  'top-right': 'Snap Top-Right Quarter',
  'bottom-left': 'Snap Bottom-Left Quarter',
  'bottom-right': 'Snap Bottom-Right Quarter',
  maximize: 'Full Canvas',
  center: 'Balanced Center',
}

/**
 * Detect whether a dragged pointer lies inside an edge/corner snap hot-zone
 * relative to the Layer 1 workspace stage.
 */
export function detectWindowSnapZone(
  pointerX: number,
  pointerY: number,
  stage: StageBounds,
  edgeThresholdPx = 28,
): WindowSnapZone | null {
  const stageLeft = stage.left ?? 0
  const stageTop = stage.top ?? 0
  const width = Math.max(300, stage.width)
  const height = Math.max(220, stage.height)

  const relX = pointerX - stageLeft
  const relY = pointerY - stageTop

  // Ignore pointers far outside the stage (e.g. dragged onto OS taskbar/other monitor)
  if (relX < -48 || relX > width + 48 || relY < -48 || relY > height + 48) {
    return null
  }

  const edge = Math.max(16, Math.min(44, edgeThresholdPx))
  const cornerBand = Math.min(Math.round(height * 0.24), 130)
  const nearLeft = relX <= edge
  const nearRight = relX >= width - edge
  const nearTop = relY <= Math.max(14, Math.round(edge * 0.68))
  const nearTopCorner = relY <= cornerBand
  const nearBottomCorner = relY >= height - cornerBand

  // Corner quarters only on wide desktop canvases so narrow panes stay ergonomic
  const allowQuarters = width >= 960 && height >= 560

  if (nearLeft) {
    if (allowQuarters && nearTopCorner) return 'top-left'
    if (allowQuarters && nearBottomCorner) return 'bottom-left'
    return 'left'
  }
  if (nearRight) {
    if (allowQuarters && nearTopCorner) return 'top-right'
    if (allowQuarters && nearBottomCorner) return 'bottom-right'
    return 'right'
  }
  if (nearTop && relX > edge && relX < width - edge) {
    return 'maximize'
  }
  return null
}

/**
 * Compute pixel-perfect stage-bounded rectangle for a given snap zone.
 * Preserves 8px outer breathing margin and 8px split gutter with zero clipping.
 */
export function computeSnapZoneRect(
  zone: WindowSnapZone,
  embedded: boolean,
  opts?: WindowRectOptions,
): SnappedWindowRect {
  const { availW, availH } = resolveStageDimensions(embedded, opts)
  const margin = 8
  const gap = 8

  if (zone === 'maximize') {
    return {
      x: 6,
      y: 6,
      w: Math.max(284, availW + 4),
      h: Math.max(204, availH + 4),
      maximized: true,
      zone,
    }
  }

  if (zone === 'center') {
    const w = Math.round(Math.min(availW, Math.max(Math.min(720, availW), Math.round(availW * 0.8))))
    const h = Math.round(Math.min(availH, Math.max(Math.min(480, availH), Math.round(availH * 0.82))))
    const x = Math.round(margin + Math.max(0, (availW - w) * 0.5))
    const y = Math.round(margin + Math.max(0, (availH - h) * 0.5))
    return { x, y, w, h, maximized: false, zone }
  }

  const halfW = Math.max(260, Math.floor((availW - gap) / 2))
  const rightX = Math.max(margin, margin + availW - halfW)
  const halfH = Math.max(180, Math.floor((availH - gap) / 2))
  const bottomY = Math.max(margin, margin + availH - halfH)

  switch (zone) {
    case 'left':
      return { x: margin, y: margin, w: halfW, h: availH, maximized: false, zone }
    case 'right':
      return { x: rightX, y: margin, w: halfW, h: availH, maximized: false, zone }
    case 'top-left':
      return { x: margin, y: margin, w: halfW, h: halfH, maximized: false, zone }
    case 'top-right':
      return { x: rightX, y: margin, w: halfW, h: halfH, maximized: false, zone }
    case 'bottom-left':
      return { x: margin, y: bottomY, w: halfW, h: halfH, maximized: false, zone }
    case 'bottom-right':
      return { x: rightX, y: bottomY, w: halfW, h: halfH, maximized: false, zone }
  }
}

/**
 * Enforce safe resize bounds (minimum usable size + zero right/bottom clipping).
 */
export function clampWindowResizeRect(
  win: { x: number; y: number; w: number; h: number },
  embedded: boolean,
  opts?: WindowRectOptions,
): { x: number; y: number; w: number; h: number } {
  const { availW, availH } = resolveStageDimensions(embedded, opts)
  const minW = Math.min(360, availW)
  const minH = Math.min(260, availH)
  const x = Math.round(Math.max(8, Math.min(win.x, Math.max(8, availW - minW + 8))))
  const y = Math.round(Math.max(8, Math.min(win.y, Math.max(8, availH - minH + 8))))
  const maxW = Math.max(minW, availW + 8 - x)
  const maxH = Math.max(minH, availH + 8 - y)
  const w = Math.round(Math.max(minW, Math.min(win.w, maxW)))
  const h = Math.round(Math.max(minH, Math.min(win.h, maxH)))
  return { x, y, w, h }
}

/**
 * Compute a visibly distinct, viewport-clamped floating rectangle when restoring
 * a maximized window (via titlebar button or 3-finger swipe down). If the stored
 * rect is nearly full-stage, returns the balanced 80%x82% centered floating rect.
 */
export function computeRestoredFloatingRect(
  win: { x: number; y: number; w: number; h: number },
  embedded: boolean,
  opts?: WindowRectOptions,
): { x: number; y: number; w: number; h: number } {
  const { availW, availH } = resolveStageDimensions(embedded, opts)
  const clamped = clampExistingWindowRect(win, embedded, opts)
  if (clamped.w >= availW - 24 && clamped.h >= availH - 24) {
    const centered = computeSnapZoneRect('center', embedded, opts)
    return { x: centered.x, y: centered.y, w: centered.w, h: centered.h }
  }
  return { x: clamped.x, y: clamped.y, w: clamped.w, h: clamped.h }
}

/**
 * Smoothly scale a focused window around its center by a pinch gesture factor,
 * clamping strictly within safe minimum and stage viewport bounds.
 * Pinching inward on a maximized window unmaximizes smoothly from full stage.
 */
export function scaleWindowRectByFactor(
  win: { x: number; y: number; w: number; h: number; maximized?: boolean },
  scale: number,
  embedded: boolean,
  opts?: WindowRectOptions,
): { x: number; y: number; w: number; h: number; maximized: boolean } {
  const { availW, availH } = resolveStageDimensions(embedded, opts)
  if (!Number.isFinite(scale) || scale <= 0) {
    const clamped = clampExistingWindowRect(win, embedded, opts)
    return { x: clamped.x, y: clamped.y, w: clamped.w, h: clamped.h, maximized: Boolean(win.maximized) }
  }
  const factor = Math.max(0.55, Math.min(1.85, scale))
  if (win.maximized && factor >= 1) {
    return { x: 8, y: 8, w: availW, h: availH, maximized: true }
  }
  const base = win.maximized
    ? { x: 8, y: 8, w: availW, h: availH }
    : clampExistingWindowRect(win, embedded, opts)
  const minW = Math.min(360, availW)
  const minH = Math.min(260, availH)
  const targetW = Math.round(Math.max(minW, Math.min(availW, base.w * factor)))
  const targetH = Math.round(Math.max(minH, Math.min(availH, base.h * factor)))
  const cx = base.x + base.w / 2
  const cy = base.y + base.h / 2
  const maxX = Math.max(8, availW - targetW + 8)
  const maxY = Math.max(8, availH - targetH + 8)
  const x = Math.round(Math.max(8, Math.min(maxX, cx - targetW / 2)))
  const y = Math.round(Math.max(8, Math.min(maxY, cy - targetH / 2)))
  return { x, y, w: targetW, h: targetH, maximized: false }
}

/* ═══════════════════════════════════════════════════════════════════════════
   Deterministic MRU Focus Ordering & Alt+Tab Cycling
   ═══════════════════════════════════════════════════════════════════════════ */

export interface SwitchableWindowItem {
  id: string
  kind: 'os' | 'ai' | 'hydra'
  title: string
  z: number
  minimized: boolean
}

/**
 * Sort open windows in MRU switcher order: visible windows by descending z-index,
 * followed by minimized windows by descending z-index so Alt+Tab naturally
 * cycles active work first while keeping minimized windows reachable.
 */
export function orderWindowsForSwitcher<T extends SwitchableWindowItem>(windows: readonly T[]): T[] {
  return [...windows].sort((a, b) => {
    if (a.minimized !== b.minimized) return a.minimized ? 1 : -1
    if (b.z !== a.z) return b.z - a.z
    return a.id.localeCompare(b.id)
  })
}

export function cycleWindowFocusOrder<T extends SwitchableWindowItem>(
  windows: readonly T[],
  currentKey: string | null,
  direction: 1 | -1 = 1,
): T | null {
  const ordered = orderWindowsForSwitcher(windows)
  if (ordered.length === 0) return null
  if (ordered.length === 1) return ordered[0]
  if (!currentKey) return direction === 1 ? ordered[0] : ordered[ordered.length - 1]
  const idx = ordered.findIndex((w) => `${w.kind}:${w.id}` === currentKey || w.id === currentKey)
  if (idx < 0) return ordered[0]
  const nextIdx = (idx + direction + ordered.length) % ordered.length
  return ordered[nextIdx]
}
