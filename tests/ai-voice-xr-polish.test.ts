import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  SpatialCopilotDrawer,
  formatCopilotError,
  getSuggestedFollowUps,
  isScrollNearBottom,
} from '@/components/uprize/spatial-copilot-drawer'
import {
  AitherBrainDrawer,
  formatCodeGraphMetrics,
  scopesForMode,
} from '@/components/uprize/aither-cortana-brain-drawer'
import {
  A2uiBlock,
  McpUiProjectorCard,
  extractSafePartialPreview,
} from '@/components/a2ui/a2ui-block'
import {
  DynamicAiWindowHost,
  MemoDynamicAiWindowHost,
  type DynamicAiWindow,
} from '@/components/uprize/dynamic-ai-windows'
import {
  AitherVoiceFallbackController,
  BrowserVoiceController,
  describeVoiceError,
  getVoiceCapabilities,
  normalizeSpokenCommand,
  parseShellCommand,
  type VoiceErrorInfo,
  type VoicePhase,
} from '@/components/uprize/voice-command-engine'
import {
  XrSpatialHud,
  formatXrCamError,
} from '@/components/uprize/xr-spatial-hud'
import {
  describeXrTarget,
  sendLocalXrImu,
} from '@/components/uprize/xr-bridge'
import {
  OFFLINE_AWDIVE_STATUS,
  describeAwdiveStatus,
  formatAwdiveError,
  probeAwdiveStatus,
} from '@/components/uprize/awdive-bridge'
import { DEFAULT_XR_OPTICS } from '@/lib/xr-gestures'
import { BASIC_CATALOG_ID } from '@/lib/a2ui/protocol'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('SpatialCopilotDrawer renders smooth GPU slide transitions, multiline composer, suggestions, and voice banner', () => {
  const openHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: true,
      accentHex: '#38BDF8',
      voiceListening: true,
      onOpenChange: () => {},
      onToggleVoice: () => {},
      onPopToWindow: () => {},
    }),
  )
  assert.ok(openHtml.includes('data-uprize-copilot-drawer="true"'))
  assert.ok(openHtml.includes('data-state="open"'))
  assert.ok(openHtml.includes('translate-x-0'))
  assert.ok(openHtml.includes('<textarea'))
  assert.ok(openHtml.includes('Enter send · Shift+Enter newline'))
  assert.ok(openHtml.includes('Esc close'))
  assert.ok(openHtml.includes('data-copilot-suggestions="true"'))
  assert.ok(openHtml.includes('data-copilot-voice-banner="true"'))
  assert.ok(openHtml.includes('Aither Voice listening'))
  assert.equal(openHtml.includes('transition-all'), false)
  assert.equal(/standby/i.test(openHtml), false)

  const closedHtml = renderToStaticMarkup(
    React.createElement(SpatialCopilotDrawer, {
      open: false,
      accentHex: '#38BDF8',
      onOpenChange: () => {},
    }),
  )
  assert.ok(closedHtml.includes('data-state="closed"'))
  assert.ok(closedHtml.includes('aria-hidden="true"'))
  assert.ok(closedHtml.includes('translate-x-[calc(100%+24px)]'))
})

test('SpatialCopilotDrawer smart auto-scroll, contextual follow-ups, and friendly error formatting', () => {
  assert.equal(isScrollNearBottom(0, 500, 400), true)
  assert.equal(isScrollNearBottom(460, 500, 1000), true)
  assert.equal(isScrollNearBottom(200, 500, 1000), false)
  assert.equal(isScrollNearBottom(452, 500, 1000, 48), true)
  assert.equal(isScrollNearBottom(451, 500, 1000, 48), false)

  const starterChips = getSuggestedFollowUps(undefined)
  assert.ok(starterChips.length >= 3)
  const financeChips = getSuggestedFollowUps({ role: 'assistant', verb: 'finance', hasUi: true })
  assert.ok(financeChips.some((c) => /chart|slider/i.test(c)))
  const researchChips = getSuggestedFollowUps({ role: 'assistant', verb: 'research', hasUi: true })
  assert.ok(researchChips.some((c) => /table|takeaways|source/i.test(c)))

  assert.match(formatCopilotError(new Error('Failed to fetch')), /offline/i)
  assert.match(formatCopilotError(new Error('AbortError: timeout')), /longer than expected/i)
})

test('AitherBrainDrawer renders buttery slide-in/out transitions, offline banner, and clean non-port copy', () => {
  const openHtml = renderToStaticMarkup(
    React.createElement(AitherBrainDrawer, {
      open: true,
      accentHex: '#38BDF8',
      initialTab: 'memory',
      onOpenChange: () => {},
    }),
  )
  assert.ok(openHtml.includes('data-uprize-brain-drawer="true"'))
  assert.ok(openHtml.includes('data-state="open"'))
  assert.ok(openHtml.includes('translate-x-0'))
  assert.ok(openHtml.includes('<textarea'))
  assert.ok(openHtml.includes('data-brain-offline-banner="true"'))
  assert.ok(openHtml.includes('Reconnect'))
  assert.equal(openHtml.includes(':8114'), false)
  assert.equal(openHtml.includes(':3000'), false)
  assert.equal(/standby/i.test(openHtml), false)

  const closedHtml = renderToStaticMarkup(
    React.createElement(AitherBrainDrawer, {
      open: false,
      accentHex: '#38BDF8',
      onOpenChange: () => {},
    }),
  )
  assert.ok(closedHtml.includes('data-state="closed"'))
  assert.ok(closedHtml.includes('aria-hidden="true"'))
  assert.ok(closedHtml.includes('translate-x-[calc(100%+24px)]'))

  assert.deepEqual(scopesForMode('personal'), ['personal'])
  assert.deepEqual(scopesForMode('both'), ['personal', 'company'])

  const metrics = formatCodeGraphMetrics({ nodes: 1420, edges: 3890, ok: true, nested: { skip: 1 } })
  assert.equal(metrics.length, 2)
  assert.equal(metrics[0].label, 'Nodes')
  assert.equal(metrics[1].label, 'Edges')
})

test('A2uiBlock safely renders valid v0.9 surfaces, partial surfaces without root, and unknown/table payloads without overflow', () => {
  const validSource = JSON.stringify([
    { version: 'v0.9', createSurface: { surfaceId: 's1', catalogId: BASIC_CATALOG_ID } },
    {
      version: 'v0.9',
      updateComponents: {
        surfaceId: 's1',
        components: [
          { id: 'root', component: 'Column', children: ['hdr', 'slider', 'btn'] },
          { id: 'hdr', component: 'Text', variant: 'h1', text: 'Aither Runway' },
          { id: 'slider', component: 'Slider', label: 'Months', min: 1, max: 36, value: { path: '/months' } },
          { id: 'btn', component: 'Button', text: 'Recalculate', action: { event: { name: 'recalc' } } },
        ],
      },
    },
    { version: 'v0.9', updateDataModel: { surfaceId: 's1', path: '/months', value: 18 } },
  ])
  const validHtml = renderToStaticMarkup(React.createElement(A2uiBlock, { source: validSource, onEvent: () => {} }))
  assert.ok(validHtml.includes('Aither Runway'))
  assert.ok(validHtml.includes('Recalculate'))
  assert.ok(validHtml.includes('tabular-nums'))
  assert.equal(validHtml.includes('data-testid="a2ui-errors"'), false)

  // Partial/unknown payload with extended Table & Chart components should still produce a safe preview + table wrapper
  const unknownSource = [
    JSON.stringify({ version: 'v0.9', createSurface: { surfaceId: 's_ext', catalogId: BASIC_CATALOG_ID } }),
    JSON.stringify({
      version: 'v0.9',
      updateComponents: {
        surfaceId: 's_ext',
        components: [
          {
            id: 'tbl',
            component: 'Table',
            title: 'Fleet Latency',
            columns: ['Node', 'P95'],
            rows: [
              ['dgx-spark', '14ms'],
              ['awnix0', '19ms'],
            ],
          },
          { id: 'ch', component: 'SparkChart', label: 'Trend', value: '+12%' },
        ],
      },
    }),
    '{"truncated_stream_line": ',
  ].join('\n')

  const preview = extractSafePartialPreview(unknownSource)
  assert.ok(preview)
  assert.equal(preview.title, 'Fleet Latency')
  assert.deepEqual(preview.table?.columns, ['Node', 'P95'])
  assert.equal(preview.table?.rows.length, 2)
  assert.ok(preview.unknownTypes.includes('Table'))
  assert.ok(preview.unknownTypes.includes('SparkChart'))

  const fallbackHtml = renderToStaticMarkup(
    React.createElement(A2uiBlock, { source: unknownSource, onEvent: () => {} }),
  )
  assert.ok(fallbackHtml.includes('data-testid="a2ui-partial-preview"'))
  assert.ok(fallbackHtml.includes('overflow-x-auto'))
  assert.ok(fallbackHtml.includes('dgx-spark'))
  assert.ok(fallbackHtml.includes('data-testid="a2ui-errors"'))
  assert.ok(fallbackHtml.includes('Ask Aither to repair interface'))

  // Surface without components yet shows clean pending state instead of blank box
  const initOnly = JSON.stringify([
    { version: 'v0.9', createSurface: { surfaceId: 's_init', catalogId: BASIC_CATALOG_ID } },
  ])
  const initHtml = renderToStaticMarkup(React.createElement(A2uiBlock, { source: initOnly }))
  assert.ok(initHtml.includes('data-testid="a2ui-surface-pending"'))

  // McpUiProjectorCard renders cleanly with Obsidian DarkGlass styling and no standby text
  const mcpHtml = renderToStaticMarkup(React.createElement(McpUiProjectorCard, { pack: 'salescompel', toolName: 'deals.list' }))
  assert.ok(mcpHtml.includes('data-uprize-mcp-ui="true"'))
  assert.equal(/standby/i.test(mcpHtml), false)
})

test('DynamicAiWindowHost renders crisp Obsidian DarkGlass cards without transition-all', () => {
  const win: DynamicAiWindow = {
    id: 'w_polish_1',
    surfaceId: 'surf_p1',
    title: 'Pipeline Forecast',
    subtitle: 'Interactive A2UI',
    prompt: 'Build pipeline forecast',
    verb: 'finance',
    accent: '#38BDF8',
    engine: 'a2ui-compiler',
    a2uiSource: JSON.stringify([
      { version: 'v0.9', createSurface: { surfaceId: 'surf_p1', catalogId: BASIC_CATALOG_ID } },
      {
        version: 'v0.9',
        updateComponents: {
          surfaceId: 'surf_p1',
          components: [{ id: 'root', component: 'Text', variant: 'h2', text: 'Q4 Forecast' }],
        },
      },
    ]),
    actions: [],
    minimized: false,
    maximized: false,
    x: 40,
    y: 40,
    w: 520,
    h: 400,
    z: 10,
  }
  const html = renderToStaticMarkup(
    React.createElement(DynamicAiWindowHost, {
      windows: [win],
      focusedId: win.id,
      swept: false,
      onFocus: () => {},
      onMove: () => {},
      onResize: () => {},
      onToggleMaximize: () => {},
      onMinimize: () => {},
      onClose: () => {},
      onUndo: () => {},
      onRetry: () => {},
      onAction: () => {},
      onFollowUp: () => {},
    }),
  )
  assert.ok(html.includes('Q4 Forecast'))
  assert.ok(html.includes('aria-label="Minimize window"'))
  assert.ok(html.includes('aria-label="Close window"'))
  assert.equal(html.includes('transition-all'), false)
})

test('parseShellCommand handles forgiving natural-language voice phrasing while keeping generative prompts intact', () => {
  assert.equal(normalizeSpokenCommand('Hey Aither, can you open the browser please?'), 'open the browser')
  assert.deepEqual(parseShellCommand('Hey Aither, open the browser please'), {
    kind: 'open_app',
    appId: 'browser',
    label: 'Browser',
  })
  assert.deepEqual(parseShellCommand('Okay Aether, switch to workspace two'), {
    kind: 'workspace',
    index: 2,
  })
  assert.deepEqual(parseShellCommand('Can you turn up the volume please?'), {
    kind: 'os_control',
    controlId: 'audio.volume.step',
    params: { delta: 10 },
    label: 'Volume Up',
  })
  assert.deepEqual(parseShellCommand('set volume to fifty percent'), {
    kind: 'os_control',
    controlId: 'audio.volume.set',
    params: { level: 50 },
    label: 'Volume 50%',
  })
  assert.deepEqual(parseShellCommand('Could you dim the screen?'), {
    kind: 'os_control',
    controlId: 'display.brightness.step',
    params: { delta: -10 },
    label: 'Brightness Down',
  })
  assert.deepEqual(parseShellCommand('please turn on night light'), {
    kind: 'os_control',
    controlId: 'display.nightlight.set',
    params: { enabled: true },
    label: 'Night Light',
  })
  assert.deepEqual(parseShellCommand('turn off do not disturb'), {
    kind: 'os_control',
    controlId: 'power.dnd.set',
    params: { enabled: false },
    label: 'DND OFF',
  })
  assert.deepEqual(parseShellCommand('close copilot'), {
    kind: 'toggle_overlay',
    overlay: 'copilot',
    force: false,
  })
  assert.deepEqual(parseShellCommand('hide brain drawer'), {
    kind: 'toggle_overlay',
    overlay: 'brain',
    force: false,
  })
  assert.deepEqual(parseShellCommand('close xr hud'), {
    kind: 'toggle_overlay',
    overlay: 'xr',
    force: false,
  })
  assert.deepEqual(parseShellCommand('press F three'), {
    kind: 'trigger_slot',
    index: 2,
  })

  // Generative prompts MUST preserve original prompt text verbatim
  const gen = parseShellCommand('Please build me a Q4 budget tracker')
  assert.equal(gen.kind, 'generate_ui')
  if (gen.kind === 'generate_ui') {
    assert.equal(gen.prompt, 'Please build me a Q4 budget tracker')
    assert.equal(gen.verbHint, 'finance')
  }
})

test('Voice error UX, capability probe, and unsupported-browser controllers fail gracefully', async () => {
  const denied = describeVoiceError('not-allowed')
  assert.equal(denied.recoverable, true)
  assert.match(denied.title, /microphone/i)

  const unsupported = describeVoiceError('unsupported')
  assert.equal(unsupported.recoverable, false)
  assert.match(unsupported.detail, /keyboard/i)

  const offline = describeVoiceError('aither_voice_unreachable')
  assert.match(offline.detail, /Aither Voice/)
  assert.equal(/aether/i.test(JSON.stringify(offline)), false)

  const caps = getVoiceCapabilities()
  assert.equal(caps.recommendedMode, 'keyboard-only')

  const browserCtrl = new BrowserVoiceController()
  const phases: VoicePhase[] = []
  let errInfo: VoiceErrorInfo | undefined
  const started = browserCtrl.start({
    onPhaseChange: (p) => phases.push(p),
    onErrorInfo: (info) => { errInfo = info },
  })
  assert.equal(started, false)
  assert.equal(browserCtrl.getPhase(), 'unsupported')
  assert.deepEqual(phases, ['unsupported'])
  assert.equal(errInfo?.code, 'unsupported')

  const fallbackCtrl = new AitherVoiceFallbackController()
  const fbPhases: VoicePhase[] = []
  let fbErr: VoiceErrorInfo | undefined
  const fbStarted = await fallbackCtrl.start({
    onPhaseChange: (p) => fbPhases.push(p),
    onErrorInfo: (info) => { fbErr = info },
  })
  assert.equal(fbStarted, false)
  assert.equal(fallbackCtrl.getPhase(), 'unsupported')
  assert.deepEqual(fbPhases, ['unsupported'])
  assert.equal(fbErr?.code, 'aither_voice_mic_unavailable')
})

test('XrSpatialHud renders clean OLED DarkGlass overlays across all tabs with zero port leaks or broken rgba classes', () => {
  for (const tab of ['pad', 'cam', 'runes', 'strat', 'optics', 'macros'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(XrSpatialHud, {
        optics: { ...DEFAULT_XR_OPTICS, enabled: true },
        open: true,
        initialTab: tab,
        workspace: 1,
        hostStatus: null,
        onClose: () => {},
        onOpenTab: () => {},
        onUpdateOptics: () => {},
        onExecuteAction: () => {},
        onSelectWorkspace: () => {},
        onOpenRadial: () => {},
        onToggleVoice: () => {},
        onSpreadWindowsArc: () => {},
        onHostStatusChange: () => {},
      }),
    )
    assert.ok(html.includes('data-uprize-xr-hud="true"'))
    assert.ok(html.includes('data-uprize-xr-rail="true"'))
    assert.ok(html.includes('role="dialog"'))
    assert.ok(html.includes('role="tablist"'))
    assert.equal(html.includes(':9455'), false, `Raw :9455 leaked on tab ${tab}`)
    assert.equal(html.includes('rgba(56, '), false, `Invalid Tailwind space in rgba() on tab ${tab}`)
    assert.equal(/aether/i.test(html), false, `Unexpected Aether typo on tab ${tab}`)
    assert.equal(/standby/i.test(html), false, `Unexpected Standby string on tab ${tab}`)
  }

  const camDenied = new Error('Permission denied')
  camDenied.name = 'NotAllowedError'
  assert.match(formatXrCamError(camDenied), /Camera permission blocked/i)
  const camMissing = new Error('Requested device not found')
  camMissing.name = 'NotFoundError'
  assert.match(formatXrCamError(camMissing), /No camera detected/i)
})

test('xr-bridge target summary & IMU throttling, plus awdive-bridge status/error hygiene', async () => {
  const origWin = (globalThis as { window?: unknown }).window
  const origFetch = globalThis.fetch
  try {
    // Public host stays strictly standalone without explicit pairing
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: 'uprize.aitherium.com' },
      localStorage: { getItem: () => null },
    }
    const pubTarget = describeXrTarget()
    assert.equal(pubTarget.mode, 'standalone')
    assert.equal(pubTarget.reachable, false)

    // Paired private Tailnet host reports cleanly without exposing token
    const pairedTarget = describeXrTarget('http://100.64.0.9:9455', 'secret-tok')
    assert.equal(pairedTarget.mode, 'paired')
    assert.equal(pairedTarget.reachable, true)
    assert.equal(pairedTarget.label.includes('secret-tok'), false)

    // Loopback IMU throttling prevents 60Hz fetch storms while recenter bypasses throttle
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: '127.0.0.1' },
      localStorage: { getItem: () => null },
    }
    const origNow = Date.now
    let fakeNow = origNow() + 10_000
    Date.now = () => fakeNow
    let imuCalls = 0
    globalThis.fetch = (async () => {
      imuCalls += 1
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    try {
      const first = await sendLocalXrImu({ yaw: 10, pitch: 2, roll: 0 })
      fakeNow += 20
      const throttled = await sendLocalXrImu({ yaw: 11, pitch: 2, roll: 0 })
      fakeNow += 5
      const recentered = await sendLocalXrImu({ recenter: true })
      fakeNow += 80
      const afterCooldown = await sendLocalXrImu({ yaw: 12, pitch: 2, roll: 0 })
      assert.equal(first, true)
      assert.equal(throttled, false)
      assert.equal(recentered, true)
      assert.equal(afterCooldown, true)
      assert.equal(imuCalls, 3)
    } finally {
      Date.now = origNow
    }

    // Awdive status description & HTML error resilience
    const offDesc = describeAwdiveStatus(OFFLINE_AWDIVE_STATUS)
    assert.equal(offDesc.tone, 'offline')
    assert.equal(/standby/i.test(offDesc.label + offDesc.detail), false)

    const drivingDesc = describeAwdiveStatus({
      ...OFFLINE_AWDIVE_STATUS,
      online: true,
      active: true,
      mode: 'drive',
      step: 3,
      goal: 'Export report',
    })
    assert.equal(drivingDesc.tone, 'active')
    assert.ok(drivingDesc.label.includes('Step 3'))

    const timeoutErr = new Error('signal timed out')
    timeoutErr.name = 'TimeoutError'
    assert.match(formatAwdiveError(timeoutErr), /timed out/i)

    globalThis.fetch = (async () =>
      new Response('<html>502</html>', { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch
    const htmlStatus = await probeAwdiveStatus(500, 'http://127.0.0.1:9452', { userInitiated: true })
    assert.equal(htmlStatus.online, false)
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('Owned AI, Voice, A2UI, and XR files obey Aither spelling, zero Standby, and zero Apple clichés', () => {
  const ownedFiles = [
    'src/components/uprize/spatial-copilot-drawer.tsx',
    'src/components/uprize/aither-cortana-brain-drawer.tsx',
    'src/components/uprize/dynamic-ai-windows.tsx',
    'src/components/a2ui/a2ui-block.tsx',
    'src/components/uprize/voice-command-engine.ts',
    'src/components/uprize/xr-spatial-hud.tsx',
    'src/components/uprize/xr-bridge.ts',
    'src/components/uprize/awdive-bridge.ts',
  ]
  for (const rel of ownedFiles) {
    const src = readSrc(rel)
    assert.equal(/standby/i.test(src), false, `Unexpected Standby in ${rel}`)
    assert.equal(/SF Pro|Vision-Pro|Spotlight|macos-/i.test(src), false, `Unexpected Apple cliché in ${rel}`)
    assert.equal(/rgba\(\s*\d+,\s+\d+/.test(src.replace(/style=\{\{[\s\S]*?\}\}/g, '')), false, `Space inside Tailwind rgba() in ${rel}`)
    if (rel !== 'src/components/uprize/voice-command-engine.ts') {
      assert.equal(/aether/i.test(src), false, `Unexpected Aether spelling in ${rel}`)
    }
  }
})

test('Wave 1B perf optimizations: visibility-paused RAF & pollers, subscribeBatched, React.memo, trimmed blur & layout containment', () => {
  const uiFiles = [
    'src/components/uprize/xr-spatial-hud.tsx',
    'src/components/uprize/aither-cortana-brain-drawer.tsx',
    'src/components/uprize/spatial-copilot-drawer.tsx',
    'src/components/uprize/dynamic-ai-windows.tsx',
    'src/components/a2ui/a2ui-block.tsx',
  ]
  for (const rel of uiFiles) {
    const src = readSrc(rel)
    assert.equal(
      /backdrop-blur-(?:2xl|xl)\b/.test(src),
      false,
      `Heavy backdrop-blur-2xl/xl still present in ${rel}`,
    )
    assert.equal(/\bsetInterval\s*\(/.test(src), false, `Raw setInterval still present in ${rel}`)
    assert.ok(src.includes("contain: 'layout paint'"), `Expected CSS layout/paint containment in ${rel}`)
  }

  // 1. XR Spatial HUD MediaPipe RAF loop pauses on hidden tabs + deduplicates pose state updates
  const xrSrc = readSrc('src/components/uprize/xr-spatial-hud.tsx')
  assert.ok(xrSrc.includes('subscribePageVisibility'))
  assert.ok(xrSrc.includes('isPageHidden()'))
  assert.ok(xrSrc.includes('camLastPoseRef'))

  // 2. Brain Drawer uses visibility-aware interval with error backoff & overlap protection
  const brainSrc = readSrc('src/components/uprize/aither-cortana-brain-drawer.tsx')
  assert.ok(brainSrc.includes('scheduleVisibilityAwareInterval'))
  assert.ok(brainSrc.includes("hiddenMode: 'pause'"))
  assert.ok(brainSrc.includes('backoffOnError: true'))

  // 3. Spatial Copilot Drawer uses RAF-batched AG-UI subscription + memoized message cards
  const copilotSrc = readSrc('src/components/uprize/spatial-copilot-drawer.tsx')
  assert.ok(copilotSrc.includes('agUiBus.subscribeBatched'))
  assert.equal(/agUiBus\.subscribe\s*\(/.test(copilotSrc), false)
  assert.ok(copilotSrc.includes('const CopilotMessageCard = memo('))

  // 4. React.memo wraps heavy drawers, A2UI blocks, XR HUD, and dynamic window cards/host
  const REACT_MEMO_TYPE = Symbol.for('react.memo')
  for (const [name, comp] of [
    ['SpatialCopilotDrawer', SpatialCopilotDrawer],
    ['AitherBrainDrawer', AitherBrainDrawer],
    ['XrSpatialHud', XrSpatialHud],
    ['A2uiBlock', A2uiBlock],
    ['McpUiProjectorCard', McpUiProjectorCard],
    ['MemoDynamicAiWindowHost', MemoDynamicAiWindowHost],
  ] as const) {
    assert.equal(
      (comp as unknown as { $$typeof?: symbol }).$$typeof,
      REACT_MEMO_TYPE,
      `Expected ${name} to be wrapped in React.memo`,
    )
  }
  const dynSrc = readSrc('src/components/uprize/dynamic-ai-windows.tsx')
  assert.ok(dynSrc.includes('const MemoDynamicWindowCard = memo('))
})
