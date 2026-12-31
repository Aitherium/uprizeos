import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  CoalescedAsyncCache,
  OfflineCooldownTracker,
  createLruMemoizer,
  createRafThrottler,
  getAdaptiveFrameBudgetMs,
  isPageHidden,
  resetPerfVisibilityState,
  scheduleVisibilityAwareInterval,
  setNativeVisibilityHidden,
  shallowEqualRecords,
  subscribePageVisibility,
} from '../src/lib/perf-budget'
import {
  ACTIVITY_VERBS,
  UPRIZE_BUSINESS_VERBS,
  buildActivityDeckSlots,
  computeOrbitCoords,
  findActivityVerbById,
} from '../src/lib/activity-rings'
import {
  getUnifiedQuotaSnapshot,
  ingestRateLimitHeaders,
  recordLocalModelUsage,
  resetQuotaTelemetry,
  subscribeQuotaTelemetry,
} from '../src/lib/quota-telemetry'
import { scrubSensitiveText } from '../src/lib/context-envelope'
import { collectEdgeTelemetry, resetEdgeTelemetryCache } from '../src/lib/edge-triage'
import { isLoopbackUrl } from '../src/lib/local-node-optin'
import {
  discoverModelsForEndpoint,
  rankModelsForTask,
  resetRouterState,
} from '../src/lib/model-router'
import {
  applyOsControlWithReadBack,
  readClientOsState,
  resetClientOsControlState,
} from '../src/lib/os-control'
import { agUiBus, type AgUiEvent } from '../src/components/uprize/ag-ui-bus'
import {
  formatMoney,
  getEdgeWorkerTelemetry,
  platformFetch,
  resetPlatformBridgeCaches,
} from '../src/components/uprize/platform-bridge'
import {
  fetchLocalTelemetry,
  resetNativeBridgeCache,
  subscribeNativeVisibility,
} from '../src/components/uprize/native-bridge'

class MemoryStorage {
  private map = new Map<string, string>()
  public getCalls = 0
  public setCalls = 0
  getItem(k: string) {
    this.getCalls++
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.setCalls++
    this.map.set(k, v)
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

test('scheduleVisibilityAwareInterval pauses when hidden, resumes cleanly, prevents overlap, and backs off errors', async () => {
  let now = 10_000
  let hidden = false
  const visHolder: { cb: ((h: boolean) => void) | null } = { cb: null }
  const timers = new Map<number, { cb: () => void; ms: number }>()
  let nextId = 1

  let runs = 0
  let shouldFail = false
  const handle = scheduleVisibilityAwareInterval(
    () => {
      runs++
      return !shouldFail
    },
    {
      intervalMs: 1000,
      hiddenMode: 'pause',
      immediate: true,
      backoffOnError: true,
      maxBackoffMs: 8000,
      minResumeGapMs: 500,
      now: () => now,
      isHidden: () => hidden,
      onVisibilityChange: (cb) => {
        visHolder.cb = cb
        return () => {
          visHolder.cb = null
        }
      },
      setTimeoutFn: (cb, ms) => {
        const id = nextId++
        timers.set(id, { cb, ms })
        return id as unknown as ReturnType<typeof setTimeout>
      },
      clearTimeoutFn: (id) => {
        timers.delete(id as unknown as number)
      },
    },
  )

  // Wait one microtask for immediate async tick to finish
  await Promise.resolve()
  assert.equal(runs, 1)
  assert.equal(timers.size, 1)
  const firstTimer = Array.from(timers.values())[0]
  assert.equal(firstTimer.ms, 1000)

  // Hide tab -> timer must cancel immediately
  hidden = true
  visHolder.cb?.(true)
  assert.equal(timers.size, 0)
  assert.equal(handle.stats().paused, true)

  // Advance clock past minResumeGapMs and unhide -> triggers immediate catch-up tick
  now += 2000
  hidden = false
  visHolder.cb?.(false)
  await Promise.resolve()
  assert.equal(runs, 2)
  assert.equal(timers.size, 1)

  // Simulate error -> exponential backoff doubles delay (1000 -> 2000 -> 4000)
  shouldFail = true
  const t2 = Array.from(timers.entries())[0]
  timers.delete(t2[0])
  t2[1].cb()
  await Promise.resolve()
  assert.equal(runs, 3)
  assert.equal(handle.stats().consecutiveErrors, 1)
  assert.equal(Array.from(timers.values())[0].ms, 2000)

  const t3 = Array.from(timers.entries())[0]
  timers.delete(t3[0])
  t3[1].cb()
  await Promise.resolve()
  assert.equal(handle.stats().consecutiveErrors, 2)
  assert.equal(Array.from(timers.values())[0].ms, 4000)

  // Recovery resets delay back to 1000ms
  shouldFail = false
  const t4 = Array.from(timers.entries())[0]
  timers.delete(t4[0])
  t4[1].cb()
  await Promise.resolve()
  assert.equal(handle.stats().consecutiveErrors, 0)
  assert.equal(Array.from(timers.values())[0].ms, 1000)

  handle.stop()
  assert.equal(timers.size, 0)
  assert.equal(visHolder.cb, null)
})

test('CoalescedAsyncCache deduplicates concurrent calls, caches TTL hits, applies exponential offline backoff, and invalidates', async () => {
  let now = 50_000
  let fetchCount = 0
  let offlineMode = false

  const cache = new CoalescedAsyncCache<{ ok: boolean; value: number }>({
    maxEntries: 3,
    defaultTtlMs: 2000,
    offlineBaseCooldownMs: 4000,
    offlineMaxCooldownMs: 16000,
    now: () => now,
  })

  const fetcher = async () => {
    fetchCount++
    await new Promise((r) => setTimeout(r, 5))
    return offlineMode ? { ok: false, value: -1 } : { ok: true, value: fetchCount }
  }

  // 5 concurrent callers -> exactly 1 underlying fetch
  const batch = await Promise.all([
    cache.run('pulse', fetcher, { isOffline: (v) => !v.ok }),
    cache.run('pulse', fetcher, { isOffline: (v) => !v.ok }),
    cache.run('pulse', fetcher, { isOffline: (v) => !v.ok }),
    cache.run('pulse', fetcher, { isOffline: (v) => !v.ok }),
    cache.run('pulse', fetcher, { isOffline: (v) => !v.ok }),
  ])
  assert.equal(fetchCount, 1)
  assert.equal(batch.every((r) => r.ok && r.value === 1), true)
  assert.equal(cache.getStats().deduped, 4)

  // Hit within TTL -> 0 additional fetches
  now += 1500
  const hit = await cache.run('pulse', fetcher, { isOffline: (v) => !v.ok })
  assert.equal(fetchCount, 1)
  assert.equal(hit.value, 1)
  assert.equal(cache.getStats().hits, 1)

  // Expire TTL and go offline -> enters 4s cooldown
  now += 1000
  offlineMode = true
  const fail1 = await cache.run('pulse', fetcher, { isOffline: (v) => !v.ok })
  assert.equal(fetchCount, 2)
  assert.equal(fail1.ok, false)
  assert.equal(cache.getCooldownRemainingMs('pulse'), 4000)

  // During 4s cooldown -> skipped immediately with 0 fetches
  now += 2000
  const skipped = await cache.run('pulse', fetcher, { isOffline: (v) => !v.ok })
  assert.equal(fetchCount, 2)
  assert.equal(skipped.ok, false)
  assert.equal(cache.getStats().cooldownSkips, 1)

  // After 4s cooldown expires and still offline -> escalates to 8s cooldown
  now += 2500
  await cache.run('pulse', fetcher, { isOffline: (v) => !v.ok })
  assert.equal(fetchCount, 3)
  assert.equal(cache.getCooldownRemainingMs('pulse'), 8000)

  // Force bypass recovers immediately and resets cooldown
  offlineMode = false
  const recovered = await cache.run('pulse', fetcher, { force: true, isOffline: (v) => !v.ok })
  assert.equal(recovered.ok, true)
  assert.equal(cache.getCooldownRemainingMs('pulse'), 0)

  // Prefix invalidation clears matching entries
  await cache.run('pulse/detail', async () => ({ ok: true, value: 99 }))
  cache.invalidate('pulse')
  assert.equal(cache.getStats().cacheSize, 0)
})

test('createRafThrottler coalesces bursts to 1 callback per frame with latest args & supports flush/cancel', () => {
  let queued: ((ts: number) => void) | null = null
  let frameId = 1
  const received: number[] = []

  const throttler = createRafThrottler(
    (v: number) => {
      received.push(v)
    },
    {
      minFrameMs: 16,
      requestFrame: (cb) => {
        queued = cb
        return frameId++
      },
      cancelFrame: () => {
        queued = null
      },
    },
  )

  throttler.schedule(1)
  throttler.schedule(2)
  throttler.schedule(3)
  assert.equal(throttler.pending(), true)
  assert.equal(received.length, 0)

  // Trigger animation frame -> only latest argument (3) is delivered once
  const cb1 = queued as unknown as ((ts: number) => void) | null
  queued = null
  cb1?.(100)
  assert.deepEqual(received, [3])

  // Burst inside minFrameMs (<16ms) defers to next frame
  throttler.schedule(4)
  const cb2 = queued as unknown as ((ts: number) => void) | null
  queued = null
  cb2?.(108)
  assert.deepEqual(received, [3])
  const cb3 = queued as unknown as ((ts: number) => void) | null
  queued = null
  cb3?.(120)
  assert.deepEqual(received, [3, 4])

  // Flush delivers immediately; cancel drops pending
  throttler.schedule(5)
  throttler.flush()
  assert.deepEqual(received, [3, 4, 5])
  throttler.schedule(6)
  throttler.cancel()
  assert.equal(throttler.pending(), false)
  assert.deepEqual(received, [3, 4, 5])
})

test('visibility bus, adaptive frame budget, LRU memoizer, and shallowEqualRecords behave deterministically', () => {
  resetPerfVisibilityState()
  const events: boolean[] = []
  const unsub = subscribePageVisibility((h) => events.push(h))
  assert.equal(isPageHidden(), false)
  assert.equal(getAdaptiveFrameBudgetMs({ idle: false, reducedMotion: false }), 1000 / 60)
  assert.equal(getAdaptiveFrameBudgetMs({ idle: true, reducedMotion: false }), 1000 / 30)
  assert.equal(getAdaptiveFrameBudgetMs({ reducedMotion: true }), Number.POSITIVE_INFINITY)

  setNativeVisibilityHidden(true)
  assert.equal(isPageHidden(), true)
  assert.equal(getAdaptiveFrameBudgetMs({ idle: false, reducedMotion: false }), Number.POSITIVE_INFINITY)
  assert.deepEqual(events, [true])

  setNativeVisibilityHidden(false)
  assert.equal(isPageHidden(), false)
  assert.deepEqual(events, [true, false])
  unsub()

  const lru = createLruMemoizer<string, number>(2)
  assert.equal(lru.getOrCompute('a', () => 1), 1)
  assert.equal(lru.getOrCompute('b', () => 2), 2)
  assert.equal(lru.get('a'), 1) // touch 'a' so 'b' becomes oldest
  assert.equal(lru.getOrCompute('c', () => 3), 3)
  assert.equal(lru.has('b'), false)
  assert.equal(lru.has('a'), true)
  assert.equal(lru.has('c'), true)

  assert.equal(shallowEqualRecords({ a: 1, b: 'x' }, { a: 1, b: 'x' }), true)
  assert.equal(shallowEqualRecords({ a: 1, b: 'x' }, { a: 1, b: 'y' }), false)
  assert.equal(shallowEqualRecords({ a: 1 }, { a: 1, b: 2 }), false)

  let tNow = 1000
  const cd = new OfflineCooldownTracker({ baseMs: 2000, maxMs: 10000, now: () => tNow })
  assert.equal(cd.recordFailure('ep'), 2000)
  assert.equal(cd.isCooling('ep'), true)
  assert.equal(cd.recordFailure('ep'), 4000)
  assert.equal(cd.recordFailure('ep'), 8000)
  assert.equal(cd.recordFailure('ep'), 10000)
  tNow += 10001
  assert.equal(cd.isCooling('ep'), false)
})

test('platformFetch deduplicates concurrent GETs, caches TTL hits, invalidates on POST, and backs off offline endpoints', async () => {
  const origWin = (globalThis as { window?: unknown }).window
  const origFetch = globalThis.fetch
  resetPlatformBridgeCaches()

  try {
    ;(globalThis as { window?: unknown }).window = {
      location: { protocol: 'http:', hostname: '127.0.0.1', port: '47940' },
    }
    let fetchCalls = 0
    let serverDown = false
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      fetchCalls++
      if (serverDown) throw new Error('ECONNREFUSED')
      await new Promise((r) => setTimeout(r, 5))
      return new Response(JSON.stringify({ ok: true, path: String(input), method: init?.method || 'GET', n: fetchCalls }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch

    // 4 concurrent GETs coalesce into 1 fetch
    const results = await Promise.all([
      platformFetch<{ ok: boolean; n: number }>('/api/platform-pulse'),
      platformFetch<{ ok: boolean; n: number }>('/api/platform-pulse'),
      platformFetch<{ ok: boolean; n: number }>('/api/platform-pulse'),
      platformFetch<{ ok: boolean; n: number }>('/api/platform-pulse'),
    ])
    assert.equal(fetchCalls, 1)
    assert.equal(results.every((r) => r.ok && r.data.n === 1), true)

    // Subsequent GET within TTL hits cache
    const cached = await platformFetch<{ ok: boolean; n: number }>('/api/platform-pulse')
    assert.equal(fetchCalls, 1)
    assert.equal(cached.data.n, 1)

    // POST mutation under /api/backends invalidates cached /api/backends GET
    await platformFetch('/api/backends')
    assert.equal(fetchCalls, 2)
    await platformFetch('/api/backends')
    assert.equal(fetchCalls, 2)
    await platformFetch('/api/backends/switch', { body: { routing_mode: 'local_only' } })
    assert.equal(fetchCalls, 3)
    await platformFetch('/api/backends')
    assert.equal(fetchCalls, 4)

    // Offline failure triggers cooldown so subsequent polls do 0 network calls
    serverDown = true
    const off1 = await platformFetch('/api/brain/status')
    assert.equal(off1.offline, true)
    assert.equal(fetchCalls, 5)
    const off2 = await platformFetch('/api/brain/status')
    assert.equal(off2.offline, true)
    assert.equal(fetchCalls, 5)

    // getEdgeWorkerTelemetry deduplicates concurrent probes
    serverDown = false
    const edgeCallsBefore = fetchCalls
    const [e1, e2, e3] = await Promise.all([
      getEdgeWorkerTelemetry(),
      getEdgeWorkerTelemetry(),
      getEdgeWorkerTelemetry(),
    ])
    assert.equal(fetchCalls - edgeCallsBefore, 1)
    assert.ok(e1 && e2 && e3)

    // Cached Intl.NumberFormat formatter stays accurate
    assert.ok(formatMoney(12500, 'USD').includes('12,500'))
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
    resetPlatformBridgeCaches()
  }
})

test('native-bridge fetchLocalTelemetry deduplicates, cools down offline, and syncs native visibility', async () => {
  const origWin = (globalThis as { window?: unknown }).window
  const origFetch = globalThis.fetch
  resetNativeBridgeCache()
  resetPerfVisibilityState()

  try {
    const winListeners = new Map<string, Set<(e: Event) => void>>()
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: '127.0.0.1', port: '47940' },
      addEventListener: (type: string, fn: (e: Event) => void) => {
        if (!winListeners.has(type)) winListeners.set(type, new Set())
        winListeners.get(type)!.add(fn)
      },
      removeEventListener: (type: string, fn: (e: Event) => void) => {
        winListeners.get(type)?.delete(fn)
      },
    }

    let calls = 0
    let fail = false
    globalThis.fetch = (async () => {
      calls++
      if (fail) throw new Error('offline')
      await new Promise((r) => setTimeout(r, 4))
      return new Response(JSON.stringify({ ok: true, drive: { up: true, state: 'ready' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch

    const [t1, t2, t3] = await Promise.all([
      fetchLocalTelemetry(),
      fetchLocalTelemetry(),
      fetchLocalTelemetry(),
    ])
    assert.equal(calls, 1)
    assert.equal(t1?.drive?.up, true)
    assert.equal(t2?.drive?.state, 'ready')
    assert.equal(t3?.ok, true)

    // Offline cooldown prevents repeated fetches
    resetNativeBridgeCache()
    fail = true
    assert.equal(await fetchLocalTelemetry(), null)
    assert.equal(calls, 2)
    assert.equal(await fetchLocalTelemetry(), null)
    assert.equal(calls, 2)

    // subscribeNativeVisibility syncs shared isPageHidden()
    let seenHidden: boolean | null = null
    const unsub = subscribeNativeVisibility((h) => {
      seenHidden = h
    })
    for (const fn of winListeners.get('uprize:visibility') || []) {
      fn({ detail: { hidden: true } } as unknown as Event)
    }
    assert.equal(seenHidden, true)
    assert.equal(isPageHidden(), true)
    for (const fn of winListeners.get('uprize:visibility') || []) {
      fn({ detail: { hidden: false } } as unknown as Event)
    }
    assert.equal(isPageHidden(), false)
    unsub()
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
    resetNativeBridgeCache()
    resetPerfVisibilityState()
  }
})

test('agUiBus stabilizes recent() snapshots, batches bursty emits per frame, and filters by type', () => {
  agUiBus.clear()
  let frameCb: ((ts: number) => void) | null = null
  const batches: Array<readonly AgUiEvent[]> = []
  const filtered: AgUiEvent[] = []

  const unsubBatch = agUiBus.subscribeBatched(
    (evs) => batches.push(evs),
    {
      requestFrame: (cb) => {
        frameCb = cb
        return 1
      },
      cancelFrame: () => {
        frameCb = null
      },
    },
  )
  const unsubFilt = agUiBus.subscribeFiltered(['RUN_ERROR'], (ev) => filtered.push(ev))

  agUiBus.emit({ type: 'RUN_STARTED', runId: 'r1', label: 'Start' })
  agUiBus.emit({ type: 'STATE_DELTA', runId: 'r1', label: 'Step 1' })
  agUiBus.emit({ type: 'RUN_ERROR', runId: 'r1', label: 'Boom' })

  assert.equal(filtered.length, 1)
  assert.equal(filtered[0].label, 'Boom')
  assert.equal(batches.length, 0)

  const snap1 = agUiBus.recent(10)
  const snap2 = agUiBus.recent(10)
  assert.equal(snap1, snap2, 'recent() must return referentially stable snapshot between emits')
  assert.equal(snap1.length, 3)

  ;(frameCb as unknown as ((ts: number) => void) | null)?.(16)
  assert.equal(batches.length, 1)
  assert.equal(batches[0].length, 3)

  unsubBatch()
  unsubFilt()
  agUiBus.clear()
})

test('model-router discovery & edge-triage probes deduplicate, cache TTL, and back off dead endpoints', async () => {
  resetRouterState()
  resetEdgeTelemetryCache()

  let modelCalls = 0
  const okModelFetch: typeof fetch = async () => {
    modelCalls++
    await new Promise((r) => setTimeout(r, 4))
    return new Response(
      JSON.stringify({ data: [{ id: 'aithercore-14b-omni' }, { id: 'bonsai2-4b' }, { id: 'claude-3-opus' }] }),
      { status: 200 },
    )
  }

  const [m1, m2, m3] = await Promise.all([
    discoverModelsForEndpoint('http://127.0.0.1:10000', { fetchImpl: okModelFetch }),
    discoverModelsForEndpoint('http://127.0.0.1:10000', { fetchImpl: okModelFetch }),
    discoverModelsForEndpoint('http://127.0.0.1:10000', { fetchImpl: okModelFetch }),
  ])
  assert.equal(modelCalls, 1)
  assert.deepEqual(m1, ['aithercore-14b-omni', 'bonsai2-4b'])
  assert.deepEqual(m2, m1)
  assert.deepEqual(m3, m1)
  assert.deepEqual(rankModelsForTask(m1, 'quick_control'), ['bonsai2-4b', 'aithercore-14b-omni'])

  // Dead model endpoint cools down instead of hammering
  let deadModelCalls = 0
  const deadModelFetch: typeof fetch = async () => {
    deadModelCalls++
    throw new Error('ECONNREFUSED')
  }
  assert.deepEqual(await discoverModelsForEndpoint('http://127.0.0.1:10000', { fetchImpl: deadModelFetch }), [])
  assert.deepEqual(await discoverModelsForEndpoint('http://127.0.0.1:10000', { fetchImpl: deadModelFetch }), [])
  assert.equal(deadModelCalls, 1)

  // collectEdgeTelemetry caches healthy + cools down dead workers individually
  const edgeUrlCounts = new Map<string, number>()
  const edgeMock: typeof fetch = async (input) => {
    const u = String(input)
    edgeUrlCounts.set(u, (edgeUrlCounts.get(u) || 0) + 1)
    if (u.includes('swarm100k')) {
      return new Response(JSON.stringify({ ok: true, wasm_bytes: 28672 }), {
        status: 200,
        headers: { 'cf-ray': 'xyz-SJC' },
      })
    }
    return new Response(JSON.stringify({ ok: false }), { status: 503 })
  }
  const [tA, tB] = await Promise.all([
    collectEdgeTelemetry({ fetchImpl: edgeMock, env: {} }),
    collectEdgeTelemetry({ fetchImpl: edgeMock, env: {} }),
  ])
  const tC = await collectEdgeTelemetry({ fetchImpl: edgeMock, env: {} })
  assert.equal(tA.edge_workers.length, 4)
  assert.equal(tB.edge_workers.find((w) => w.id === 'awzeal-swarm100k')?.online, true)
  assert.equal(tC.edge_workers.find((w) => w.id === 'fairies-space')?.online, false)
  for (const count of edgeUrlCounts.values()) {
    assert.equal(count, 1, 'Each edge worker URL must be probed once across concurrent + TTL/cooldown polls')
  }
})

test('quota-telemetry, activity-rings, context-envelope, local-node-optin, and os-control fast-paths preserve full behavior', async () => {
  // 1. quota-telemetry avoids redundant storage writes on no-op header ingests
  const origWin = (globalThis as { window?: unknown }).window
  const storage = new MemoryStorage()
  try {
    ;(globalThis as { window?: unknown }).window = { localStorage: storage }
    resetQuotaTelemetry()
    const writesAfterReset = storage.setCalls
    const notified: number[] = []
    const unsub = subscribeQuotaTelemetry((s) => notified.push(s.local.requests))

    ingestRateLimitHeaders({})
    assert.equal(storage.setCalls, writesAfterReset, 'No-op headers must not trigger synchronous localStorage.setItem')

    recordLocalModelUsage({ tokensEst: 100, latencyMs: 50, costUsd: 0, sovereign: true })
    assert.equal(storage.setCalls, writesAfterReset + 1)
    assert.equal(getUnifiedQuotaSnapshot().local.requests, 1)
    assert.deepEqual(notified, [1])
    unsub()
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }

  // 2. activity-rings memoized orbit coords & O(1) lookup & task partitioning
  const c1 = computeOrbitCoords(7, 56, 27.5, 33)
  const c2 = computeOrbitCoords(7, 56, 27.5, 33)
  assert.equal(c1, c2)
  assert.equal(c1.length, 7)
  assert.equal(findActivityVerbById('hydra10', UPRIZE_BUSINESS_VERBS)?.label, 'Hydra 10')
  assert.equal(findActivityVerbById('create', ACTIVITY_VERBS)?.label, 'Create')
  const slots = buildActivityDeckSlots({
    verb: ACTIVITY_VERBS[0],
    ringNodes: ACTIVITY_VERBS[0].children,
    tasks: [
      { id: 't1', title: 'Other task', verb: 'create', done: false, createdAt: 1 },
      { id: 't2', title: 'Shop task', verb: 'shop', done: false, createdAt: 2 },
    ],
    deckMode: 'tasks',
    depth: 0,
  })
  assert.equal(slots[0].nodeId, 't2')
  assert.equal(slots[1].nodeId, 't1')

  // 3. context-envelope fast-path scrubber preserves 100% redaction including short kv_secret_unclosed
  assert.equal(scrubSensitiveText("secret='x").redacted, true)
  assert.equal(scrubSensitiveText('clean desktop label').redacted, false)
  assert.equal(scrubSensitiveText('AKIA1234567890ABCDEF').text, '[REDACTED:AWS_KEY]')
  assert.equal(scrubSensitiveText('github_pat_1234567890abcdefghijkl').text, '[REDACTED:GITHUB_TOKEN]')
  assert.equal(scrubSensitiveText('xoxb-1234567890').text, '[REDACTED:SLACK_TOKEN]')

  // 4. local-node-optin fast URL guard
  assert.equal(isLoopbackUrl('https://fairies.space/api/health'), false)
  assert.equal(isLoopbackUrl('http://127.0.0.1:47940/api/health'), true)
  assert.equal(isLoopbackUrl('http://localhost:3000'), true)

  // 5. os-control host cooldown skips repeated dead-daemon timeouts in fallback mode, while strictHostOnly always probes
  const osStore = new MemoryStorage()
  resetClientOsControlState({ storage: osStore })
  let hostProbes = 0
  const deadHostFetch: typeof fetch = async () => {
    hostProbes++
    throw new Error('ECONNREFUSED')
  }
  const r1 = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 55 } },
    { optInOverride: true, fetchImpl: deadHostFetch, storage: osStore },
  )
  assert.equal(r1.ok, true)
  assert.equal(r1.via, 'client-store')
  assert.equal(hostProbes, 1)

  const r2 = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 60 } },
    { optInOverride: true, fetchImpl: deadHostFetch, storage: osStore },
  )
  assert.equal(r2.ok, true)
  assert.equal(r2.via, 'client-store')
  assert.equal(hostProbes, 1, 'Second fallback control during cooldown must skip doomed dead-host probe')
  assert.equal(readClientOsState({ storage: osStore }).audio_volume, 60)

  const strict = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 65 } },
    { optInOverride: true, strictHostOnly: true, fetchImpl: deadHostFetch, storage: osStore },
  )
  assert.equal(strict.ok, false)
  assert.equal(hostProbes, 2, 'strictHostOnly must always actively probe the host')
})

test('next.config.ts enables lucide-react optimizePackageImports and preserves static export settings', () => {
  const cfgPath = path.resolve(process.cwd(), 'next.config.ts')
  const src = fs.readFileSync(cfgPath, 'utf8')
  assert.ok(src.includes("optimizePackageImports: ['lucide-react']"))
  assert.ok(src.includes('poweredByHeader: false'))
  assert.ok(src.includes('compress: true'))
  assert.ok(src.includes('productionBrowserSourceMaps: false'))
  assert.ok(src.includes("output: isStaticExport ? 'export' : 'standalone'"))
  assert.ok(src.includes('images: { unoptimized: true }'))
})
