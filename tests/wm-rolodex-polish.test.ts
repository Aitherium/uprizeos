import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  clampWindowResizeRect,
  computeSnapZoneRect,
  cycleWindowFocusOrder,
  detectWindowSnapZone,
  orderWindowsForSwitcher,
  WINDOW_SNAP_ZONE_LABELS,
  type SwitchableWindowItem,
  type WindowSnapZone,
} from '@/lib/window-geometry'
import {
  DEFAULT_ROLODEX_ITEMS,
  normalizeLoadedRolodexItems,
  sanitizeRolodexTarget,
  validateRolodexInput,
  type RolodexItem,
} from '@/components/os/rolodex-store'
import { getAppRegistryEntry, OS_TIER_LADDER, UPRIZE_OS_APP_REGISTRY } from '@/components/os/app-registry'
import { SpatialRolodex } from '@/components/uprize/spatial-rolodex'
import { OsDrilldownModal, OsSmallActionModal } from '@/components/uprize/os-drill-modals'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('Obsidian DarkGlass design system defines canonical tokens, focus-visible rings, and reduced-motion parity', () => {
  const css = readSrc('src/app/globals.css')
  const layout = readSrc('src/app/layout.tsx')
  const page = readSrc('src/app/page.tsx')

  for (const token of [
    '--dg-bg-deep: #07080b',
    '--dg-bg-surface: #0c0e13',
    '--dg-muted: #7b8ba1',
    '--dg-radius-xs: 6px',
    '--dg-radius-sm: 8px',
    '--dg-radius-md: 12px',
    '--dg-radius-lg: 16px',
    '--dg-ease-fluid: cubic-bezier(0.22, 1, 0.36, 1)',
    '--dg-specular:',
    '--dg-focus-ring:',
    '--dg-scrollbar-thumb:',
  ]) {
    assert.ok(css.includes(token), `Missing DarkGlass token in globals.css: ${token}`)
  }

  assert.ok(css.includes(':focus-visible'), 'Global :focus-visible ring missing in globals.css')
  assert.ok(
    css.includes('@media (prefers-reduced-motion: reduce)'),
    'OS prefers-reduced-motion media query missing in globals.css',
  )
  assert.ok(css.includes('[data-reduce-motion="true"]'), 'Settings data-reduce-motion guard missing')
  assert.ok(css.includes('.dg-snap-preview'), 'Snap preview utility class missing')
  assert.equal(/SF Pro/i.test(css), false, 'Forbidden Apple SF Pro font reference found in globals.css')
  assert.equal(/Aether/i.test(css), false, 'Forbidden Aether spelling found in globals.css')
  assert.equal(/Aether/i.test(layout), false, 'Forbidden Aether spelling found in layout.tsx')
  assert.ok(page.includes('var(--dg-bg-deep,#07080b)'), 'page.tsx must use Obsidian DarkGlass canvas token')

  // Window chrome must never transition transform (keeps drag latency at 0ms)
  const winRuleMatch = css.match(/section\[data-uprize-window\]\s*\{[\s\S]*?\}/)
  assert.ok(winRuleMatch, 'section[data-uprize-window] rule missing')
  assert.equal(/\btransition:[^;]*\btransform\b/.test(winRuleMatch[0]), false)
})

test('detectWindowSnapZone recognizes edge halves, top full-canvas, and wide-screen corners cleanly', () => {
  const wideStage = { left: 0, top: 34, width: 1440, height: 806 }

  assert.equal(detectWindowSnapZone(10, 420, wideStage), 'left')
  assert.equal(detectWindowSnapZone(1432, 420, wideStage), 'right')
  assert.equal(detectWindowSnapZone(720, 42, wideStage), 'maximize')
  assert.equal(detectWindowSnapZone(12, 60, wideStage), 'top-left')
  assert.equal(detectWindowSnapZone(1430, 60, wideStage), 'top-right')
  assert.equal(detectWindowSnapZone(12, 810, wideStage), 'bottom-left')
  assert.equal(detectWindowSnapZone(1430, 810, wideStage), 'bottom-right')
  assert.equal(detectWindowSnapZone(720, 420, wideStage), null)
  assert.equal(detectWindowSnapZone(-120, 420, wideStage), null)

  // Narrow viewport degrades corner hits cleanly into full left/right halves
  const narrowStage = { left: 0, top: 0, width: 720, height: 600 }
  assert.equal(detectWindowSnapZone(8, 30, narrowStage), 'left')
  assert.equal(detectWindowSnapZone(714, 570, narrowStage), 'right')
})

test('computeSnapZoneRect partitions left/right halves and quarters with zero overlap or clipping', () => {
  const opts = { vw: 1440, vh: 900, showWindowStrip: false, showAdaptiveBar: true }
  const left = computeSnapZoneRect('left', false, opts)
  const right = computeSnapZoneRect('right', false, opts)
  assert.equal(left.maximized, false)
  assert.equal(right.maximized, false)
  assert.equal(left.x, 8)
  assert.ok(left.x + left.w + 8 <= right.x + 1, 'Left and right halves must keep a clean split gutter')
  assert.ok(right.x + right.w <= 1432, 'Right half must not overflow right stage edge')
  assert.equal(left.h, right.h)

  const tl = computeSnapZoneRect('top-left', false, opts)
  const bl = computeSnapZoneRect('bottom-left', false, opts)
  assert.ok(tl.y + tl.h < bl.y, 'Top-left and bottom-left quarters must not overlap vertically')

  const maxRect = computeSnapZoneRect('maximize', false, opts)
  assert.equal(maxRect.maximized, true)

  const center = computeSnapZoneRect('center', false, opts)
  assert.equal(center.maximized, false)
  assert.ok(center.x >= 8 && center.y >= 8)
  assert.ok(center.x + center.w <= 1432)

  // Every zone has a human-readable label
  for (const z of Object.keys(WINDOW_SNAP_ZONE_LABELS) as WindowSnapZone[]) {
    assert.ok(WINDOW_SNAP_ZONE_LABELS[z].length > 3)
  }

  // Resize clamping prevents overflowing bottom/right stage edges
  const clamped = clampWindowResizeRect({ x: 900, y: 500, w: 900, h: 700 }, false, opts)
  assert.ok(clamped.x + clamped.w <= 1432)
  assert.ok(clamped.y + clamped.h <= 798)
})

test('orderWindowsForSwitcher and cycleWindowFocusOrder follow deterministic MRU z-order across tiers', () => {
  const wins: SwitchableWindowItem[] = [
    { id: 'files', kind: 'os', title: 'Files', z: 31, minimized: false },
    { id: 'ai_1', kind: 'ai', title: 'Budget', z: 45, minimized: false },
    { id: 'terminal', kind: 'os', title: 'Terminal', z: 50, minimized: true },
    { id: 'head_crm', kind: 'hydra', title: 'CRM', z: 38, minimized: false },
  ]

  const ordered = orderWindowsForSwitcher(wins)
  assert.deepEqual(
    ordered.map((w) => `${w.kind}:${w.id}`),
    ['ai:ai_1', 'hydra:head_crm', 'os:files', 'os:terminal'],
  )

  assert.equal(cycleWindowFocusOrder(wins, 'ai:ai_1', 1)?.id, 'head_crm')
  assert.equal(cycleWindowFocusOrder(wins, 'os:terminal', 1)?.id, 'ai_1')
  assert.equal(cycleWindowFocusOrder(wins, 'ai:ai_1', -1)?.id, 'terminal')
  assert.equal(cycleWindowFocusOrder([], null, 1), null)
})

test('Rolodex store sanitization, synchronous validation, and corrupted storage recovery fail closed', () => {
  assert.equal(sanitizeRolodexTarget('app', 'server_manager'), 'server_manager')
  assert.equal(sanitizeRolodexTarget('app', '../bad'), null)
  assert.equal(sanitizeRolodexTarget('url', 'https://fairies.space/'), 'https://fairies.space/')
  assert.equal(sanitizeRolodexTarget('url', '/local-route'), '/local-route')
  assert.equal(sanitizeRolodexTarget('url', '//evil.example'), null)
  assert.equal(sanitizeRolodexTarget('url', 'javascript:alert(1)'), null)

  const badTitle = validateRolodexInput({
    title: '   ',
    kind: 'url',
    target: 'https://fairies.space',
    deck: 'Custom',
  })
  assert.equal(badTitle.ok, false)

  const badUrl = validateRolodexInput({
    title: 'Test',
    kind: 'url',
    target: 'javascript:void(0)',
    deck: 'Custom',
  })
  assert.equal(badUrl.ok, false)

  const good = validateRolodexInput({
    title: '  Aither Docs  ',
    subtitle: '  Reference  ',
    kind: 'url',
    target: 'https://docs.aitherium.com/',
    deck: 'Ops',
  })
  assert.equal(good.ok, true)
  if (good.ok) {
    assert.equal(good.title, 'Aither Docs')
    assert.equal(good.subtitle, 'Reference')
  }

  // Corrupted storage entries are stripped; completely invalid storage falls back to defaults
  const recovered = normalizeLoadedRolodexItems([
    null,
    { id: 'bad', title: 'XSS', kind: 'url', target: 'javascript:alert(1)', deck: 'Custom', favorite: true },
    { id: 'pin_ok', title: 'Valid Pin', kind: 'url', target: 'https://fairies.space', deck: 'Create', favorite: true },
  ])
  assert.equal(recovered.length, 1)
  assert.equal(recovered[0].id, 'pin_ok')
  assert.equal(normalizeLoadedRolodexItems('not-an-array').length, DEFAULT_ROLODEX_ITEMS.length)
})

test('SpatialRolodex renders Open Windows switching deck, quick strip, and wrap-safe native apps without clipping', () => {
  const items: RolodexItem[] = [
    {
      id: 'up_basic_terminal',
      title: 'Terminal',
      subtitle: 'Interactive command shell',
      kind: 'app',
      target: 'terminal',
      deck: 'Ops',
      favorite: true,
      order: 0,
    },
    {
      id: 'pin_custom_dash',
      title: 'Aither Ops Board',
      subtitle: 'Pinned dashboard',
      kind: 'url',
      target: 'https://fairies.space/',
      deck: 'Custom',
      favorite: true,
      order: 1,
    },
  ]

  const openWindows = [
    { id: 'files', title: 'Files', kind: 'os' as const, focused: true, minimized: false },
    { id: 'ai_1', title: 'Q4 Forecast', kind: 'ai' as const, focused: false, minimized: true },
  ]

  const htmlFav = renderToStaticMarkup(
    React.createElement(SpatialRolodex, {
      open: true,
      items,
      openWindows,
      nativeApps: [
        { id: 'awsh', name: 'awsh', kind: 'cli', subtitle: 'Shell', tiers: ['uprizeos', 'fairies'], running: true },
        { id: 'strata', name: 'AitherStrata', kind: 'desktop', subtitle: 'Files', tiers: ['uprizeos'], running: false },
      ],
      syncState: 'local',
      accentHex: '#38BDF8',
      activeDeck: 'favorites',
      onDeckChange: () => {},
      onClose: () => {},
      onLaunch: () => {},
      onFocusWindow: () => {},
      onCloseWindow: () => {},
      onToggleFavorite: () => {},
      onAddItem: () => null,
      onRemoveItem: () => {},
    }),
  )
  assert.ok(htmlFav.includes('role="dialog"'))
  assert.ok(htmlFav.includes('Open (2)'))
  assert.ok(htmlFav.includes('data-rolodex-open-strip="true"'))
  assert.ok(htmlFav.includes('Q4 Forecast'))
  assert.ok(htmlFav.includes('Delete pinned card'))
  assert.ok(htmlFav.includes('flex-wrap'), 'Native app strip must wrap cleanly instead of hard-clipping')
  assert.equal(htmlFav.includes('transition-all'), false, 'Avoid heavy transition-all on Rolodex cards')
  assert.equal(/Aether/i.test(htmlFav), false)

  const htmlOpen = renderToStaticMarkup(
    React.createElement(SpatialRolodex, {
      open: true,
      items,
      openWindows,
      syncState: 'local',
      accentHex: '#38BDF8',
      activeDeck: 'open',
      onDeckChange: () => {},
      onClose: () => {},
      onLaunch: () => {},
      onFocusWindow: () => {},
      onCloseWindow: () => {},
      onToggleFavorite: () => {},
      onAddItem: () => null,
      onRemoveItem: () => {},
    }),
  )
  assert.ok(htmlOpen.includes('Focused'))
  assert.ok(htmlOpen.includes('Focus ↵'))
  assert.ok(htmlOpen.includes('Minimized'))
  assert.ok(htmlOpen.includes('Select'))

  const htmlMinCentered = renderToStaticMarkup(
    React.createElement(SpatialRolodex, {
      open: true,
      items,
      openWindows: [openWindows[1]],
      syncState: 'local',
      accentHex: '#38BDF8',
      activeDeck: 'open',
      onDeckChange: () => {},
      onClose: () => {},
      onLaunch: () => {},
      onFocusWindow: () => {},
      onCloseWindow: () => {},
      onToggleFavorite: () => {},
      onAddItem: () => null,
      onRemoveItem: () => {},
    }),
  )
  assert.ok(htmlMinCentered.includes('Restore ↵'))
})

test('OsDrilldownModal and OsSmallActionModal render smooth DarkGlass backdrop, accessible dialog semantics, and clean actions', () => {
  const drillHtml = renderToStaticMarkup(
    React.createElement(OsDrilldownModal, {
      open: true,
      title: 'Aither Cluster Node',
      subtitle: 'dgx-spark · sovereign fabric',
      statusBadge: 'Healthy',
      metadata: [{ label: 'Tier', value: 'FAIRIES', mono: true }],
      description: 'Active inference node ready for local tasks.',
      subItems: [{ id: 's1', title: 'KV Cache', badge: 'Warm', subtitle: '3FS attached' }],
      childWindowActions: [{ id: 'a1', label: 'Open Console', onClick: () => {} }],
      onClose: () => {},
      onEdit: () => {},
      onRemove: () => {},
    }),
  )
  assert.ok(drillHtml.includes('data-drilldown-backdrop="true"'))
  assert.ok(drillHtml.includes('dg-modal-backdrop'))
  assert.ok(drillHtml.includes('dg-modal-surface'))
  assert.ok(drillHtml.includes('data-drilldown-modal="true"'))
  assert.ok(drillHtml.includes('aria-modal="true"'))
  assert.ok(drillHtml.includes('var(--dg-bg-deep'))
  assert.ok(drillHtml.includes('Open Console'))
  assert.equal(/Aether/i.test(drillHtml), false)

  const actionHtml = renderToStaticMarkup(
    React.createElement(OsSmallActionModal, {
      open: true,
      title: 'Confirm Action',
      subtitle: 'Dry-run verified',
      onClose: () => {},
      children: React.createElement('p', null, 'Proceed with update'),
    }),
  )
  assert.ok(actionHtml.includes('data-action-modal="true"'))
  assert.ok(actionHtml.includes('dg-modal-backdrop'))
  assert.ok(actionHtml.includes('dg-modal-surface'))
  assert.ok(actionHtml.includes('Proceed with update'))
})

test('uprize-os-app WM contracts: snap preview, Alt+Tab switcher, non-overlapping bottom pills, clean placeholders, and registry completeness', () => {
  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')

  assert.ok(appSrc.includes('data-uprize-snap-preview={snapPreviewZone}'))
  assert.ok(appSrc.includes('data-uprize-window-switcher="true"'))
  assert.ok(appSrc.includes('clampWindowResizeRect'))
  assert.ok(appSrc.includes('detectWindowSnapZone'))
  assert.ok(appSrc.includes('cycleWindowFocusOrder'))
  assert.ok(appSrc.includes("hasActiveWindow ? 'pointer-events-none translate-y-3 opacity-0'"))
  assert.ok(appSrc.includes('openWindows={waybarWindows}'))
  assert.equal(appSrc.includes('rgba(56, 189, 248'), false, 'Broken Tailwind space inside rgba() shadow class')
  assert.equal(appSrc.includes(':9452'), false, 'Raw :9452 port should not appear in user-facing UI text')
  assert.equal(appSrc.includes(':9455'), false, 'Raw :9455 port should not appear in user-facing UI text')
  assert.ok(appSrc.includes('w-max max-w-[92vw]'), 'Hydra verb ribbon must use w-max max-w-[92vw] so 1280x800 never clips Knowledge')
  assert.ok(appSrc.includes('right-12 top-1/2'), 'Hydra Ops Pulse card must clear right-edge Copilot tab at 1280x800')
  assert.ok(appSrc.includes('onSelectOsTier={(tier) => void handleSwitchStage(tier)}'), 'WaybarTopBar must receive direct onSelectOsTier handler')
  assert.equal(appSrc.includes('hover:brightness-110'), false, 'Replace harsh hover:brightness-110 flash with calm DarkGlass hover elevation')
  assert.equal(appSrc.includes('text-slate-600'), false, 'Verb key hints must meet WCAG AA+ contrast via --dg-muted')
  assert.ok(appSrc.includes('left-3 z-30 hidden items-center gap-0.5 rounded-full border p-1 font-sans text-[10.5px]'), 'Stage pill must stay compact below 1400px to clear centered Hearth dock at 1280x800')
  assert.ok(appSrc.includes('hidden min-[1400px]:inline">{activeDarkglassPreset.short}'), 'Theme swatch label must collapse cleanly below 1400px')

  // Registry completeness & tier ladder integrity
  assert.equal(OS_TIER_LADDER.length, 4)
  assert.ok(UPRIZE_OS_APP_REGISTRY.length >= 14)
  assert.equal(getAppRegistryEntry('connect_workspace')?.title, 'Connect Workspace')
  assert.equal(getAppRegistryEntry('platform_command')?.edition, 'fairies')
})

test('Wave 1A performance contracts: code-splitting, throttled GPU/telemetry/AG-UI updates, particle tier guard, trimmed blur, and CSS containment', () => {
  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  const rolodexSrc = readSrc('src/components/uprize/spatial-rolodex.tsx')
  const modalsSrc = readSrc('src/components/uprize/os-drill-modals.tsx')
  const css = readSrc('src/app/globals.css')

  // 1. Dynamic code-splitting for closed-by-default heavy windows/overlays/WebGL surfaces
  assert.ok(appSrc.includes("import dynamic from 'next/dynamic'"))
  for (const mod of [
    "import('../../uprize/spatial-rolodex')",
    "import('../../uprize/spatial-copilot-drawer')",
    "import('../../uprize/extension-store-drawer')",
    "import('../../uprize/aither-cortana-brain-drawer')",
    "import('../../uprize/xr-spatial-hud')",
    "import('../../uprize/radial-quick-menu')",
    "import('../../uprize/agent-work-beadspace')",
    "import('../../uprize/shadowbroker-earth-globe')",
    "import('../../uprize/neuralnet-universe-canvas')",
    "import('../../uprize/dynamic-ai-windows')",
    "import('../../uprize/uprize-onboarding')",
    "import('../../uprize/server-oobe-modal')",
    "import('../../uprize/occupysaas-suite-window')",
    "import('../../uprize/hydra-desk-rail')",
    "import('../../uprize/aether-particle-field')",
  ]) {
    assert.ok(appSrc.includes(mod), `Expected next/dynamic code split for ${mod}`)
  }

  // 2. Eliminate 600ms root re-render storm & WebGL2 mount on non-FAIRIES tiers
  assert.equal(appSrc.includes('onStats={setGpuStats}'), false, 'Raw unthrottled setGpuStats prop must not be passed to AetherParticleField')
  assert.ok(appSrc.includes('onStats={handleGpuStats}'), 'AetherParticleField must use throttled/deduped handleGpuStats')
  assert.ok(appSrc.includes('shallowEqualRecords'), 'Telemetry state setters must dedupe unchanged payloads via shallowEqualRecords')
  assert.ok(
    appSrc.includes("{!nativeHidden && isSpatialParticleTier && workspace !== 2 && !(xrGlassMode && xrOptics.backdrop === 'void_focus') && ("),
    'AetherParticleField must only mount on active FAIRIES particle tier (zero WebGL2 context on non-FAIRIES tiers)',
  )

  // 3. Visibility-aware pollers & batched AG-UI bus subscription (zero raw setInterval pollers)
  assert.ok(appSrc.includes('scheduleVisibilityAwareInterval'), 'Root pollers must use scheduleVisibilityAwareInterval')
  assert.ok(appSrc.includes('agUiBus.subscribeBatched('), 'Root AG-UI pulse subscription must use agUiBus.subscribeBatched')
  assert.equal(appSrc.includes('agUiBus.subscribe('), false, 'Unbatched agUiBus.subscribe must not remain in uprize-os-app')
  assert.equal(appSrc.includes('window.setInterval('), false, 'Raw window.setInterval pollers must be migrated to scheduleVisibilityAwareInterval')

  // 4. Conditional mount gating for closed overlays so dynamic chunks stay 0KB until opened
  assert.ok(appSrc.includes('{rolodexOpen && (\n      <SpatialRolodex'))
  assert.ok(appSrc.includes('{extensionsOpen && (\n      <ExtensionStoreDrawer'))
  assert.ok(appSrc.includes('{brainOpen && (\n      <AitherBrainDrawer'))
  assert.ok(appSrc.includes('{radialOpen && (\n      <RadialQuickMenu'))
  assert.ok(appSrc.includes('{onboardingOpen && (\n      <UprizeOnboardingModal'))
  assert.ok(appSrc.includes('{serverOobeOpen && (\n      <ServerOobeModal'))
  assert.ok(appSrc.includes('{tierAiWindows.length > 0 && (\n        <DynamicAiWindowHost'))

  // 5. GPU compositor blur trim (zero backdrop-blur-2xl / backdrop-blur-xl overdraw)
  assert.equal(appSrc.includes('backdrop-blur-2xl'), false, 'Trim backdrop-blur-2xl in uprize-os-app.tsx')
  assert.equal(appSrc.includes('backdrop-blur-xl'), false, 'Trim backdrop-blur-xl in uprize-os-app.tsx')
  assert.equal(rolodexSrc.includes('backdrop-blur-2xl'), false, 'Trim backdrop-blur-2xl in spatial-rolodex.tsx')
  assert.equal(rolodexSrc.includes('backdrop-blur-xl'), false, 'Trim backdrop-blur-xl in spatial-rolodex.tsx')
  assert.equal(modalsSrc.includes('backdrop-blur-2xl'), false, 'Trim nested backdrop-blur-2xl in os-drill-modals.tsx')

  // 6. CSS layout/paint containment on OS windows & overflow-contained chrome (without clipping stage-pill theme popover)
  const winRuleMatch = css.match(/section\[data-uprize-window\]\s*\{[\s\S]*?\}/)
  assert.ok(winRuleMatch && winRuleMatch[0].includes('contain: layout paint;'), 'section[data-uprize-window] must declare contain: layout paint')
  assert.ok(css.includes('[data-uprize-window-strip="true"] {\n  contain: layout paint;'))
  assert.equal(
    /\[data-uprize-stage-pill="true"\][^{]*\{[^}]*contain:\s*[^;]*paint/.test(css),
    false,
    'Never apply contain: paint on stage pill because its upward theme popover overflows it',
  )
})

test('Wave 3B root-shell tier propagation passes activeOsTier explicitly to HomeOsOpenAwSurface, UprizeBasicWindowHost, SpatialCopilotDrawer, and AitherBrainDrawer', () => {
  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')

  assert.match(
    appSrc,
    /<HomeOsOpenAwSurface[\s\S]{0,220}tier=\{activeOsTier\}/,
    'HomeOsOpenAwSurface must receive explicit tier={activeOsTier}',
  )
  assert.match(
    appSrc,
    /<UprizeBasicWindowHost[\s\S]{0,260}activeTier=\{activeOsTier\}/,
    'UprizeBasicWindowHost must receive explicit activeTier={activeOsTier}',
  )
  assert.match(
    appSrc,
    /<SpatialCopilotDrawer[\s\S]{0,220}tier=\{activeOsTier\}/,
    'SpatialCopilotDrawer must receive explicit tier={activeOsTier}',
  )
  assert.match(
    appSrc,
    /<AitherBrainDrawer[\s\S]{0,220}tier=\{activeOsTier\}/,
    'AitherBrainDrawer must receive explicit tier={activeOsTier}',
  )
})
