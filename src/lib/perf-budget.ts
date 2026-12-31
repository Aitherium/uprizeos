/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS PERFORMANCE BUDGET & RUNTIME SCHEDULER (perf-budget.ts)

   Zero-dependency, browser- and Node-safe runtime performance primitives:
     • Unified page & native layer-shell visibility tracking (single DOM listener)
     • Visibility-aware polling scheduler (pauses or backs off on hidden tabs,
       prevents async overlap, exponential error backoff, instant resume)
     • Coalesced async cache (in-flight request deduplication, bounded LRU
       short-TTL caching, exponential offline cooldown backoff, prefix invalidation)
     • RAF frame throttler / burst coalescer + adaptive frame-budget helper
     • Bounded O(1) LRU memoizer & shallow record equality helpers
   ═══════════════════════════════════════════════════════════════════════════ */

export type HiddenPollMode = 'pause' | 'backoff'

export interface VisibilityIntervalOptions {
  /** Base polling interval in milliseconds while visible (clamped >= 50ms). */
  intervalMs: number
  /** Behavior while page/shell is hidden: 'pause' (default) or 'backoff'. */
  hiddenMode?: HiddenPollMode
  /** Multiplier applied when hiddenMode === 'backoff' (default 4). */
  hiddenMultiplier?: number
  /** Maximum backoff ceiling in milliseconds (default max(60_000, intervalMs * 8)). */
  maxBackoffMs?: number
  /** Run one tick immediately on start if visible (default false). */
  immediate?: boolean
  /** Prevent overlapping async executions if previous tick is still in flight (default true). */
  preventOverlap?: boolean
  /** Exponentially back off when task throws or returns false (default true). */
  backoffOnError?: boolean
  /** Minimum elapsed ms since last run before resume triggers an immediate catch-up tick. */
  minResumeGapMs?: number
  /** Injectable clock for deterministic unit tests. */
  now?: () => number
  /** Injectable visibility predicate for deterministic unit tests. */
  isHidden?: () => boolean
  /** Injectable visibility subscription for deterministic unit tests. */
  onVisibilityChange?: (cb: (hidden: boolean) => void) => () => void
  /** Injectable timer adapters for deterministic unit tests. */
  setTimeoutFn?: (cb: () => void, ms: number) => ReturnType<typeof setTimeout>
  clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void
}

export interface VisibilityIntervalStats {
  runs: number
  skippedHidden: number
  skippedOverlap: number
  consecutiveErrors: number
  currentDelayMs: number
  paused: boolean
  inFlight: boolean
}

export interface VisibilityIntervalHandle {
  stop: () => void
  pause: () => void
  resume: () => void
  triggerNow: () => Promise<void>
  isRunning: () => boolean
  stats: () => VisibilityIntervalStats
}

// ── Unified Visibility & Reduced-Motion State (Single Shared DOM Listener) ──

let nativeVisibilityHidden = false
let lastEmittedHidden: boolean | null = null
const visibilityListeners = new Set<(hidden: boolean) => void>()
let domVisibilityAttached = false

function readDomHidden(): boolean {
  if (typeof document === 'undefined') return false
  return Boolean(document.hidden || document.visibilityState === 'hidden')
}

/** True when the browser tab is backgrounded OR native LayerShell entered warm-standby. */
export function isPageHidden(): boolean {
  return nativeVisibilityHidden || readDomHidden()
}

function notifyVisibilityListeners(): void {
  const hidden = isPageHidden()
  if (lastEmittedHidden === hidden) return
  lastEmittedHidden = hidden
  for (const fn of visibilityListeners) {
    try {
      fn(hidden)
    } catch {
      /* isolate listener errors */
    }
  }
}

function onDomVisibilityChange(): void {
  notifyVisibilityListeners()
}

function onNativeVisibilityEvent(event: Event): void {
  const custom = event as CustomEvent<{ hidden?: boolean } | null>
  if (typeof custom.detail?.hidden === 'boolean') {
    setNativeVisibilityHidden(custom.detail.hidden)
  }
}

function attachDomVisibilityListeners(): void {
  if (domVisibilityAttached) return
  domVisibilityAttached = true
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onDomVisibilityChange)
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('uprize:visibility', onNativeVisibilityEvent)
  }
}

function detachDomVisibilityListeners(): void {
  if (!domVisibilityAttached) return
  domVisibilityAttached = false
  if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
    document.removeEventListener('visibilitychange', onDomVisibilityChange)
  }
  if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
    window.removeEventListener('uprize:visibility', onNativeVisibilityEvent)
  }
}

/** Sync native WebKitGTK/Hyprland warm-standby hidden state into the shared visibility bus. */
export function setNativeVisibilityHidden(hidden: boolean): void {
  const next = Boolean(hidden)
  if (nativeVisibilityHidden === next) return
  nativeVisibilityHidden = next
  notifyVisibilityListeners()
}

/**
 * Subscribe to unified visibility changes (both `document.visibilitychange` and
 * native `uprize:visibility`). Shares one DOM listener pair regardless of subscriber count.
 */
export function subscribePageVisibility(listener: (hidden: boolean) => void): () => void {
  if (visibilityListeners.size === 0) {
    lastEmittedHidden = isPageHidden()
    attachDomVisibilityListeners()
  }
  visibilityListeners.add(listener)
  return () => {
    visibilityListeners.delete(listener)
    if (visibilityListeners.size === 0) {
      detachDomVisibilityListeners()
      lastEmittedHidden = null
    }
  }
}

/** Reset internal visibility state (intended for unit tests). */
export function resetPerfVisibilityState(): void {
  nativeVisibilityHidden = false
  lastEmittedHidden = null
  visibilityListeners.clear()
  detachDomVisibilityListeners()
}

/** SSR/Node-safe reduced-motion detector aligned with globals.css `[data-reduce-motion="true"]`. */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement?.getAttribute?.('data-reduce-motion')
    if (attr === 'true') return true
    if (attr === 'false') return false
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      return false
    }
  }
  return false
}

/**
 * Compute target frame interval (ms) for canvas/WebGL loops:
 *   • Hidden tab or reduced-motion settled -> Infinity (suspend RAF completely)
 *   • Idle ambient state -> 33.33ms (30fps cool GPU budget)
 *   • Active interaction -> 16.67ms (60fps silky budget)
 */
export function getAdaptiveFrameBudgetMs(opts?: {
  idle?: boolean
  hidden?: boolean
  reducedMotion?: boolean
  targetFps?: number
}): number {
  const hidden = opts?.hidden ?? isPageHidden()
  if (hidden) return Number.POSITIVE_INFINITY
  const reduced = opts?.reducedMotion ?? prefersReducedMotion()
  if (reduced) return Number.POSITIVE_INFINITY
  const baseFps = Math.max(15, Math.min(120, Number(opts?.targetFps ?? 60) || 60))
  const effectiveFps = opts?.idle ? Math.min(30, baseFps) : baseFps
  return 1000 / effectiveFps
}

// ── Visibility-Aware Polling Scheduler ──

export function scheduleVisibilityAwareInterval(
  task: () => boolean | void | Promise<boolean | void>,
  opts: VisibilityIntervalOptions,
): VisibilityIntervalHandle {
  const baseIntervalMs = Math.max(50, Math.round(opts.intervalMs))
  const hiddenMode: HiddenPollMode = opts.hiddenMode ?? 'pause'
  const hiddenMultiplier = Math.max(2, opts.hiddenMultiplier ?? 4)
  const maxBackoffMs = Math.max(baseIntervalMs, opts.maxBackoffMs ?? Math.max(60_000, baseIntervalMs * 8))
  const preventOverlap = opts.preventOverlap !== false
  const backoffOnError = opts.backoffOnError !== false
  const minResumeGapMs = Math.max(0, opts.minResumeGapMs ?? Math.round(baseIntervalMs * 0.5))
  const nowFn = opts.now ?? (() => Date.now())
  const isHiddenFn = opts.isHidden ?? isPageHidden
  const subscribeVis = opts.onVisibilityChange ?? subscribePageVisibility
  const setTimer = opts.setTimeoutFn ?? ((cb, ms) => setTimeout(cb, ms))
  const clearTimer = opts.clearTimeoutFn ?? ((id) => clearTimeout(id))

  let stopped = false
  let manuallyPaused = false
  let inFlight = false
  let timerId: ReturnType<typeof setTimeout> | null = null
  let runs = 0
  let skippedHidden = 0
  let skippedOverlap = 0
  let consecutiveErrors = 0
  let lastRunAt = 0

  const computeDelayMs = (): number => {
    const errScale = backoffOnError && consecutiveErrors > 0 ? Math.pow(2, Math.min(6, consecutiveErrors)) : 1
    let delay = Math.min(maxBackoffMs, Math.round(baseIntervalMs * errScale))
    if (isHiddenFn() && hiddenMode === 'backoff') {
      delay = Math.min(maxBackoffMs, Math.round(delay * hiddenMultiplier))
    }
    return delay
  }

  const clearPendingTimer = () => {
    if (timerId !== null) {
      clearTimer(timerId)
      timerId = null
    }
  }

  const scheduleNext = (overrideDelayMs?: number) => {
    clearPendingTimer()
    if (stopped || manuallyPaused) return
    if (isHiddenFn() && hiddenMode === 'pause') return
    const delay = overrideDelayMs !== undefined ? Math.max(0, overrideDelayMs) : computeDelayMs()
    timerId = setTimer(() => {
      timerId = null
      void executeTick(false)
    }, delay)
  }

  const executeTick = async (forced: boolean): Promise<void> => {
    if (stopped) return
    if (!forced && manuallyPaused) return
    if (!forced && isHiddenFn() && hiddenMode === 'pause') {
      skippedHidden++
      return
    }
    if (preventOverlap && inFlight) {
      skippedOverlap++
      if (!stopped && !manuallyPaused) scheduleNext()
      return
    }

    inFlight = true
    runs++
    lastRunAt = nowFn()
    let succeeded = true
    try {
      const outcome = await task()
      if (outcome === false) succeeded = false
    } catch {
      succeeded = false
    } finally {
      inFlight = false
    }

    if (succeeded) {
      consecutiveErrors = 0
    } else if (backoffOnError) {
      consecutiveErrors = Math.min(10, consecutiveErrors + 1)
    }

    if (!stopped && !manuallyPaused) {
      scheduleNext()
    }
  }

  const unsubVis = subscribeVis((hidden) => {
    if (stopped || manuallyPaused) return
    if (hidden) {
      if (hiddenMode === 'pause') {
        clearPendingTimer()
      } else {
        // Reschedule at stretched hidden interval
        scheduleNext()
      }
      return
    }
    // Returning to visible: catch up immediately if stale enough, else schedule remaining gap
    const elapsed = lastRunAt > 0 ? nowFn() - lastRunAt : Number.POSITIVE_INFINITY
    if (elapsed >= minResumeGapMs) {
      clearPendingTimer()
      void executeTick(false)
    } else {
      scheduleNext(Math.max(50, baseIntervalMs - elapsed))
    }
  })

  if (opts.immediate && !(isHiddenFn() && hiddenMode === 'pause')) {
    void executeTick(false)
  } else {
    scheduleNext()
  }

  return {
    stop() {
      if (stopped) return
      stopped = true
      clearPendingTimer()
      unsubVis()
    },
    pause() {
      manuallyPaused = true
      clearPendingTimer()
    },
    resume() {
      if (stopped || !manuallyPaused) return
      manuallyPaused = false
      scheduleNext()
    },
    async triggerNow() {
      clearPendingTimer()
      await executeTick(true)
    },
    isRunning() {
      return !stopped && !manuallyPaused
    },
    stats() {
      return {
        runs,
        skippedHidden,
        skippedOverlap,
        consecutiveErrors,
        currentDelayMs: computeDelayMs(),
        paused: stopped || manuallyPaused || (isHiddenFn() && hiddenMode === 'pause'),
        inFlight,
      }
    },
  }
}

// ── Exponential Offline Cooldown Tracker ──

export interface CooldownOptions {
  baseMs?: number
  maxMs?: number
  multiplier?: number
  maxEntries?: number
  now?: () => number
}

interface CooldownEntry {
  failures: number
  until: number
}

export class OfflineCooldownTracker {
  private readonly baseMs: number
  private readonly maxMs: number
  private readonly multiplier: number
  private readonly maxEntries: number
  private readonly nowFn: () => number
  private readonly entries = new Map<string, CooldownEntry>()

  constructor(opts: CooldownOptions = {}) {
    this.baseMs = Math.max(100, opts.baseMs ?? 5_000)
    this.maxMs = Math.max(this.baseMs, opts.maxMs ?? 60_000)
    this.multiplier = Math.max(1.25, opts.multiplier ?? 2)
    this.maxEntries = Math.max(8, opts.maxEntries ?? 128)
    this.nowFn = opts.now ?? (() => Date.now())
  }

  isCooling(key: string): boolean {
    const entry = this.entries.get(key)
    if (!entry) return false
    if (this.nowFn() >= entry.until) {
      return false
    }
    return true
  }

  remainingMs(key: string): number {
    const entry = this.entries.get(key)
    if (!entry) return 0
    return Math.max(0, entry.until - this.nowFn())
  }

  getFailureCount(key: string): number {
    return this.entries.get(key)?.failures ?? 0
  }

  recordFailure(key: string): number {
    const prev = this.entries.get(key)
    const failures = (prev?.failures ?? 0) + 1
    const durationMs = Math.min(
      this.maxMs,
      Math.round(this.baseMs * Math.pow(this.multiplier, Math.min(10, failures - 1))),
    )
    if (this.entries.has(key)) {
      this.entries.delete(key)
    } else if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) this.entries.delete(oldest)
    }
    this.entries.set(key, { failures, until: this.nowFn() + durationMs })
    return durationMs
  }

  recordSuccess(key: string): void {
    this.entries.delete(key)
  }

  clear(keyOrPrefix?: string): void {
    if (!keyOrPrefix) {
      this.entries.clear()
      return
    }
    for (const k of Array.from(this.entries.keys())) {
      if (k === keyOrPrefix || k.startsWith(keyOrPrefix)) {
        this.entries.delete(k)
      }
    }
  }

  clearWhere(predicate: (key: string) => boolean): void {
    for (const k of Array.from(this.entries.keys())) {
      if (predicate(k)) this.entries.delete(k)
    }
  }

  size(): number {
    return this.entries.size
  }
}

// ── Coalesced In-Flight + Short-TTL + Offline Backoff Async Cache ──

export interface CoalescedCacheOptions {
  maxEntries?: number
  defaultTtlMs?: number
  offlineBaseCooldownMs?: number
  offlineMaxCooldownMs?: number
  backoffMultiplier?: number
  now?: () => number
}

export interface CoalescedRunOptions<T> {
  ttlMs?: number
  force?: boolean
  dedupe?: boolean
  isOffline?: (value: T) => boolean
  shouldCache?: (value: T) => boolean
  offlineFallback?: () => T
}

export interface CoalescedCacheStats {
  hits: number
  misses: number
  deduped: number
  cooldownSkips: number
  inFlightCount: number
  cacheSize: number
  cooldownSize: number
}

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

interface OfflineSnapshot<T> {
  value: T
  until: number
}

export class CoalescedAsyncCache<T = unknown> {
  private readonly maxEntries: number
  private readonly defaultTtlMs: number
  private readonly nowFn: () => number
  private readonly cache = new Map<string, CacheEntry<T>>()
  private readonly inFlight = new Map<string, Promise<T>>()
  private readonly lastOffline = new Map<string, OfflineSnapshot<T>>()
  private readonly cooldowns: OfflineCooldownTracker

  private hits = 0
  private misses = 0
  private deduped = 0
  private cooldownSkips = 0

  constructor(opts: CoalescedCacheOptions = {}) {
    this.maxEntries = Math.max(4, opts.maxEntries ?? 128)
    this.defaultTtlMs = Math.max(0, opts.defaultTtlMs ?? 3_000)
    this.nowFn = opts.now ?? (() => Date.now())
    this.cooldowns = new OfflineCooldownTracker({
      baseMs: opts.offlineBaseCooldownMs ?? 5_000,
      maxMs: opts.offlineMaxCooldownMs ?? 60_000,
      multiplier: opts.backoffMultiplier ?? 2,
      maxEntries: this.maxEntries,
      now: this.nowFn,
    })
  }

  private setLru<V>(map: Map<string, V>, key: string, value: V): void {
    if (map.has(key)) {
      map.delete(key)
    } else if (map.size >= this.maxEntries) {
      const oldest = map.keys().next().value
      if (oldest !== undefined) map.delete(oldest)
    }
    map.set(key, value)
  }

  async run(
    key: string,
    fetcher: () => Promise<T>,
    opts: CoalescedRunOptions<T> = {},
  ): Promise<T> {
    const now = this.nowFn()
    const ttlMs = opts.ttlMs ?? this.defaultTtlMs
    const force = Boolean(opts.force)
    const dedupe = opts.dedupe !== false

    if (!force) {
      const cached = this.cache.get(key)
      if (cached) {
        if (now < cached.expiresAt) {
          this.setLru(this.cache, key, cached)
          this.hits++
          return cached.value
        }
        this.cache.delete(key)
      }

      if (this.cooldowns.isCooling(key)) {
        const off = this.lastOffline.get(key)
        if (off && now < off.until) {
          this.cooldownSkips++
          return off.value
        }
        if (opts.offlineFallback) {
          this.cooldownSkips++
          return opts.offlineFallback()
        }
      }

      if (dedupe) {
        const pending = this.inFlight.get(key)
        if (pending) {
          this.deduped++
          return pending
        }
      }
    }

    this.misses++
    let promise!: Promise<T>
    promise = (async () => {
      try {
        const value = await fetcher()
        const offline = opts.isOffline ? opts.isOffline(value) : false
        if (offline) {
          const cdMs = this.cooldowns.recordFailure(key)
          this.cache.delete(key)
          this.setLru(this.lastOffline, key, { value, until: this.nowFn() + cdMs })
        } else {
          this.cooldowns.recordSuccess(key)
          this.lastOffline.delete(key)
          const cacheable = ttlMs > 0 && (opts.shouldCache ? opts.shouldCache(value) : true)
          if (cacheable) {
            this.setLru(this.cache, key, { value, expiresAt: this.nowFn() + ttlMs })
          }
        }
        return value
      } catch (err) {
        const cdMs = this.cooldowns.recordFailure(key)
        this.cache.delete(key)
        if (opts.offlineFallback) {
          const fb = opts.offlineFallback()
          this.setLru(this.lastOffline, key, { value: fb, until: this.nowFn() + cdMs })
          return fb
        }
        throw err
      } finally {
        if (this.inFlight.get(key) === promise) {
          this.inFlight.delete(key)
        }
      }
    })()

    if (dedupe) {
      this.inFlight.set(key, promise)
    }
    return promise
  }

  getCooldownRemainingMs(key: string): number {
    return this.cooldowns.remainingMs(key)
  }

  invalidate(keyOrPrefix?: string): void {
    if (!keyOrPrefix) {
      this.clear()
      return
    }
    for (const k of Array.from(this.cache.keys())) {
      if (k === keyOrPrefix || k.startsWith(keyOrPrefix)) this.cache.delete(k)
    }
    for (const k of Array.from(this.lastOffline.keys())) {
      if (k === keyOrPrefix || k.startsWith(keyOrPrefix)) this.lastOffline.delete(k)
    }
    this.cooldowns.clear(keyOrPrefix)
  }

  invalidateWhere(predicate: (key: string) => boolean): void {
    for (const k of Array.from(this.cache.keys())) {
      if (predicate(k)) this.cache.delete(k)
    }
    for (const k of Array.from(this.lastOffline.keys())) {
      if (predicate(k)) this.lastOffline.delete(k)
    }
    this.cooldowns.clearWhere(predicate)
  }

  clear(): void {
    this.cache.clear()
    this.inFlight.clear()
    this.lastOffline.clear()
    this.cooldowns.clear()
  }

  resetStats(): void {
    this.hits = 0
    this.misses = 0
    this.deduped = 0
    this.cooldownSkips = 0
  }

  getStats(): CoalescedCacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      deduped: this.deduped,
      cooldownSkips: this.cooldownSkips,
      inFlightCount: this.inFlight.size,
      cacheSize: this.cache.size,
      cooldownSize: this.cooldowns.size(),
    }
  }
}

// ── RAF Frame Throttler & Event Burst Coalescer ──

export interface RafThrottlerOptions {
  /** Minimum ms between invocations (0 = every animation frame). */
  minFrameMs?: number
  /** Drop pending invocation when tab is hidden (default false). */
  skipWhenHidden?: boolean
  /** Injectable clock for tests. */
  now?: () => number
  /** Injectable RAF/cancel adapters for tests. */
  requestFrame?: (cb: (ts: number) => void) => number
  cancelFrame?: (id: number) => void
}

export interface RafThrottler<TArgs extends unknown[]> {
  schedule: (...args: TArgs) => void
  flush: () => void
  cancel: () => void
  pending: () => boolean
}

export function createRafThrottler<TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  opts: RafThrottlerOptions = {},
): RafThrottler<TArgs> {
  const minFrameMs = Math.max(0, opts.minFrameMs ?? 0)
  const skipWhenHidden = Boolean(opts.skipWhenHidden)
  const nowFn = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()))

  const hasNativeRaf =
    !opts.requestFrame &&
    typeof window !== 'undefined' &&
    typeof window.requestAnimationFrame === 'function'

  const scheduleFrame: (cb: (ts: number) => void) => number =
    opts.requestFrame ??
    (hasNativeRaf
      ? (cb) => window.requestAnimationFrame(cb)
      : (cb) => setTimeout(() => cb(nowFn()), 16) as unknown as number)

  const cancelScheduledFrame: (id: number) => void =
    opts.cancelFrame ??
    (hasNativeRaf
      ? (id) => window.cancelAnimationFrame(id)
      : (id) => clearTimeout(id as unknown as ReturnType<typeof setTimeout>))

  let frameId: number | null = null
  let latestArgs: TArgs | null = null
  let lastInvokeTs = -Number.POSITIVE_INFINITY

  const invokeNow = (ts: number) => {
    const args = latestArgs
    latestArgs = null
    if (!args) return
    if (skipWhenHidden && isPageHidden()) return
    lastInvokeTs = ts
    fn(...args)
  }

  const onFrame = (ts: number) => {
    frameId = null
    if (!latestArgs) return
    const currentTs = Number.isFinite(ts) ? ts : nowFn()
    if (minFrameMs > 0 && currentTs - lastInvokeTs < minFrameMs) {
      frameId = scheduleFrame(onFrame)
      return
    }
    invokeNow(currentTs)
  }

  return {
    schedule(...args: TArgs) {
      latestArgs = args
      if (frameId === null) {
        frameId = scheduleFrame(onFrame)
      }
    },
    flush() {
      if (frameId !== null) {
        cancelScheduledFrame(frameId)
        frameId = null
      }
      if (latestArgs) {
        invokeNow(nowFn())
      }
    },
    cancel() {
      if (frameId !== null) {
        cancelScheduledFrame(frameId)
        frameId = null
      }
      latestArgs = null
    },
    pending() {
      return frameId !== null || latestArgs !== null
    },
  }
}

// ── Bounded O(1) LRU Memoizer & Shallow Equality ──

export interface LruMemoizer<TKey, TVal> {
  get: (key: TKey) => TVal | undefined
  set: (key: TKey, value: TVal) => TVal
  getOrCompute: (key: TKey, compute: () => TVal) => TVal
  has: (key: TKey) => boolean
  delete: (key: TKey) => boolean
  clear: () => void
  size: () => number
}

export function createLruMemoizer<TKey, TVal>(maxSize = 64): LruMemoizer<TKey, TVal> {
  const limit = Math.max(1, Math.round(maxSize))
  const map = new Map<TKey, TVal>()

  const get = (key: TKey): TVal | undefined => {
    if (!map.has(key)) return undefined
    const val = map.get(key) as TVal
    map.delete(key)
    map.set(key, val)
    return val
  }

  const set = (key: TKey, value: TVal): TVal => {
    if (map.has(key)) {
      map.delete(key)
    } else if (map.size >= limit) {
      const oldest = map.keys().next().value
      if (oldest !== undefined) map.delete(oldest)
    }
    map.set(key, value)
    return value
  }

  return {
    get,
    set,
    getOrCompute(key: TKey, compute: () => TVal): TVal {
      if (map.has(key)) return get(key) as TVal
      return set(key, compute())
    },
    has: (key: TKey) => map.has(key),
    delete: (key: TKey) => map.delete(key),
    clear: () => map.clear(),
    size: () => map.size,
  }
}

/** Fast O(K) shallow equality helper for flat telemetry/UI state records. */
export function shallowEqualRecords<T extends Record<string, unknown>>(
  a: T | null | undefined,
  b: T | null | undefined,
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i]
    if (!Object.prototype.hasOwnProperty.call(b, k) || !Object.is(a[k], b[k])) {
      return false
    }
  }
  return true
}
