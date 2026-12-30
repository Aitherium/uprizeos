'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS NATIVE SPATIAL BRIDGE — WebKitGTK / Hyprland Host Bridge

   Connects UprizeOS running inside the native `awnix-uprize-desktop`
   WebKitGTK 6.0 layer-shell host (`window.uprizeNative`) to native OS apps,
   Hyprland workspaces, and A2UI surface spawning, while keeping regular
   browser mode 100% unchanged.
   ═══════════════════════════════════════════════════════════════════════════ */

import { isLoopbackHostname } from '@/lib/local-node-optin'
import type { AitherContextEnvelopeV1 } from '@/lib/context-envelope'

export interface NativeDriveState {
  up?: boolean
  state?: 'ready' | 'driving' | 'guiding' | 'listening' | 'paused' | 'offline' | string
  active?: boolean
  mode?: 'drive' | 'guide' | 'background' | string
  step?: number
  goal?: string
  port?: number
  listening?: boolean
  paused?: boolean
  paused_takeover?: boolean
  hud_visible?: boolean
  ui_shell?: string
  os_brand?: string
  accent?: string
  status_text?: string
}

export interface NativeOsState {
  workspaces?: Array<{
    id: number
    name?: string
    windows?: number
    active?: boolean
  }>
  windows?: Array<{
    address: string
    class: string
    title: string
    workspace?: number
    active?: boolean
  }>
  activeApp?: string
  a2uiCount?: number
  uiShell?: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies' | string
  stage?: string
  colorScheme?: 'dark' | 'light' | string
  isLight?: boolean
  services?: Record<string, boolean>
  drive?: NativeDriveState
}

interface UprizeNativeBridge {
  invoke?: (action: string, payload?: Record<string, unknown>) => unknown
}

interface UprizeNativeWindow extends Window {
  uprizeNative?: UprizeNativeBridge
}

/** Returns true when hosted inside the native spatial desktop WebView. */
export function isNativeSpatialDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as UprizeNativeWindow).uprizeNative?.invoke === 'function'
  )
}

/** Safely invokes a native spatial desktop action via `window.uprizeNative.invoke`. */
export function invokeNativeSpatial(
  action: string,
  payload?: Record<string, unknown>,
): boolean {
  if (typeof window === 'undefined') return false
  const bridge = (window as UprizeNativeWindow).uprizeNative
  if (!bridge || typeof bridge.invoke !== 'function') return false
  try {
    const result = bridge.invoke(action, payload ?? {})
    return result !== false
  } catch (err) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[uprize-native-bridge] invoke(${action}) failed:`, err)
    }
    return false
  }
}

/** Subscribes to native host scene switch events (`window` `'uprize:scene'`). */
export function subscribeNativeScene(cb: (scene: string) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ scene?: string } | null>
    const scene = custom.detail?.scene
    if (typeof scene === 'string' && scene.trim().length > 0) {
      cb(scene.trim())
    }
  }
  window.addEventListener('uprize:scene', handler)
  return () => {
    window.removeEventListener('uprize:scene', handler)
  }
}

/** Subscribes to live native OS tier switches (`window` `'uprize:tier'`). */
export function subscribeNativeTier(
  cb: (tier: 'aitheros' | 'uprizeos') => void,
): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ tier?: string; stage?: string } | null>
    const raw = String(custom.detail?.tier || custom.detail?.stage || '').trim().toLowerCase()
    if (raw === 'aitheros' || raw === 'uprizeos') {
      cb(raw)
    }
  }
  window.addEventListener('uprize:tier', handler)
  return () => {
    window.removeEventListener('uprize:tier', handler)
  }
}

/** Subscribes to live native OS state snapshots (`window` `'uprize:os-state'`). */
export function subscribeNativeOsState(cb: (state: NativeOsState) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<NativeOsState | null>
    const detail = custom.detail
    if (detail && typeof detail === 'object') {
      cb(detail)
    }
  }
  window.addEventListener('uprize:os-state', handler)
  return () => {
    window.removeEventListener('uprize:os-state', handler)
  }
}

/** True only when hosted by awnix-uprize-desktop (:47940) or native WebKitGTK layer-shell. */
export function isDesktopHostOrigin(): boolean {
  if (typeof window === 'undefined') return false
  if (isNativeSpatialDesktop()) return true
  return isLoopbackHostname() && String(window.location?.port || '') === '47940'
}

export type ProgressionStageId = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies' | 'zen'

/** Switch desktop progression stage (HomeOS ↔ AitherOS ↔ UprizeOS ↔ FAIRIES ↔ Zen) via desktop-host /api/stage or native bridge. */
export async function switchNativeStage(
  stage: ProgressionStageId,
): Promise<{ ok: boolean; via?: 'http' | 'native'; error?: string }> {
  if (isDesktopHostOrigin()) {
    try {
      const res = await fetch('/api/stage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage }),
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      })
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (res.ok && data.ok !== false) {
        return { ok: true, via: 'http' }
      }
    } catch {
      /* fall through to WebKit native bridge */
    }
  }
  if (invokeNativeSpatial('shell.switch', { target: stage })) {
    return { ok: true, via: 'native' }
  }
  return { ok: false, error: 'Stage switching requires local AitherOS desktop host' }
}

/** Dispatch Drive / Guide / Voice / Stop / Toggle via desktop-host /api/drive or native bridge. */
export async function postLocalDriveAction(
  action: 'drive' | 'guide' | 'voice' | 'toggle' | 'stop' | 'status',
  prompt?: string,
  opts?: { context_envelope?: AitherContextEnvelopeV1 },
): Promise<{ ok: boolean; via?: 'http' | 'native'; data?: Record<string, unknown>; error?: string }> {
  const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : ''
  const contextPayload = opts?.context_envelope ? { context_envelope: opts.context_envelope } : {}
  if (isDesktopHostOrigin()) {
    try {
      const payload: Record<string, unknown> = cleanPrompt
        ? { action, prompt: cleanPrompt, ...contextPayload }
        : { action, ...contextPayload }
      const res = await fetch('/api/drive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: AbortSignal.timeout(3500),
      })
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (res.ok && data.ok !== false) {
        return { ok: true, via: 'http', data }
      }
      return { ok: false, via: 'http', data, error: String(data.error || `HTTP ${res.status}`) }
    } catch {
      /* fall through to WebKit native bridge */
    }
  }
  if (
    action !== 'status' &&
    invokeNativeSpatial(
      `awdive.${action}`,
      cleanPrompt ? { prompt: cleanPrompt, ...contextPayload } : contextPayload,
    )
  ) {
    return { ok: true, via: 'native' }
  }
  return { ok: false, error: 'Local Drive endpoint unavailable' }
}

export type ThemePaletteId = 'obsidian' | 'stone' | 'nordic' | 'forest' | 'contrast'

export const CURATED_THEME_PALETTES: readonly {
  id: ThemePaletteId
  label: string
  short: string
  swatch: string
  ring: string
  isLight: boolean
  desc: string
}[] = [
  { id: 'obsidian', label: 'Obsidian', short: 'Obsidian', swatch: '#0e1718', ring: '#10b981', isLight: false, desc: 'Signature deep obsidian glass' },
  { id: 'stone', label: 'Warm Stone', short: 'Stone', swatch: '#e2dcd0', ring: '#0f6b4e', isLight: true, desc: 'Editorial warm sandstone paper (zero glare)' },
  { id: 'nordic', label: 'Nordic Slate', short: 'Nordic', swatch: '#283447', ring: '#6bc4ff', isLight: false, desc: 'Matte twilight slate mid-tone' },
  { id: 'forest', label: 'Forest & Ember', short: 'Forest', swatch: '#172720', ring: '#d8a648', isLight: false, desc: 'Organic deep evergreen & warm brass' },
  { id: 'contrast', label: 'High Contrast', short: 'Contrast', swatch: '#06080d', ring: '#ffffff', isLight: false, desc: 'WCAG-AAA 14:1 studio contrast' },
]

export function normalizeThemePalette(raw: string | null | undefined): ThemePaletteId {
  const s = String(raw || '').trim().toLowerCase()
  if (s === 'stone' || s === 'light' || s === 'daylight' || s === 'paper' || s === 'warm-stone') return 'stone'
  if (s === 'nordic' || s === 'slate' || s === 'nordic-slate' || s === 'dusk') return 'nordic'
  if (s === 'forest' || s === 'ember' || s === 'botanical' || s === 'forest-ember') return 'forest'
  if (s === 'contrast' || s === 'high-contrast' || s === 'studio') return 'contrast'
  return 'obsidian'
}

/** Subscribes to live native curated theme palette switches (`window` `'uprize:appearance'`). */
export function subscribeNativeAppearance(
  cb: (appearance: ThemePaletteId) => void,
): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ appearance?: string; scheme?: string; theme?: string } | null>
    const raw = String(custom.detail?.appearance || custom.detail?.scheme || custom.detail?.theme || '').trim().toLowerCase()
    if (raw) {
      cb(normalizeThemePalette(raw))
    }
  }
  window.addEventListener('uprize:appearance', handler)
  return () => {
    window.removeEventListener('uprize:appearance', handler)
  }
}

/** Subscribes to warm-standby visibility changes (`window` `'uprize:visibility'`) to pause GPU particles when hidden. */
export function subscribeNativeVisibility(
  cb: (hidden: boolean) => void,
): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ hidden?: boolean } | null>
    if (typeof custom.detail?.hidden === 'boolean') {
      cb(custom.detail.hidden)
    }
  }
  window.addEventListener('uprize:visibility', handler)
  return () => {
    window.removeEventListener('uprize:visibility', handler)
  }
}

/** Switch system-wide curated contrasting theme palette via desktop-host /api/appearance. */
export async function switchNativeAppearance(
  scheme: ThemePaletteId | 'toggle',
): Promise<{ ok: boolean; color_scheme?: ThemePaletteId }> {
  if (isDesktopHostOrigin()) {
    try {
      const res = await fetch('/api/appearance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheme }),
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; color_scheme?: string }
      if (res.ok && data.ok !== false) {
        return { ok: true, color_scheme: normalizeThemePalette(data.color_scheme) }
      }
    } catch {
      /* fall through */
    }
  }
  return { ok: false }
}

/** Fetch live telemetry (including drive status) from desktop-host /api/telemetry. */
export async function fetchLocalTelemetry(): Promise<{ ok?: boolean; drive?: NativeDriveState } | null> {
  if (!isDesktopHostOrigin()) return null
  try {
    const res = await fetch('/api/telemetry', {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { ok?: boolean; drive?: NativeDriveState }
    return data && typeof data === 'object' ? data : null
  } catch {
    return null
  }
}
