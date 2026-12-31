import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { load as loadA2ui } from '@/lib/a2ui/protocol'
import {
  A30_SPECIALISTS,
  OPENCOPILOT_LANES,
  SOVEREIGN_TIER_MATRIX,
  canProbeLocalTrinity,
  getTierCapabilities,
} from '@/lib/sovereign-trinity'
import {
  SpatialCopilotDrawer,
  getCopilotEnginePlaceholder,
  getCopilotEnginesForTier,
  getSuggestedFollowUps,
} from '@/components/uprize/spatial-copilot-drawer'
import {
  AitherBrainDrawer,
  getBrainEnginesForTier,
} from '@/components/uprize/aither-cortana-brain-drawer'
import {
  A2aMcpStudioWindow,
  buildTrinityStudioA2ui,
} from '@/components/uprize/a2a-mcp-studio-window'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('SpatialCopilotDrawer enforces 4-tier progressive ladder and renders Engine Switcher, lanes, and 5 a30.sh specialists', () => {
  // Tier 1 · HomeOS: Aither Local + AitherSearch ONLY (no openCopilot, no 5-specialist corporate workforce)
  const homeEngines = getCopilotEnginesForTier('hearth')
  assert.deepEqual(
    homeEngines.map((e) => e.label),
    ['Aither Local', 'AitherSearch'],
  )
  const homeHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: true,
      accentHex: '#F5A642',
      tier: 'homeos',
      initialEngine: 'opencopilot', // must safely downgrade to aither_local on HomeOS
      onOpenChange: () => {},
    }),
  )
  assert.ok(homeHtml.includes('data-copilot-tier="hearth"'))
  assert.ok(homeHtml.includes('data-copilot-engine-switcher="true"'))
  assert.ok(homeHtml.includes('AitherSearch'))
  assert.equal(homeHtml.includes('data-copilot-engine="opencopilot"'), false)
  assert.equal(homeHtml.includes('data-copilot-lane-picker="true"'), false)
  assert.equal(homeHtml.includes('data-copilot-specialist-picker="true"'), false)
  assert.equal(homeHtml.includes('Plutus'), false)
  assert.equal(/a30\.sh/i.test(homeHtml), false, 'HomeOS Copilot must never leak a30.sh corporate branding')

  const homeSearchHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: true,
      accentHex: '#F5A642',
      tier: 'hearth',
      initialEngine: 'a30',
      onOpenChange: () => {},
    }),
  )
  assert.equal(/a30\.sh|SOC2|Plutus/i.test(homeSearchHtml), false, 'HomeOS AitherSearch chips & copy must stay calm personal')

  // Tier 2 · AitherOS: unlocks openCopilot Fusion/BYOK + PR verification lanes, still no 5-specialist business picker
  const aitherEngines = getCopilotEnginesForTier('aitheros')
  assert.deepEqual(
    aitherEngines.map((e) => e.label),
    ['Aither Local', 'openCopilot', 'AitherSearch'],
  )
  const aitherHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: true,
      accentHex: '#38BDF8',
      tier: 'aitheros',
      initialEngine: 'opencopilot',
      onOpenChange: () => {},
    }),
  )
  assert.ok(aitherHtml.includes('data-copilot-tier="aitheros"'))
  assert.ok(aitherHtml.includes('data-copilot-engine="opencopilot"'))
  assert.ok(aitherHtml.includes('data-copilot-lane-picker="true"'))
  for (const lane of OPENCOPILOT_LANES) {
    assert.ok(aitherHtml.includes(`data-copilot-lane="${lane.id}"`), `Missing openCopilot lane ${lane.id}`)
  }
  assert.equal(aitherHtml.includes('data-copilot-specialist-picker="true"'), false)

  // Tier 3 · UprizeOS: unlocks a30.sh 5-specialist A2A workforce (Plutus, Themis, Lyra, Hera, Vera)
  const uprizeEngines = getCopilotEnginesForTier('uprizeos')
  assert.deepEqual(
    uprizeEngines.map((e) => e.label),
    ['Aither Local', 'openCopilot', 'a30.sh A2A'],
  )
  const uprizeHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: true,
      accentHex: '#A78BFA',
      tier: 'uprizeos',
      initialEngine: 'a30',
      onOpenChange: () => {},
    }),
  )
  assert.ok(uprizeHtml.includes('data-copilot-tier="uprizeos"'))
  assert.ok(uprizeHtml.includes('data-copilot-specialist-picker="true"'))
  for (const sp of A30_SPECIALISTS) {
    assert.ok(uprizeHtml.includes(`data-copilot-specialist="${sp.id}"`), `Missing specialist ${sp.id}`)
    assert.ok(uprizeHtml.includes(sp.name), `Missing specialist label ${sp.name}`)
  }

  // Tier 4 · Fairies: all unlocked
  const fairiesHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: true,
      accentHex: '#34D399',
      tier: 'fairies',
      initialEngine: 'a30',
      onOpenChange: () => {},
    }),
  )
  assert.ok(fairiesHtml.includes('data-copilot-tier="fairies"'))
  assert.ok(fairiesHtml.includes('data-copilot-engine="opencopilot"'))
  assert.ok(fairiesHtml.includes('data-copilot-specialist-picker="true"'))

  // Pure helper behavior
  assert.match(getCopilotEnginePlaceholder('opencopilot', 'pr-verify'), /openCopilot/i)
  assert.match(getCopilotEnginePlaceholder('a30', 'sovereign', 'themis'), /Themis/)
  assert.ok(getSuggestedFollowUps(undefined, 'opencopilot').some((s) => /PR|diff/i.test(s)))
  assert.ok(getSuggestedFollowUps(undefined, 'a30').some((s) => /SOC2|TCO|RFC/i.test(s)))
})

test('AitherBrainDrawer enforces 4-tier progressive ladder with openCopilot & a30.sh A2A routing', () => {
  // HomeOS: hides Code Graph & openCopilot & 5-specialists
  assert.deepEqual(
    getBrainEnginesForTier('hearth').map((e) => e.label),
    ['Aither Local', 'AitherSearch'],
  )
  const homeHtml = renderToStaticMarkup(
    React.createElement(AitherBrainDrawer, {
      open: true,
      accentHex: '#F5A642',
      tier: 'hearth',
      initialTab: 'graph',
      onOpenChange: () => {},
    }),
  )
  assert.ok(homeHtml.includes('data-brain-tier="hearth"'))
  assert.ok(homeHtml.includes('data-brain-engine-switcher="true"'))
  assert.equal(homeHtml.includes('Code Graph'), false, 'HomeOS must not show developer Code Graph tab')
  assert.equal(homeHtml.includes('Query codebase symbols'), false, 'HomeOS must not render Code Graph composer when initialTab=graph')
  assert.equal(homeHtml.includes('data-brain-engine="opencopilot"'), false)
  assert.equal(homeHtml.includes('Plutus'), false)
  const brainSrc = readSrc('src/components/uprize/aither-cortana-brain-drawer.tsx')
  assert.ok(brainSrc.includes('const effectiveTab: BrainDrawerTab'), 'Brain Drawer must derive tier-gated effectiveTab')
  assert.ok(
    brainSrc.includes("setTab(initialTab === 'graph' && !tierCaps.openCopilot ? 'memory' : initialTab)"),
    'Brain Drawer initialTab effect must guard graph tab on HomeOS',
  )

  // AitherOS: unlocks openCopilot + Code Graph, keeps a30.sh corporate workforce hidden
  const aitherHtml = renderToStaticMarkup(
    React.createElement(AitherBrainDrawer, {
      open: true,
      accentHex: '#38BDF8',
      tier: 'aitheros',
      initialEngine: 'opencopilot',
      onOpenChange: () => {},
    }),
  )
  assert.ok(aitherHtml.includes('data-brain-tier="aitheros"'))
  assert.ok(aitherHtml.includes('Code Graph'))
  assert.ok(aitherHtml.includes('data-brain-lane-picker="true"'))
  assert.ok(aitherHtml.includes('data-brain-trinity-panel="opencopilot"'))
  assert.equal(aitherHtml.includes('data-brain-offline-banner="true"'), false)
  assert.equal(aitherHtml.includes('data-brain-specialist-picker="true"'), false)

  // UprizeOS: unlocks a30.sh 5-specialist selector
  const uprizeHtml = renderToStaticMarkup(
    React.createElement(AitherBrainDrawer, {
      open: true,
      accentHex: '#A78BFA',
      tier: 'uprizeos',
      initialEngine: 'a30',
      onOpenChange: () => {},
    }),
  )
  assert.ok(uprizeHtml.includes('data-brain-tier="uprizeos"'))
  assert.ok(uprizeHtml.includes('data-brain-specialist-picker="true"'))
  assert.ok(uprizeHtml.includes('data-brain-trinity-panel="a30"'))
  for (const sp of A30_SPECIALISTS) {
    assert.ok(uprizeHtml.includes(`data-brain-specialist="${sp.id}"`))
  }
})

test('A2aMcpStudioWindow renders native openCopilot & a30.sh cards, enforces 4-tier ladder, and compiles valid A2UI v0.9', () => {
  // HomeOS: calm notice, no Hydra tab, no openCopilot/a30 cards
  const homeHtml = renderToStaticMarkup(
    React.createElement(A2aMcpStudioWindow, { tier: 'hearth', initialTab: 'a2a' }),
  )
  assert.ok(homeHtml.includes('data-a2a-tier="hearth"'))
  assert.ok(homeHtml.includes('data-trinity-homeos-notice="true"'))
  assert.equal(homeHtml.includes('data-trinity-studio-card="opencopilot"'), false)
  assert.equal(homeHtml.includes('data-trinity-studio-card="a30"'), false)
  assert.equal(homeHtml.includes('data-a2a-studio-tab="hydra"'), false)

  // AitherOS: native openCopilot card visible, Hydra Business & a30.sh corporate card hidden (even if initialTab='hydra')
  const aitherHtml = renderToStaticMarkup(
    React.createElement(A2aMcpStudioWindow, { tier: 'aitheros', initialTab: 'hydra' }),
  )
  assert.ok(aitherHtml.includes('data-a2a-tier="aitheros"'))
  assert.ok(aitherHtml.includes('data-a2a-panel="a2a"'), 'AitherOS must downgrade initialTab=hydra to a2a panel')
  assert.equal(aitherHtml.includes('data-a2a-panel="hydra"'), false, 'AitherOS must never render Hydra panel')
  assert.ok(aitherHtml.includes('data-trinity-studio-card="opencopilot"'))
  assert.equal(aitherHtml.includes('data-trinity-studio-card="a30"'), false)
  assert.equal(aitherHtml.includes('data-a2a-studio-tab="hydra"'), false)

  // HomeOS requesting initialTab='mcp' downgrades safely to a2a
  const homeMcpHtml = renderToStaticMarkup(
    React.createElement(A2aMcpStudioWindow, { tier: 'hearth', initialTab: 'mcp' }),
  )
  assert.ok(homeMcpHtml.includes('data-a2a-panel="a2a"'))
  assert.equal(homeMcpHtml.includes('data-a2a-panel="mcp"'), false)

  // Studio callbacks include tierCaps.id in deps & gate hydra panel
  const studioSrc = readSrc('src/components/uprize/a2a-mcp-studio-window.tsx')
  assert.ok(studioSrc.includes('const effectiveTab: A2aStudioTab'))
  assert.ok(studioSrc.includes('[ocLane, ocPrompt, org, tierCaps.id, tierCaps.openCopilot]'))
  assert.ok(studioSrc.includes('[a30Prompt, a30Spec, tierCaps.a30Specialists, tierCaps.id]'))

  // UprizeOS (default): both openCopilot & a30.sh native cards + all 4 tabs
  const uprizeHtml = renderToStaticMarkup(
    React.createElement(A2aMcpStudioWindow, { initialTab: 'a2a' }),
  )
  assert.ok(uprizeHtml.includes('data-a2a-tier="uprizeos"'))
  assert.ok(uprizeHtml.includes('data-trinity-studio-deck="true"'))
  assert.ok(uprizeHtml.includes('data-trinity-studio-card="opencopilot"'))
  assert.ok(uprizeHtml.includes('data-trinity-studio-card="a30"'))
  assert.ok(uprizeHtml.includes('data-a2a-studio-tab="hydra"'))
  for (const sp of A30_SPECIALISTS) {
    assert.ok(uprizeHtml.includes(`data-studio-a30-spec="${sp.id}"`), `Missing Studio a30 specialist ${sp.id}`)
  }
  for (const ln of OPENCOPILOT_LANES) {
    assert.ok(uprizeHtml.includes(`data-studio-oc-lane="${ln.id}"`), `Missing Studio openCopilot lane ${ln.id}`)
  }

  // Fairies: all unlocked badge + both native cards + all 4 tabs
  const fairiesHtml = renderToStaticMarkup(
    React.createElement(A2aMcpStudioWindow, { tier: 'fairies', initialTab: 'a2a' }),
  )
  assert.ok(fairiesHtml.includes('data-a2a-tier="fairies"'))
  assert.ok(fairiesHtml.includes('data-fairies-all-unlocked="true"'))
  assert.ok(fairiesHtml.includes('data-trinity-studio-card="opencopilot"'))
  assert.ok(fairiesHtml.includes('data-trinity-studio-card="a30"'))

  // Valid A2UI v0.9 compilation for popped Trinity Studio cards
  const a2uiSrc = buildTrinityStudioA2ui({
    surfaceId: 'trinity_test_1',
    title: 'a30.sh · Plutus',
    routeLabel: 'a30.sh · Plutus (Treasury & Markets)',
    answer: 'Local workstation TCO breaks even within 9 months.',
    citations: [{ title: 'Aitherium Benchmark', url: 'https://aitherium.com' }],
  })
  const parsed = loadA2ui(a2uiSrc)
  assert.equal(parsed.errors.length, 0, `A2UI v0.9 errors: ${JSON.stringify(parsed.errors)}`)
})

test('Trinity UI surfaces enforce perf, DarkGlass, static-host loopback safety, and clean copy contracts', () => {
  // SSR / public static host never probes localhost
  assert.equal(canProbeLocalTrinity(), false)
  assert.equal(SOVEREIGN_TIER_MATRIX.hearth.openCopilot, false)
  assert.equal(SOVEREIGN_TIER_MATRIX.aitheros.openCopilot, true)
  assert.equal(SOVEREIGN_TIER_MATRIX.aitheros.hydraBusiness, false)
  assert.equal(SOVEREIGN_TIER_MATRIX.uprizeos.hydraBusiness, true)
  assert.equal(SOVEREIGN_TIER_MATRIX.fairies.allUnlocked, true)
  assert.equal(getTierCapabilities('homeos').id, 'hearth')
  assert.equal(getTierCapabilities('uprize').id, 'uprizeos')

  const files = [
    'src/components/uprize/spatial-copilot-drawer.tsx',
    'src/components/uprize/aither-cortana-brain-drawer.tsx',
    'src/components/uprize/a2a-mcp-studio-window.tsx',
  ]
  for (const f of files) {
    const src = readSrc(f)
    assert.equal(src.includes('backdrop-blur-2xl'), false, `${f} must not use backdrop-blur-2xl`)
    assert.equal(src.includes('backdrop-blur-xl'), false, `${f} must not use backdrop-blur-xl`)
    assert.equal(/\bsetInterval\s*\(/.test(src), false, `${f} must not use raw setInterval`)
    assert.equal(/agUiBus\.subscribe\s*\(/.test(src), false, `${f} must use agUiBus.subscribeBatched`)
    assert.equal(/\bAether\b/i.test(src), false, `${f} must spell Aither (never Aether)`)
    assert.equal(/\bstandby\b/i.test(src), false, `${f} must not contain Standby copy`)
    assert.ok(src.includes("contain: 'layout paint'"), `${f} must isolate paint containment`)
  }

  // Rendered HTML has zero raw :port leaks
  const renderedSamples = [
    renderToStaticMarkup(React.createElement(SpatialCopilotDrawer, { open: true, accentHex: '#38BDF8', onOpenChange: () => {} })),
    renderToStaticMarkup(React.createElement(AitherBrainDrawer, { open: true, accentHex: '#38BDF8', onOpenChange: () => {} })),
    renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'a2a' })),
  ]
  for (const html of renderedSamples) {
    assert.equal(/:(?:8114|8150|8224|3000|47940|47942)\b/.test(html), false, 'Raw :port leaked into rendered UI')
    assert.equal(/\baether\b/i.test(html), false)
    assert.equal(/\bstandby\b/i.test(html), false)
  }
})
