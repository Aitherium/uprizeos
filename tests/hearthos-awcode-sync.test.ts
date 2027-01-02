import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { OS_TIER_LADDER } from '@/components/os/app-registry'
import { OS_TIER_DESCRIPTORS } from '@/lib/context-envelope'
import { normalizeOnboardingTier } from '@/lib/onboarding-sync'
import { CANONICAL_OS_EDITIONS, getOsEditionSpec } from '@/lib/os-editions'
import { SOVEREIGN_TIER_MATRIX, getTierCapabilities } from '@/lib/sovereign-trinity'
import { ADAPTIVE_TIER_META, formatAdaptiveTierLabel } from '@/components/uprize/adaptive-bar-store'
import { WAYBAR_OS_TIERS } from '@/components/uprize/waybar-top-bar'
import { HearthWebEmbed, dispatchHearthLaunchApp } from '@/components/uprize/hearth-web-embed'

const ROOT = process.cwd()

function readFile(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

test('HearthOS rebrand updates all user-facing Tier 1 labels while preserving 100% backward-compatible homeos slugs/aliases', () => {
  // User-facing labels are HearthOS across all canonical registries
  assert.equal(OS_TIER_LADDER[0].label, 'HearthOS')
  assert.equal(OS_TIER_DESCRIPTORS.hearth.name, 'HearthOS')
  assert.equal(SOVEREIGN_TIER_MATRIX.hearth.name, 'HearthOS')
  assert.equal(ADAPTIVE_TIER_META.hearth.label, 'HearthOS')
  assert.equal(formatAdaptiveTierLabel('hearth'), 'HearthOS')
  assert.equal(WAYBAR_OS_TIERS[0].label, 'HearthOS')
  assert.equal(WAYBAR_OS_TIERS[0].heading, 'HearthOS · Free Forever')

  const edition = getOsEditionSpec('hearth')
  assert.equal(edition.label, 'HearthOS')
  assert.equal(edition.canonicalTier, 'homeos', 'Internal canonicalTier slug stays backward-compatible')
  assert.equal(CANONICAL_OS_EDITIONS[0].id, 'hearth')

  // Backward-compatible alias resolution accepts BOTH HomeOS and HearthOS
  assert.equal(normalizeOnboardingTier('HomeOS'), 'hearth')
  assert.equal(normalizeOnboardingTier('HearthOS'), 'hearth')
  assert.equal(normalizeOnboardingTier('homeos'), 'hearth')
  assert.equal(normalizeOnboardingTier('hearthos'), 'hearth')
  assert.ok(SOVEREIGN_TIER_MATRIX.hearth.aliases.includes('homeos'))
  assert.ok(SOVEREIGN_TIER_MATRIX.hearth.aliases.includes('hearthos'))
  assert.equal(getTierCapabilities('homeos').id, 'hearth')
  assert.equal(getTierCapabilities('hearthos').id, 'hearth')

  // AitherOS dev tier exposes awcode + awcopilot labels
  assert.ok(WAYBAR_OS_TIERS[1].summary.includes('awcode + awcopilot'))
  assert.ok(getOsEditionSpec('aitheros').tagline.includes('awcode + awcopilot'))
})

test('No user-facing HomeOS strings remain in rebranded src/components and src/lib modules', () => {
  const checkedFiles = [
    'src/components/os/app-registry.ts',
    'src/components/os/os-beta-gate.tsx',
    'src/components/os/apps/uprize-os-app.tsx',
    'src/components/uprize/a2a-mcp-studio-window.tsx',
    'src/components/uprize/adaptive-bar-store.ts',
    'src/components/uprize/connect-workspace-window.tsx',
    'src/components/uprize/extension-store-drawer.tsx',
    'src/components/uprize/hearth-web-embed.tsx',
    'src/components/uprize/homeos-openaw-surface.tsx',
    'src/components/uprize/hydra-desk-rail.tsx',
    'src/components/uprize/os-edition-upgrade-modal.tsx',
    'src/components/uprize/uprize-basic-windows.tsx',
    'src/components/uprize/uprize-onboarding.tsx',
    'src/components/uprize/waybar-top-bar.tsx',
    'src/lib/context-envelope.ts',
    'src/lib/ecosystem-apps.ts',
    'src/lib/os-editions.ts',
    'src/lib/sovereign-trinity.ts',
  ]
  for (const rel of checkedFiles) {
    const src = readFile(rel)
    assert.equal(
      src.includes('HomeOS'),
      false,
      `User-facing "HomeOS" still present in ${rel} — rebrand to HearthOS`,
    )
  }
})

test('dispatchHearthLaunchApp routes awcopilot to right-hand COPILOT drawer and awcode to /api/awcode/launch (local) or Connect Workspace (static)', async () => {
  const calls: string[] = []
  const baseHandlers = {
    tier: 'aitheros' as const,
    onOpenBasicWindow: (id: string) => {
      calls.push(`basic:${id}`)
    },
    onOpenA2aStudio: (tab: string) => {
      calls.push(`studio:${tab}`)
    },
    onOpenOccupyHead: (tab: string) => {
      calls.push(`occupy:${tab}`)
    },
    onOpenSwarms: () => {
      calls.push('swarms')
    },
    onRunAiPrompt: (p: string) => {
      calls.push(`prompt:${p}`)
    },
    onOpenOnboarding: () => {
      calls.push('onboarding')
    },
    onOpenCopilot: () => {
      calls.push('copilot_drawer')
    },
  }

  // 1. app: 'awcopilot' opens the right-hand COPILOT drawer directly
  const rCopilot = await dispatchHearthLaunchApp('awcopilot', {}, baseHandlers)
  assert.equal(rCopilot, 'copilot')
  assert.deepEqual(calls, ['copilot_drawer'])

  // 2. app: 'awcode' when local bridge is active calls /api/awcode/launch directly
  calls.length = 0
  const localPayloads: Array<{ tier: string; install: boolean }> = []
  const rLocal = await dispatchHearthLaunchApp(
    'awcode',
    { install: false },
    {
      ...baseHandlers,
      platformBridgeAvailable: () => true,
      launchAwcodeLocal: async (payload) => {
        localPayloads.push(payload)
        return { ok: true }
      },
    },
  )
  assert.equal(rLocal, 'awcode_local')
  assert.deepEqual(localPayloads, [{ tier: 'aitheros', install: false }])
  assert.deepEqual(calls, [])

  // 3. app: 'awcode' (and backward-compatible aliases 'opencopilot' / 'forge-ide') on static web opens Connect Workspace setup
  for (const alias of ['awcode', 'opencopilot', 'forge-ide']) {
    calls.length = 0
    const rStatic = await dispatchHearthLaunchApp(
      alias,
      {},
      {
        ...baseHandlers,
        platformBridgeAvailable: () => false,
      },
    )
    assert.equal(rStatic, 'awcode_connect', `Expected static fallback for alias "${alias}"`)
    assert.deepEqual(calls, ['basic:connect_workspace'])
  }
})

test('HearthWebEmbed and UprizeOSApp wire openaw:launch_app for awcopilot + awcode and HearthOS labels', () => {
  const html = renderToStaticMarkup(
    React.createElement(HearthWebEmbed, {
      tier: 'hearth',
      appearance: 'hearth',
      org: '',
      onOpenBasicWindow: () => {},
      onOpenA2aStudio: () => {},
      onOpenOccupyHead: () => {},
      onOpenSwarms: () => {},
      onRunAiPrompt: () => {},
      onOpenOnboarding: () => {},
      onSwitchTier: () => {},
      onOpenCopilot: () => {},
      onLaunchAwcode: () => {},
    }),
  )
  assert.ok(html.includes('HearthOS Living Seed Desktop'))
  assert.ok(html.includes('Opening HearthOS…'))

  const embedSrc = readFile('src/components/uprize/hearth-web-embed.tsx')
  assert.ok(embedSrc.includes("d.type === 'openaw:launch_app'"))
  assert.ok(embedSrc.includes("t === 'hearthos'"))

  const appSrc = readFile('src/components/os/apps/uprize-os-app.tsx')
  assert.ok(appSrc.includes('onOpenCopilot={() => {'))
  assert.ok(appSrc.includes('setCopilotOpen(true)'))
  assert.ok(appSrc.includes('onLaunchAwcode={async (opts) => {'))
  assert.ok(appSrc.includes("'/api/awcode/launch'"))
  assert.ok(appSrc.includes("openConnectWorkspace('aither_stack')"))
})

test('public/hearth/ synced from verified aitheros-ui hearth-web carries 3-pane awcode + awcopilot IDE and HearthOS branding', () => {
  const idxHtml = readFile('public/hearth/index.html')
  const hearthJs = readFile('public/hearth/hearth.js')
  const hearthCss = readFile('public/hearth/hearth.css')

  assert.ok(idxHtml.includes('awcode + awcopilot'), 'public/hearth/index.html must expose awcode + awcopilot top bar & dock labels')
  assert.ok(idxHtml.includes('data-op-app="opencopilot"'), 'public/hearth/index.html must preserve backward-compatible opencopilot app ID')
  assert.ok(idxHtml.includes('./hearth.css?v=20270102awcode'), 'public/hearth/index.html must cache-bust hearth.css')
  assert.ok(idxHtml.includes('./hearth.js?v=20270102awcode'), 'public/hearth/index.html must cache-bust hearth.js')

  assert.ok(hearthJs.includes('AWCODE · AWCOPILOT'), 'public/hearth/hearth.js must carry 3-pane awcode + awcopilot IDE badge')
  assert.ok(hearthJs.includes('openaw:launch_app'), 'public/hearth/hearth.js must post openaw:launch_app to UprizeOS embed host')
  assert.ok(hearthJs.includes('computeIdeLineDiff'), 'public/hearth/hearth.js must include real LCS line diff preview')
  assert.ok(hearthCss.includes('.awcode-ide-grid'), 'public/hearth/hearth.css must style 3-pane .awcode-ide-grid')
})
