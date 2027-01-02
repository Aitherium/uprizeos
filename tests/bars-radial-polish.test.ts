import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  WAYBAR_OS_TIERS,
  WaybarTopBar,
  getWaybarOsTierSpec,
  type UprizeOsTier,
  type WaybarTopBarProps,
} from '@/components/uprize/waybar-top-bar'
import {
  AdaptiveActionBar,
  MemoAdaptiveActionBar,
  computeNextActionBarLane,
  getAvailableActionBarLanes,
  type AdaptiveActionBarProps,
} from '@/components/uprize/adaptive-action-bar'
import {
  ADAPTIVE_BAR_STORAGE_KEY,
  ADAPTIVE_TIER_META,
  createDefaultAdaptiveBarState,
  formatAdaptiveTierLabel,
  loadAdaptiveBarState,
  rankAdaptiveCatalog,
  recordAdaptiveUsage,
  resetAdaptiveLearned,
  setAdaptiveBarEnabled,
  toggleAdaptivePin,
} from '@/components/uprize/adaptive-bar-store'
import {
  RadialQuickMenu,
  SuperAltChordHud,
  resolveRadialPointerHit,
  truncateRadialLabel,
  type RadialPrimaryWedge,
} from '@/components/uprize/radial-quick-menu'
import {
  HYDRA_10_HEADS,
  UprizeBentoCommandCenter,
  groupHydraHeadsByDomain,
} from '@/components/uprize/uprize-bento-command'
import {
  HYDRA_DESK_BUSINESS_GROUPS,
  HydraDeskRail,
  filterHydraDeskGroups,
} from '@/components/uprize/hydra-desk-rail'
import { OFFLINE_AWDIVE_STATUS } from '@/components/uprize/awdive-bridge'

const ROOT = process.cwd()

function readOwned(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

function makeWaybarProps(overrides: Partial<WaybarTopBarProps> = {}): WaybarTopBarProps {
  const noop = () => {}
  return {
    accentHex: '#38bdf8',
    workspace: 1,
    shellMode: 'hydra',
    dateTimeText: 'Wed 30 Dec 17:45',
    openWindows: [{ id: 'files', title: 'Files', kind: 'os', focused: true, minimized: false }],
    voiceListening: false,
    voiceTranscript: '',
    ttsEnabled: true,
    fieldOnly: false,
    activeAgentsCount: 4,
    totalBeadsCount: 16,
    computePct: 38,
    taskCount: 2,
    densityLabel: '524K',
    fps: 60,
    sceneName: 'Torus',
    rolodexOpen: false,
    radialOpen: false,
    copilotOpen: false,
    quotaLabel: '$0 · 40/40',
    quotaTitle: 'Local Sovereign Quota',
    awdiveStatus: OFFLINE_AWDIVE_STATUS,
    onSelectWorkspace: noop,
    onSpawnDynamicApp: noop,
    onSelectShellMode: noop,
    onOpenFiles: noop,
    onOpenTerminal: noop,
    onOpenBrowser: noop,
    onOpenSettings: noop,
    onFocusWindow: noop,
    onToggleVoice: noop,
    onToggleTts: noop,
    onToggleFieldOnly: noop,
    onToggleRolodex: noop,
    onToggleRadial: noop,
    onToggleCopilot: noop,
    onOpenTaskDrawer: noop,
    onOpenOnboarding: noop,
    onCycleDensity: noop,
    onCycleScene: noop,
    onShowDesktop: noop,
    onOpenBackends: noop,
    onOpenServerManager: noop,
    onOpenA2aStudio: noop,
    onOpenConnectWorkspace: noop,
    activeOsTier: 'uprizeos',
    ...overrides,
  }
}

test('WaybarTopBar renders effortless 4-tier OS switcher pill with active highlight across all 4 tiers and zero port clutter', () => {
  assert.equal(WAYBAR_OS_TIERS.length, 4)

  const tiers: UprizeOsTier[] = ['hearth', 'aitheros', 'uprizeos', 'fairies']
  for (const tier of tiers) {
    const spec = getWaybarOsTierSpec(tier)
    const html = renderToStaticMarkup(
      React.createElement(
        WaybarTopBar,
        makeWaybarProps({
          activeOsTier: tier,
          pulseStatus:
            tier === 'fairies'
              ? { painLevel: 'none', activePain: 0, servicesOnline: 43, servicesTotal: 43, live: true }
              : undefined,
        }),
      ),
    )

    assert.ok(html.includes('data-waybar-os-tier-switcher="true"'), `Missing switcher pill on ${tier}`)
    assert.ok(html.includes(`data-waybar-tier="${tier}"`), `Missing active tier attr on ${tier}`)
    assert.ok(html.includes(spec.label), `Missing active tier label ${spec.label}`)

    // Active tier button carries aria-current="true", others do not
    const activeBtnRe = new RegExp(`data-waybar-tier-btn="${tier}"[^>]*aria-current="true"`)
    assert.match(html, activeBtnRe, `Active tier ${tier} must have aria-current="true"`)
    for (const other of tiers) {
      if (other === tier) continue
      const otherActiveRe = new RegExp(`data-waybar-tier-btn="${other}"[^>]*aria-current="true"`)
      assert.equal(otherActiveRe.test(html), false, `Inactive tier ${other} must not have aria-current="true"`)
    }

    // Zero raw port tags on default surface
    for (const rawPort of [':8224', ':47931', ':8205', ':8132', ':9445', ':9443', ':9446', ':9452']) {
      assert.equal(html.includes(rawPort), false, `Raw port ${rawPort} leaked in Waybar (${tier})`)
    }
    assert.ok(html.includes('tabular-nums'), 'Clock/telemetry should use tabular-nums')
  }

  // Verify 1280px/1440px right-cluster anti-collision safeguards in source
  const waybarSrc = readOwned('src/components/uprize/waybar-top-bar.tsx')
  assert.ok(waybarSrc.includes('hidden 2xl:inline">Setup</span>'), 'Setup text must collapse cleanly below 2xl')
  assert.ok(waybarSrc.includes('hidden text-[#7b8ba1] 2xl:inline">{computePct}%</span>'), 'Compute % must collapse cleanly below 2xl')
  assert.equal(waybarSrc.includes(':9452'), false, 'No raw :9452 port text in waybar-top-bar.tsx')
  assert.equal(waybarSrc.includes(':8224'), false, 'No raw :8224 port text in waybar-top-bar.tsx')
})

test('AdaptiveActionBar preserves b3c5257 anti-crowding, renders active-app indicators, DarkGlass popover & direct-call safety', () => {
  const events: string[] = []
  const props: AdaptiveActionBarProps = {
    brandGlyph: '▲',
    lane: 'ring',
    laneTitle: 'HYDRA DESK · 10-HEAD',
    subDeckLabel: 'HYDRA F1–F10',
    subDeckIndex: 0,
    subDeckCount: 2,
    accentHex: '#34d399',
    hasActiveWindow: true,
    slots: [
      {
        key: 'F1',
        id: 'hd_brief',
        icon: '◎',
        label: 'Morning Brief',
        hint: '60s Hydra Ops T0/T1/T2',
        accent: '#f5a642',
        highlight: true,
        onRun: () => events.push('run:F1'),
      },
    ],
    openWindows: [
      { appId: 'os:files', title: 'Files', minimized: false, focused: true, kind: 'os' },
      { appId: 'os:terminal', title: 'Terminal', minimized: true, focused: false, kind: 'os' },
    ],
    contextBadge: {
      windowLabel: 'Files',
      privacyLabel: 'local',
      sensitive: false,
      frozen: true,
      stepsCount: 3,
      onSelectContextLane: () => events.push('ctx'),
    },
    quotaBadge: {
      label: '$0 · 40/40',
      title: 'Local Sovereign Quota',
      onOpenBackends: () => events.push('quota'),
    },
    adaptiveControls: {
      enabled: true,
      popoverOpen: true,
      scopeLabel: 'UPRIZEOS · w/acme',
      items: [
        {
          id: 'salescompel',
          label: 'SalesCompel',
          icon: '◈',
          hint: 'CRM Pipeline',
          accent: '#38bdf8',
          count: 4,
          pinned: true,
          onRun: () => events.push('item:salescompel'),
          onTogglePin: () => events.push('pin:salescompel'),
        },
      ],
      onTogglePopover: () => events.push('togglePopover'),
      onToggleEnabled: (next) => events.push(`enabled:${next}`),
      onResetLearned: () => events.push('reset'),
    },
    onOpenRadial: () => events.push('radial'),
    onFocusWindow: (id) => events.push(`focus:${id}`),
    onCloseWindow: (id) => events.push(`close:${id}`),
    onFlipHorizontal: (d) => events.push(`flipH:${d}`),
    onSelectLane: (l) => events.push(`lane:${l}`),
    onFlipVertical: (d) => events.push(`flipV:${d}`),
  }

  // Must remain callable directly without hooks throwing
  const directTree = AdaptiveActionBar(props)
  assert.ok(React.isValidElement(directTree))

  const html = renderToStaticMarkup(React.createElement(AdaptiveActionBar, props))
  assert.ok(html.includes('data-active-app-indicator="os:files"'), 'Focused window must render crisp active-app indicator')
  assert.ok(html.includes('data-window-state="focused"'))
  assert.ok(html.includes('data-window-state="minimized"'))
  assert.ok(html.includes('data-adaptive-lane-prev="true"'))
  assert.ok(html.includes('data-adaptive-lane-next="true"'))
  assert.ok(html.includes('data-adaptive-subdeck-label="true"'))
  assert.ok(html.includes('data-adaptive-slots-track="true"'), 'Slots track must expose right-edge fade marker')
  assert.ok(html.includes('linear-gradient(to right'), 'Slots track must apply smooth right-edge fade mask')
  assert.ok(html.includes('role="dialog"'), 'Adaptive popover must expose role="dialog"')
  assert.ok(html.includes('role="switch"'), 'Adaptive ON/OFF toggle must expose role="switch"')
  assert.equal(html.includes('brightness-110'), false, 'Avoid harsh brightness-110 hover flash')
  assert.equal(html.includes('border-dashed'), false, 'Minimized chip must avoid harsh dashed border')
  assert.equal(html.includes('#1E2330'), false, 'Adaptive popover must use DarkGlass hairlines instead of solid #1E2330')

  // Lane skipping parity when idle
  assert.equal(getAvailableActionBarLanes(false).some((l) => l.id === 'window'), false)
  assert.equal(computeNextActionBarLane('ring', 1, false), 'agents')
  assert.equal(computeNextActionBarLane('window', 1, false), 'agents')
  assert.equal(computeNextActionBarLane('ring', 1, true), 'window')
})

test('adaptive-bar-store sanitizes corrupt storage, applies half-life recency, preserves pins, and honors enabled=false', () => {
  assert.equal(formatAdaptiveTierLabel('hearth'), 'HearthOS')
  assert.equal(formatAdaptiveTierLabel('aitheros'), 'AitherOS')
  assert.equal(formatAdaptiveTierLabel('uprizeos'), 'UprizeOS')
  assert.equal(formatAdaptiveTierLabel('fairies'), 'FAIRIES')
  assert.equal(ADAPTIVE_TIER_META.hearth.accent, '#f5a642')

  // Corrupt storage sanitization
  const origWin = (globalThis as { window?: unknown }).window
  try {
    const store = new Map<string, string>()
    ;(globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    }
    store.set(
      ADAPTIVE_BAR_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        enabled: true,
        tiers: {
          'uprizeos::acme': {
            counts: { salescompel: 3, bad: -5, nan: 'nope' },
            lastUsed: { salescompel: 1_700_000_000_000 },
            pinned: ['gidora', 'gidora', '', 123],
          },
        },
      }),
    )
    const loaded = loadAdaptiveBarState()
    assert.deepEqual(loaded.tiers['uprizeos::acme'].pinned, ['gidora'])
    assert.deepEqual(loaded.tiers['uprizeos::acme'].counts, { salescompel: 3 })

    // Half-life recency tie-breaker + pin precedence + enabled=false freeze
    const now = 1_800_000_000_000
    let state = createDefaultAdaptiveBarState()
    state = recordAdaptiveUsage(state, 'uprizeos', 'acme', 'servidora', now - 48 * 3600 * 1000)
    state = recordAdaptiveUsage(state, 'uprizeos', 'acme', 'datawell', now - 60 * 1000)
    state = toggleAdaptivePin(state, 'uprizeos', 'acme', 'zeroauthy')

    const rankedEnabled = rankAdaptiveCatalog('uprizeos', 'acme', state, now)
    assert.equal(rankedEnabled[0].id, 'zeroauthy', 'Pinned item must rank first')
    const datawellIdx = rankedEnabled.findIndex((i) => i.id === 'datawell')
    const servidoraIdx = rankedEnabled.findIndex((i) => i.id === 'servidora')
    assert.ok(datawellIdx < servidoraIdx, 'More recently used item must outrank stale tie')

    // Disabled learning keeps pins at top but freezes learned reordering
    const disabled = setAdaptiveBarEnabled(state, false)
    const rankedDisabled = rankAdaptiveCatalog('uprizeos', 'acme', disabled, now)
    assert.equal(rankedDisabled[0].id, 'zeroauthy', 'Pinned item remains pinned when learning is OFF')
    assert.equal(rankedDisabled[1].id, 'salescompel', 'Default catalog order resumes when learning is OFF')

    // Reset learned clears counts but preserves pins
    const reset = resetAdaptiveLearned(state, 'uprizeos', 'acme')
    assert.deepEqual(reset.tiers['uprizeos::acme'].pinned, ['zeroauthy'])
    assert.deepEqual(reset.tiers['uprizeos::acme'].counts, {})
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('RadialQuickMenu angular hit-detection (deadzone, wedges, petals), truncation, and SSR dialog/HUD markup', () => {
  // Forgiving center deadzone
  assert.deepEqual(resolveRadialPointerHit(0, 0, 6, 0, 3), { zone: 'deadzone' })
  assert.deepEqual(resolveRadialPointerHit(40, 30, 6, 0, 3), { zone: 'deadzone' })

  // 12 o'clock (dx=0, dy=-150) => wedge 0; 6 o'clock (dx=0, dy=150) => wedge 3
  assert.deepEqual(resolveRadialPointerHit(0, -150, 6, 0, 3), { zone: 'wedge', wedgeIdx: 0 })
  assert.deepEqual(resolveRadialPointerHit(0, 150, 6, 0, 3), { zone: 'wedge', wedgeIdx: 3 })

  // Tier-2 outer petal directly above center (wedge 0 active, 3 petals => middle petal idx 1)
  assert.deepEqual(resolveRadialPointerHit(0, -250, 6, 0, 3), { zone: 'petal', petalIdx: 1 })
  // Far outside wheel
  assert.deepEqual(resolveRadialPointerHit(400, 0, 6, 0, 3), { zone: 'outside' })

  // Label truncation
  assert.equal(truncateRadialLabel('Short', 14), 'Short')
  assert.equal(truncateRadialLabel('Very Long Radial Label Name', 12), 'Very Long R…')

  const noop = () => {}
  const wedges: RadialPrimaryWedge[] = [
    {
      id: 'ask',
      index: 1,
      label: 'Ask Aither',
      sub: 'Voice & AI Apps',
      icon: '✦',
      color: '#38bdf8',
      onDefault: noop,
      children: [
        { id: 'c1', label: 'Voice Ask', hint: 'Alt+V', icon: '◎', onRun: noop },
        { id: 'c2', label: 'Copilot', hint: 'Alt+C', icon: '◈', onRun: noop },
      ],
    },
    {
      id: 'apps',
      index: 2,
      label: 'Apps',
      sub: 'Launch',
      icon: '⊞',
      color: '#34d399',
      onDefault: noop,
      children: [],
    },
  ]

  assert.equal(
    renderToStaticMarkup(
      React.createElement(RadialQuickMenu, { open: false, wedges, accentHex: '#38bdf8', onClose: noop }),
    ),
    '',
  )

  const openHtml = renderToStaticMarkup(
    React.createElement(RadialQuickMenu, { open: true, wedges, accentHex: '#38bdf8', onClose: noop }),
  )
  assert.ok(openHtml.includes('data-radial-quick-menu="true"'))
  assert.ok(openHtml.includes('role="dialog"'))
  assert.ok(openHtml.includes('aria-modal="true"'))
  assert.ok(openHtml.includes('data-radial-wedge="ask"'))
  assert.ok(openHtml.includes('data-radial-petal="c1"'))
  assert.ok(openHtml.includes('Ask Aither'))
  assert.ok(openHtml.includes('1 · Voice &amp; AI Apps'), '15-char wedge subtitle must render unclipped')

  const hudHtml = renderToStaticMarkup(
    React.createElement(SuperAltChordHud, { visible: true, accentHex: '#38bdf8' }),
  )
  assert.ok(hudHtml.includes('data-super-alt-chord-hud="true"'))
  assert.ok(hudHtml.includes('Navigation'))
  assert.ok(hudHtml.includes('AI &amp; Spatial'))
  assert.ok(hudHtml.includes('Windows'))
  assert.equal(
    renderToStaticMarkup(React.createElement(SuperAltChordHud, { visible: false, accentHex: '#38bdf8' })),
    '',
  )
})

test('UprizeBentoCommandCenter groups domains cleanly and HydraDeskRail supports slim collapsible mode & filtering', () => {
  const allGrouped = groupHydraHeadsByDomain(HYDRA_10_HEADS, 'all')
  assert.equal(allGrouped.matched.length, 10)
  assert.equal(allGrouped.others.length, 0)

  const revGrouped = groupHydraHeadsByDomain(HYDRA_10_HEADS, 'revenue')
  assert.equal(revGrouped.matched.length, 2)
  assert.equal(revGrouped.others.length, 8)
  assert.deepEqual(
    revGrouped.matched.map((h) => h.id),
    ['salescompel', 'greetwell'],
  )

  const noop = () => {}
  const bentoHtml = renderToStaticMarkup(
    React.createElement(UprizeBentoCommandCenter, {
      org: 'acme',
      onOpenBasicWindow: noop,
      onOpenOccupyHead: noop,
      onOpenA2aStudio: noop,
      onOpenHydraDrawer: noop,
      onOpenSwarms: noop,
      onRunAiPrompt: noop,
    }),
  )
  assert.ok(bentoHtml.includes('data-uprize-bento-command="true"'))
  assert.ok(bentoHtml.includes('data-bento-group="primary"'))
  assert.ok(bentoHtml.includes('role="tablist"'))
  assert.equal(bentoHtml.includes('🐝'), false, 'Bento Command must not render cartoon bee emoji')
  assert.equal(bentoHtml.includes('#1E2330'), false, 'Bento Command must use Obsidian DarkGlass hairlines')

  // HydraDeskRail filtering
  const crmMatch = filterHydraDeskGroups(HYDRA_DESK_BUSINESS_GROUPS, 'sales')
  assert.equal(crmMatch.length, 1)
  assert.equal(crmMatch[0].items[0].id, 'salescompel')

  // HydraDeskRail expanded vs collapsed slim icon rail
  const expandedHtml = renderToStaticMarkup(
    React.createElement(HydraDeskRail, {
      org: 'acme',
      t1PendingCount: 2,
      t2PendingCount: 1,
      activeWindowId: 'salescompel',
      onOpenBasicWindow: noop,
      onOpenA2aStudio: noop,
      onOpenOccupyHead: noop,
      onOpenBrain: noop,
      onSummonAgentUi: noop,
      onSwitchToSpatial: noop,
    }),
  )
  assert.ok(expandedHtml.includes('data-hydra-rail-collapsed="false"'))
  assert.ok(expandedHtml.includes('w-[264px]'))
  assert.ok(expandedHtml.includes('data-hydra-rail-collapse="true"'))
  assert.ok(expandedHtml.includes('data-hydra-rail-filter="true"'))

  const collapsedHtml = renderToStaticMarkup(
    React.createElement(HydraDeskRail, {
      org: 'acme',
      t1PendingCount: 2,
      t2PendingCount: 1,
      collapsed: true,
      activeWindowId: 'salescompel',
      onOpenBasicWindow: noop,
      onOpenA2aStudio: noop,
      onOpenOccupyHead: noop,
      onOpenBrain: noop,
      onSummonAgentUi: noop,
      onSwitchToSpatial: noop,
    }),
  )
  assert.ok(collapsedHtml.includes('data-hydra-rail-collapsed="true"'))
  assert.ok(collapsedHtml.includes('w-[56px]'))
  assert.ok(collapsedHtml.includes('Expand Hydra Desk rail'))
  assert.ok(collapsedHtml.includes('data-hydra-desk-app="salescompel"'))
})

test('Obsidian DarkGlass & Aither spelling/hygiene gate across all 6 owned navigation files', () => {
  const ownedFiles = [
    'src/components/uprize/waybar-top-bar.tsx',
    'src/components/uprize/adaptive-action-bar.tsx',
    'src/components/uprize/adaptive-bar-store.ts',
    'src/components/uprize/radial-quick-menu.tsx',
    'src/components/uprize/uprize-bento-command.tsx',
    'src/components/uprize/hydra-desk-rail.tsx',
  ]
  const bannedHexes = ['#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF', '#00E5FF', '#22D3EE', '#2DD4BF']
  const emojiRe = /[\u{1F300}-\u{1FAFF}]/u

  for (const rel of ownedFiles) {
    const src = readOwned(rel)
    assert.equal(src.includes('\r\n'), false, `CRLF detected in ${rel}`)
    assert.equal(/aether/i.test(src), false, `"Aether" typo found in ${rel} (must spell "Aither")`)
    assert.equal(/standby/i.test(src), false, `Forbidden STANDBY string in ${rel}`)
    assert.equal(/SF Pro|Spotlight|macos-/i.test(src), false, `Apple cliché found in ${rel}`)
    assert.equal(emojiRe.test(src), false, `Cartoon emoji found in ${rel}`)
    for (const hex of bannedHexes) {
      assert.equal(src.toUpperCase().includes(hex), false, `Banned teal/cyan hex ${hex} in ${rel}`)
    }
  }

  for (const uiFile of [
    'src/components/uprize/waybar-top-bar.tsx',
    'src/components/uprize/adaptive-action-bar.tsx',
    'src/components/uprize/uprize-bento-command.tsx',
    'src/components/uprize/hydra-desk-rail.tsx',
  ]) {
    const src = readOwned(uiFile)
    assert.ok(src.includes('focus-visible:ring-2'), `${uiFile} must provide visible keyboard focus rings`)
    assert.ok(src.includes('motion-reduce:'), `${uiFile} must honor prefers-reduced-motion`)
    assert.ok(src.includes('cubic-bezier(0.22,1,0.36,1)'), `${uiFile} must use canonical fluid easing curve`)
  }
})

test('Wave 1B-2 performance contracts: React.memo boundaries, zero heavy backdrop-blur-2xl/xl, zero raw setInterval, and safe CSS containment', () => {
  const memoSymbol = Symbol.for('react.memo')
  for (const [name, comp] of [
    ['WaybarTopBar', WaybarTopBar],
    ['HydraDeskRail', HydraDeskRail],
    ['RadialQuickMenu', RadialQuickMenu],
    ['SuperAltChordHud', SuperAltChordHud],
    ['UprizeBentoCommandCenter', UprizeBentoCommandCenter],
    ['MemoAdaptiveActionBar', MemoAdaptiveActionBar],
  ] as const) {
    assert.equal(
      (comp as unknown as { $$typeof?: symbol }).$$typeof,
      memoSymbol,
      `${name} must be wrapped in React.memo`,
    )
  }

  // AdaptiveActionBar must remain callable for direct-invocation unit tests while default export is memoized
  assert.equal(typeof AdaptiveActionBar, 'function')

  const uiFiles = [
    'src/components/uprize/waybar-top-bar.tsx',
    'src/components/uprize/adaptive-action-bar.tsx',
    'src/components/uprize/hydra-desk-rail.tsx',
    'src/components/uprize/radial-quick-menu.tsx',
    'src/components/uprize/uprize-bento-command.tsx',
  ]
  for (const rel of uiFiles) {
    const src = readOwned(rel)
    assert.equal(src.includes('backdrop-blur-2xl'), false, `${rel} must not use heavy backdrop-blur-2xl`)
    assert.equal(src.includes('backdrop-blur-xl'), false, `${rel} must not use heavy backdrop-blur-xl`)
    assert.equal(/\bsetInterval\s*\(/.test(src), false, `${rel} must not use raw setInterval`)
  }

  // Popover-bearing bars use layout+style containment (preserving dropdown/upward popover overflow)
  assert.ok(readOwned('src/components/uprize/waybar-top-bar.tsx').includes("contain: 'layout style'"))
  assert.ok(readOwned('src/components/uprize/adaptive-action-bar.tsx').includes("contain: 'layout style'"))
  // Self-contained panels use layout+paint containment
  assert.ok(readOwned('src/components/uprize/hydra-desk-rail.tsx').includes("contain: 'layout paint'"))
  assert.ok(readOwned('src/components/uprize/uprize-bento-command.tsx').includes("contain: 'layout paint'"))
})
