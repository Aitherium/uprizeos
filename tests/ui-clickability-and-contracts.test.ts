import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { UPRIZE_BASIC_APPS, resolveBasicAppUrl } from '@/components/uprize/uprize-basics'
import { isPlatformBridgeAvailable, platformFetch } from '@/components/uprize/platform-bridge'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('F10.3 Action Bar sub-decks slice UPRIZE_BASIC_APPS.slice(0, 6) + 4 trailing slots = 10 unique keys', () => {
  const coreBasics = UPRIZE_BASIC_APPS.slice(0, 6)
  assert.equal(coreBasics.length, 6)
  const keys = [
    ...coreBasics.map((_, i) => `F${i + 1}`),
    'F7',
    'F8',
    'F9',
    'F10',
  ]
  assert.equal(keys.length, 10)
  assert.equal(new Set(keys).size, 10)

  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  const sliceMatches = appSrc.match(/UPRIZE_BASIC_APPS\.slice\(0,\s*6\)/g) || []
  assert.equal(sliceMatches.length, 3, 'All 3 APPS/BASICS sub-decks must slice UPRIZE_BASIC_APPS.slice(0, 6)')
  assert.equal(appSrc.includes('UPRIZE_BASIC_APPS.map('), false)
  assert.equal(appSrc.includes('for (const app of UPRIZE_BASIC_APPS)'), false)
  assert.equal(appSrc.includes('openBasicWindow(app.basicWindowId, app.url)'), false)
})

test('F10.3 resolveBasicAppUrl swaps ArtCraft to nativeUrl only on loopback', () => {
  const artcraft = UPRIZE_BASIC_APPS.find((a) => a.id === 'basic_artcraft')
  assert.ok(artcraft)
  const origWin = (globalThis as { window?: unknown }).window
  try {
    ;(globalThis as { window?: unknown }).window = { location: { hostname: '127.0.0.1' } }
    assert.equal(resolveBasicAppUrl(artcraft), 'http://127.0.0.1:12345')
    ;(globalThis as { window?: unknown }).window = { location: { hostname: 'uprize.aitherium.com' } }
    assert.equal(resolveBasicAppUrl(artcraft), 'https://getartcraft.com/')
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('F10.3 SSR a2uiSource support across uprize-os-app, SpatialCopilotDrawer, and BasicWindowFrame', () => {
  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  const copilotSrc = readSrc('src/components/uprize/spatial-copilot-drawer.tsx')
  const basicSrc = readSrc('src/components/uprize/uprize-basic-windows.tsx')

  assert.equal(appSrc.includes('if (!data.ok || !data.htmlSource)'), false)
  assert.ok(appSrc.includes('(!data.htmlSource && !data.a2uiSource)'))
  assert.equal(copilotSrc.includes('if (!data.ok || !data.htmlSource)'), false)
  assert.ok(copilotSrc.includes('(!data.htmlSource && !data.a2uiSource)'))
  assert.ok(copilotSrc.includes('a2uiSource: data.a2uiSource'))
  assert.ok(basicSrc.includes('win.customA2ui'))
  assert.ok(basicSrc.includes('<A2uiBlock'))
})

test('F10.3 Rolodex pin_ delete parity, zero residual Standby strings, tier ladder & backend pill labels', () => {
  const rolodexStoreSrc = readSrc('src/components/os/rolodex-store.ts')
  const rolodexUiSrc = readSrc('src/components/uprize/spatial-rolodex.tsx')
  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  const registrySrc = readSrc('src/components/os/app-registry.ts')

  assert.ok(rolodexStoreSrc.includes('id: `pin_'))
  assert.ok(rolodexUiSrc.includes("item.id.startsWith('pin_')"))

  const componentFiles = [
    'src/components/os/apps/uprize-os-app.tsx',
    'src/components/uprize/uprize-basic-windows.tsx',
    'src/components/uprize/waybar-top-bar.tsx',
    'src/components/uprize/awdive-bridge.ts',
    'src/components/uprize/enterprise-workos-window.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/extension-store-drawer.tsx',
    'src/components/uprize/aither-cortana-brain-drawer.tsx',
  ]
  for (const rel of componentFiles) {
    assert.equal(/standby/i.test(readSrc(rel)), false, `Unexpected Standby label in ${rel}`)
  }

  for (const tier of ['hearth', 'aitheros', 'uprizeos', 'fairies']) {
    assert.ok(registrySrc.includes(`id: '${tier}'`))
    assert.ok(appSrc.includes(`data-uprize-stage-btn="${tier}"`))
  }
  assert.ok(appSrc.includes("'⚡ Local 1st'"))
  assert.ok(appSrc.includes("'⚡ Local $0'"))
})

test('F10.3 Cross-OS platform bridge isolation prevents :3000 Next.js SSR 404s', async () => {
  const origWin = (globalThis as { window?: unknown }).window
  const origFetch = globalThis.fetch
  try {
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: 'localhost', port: '3000' },
    }
    assert.equal(isPlatformBridgeAvailable(), false)
    const blocked = await platformFetch('/api/extensions')
    assert.equal(blocked.ok, false)
    assert.equal(blocked.offline, true)

    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: '127.0.0.1', port: '47940' },
    }
    assert.equal(isPlatformBridgeAvailable(), true)

    globalThis.fetch = (async () =>
      new Response('<html>404</html>', {
        status: 404,
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch
    const html404 = await platformFetch('/api/missing')
    assert.equal(html404.ok, false)
    assert.equal(html404.offline, true)
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
  }
})
