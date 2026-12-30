/* ═══════════════════════════════════════════════════════════════════════════
   Pure OS Window Geometry & Workspace Safe-Area Helpers (UprizeOS & FAIRIES)

   Single source of truth for:
   - Whether the 38px top window-restore strip renders (and reserves top space)
   - Whether the bottom AdaptiveActionBar renders (and reserves bottom space)
   - Default maximized state & uncapped bounded floating window rectangles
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
      ? 48
      : 0
    : showAdaptiveBar
      ? 60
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
      ? 'bottom-[48px]'
      : 'bottom-0'
    : showAdaptiveBar
      ? 'bottom-[var(--awnix-bottom-inset,60px)]'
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
  const bottomChromePx = embedded ? (showAdaptiveBar ? 48 : 0) : showAdaptiveBar ? 60 : 0
  const stageW = Math.max(300, vw)
  const stageH = Math.max(220, vh - topChromePx - bottomChromePx)
  return {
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
  const w = Math.round(Math.min(win.w, availW))
  const h = Math.round(Math.min(win.h, availH))
  const x = Math.round(Math.max(8, Math.min(win.x, Math.max(8, availW - w + 8))))
  const y = Math.round(Math.max(8, Math.min(win.y, Math.max(8, availH - h + 8))))
  if (x === win.x && y === win.y && w === win.w && h === win.h) return win
  return { ...win, x, y, w, h }
}
