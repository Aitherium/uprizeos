import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import {
  UPRIZE_GESTURE_ACTIONS,
  UPRIZE_GESTURE_EVENT,
  dispatchUprizeGesture,
  getRegisteredGestureDismissCount,
  normalizeUprizeGestureDetail,
  pickTopShellOverlay,
  registerGestureDismissHandler,
  resetGestureDismissRegistryForTests,
  resolveGestureWindowPlan,
  tryDismissTopGestureOverlay,
} from '../src/lib/uprize-gestures'
import {
  computeBoundedWindowRect,
  computeRestoredFloatingRect,
  computeSnapZoneRect,
  scaleWindowRectByFactor,
  type SwitchableWindowItem,
} from '../src/lib/window-geometry'
import { subscribeNativeGesture } from '../src/components/uprize/native-bridge'

const ROOT = path.resolve(__dirname, '..', '..')

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('normalizeUprizeGestureDetail validates all 8 canonical actions, aliases, and scale/dir sanitization', () => {
  for (const action of UPRIZE_GESTURE_ACTIONS) {
    assert.deepEqual(normalizeUprizeGestureDetail({ action }), { action })
    assert.deepEqual(normalizeUprizeGestureDetail(action), { action })
  }

  assert.deepEqual(normalizeUprizeGestureDetail({ action: 'PINCH_SCALE', scale: 0.82, dir: 'IN' }), {
    action: 'pinch_scale',
    scale: 0.82,
    dir: 'in',
  })
  assert.deepEqual(normalizeUprizeGestureDetail({ action: 'pinch', scale: '1.18' }), {
    action: 'pinch_scale',
    scale: 1.18,
  })
  assert.deepEqual(normalizeUprizeGestureDetail({ action: '3f-down' }), { action: '3f_down' })
  assert.deepEqual(normalizeUprizeGestureDetail({ action: 'snap-left' }), { action: 'snap_left' })

  // Invalid scales are stripped without crashing
  assert.deepEqual(normalizeUprizeGestureDetail({ action: 'pinch_scale', scale: -2 }), {
    action: 'pinch_scale',
  })
  assert.deepEqual(normalizeUprizeGestureDetail({ action: 'pinch_scale', scale: Number.NaN }), {
    action: 'pinch_scale',
  })

  // Malformed/unknown payloads return null
  assert.equal(normalizeUprizeGestureDetail(null), null)
  assert.equal(normalizeUprizeGestureDetail(undefined), null)
  assert.equal(normalizeUprizeGestureDetail({}), null)
  assert.equal(normalizeUprizeGestureDetail({ action: 'unknown_gesture' }), null)
})

test('computeRestoredFloatingRect restores full-stage windows to visibly floating centered rect at 1280x800 and 1440x900', () => {
  for (const [vw, vh] of [
    [1280, 800],
    [1440, 900],
  ] as const) {
    const opts = { vw, vh, showWindowStrip: false, showAdaptiveBar: true }
    const fullBleed = { x: 8, y: 8, w: vw - 16, h: vh - 94 - 16 }
    const restored = computeRestoredFloatingRect(fullBleed, false, opts)
    const expectedCenter = computeSnapZoneRect('center', false, opts)
    assert.deepEqual(restored, {
      x: expectedCenter.x,
      y: expectedCenter.y,
      w: expectedCenter.w,
      h: expectedCenter.h,
    })
    assert.ok(restored.w < fullBleed.w, `restored width ${restored.w} should be smaller than full stage ${fullBleed.w}`)
    assert.ok(restored.h < fullBleed.h, `restored height ${restored.h} should be smaller than full stage ${fullBleed.h}`)

    // Already custom-sized floating window keeps its bounded size
    const custom = { x: 120, y: 60, w: 740, h: 480 }
    const kept = computeRestoredFloatingRect(custom, false, opts)
    assert.deepEqual(kept, custom)
  }
})

test('scaleWindowRectByFactor smoothly scales around center and clamps within stage bounds', () => {
  const opts = { vw: 1440, vh: 900, showWindowStrip: false, showAdaptiveBar: true }
  const initial = computeBoundedWindowRect(960, 620, 0, false, opts)

  // Pinch inward on a maximized window unmaximizes smoothly and shrinks
  const fromMaxIn = scaleWindowRectByFactor({ ...initial, maximized: true }, 0.78, false, opts)
  assert.equal(fromMaxIn.maximized, false)
  assert.ok(fromMaxIn.w < 1440 - 16)
  assert.ok(fromMaxIn.h < 900 - 94 - 16)
  assert.ok(fromMaxIn.x >= 8 && fromMaxIn.y >= 8)

  // Pinch outward on an already maximized window preserves maximized without jitter
  const fromMaxOut = scaleWindowRectByFactor({ ...initial, maximized: true }, 1.2, false, opts)
  assert.equal(fromMaxOut.maximized, true)

  // Pinch outward on a floating window grows around its center and clamps within viewport
  const smallFloating = { x: 420, y: 180, w: 600, h: 400, maximized: false }
  const grown = scaleWindowRectByFactor(smallFloating, 1.25, false, opts)
  assert.equal(grown.maximized, false)
  assert.equal(grown.w, 750)
  assert.equal(grown.h, 500)
  assert.ok(Math.abs(grown.x + grown.w / 2 - (smallFloating.x + smallFloating.w / 2)) <= 1)
  assert.ok(Math.abs(grown.y + grown.h / 2 - (smallFloating.y + smallFloating.h / 2)) <= 1)

  // Extreme shrink never drops below safe minimums (360x260)
  const shrunk = scaleWindowRectByFactor(smallFloating, 0.1, false, opts)
  assert.ok(shrunk.w >= 360 && shrunk.h >= 260)
  assert.ok(shrunk.x >= 8 && shrunk.y >= 8)

  // Extreme grow never exceeds stage bounds
  const maxed = scaleWindowRectByFactor(smallFloating, 9.0, false, opts)
  assert.ok(maxed.w <= 1440 - 16)
  assert.ok(maxed.h <= 900 - 94 - 16)
  assert.ok(maxed.x >= 8 && maxed.y >= 8)
})

test('registerGestureDismissHandler dismisses nested modals in strict priority + LIFO order', () => {
  resetGestureDismissRegistryForTests()
  const dismissed: string[] = []

  const unregDrawer = registerGestureDismissHandler('server-manager:dry-run-drawer', 60, () => {
    dismissed.push('dry-run-drawer')
    return true
  })
  const unregDrill = registerGestureDismissHandler('os-drilldown:1', 70, () => {
    dismissed.push('drilldown')
    return true
  })
  const unregT2 = registerGestureDismissHandler('a2a-studio:t2-gate', 85, () => {
    dismissed.push('t2-gate')
    return true
  })
  const unregAction = registerGestureDismissHandler('os-action-modal:1', 90, () => {
    dismissed.push('action-modal')
    return true
  })

  assert.equal(getRegisteredGestureDismissCount(), 4)

  assert.equal(tryDismissTopGestureOverlay(), true)
  assert.deepEqual(dismissed, ['action-modal'])
  unregAction()

  assert.equal(tryDismissTopGestureOverlay(), true)
  assert.deepEqual(dismissed, ['action-modal', 't2-gate'])
  unregT2()

  assert.equal(tryDismissTopGestureOverlay(), true)
  assert.deepEqual(dismissed, ['action-modal', 't2-gate', 'drilldown'])
  unregDrill()

  assert.equal(tryDismissTopGestureOverlay(), true)
  assert.deepEqual(dismissed, ['action-modal', 't2-gate', 'drilldown', 'dry-run-drawer'])
  unregDrawer()

  assert.equal(getRegisteredGestureDismissCount(), 0)
  assert.equal(tryDismissTopGestureOverlay(), false)
})

test('pickTopShellOverlay respects visual z-order across all shell overlays and drawers', () => {
  assert.equal(pickTopShellOverlay({}), null)
  assert.equal(
    pickTopShellOverlay({
      copilot: true,
      extensions: true,
      window_switcher: true,
    }),
    'window_switcher',
  )
  assert.equal(
    pickTopShellOverlay({
      copilot: true,
      brain: true,
      server_oobe: true,
    }),
    'server_oobe',
  )
  assert.equal(
    pickTopShellOverlay({
      adaptive_popover: true,
      theme_picker: true,
      copilot: true,
    }),
    'copilot',
  )
})

test('resolveGestureWindowPlan drives full gesture lifecycle on A2A · MCP-to-UI · Hydra Ops Studio', () => {
  const studioWindow = {
    kind: 'os' as const,
    id: 'a2a_studio',
    title: 'A2A · MCP-to-UI · Hydra Ops Studio',
    maximized: true,
  }
  const studioItem: SwitchableWindowItem = {
    id: 'a2a_studio',
    kind: 'os',
    title: studioWindow.title,
    z: 42,
    minimized: false,
  }

  // 1. With Hard T2 modal open inside A2A Studio -> 3f_down dismisses modal first (does NOT minimize studio)
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_down' },
      hasRegisteredChildOverlay: true,
      topShellOverlay: null,
      staged: false,
      focusedWindow: studioWindow,
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    { kind: 'dismiss_child_overlay' },
  )

  // 2. With no modal open and studio maximized -> 3f_down unmaximizes to floating
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_down' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: studioWindow,
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'unmaximize_window',
      target: { kind: 'os', id: 'a2a_studio' },
      title: studioWindow.title,
    },
  )

  // 3. When studio is floating -> 3f_down minimizes to dock/window-strip
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_down' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: { ...studioWindow, maximized: false },
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'minimize_window',
      target: { kind: 'os', id: 'a2a_studio' },
      title: studioWindow.title,
    },
  )

  // 4. When studio is minimized and no visible window exists -> 3f_up restores it!
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_up' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: null,
      minimizedWindows: [{ ...studioItem, minimized: true }],
      switchableWindows: [{ ...studioItem, minimized: true }],
      currentSwitcherKey: null,
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'restore_window',
      switcherKey: 'os:a2a_studio',
      title: studioWindow.title,
    },
  )

  // 5. When studio is floating -> 3f_up maximizes cleanly
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_up' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: { ...studioWindow, maximized: false },
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'maximize_window',
      target: { kind: 'os', id: 'a2a_studio' },
      title: studioWindow.title,
    },
  )

  // 6. snap_left & snap_right work cleanly on A2A Studio (even when maximized)
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: 'snap_left' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: studioWindow,
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'snap_window',
      target: { kind: 'os', id: 'a2a_studio' },
      zone: 'left',
      title: studioWindow.title,
    },
  )

  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: 'snap_right' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: studioWindow,
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'snap_window',
      target: { kind: 'os', id: 'a2a_studio' },
      zone: 'right',
      title: studioWindow.title,
    },
  )

  // 7. pinch_scale smoothly scales A2A Studio
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: 'pinch_scale', scale: 0.85 },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: studioWindow,
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'pinch_scale_window',
      target: { kind: 'os', id: 'a2a_studio' },
      scale: 0.85,
      title: studioWindow.title,
    },
  )

  // 8. close closes A2A Studio cleanly when no modal/overlay is open
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: 'close' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: studioWindow,
      minimizedWindows: [],
      switchableWindows: [studioItem],
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 4,
      fieldOnly: false,
    }),
    {
      kind: 'close_window',
      target: { kind: 'os', id: 'a2a_studio' },
      title: studioWindow.title,
    },
  )
})

test('resolveGestureWindowPlan cycles across basic, sibling Hydra, and dynamic AI windows and handles overlays/staging', () => {
  const windows: SwitchableWindowItem[] = [
    { id: 'a2a_studio', kind: 'os', title: 'A2A · MCP-to-UI · Hydra Ops Studio', z: 50, minimized: false },
    { id: 'head_gidora', kind: 'hydra', title: 'Gidora', z: 45, minimized: false },
    { id: 'aiw_ops', kind: 'ai', title: 'Agent Ops Board', z: 40, minimized: false },
    { id: 'server_manager', kind: 'os', title: 'Server Manager', z: 35, minimized: true },
  ]

  const next = resolveGestureWindowPlan({
    detail: { action: 'cycle_next' },
    hasRegisteredChildOverlay: false,
    topShellOverlay: null,
    staged: false,
    focusedWindow: { kind: 'os', id: 'a2a_studio', title: 'A2A · MCP-to-UI · Hydra Ops Studio', maximized: true },
    minimizedWindows: [windows[3]],
    switchableWindows: windows,
    currentSwitcherKey: 'os:a2a_studio',
    workspace: 1,
    fieldOnly: false,
  })
  assert.deepEqual(next, {
    kind: 'cycle_focus',
    switcherKey: 'hydra:head_gidora',
    title: 'Gidora',
    direction: 1,
  })

  const prev = resolveGestureWindowPlan({
    detail: { action: 'cycle_prev' },
    hasRegisteredChildOverlay: false,
    topShellOverlay: null,
    staged: false,
    focusedWindow: { kind: 'os', id: 'a2a_studio', title: 'A2A · MCP-to-UI · Hydra Ops Studio', maximized: true },
    minimizedWindows: [windows[3]],
    switchableWindows: windows,
    currentSwitcherKey: 'os:a2a_studio',
    workspace: 1,
    fieldOnly: false,
  })
  assert.deepEqual(prev, {
    kind: 'cycle_focus',
    switcherKey: 'os:server_manager',
    title: 'Server Manager',
    direction: -1,
  })

  // Staged windows unstage on 3f_up
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_up' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: true,
      focusedWindow: null,
      minimizedWindows: [],
      switchableWindows: windows,
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 1,
      fieldOnly: false,
    }),
    { kind: 'unstage_windows' },
  )

  // Shell drawer closes before window on close & 3f_down
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: 'close' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: 'extensions',
      staged: false,
      focusedWindow: { kind: 'os', id: 'a2a_studio', title: 'A2A · MCP-to-UI · Hydra Ops Studio', maximized: true },
      minimizedWindows: [],
      switchableWindows: windows,
      currentSwitcherKey: 'os:a2a_studio',
      workspace: 1,
      fieldOnly: false,
    }),
    { kind: 'dismiss_shell_overlay', overlay: 'extensions' },
  )

  // WS 4 with no window/overlay returns cleanly to WS 1 on 3f_down
  assert.deepEqual(
    resolveGestureWindowPlan({
      detail: { action: '3f_down' },
      hasRegisteredChildOverlay: false,
      topShellOverlay: null,
      staged: false,
      focusedWindow: null,
      minimizedWindows: [],
      switchableWindows: [],
      currentSwitcherKey: null,
      workspace: 4,
      fieldOnly: false,
    }),
    { kind: 'return_workspace_home' },
  )
})

test('subscribeNativeGesture receives native WebKitGTK CustomEvent("uprize:gesture") with cancelable: false', () => {
  const prevWindow = (globalThis as Record<string, unknown>).window
  const target = new EventTarget()
  ;(globalThis as Record<string, unknown>).window = target

  try {
    const received: Array<{ action: string; scale?: number; dir?: string }> = []
    const unsub = subscribeNativeGesture((detail) => {
      received.push(detail)
    })

    // Exact dispatch shape from awnix-uprize-desktop (cancelable defaults to false)
    target.dispatchEvent(
      new CustomEvent(UPRIZE_GESTURE_EVENT, { detail: { action: '3f_down' } }),
    )
    target.dispatchEvent(
      new CustomEvent(UPRIZE_GESTURE_EVENT, { detail: { action: 'pinch_scale', scale: 0.88 } }),
    )
    target.dispatchEvent(
      new CustomEvent(UPRIZE_GESTURE_EVENT, { detail: { action: 'invalid_action' } }),
    )
    dispatchUprizeGesture({ action: 'snap_left' })

    assert.deepEqual(received, [
      { action: '3f_down' },
      { action: 'pinch_scale', scale: 0.88 },
      { action: 'snap_left' },
    ])

    unsub()
    target.dispatchEvent(new CustomEvent(UPRIZE_GESTURE_EVENT, { detail: { action: 'close' } }))
    assert.equal(received.length, 3)
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window
    } else {
      ;(globalThis as Record<string, unknown>).window = prevWindow
    }
  }
})

test('source contract: uprize-os-app, modals, and all in-OS windows wire universal gestures with zero touch/wheel traps', () => {
  const osApp = readRepoFile('src/components/os/apps/uprize-os-app.tsx')
  assert.match(osApp, /subscribeNativeGesture/)
  assert.match(osApp, /resolveGestureWindowPlan/)
  assert.match(osApp, /tryDismissTopGestureOverlay/)
  assert.match(osApp, /scaleWindowRectByFactor/)
  assert.match(osApp, /computeRestoredFloatingRect/)
  assert.match(osApp, /iframe\[data-hearth-iframe="true"\]/)

  // Modal & drawer hosts register with the universal gesture dismiss stack
  for (const modalFile of [
    'src/components/uprize/os-drill-modals.tsx',
    'src/components/uprize/a2a-mcp-studio-window.tsx',
    'src/components/uprize/server-manager-window.tsx',
    'src/components/uprize/neuralnet-universe-canvas.tsx',
    'src/components/uprize/waybar-top-bar.tsx',
    'src/components/uprize/aither-cortana-brain-drawer.tsx',
  ]) {
    const src = readRepoFile(modalFile)
    assert.match(src, /registerGestureDismissHandler/, `${modalFile} must register modal/drawer gesture dismissal`)
  }

  // Maximized window titlebars must NOT unconditionally trap gestures with touchAction: 'none'
  for (const frameFile of [
    'src/components/uprize/uprize-basic-windows.tsx',
    'src/components/uprize/dynamic-ai-windows.tsx',
  ]) {
    const src = readRepoFile(frameFile)
    assert.match(
      src,
      /touchAction:\s*win\.maximized\s*\?\s*['"]manipulation['"]\s*:\s*['"]none['"]/,
      `${frameFile} titlebar should release touch-action when maximized`,
    )
    assert.match(
      src,
      /e\.pointerType === ['"]touch['"] && !e\.isPrimary/,
      `${frameFile} drag/resize must ignore secondary multi-touch contacts`,
    )
  }

  // AdaptiveActionBar & SpatialRolodex must ignore pinch-zoom ctrlKey wheel events and never call passive preventDefault
  const actionBar = readRepoFile('src/components/uprize/adaptive-action-bar.tsx')
  assert.match(actionBar, /if\s*\(e\.ctrlKey\)\s*return/)
  assert.doesNotMatch(actionBar, /onWheel=\{\(e\)\s*=>\s*\{[\s\S]{0,240}e\.preventDefault\(\)/)

  const rolodex = readRepoFile('src/components/uprize/spatial-rolodex.tsx')
  assert.match(rolodex, /const handleWheel[\s\S]{0,120}if\s*\(e\.ctrlKey\)\s*return/)

  // All flagship in-OS windows & drawers must remain completely free of touch-none / touchAction: 'none' body traps
  const auditedSurfaces = [
    'src/components/uprize/a2a-mcp-studio-window.tsx',
    'src/components/uprize/occupysaas-suite-window.tsx',
    'src/components/uprize/enterprise-workos-window.tsx',
    'src/components/uprize/server-manager-window.tsx',
    'src/components/uprize/connect-workspace-window.tsx',
    'src/components/uprize/fairies-research-software-window.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/homeos-openaw-surface.tsx',
    'src/components/uprize/hearth-web-embed.tsx',
    'src/components/uprize/extension-store-drawer.tsx',
    'src/components/uprize/spatial-copilot-drawer.tsx',
    'src/components/uprize/aither-cortana-brain-drawer.tsx',
    'src/components/uprize/server-oobe-modal.tsx',
    'src/components/uprize/uprize-onboarding.tsx',
    'src/components/uprize/radial-quick-menu.tsx',
    'src/components/uprize/hydra-desk-rail.tsx',
    'src/components/uprize/os-drill-modals.tsx',
  ]
  for (const rel of auditedSurfaces) {
    const src = readRepoFile(rel)
    assert.doesNotMatch(src, /\btouch-none\b/, `${rel} must not contain touch-none gesture trap`)
    assert.doesNotMatch(src, /touchAction:\s*['"]none['"]/, `${rel} must not contain touchAction: 'none' trap`)
  }
})
