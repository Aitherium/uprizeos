/**
 * Unified Cross-Tier Onboarding Sync (Schema v1)
 *
 * Keeps onboarding progress & completion synchronized across:
 *   - Native awnix First-Boot OOBE (~/.config/awnix/onboarding-state.json)
 *   - HearthOS / AitherOS / UprizeOS / FAIRIES Welcome Onboarding Modal
 *   - UprizeOS Business Server 4-Step OOBE Modal
 *
 * Persists immediately to localStorage (mirroring legacy keys for backwards
 * compatibility) and synchronizes non-blockingly with any live native desktop
 * bridge or local Aither API endpoint so users never re-answer completed steps
 * when moving between OS tiers.
 */

import { isPlatformBridgeAvailable } from '../components/uprize/platform-bridge'

export const ONBOARDING_STATE_SCHEMA = 1 as const
export const ONBOARDING_STATE_STORAGE_KEY = 'aither:onboarding-state:v1'
export const LEGACY_COMPLETED_KEY = 'uprizeos:onboarding-completed:v1'
export const LEGACY_PROGRESS_KEY = 'uprizeos:onboarding-progress:v1'

export type OnboardingTier = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

export interface OnboardingStateV1 {
  schema: 1
  completed_steps: string[]
  preferred_tier: OnboardingTier
  completed_at: string | null
  skipped: boolean
  server_configured: boolean
  server_domain?: string
  updated_at: string
  source?: string
}

export interface NativeOnboardingBridge {
  readOnboardingState?: () => Promise<Partial<OnboardingStateV1> | null> | Partial<OnboardingStateV1> | null
  writeOnboardingState?: (patch: Partial<OnboardingStateV1>) => Promise<Partial<OnboardingStateV1> | null> | Partial<OnboardingStateV1> | null
}

interface WindowWithOnboardingBridge {
  localStorage?: Storage
  __aitherOnboardingBridge?: NativeOnboardingBridge
  aitherDesktop?: NativeOnboardingBridge
  hearthNative?: NativeOnboardingBridge
}

const VALID_TIERS: readonly OnboardingTier[] = ['hearth', 'aitheros', 'uprizeos', 'fairies']

export function normalizeOnboardingTier(raw?: string | null): OnboardingTier {
  const s = String(raw || '').trim().toLowerCase()
  if (s === 'hearth' || s === 'hearthos' || s === 'homeos' || s === 'home' || s === 'family' || s === 'seed') {
    return 'hearth'
  }
  if (s === 'aitheros' || s === 'aither' || s === 'pro' || s === 'developer' || s === 'dev') {
    return 'aitheros'
  }
  if (s === 'fairies' || s === 'fairiesos' || s === 'fairies.space' || s === 'hpc' || s === 'cluster') {
    return 'fairies'
  }
  if (s === 'uprizeos' || s === 'upriseos' || s === 'uprize' || s === 'business' || s === 'enterprise' || s === 'server') {
    return 'uprizeos'
  }
  return 'hearth'
}

function dedupeSteps(steps: unknown): string[] {
  if (!Array.isArray(steps)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of steps) {
    const id = String(raw || '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

export function createDefaultOnboardingState(
  preferredTier: OnboardingTier = 'hearth',
): OnboardingStateV1 {
  return {
    schema: ONBOARDING_STATE_SCHEMA,
    completed_steps: [],
    preferred_tier: preferredTier,
    completed_at: null,
    skipped: false,
    server_configured: false,
    updated_at: new Date().toISOString(),
  }
}

export function normalizeOnboardingState(
  raw: unknown,
  fallbackTier: OnboardingTier = 'hearth',
): OnboardingStateV1 {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const tierRaw = obj.preferred_tier ?? obj.starting_mode ?? obj.os_tier
  const preferred_tier =
    typeof tierRaw === 'string' && tierRaw.trim()
      ? normalizeOnboardingTier(tierRaw)
      : fallbackTier
  const completedAtRaw = obj.completed_at
  const completed_at =
    typeof completedAtRaw === 'string' && completedAtRaw.trim() ? completedAtRaw.trim() : null
  const updatedAtRaw = obj.updated_at
  const updated_at =
    typeof updatedAtRaw === 'string' && updatedAtRaw.trim()
      ? updatedAtRaw.trim()
      : completed_at || new Date().toISOString()
  const serverDomainRaw = obj.server_domain
  const sourceRaw = obj.source

  return {
    schema: ONBOARDING_STATE_SCHEMA,
    completed_steps: dedupeSteps(obj.completed_steps),
    preferred_tier: VALID_TIERS.includes(preferred_tier) ? preferred_tier : fallbackTier,
    completed_at,
    skipped: Boolean(obj.skipped),
    server_configured: Boolean(obj.server_configured),
    ...(typeof serverDomainRaw === 'string' && serverDomainRaw.trim()
      ? { server_domain: serverDomainRaw.trim() }
      : {}),
    updated_at,
    ...(typeof sourceRaw === 'string' && sourceRaw.trim() ? { source: sourceRaw.trim() } : {}),
  }
}

export function mergeOnboardingStates(
  base: OnboardingStateV1,
  patch: Partial<OnboardingStateV1>,
): OnboardingStateV1 {
  const mergedSteps = dedupeSteps([
    ...(base.completed_steps || []),
    ...(Array.isArray(patch.completed_steps) ? patch.completed_steps : []),
  ])
  const completed_at =
    typeof patch.completed_at === 'string' && patch.completed_at.trim()
      ? patch.completed_at.trim()
      : base.completed_at
  const skipped =
    patch.completed_at && patch.skipped !== true
      ? false
      : patch.skipped !== undefined
        ? Boolean(patch.skipped)
        : base.skipped
  const preferred_tier =
    patch.preferred_tier !== undefined
      ? normalizeOnboardingTier(patch.preferred_tier)
      : base.preferred_tier
  const server_configured = Boolean(base.server_configured || patch.server_configured)
  const server_domain =
    typeof patch.server_domain === 'string' && patch.server_domain.trim()
      ? patch.server_domain.trim()
      : base.server_domain
  const source =
    typeof patch.source === 'string' && patch.source.trim() ? patch.source.trim() : base.source

  return {
    schema: ONBOARDING_STATE_SCHEMA,
    completed_steps: mergedSteps,
    preferred_tier,
    completed_at,
    skipped,
    server_configured,
    ...(server_domain ? { server_domain } : {}),
    updated_at:
      typeof patch.updated_at === 'string' && patch.updated_at.trim()
        ? patch.updated_at.trim()
        : new Date().toISOString(),
    ...(source ? { source } : {}),
  }
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return (window as unknown as WindowWithOnboardingBridge).localStorage ?? null
  } catch {
    return null
  }
}

function getNativeBridge(): NativeOnboardingBridge | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as WindowWithOnboardingBridge
  for (const cand of [w.__aitherOnboardingBridge, w.aitherDesktop, w.hearthNative]) {
    if (
      cand &&
      (typeof cand.readOnboardingState === 'function' ||
        typeof cand.writeOnboardingState === 'function')
    ) {
      return cand
    }
  }
  return null
}

export function isAnyOnboardingDone(state?: OnboardingStateV1 | null): boolean {
  const s = state ?? readLocalOnboardingState()
  return Boolean(s.completed_at) || Boolean(s.skipped) || s.completed_steps.includes('launch')
}

export function isStepCompleted(stepId: string, state?: OnboardingStateV1 | null): boolean {
  const s = state ?? readLocalOnboardingState()
  return s.completed_steps.includes(stepId)
}

export function getFirstUnansweredStepIndex(
  stepIds: readonly string[],
  state?: OnboardingStateV1 | null,
): number {
  if (!stepIds.length) return 0
  const s = state ?? readLocalOnboardingState()
  const idx = stepIds.findIndex((id) => !s.completed_steps.includes(id))
  return idx >= 0 ? idx : 0
}

export function readLocalOnboardingState(
  fallbackTier: OnboardingTier = 'hearth',
): OnboardingStateV1 {
  const storage = getStorage()
  if (!storage) return createDefaultOnboardingState(fallbackTier)

  let state = createDefaultOnboardingState(fallbackTier)
  try {
    const raw = storage.getItem(ONBOARDING_STATE_STORAGE_KEY)
    if (raw) {
      state = normalizeOnboardingState(JSON.parse(raw), fallbackTier)
    }
  } catch {
    /* ignore corrupt storage */
  }

  // Merge legacy keys transparently so prior completions never re-prompt
  try {
    const legacyDone = storage.getItem(LEGACY_COMPLETED_KEY) === '1'
    const rawLegacySteps = storage.getItem(LEGACY_PROGRESS_KEY)
    const legacySteps = rawLegacySteps ? dedupeSteps(JSON.parse(rawLegacySteps)) : []
    if (legacyDone || legacySteps.length > 0) {
      state = mergeOnboardingStates(state, {
        completed_steps: legacySteps,
        ...(legacyDone && !state.completed_at ? { completed_at: state.updated_at } : {}),
      })
    }
  } catch {
    /* ignore */
  }
  return state
}

export function writeLocalOnboardingState(
  patch: Partial<OnboardingStateV1>,
  fallbackTier: OnboardingTier = 'hearth',
): OnboardingStateV1 {
  const current = readLocalOnboardingState(fallbackTier)
  const merged = mergeOnboardingStates(current, patch)
  const storage = getStorage()
  if (!storage) return merged

  try {
    storage.setItem(ONBOARDING_STATE_STORAGE_KEY, JSON.stringify(merged))
    if (merged.completed_steps.length > 0) {
      storage.setItem(LEGACY_PROGRESS_KEY, JSON.stringify(merged.completed_steps))
    }
    if (isAnyOnboardingDone(merged)) {
      storage.setItem(LEGACY_COMPLETED_KEY, '1')
    }
  } catch {
    /* ignore storage quota/privacy errors */
  }
  return merged
}

export function resetLocalOnboardingState(): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(ONBOARDING_STATE_STORAGE_KEY)
    storage.removeItem(LEGACY_COMPLETED_KEY)
    storage.removeItem(LEGACY_PROGRESS_KEY)
  } catch {
    /* ignore */
  }
}

async function fetchBridgeJson(
  method: 'GET' | 'POST',
  body?: Partial<OnboardingStateV1>,
): Promise<Partial<OnboardingStateV1> | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null
  if (!isPlatformBridgeAvailable()) return null
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), 2500) : null
  try {
    const res = await fetch('/api/onboarding-state', {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      ...(method === 'POST' && body ? { body: JSON.stringify(body) } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { state?: Partial<OnboardingStateV1>; ok?: boolean } & Partial<OnboardingStateV1>
    if (data && typeof data === 'object') {
      return data.state && typeof data.state === 'object' ? data.state : data
    }
    return null
  } catch {
    return null
  } finally {
    if (timer !== null) clearTimeout(timer)
  }
}

export async function hydrateOnboardingStateFromBridge(
  fallbackTier: OnboardingTier = 'hearth',
): Promise<OnboardingStateV1> {
  const local = readLocalOnboardingState(fallbackTier)
  let remote: Partial<OnboardingStateV1> | null = null

  const nativeBridge = getNativeBridge()
  if (nativeBridge && typeof nativeBridge.readOnboardingState === 'function') {
    try {
      remote = await nativeBridge.readOnboardingState()
    } catch {
      remote = null
    }
  } else {
    remote = await fetchBridgeJson('GET')
  }

  if (!remote || typeof remote !== 'object') {
    return local
  }
  const normalizedRemote = normalizeOnboardingState(remote, local.preferred_tier)
  return writeLocalOnboardingState(normalizedRemote, fallbackTier)
}

export async function syncOnboardingStateToBridge(
  patch: Partial<OnboardingStateV1>,
  fallbackTier: OnboardingTier = 'hearth',
): Promise<OnboardingStateV1> {
  const merged = writeLocalOnboardingState(patch, fallbackTier)

  const nativeBridge = getNativeBridge()
  if (nativeBridge && typeof nativeBridge.writeOnboardingState === 'function') {
    try {
      const ack = await nativeBridge.writeOnboardingState(merged)
      if (ack && typeof ack === 'object') {
        return writeLocalOnboardingState(normalizeOnboardingState(ack, merged.preferred_tier), fallbackTier)
      }
    } catch {
      /* keep local write */
    }
    return merged
  }

  const ack = await fetchBridgeJson('POST', merged)
  if (ack && typeof ack === 'object') {
    return writeLocalOnboardingState(normalizeOnboardingState(ack, merged.preferred_tier), fallbackTier)
  }
  return merged
}

export async function recordServerOobeConfigured(opts: {
  internalDomain?: string
  completedSteps?: readonly string[]
  preferredTier?: OnboardingTier
}): Promise<OnboardingStateV1> {
  return syncOnboardingStateToBridge(
    {
      server_configured: true,
      ...(opts.internalDomain ? { server_domain: opts.internalDomain } : {}),
      completed_steps: [...(opts.completedSteps || [])],
      preferred_tier: opts.preferredTier || 'uprizeos',
      completed_at: new Date().toISOString(),
      skipped: false,
      source: 'server-oobe',
    },
    opts.preferredTier || 'uprizeos',
  )
}
