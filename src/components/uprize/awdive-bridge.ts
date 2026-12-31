'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AWDIVE LIVE BRIDGE — Shared Real-Time Screen Agent (:9452)

   Connects UprizeOS (and AitherVeil web shells) to the exact same sovereign
   local `awdive` daemon (:9452) used by native AitherOS, Zen Mode, and
   UprizeOS on awnix / Hyprland Wayland.
   ═══════════════════════════════════════════════════════════════════════════ */

import { enableLocalNodeProbing, hasLocalNodeOptIn, isLoopbackUrl } from '@/lib/local-node-optin'
import type { AitherContextEnvelopeV1 } from '@/lib/context-envelope'

export const UPRIZE_AWDIVE_BRIDGE_MARKER = 'UPRIZE_AWDIVE_BRIDGE_V2'

export type ComputerUseTarget = 'awdive' | 'skydive'

const COMPUTER_USE_TARGET_KEY = 'uprizeos:computer-use-target:v1'

export function getSavedComputerUseTarget(): ComputerUseTarget {
  if (typeof window === 'undefined') return 'awdive'
  try {
    return window.localStorage.getItem(COMPUTER_USE_TARGET_KEY) === 'skydive' ? 'skydive' : 'awdive'
  } catch {
    return 'awdive'
  }
}

export function setSavedComputerUseTarget(target: ComputerUseTarget): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(COMPUTER_USE_TARGET_KEY, target)
  } catch {
    /* ignore */
  }
}

function makeAwdiveTimeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms)
  }
  return undefined
}

/** Converts transport or timeout exceptions into calm, human-readable status messages. */
export function formatAwdiveError(err: unknown, fallback = 'Local Aither screen agent is offline'): string {
  if (!err) return fallback
  const name = err instanceof Error ? err.name : ''
  const msg = err instanceof Error ? err.message : String(err)
  if (name === 'TimeoutError' || name === 'AbortError' || /timed?\s*out|aborted/i.test(msg)) {
    return 'Local Aither screen agent timed out — verify the desktop host is running'
  }
  if (/failed to fetch|networkerror|econnrefused|load failed/i.test(msg)) {
    return fallback
  }
  return msg.trim() || fallback
}

export function describeAwdiveStatus(status: AwdiveLiveStatus): {
  label: string
  tone: 'live' | 'active' | 'paused' | 'offline'
  detail: string
} {
  if (!status.online) {
    return {
      label: 'Offline',
      tone: 'offline',
      detail: 'Connect the local AitherOS desktop host to enable live screen guidance.',
    }
  }
  if (status.pausedTakeover || status.state === 'paused') {
    return {
      label: 'Paused',
      tone: 'paused',
      detail: status.statusText || 'Waiting for your confirmation or manual takeover.',
    }
  }
  if (status.active && status.mode === 'guide') {
    return {
      label: 'Guiding',
      tone: 'active',
      detail: status.goal ? `Guiding: ${status.goal}` : 'Highlighting next on-screen step.',
    }
  }
  if (status.active) {
    return {
      label: status.step > 0 ? `Driving · Step ${status.step}` : 'Driving',
      tone: 'active',
      detail: status.goal || status.statusText || 'Executing live computer-use task.',
    }
  }
  if (status.listening) {
    return {
      label: 'Listening',
      tone: 'active',
      detail: 'Aither Voice is listening for your next command.',
    }
  }
  return {
    label: 'Ready',
    tone: 'live',
    detail: status.scopeWindow ? `Scoped to ${status.scopeWindow}` : 'Connected to local Aither screen agent.',
  }
}

/** Dispatch unified Computer Use task: Local Screen (`awdive`) vs Sandboxed Display (`AitherSkyDive`). */
export async function dispatchComputerUse(
  target: ComputerUseTarget,
  task: string,
  opts?: { url?: string; userInitiated?: boolean; context_envelope?: AitherContextEnvelopeV1 },
): Promise<{ ok: boolean; target: ComputerUseTarget; error?: string; data?: Record<string, unknown> }> {
  const cleanTask = String(task || '').trim()
  if (!cleanTask) return { ok: false, target, error: 'Enter a task prompt to continue' }
  if (typeof window !== 'undefined' && isLoopbackUrl(window.location.origin)) {
    try {
      const res = await fetch('/api/skydive/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target,
          task: cleanTask,
          ...(opts?.url ? { url: opts.url } : {}),
          ...(opts?.context_envelope ? { context_envelope: opts.context_envelope } : {}),
        }),
        cache: 'no-store',
        signal: makeAwdiveTimeoutSignal(8000),
      })
      const ctype = (res.headers.get('content-type') || '').toLowerCase()
      const data = ctype.includes('json')
        ? ((await res.json().catch(() => ({}))) as Record<string, unknown>)
        : {}
      if (res.ok && data.ok !== false) {
        return { ok: true, target, data }
      }
      if (target === 'skydive') {
        return { ok: false, target, error: String(data.detail || data.error || `Request failed (HTTP ${res.status})`), data }
      }
    } catch (err) {
      if (target === 'skydive') {
        return {
          ok: false,
          target,
          error: formatAwdiveError(err, 'Local desktop bridge unreachable for AitherSkyDive'),
        }
      }
    }
  }
  if (target === 'awdive') {
    const res = await sendAwdiveAction(
      'drive',
      {
        prompt: cleanTask,
        goal: cleanTask,
        ...(opts?.context_envelope ? { context_envelope: opts.context_envelope } : {}),
      },
      DEFAULT_AWDIVE_BASE,
      {
        userInitiated: opts?.userInitiated ?? true,
        context_envelope: opts?.context_envelope,
      },
    )
    return { ...res, target: 'awdive' }
  }
  return { ok: false, target: 'skydive', error: 'AitherSkyDive requires the local AitherOS desktop host' }
}

const DEFAULT_AWDIVE_BASE = 'http://127.0.0.1:9452'

export { enableLocalNodeProbing, hasLocalNodeOptIn }

export interface AwdiveLiveStatus {
  online: boolean
  active: boolean
  pausedTakeover: boolean
  listening?: boolean
  mode: 'drive' | 'guide'
  step: number
  phase: string
  state?: 'ready' | 'driving' | 'guiding' | 'listening' | 'paused' | 'offline'
  goal?: string
  statusText?: string
  osBrand: string
  uiShell: string
  layoutMode: string
  privacyMask: boolean
  scopeWindow: string
  version: string
  lastError?: string
}

export const OFFLINE_AWDIVE_STATUS: AwdiveLiveStatus = {
  online: false,
  active: false,
  pausedTakeover: false,
  listening: false,
  mode: 'drive',
  step: 0,
  phase: 'offline',
  state: 'offline',
  goal: '',
  statusText: 'Offline',
  osBrand: 'UprizeOS',
  uiShell: 'uprizeos',
  layoutMode: 'command',
  privacyMask: true,
  scopeWindow: '',
  version: '',
}

export async function probeAwdiveStatus(
  timeoutMs = 1200,
  baseUrl = DEFAULT_AWDIVE_BASE,
  opts?: { userInitiated?: boolean },
): Promise<AwdiveLiveStatus> {
  if (opts?.userInitiated) {
    enableLocalNodeProbing()
  }
  if (isLoopbackUrl(baseUrl) && !hasLocalNodeOptIn()) {
    return OFFLINE_AWDIVE_STATUS
  }
  try {
    const res = await fetch(`${baseUrl}/status`, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: makeAwdiveTimeoutSignal(timeoutMs),
    })
    if (!res.ok) return OFFLINE_AWDIVE_STATUS
    const ctype = (res.headers.get('content-type') || '').toLowerCase()
    if (ctype && !ctype.includes('json')) return OFFLINE_AWDIVE_STATUS
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.ok === false) {
      return OFFLINE_AWDIVE_STATUS
    }
    const rawMode = String(data.mode || 'drive').toLowerCase()
    const active = Boolean(data.active)
    const pausedTakeover = Boolean(data.paused_takeover)
    const listening = Boolean(data.listening)
    const derivedState: AwdiveLiveStatus['state'] = pausedTakeover
      ? 'paused'
      : active && rawMode === 'guide'
        ? 'guiding'
        : active
          ? 'driving'
          : listening
            ? 'listening'
            : 'ready'
    return {
      online: true,
      active,
      pausedTakeover,
      listening,
      mode: rawMode === 'guide' ? 'guide' : 'drive',
      step: Number(data.step || 0),
      phase: String(data.phase || (active ? 'running' : 'idle')),
      state: derivedState,
      goal: String(data.goal || ''),
      statusText: String(data.status_text || ''),
      osBrand: String(data.os_brand || data.kicker_brand || 'UprizeOS'),
      uiShell: String(data.ui_shell || 'uprizeos'),
      layoutMode: String(data.layout_mode || 'command'),
      privacyMask: data.privacy_mask !== false,
      scopeWindow: String(data.scope_window || ''),
      version: String(data.version || '1.1'),
    }
  } catch {
    return OFFLINE_AWDIVE_STATUS
  }
}

export async function sendAwdiveAction(
  action: 'drive' | 'toggle' | 'guide' | 'voice' | 'stop' | 'run' | 'privacy' | 'scope' | 'sync-theme',
  payload: Record<string, unknown> = {},
  baseUrl = DEFAULT_AWDIVE_BASE,
  opts?: { userInitiated?: boolean; context_envelope?: AitherContextEnvelopeV1 },
): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  if (opts?.userInitiated) {
    enableLocalNodeProbing()
  }
  if (isLoopbackUrl(baseUrl) && !hasLocalNodeOptIn()) {
    return { ok: false, error: 'Local Aither screen agent requires opt-in from Settings' }
  }
  const mergedPayload =
    opts?.context_envelope && !payload.context_envelope
      ? { ...payload, context_envelope: opts.context_envelope }
      : payload
  try {
    const res = await fetch(`${baseUrl}/${action}`, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mergedPayload),
      signal: makeAwdiveTimeoutSignal(3500),
    })
    const ctype = (res.headers.get('content-type') || '').toLowerCase()
    const data = !ctype || ctype.includes('json')
      ? ((await res.json().catch(() => ({}))) as Record<string, unknown>)
      : {}
    if (!res.ok || data.ok === false) {
      return { ok: false, error: String(data.error || `Request failed (HTTP ${res.status})`), data }
    }
    return { ok: true, data }
  } catch (err) {
    return { ok: false, error: formatAwdiveError(err, 'Local Aither screen agent is offline') }
  }
}
