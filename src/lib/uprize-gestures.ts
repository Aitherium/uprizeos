/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS UNIVERSAL GESTURE PROTOCOL & WINDOW DISPATCHER

   Handles native touchpad & spatial gestures forwarded from `awnix-gestures`
   -> `awnix-uprize-desktop` WebKitGTK host via:
     window.dispatchEvent(new CustomEvent('uprize:gesture', { detail }))

   Works identically across ALL UprizeOS / FAIRIES / AitherOS / HearthOS tiers,
   workspaces, basic windows (A2A/MCP Studio, OccupySaaS, WorkOS, Server
   Manager, Connect Workspace, Platform Command, Terminal, Files, Browser,
   Settings, SalesCompel, ZeroAuthy, OpenAW, Proton), sibling Hydra child
   windows, Dynamic AI / A2UI windows, and nested modals/drawers.
   ═══════════════════════════════════════════════════════════════════════════ */

import { cycleWindowFocusOrder, type SwitchableWindowItem } from './window-geometry'

export const UPRIZE_GESTURE_EVENT = 'uprize:gesture' as const

export const UPRIZE_GESTURE_ACTIONS = [
  '3f_down',
  '3f_up',
  'close',
  'snap_left',
  'snap_right',
  'cycle_next',
  'cycle_prev',
  'pinch_scale',
] as const

export type UprizeGestureAction = (typeof UPRIZE_GESTURE_ACTIONS)[number]

export interface UprizeGestureDetail {
  action: UprizeGestureAction
  scale?: number
  dir?: string
}

const ACTION_ALIAS_MAP: Record<string, UprizeGestureAction> = {
  '3f_down': '3f_down',
  '3f-down': '3f_down',
  '3f_up': '3f_up',
  '3f-up': '3f_up',
  close: 'close',
  snap_left: 'snap_left',
  'snap-left': 'snap_left',
  snap_right: 'snap_right',
  'snap-right': 'snap_right',
  cycle_next: 'cycle_next',
  'cycle-next': 'cycle_next',
  cycle_prev: 'cycle_prev',
  'cycle-prev': 'cycle_prev',
  pinch_scale: 'pinch_scale',
  'pinch-scale': 'pinch_scale',
  pinch: 'pinch_scale',
}

/**
 * Validate and normalize an incoming `uprize:gesture` payload.
 * Returns null for unrecognized or malformed payloads.
 */
export function normalizeUprizeGestureDetail(raw: unknown): UprizeGestureDetail | null {
  if (typeof raw === 'string') {
    const mapped = ACTION_ALIAS_MAP[raw.trim().toLowerCase()]
    return mapped ? { action: mapped } : null
  }
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const rawAction = typeof record.action === 'string' ? record.action.trim().toLowerCase() : ''
  const action = ACTION_ALIAS_MAP[rawAction]
  if (!action) return null

  const out: UprizeGestureDetail = { action }
  if (record.scale !== undefined && record.scale !== null) {
    const n = Number(record.scale)
    if (Number.isFinite(n) && n > 0) {
      out.scale = n
    }
  }
  if (typeof record.dir === 'string' && record.dir.trim().length > 0) {
    out.dir = record.dir.trim().toLowerCase()
  }
  return out
}

/**
 * Programmatically dispatch a normalized `uprize:gesture` CustomEvent on `window`.
 */
export function dispatchUprizeGesture(detail: UprizeGestureDetail): boolean {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return false
  return window.dispatchEvent(
    new CustomEvent<UprizeGestureDetail>(UPRIZE_GESTURE_EVENT, {
      detail,
      cancelable: true,
    }),
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   Priority + LIFO Child Modal/Drawer Dismiss Registry
   Ensures nested modals (Level-3 Action Modal, T2 Confirmation Gate, Level-2
   Drilldown Modal, Server Dry-Run Drawer, Neural Jump, Brain Share Confirm,
   Waybar Popovers) dismiss cleanly on `3f_down` and `close` BEFORE the
   parent OS window minimizes or closes — independent of CustomEvent.cancelable.
   ═══════════════════════════════════════════════════════════════════════════ */

interface GestureDismissEntry {
  id: string
  priority: number
  seq: number
  dismiss: () => boolean
}

let gestureDismissSeq = 0
const gestureDismissStack = new Map<string, GestureDismissEntry>()

export function registerGestureDismissHandler(
  id: string,
  priority: number,
  dismiss: () => boolean,
): () => void {
  const seq = ++gestureDismissSeq
  gestureDismissStack.set(id, { id, priority, seq, dismiss })
  return () => {
    const current = gestureDismissStack.get(id)
    if (current && current.seq === seq) {
      gestureDismissStack.delete(id)
    }
  }
}

export function getRegisteredGestureDismissCount(): number {
  return gestureDismissStack.size
}

export function tryDismissTopGestureOverlay(): boolean {
  if (gestureDismissStack.size === 0) return false
  const ordered = [...gestureDismissStack.values()].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority
    return b.seq - a.seq
  })
  for (const entry of ordered) {
    try {
      if (entry.dismiss()) return true
    } catch {
      /* ignore failing dismiss hook and continue down stack */
    }
  }
  return false
}

export function resetGestureDismissRegistryForTests(): void {
  gestureDismissStack.clear()
  gestureDismissSeq = 0
}

/* ═══════════════════════════════════════════════════════════════════════════
   Pure Gesture Decision Planner (100% deterministic & unit-testable)
   ═══════════════════════════════════════════════════════════════════════════ */

export type GestureShellOverlayId =
  | 'window_switcher'
  | 'server_oobe'
  | 'onboarding'
  | 'radial'
  | 'rolodex'
  | 'earth'
  | 'extensions'
  | 'brain'
  | 'copilot'
  | 'hydra_rail'
  | 'xr_hud'
  | 'task_bar'
  | 'mcp_ui'
  | 'theme_picker'
  | 'adaptive_popover'

export interface GestureFocusedWindow {
  kind: 'os' | 'ai' | 'hydra'
  id: string
  title: string
  maximized: boolean
}

export interface GesturePlanInput {
  detail: UprizeGestureDetail
  hasRegisteredChildOverlay: boolean
  topShellOverlay: GestureShellOverlayId | null
  staged: boolean
  focusedWindow: GestureFocusedWindow | null
  minimizedWindows: readonly SwitchableWindowItem[]
  switchableWindows: readonly SwitchableWindowItem[]
  currentSwitcherKey: string | null
  workspace: number
  fieldOnly: boolean
}

export type GesturePlanDecision =
  | { kind: 'dismiss_child_overlay' }
  | { kind: 'dismiss_shell_overlay'; overlay: GestureShellOverlayId }
  | { kind: 'unmaximize_window'; target: { kind: 'os' | 'ai' | 'hydra'; id: string }; title: string }
  | { kind: 'maximize_window'; target: { kind: 'os' | 'ai' | 'hydra'; id: string }; title: string }
  | { kind: 'minimize_window'; target: { kind: 'os' | 'ai' | 'hydra'; id: string }; title: string }
  | { kind: 'close_window'; target: { kind: 'os' | 'ai' | 'hydra'; id: string }; title: string }
  | { kind: 'restore_window'; switcherKey: string; title: string }
  | { kind: 'unstage_windows' }
  | { kind: 'snap_window'; target: { kind: 'os' | 'ai' | 'hydra'; id: string }; zone: 'left' | 'right'; title: string }
  | { kind: 'cycle_focus'; switcherKey: string; title: string; direction: 1 | -1 }
  | { kind: 'pinch_scale_window'; target: { kind: 'os' | 'ai' | 'hydra'; id: string }; scale: number; title: string }
  | { kind: 'exit_field_only' }
  | { kind: 'return_workspace_home' }
  | { kind: 'noop' }

export const GESTURE_SHELL_OVERLAY_ORDER: readonly GestureShellOverlayId[] = [
  'window_switcher',
  'server_oobe',
  'onboarding',
  'radial',
  'rolodex',
  'earth',
  'extensions',
  'brain',
  'copilot',
  'hydra_rail',
  'xr_hud',
  'task_bar',
  'mcp_ui',
  'theme_picker',
  'adaptive_popover',
]

export function pickTopShellOverlay(
  openFlags: Partial<Record<GestureShellOverlayId, boolean>>,
): GestureShellOverlayId | null {
  for (const id of GESTURE_SHELL_OVERLAY_ORDER) {
    if (openFlags[id]) return id
  }
  return null
}

/**
 * Resolve a normalized `uprize:gesture` payload against the live UprizeOS window
 * & overlay snapshot into a concrete, single-step desktop action.
 */
export function resolveGestureWindowPlan(input: GesturePlanInput): GesturePlanDecision {
  const {
    detail,
    hasRegisteredChildOverlay,
    topShellOverlay,
    staged,
    focusedWindow,
    minimizedWindows,
    switchableWindows,
    currentSwitcherKey,
    workspace,
    fieldOnly,
  } = input

  switch (detail.action) {
    case '3f_down': {
      if (hasRegisteredChildOverlay) return { kind: 'dismiss_child_overlay' }
      if (topShellOverlay) return { kind: 'dismiss_shell_overlay', overlay: topShellOverlay }
      if (focusedWindow && !staged) {
        if (focusedWindow.maximized) {
          return {
            kind: 'unmaximize_window',
            target: { kind: focusedWindow.kind, id: focusedWindow.id },
            title: focusedWindow.title,
          }
        }
        return {
          kind: 'minimize_window',
          target: { kind: focusedWindow.kind, id: focusedWindow.id },
          title: focusedWindow.title,
        }
      }
      if (fieldOnly) return { kind: 'exit_field_only' }
      if (workspace !== 1) return { kind: 'return_workspace_home' }
      return { kind: 'noop' }
    }

    case '3f_up': {
      if (staged && switchableWindows.some((w) => !w.minimized)) {
        return { kind: 'unstage_windows' }
      }
      if (focusedWindow && !staged) {
        return focusedWindow.maximized
          ? {
              kind: 'unmaximize_window',
              target: { kind: focusedWindow.kind, id: focusedWindow.id },
              title: focusedWindow.title,
            }
          : {
              kind: 'maximize_window',
              target: { kind: focusedWindow.kind, id: focusedWindow.id },
              title: focusedWindow.title,
            }
      }
      if (minimizedWindows.length > 0) {
        const latest = [...minimizedWindows].sort((a, b) => b.z - a.z)[0]
        return {
          kind: 'restore_window',
          switcherKey: `${latest.kind}:${latest.id}`,
          title: latest.title,
        }
      }
      return { kind: 'noop' }
    }

    case 'close': {
      if (hasRegisteredChildOverlay) return { kind: 'dismiss_child_overlay' }
      if (topShellOverlay) return { kind: 'dismiss_shell_overlay', overlay: topShellOverlay }
      if (focusedWindow && !staged) {
        return {
          kind: 'close_window',
          target: { kind: focusedWindow.kind, id: focusedWindow.id },
          title: focusedWindow.title,
        }
      }
      return { kind: 'noop' }
    }

    case 'snap_left':
    case 'snap_right': {
      const zone = detail.action === 'snap_left' ? 'left' : 'right'
      if (focusedWindow) {
        return {
          kind: 'snap_window',
          target: { kind: focusedWindow.kind, id: focusedWindow.id },
          zone,
          title: focusedWindow.title,
        }
      }
      return { kind: 'noop' }
    }

    case 'cycle_next':
    case 'cycle_prev': {
      if (switchableWindows.length === 0) return { kind: 'noop' }
      const direction: 1 | -1 = detail.action === 'cycle_next' ? 1 : -1
      const next = cycleWindowFocusOrder(switchableWindows, currentSwitcherKey, direction)
      if (!next) return { kind: 'noop' }
      return {
        kind: 'cycle_focus',
        switcherKey: `${next.kind}:${next.id}`,
        title: next.title,
        direction,
      }
    }

    case 'pinch_scale': {
      if (!focusedWindow || staged) return { kind: 'noop' }
      const scale =
        typeof detail.scale === 'number' && Number.isFinite(detail.scale) && detail.scale > 0
          ? detail.scale
          : 1
      return {
        kind: 'pinch_scale_window',
        target: { kind: focusedWindow.kind, id: focusedWindow.id },
        scale,
        title: focusedWindow.title,
      }
    }
  }
}
