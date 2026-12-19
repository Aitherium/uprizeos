'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AWDIVE LIVE BRIDGE — Shared Real-Time Screen Agent (:9452)

   Connects UprizeOS (and AitherVeil web shells) to the exact same sovereign
   local `awdive` daemon (:9452) used by native AitherOS, Zen Mode, and
   UprizeOS on awnix / Hyprland Wayland.
   ═══════════════════════════════════════════════════════════════════════════ */

import { enableLocalNodeProbing, hasLocalNodeOptIn, isLoopbackUrl } from '@/lib/local-node-optin'

export const UPRIZE_AWDIVE_BRIDGE_MARKER = 'UPRIZE_AWDIVE_BRIDGE_V1'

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
  statusText: 'Standby',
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
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) return OFFLINE_AWDIVE_STATUS
    const data = (await res.json()) as Record<string, unknown>
    if (!data || data.ok === false) return OFFLINE_AWDIVE_STATUS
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
  opts?: { userInitiated?: boolean },
): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  if (opts?.userInitiated) {
    enableLocalNodeProbing()
  }
  if (isLoopbackUrl(baseUrl) && !hasLocalNodeOptIn()) {
    return { ok: false, error: 'Local awdive probing requires explicit user opt-in' }
  }
  try {
    const res = await fetch(`${baseUrl}/${action}`, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3500),
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok || data.ok === false) {
      return { ok: false, error: String(data.error || `HTTP ${res.status}`), data }
    }
    return { ok: true, data }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Local awdive daemon unreachable' }
  }
}
