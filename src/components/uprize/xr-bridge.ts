'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS XREAL AR GLASSES BRIDGE — Loopback-Gated awnix-xr (:9455) Client

   Strictly gated by `isLoopbackHostname()` so public static deploys
   (`uprize.aitherium.com`) NEVER issue loopback probes or trigger Chrome LNA
   prompts. On native `awnix` desktops (`127.0.0.1` / `localhost`), syncs
   Optical-See-Through OLED Glass mode and spatial gesture dispatches live.
   ═══════════════════════════════════════════════════════════════════════════ */

import { isLoopbackHostname } from '@/lib/local-node-optin'

const XR_BASE = 'http://127.0.0.1:9455'

export interface XrHostStatus {
  ok: boolean
  glasses_mode?: boolean
  hardware?: {
    connected?: boolean
    usb?: Array<{ model?: string }>
    monitors?: Array<{ name?: string }>
  }
}

export function canReachLocalXrHub(): boolean {
  return typeof window !== 'undefined' && isLoopbackHostname()
}

export async function fetchLocalXrStatus(): Promise<XrHostStatus | null> {
  if (!canReachLocalXrHub()) return null
  try {
    const res = await fetch(`${XR_BASE}/api/xr/status`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    if (!res.ok) return null
    return (await res.json()) as XrHostStatus
  } catch {
    return null
  }
}

export async function setLocalXrDisplayMode(enable: boolean): Promise<boolean> {
  if (!canReachLocalXrHub()) return false
  try {
    const res = await fetch(`${XR_BASE}/api/xr/display`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: enable ? 'apply' : 'restore' }),
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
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
  if (!canReachLocalXrHub()) return false
  try {
    const res = await fetch(`${XR_BASE}/api/xr/gesture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...(extra ?? {}) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    return res.ok
  } catch {
    return false
  }
}
