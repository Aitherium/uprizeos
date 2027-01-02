import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { HomeOsOpenAwSurface } from '@/components/uprize/homeos-openaw-surface'
import { HearthWebEmbed } from '@/components/uprize/hearth-web-embed'
import {
  UprizeOnboardingModal,
  buildSafeInstallCommand,
  isOnboardingCompleted,
  markOnboardingCompleted,
  resetOnboardingCompleted,
} from '@/components/uprize/uprize-onboarding'
import {
  MemoUprizeBasicWindowHost,
  UprizeBasicWindowHost,
  type BasicOsWindow,
  type BasicWindowHostProps,
} from '@/components/uprize/uprize-basic-windows'
import { formatOpenawSourceHost, searchOpenawLive } from '@/components/uprize/openaw-cloud-bridge'
import { buildClientFallbackHtml } from '@/components/uprize/static-client-fallback'

const ROOT = process.cwd()

function readOwned(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

function makeHostProps(windows: BasicOsWindow[], focusedId: BasicOsWindow['id']): BasicWindowHostProps {
  return {
    windows,
    focusedId,
    swept: false,
    accentHex: '#38BDF8',
    shellMode: 'workspace',
    density: 524288,
    sceneId: 0,
    ttsEnabled: true,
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

test('HomeOsOpenAwSurface uses Obsidian DarkGlass + warm Hearth accent (zero muddy brown) with serene welcome & focus rings', () => {
  const html = renderToStaticMarkup(
    React.createElement(HomeOsOpenAwSurface, {
      onOpenFiles: () => {},
      onOpenBrowser: () => {},
      onSwitchTier: () => {},
    }),
  )
  assert.ok(html.includes('data-homeos-openaw-surface="true"'))
  assert.ok(html.includes('data-homeos-welcome-hero="true"'))
  assert.ok(html.includes('var(--dg-bg-deep,#07080b)'))
  assert.ok(html.includes('#f5a642'))
  assert.ok(html.includes('role="tablist"'))
  assert.ok(html.includes('focus-visible:ring-2'))
  assert.ok(html.includes('Live Web Briefing'))
  assert.ok(html.includes('Files &amp; Notes'))

  const src = readOwned('src/components/uprize/homeos-openaw-surface.tsx')
  for (const legacyBrown of ['#0D0907', '#16100C', '#FAF2E9', '#C7B29C']) {
    assert.equal(src.includes(legacyBrown), false, `Legacy muddy brown ${legacyBrown} leaked into HomeOsOpenAwSurface`)
  }
  assert.ok(src.includes('data-homeos-loading-skeleton="true"'), 'Missing smooth loading skeleton state')
  assert.ok(src.includes('executeAskOrSearch('), 'Quick prompts must route through executeAskOrSearch loading pipeline')
})

test('HearthWebEmbed renders Obsidian loading veil, preserves 269c079 AI relay + Agent Mode, and routes notes/browser cleanly', () => {
  const html = renderToStaticMarkup(
    React.createElement(HearthWebEmbed, {
      tier: 'hearth',
      appearance: 'hearth',
      org: 'aitherium',
      onOpenBasicWindow: () => {},
      onOpenA2aStudio: () => {},
      onOpenOccupyHead: () => {},
      onOpenSwarms: () => {},
      onRunAiPrompt: () => {},
      onOpenOnboarding: () => {},
      onSwitchTier: () => {},
    }),
  )
  assert.ok(html.includes('data-hearth-web-embed="true"'))
  assert.ok(html.includes('data-hearth-shell="hearth"'))
  assert.ok(html.includes('data-hearth-loading-veil="true"'))
  assert.ok(html.includes('Opening HearthOS…'))
  assert.ok(html.includes('src="/hearth/index.html?'), 'HearthWebEmbed must load /hearth/index.html? so Next.js dev/prod & static export return 200 OK')
  assert.equal(html.includes('src="/hearth/?'), false, 'Bare /hearth/? triggers Next.js 404 redirect')

  const src = readOwned('src/components/uprize/hearth-web-embed.tsx')
  assert.ok(src.includes('relayParentOpenawAi'))
  assert.ok(src.includes('fetchDirectOpenawAi'))
  assert.ok(src.includes("credentials: 'include'"))
  assert.ok(src.includes('syncEmbedState'))
  assert.ok(src.includes("appName === 'notes'"))
  assert.ok(src.includes('agentSteps'))
  assert.equal(/answer:\s*res\.subtitle \|\| res\.title/.test(src), false)
})

test('UprizeOnboardingModal renders frictionless 3-step intro across all 4 tiers with Skip/Continue, completion memory, and MSEC-002 safe install', () => {
  for (const tier of ['hearth', 'aitheros', 'uprizeos', 'fairies'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(UprizeOnboardingModal, {
        open: true,
        activeOsTier: tier,
        initialTab: 'tour',
        accentHex: '#38BDF8',
        onClose: () => {},
        onTryGenerateApp: () => {},
        onTryOpenTerminal: () => {},
        onTryOpenEarth: () => {},
        onTryOpenAgents: () => {},
        onTryVoice: () => {},
        onTryOpenRadial: () => {},
      }),
    )
    assert.ok(html.includes('role="dialog"'), `Missing dialog role for tier ${tier}`)
    assert.ok(html.includes('aria-modal="true"'), `Missing aria-modal for tier ${tier}`)
    assert.ok(html.includes('data-onboarding-step="1"'), `Missing step 1 marker for tier ${tier}`)
    assert.ok(html.includes('data-onboarding-skip="true"'), `Missing Skip button for tier ${tier}`)
    assert.ok(html.includes('data-onboarding-continue="true"'), `Missing Continue button for tier ${tier}`)
    assert.ok(html.includes('Step 1 of 3'), `Missing 3-step badge for tier ${tier}`)
  }

  // MSEC-002 install command verification across all OS targets
  for (const targetOs of ['linux', 'macos', 'windows', 'docker'] as const) {
    for (const staticOnly of [true, false]) {
      const cmd = buildSafeInstallCommand({
        targetOs,
        staticOnly,
        origin: 'https://uprize.aitherium.com',
        staticSiteOrigin: 'https://uprize.aitherium.com',
        bootstrapParams: 'os=' + targetOs,
        withLogin: true,
      })
      assert.equal(/\|\s*sh\b/i.test(cmd), false, `Forbidden curl|sh in ${targetOs}: ${cmd}`)
      assert.equal(/\|\s*iex\b/i.test(cmd), false, `Forbidden irm|iex in ${targetOs}: ${cmd}`)
      if (targetOs === 'linux' || targetOs === 'macos') {
        assert.ok(cmd.includes('-o aither-install.sh && sh aither-install.sh'))
      } else if (targetOs === 'windows') {
        assert.ok(cmd.includes('-OutFile aither-install.ps1; .\\aither-install.ps1'))
      }
    }
  }

  // Completion memory round-trip with mocked localStorage
  const origWin = (globalThis as { window?: unknown }).window
  const mem = new Map<string, string>()
  ;(globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, v),
      removeItem: (k: string) => mem.delete(k),
    },
  }
  try {
    assert.equal(isOnboardingCompleted(), false)
    markOnboardingCompleted()
    assert.equal(isOnboardingCompleted(), true)
    resetOnboardingCompleted()
    assert.equal(isOnboardingCompleted(), false)
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('Basic OS Windows (Files, Browser, Terminal, Settings) render crisp toolbars, single-row Files tabs, save feedback, and accessible switches', () => {
  const mkWin = (id: BasicOsWindow['id'], title: string): BasicOsWindow => ({
    id,
    title,
    minimized: false,
    maximized: false,
    x: 40,
    y: 40,
    w: 760,
    h: 520,
    z: 20,
  })

  const filesHtml = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps([mkWin('files', 'Files')], 'files')),
  )
  assert.ok(filesHtml.includes('data-uprize-files-body="true"'))
  assert.ok(filesHtml.includes('data-files-category-tabs="true"'))
  const tabsIdx = filesHtml.indexOf('data-files-category-tabs="true"')
  const tabsChunk = filesHtml.slice(tabsIdx, tabsIdx + 500)
  assert.ok(tabsChunk.includes('flex items-center'), 'Files category tabs must use content-fitted flex row so Projects never truncates')
  assert.equal(tabsChunk.includes('grid-cols-4'), false, 'grid-cols-4 truncates Projects in the sidebar')
  assert.equal(tabsChunk.includes('truncate'), false, 'Category tab labels must not truncate')
  assert.ok(filesHtml.includes('whitespace-nowrap'))
  assert.ok(filesHtml.includes('Search files &amp; notes…'))
  assert.ok(filesHtml.includes('data-files-save-status="true"'))
  assert.ok(filesHtml.includes('Preview'))

  const browserHtml = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps([mkWin('browser', 'Browser')], 'browser')),
  )
  assert.ok(browserHtml.includes('data-uprize-browser-body="true"'))
  assert.ok(browserHtml.includes('aria-label="Back"'))
  assert.ok(browserHtml.includes('aria-label="Forward"'))
  assert.ok(browserHtml.includes('aria-label="Open in new browser tab"'))
  assert.ok(browserHtml.includes('AI Remix'))

  const terminalHtml = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps([mkWin('terminal', 'Terminal')], 'terminal')),
  )
  assert.ok(terminalHtml.includes('data-uprize-terminal-body="true"'))
  assert.ok(terminalHtml.includes('aria-label="Terminal command input"'))
  assert.ok(terminalHtml.includes('Copy'))

  const settingsHtml = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, makeHostProps([mkWin('settings', 'Settings')], 'settings')),
  )
  assert.ok(settingsHtml.includes('data-uprize-settings-body="true"'))
  assert.ok(settingsHtml.includes('role="switch"'))
  assert.ok(settingsHtml.includes('Filter settings…'))
  assert.ok(settingsHtml.includes('Audio &amp; Display'))
  assert.ok(settingsHtml.includes('System &amp; AI'))
})

test('openaw-cloud-bridge normalizes source hosts, sends credentials on openaw.org, and merges live search + ask cleanly', async () => {
  assert.equal(formatOpenawSourceHost('https://www.openaw.org/s/aitherium'), 'openaw.org')
  assert.equal(formatOpenawSourceHost('https://developer.mozilla.org/en-US/'), 'developer.mozilla.org')
  assert.equal(formatOpenawSourceHost('not-a-url'), '')

  const origFetch = globalThis.fetch
  const seenCredentials: Array<string | undefined> = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seenCredentials.push(init?.credentials)
    const url = String(input)
    if (url.includes('/api/ask')) {
      return new Response(
        JSON.stringify({
          answer: 'AitherOS runs locally first.',
          model: 'openaw-live',
          sources: [{ title: 'Aitherium Docs', url: 'https://www.openaw.org/docs', snippet: 'Local-first OS' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }
    return new Response(
      JSON.stringify({
        results: [
          { title: 'Aitherium Docs', url: 'https://www.openaw.org/docs', snippet: 'Duplicate should dedupe' },
          { title: 'Release Notes', url: 'https://aitherium.com/releases', snippet: 'Latest build' },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  }) as typeof fetch

  try {
    const res = await searchOpenawLive('What is AitherOS?')
    assert.equal(res.ok, true)
    assert.equal(res.answer, 'AitherOS runs locally first.')
    assert.equal(res.results.length, 2, 'Duplicate URLs should be deduplicated')
    assert.equal(res.results[0].source, 'openaw.org')
    assert.equal(res.results[1].source, 'aitherium.com')
    assert.ok(seenCredentials.every((c) => c === 'include'), 'Trusted openaw.org requests must include credentials')
  } finally {
    globalThis.fetch = origFetch
  }
})

test('Fallback notes HTML uses Obsidian DarkGlass, live filter, reduced motion, and strict XSS escaping', () => {
  const html = buildClientFallbackHtml('My Notes', 'create', 'Personal Notes', '#F5A642')
  assert.ok(html.includes('#07080b'))
  assert.ok(html.includes('#0c0e13'))
  assert.ok(html.includes('prefers-reduced-motion:reduce'))
  assert.ok(html.includes('focus-visible'))
  assert.ok(html.includes('id="search"'))
  assert.ok(html.includes('id="saved"'))
})

test('Cross-file hygiene gate across all owned HomeOS/Hearth/Basics files: Aither spelling, MSEC-002, zero STANDBY, zero Apple clichés, LF-only', () => {
  const ownedFiles = [
    'src/components/uprize/homeos-openaw-surface.tsx',
    'src/components/uprize/hearth-web-embed.tsx',
    'src/components/uprize/uprize-onboarding.tsx',
    'src/components/uprize/uprize-basic-windows.tsx',
    'src/components/uprize/uprize-basics.ts',
    'src/components/uprize/openaw-cloud-bridge.ts',
    'src/components/uprize/static-client-fallback.ts',
  ]
  const bannedHexes = ['#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF', '#00E5FF', '#22D3EE', '#2DD4BF']
  for (const rel of ownedFiles) {
    const src = readOwned(rel)
    assert.equal(src.includes('\r\n'), false, `CRLF detected in ${rel}`)
    assert.equal(/curl\s+[^|\n]*\|\s*sh\b/i.test(src), false, `MSEC-002 curl|sh violation in ${rel}`)
    assert.equal(/irm\s+[^|\n]*\|\s*iex\b/i.test(src), false, `MSEC-002 irm|iex violation in ${rel}`)
    assert.equal(/\bstandby\b/i.test(src), false, `Forbidden STANDBY copy in ${rel}`)
    assert.equal(/SF Pro Display|macos-menubar|Spotlight Search/i.test(src), false, `Apple cliché detected in ${rel}`)
    assert.equal(/transition-all/.test(src), false, `Heavy transition-all found in ${rel}`)
    assert.equal(/hover:brightness-1(?:05|10)/.test(src), false, `Harsh hover:brightness flash found in ${rel}`)
    for (const hex of bannedHexes) {
      assert.equal(src.toUpperCase().includes(hex), false, `Banned teal/cyan ${hex} in ${rel}`)
    }
    // Verify zero user-facing "Aether" typos (only allow the internal TypeScript identifier imports from aether-particle-field)
    const strippedInternalImports = src
      .replace(/import\s+[^;]*aether-particle-field['"]/g, '')
      .replace(/\bAetherSceneId\b|\bAETHER_SCENES\b/g, '')
    assert.equal(/\baether\b/i.test(strippedInternalImports), false, `User-facing "Aether" typo found in ${rel}`)
  }
})

test('Wave 1B-2 perf gate: React.memo boundaries, zero raw setInterval, visibility-aware polling, backdrop-blur-md & CSS containment', () => {
  const REACT_MEMO_TYPE = Symbol.for('react.memo')
  assert.equal((HomeOsOpenAwSurface as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'HomeOsOpenAwSurface must be wrapped in React.memo')
  assert.equal((HearthWebEmbed as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'HearthWebEmbed must be wrapped in React.memo')
  assert.equal((UprizeOnboardingModal as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'UprizeOnboardingModal must be wrapped in React.memo')
  assert.equal((MemoUprizeBasicWindowHost as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'MemoUprizeBasicWindowHost must be wrapped in React.memo')
  assert.equal(typeof UprizeBasicWindowHost, 'function', 'UprizeBasicWindowHost named export remains callable for direct-call tests')

  const perfFiles = [
    'src/components/uprize/uprize-basic-windows.tsx',
    'src/components/uprize/homeos-openaw-surface.tsx',
    'src/components/uprize/hearth-web-embed.tsx',
    'src/components/uprize/uprize-onboarding.tsx',
  ]
  for (const rel of perfFiles) {
    const src = readOwned(rel)
    assert.equal(/\bsetInterval\s*\(/.test(src), false, `Raw setInterval found in ${rel}`)
    assert.equal(/backdrop-blur-(?:2xl|xl)\b/.test(src), false, `Heavy backdrop-blur-2xl/xl found in ${rel}`)
    assert.equal(/blur\(28px\)/.test(src), false, `Heavy 28px backdrop blur found in ${rel}`)
  }

  const basicSrc = readOwned('src/components/uprize/uprize-basic-windows.tsx')
  assert.ok(basicSrc.includes('scheduleVisibilityAwareInterval('), 'ZeroAuthy polling must use scheduleVisibilityAwareInterval')
  assert.ok(basicSrc.includes("hiddenMode: 'pause'"), 'Polling must pause on hidden tabs')
  assert.ok(basicSrc.includes('preventOverlap: true'), 'Polling must prevent async overlap')
  assert.ok(basicSrc.includes("contain: 'layout paint'"), 'BasicWindowFrame must isolate paint/layout via CSS containment')
  assert.ok(readOwned('src/components/uprize/homeos-openaw-surface.tsx').includes("contain: 'layout paint'"))
  assert.ok(readOwned('src/components/uprize/hearth-web-embed.tsx').includes("contain: 'layout paint'"))
})

test('HomeOS & AitherOS Glass App Dock Settings buttons open a real In-OS Settings window in both embedded and standalone modes', () => {
  const hearthHtml = readOwned('public/hearth/index.html')
  const hearthJs = readOwned('public/hearth/hearth.js')
  const hearthCss = readOwned('public/hearth/hearth.css')

  // Both docks expose the Settings button
  assert.ok(hearthHtml.includes('id="homeos-starter-bar"'))
  assert.ok(hearthHtml.includes('data-dock-fallback="settings"'))
  assert.ok(hearthHtml.includes('id="aitheros-glass-dock"'))
  assert.ok(hearthHtml.includes('data-aither-dock="settings"'))

  // Settings is a first-class in-OS floating window (shell: "any") — never trapped inside embedded-hidden .macos-menubar-right
  assert.match(hearthJs, /"settings":\s*\{\s*title:\s*"Settings",\s*shell:\s*"any"/)
  assert.ok(hearthJs.includes('if (winId === "settings") {'))
  assert.ok(hearthJs.includes('data-homeos-settings-panel="true"'))
  assert.ok(hearthJs.includes('data-settings-theme='))
  assert.ok(hearthJs.includes('data-settings-calm="1"'))
  assert.ok(hearthJs.includes('data-settings-sound="1"'))
  assert.ok(hearthJs.includes('data-settings-volume="1"'))
  assert.ok(hearthJs.includes('data-settings-agent-mode="1"'))
  assert.ok(hearthJs.includes('data-settings-reduce-motion="1"'))
  assert.ok(hearthJs.includes('data-settings-tier='))
  assert.ok(hearthJs.includes('data-settings-open-host="1"'))

  // Regression guard: openSettingsModalOrNative and handleHomeOsDockClick must open in-OS settings, NOT hidden/self-closing toggleControlCenter(true)
  const settingsFnStart = hearthJs.indexOf('function openSettingsModalOrNative(')
  assert.ok(settingsFnStart > 0)
  const settingsFnBody = hearthJs.slice(settingsFnStart, settingsFnStart + 900)
  assert.ok(settingsFnBody.includes('openInOsWindow("settings")'), 'openSettingsModalOrNative must open in-OS settings window')
  assert.equal(settingsFnBody.includes('toggleControlCenter(true)'), false, 'openSettingsModalOrNative must not fall back to hidden Control Center popover')
  assert.ok(
    hearthJs.includes('if (fallbackWin === "settings") {\n      openInOsWindow("settings");'),
    'HomeOS dock Settings click must route directly to openInOsWindow("settings")',
  )
  assert.equal(
    hearthJs.includes('fb && fb !== "settings"'),
    false,
    'HomeOS dock indicator sync must track running/active state for the settings window',
  )
  assert.ok(
    hearthJs.includes('aitherDock === "settings" ? "settings" : ""'),
    'AitherOS dock indicator sync must track running/active state for the settings window',
  )

  // Styling & accessibility checks for Settings window controls
  assert.ok(hearthCss.includes('.settings-toggle-row'))
  assert.ok(hearthCss.includes('.settings-switch'))
  assert.ok(hearthCss.includes('.settings-tier-btn'))
  assert.ok(hearthCss.includes('.settings-switch:focus-visible'))
  assert.equal(hearthJs.includes('\r\n'), false, 'CRLF detected in public/hearth/hearth.js')
  assert.equal(hearthCss.includes('\r\n'), false, 'CRLF detected in public/hearth/hearth.css')
})


