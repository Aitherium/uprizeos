import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  A30_SPECIALISTS,
  OPENCOPILOT_LANES,
  SOVEREIGN_TIER_MATRIX,
  SOVEREIGN_TIER_ORDER,
  SOVEREIGN_TRINITY_ORIGINS,
  SOVEREIGN_TRINITY_PILLARS,
  askAitherSearchOrA30,
  canProbeLocalTrinity,
  dispatchOpenCopilotTask,
  fetchSovereignTrinityStatus,
  filterEcosystemAppsForTier,
  getA30SpecialistMeta,
  getInitialSovereignTrinitySnapshot,
  getOpenAwQuickLaunchApps,
  getTierCapabilities,
  inferA30Specialist,
  isBasicWindowAllowedInTier,
  normalizeSovereignTier,
  readDocumentSovereignTier,
  readDocumentSovereignTierOrNull,
  resetSovereignTrinityCache,
  useResolvedSovereignTier,
} from '@/lib/sovereign-trinity'
import { CANONICAL_ECOSYSTEM_APPS } from '@/lib/ecosystem-apps'
import {
  fetchOpenawWorkspaceSummary,
  resetOpenawWorkspaceSummaryCache,
} from '@/components/uprize/openaw-cloud-bridge'
import { HomeOsOpenAwSurface } from '@/components/uprize/homeos-openaw-surface'
import {
  UprizeBasicWindowHost,
  type BasicOsWindow,
  type BasicWindowHostProps,
} from '@/components/uprize/uprize-basic-windows'

const REPO_ROOT = process.cwd()

function readOwned(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8')
}

function mkWin(
  id: BasicOsWindow['id'],
  title: string,
  ownerTier?: BasicOsWindow['ownerTier'],
): BasicOsWindow {
  return {
    id,
    ownerTier,
    title,
    minimized: false,
    maximized: false,
    x: 32,
    y: 52,
    w: 840,
    h: 560,
    z: 10,
  }
}

function makeHostProps(
  windows: BasicOsWindow[],
  activeTier?: BasicWindowHostProps['activeTier'],
): BasicWindowHostProps {
  return {
    windows,
    focusedId: windows[0]?.id ?? null,
    swept: false,
    accentHex: '#38bdf8',
    activeTier,
    shellMode: 'workspace',
    density: 524288,
    sceneId: 0,
    ttsEnabled: false,
    onFocus: () => {},
    onMove: () => {},
    onResize: () => {},
    onToggleMaximize: () => {},
    onMinimize: () => {},
    onClose: () => {},
    onCustomize: () => {},
    onUndoCustom: () => {},
    onToggleNative: () => {},
    onRunCommand: () => {},
    onGenerateFromText: () => {},
    onChangeShellMode: () => {},
    onChangeDensity: () => {},
    onChangeScene: () => {},
    onToggleTts: () => {},
  }
}

function withMockWindow(
  loc: { protocol: string; hostname: string; port?: string; href: string },
  fn: () => Promise<void> | void,
): Promise<void> {
  const g = globalThis as { window?: unknown }
  const origWin = g.window
  const storage = new Map<string, string>()
  g.window = {
    location: {
      protocol: loc.protocol,
      hostname: loc.hostname,
      port: loc.port ?? '',
      href: loc.href,
      origin: `${loc.protocol}//${loc.hostname}${loc.port ? `:${loc.port}` : ''}`,
      search: '',
      hash: '',
    },
    self: {},
    top: {},
    localStorage: {
      getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
      setItem: (k: string, v: string) => {
        storage.set(k, String(v))
      },
      removeItem: (k: string) => {
        storage.delete(k)
      },
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  ;(g.window as { self: unknown; top: unknown }).self = g.window
  ;(g.window as { self: unknown; top: unknown }).top = g.window
  return Promise.resolve(fn()).finally(() => {
    g.window = origWin
  })
}

test('Canonical 4-Tier OS Capability Ladder enforces strict progressive unlock from HomeOS to Fairies', () => {
  assert.deepEqual(SOVEREIGN_TIER_ORDER, ['hearth', 'aitheros', 'uprizeos', 'fairies'])

  // Alias normalization
  assert.equal(normalizeSovereignTier('homeos'), 'hearth')
  assert.equal(normalizeSovereignTier('hearth'), 'hearth')
  assert.equal(normalizeSovereignTier('aitheros'), 'aitheros')
  assert.equal(normalizeSovereignTier('uprize'), 'uprizeos')
  assert.equal(normalizeSovereignTier('uprizeos'), 'uprizeos')
  assert.equal(normalizeSovereignTier('fairies'), 'fairies')
  assert.equal(normalizeSovereignTier('supercomputer'), 'fairies')
  assert.equal(normalizeSovereignTier('unknown', 'aitheros'), 'aitheros')

  // Tier 1 · HomeOS: Hearth (openaw.org) + AitherSearch ONLY
  const t1 = getTierCapabilities('homeos')
  assert.equal(t1.id, 'hearth')
  assert.equal(t1.rank, 1)
  assert.equal(t1.hearth, true)
  assert.equal(t1.aitherSearch, true)
  assert.equal(t1.openCopilot, false)
  assert.equal(t1.hydraBusiness, false)
  assert.equal(t1.a30Specialists, false)
  assert.equal(t1.fairiesHpc, false)
  assert.equal(t1.allUnlocked, false)
  assert.deepEqual(t1.enabledPillars, ['openaw'])
  assert.deepEqual(t1.enabledEngines, ['aither_local', 'openaw'])
  assert.equal(t1.nextTier, 'aitheros')
  assert.equal(isBasicWindowAllowedInTier('browser', 'hearth'), true)
  assert.equal(isBasicWindowAllowedInTier('files', 'hearth'), true)
  assert.equal(isBasicWindowAllowedInTier('openaw', 'hearth'), true)
  assert.equal(isBasicWindowAllowedInTier('terminal', 'hearth'), false)
  assert.equal(isBasicWindowAllowedInTier('occupysaas', 'hearth'), false)
  assert.equal(isBasicWindowAllowedInTier('workos', 'hearth'), false)
  assert.equal(isBasicWindowAllowedInTier('platform_command', 'hearth'), false)

  // Tier 2 · AitherOS: HomeOS + openCopilot.dev (NO Hydra Business, NO a30 5-specialists, NO Fairies HPC)
  const t2 = getTierCapabilities('aitheros')
  assert.equal(t2.id, 'aitheros')
  assert.equal(t2.rank, 2)
  assert.equal(t2.hearth, true)
  assert.equal(t2.aitherSearch, true)
  assert.equal(t2.openCopilot, true)
  assert.equal(t2.hydraBusiness, false)
  assert.equal(t2.a30Specialists, false)
  assert.equal(t2.fairiesHpc, false)
  assert.equal(t2.allUnlocked, false)
  assert.deepEqual(t2.enabledPillars, ['openaw', 'opencopilot'])
  assert.deepEqual(t2.enabledEngines, ['aither_local', 'openaw', 'opencopilot'])
  assert.equal(t2.nextTier, 'uprizeos')
  assert.equal(isBasicWindowAllowedInTier('terminal', 'aitheros'), true)
  assert.equal(isBasicWindowAllowedInTier('connect_workspace', 'aitheros'), true)
  assert.equal(isBasicWindowAllowedInTier('occupysaas', 'aitheros'), false)
  assert.equal(isBasicWindowAllowedInTier('workos', 'aitheros'), false)
  assert.equal(isBasicWindowAllowedInTier('platform_command', 'aitheros'), false)

  // Tier 3 · UprizeOS: AitherOS + Hydra Business Suite + a30.sh 5-Specialists (NO Fairies HPC)
  const t3 = getTierCapabilities('uprize')
  assert.equal(t3.id, 'uprizeos')
  assert.equal(t3.rank, 3)
  assert.equal(t3.hearth, true)
  assert.equal(t3.aitherSearch, true)
  assert.equal(t3.openCopilot, true)
  assert.equal(t3.hydraBusiness, true)
  assert.equal(t3.a30Specialists, true)
  assert.equal(t3.fairiesHpc, false)
  assert.equal(t3.allUnlocked, false)
  assert.deepEqual(t3.enabledPillars, ['openaw', 'opencopilot', 'a30'])
  assert.deepEqual(t3.enabledEngines, ['aither_local', 'openaw', 'opencopilot', 'a30'])
  assert.equal(t3.nextTier, 'fairies')
  assert.equal(isBasicWindowAllowedInTier('occupysaas', 'uprizeos'), true)
  assert.equal(isBasicWindowAllowedInTier('workos', 'uprizeos'), true)
  assert.equal(isBasicWindowAllowedInTier('a2a_studio', 'uprizeos'), true)
  assert.equal(isBasicWindowAllowedInTier('platform_command', 'uprizeos'), false)

  // Tier 4 · Fairies: ALL UNLOCKED
  const t4 = getTierCapabilities('fairies')
  assert.equal(t4.id, 'fairies')
  assert.equal(t4.rank, 4)
  assert.equal(t4.hearth, true)
  assert.equal(t4.aitherSearch, true)
  assert.equal(t4.openCopilot, true)
  assert.equal(t4.hydraBusiness, true)
  assert.equal(t4.a30Specialists, true)
  assert.equal(t4.fairiesHpc, true)
  assert.equal(t4.allUnlocked, true)
  assert.equal(t4.nextTier, null)
  assert.equal(isBasicWindowAllowedInTier('platform_command', 'fairies'), true)
  assert.equal(isBasicWindowAllowedInTier('custom_hpc_panel', 'fairies'), true)

  // Matrix integrity
  for (const id of SOVEREIGN_TIER_ORDER) {
    assert.equal(SOVEREIGN_TIER_MATRIX[id].id, id)
  }

  // Ecosystem app tier filtering keeps HomeOS personal & unlocks everything in Fairies
  const hearthApps = filterEcosystemAppsForTier(CANONICAL_ECOSYSTEM_APPS, 'hearth')
  const hearthSlugs = new Set(hearthApps.map((a) => a.slug))
  assert.ok(hearthSlugs.has('aitherone'))
  assert.ok(hearthSlugs.has('aithernexus'))
  assert.equal(hearthSlugs.has('salescompel'), false)
  assert.equal(hearthSlugs.has('zeroauthy'), false)
  assert.equal(hearthSlugs.has('awsh'), false)
  assert.equal(hearthSlugs.has('business-desk'), false)

  const fairiesApps = filterEcosystemAppsForTier(CANONICAL_ECOSYSTEM_APPS, 'fairies')
  assert.equal(fairiesApps.length, CANONICAL_ECOSYSTEM_APPS.length)

  const quickHearth = getOpenAwQuickLaunchApps('hearth', 4)
  assert.equal(quickHearth.length, 4)
  assert.equal(quickHearth[0].slug, 'aitherone')
})

test('Sovereign Trinity specialists (Plutus, Themis, Lyra, Hera, Vera) and openCopilot lanes route deterministically', () => {
  assert.deepEqual(
    A30_SPECIALISTS.map((s) => s.id),
    ['plutus', 'themis', 'lyra', 'hera', 'vera'],
  )
  assert.deepEqual(
    OPENCOPILOT_LANES.map((l) => l.id),
    ['sovereign', 'balanced', 'byok-starter', 'pr-verify', 'max'],
  )
  assert.deepEqual(
    SOVEREIGN_TRINITY_PILLARS.map((p) => p.id),
    ['openaw', 'opencopilot', 'a30'],
  )
  assert.equal(SOVEREIGN_TRINITY_ORIGINS.openaw, 'https://www.openaw.org')
  assert.equal(SOVEREIGN_TRINITY_ORIGINS.opencopilot, 'https://opencopilot.dev')
  assert.equal(SOVEREIGN_TRINITY_ORIGINS.a30, 'https://a30.sh')

  assert.equal(inferA30Specialist('Compare 24-month workstation TCO and unit economics'), 'plutus')
  assert.equal(inferA30Specialist('Summarize SOC2 Type II compliance and RBAC audit controls'), 'themis')
  assert.equal(inferA30Specialist('What breaking open-source AI releases shipped today?'), 'hera')
  assert.equal(inferA30Specialist('Draft an architecture RFC and markdown changelog spec'), 'vera')
  assert.equal(inferA30Specialist('Explain retrieval-augmented knowledge graph synthesis'), 'lyra')
  assert.equal(getA30SpecialistMeta('plutus').name, 'Plutus')
  assert.equal(getA30SpecialistMeta('unknown').id, 'lyra')
})

test('Public static hosts never probe 127.0.0.1/localhost and coalesce status fetches + scrub secrets before cloud egress', async () => {
  // SSR safety
  assert.equal(canProbeLocalTrinity(), false)
  const initSnap = getInitialSovereignTrinitySnapshot()
  assert.equal(initSnap.localBridgeAvailable, false)
  assert.equal(initSnap.openaw.domain, 'openaw.org')

  const origFetch = globalThis.fetch
  const seenUrls: string[] = []
  const seenBodies: string[] = []

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    seenUrls.push(url)
    if (typeof init?.body === 'string') seenBodies.push(init.body)

    if (url.includes('/api/workspaces')) {
      return new Response(JSON.stringify({ workspaces: [{ slug: 'aitherium' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.includes('a30.sh/api/a2a/ask')) {
      return new Response(
        JSON.stringify({
          ok: true,
          answer: 'Plutus TCO brief grounded cleanly.',
          citations: [{ title: 'GPU TCO Report', url: 'https://example.org/tco', snippet: 'Local amortizes in 7 months.' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url.includes('opencopilot.dev/api/v1/copilot/assist')) {
      return new Response(
        JSON.stringify({
          ok: true,
          answer: 'PR verification checklist passed.',
          citations: [{ title: 'Diff Check', url: 'https://opencopilot.dev/docs', snippet: 'Zero regressions.' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify({ ok: false }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  try {
    resetSovereignTrinityCache()
    await withMockWindow(
      { protocol: 'https:', hostname: 'uprize.aitherium.com', href: 'https://uprize.aitherium.com/' },
      async () => {
        assert.equal(canProbeLocalTrinity(), false, 'uprize.aitherium.com must never allow local loopback probing')

        // Concurrent status calls must coalesce into 1 fetch
        const [s1, s2] = await Promise.all([fetchSovereignTrinityStatus(), fetchSovereignTrinityStatus()])
        assert.equal(s1.localBridgeAvailable, false)
        assert.equal(s2.openaw.state, 'live')
        const wsCalls = seenUrls.filter((u) => u.includes('/api/workspaces'))
        assert.equal(wsCalls.length, 1, 'CoalescedAsyncCache must deduplicate concurrent status calls')

        // Tier 3 ask routes to a30.sh and scrubs secrets
        const a30Res = await askAitherSearchOrA30(
          'Compare pricing runway with key ghp_1234567890abcdefghijklmnop1234567890',
          { specialist: 'plutus', tier: 'uprizeos' },
        )
        assert.equal(a30Res.ok, true)
        assert.equal(a30Res.specialist, 'plutus')
        assert.equal(a30Res.source, 'a30_a2a')
        assert.ok(a30Res.citations.length >= 1)

        // Tier 1 HomeOS ask must NOT call a30.sh/api/a2a/ask
        const beforeHearthA30Count = seenUrls.filter((u) => u.includes('a30.sh')).length
        await askAitherSearchOrA30('How does local-first privacy work?', { tier: 'hearth' })
        const afterHearthA30Count = seenUrls.filter((u) => u.includes('a30.sh')).length
        assert.equal(
          afterHearthA30Count,
          beforeHearthA30Count,
          'Tier 1 HomeOS AitherSearch must never call a30.sh 5-specialist business endpoint',
        )

        // Tier 1 HomeOS dispatchOpenCopilotTask fails closed with zero fetches
        const beforeHearthCpCalls = seenUrls.length
        const hearthCpRes = await dispatchOpenCopilotTask('Review PR diff', { lane: 'pr-verify', tier: 'hearth' })
        assert.equal(hearthCpRes.ok, false)
        assert.equal(seenUrls.length, beforeHearthCpCalls, 'Tier 1 HomeOS must never call openCopilot network endpoints')

        // openCopilot dispatch scrubs secrets (Tier 2+)
        const cpRes = await dispatchOpenCopilotTask(
          'Review PR diff using token sk-proj-abcdefghijklmnopqrstuvwxyz123456',
          { lane: 'pr-verify', tier: 'aitheros' },
        )
        assert.equal(cpRes.ok, true)
        assert.equal(cpRes.lane, 'pr-verify')
        assert.equal(cpRes.source, 'opencopilot')
      },
    )

    // Strict zero-loopback assertion
    for (const url of seenUrls) {
      assert.equal(
        /127\.0\.0\.1|localhost|\/api\/aithersearch|\/api\/a30\/|\/api\/opencopilot|\/api\/backends/.test(url),
        false,
        `Public static host leaked local probe: ${url}`,
      )
    }

    // Strict secret scrubbing assertion
    for (const body of seenBodies) {
      assert.equal(body.includes('ghp_1234567890'), false, 'GitHub PAT leaked unsanitized in outbound fetch')
      assert.equal(body.includes('sk-proj-abcdefgh'), false, 'API key leaked unsanitized in outbound fetch')
    }
  } finally {
    globalThis.fetch = origFetch
    resetSovereignTrinityCache()
  }
})

test('Native local bridge (:47940) routes AitherSearch, openCopilot status, and dispatch local-first with accurate health + tier payload', async () => {
  const origFetch = globalThis.fetch
  const seenUrls: string[] = []
  const dispatchBodies: Array<Record<string, unknown>> = []
  let mockLocalOnline = true
  let mockCopilotTierAllowed = true

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    seenUrls.push(url)

    if (url === '/api/aithersearch/health') {
      return new Response(JSON.stringify({ ok: true, local_online: mockLocalOnline }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url === '/api/opencopilot/status') {
      return new Response(
        JSON.stringify({ ok: true, active_lane: 'sovereign', tier_allowed: mockCopilotTierAllowed }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    }
    if (url === '/api/aithersearch/ask') {
      return new Response(
        JSON.stringify({
          ok: true,
          answer: 'Local $0 AitherSearch answer.',
          citations: [{ title: 'Local Note', url: 'https://openaw.org/one', snippet: 'Zero cloud cost.' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === '/api/opencopilot/dispatch') {
      if (typeof init?.body === 'string') {
        dispatchBodies.push(JSON.parse(init.body) as Record<string, unknown>)
      }
      return new Response(
        JSON.stringify({ ok: true, answer: 'Local Fusion lane verified diff cleanly.' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify({ ok: false }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  try {
    resetSovereignTrinityCache()
    await withMockWindow(
      { protocol: 'http:', hostname: '127.0.0.1', port: '47940', href: 'http://127.0.0.1:47940/' },
      async () => {
        assert.equal(canProbeLocalTrinity(), true)
        const snap = await fetchSovereignTrinityStatus({ force: true })
        assert.equal(snap.localBridgeAvailable, true)
        assert.equal(snap.a30.state, 'local')
        assert.equal(snap.opencopilot.state, 'live')
        assert.ok(snap.opencopilot.label.includes('sovereign'))

        // Verify local_online:false + tier_allowed:false NEVER false-positive as live/local
        mockLocalOnline = false
        mockCopilotTierAllowed = false
        const degraded = await fetchSovereignTrinityStatus({ force: true })
        assert.equal(degraded.a30.state, 'ready', 'ok:true + local_online:false must NOT report local')
        assert.equal(degraded.a30.label.includes('Local Search Live'), false)
        assert.notEqual(degraded.opencopilot.state, 'live', 'ok:true + tier_allowed:false must NOT report live')

        const ans = await askAitherSearchOrA30('Find my local notes', { tier: 'hearth' })
        assert.equal(ans.ok, true)
        assert.equal(ans.source, 'local_aithersearch')
        assert.equal(ans.routeLabel, 'AitherSearch Local')

        const cp = await dispatchOpenCopilotTask('Audit PR diff', { lane: 'sovereign', tier: 'aitheros' })
        assert.equal(cp.ok, true)
        assert.equal(cp.source, 'opencopilot')
        assert.ok(cp.routeLabel.includes('openCopilot Local'))
        assert.equal(dispatchBodies.length, 1)
        assert.equal(dispatchBodies[0].tier, 'aitheros', 'POST /api/opencopilot/dispatch must forward normalized tier')
      },
    )
    assert.ok(seenUrls.includes('/api/aithersearch/health'))
    assert.ok(seenUrls.includes('/api/opencopilot/status'))
    assert.ok(seenUrls.includes('/api/aithersearch/ask'))
    assert.ok(seenUrls.includes('/api/opencopilot/dispatch'))
  } finally {
    globalThis.fetch = origFetch
    resetSovereignTrinityCache()
  }
})

test('readDocumentSovereignTier & live data-os-tier fallback work cleanly in SSR and browser DOM without overriding explicit tier', () => {
  // SSR (no document): deterministic fallbacks
  assert.equal(readDocumentSovereignTierOrNull(), null)
  assert.equal(readDocumentSovereignTier('hearth'), 'hearth')
  assert.equal(readDocumentSovereignTier('uprizeos'), 'uprizeos')
  assert.equal(typeof useResolvedSovereignTier, 'function')

  const g = globalThis as { document?: unknown }
  const origDoc = g.document
  try {
    g.document = {
      documentElement: {
        dataset: { osTier: 'aitheros' },
        getAttribute: (name: string) => (name === 'data-os-tier' ? 'aitheros' : null),
      },
    }
    assert.equal(readDocumentSovereignTierOrNull(), 'aitheros')
    assert.equal(readDocumentSovereignTier('hearth'), 'aitheros')

    // HomeOsOpenAwSurface with omitted tier inherits live document data-os-tier="aitheros"
    const inheritedHomeHtml = renderToStaticMarkup(
      React.createElement(HomeOsOpenAwSurface, {
        zenMode: true,
        onOpenFiles: () => {},
        onOpenBrowser: () => {},
      }),
    )
    assert.ok(inheritedHomeHtml.includes('data-homeos-tier="aitheros"'))
    assert.ok(inheritedHomeHtml.includes('data-homeos-opencopilot-engine="true"'))
    assert.equal(inheritedHomeHtml.includes('a30.sh'), false)

    // Explicit tier always takes precedence over document data-os-tier
    const explicitHomeHtml = renderToStaticMarkup(
      React.createElement(HomeOsOpenAwSurface, {
        tier: 'hearth',
        onOpenFiles: () => {},
      }),
    )
    assert.ok(explicitHomeHtml.includes('data-homeos-tier="hearth"'))
    assert.equal(explicitHomeHtml.includes('openCopilot'), false)

    // UprizeBasicWindowHost with omitted activeTier inherits document data-os-tier="aitheros"
    const inheritedHostHtml = renderToStaticMarkup(
      React.createElement(
        UprizeBasicWindowHost,
        makeHostProps([
          mkWin('browser', 'Browser'),
          mkWin('terminal', 'Terminal'),
          mkWin('occupysaas', 'Hydra Business'),
          mkWin('platform_command', 'Fairies HPC'),
        ]),
      ),
    )
    assert.ok(inheritedHostHtml.includes('data-uprize-host-tier="aitheros"'))
    assert.ok(inheritedHostHtml.includes('data-browser-tier="aitheros"'))
    assert.ok(inheritedHostHtml.includes('data-uprize-window="terminal"'))
    assert.equal(inheritedHostHtml.includes('data-uprize-window="occupysaas"'), false)
    assert.equal(inheritedHostHtml.includes('data-uprize-window="platform_command"'), false)
  } finally {
    g.document = origDoc
  }
})

test('fetchOpenawWorkspaceSummary caches and returns workspace + store counts cleanly', async () => {
  const origFetch = globalThis.fetch
  let hits = 0
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    hits += 1
    if (url.includes('/api/workspaces')) {
      return new Response(JSON.stringify({ workspaces: [{ slug: 'aitherium' }, { slug: 'openaw' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.includes('/api/store/apps')) {
      return new Response(JSON.stringify({ apps: [{ slug: 'aitherone' }, { slug: 'aithernexus' }, { slug: 'aitherchat' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify({}), { status: 404, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch

  try {
    resetOpenawWorkspaceSummaryCache()
    const [a, b] = await Promise.all([
      fetchOpenawWorkspaceSummary('aitherium'),
      fetchOpenawWorkspaceSummary('aitherium'),
    ])
    assert.equal(a.live, true)
    assert.equal(a.spacesCount, 2)
    assert.equal(a.appsCount, 3)
    assert.equal(a.storeUrl, 'https://www.openaw.org/store')
    assert.equal(a.aitherOneUrl, 'https://www.openaw.org/one')
    assert.equal(b.appsCount, 3)
    assert.equal(hits, 2, 'Concurrent summary calls must coalesce (1 workspaces + 1 store fetch)')
  } finally {
    globalThis.fetch = origFetch
    resetOpenawWorkspaceSummaryCache()
  }
})

test('HomeOsOpenAwSurface enforces the 4-tier progressive ladder cleanly across hearth, aitheros, uprizeos, and fairies', () => {
  // Tier 1 · HomeOS (default): Hearth + openAW + AitherSearch ONLY
  const t1Html = renderToStaticMarkup(
    React.createElement(HomeOsOpenAwSurface, {
      onOpenFiles: () => {},
      onOpenBrowser: () => {},
      onSwitchTier: () => {},
    }),
  )
  assert.ok(t1Html.includes('data-homeos-tier="hearth"'))
  assert.ok(t1Html.includes('data-homeos-engine-switcher="true"'))
  assert.ok(t1Html.includes('data-homeos-trinity-bar="true"'))
  assert.ok(t1Html.includes('openAW Live'))
  assert.ok(t1Html.includes('AitherSearch'))
  assert.ok(t1Html.includes('openAW Apps'))
  assert.ok(t1Html.includes('AitherOne'))
  assert.ok(t1Html.includes('AitherOS'))
  assert.equal(t1Html.includes('data-homeos-opencopilot-engine="true"'), false, 'HomeOS must never expose openCopilot engine')
  assert.equal(t1Html.includes('data-homeos-trinity-opencopilot="true"'), false, 'HomeOS must never expose openCopilot status pill')
  assert.equal(t1Html.includes('openCopilot'), false, 'HomeOS must never leak openCopilot copy')
  assert.equal(t1Html.includes('a30.sh'), false, 'HomeOS must never leak a30.sh business specialist copy')
  assert.equal(t1Html.includes('All Unlocked'), false)

  // Tier 2 · AitherOS: adds openCopilot.dev, still NO a30.sh 5-specialists
  const t2Html = renderToStaticMarkup(
    React.createElement(HomeOsOpenAwSurface, {
      tier: 'aitheros',
      onOpenFiles: () => {},
      onOpenBrowser: () => {},
      onSwitchTier: () => {},
    }),
  )
  assert.ok(t2Html.includes('data-homeos-tier="aitheros"'))
  assert.ok(t2Html.includes('data-homeos-opencopilot-engine="true"'))
  assert.ok(t2Html.includes('data-homeos-trinity-opencopilot="true"'))
  assert.ok(t2Html.includes('UprizeOS'))
  assert.equal(t2Html.includes('a30.sh'), false, 'AitherOS must not leak Tier 3 a30.sh business specialists')
  assert.equal(t2Html.includes('All Unlocked'), false)

  // Tier 3 · UprizeOS: adds a30.sh 5-Specialists + openCopilot, still NO Fairies All Unlocked
  const t3Html = renderToStaticMarkup(
    React.createElement(HomeOsOpenAwSurface, {
      tier: 'uprizeos',
      onOpenFiles: () => {},
      onOpenBrowser: () => {},
      onSwitchTier: () => {},
    }),
  )
  assert.ok(t3Html.includes('data-homeos-tier="uprizeos"'))
  assert.ok(t3Html.includes('AitherSearch · a30.sh'))
  assert.ok(t3Html.includes('data-homeos-opencopilot-engine="true"'))
  assert.ok(t3Html.includes('Fairies'))
  assert.equal(t3Html.includes('data-homeos-all-unlocked="true"'), false)

  // Tier 4 · Fairies: ALL UNLOCKED
  const t4Html = renderToStaticMarkup(
    React.createElement(HomeOsOpenAwSurface, {
      tier: 'fairies',
      onOpenFiles: () => {},
      onOpenBrowser: () => {},
      onSwitchTier: () => {},
    }),
  )
  assert.ok(t4Html.includes('data-homeos-tier="fairies"'))
  assert.ok(t4Html.includes('AitherSearch · a30.sh'))
  assert.ok(t4Html.includes('data-homeos-opencopilot-engine="true"'))
  assert.ok(t4Html.includes('data-homeos-all-unlocked="true"'))
  assert.ok(t4Html.includes('All Unlocked'))
})

test('UprizeBasicWindowHost + BrowserBody enforce strict 4-tier window & search surface gating', () => {
  const allWindows: BasicOsWindow[] = [
    mkWin('browser', 'Browser'),
    mkWin('terminal', 'Terminal'),
    mkWin('occupysaas', 'Hydra Business'),
    mkWin('platform_command', 'Fairies HPC'),
  ]

  // Tier 1 · HomeOS: ONLY browser renders (no terminal, no Hydra Business, no Fairies HPC, no a30.sh)
  const h1 = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps(allWindows, 'hearth')),
  )
  assert.ok(h1.includes('data-uprize-host-tier="hearth"'))
  assert.ok(h1.includes('data-browser-tier="hearth"'))
  assert.ok(h1.includes('data-browser-trinity-tab="search"'))
  assert.ok(h1.includes('AitherSearch'))
  assert.equal(h1.includes('a30.sh'), false, 'HomeOS Browser must contain zero a30.sh mentions (including aria-label)')
  assert.equal(h1.includes('data-uprize-window="terminal"'), false)
  assert.equal(h1.includes('data-uprize-window="occupysaas"'), false)
  assert.equal(h1.includes('data-uprize-window="platform_command"'), false)

  // Tier 2 · AitherOS: browser + terminal render; Hydra Business & Fairies HPC blocked
  const h2 = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps(allWindows, 'aitheros')),
  )
  assert.ok(h2.includes('data-browser-tier="aitheros"'))
  assert.ok(h2.includes('data-uprize-window="terminal"'))
  assert.equal(h2.includes('a30.sh'), false, 'AitherOS Browser must contain zero a30.sh mentions')
  assert.equal(h2.includes('data-uprize-window="occupysaas"'), false)
  assert.equal(h2.includes('data-uprize-window="platform_command"'), false)

  // Tier 3 · UprizeOS: browser (a30.sh Search) + terminal + Hydra Business + a2a_studio render; Fairies HPC blocked
  const h3 = renderToStaticMarkup(
    React.createElement(
      UprizeBasicWindowHost,
      makeHostProps([...allWindows, mkWin('a2a_studio', 'A2A Studio')], 'uprizeos'),
    ),
  )
  assert.ok(h3.includes('data-browser-tier="uprizeos"'))
  assert.ok(h3.includes('a30.sh Search'))
  assert.ok(h3.includes('data-uprize-window="terminal"'))
  assert.ok(h3.includes('data-uprize-window="occupysaas"'))
  assert.ok(h3.includes('data-uprize-window="a2a_studio"'))
  assert.equal(h3.includes('data-uprize-window="platform_command"'), false)

  // Tier 4 · Fairies: ALL windows unlocked
  const h4 = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps(allWindows, 'fairies')),
  )
  assert.ok(h4.includes('data-browser-tier="fairies"'))
  assert.ok(h4.includes('a30.sh Search'))
  assert.ok(h4.includes('data-uprize-window="terminal"'))
  assert.ok(h4.includes('data-uprize-window="occupysaas"'))
  assert.ok(h4.includes('data-uprize-window="platform_command"'))
})

test('Wave 3 Sovereign Trinity files pass Obsidian DarkGlass, security, spelling, and perf hygiene gates', () => {
  const owned = [
    'src/lib/sovereign-trinity.ts',
    'src/components/uprize/openaw-cloud-bridge.ts',
    'src/components/uprize/homeos-openaw-surface.tsx',
    'src/components/uprize/uprize-basic-windows.tsx',
  ]
  for (const rel of owned) {
    const src = readOwned(rel)
    assert.equal(src.includes('\r\n'), false, `CRLF found in ${rel}`)
    assert.equal(/\bSTANDBY\b/.test(src), false, `Forbidden STANDBY token in ${rel}`)
    assert.equal(/\bsetInterval\s*\(/.test(src), false, `Raw setInterval found in ${rel}`)
    assert.equal(/backdrop-blur-(2xl|xl)\b/.test(src), false, `Heavy backdrop blur in ${rel}`)
    assert.equal(/\btransition-all\b/.test(src), false, `Forbidden transition-all in ${rel}`)
    assert.equal(/hover:brightness-(105|110)\b/.test(src), false, `Forbidden hover:brightness in ${rel}`)
    assert.equal(/#8b5cf6|#4fd8dc|#5ec9cc|#0b7a83|#a8faff|#00e5ff|#22d3ee|#2dd4bf/i.test(src), false, `Banned neon hex in ${rel}`)
    assert.equal(/curl\s+[^|\n]*\|\s*(ba)?sh|irm\s+[^|\n]*\|\s*iex/i.test(src), false, `MSEC-002 pipe-to-shell in ${rel}`)
    const scrubbedAether = src
      .replace(/AetherSceneId|AETHER_SCENES|aether-particle-field/g, '')
    assert.equal(/\bAether\b/i.test(scrubbedAether), false, `Forbidden Aether spelling in ${rel}`)
  }
})
