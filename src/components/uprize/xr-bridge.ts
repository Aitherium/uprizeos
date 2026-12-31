'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS XREAL AR GLASSES BRIDGE — Loopback & Paired-Tailnet awnix-xr Client

   Privacy invariant preserved:
     • Automatic probing runs ONLY on loopback (`isLoopbackHostname()`).
     • On non-loopback origins (e.g. XREAL Aura Android XR browsing
       `uprize.aitherium.com/?xr=1`), requests fire ONLY after the owner
       explicitly pairs a private `aither://xr?...` or `http://100.64.x.x:9455`
       host + token in the XR Spatial HUD.
   ═══════════════════════════════════════════════════════════════════════════ */

import { isLoopbackHostname } from '@/lib/local-node-optin'
import { isPrivateXrHost, loadXrOpticsConfig } from '@/lib/xr-gestures'

const LOOPBACK_XR_BASE = 'http://127.0.0.1:9455'

export interface XrHostStatus {
  ok: boolean
  hostname?: string
  mesh_ip?: string
  glasses_mode?: boolean
  virtual_pointer?: { ok?: boolean; backend?: string }
  hardware?: {
    connected?: boolean
    usb?: Array<{ model?: string }>
    monitors?: Array<{ name?: string }>
  }
}

export interface XrTargetSummary {
  reachable: boolean
  mode: 'paired' | 'loopback' | 'standalone'
  label: string
  base?: string
}

let lastImuSentAt = 0
let imuInFlight = false
const IMU_MIN_INTERVAL_MS = 65

function makeTimeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms)
  }
  return undefined
}

export function resolveXrTarget(explicitBase?: string, explicitToken?: string): { base: string; token: string } | null {
  if (typeof window === 'undefined') return null
  const cfg = loadXrOpticsConfig()
  const rawBase = (explicitBase ?? cfg.remoteHostUrl ?? '').trim().replace(/\/+$/, '')
  const token = (explicitToken ?? cfg.remoteToken ?? '').trim()
  if (rawBase) {
    try {
      const u = new URL(rawBase)
      if (isPrivateXrHost(u.hostname)) {
        return { base: `${u.protocol}//${u.host}`, token }
      }
    } catch {
      /* invalid custom URL */
    }
  }
  if (isLoopbackHostname()) {
    return { base: LOOPBACK_XR_BASE, token }
  }
  return null
}

/** Human-readable summary of the active XR host transport without exposing tokens. */
export function describeXrTarget(explicitBase?: string, explicitToken?: string): XrTargetSummary {
  if (typeof window === 'undefined') {
    return { reachable: false, mode: 'standalone', label: 'Standalone XR Mode' }
  }
  const cfg = loadXrOpticsConfig()
  const rawBase = (explicitBase ?? cfg.remoteHostUrl ?? '').trim().replace(/\/+$/, '')
  if (rawBase) {
    try {
      const u = new URL(rawBase)
      if (isPrivateXrHost(u.hostname)) {
        return {
          reachable: true,
          mode: 'paired',
          label: `Paired XR Host (${u.hostname})`,
          base: `${u.protocol}//${u.host}`,
        }
      }
    } catch {
      /* fall through */
    }
  }
  if (isLoopbackHostname()) {
    return {
      reachable: true,
      mode: 'loopback',
      label: 'Local Aither XR Host',
      base: LOOPBACK_XR_BASE,
    }
  }
  return { reachable: false, mode: 'standalone', label: 'Standalone XR Mode' }
}

export function canReachLocalXrHub(): boolean {
  return resolveXrTarget() !== null
}

function xrHeaders(token: string): HeadersInit {
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) h['X-Aither-XR-Token'] = token
  return h
}

export async function fetchLocalXrStatus(explicitBase?: string, explicitToken?: string): Promise<XrHostStatus | null> {
  const target = resolveXrTarget(explicitBase, explicitToken)
  if (!target) return null
  try {
    const res = await fetch(`${target.base}/api/xr/status`, {
      cache: 'no-store',
      headers: target.token ? { 'X-Aither-XR-Token': target.token } : undefined,
      signal: makeTimeoutSignal(1800),
    })
    if (!res.ok) return null
    const ctype = (res.headers.get('content-type') || '').toLowerCase()
    if (ctype && !ctype.includes('json')) return null
    return (await res.json()) as XrHostStatus
  } catch {
    return null
  }
}

export async function setLocalXrDisplayMode(
  mode: 'apply' | 'restore' | 'virtual-add' | 'virtual-remove' | boolean,
): Promise<boolean> {
  const target = resolveXrTarget()
  if (!target) return false
  const resolved = typeof mode === 'boolean' ? (mode ? 'apply' : 'restore') : mode
  try {
    const res = await fetch(`${target.base}/api/xr/display`, {
      method: 'POST',
      headers: xrHeaders(target.token),
      body: JSON.stringify({ mode: resolved }),
      cache: 'no-store',
      signal: makeTimeoutSignal(2200),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function sendLocalXrGesture(
  action: string,
  extra?: Record<string, unknown>,
): Promise<boolean> {
  const target = resolveXrTarget()
  if (!target) return false
  try {
    const res = await fetch(`${target.base}/api/xr/gesture`, {
      method: 'POST',
      headers: xrHeaders(target.token),
      body: JSON.stringify({ action, ...(extra ?? {}) }),
      cache: 'no-store',
      signal: makeTimeoutSignal(1600),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function sendLocalXrRune(
  points: readonly (readonly [number, number])[],
  opts?: { teach?: boolean; id?: string; name?: string; glyph?: string; cmd?: string; execute?: boolean },
): Promise<{ ok: boolean; matched?: boolean; name?: string; score?: number }> {
  const target = resolveXrTarget()
  if (!target) return { ok: false }
  try {
    const res = await fetch(`${target.base}/api/xr/rune`, {
      method: 'POST',
      headers: xrHeaders(target.token),
      body: JSON.stringify({ points, execute: opts?.execute ?? true, ...(opts ?? {}) }),
      cache: 'no-store',
      signal: makeTimeoutSignal(1800),
    })
    if (!res.ok) return { ok: false }
    return (await res.json()) as { ok: boolean; matched?: boolean; name?: string; score?: number }
  } catch {
    return { ok: false }
  }
}

export async function sendLocalXrStratagem(
  payload: { dir?: string; bank?: string; reset?: boolean },
): Promise<boolean> {
  const target = resolveXrTarget()
  if (!target) return false
  try {
    const res = await fetch(`${target.base}/api/xr/stratagem`, {
      method: 'POST',
      headers: xrHeaders(target.token),
      body: JSON.stringify({ execute: true, ...payload }),
      cache: 'no-store',
      signal: makeTimeoutSignal(1600),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function sendLocalXrMacro(id: string): Promise<boolean> {
  const target = resolveXrTarget()
  if (!target) return false
  try {
    const res = await fetch(`${target.base}/api/xr/macro`, {
      method: 'POST',
      headers: xrHeaders(target.token),
      body: JSON.stringify({ id }),
      cache: 'no-store',
      signal: makeTimeoutSignal(2200),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function sendLocalXrImu(payload: { yaw?: number; pitch?: number; roll?: number; recenter?: boolean }): Promise<boolean> {
  const target = resolveXrTarget()
  if (!target) return false
  const now = Date.now()
  if (!payload.recenter && (imuInFlight || now - lastImuSentAt < IMU_MIN_INTERVAL_MS)) {
    return false
  }
  lastImuSentAt = now
  imuInFlight = true
  try {
    const res = await fetch(`${target.base}/api/xr/imu`, {
      method: 'POST',
      headers: xrHeaders(target.token),
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: makeTimeoutSignal(1200),
    })
    return res.ok
  } catch {
    return false
  } finally {
    imuInFlight = false
  }
}
