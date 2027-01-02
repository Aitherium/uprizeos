'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS NATIVE SPATIAL BRIDGE — WebKitGTK / Hyprland Host Bridge

   Connects UprizeOS running inside the native `awnix-uprize-desktop`
   WebKitGTK 6.0 layer-shell host (`window.uprizeNative`) to native OS apps,
   Hyprland workspaces, and A2UI surface spawning, while keeping regular
   browser mode 100% unchanged.
   ═══════════════════════════════════════════════════════════════════════════ */

import { isLoopbackHostname } from '../../lib/local-node-optin'
import type { AitherContextEnvelopeV1 } from '../../lib/context-envelope'
import {
  isEntitlementRequiredResponse,
  parseTierEntitlementNotice,
  type OsEditionId,
  type TierEntitlementNotice,
} from '../../lib/os-editions'
import {
  UPRIZE_GESTURE_EVENT,
  normalizeUprizeGestureDetail,
  type UprizeGestureDetail,
} from '../../lib/uprize-gestures'
import {
  CoalescedAsyncCache,
  scheduleVisibilityAwareInterval,
  setNativeVisibilityHidden,
  type VisibilityIntervalHandle,
  type VisibilityIntervalOptions,
} from '../../lib/perf-budget'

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
  cb: (tier: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies') => void,
): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ tier?: string; stage?: string } | null>
    const raw = String(custom.detail?.tier || custom.detail?.stage || '').trim().toLowerCase()
    if (raw === 'hearth' || raw === 'aitheros' || raw === 'uprizeos' || raw === 'fairies') {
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

/** Subscribes to universal touchpad & spatial gestures (`window` `'uprize:gesture'`). */
export function subscribeNativeGesture(cb: (detail: UprizeGestureDetail) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<unknown>
    const detail = normalizeUprizeGestureDetail(custom.detail)
    if (detail) {
      cb(detail)
    }
  }
  window.addEventListener(UPRIZE_GESTURE_EVENT, handler)
  return () => {
    window.removeEventListener(UPRIZE_GESTURE_EVENT, handler)
  }
}

/** True only when hosted by awnix-uprize-desktop (:47940), awnix-hearth-desktop (:47942), or native WebKitGTK layer-shell. */
export function isDesktopHostOrigin(): boolean {
  if (typeof window === 'undefined') return false
  if (isNativeSpatialDesktop()) return true
  const port = String(window.location?.port || '')
  return isLoopbackHostname() && (port === '47940' || port === '47942')
}

export type ProgressionStageId = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies' | 'zen'

export interface NativeStageSwitchResult {
  ok: boolean
  via?: 'http' | 'native'
  status?: number
  entitlementRequired?: boolean
  entitlement?: TierEntitlementNotice
  error?: string
}

function isPaidCommercialStage(stage: ProgressionStageId): stage is 'aitheros' | 'uprizeos' | 'fairies' {
  return stage === 'aitheros' || stage === 'uprizeos' || stage === 'fairies'
}

/** Switch desktop progression stage (HearthOS ↔ AitherOS ↔ UprizeOS ↔ FAIRIES ↔ Zen) via desktop-host /api/stage or native bridge.
 *  For paid commercial tiers on desktop hosts, checks `:47942/api/tier/upgrade` FIRST and returns HTTP 402
 *  `entitlement_required` immediately without calling `/api/stage` or falling through to `shell.switch`. */
export async function switchNativeStage(
  stage: ProgressionStageId,
): Promise<NativeStageSwitchResult> {
  if (isDesktopHostOrigin()) {
    if (isPaidCommercialStage(stage)) {
      const gate = await requestDesktopTierUpgrade(stage, { shellOnly: true })
      if (gate.entitlementRequired) {
        return gate
      }
      if (gate.ok && typeof window !== 'undefined' && String(window.location?.port || '') === '47942') {
        return gate
      }
    }
    try {
      const res = await fetch('/api/stage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage }),
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      })
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (isEntitlementRequiredResponse(res.status, data)) {
        const entitlement = parseTierEntitlementNotice(stage, data)
        return {
          ok: false,
          via: 'http',
          status: res.status || 402,
          entitlementRequired: true,
          entitlement,
          error: entitlement.message,
        }
      }
      if (res.ok && data.ok !== false) {
        invalidateNativeTelemetryCache()
        return { ok: true, via: 'http', status: res.status }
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

/** Request an edition upgrade against the local desktop host (`/api/tier/upgrade` on `:47942`).
 *  Strictly desktop-host gated (never probes localhost from public static hosts) and handles HTTP 402 cleanly. */
export async function requestDesktopTierUpgrade(
  targetTier: OsEditionId | 'homeos',
  opts?: { endpointUrl?: string; shellOnly?: boolean },
): Promise<NativeStageSwitchResult> {
  if (!opts?.endpointUrl && !isDesktopHostOrigin()) {
    return { ok: false, error: 'Edition upgrades run on local AitherOS desktop hosts' }
  }
  const currentPort = typeof window !== 'undefined' ? String(window.location?.port || '') : ''
  const endpoint =
    opts?.endpointUrl ||
    (currentPort === '47942' ? '/api/tier/upgrade' : 'http://127.0.0.1:47942/api/tier/upgrade')
  const canonicalTarget = targetTier === 'hearth' ? 'homeos' : targetTier
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target_tier: canonicalTarget,
        tier: canonicalTarget,
        ...(opts?.shellOnly ? { shell_only: true } : {}),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (isEntitlementRequiredResponse(res.status, data)) {
      const entitlement = parseTierEntitlementNotice(canonicalTarget, data)
      return {
        ok: false,
        via: 'http',
        status: res.status || 402,
        entitlementRequired: true,
        entitlement,
        error: entitlement.message,
      }
    }
    if (res.ok && data.ok !== false) {
      invalidateNativeTelemetryCache()
      return { ok: true, via: 'http', status: res.status }
    }
    return {
      ok: false,
      via: 'http',
      status: res.status,
      error: String(data.message || data.error || `HTTP ${res.status}`),
    }
  } catch {
    return { ok: false, error: 'Local desktop upgrade endpoint unavailable' }
  }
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
        invalidateNativeTelemetryCache()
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

export type ThemePaletteId = 'aither' | 'platinum' | 'nixmas' | 'frost' | 'hearth' | 'obsidian' | 'daylight'

export const CURATED_THEME_PALETTES: readonly {
  id: ThemePaletteId
  label: string
  short: string
  swatch: string
  ring: string
  isLight: boolean
  desc: string
}[] = [
  { id: 'aither', label: 'Aither', short: 'Aither', swatch: '#07080B', ring: '#38BDF8', isLight: false, desc: 'Obsidian + Electric Blue & Brushed Platinum (openaw.org)' },
  { id: 'platinum', label: 'Platinum', short: 'Platinum', swatch: '#07080B', ring: '#E4E8F0', isLight: false, desc: 'Obsidian + Brushed Platinum Monochrome (openaw.org)' },
  { id: 'nixmas', label: 'Nixmas', short: 'Nixmas', swatch: '#060C0E', ring: '#F0C65A', isLight: false, desc: 'Pine-Obsidian + Warm Gold, Holly Emerald & Berry (openaw.org)' },
  { id: 'frost', label: 'Frost', short: 'Frost', swatch: '#070B13', ring: '#7DD3FC', isLight: false, desc: 'Arctic Glacier Slate + Silver-Ice (openaw.org)' },
  { id: 'hearth', label: 'Hearth', short: 'Hearth', swatch: '#0D0907', ring: '#F5A642', isLight: false, desc: 'Fireside Espresso Obsidian + Candlelight Amber (openaw.org)' },
  { id: 'obsidian', label: 'Obsidian', short: 'Obsidian', swatch: '#0D0C0A', ring: '#E8B04A', isLight: false, desc: 'Signature Warm Obsidian + Burnished Gold (openaw.org)' },
  { id: 'daylight', label: 'Daylight', short: 'Daylight', swatch: '#F5F2EB', ring: '#9A6300', isLight: true, desc: 'Crisp Sunlit Alabaster Paper + Deep Ink (openaw.org)' },
]

export function normalizeThemePalette(raw: string | null | undefined): ThemePaletteId {
  const s = String(raw || '').trim().toLowerCase()
  if (
    s === 'daylight' ||
    s === 'light' ||
    s.startsWith('light-') ||
    s.endsWith('-papyrus') ||
    s.endsWith('-white') ||
    s === 'stone' ||
    s === 'paper' ||
    s === 'warm-stone' ||
    s === 'papyrus' ||
    s === 'white'
  ) return 'daylight'
  if (s === 'platinum' || s === 'mono' || s === 'monochrome') return 'platinum'
  if (s === 'aither' || s === 'electric' || s === 'blue' || s === 'grey' || s === 'dark-grey' || s === 'graphite' || s === 'contrast' || s === 'high-contrast' || s === 'studio') return 'aither'
  if (s === 'nixmas' || s === 'holiday' || s === 'forest' || s === 'ember' || s === 'botanical' || s === 'forest-ember') return 'nixmas'
  if (s === 'frost' || s === 'arctic' || s === 'glacier' || s === 'nordic' || s === 'slate' || s === 'nordic-slate' || s === 'dusk') return 'frost'
  if (s === 'hearth' || s === 'fireside' || s === 'warm' || s === 'candle') return 'hearth'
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

/** Subscribes to warm-standby visibility changes (`window` `'uprize:visibility'`) to pause GPU particles & pollers when hidden. */
export function subscribeNativeVisibility(
  cb: (hidden: boolean) => void,
): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ hidden?: boolean } | null>
    if (typeof custom.detail?.hidden === 'boolean') {
      setNativeVisibilityHidden(custom.detail.hidden)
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
        invalidateNativeTelemetryCache()
        return { ok: true, color_scheme: normalizeThemePalette(data.color_scheme) }
      }
    } catch {
      /* fall through */
    }
  }
  return { ok: false }
}

type LocalTelemetryPayload = { ok?: boolean; drive?: NativeDriveState } | null

let nativeTelemetryEpoch = 0
const nativeTelemetryCacheByFetch = new WeakMap<
  typeof fetch,
  { epoch: number; cache: CoalescedAsyncCache<LocalTelemetryPayload> }
>()

function getNativeTelemetryCache(fx: typeof fetch): CoalescedAsyncCache<LocalTelemetryPayload> {
  const existing = nativeTelemetryCacheByFetch.get(fx)
  if (existing && existing.epoch === nativeTelemetryEpoch) {
    return existing.cache
  }
  const cache = new CoalescedAsyncCache<LocalTelemetryPayload>({
    maxEntries: 8,
    defaultTtlMs: 1200,
    offlineBaseCooldownMs: 3000,
    offlineMaxCooldownMs: 30000,
  })
  nativeTelemetryCacheByFetch.set(fx, { epoch: nativeTelemetryEpoch, cache })
  return cache
}

function invalidateNativeTelemetryCache(): void {
  nativeTelemetryEpoch++
}

export function resetNativeBridgeCache(): void {
  nativeTelemetryEpoch++
}

/** Fetch live telemetry (including drive status) from desktop-host /api/telemetry with dedupe, short TTL & offline backoff. */
export async function fetchLocalTelemetry(opts?: {
  force?: boolean
  ttlMs?: number
}): Promise<LocalTelemetryPayload> {
  if (!isDesktopHostOrigin()) return null
  const fx = fetch
  const cache = getNativeTelemetryCache(fx)
  const originKey =
    typeof window !== 'undefined'
      ? `${window.location?.hostname || ''}:${window.location?.port || ''}|/api/telemetry`
      : '/api/telemetry'
  return cache.run(
    originKey,
    async () => {
      try {
        const res = await fx('/api/telemetry', {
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
    },
    {
      force: opts?.force,
      ttlMs: opts?.ttlMs ?? 1200,
      isOffline: (val) => val === null,
    },
  )
}

/** Visibility-aware desktop-host telemetry poller that automatically pauses when hidden and backs off offline. */
export function startNativeTelemetryPoller(
  onTelemetry: (telemetry: LocalTelemetryPayload) => void,
  opts: Partial<VisibilityIntervalOptions> & { intervalMs?: number } = {},
): VisibilityIntervalHandle {
  return scheduleVisibilityAwareInterval(
    async () => {
      const tel = await fetchLocalTelemetry()
      onTelemetry(tel)
      return tel !== null
    },
    {
      intervalMs: opts.intervalMs ?? 5000,
      hiddenMode: opts.hiddenMode ?? 'pause',
      immediate: opts.immediate ?? true,
      backoffOnError: opts.backoffOnError ?? true,
      ...opts,
    },
  )
}
