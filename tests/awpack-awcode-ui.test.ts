import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ConnectWorkspaceWindow,
  normalizeAwpackPayload,
  type AwpackManagerSnapshot,
} from '@/components/uprize/connect-workspace-window'
import {
  ExtensionStoreDrawer,
  normalizeStoreAwpackPayload,
} from '@/components/uprize/extension-store-drawer'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

const SAMPLE_UPDATES_SNAPSHOT: AwpackManagerSnapshot = {
  live: true,
  repoId: 'aitherium-official',
  signedPackageCount: 62,
  lastCheckedAt: '2026-12-31T06:00:00Z',
  updatesCount: 2,
  packages: [
    {
      name: 'awdk',
      kind: 'brick',
      installedVersion: '0.4.0',
      latestVersion: '0.4.2',
      updateAvailable: true,
      held: false,
      rollbackAvailable: true,
      verified: true,
      summary: 'Aither SDK and workspace connector runtime.',
    },
    {
      name: 'awcode',
      kind: 'app',
      installedVersion: '0.1.0',
      latestVersion: '0.1.1',
      updateAvailable: true,
      held: false,
      rollbackAvailable: true,
      verified: true,
      summary: 'Native Aitherium coding IDE.',
    },
    {
      name: 'awsh',
      kind: 'brick',
      installedVersion: '0.4.0',
      latestVersion: '0.4.1',
      updateAvailable: true,
      held: true,
      rollbackAvailable: true,
      verified: true,
      summary: 'Sovereign shell runtime.',
    },
  ],
  awcode: {
    installed: true,
    version: '0.1.0',
    latestVersion: '0.1.1',
    updateAvailable: true,
    binaryPath: '~/.local/bin/awcode',
  },
}

test('ConnectWorkspaceWindow enforces canonical 4-tier ladder for awpack Package Manager and AwCode Native IDE', () => {
  // Tier 1 HomeOS stays calm: safe System & UI Updates card only, zero AwCode or full dev stack manager
  const hearthHtml = renderToStaticMarkup(
    React.createElement(ConnectWorkspaceWindow, {
      initialTab: 'aither_stack',
      osTier: 'hearth',
    }),
  )
  assert.ok(hearthHtml.includes('data-awpack-homeos-card="true"'), 'HomeOS should show calm System & UI Updates card')
  assert.equal(hearthHtml.includes('data-connect-awpack-manager="true"'), false, 'HomeOS must not show full dev awpack manager')
  assert.equal(hearthHtml.includes('data-connect-awcode-row="true"'), false, 'HomeOS must not show AwCode IDE row')

  // Tiers 2, 3, 4 unlock full awpack Package Manager + AwCode Native IDE
  for (const tier of ['aitheros', 'uprizeos', 'fairies'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(ConnectWorkspaceWindow, {
        initialTab: 'aither_stack',
        osTier: tier,
      }),
    )
    assert.ok(html.includes('data-connect-awpack-manager="true"'), `Tier ${tier} must render awpack Package Manager`)
    assert.ok(html.includes('data-connect-awcode-row="true"'), `Tier ${tier} must render AwCode Native IDE row`)
    assert.ok(html.includes('data-awpack-check-btn="true"'), `Tier ${tier} must expose Check for Updates`)
    assert.ok(html.includes('data-awpack-apply-all-btn="true"'), `Tier ${tier} must expose Apply Updates`)
    assert.ok(html.includes('data-awcode-launch-btn="true"'), `Tier ${tier} must expose Launch AwCode`)
    assert.ok(html.includes('data-awcode-install-btn="true"'), `Tier ${tier} must expose Install/Update AwCode`)
    assert.ok(html.includes('data-connect-awpack-details="true"'), `Tier ${tier} must tuck raw CLI behind collapsible details`)
  }
})

test('ConnectWorkspaceWindow renders live awpack update count, version diffs, Hold/Unhold, Rollback, and AwCode update state', () => {
  const html = renderToStaticMarkup(
    React.createElement(ConnectWorkspaceWindow, {
      initialTab: 'aither_stack',
      osTier: 'aitheros',
      initialAwpackStatus: SAMPLE_UPDATES_SNAPSHOT,
    }),
  )
  assert.ok(html.includes('2 updates ready'), 'Update count badge must render')
  assert.ok(html.includes('Apply Updates (2)'), 'Apply Updates button must show pending count')
  assert.ok(html.includes('v0.4.0 → v0.4.2'), 'awdk version diff must render')
  assert.ok(html.includes('v0.1.0 → v0.1.1'), 'awcode version diff must render')
  assert.ok(html.includes('data-awpack-apply-pkg="awdk"'), 'Per-package Apply button must render for unheld updatable pkg')
  assert.equal(html.includes('data-awpack-apply-pkg="awsh"'), false, 'Held package must suppress per-package Apply button')
  assert.ok(html.includes('data-awpack-hold-pkg="awsh"'), 'Per-package Hold/Unhold button must render')
  assert.ok(html.includes('Unhold'), 'Held package must show Unhold label')
  assert.ok(html.includes('data-awpack-rollback-pkg="awdk"'), 'Per-package Rollback button must render')
  assert.ok(html.includes('Update AwCode'), 'AwCode row must switch CTA to Update AwCode when update is ready')
  assert.ok(html.includes('62 tracked') === false, 'Tracked count reflects package rows dynamically')
  assert.ok(html.includes('aitherium-official'), 'Signed repo id must render')
})

test('ExtensionStoreDrawer renders tier-gated aw* Stack (awpack) filter, update badges, Check/Apply, and Featured AwCode card', () => {
  // Tier 1 HomeOS hides dev aw* stack & AwCode featured controls
  const hearthPacks = renderToStaticMarkup(
    React.createElement(ExtensionStoreDrawer, {
      open: true,
      accentHex: '#f5a642',
      activeOsTier: 'hearth',
      initialTab: 'packs',
      onOpenChange: () => {},
    }),
  )
  assert.equal(hearthPacks.includes('data-store-awcode-featured="true"'), false, 'HomeOS drawer must hide Featured AwCode card')
  assert.equal(hearthPacks.includes('data-store-awpack-bar="true"'), false, 'HomeOS drawer must hide dev aw* stack bar')
  assert.equal(hearthPacks.includes('data-store-awpack-filter="aw_stack"'), false, 'HomeOS drawer must hide aw* stack filter')

  // Tiers 2, 3, 4 render full aw* Stack (awpack) filter + Featured AwCode card + update badges
  for (const tier of ['aitheros', 'uprizeos', 'fairies'] as const) {
    const packsHtml = renderToStaticMarkup(
      React.createElement(ExtensionStoreDrawer, {
        open: true,
        accentHex: '#38bdf8',
        activeOsTier: tier,
        initialTab: 'packs',
        initialAwpackStatus: SAMPLE_UPDATES_SNAPSHOT,
        onOpenChange: () => {},
      }),
    )
    assert.ok(packsHtml.includes('data-store-awpack-filter="aw_stack"'), `Tier ${tier} Packs must expose aw* Stack (awpack) filter`)
    assert.ok(packsHtml.includes('data-store-awpack-bar="true"'), `Tier ${tier} Packs must render live awpack Check/Apply bar`)
    assert.ok(packsHtml.includes('data-store-awpack-check="true"'), `Tier ${tier} Packs must render Check button`)
    assert.ok(packsHtml.includes('data-store-awpack-apply="true"'), `Tier ${tier} Packs must render Apply button`)
    assert.ok(packsHtml.includes('2 updates ready'), `Tier ${tier} Packs must display live update badge`)
    assert.ok(packsHtml.includes('data-store-awcode-featured="true"'), `Tier ${tier} Packs must render Featured AwCode card`)
    assert.ok(packsHtml.includes('awcode + awcopilot Native IDE'), `Tier ${tier} Packs must title awcode + awcopilot Native IDE`)
    assert.ok(packsHtml.includes('awnix-awcode --install'), `Static host must show calm AwCode install guidance`)

    const appsHtml = renderToStaticMarkup(
      React.createElement(ExtensionStoreDrawer, {
        open: true,
        accentHex: '#38bdf8',
        activeOsTier: tier,
        initialTab: 'apps',
        initialAwpackStatus: SAMPLE_UPDATES_SNAPSHOT,
        onOpenChange: () => {},
      }),
    )
    assert.ok(appsHtml.includes('data-store-awcode-featured="true"'), `Tier ${tier} Apps must surface Featured AwCode card`)
    assert.ok(appsHtml.includes('data-store-open-awstack="true"'), `Tier ${tier} Apps must expose aw* Stack quick jump`)
  }
})

test('awpack and AwCode UI enforce zero-loopback static-host safety, API wiring, and Obsidian DarkGlass hygiene', () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = (async () => {
    fetchCalls += 1
    throw new Error('Static/SSR render must never trigger loopback fetch')
  }) as typeof fetch

  try {
    renderToStaticMarkup(
      React.createElement(ConnectWorkspaceWindow, { initialTab: 'aither_stack', osTier: 'uprizeos' }),
    )
    renderToStaticMarkup(
      React.createElement(ExtensionStoreDrawer, {
        open: true,
        accentHex: '#38bdf8',
        activeOsTier: 'uprizeos',
        initialTab: 'packs',
        onOpenChange: () => {},
      }),
    )
    assert.equal(fetchCalls, 0, 'Zero network/loopback fetch calls may run on SSR/static render')
  } finally {
    globalThis.fetch = originalFetch
  }

  const connectSrc = readSrc('src/components/uprize/connect-workspace-window.tsx')
  const storeSrc = readSrc('src/components/uprize/extension-store-drawer.tsx')

  for (const endpoint of ['/api/awpack/status?tier=', '/api/awpack/check', '/api/awpack/upgrade', '/api/awpack/hold', '/api/awpack/rollback', '/api/awcode/launch']) {
    assert.ok(connectSrc.includes(endpoint), `connect-workspace-window.tsx missing wired endpoint ${endpoint}`)
  }
  for (const endpoint of ['/api/awpack/status?tier=', '/api/awpack/check', '/api/awpack/upgrade', '/api/awcode/launch']) {
    assert.ok(storeSrc.includes(endpoint), `extension-store-drawer.tsx missing wired endpoint ${endpoint}`)
  }

  // Regression lock (#230): /api/awcode/launch must send install: action === 'install' + tier and omit slug workspace
  assert.ok(connectSrc.includes("install: action === 'install', tier: resolvedTier"))
  assert.equal(connectSrc.includes('body: { action, workspace: wsSlug }'), false)
  assert.ok(storeSrc.includes("install: action === 'install', tier: resolvedTier"))
  assert.ok(connectSrc.includes("action: nextHold ? 'hold' : 'unhold', tier: resolvedTier"))
  assert.ok(connectSrc.includes('execute: true, tier: resolvedTier'))

  // Regression lock (#230): mutation responses without inventory fields must return null (never overwrite live package list)
  assert.equal(normalizeAwpackPayload({ ok: true, package: 'awdk', held: true, tier: 'uprizeos' }), null)
  assert.equal(normalizeAwpackPayload({ ok: true, package: 'awdk', dry_run: false, tier: 'uprizeos' }), null)
  assert.equal(normalizeStoreAwpackPayload({ ok: true, package: 'awdk', held: true, tier: 'uprizeos' }), null)

  // Real :47940/api/awpack/status payload parses accurately without falling back to static rows
  const liveSnap = normalizeAwpackPayload({
    ok: true,
    repo_id: 'aitherium-official',
    packages: [
      { name: 'awdk', kind: 'brick', installed_version: '0.4.0', latest_version: '0.4.3', summary: 'Core SDK' },
    ],
    updates: [{ name: 'awdk', installed_version: '0.4.0', latest_version: '0.4.3' }],
    updates_count: 1,
    available_updates: 1,
    awcode: { installed: true, version: '0.1.0', latest_version: '0.1.0' },
  })
  assert.ok(liveSnap, 'Real status payload must parse cleanly')
  assert.equal(liveSnap!.packages.length, 1)
  assert.equal(liveSnap!.packages[0].name, 'awdk')
  assert.equal(liveSnap!.packages[0].latestVersion, '0.4.3')
  assert.equal(liveSnap!.updatesCount, 1)
  assert.equal(liveSnap!.awcode.installed, true)

  const liveStoreSnap = normalizeStoreAwpackPayload({
    ok: true,
    packages: [{ name: 'awcode', kind: 'app', installed_version: '0.1.0', latest_version: '0.1.2' }],
    available_updates: 1,
    awcode: { installed: true, version: '0.1.0', latest_version: '0.1.2', update_available: true },
  })
  assert.ok(liveStoreSnap)
  assert.equal(liveStoreSnap!.packages.length, 1)
  assert.equal(liveStoreSnap!.updatesCount, 1)
  assert.equal(liveStoreSnap!.awcode.updateAvailable, true)

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
  for (const [name, src] of [
    ['connect-workspace-window.tsx', connectSrc],
    ['extension-store-drawer.tsx', storeSrc],
  ] as const) {
    assert.ok(src.includes('getTierCapabilities'), `${name} must use canonical getTierCapabilities`)
    assert.ok(src.includes('isPlatformBridgeAvailable'), `${name} must guard local calls with isPlatformBridgeAvailable`)
    assert.equal(/127\.0\.0\.1:47940|localhost:47940/i.test(src), false, `${name} must never hardcode loopback :47940 URLs`)
    assert.equal(/backdrop-blur-2xl/.test(src), false, `${name} must avoid heavy backdrop-blur-2xl`)
    assert.equal(/\bawnix0\b/i.test(src), false, `${name} must not contain owner hostname awnix0`)
    assert.equal(/\baether\b/i.test(src), false, `${name} must not misspell Aither`)
    assert.equal(/\bstandby\b/i.test(src), false, `${name} must not contain standby`)
    assert.equal(emojiRe.test(src), false, `${name} must not contain emojis or dingbats`)
    assert.equal(/curl\s+[^|\n]*\|\s*sh\b/i.test(src), false, `${name} must not contain curl|sh`)
  }
})
