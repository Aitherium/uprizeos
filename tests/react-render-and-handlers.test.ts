import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ACTION_BAR_LANES,
  AdaptiveActionBar,
  type AdaptiveActionBarProps,
} from '@/components/uprize/adaptive-action-bar'
import { WaybarTopBar, type WaybarTopBarProps } from '@/components/uprize/waybar-top-bar'
import { SpatialRolodex, type SpatialRolodexProps } from '@/components/uprize/spatial-rolodex'
import { AgentWorkBeadspace } from '@/components/uprize/agent-work-beadspace'
import {
  DynamicAiWindowHost,
  type DynamicAiWindow,
  type DynamicAiWindowHostProps,
} from '@/components/uprize/dynamic-ai-windows'
import {
  UprizeBasicWindowHost,
  type BasicOsWindow,
  type BasicWindowHostProps,
} from '@/components/uprize/uprize-basic-windows'
import { OFFLINE_AWDIVE_STATUS } from '@/components/uprize/awdive-bridge'
import type { RolodexItem } from '@/components/os/rolodex-store'

interface CollectedElement {
  type: unknown
  props: Record<string, unknown>
}

function collectElements(node: unknown, out: CollectedElement[] = []): CollectedElement[] {
  if (!node || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') {
    return out
  }
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, out)
    return out
  }
  if (React.isValidElement(node)) {
    const props = (node.props || {}) as Record<string, unknown>
    out.push({ type: node.type, props })
    if (props.children !== undefined) {
      collectElements(props.children, out)
    }
  }
  return out
}

function extractText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (React.isValidElement(node)) {
    return extractText((node.props as Record<string, unknown>)?.children)
  }
  return ''
}

test('AdaptiveActionBar renders all 8 lanes, quota pills, F-keys, and invokes every button onClick handler', () => {
  const calls: string[] = []
  const makeProps = (quotaLabel: string): AdaptiveActionBarProps => ({
    brandGlyph: '▲',
    lane: 'enterprise',
    laneTitle: 'Enterprise Ops',
    subDeckLabel: 'WorkOS · Proton',
    subDeckIndex: 0,
    subDeckCount: 2,
    accentHex: '#10B981',
    slots: [
      {
        key: 'F1',
        id: 'slot_workos',
        icon: '🛡',
        label: 'WorkOS',
        hint: 'Open WorkOS',
        accent: '#10B981',
        onRun: () => calls.push('slot:F1'),
      },
      {
        key: 'F2',
        id: 'slot_proton',
        icon: '✉',
        label: 'Proton',
        hint: 'Open Proton Suite',
        accent: '#38BDF8',
        onRun: () => calls.push('slot:F2'),
      },
    ],
    openWindows: [
      { appId: 'settings', title: 'Settings', minimized: false, focused: true, kind: 'os' },
    ],
    contextBadge: {
      windowLabel: 'Settings',
      privacyLabel: 'tenant_audit_scoped',
      sensitive: false,
      frozen: false,
      stepsCount: 2,
      onSelectContextLane: () => calls.push('context_badge'),
    },
    quotaBadge: {
      label: quotaLabel,
      title: 'AI Backends',
      onOpenBackends: () => calls.push(`quota:${quotaLabel}`),
    },
    onOpenRadial: () => calls.push('radial'),
    onFocusWindow: (id) => calls.push(`focus:${id}`),
    onCloseWindow: (id) => calls.push(`close:${id}`),
    onFlipHorizontal: (d) => calls.push(`flipH:${d}`),
    onSelectLane: (l) => calls.push(`lane:${l}`),
    onFlipVertical: (d) => calls.push(`flipV:${d}`),
  })

  const htmlLocalOnly = renderToStaticMarkup(React.createElement(AdaptiveActionBar, makeProps('⚡ Local $0')))
  assert.ok(htmlLocalOnly.includes('⚡ Local $0'))
  assert.equal(htmlLocalOnly.toUpperCase().includes('STANDBY'), false)
  for (const lane of ACTION_BAR_LANES) {
    assert.ok(htmlLocalOnly.includes(lane.label), `Missing lane label ${lane.label}`)
  }
  assert.ok(htmlLocalOnly.includes('WorkOS'))
  assert.ok(htmlLocalOnly.includes('Proton'))

  const htmlLocalFirst = renderToStaticMarkup(React.createElement(AdaptiveActionBar, makeProps('⚡ Local 1st')))
  assert.ok(htmlLocalFirst.includes('⚡ Local 1st'))

  const tree = AdaptiveActionBar(makeProps('⚡ Local $0'))
  const buttons = collectElements(tree).filter((el) => el.type === 'button')
  assert.ok(buttons.length >= 12)
  for (const btn of buttons) {
    assert.equal(btn.props.type, 'button')
    if (typeof btn.props.onClick === 'function') {
      ;(btn.props.onClick as (ev?: unknown) => void)({ stopPropagation: () => {} })
    }
  }

  assert.ok(calls.includes('radial'))
  assert.ok(calls.includes('focus:settings'))
  assert.ok(calls.includes('close:settings'))
  assert.ok(calls.includes('lane:enterprise'))
  assert.ok(calls.includes('lane:xr'))
  assert.ok(calls.includes('lane:context'))
  assert.ok(calls.includes('flipH:-1'))
  assert.ok(calls.includes('flipH:1'))
  assert.ok(calls.includes('flipV:-1'))
  assert.ok(calls.includes('flipV:1'))
  assert.ok(calls.includes('slot:F1'))
  assert.ok(calls.includes('slot:F2'))
  assert.ok(calls.includes('context_badge'))
  assert.ok(calls.includes('quota:⚡ Local $0'))
})

test('WaybarTopBar renders Dive control (zero STANDBY), workspaces 1-4, and quota pill cleanly', () => {
  const props: WaybarTopBarProps = {
    accentHex: '#10B981',
    workspace: 1,
    shellMode: 'workspace',
    dateTimeText: 'Mon 29 Dec 01:40',
    openWindows: [{ id: 'settings', title: 'Settings', kind: 'os', focused: true, minimized: false }],
    voiceListening: false,
    voiceTranscript: '',
    ttsEnabled: true,
    fieldOnly: false,
    activeAgentsCount: 3,
    totalBeadsCount: 12,
    computePct: 42,
    taskCount: 2,
    densityLabel: '524K',
    fps: 60,
    sceneName: 'Torus',
    rolodexOpen: false,
    radialOpen: false,
    copilotOpen: false,
    onSelectWorkspace: () => {},
    onSpawnDynamicApp: () => {},
    onSelectShellMode: () => {},
    onOpenFiles: () => {},
    onOpenTerminal: () => {},
    onOpenBrowser: () => {},
    onOpenSettings: () => {},
    onFocusWindow: () => {},
    onToggleVoice: () => {},
    onToggleTts: () => {},
    onToggleFieldOnly: () => {},
    onToggleRolodex: () => {},
    onToggleRadial: () => {},
    onToggleCopilot: () => {},
    onOpenTaskDrawer: () => {},
    onOpenOnboarding: () => {},
    onCycleDensity: () => {},
    onCycleScene: () => {},
    onShowDesktop: () => {},
    awdiveStatus: OFFLINE_AWDIVE_STATUS,
    quotaLabel: '$0 · 39/40',
    quotaTitle: 'Local Sovereign Quota',
    onOpenBackends: () => {},
  }
  const html = renderToStaticMarkup(React.createElement(WaybarTopBar, props))
  assert.ok(html.includes('Dive'))
  assert.equal(html.toUpperCase().includes('STANDBY'), false)
  assert.ok(html.includes('$0 · 39/40'))
  assert.ok(html.includes('Workspace 1'))
  assert.ok(html.includes('Settings'))
})

test('SpatialRolodex renders pin_ delete button only on pinned/custom cards', () => {
  const items: RolodexItem[] = [
    {
      id: 'builtin_workos',
      title: 'WorkOS Trust',
      subtitle: 'Enterprise SSO',
      kind: 'app',
      target: 'workos',
      deck: 'Ops',
      favorite: true,
      order: 1,
    },
    {
      id: 'pin_custom_1',
      title: 'Pinned KPI Board',
      subtitle: 'Custom pinned app',
      kind: 'url',
      target: 'https://example.internal/kpi',
      deck: 'Custom',
      favorite: true,
      order: 2,
    },
  ]
  const baseProps: SpatialRolodexProps = {
    open: true,
    items,
    syncState: 'local',
    accentHex: '#10B981',
    activeDeck: 'all',
    onDeckChange: () => {},
    onClose: () => {},
    onLaunch: () => {},
    onToggleFavorite: () => {},
    onAddItem: () => null,
    onRemoveItem: () => {},
  }
  const htmlWithPin = renderToStaticMarkup(React.createElement(SpatialRolodex, baseProps))
  assert.ok(htmlWithPin.includes('Delete pinned card'))
  assert.ok(htmlWithPin.includes('Pinned KPI Board'))
  assert.equal(htmlWithPin.toUpperCase().includes('STANDBY'), false)

  const htmlBuiltInOnly = renderToStaticMarkup(
    React.createElement(SpatialRolodex, { ...baseProps, items: [items[0]] }),
  )
  assert.equal(htmlBuiltInOnly.includes('Delete pinned card'), false)
})

test('AgentWorkBeadspace renders microagent swarm engines without STANDBY', () => {
  const html = renderToStaticMarkup(
    React.createElement(AgentWorkBeadspace, {
      agentFilter: null,
      accentHex: '#10B981',
      onAgentFilterChange: () => {},
    }),
  )
  assert.ok(html.includes('Swarm100K'))
  assert.ok(html.includes('Swarm10K'))
  assert.ok(html.includes('awzeal-microsec'))
  assert.ok(html.includes('Fusion (:8150)'))
  assert.equal(html.toUpperCase().includes('STANDBY'), false)
})

test('DynamicAiWindowHost renders A2UI v1 vs LIVE AI v1 badges and wires card handlers', () => {
  const makeWin = (id: string, engine: DynamicAiWindow['engine'], title: string): DynamicAiWindow => ({
    id,
    surfaceId: `surf_${id}`,
    title,
    subtitle: 'Dynamic app',
    prompt: 'Build KPI',
    verb: 'finance',
    accent: '#10B981',
    engine,
    a2uiSource:
      engine === 'a2ui-compiler'
        ? '[{"version":"v0.9","createSurface":{"surfaceId":"surf_a2","catalogId":"basic"}}]'
        : undefined,
    htmlSource: engine === 'local-html' ? '<div>Hello</div>' : undefined,
    actions: [],
    minimized: false,
    maximized: false,
    x: 40,
    y: 40,
    w: 480,
    h: 360,
    z: 10,
  })

  const windows: DynamicAiWindow[] = [
    makeWin('w_a2ui', 'a2ui-compiler', 'A2UI Window'),
    makeWin('w_html', 'local-html', 'HTML Window'),
  ]
  const events: string[] = []
  const hostProps: DynamicAiWindowHostProps = {
    windows,
    focusedId: 'w_a2ui',
    swept: false,
    onFocus: (id) => events.push(`focus:${id}`),
    onMove: (id, x, y) => events.push(`move:${id}:${x},${y}`),
    onResize: (id, w, h) => events.push(`resize:${id}:${w},${h}`),
    onToggleMaximize: (id) => events.push(`max:${id}`),
    onMinimize: (id) => events.push(`min:${id}`),
    onClose: (id) => events.push(`close:${id}`),
    onUndo: (id) => events.push(`undo:${id}`),
    onRetry: (w) => events.push(`retry:${w.id}`),
    onAction: (w) => events.push(`action:${w.id}`),
    onFollowUp: (w, txt) => events.push(`follow:${w.id}:${txt}`),
  }

  const html = renderToStaticMarkup(React.createElement(DynamicAiWindowHost, hostProps))
  assert.ok(html.includes('A2UI v1'))
  assert.ok(html.includes('LIVE AI v1'))
  assert.equal(html.toUpperCase().includes('STANDBY'), false)

  const tree = DynamicAiWindowHost(hostProps)
  const cards = collectElements(tree).filter((el) => typeof el.type === 'function')
  assert.equal(cards.length, 2)
  const firstCardProps = cards[0].props as {
    onFocus: () => void
    onMinimize: () => void
    onClose: () => void
    onToggleMaximize: () => void
  }
  firstCardProps.onFocus()
  firstCardProps.onMinimize()
  firstCardProps.onToggleMaximize()
  firstCardProps.onClose()
  assert.deepEqual(events, ['focus:w_a2ui', 'min:w_a2ui', 'max:w_a2ui', 'close:w_a2ui'])
})

test('UprizeBasicWindowHost renders SettingsBody controls (Local Only ($0), Local First, OS Tiers) and wires handlers', () => {
  const settingsWin: BasicOsWindow = {
    id: 'settings',
    title: 'Settings',
    minimized: false,
    maximized: false,
    x: 80,
    y: 80,
    w: 560,
    h: 480,
    z: 20,
  }
  const protonWin: BasicOsWindow = {
    id: 'proton',
    title: 'Proton Suite',
    minimized: false,
    maximized: false,
    x: 120,
    y: 120,
    w: 560,
    h: 480,
    z: 21,
  }
  const events: string[] = []
  const props: BasicWindowHostProps = {
    windows: [settingsWin, protonWin],
    focusedId: 'settings',
    swept: false,
    accentHex: '#10B981',
    shellMode: 'workspace',
    density: 524288,
    sceneId: 0,
    ttsEnabled: true,
    onFocus: (id) => events.push(`focus:${id}`),
    onMove: () => {},
    onResize: () => {},
    onToggleMaximize: (id) => events.push(`max:${id}`),
    onMinimize: (id) => events.push(`min:${id}`),
    onClose: (id) => events.push(`close:${id}`),
    onCustomize: () => {},
    onUndoCustom: () => {},
    onToggleNative: () => {},
    onRunCommand: () => {},
    onGenerateFromText: () => {},
    onChangeShellMode: (m) => events.push(`shell:${m}`),
    onChangeDensity: (d) => events.push(`density:${d}`),
    onChangeScene: (s) => events.push(`scene:${s}`),
    onToggleTts: () => events.push('tts'),
  }

  const html = renderToStaticMarkup(React.createElement(UprizeBasicWindowHost, props))
  for (const expectedText of [
    'Local Only ($0)',
    'Local First',
    'Hybrid Fusion',
    'Cloud / BYOK',
    '✿ HearthOS',
    '◈ AitherOS',
    '▲ UprizeOS',
    '✦ FAIRIES',
    'Read-Back Status',
    'Wi-Fi:',
    'Bluetooth:',
    'DND:',
    'OFFLINE',
    'AitherMail',
  ]) {
    assert.ok(html.includes(expectedText), `Missing SettingsBody label: ${expectedText}`)
  }
  assert.match(html, /AitherMail.*OFFLINE/)
  assert.equal(html.toUpperCase().includes('STANDBY'), false)

  const tree = UprizeBasicWindowHost(props)
  const els = collectElements(tree)
  const frame = els.find((el) => typeof el.type === 'function' && el.props.win)
  assert.ok(frame)
  ;(frame.props.onMinimize as () => void)()
  ;(frame.props.onClose as () => void)()
  const settingsEl = els.find(
    (el) => typeof el.type === 'function' && typeof el.props.onChangeShellMode === 'function',
  )
  assert.ok(settingsEl)
  ;(settingsEl.props.onChangeShellMode as (m: string) => void)('power')
  ;(settingsEl.props.onToggleTts as () => void)()
  assert.deepEqual(events, ['min:settings', 'close:settings', 'shell:power', 'tts'])
  assert.equal(extractText(React.createElement('span', null, 'ok')), 'ok')
})
