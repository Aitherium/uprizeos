'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   LOCAL-NODE PROBING OPT-IN (Privacy / Local Network Access Guard)

   Public static hosts (https://uprize.aitherium.com/) must NEVER scan a
   visitor's loopback ports (127.0.0.1 / localhost) unprompted on page load.
   Chrome 138+ gates unsolicited loopback fetches behind a Local Network Access
   prompt and security tooling flags unconsented localhost port scanning.

   Sovereign local desktop sessions (http://127.0.0.1:47940 via
   awnix-uprize-desktop or http://localhost:3000) automatically return `true`
   from `hasLocalNodeOptIn()` so local hardware features work out of the box.
   On remote/public hosts, loopback probing stays `false` until the user
   explicitly opts in (clicking Connect/Probe on awdive or integrations).
   ═══════════════════════════════════════════════════════════════════════════ */

import { useSyncExternalStore } from 'react'

/** localStorage key holding the opt-in grant. Presence of '1' == granted. */
export const LOCAL_NODE_OPTIN_KEY = 'aither-local-node-probe-optin'

const listeners = new Set<() => void>()
let cached: boolean | null = null
let storageListenerAttached = false

export function isLoopbackHostname(hostname?: string): boolean {
  const raw =
    typeof hostname === 'string'
      ? hostname
      : typeof window !== 'undefined'
        ? window.location?.hostname || ''
        : ''
  if (!raw) return false
  const h = raw.trim().toLowerCase()
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]'
}

export function isLoopbackUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim()
  if (!trimmed) return false
  // Fast-path before constructing URL (avoids URL parser allocation on typical remote URLs)
  if (
    !trimmed.includes('127.0.0.1') &&
    !trimmed.includes('localhost') &&
    !trimmed.includes('LOCALHOST') &&
    !trimmed.includes('::1')
  ) {
    if (!/localhost/i.test(trimmed)) return false
  }
  try {
    const parsed = new URL(trimmed)
    return isLoopbackHostname(parsed.hostname)
  } catch {
    return /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i.test(trimmed)
  }
}

function readStoredOptIn(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(LOCAL_NODE_OPTIN_KEY) === '1'
  } catch {
    // Private mode / storage disabled: fail closed.
    return false
  }
}

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

/**
 * Returns true when running directly on loopback (127.0.0.1 / localhost)
 * or when the user explicitly opted into local-node probing on a remote host.
 */
export function hasLocalNodeOptIn(): boolean {
  if (typeof window === 'undefined') return false
  if (isLoopbackHostname()) return true
  if (cached === null) cached = readStoredOptIn()
  return cached
}

/** Explicitly grant loopback probing in response to a user action. */
export function enableLocalNodeProbing(): void {
  if (typeof window === 'undefined') return
  const prev = cached === true || readStoredOptIn()
  try {
    window.localStorage.setItem(LOCAL_NODE_OPTIN_KEY, '1')
  } catch {
    /* Storage unavailable — grant in-memory for this session */
  }
  cached = true
  if (!prev) {
    emit()
  }
}

/** Revoke loopback probing consent. */
export function disableLocalNodeProbing(): void {
  if (typeof window === 'undefined') return
  const prev = cached === true || readStoredOptIn()
  try {
    window.localStorage.removeItem(LOCAL_NODE_OPTIN_KEY)
  } catch {
    /* ignore */
  }
  cached = false
  if (prev) {
    emit()
  }
}

function handleSharedStorageEvent(e: StorageEvent): void {
  if (e.key !== null && e.key !== LOCAL_NODE_OPTIN_KEY) return
  const next = readStoredOptIn()
  if (cached !== next) {
    cached = next
    emit()
  }
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  if (!storageListenerAttached && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', handleSharedStorageEvent)
    storageListenerAttached = true
  }
  return () => {
    listeners.delete(cb)
    if (
      listeners.size === 0 &&
      storageListenerAttached &&
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      window.removeEventListener('storage', handleSharedStorageEvent)
      storageListenerAttached = false
    }
  }
}

/** React hook tracking local-node probing opt-in cleanly across SSR/hydration. */
export function useLocalNodeOptIn(): boolean {
  return useSyncExternalStore(subscribe, hasLocalNodeOptIn, () => false)
}
