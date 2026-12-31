import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  LEGACY_COMPLETED_KEY,
  LEGACY_PROGRESS_KEY,
  ONBOARDING_STATE_SCHEMA,
  ONBOARDING_STATE_STORAGE_KEY,
  createDefaultOnboardingState,
  getFirstUnansweredStepIndex,
  hydrateOnboardingStateFromBridge,
  isAnyOnboardingDone,
  isStepCompleted,
  mergeOnboardingStates,
  normalizeOnboardingState,
  normalizeOnboardingTier,
  readLocalOnboardingState,
  recordServerOobeConfigured,
  resetLocalOnboardingState,
  syncOnboardingStateToBridge,
  writeLocalOnboardingState,
  type NativeOnboardingBridge,
  type OnboardingStateV1,
} from '@/lib/onboarding-sync'
import {
  UprizeOnboardingModal,
  isOnboardingCompleted,
  markOnboardingCompleted,
  resetOnboardingCompleted,
} from '@/components/uprize/uprize-onboarding'
import { ServerOobeModal } from '@/components/uprize/server-oobe-modal'

const ROOT = process.cwd()

function readOwned(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

function withMockWindow<T>(
  fn: (ctx: {
    store: Map<string, string>
    setBridge: (b: NativeOnboardingBridge | undefined) => void
  }) => Promise<T> | T,
): Promise<T> | T {
  const store = new Map<string, string>()
  const storage = {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null
    },
    key(idx: number) {
      return Array.from(store.keys())[idx] ?? null
    },
    removeItem(k: string) {
      store.delete(k)
    },
    setItem(k: string, v: string) {
      store.set(k, String(v))
    },
  }
  const winObj: Record<string, unknown> = { localStorage: storage }
  const prevWin = (globalThis as Record<string, unknown>).window
  ;(globalThis as Record<string, unknown>).window = winObj

  const setBridge = (b: NativeOnboardingBridge | undefined) => {
    if (b) {
      winObj.__aitherOnboardingBridge = b
    } else {
      delete winObj.__aitherOnboardingBridge
    }
  }

  const restore = () => {
    if (prevWin === undefined) {
      delete (globalThis as Record<string, unknown>).window
    } else {
      ;(globalThis as Record<string, unknown>).window = prevWin
    }
  }

  try {
    const out = fn({ store, setBridge })
    if (out && typeof (out as Promise<T>).then === 'function') {
      return (out as Promise<T>).finally(restore)
    }
    restore()
    return out
  } catch (err) {
    restore()
    throw err
  }
}

test('normalizeOnboardingTier maps aliases across all 4 OS tiers cleanly', () => {
  assert.equal(normalizeOnboardingTier('hearth'), 'hearth')
  assert.equal(normalizeOnboardingTier('HomeOS'), 'hearth')
  assert.equal(normalizeOnboardingTier('seed'), 'hearth')
  assert.equal(normalizeOnboardingTier('aitheros'), 'aitheros')
  assert.equal(normalizeOnboardingTier('pro'), 'aitheros')
  assert.equal(normalizeOnboardingTier('uprizeos'), 'uprizeos')
  assert.equal(normalizeOnboardingTier('upriseos'), 'uprizeos')
  assert.equal(normalizeOnboardingTier('business'), 'uprizeos')
  assert.equal(normalizeOnboardingTier('server'), 'uprizeos')
  assert.equal(normalizeOnboardingTier('fairies'), 'fairies')
  assert.equal(normalizeOnboardingTier('hpc'), 'fairies')
  assert.equal(normalizeOnboardingTier('unknown'), 'hearth')
})

test('mergeOnboardingStates deduplicates steps, honors completed over skipped, and keeps server_configured sticky', () => {
  const base = normalizeOnboardingState({
    completed_steps: ['welcome', 'os_tier', 'welcome'],
    preferred_tier: 'homeos',
    skipped: true,
    server_configured: false,
  })
  assert.equal(base.schema, ONBOARDING_STATE_SCHEMA)
  assert.deepEqual(base.completed_steps, ['welcome', 'os_tier'])
  assert.equal(base.preferred_tier, 'hearth')
  assert.equal(base.skipped, true)

  const merged = mergeOnboardingStates(base, {
    completed_steps: ['os_tier', 'server_org_domain', 'launch'],
    preferred_tier: 'uprizeos',
    completed_at: '2026-12-31T04:00:00Z',
    server_configured: true,
    server_domain: 'acme.local',
    source: 'server-oobe',
  })
  assert.deepEqual(merged.completed_steps, ['welcome', 'os_tier', 'server_org_domain', 'launch'])
  assert.equal(merged.preferred_tier, 'uprizeos')
  assert.equal(merged.completed_at, '2026-12-31T04:00:00Z')
  assert.equal(merged.skipped, false)
  assert.equal(merged.server_configured, true)
  assert.equal(merged.server_domain, 'acme.local')

  // Later partial patch must not unset server_configured
  const later = mergeOnboardingStates(merged, {
    completed_steps: ['ai_voice'],
    server_configured: false,
  })
  assert.equal(later.server_configured, true)
  assert.equal(later.server_domain, 'acme.local')
  assert.equal(isAnyOnboardingDone(later), true)
  assert.equal(isStepCompleted('server_org_domain', later), true)
  assert.equal(getFirstUnansweredStepIndex(['welcome', 'os_tier', 'cloud', 'launch'], later), 2)
})

test('localStorage persistence migrates legacy keys, mirrors back, and resets cleanly', () => {
  withMockWindow(({ store }) => {
    // Seed legacy keys from prior versions
    store.set(LEGACY_COMPLETED_KEY, '1')
    store.set(LEGACY_PROGRESS_KEY, JSON.stringify(['welcome', 'os_tier']))

    const migrated = readLocalOnboardingState('hearth')
    assert.deepEqual(migrated.completed_steps, ['welcome', 'os_tier'])
    assert.equal(isAnyOnboardingDone(migrated), true)
    assert.equal(isOnboardingCompleted(), true)

    // Reset clears both unified and legacy keys
    resetLocalOnboardingState()
    assert.equal(store.has(ONBOARDING_STATE_STORAGE_KEY), false)
    assert.equal(store.has(LEGACY_COMPLETED_KEY), false)
    assert.equal(store.has(LEGACY_PROGRESS_KEY), false)
    assert.equal(isOnboardingCompleted(), false)

    // Writing unified state mirrors legacy keys for backward compatibility
    writeLocalOnboardingState({
      completed_steps: ['welcome'],
      preferred_tier: 'aitheros',
    })
    assert.ok(store.has(ONBOARDING_STATE_STORAGE_KEY))
    assert.equal(store.get(LEGACY_PROGRESS_KEY), JSON.stringify(['welcome']))
    assert.equal(store.has(LEGACY_COMPLETED_KEY), false)

    markOnboardingCompleted()
    assert.equal(store.get(LEGACY_COMPLETED_KEY), '1')
    assert.equal(isOnboardingCompleted(), true)

    resetOnboardingCompleted()
    assert.equal(isOnboardingCompleted(), false)
  })
})

test('cross-tier native bridge hydrates awnix-oobe steps and syncs Server OOBE completion back', async () => {
  await withMockWindow(async ({ store, setBridge }) => {
    let bridgeState: OnboardingStateV1 = {
      ...createDefaultOnboardingState('uprizeos'),
      completed_steps: ['welcome', 'os_tier', 'account'],
      preferred_tier: 'uprizeos',
      source: 'awnix-oobe',
    }
    let writeCount = 0

    setBridge({
      async readOnboardingState() {
        return bridgeState
      },
      async writeOnboardingState(patch) {
        writeCount += 1
        bridgeState = mergeOnboardingStates(bridgeState, patch)
        return bridgeState
      },
    })

    // 1. Hydrate from native awnix-oobe state
    const hydrated = await hydrateOnboardingStateFromBridge('hearth')
    assert.equal(hydrated.preferred_tier, 'uprizeos')
    assert.deepEqual(hydrated.completed_steps, ['welcome', 'os_tier', 'account'])
    assert.equal(getFirstUnansweredStepIndex(['welcome', 'os_tier', 'account', 'launch'], hydrated), 3)

    // 2. Sync an intermediate step from web onboarding
    const mid = await syncOnboardingStateToBridge({ completed_steps: ['cloud'] }, 'uprizeos')
    assert.deepEqual(mid.completed_steps, ['welcome', 'os_tier', 'account', 'cloud'])
    assert.equal(writeCount, 1)

    // 3. Complete Server OOBE -> marks server_configured & completes onboarding across all tiers
    const done = await recordServerOobeConfigured({
      internalDomain: 'corp.local',
      completedSteps: ['server_org_domain', 'server_local_admin', 'server_blueprint', 'server_uplink'],
      preferredTier: 'uprizeos',
    })
    assert.equal(writeCount, 2)
    assert.equal(done.server_configured, true)
    assert.equal(done.server_domain, 'corp.local')
    assert.equal(done.skipped, false)
    assert.ok(done.completed_at)
    assert.ok(done.completed_steps.includes('welcome'))
    assert.ok(done.completed_steps.includes('server_uplink'))
    assert.equal(bridgeState.server_configured, true)
    assert.equal(store.get(LEGACY_COMPLETED_KEY), '1')
    assert.equal(isOnboardingCompleted(), true)
  })
})

test('HTTP fetchBridgeJson uses /api/onboarding-state on 127.0.0.1:47940 and stays silent on static hosts', async () => {
  await withMockWindow(async ({ store }) => {
    const win = (globalThis as Record<string, unknown>).window as Record<string, unknown>
    const calls: Array<{ url: string; method: string; body?: string }> = []
    let serverState: OnboardingStateV1 = {
      ...createDefaultOnboardingState('uprizeos'),
      completed_steps: ['welcome', 'os_tier'],
      preferred_tier: 'uprizeos',
      server_domain: 'corp.local',
      source: 'awnix-oobe',
    }

    const prevFetch = globalThis.fetch
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      const method = (init?.method || 'GET').toUpperCase()
      const bodyStr = typeof init?.body === 'string' ? init.body : undefined
      calls.push({ url, method, body: bodyStr })
      if (method === 'POST' && bodyStr) {
        serverState = mergeOnboardingStates(serverState, JSON.parse(bodyStr) as Partial<OnboardingStateV1>)
      }
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, state: serverState }
        },
      } as unknown as Response
    }) as typeof fetch

    try {
      // 1. Static host (public site) must NEVER emit fetch calls
      win.location = { hostname: 'homeos.aitherium.com', port: '' }
      await hydrateOnboardingStateFromBridge('hearth')
      assert.equal(calls.length, 0)

      // 2. Local awnix-uprize-desktop host (:47940) uses /api/onboarding-state for GET & POST
      win.location = { hostname: '127.0.0.1', port: '47940' }
      const hydrated = await hydrateOnboardingStateFromBridge('hearth')
      assert.equal(calls.length, 1)
      assert.equal(calls[0].method, 'GET')
      assert.equal(calls[0].url, '/api/onboarding-state')
      assert.deepEqual(hydrated.completed_steps, ['welcome', 'os_tier'])
      assert.equal(hydrated.server_domain, 'corp.local')

      const synced = await syncOnboardingStateToBridge(
        { completed_steps: ['step_biz_brief'], server_configured: true, source: 'uprize-onboarding' },
        'uprizeos',
      )
      assert.equal(calls.length, 2)
      assert.equal(calls[1].method, 'POST')
      assert.equal(calls[1].url, '/api/onboarding-state')
      assert.deepEqual(synced.completed_steps, ['welcome', 'os_tier', 'step_biz_brief'])
      assert.equal(synced.server_configured, true)
      assert.ok(store.has(ONBOARDING_STATE_STORAGE_KEY))
    } finally {
      globalThis.fetch = prevFetch
    }
  })
})

test('UprizeOnboardingModal and ServerOobeModal SSR render cleanly and wire onboarding-sync with zero legacy regressions', () => {
  const welcomeHtml = renderToStaticMarkup(
    React.createElement(UprizeOnboardingModal, {
      open: true,
      activeOsTier: 'hearth',
      accentHex: '#F5A642',
      onClose: () => {},
      onTryGenerateApp: () => {},
      onTryOpenTerminal: () => {},
      onTryOpenEarth: () => {},
      onTryOpenAgents: () => {},
      onTryVoice: () => {},
      onTryOpenRadial: () => {},
    }),
  )
  assert.ok(welcomeHtml.includes('data-onboarding-step="1"'))
  assert.ok(welcomeHtml.includes('data-onboarding-continue="true"'))
  assert.ok(welcomeHtml.includes('data-onboarding-skip="true"'))

  const serverHtml = renderToStaticMarkup(
    React.createElement(ServerOobeModal, {
      open: true,
      onCompleted: () => {},
      onClose: () => {},
    }),
  )
  assert.ok(serverHtml.includes('data-server-oobe-step="1"'))
  assert.ok(serverHtml.includes('role="dialog"'))
  assert.ok(serverHtml.includes('aria-modal="true"'))

  const files = [
    'src/lib/onboarding-sync.ts',
    'src/components/uprize/uprize-onboarding.tsx',
    'src/components/uprize/server-oobe-modal.tsx',
  ]
  const badBrand = new RegExp('\\b' + 'ae' + 'ther' + '\\b', 'i')
  for (const rel of files) {
    const raw = fs.readFileSync(path.join(ROOT, rel))
    assert.equal(raw.includes(Buffer.from('\r\n')), false, `CRLF found in ${rel}`)
    const txt = raw.toString('utf8')
    assert.equal(badBrand.test(txt), false, `Forbidden brand typo found in ${rel}`)
  }

  const syncSrc = readOwned('src/lib/onboarding-sync.ts')
  const uprizeSrc = readOwned('src/components/uprize/uprize-onboarding.tsx')
  const serverSrc = readOwned('src/components/uprize/server-oobe-modal.tsx')
  assert.ok(syncSrc.includes("'/api/onboarding-state'"), 'fetchBridgeJson must target /api/onboarding-state')
  assert.equal(syncSrc.includes("'/api/onboarding/state'"), false, 'legacy /api/onboarding/state mismatch must not remain')
  assert.ok(uprizeSrc.includes('onboarding-sync'))
  assert.ok(uprizeSrc.includes('markStep(currentStep.id)'), 'Continue button must persist current step progress')
  assert.ok(uprizeSrc.includes("finishAndClose(tab === 'tour' && stepIdx < introSteps.length - 1)"), 'early close/backdrop must mark skipped, not all steps done')
  assert.ok(serverSrc.includes('onboarding-sync'))
  assert.ok(serverSrc.includes('recordServerOobeConfigured'))
  assert.ok(serverSrc.includes("cur === 'acme.internal'"), 'server_domain hydration must replace default placeholder')
  assert.equal(serverSrc.includes('backdrop-blur-xl'), false, 'server-oobe-modal should cap blur at backdrop-blur-md')
})
