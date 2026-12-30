import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ENTER_RATIO,
  EXIT_RATIO,
  INITIAL_ZOOM_STATE,
  NeuralFxQueue,
  applyNeuralNetDelta,
  buildBreadcrumbs,
  buildFallbackNeuralNetFrame,
  computeBlastRadius,
  computeNeuralLayout,
  evaluateNodeLens,
  reduceNeuralZoom,
  searchNeuralNodes,
} from '../neuralnet-engine'
import { NeuralNetUniverseCanvas } from '../neuralnet-universe-canvas'
import { WaybarTopBar, type WaybarTopBarProps } from '../waybar-top-bar'
import { FairiesClusterSurface } from '../fairies-cluster-surface'
import {
  FAIRIES_CLUSTER_VERBS,
  FAIRIES_ORBIT_GEOMETRY,
  computeOrbitCoords,
} from '@/lib/activity-rings'

test('FAIRIES NeuralNet semantic zoom progresses Z0 -> Z1 -> Z2 -> Z3 with hysteresis', () => {
  const z1 = reduceNeuralZoom(INITIAL_ZOOM_STATE, {
    type: 'gesture',
    k: ENTER_RATIO + 0.1,
    fitK: 1,
    nearNodeId: 'mesh:aitherium-core',
  })
  assert.equal(z1.level, 'neuralnet')
  assert.equal(z1.transition, 'in')

  // Hysteresis dead-zone prevents level flicker
  const stayed = reduceNeuralZoom(z1, { type: 'gesture', k: 1.2, fitK: 1, nearNodeId: 'layer:L6' })
  assert.equal(stayed.level, 'neuralnet')

  const z2 = reduceNeuralZoom(z1, {
    type: 'gesture',
    k: ENTER_RATIO + 0.2,
    fitK: 1,
    nearNodeId: 'layer:L6',
    nearLayer: 'L6',
  })
  assert.equal(z2.level, 'constellation')
  assert.equal(z2.selectedLayer, 'L6')

  const z3 = reduceNeuralZoom(z2, { type: 'inspect_node', nodeId: 'svc:AitherRouter', layer: 'L6' })
  assert.equal(z3.inspectedNodeId, 'svc:AitherRouter')

  const frame = buildFallbackNeuralNetFrame()
  const crumbs = buildBreadcrumbs(z3, new Map(frame.nodes.map((n) => [n.id, n])))
  assert.deepEqual(
    crumbs.map((c) => c.label),
    ['AitherNet Universe', 'Aitherium Core (L0–L12)', 'L6 · Model Serving', 'AitherRouter'],
  )

  const backZ1 = reduceNeuralZoom(z3, { type: 'gesture', k: EXIT_RATIO - 0.1, fitK: 1, nearNodeId: null })
  assert.equal(backZ1.level, 'neuralnet')
  const backZ0 = reduceNeuralZoom(backZ1, { type: 'exit' })
  assert.equal(backZ0.level, 'universe')
})

test('FAIRIES NeuralNet deterministic layouts cover Z0 Galaxy, Z1 13 rings, and Z2 cross-layer satellites', () => {
  const frame = buildFallbackNeuralNetFrame()
  const l0 = computeNeuralLayout(frame, INITIAL_ZOOM_STATE)
  assert.equal(l0.byId.has('mesh:aitherium-core'), true)
  assert.equal(l0.byId.has('gpu:rtx5090'), true)
  assert.equal(l0.byId.has('layer:L6'), true)

  const l1 = computeNeuralLayout(frame, { level: 'neuralnet', selectedLayer: null, inspectedNodeId: null, transition: null })
  assert.equal(l1.rings.length, 13)
  assert.equal(l1.byId.has('svc:Flux'), true)
  assert.equal(l1.byId.has('svc:FAIRIES'), true)

  const l2 = computeNeuralLayout(frame, { level: 'constellation', selectedLayer: 'L11', inspectedNodeId: null, transition: null })
  assert.equal(l2.byId.has('layer:L11'), true)
  assert.equal(l2.byId.has('svc:FAIRIES'), true)
  assert.equal(l2.neurons.some((n) => n.isSatellite && n.node.id === 'svc:Pulse'), true)
})

test('FAIRIES NeuralNet blast radius, Pulse Pain lens isolation, and ⌘K fuzzy search work accurately', () => {
  const base = buildFallbackNeuralNetFrame()
  const frame = applyNeuralNetDelta(base, {
    ok: true,
    schema: base.schema,
    since_seq: 1,
    seq: 2,
    generated_at: base.generated_at,
    mode: 'live_mesh',
    totals: { ...base.totals, active_pain_signals: 1, total_pain_score: 0.78 },
    pulse: {
      ...base.pulse,
      active_pain_signals: 1,
      total_pain_score: 0.78,
      pain_level: 'high',
      pain_points: [
        { id: 'disk_high', category: 'resource', severity: 0.78, message: 'Low Disk Space: 98%', source: 'aitherpulse', target_node_id: 'svc:Strata', acked: false, snoozed: false },
      ],
    },
    layers: base.layers,
    hot_nodes: [{ id: 'svc:Strata', health: 'degraded', pain_score: 0.78, flux_rps: 0, flux_dropped: 0, flux_inbox: 0 }],
  })

  const blast = computeBlastRadius(frame.nodes, frame.edges, 'svc:Strata')
  assert.equal(blast.upstream.has('svc:Flux'), true)
  assert.equal(blast.downstream.has('svc:AitherBrain'), true)

  const painTargets = new Set(['svc:Strata'])
  const strataNode = frame.nodes.find((n) => n.id === 'svc:Strata')!
  const benchNode = frame.nodes.find((n) => n.id === 'svc:AitherBench')!
  const strataEval = evaluateNodeLens(strataNode, 'pulse_pain', { focusId: null, upstream: new Set(), downstream: new Set(), all: new Set() }, painTargets)
  const benchEval = evaluateNodeLens(benchNode, 'pulse_pain', { focusId: null, upstream: new Set(), downstream: new Set(), all: new Set() }, painTargets)
  assert.equal(strataEval.emphasized, true)
  assert.equal(strataEval.opacity, 1)
  assert.ok(benchEval.opacity < 0.25)

  const portHits = searchNeuralNodes(frame, '8081')
  assert.equal(portHits[0]?.node.id, 'svc:Pulse')
  const painHits = searchNeuralNodes(frame, 'pain')
  assert.equal(painHits.some((h) => h.node.id === 'svc:Strata'), true)
})

test('NeuralFxQueue bounds active synapse pulses and steps cleanly', () => {
  const q = new NeuralFxQueue(4)
  for (let i = 0; i < 6; i++) q.emit('svc:FAIRIES', 'svc:Pulse', '#38BDF8', true)
  assert.equal(q.activeCount, 4)
  q.step(0.05)
  assert.equal(q.activeCount, 4)
  for (let i = 0; i < 30; i++) q.step(0.08)
  assert.equal(q.activeCount, 0)
})

test('NeuralNetUniverseCanvas SSR renders DarkGlass HUD with 5 lenses, Pulse pill, Jump button, and zero cyan/teal', () => {
  const html = renderToStaticMarkup(
    React.createElement(NeuralNetUniverseCanvas, {
      onBackToOrbital: () => {},
      onDeepLink: () => {},
    }),
  )
  assert.match(html, /data-fairies-neuralnet="true"/)
  assert.match(html, /AitherNet Universe/)
  assert.match(html, /Pulse Pain/)
  assert.match(html, /Flux Traffic/)
  assert.match(html, /Silicon/)
  assert.match(html, /Agents/)
  assert.match(html, /Z0 Galaxy/)
  assert.match(html, /Z1 L0–L12/)
  for (const banned of ['#00E5FF', '#22D3EE', '#2DD4BF', '#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF']) {
    assert.equal(html.toUpperCase().includes(banned), false, `Found banned teal/cyan ${banned}`)
  }
})

test('FAIRIES orbital geometry clears left mode rail and center capsule across 1024-1440px and keeps 7 Platform nodes', () => {
  assert.equal(FAIRIES_ORBIT_GEOMETRY.platformRingLimit, 7)

  const appSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/os/apps/uprize-os-app.tsx'),
    'utf8',
  )
  assert.match(appSource, /FAIRIES_ORBIT_GEOMETRY\.cx/)
  assert.match(appSource, /FAIRIES_ORBIT_GEOMETRY\.rx/)
  assert.match(appSource, /FAIRIES_ORBIT_GEOMETRY\.platformRingLimit/)

  // Verify platformVerb children order keeps both NeuralNet · Pulse and MCP-to-UI Studio inside first 7 entries
  const platBlockMatch = appSource.match(/const platformVerb: ActivityVerb = \{[\s\S]*?children: \[([\s\S]*?)\],\s*\}/)
  assert.ok(platBlockMatch, 'platformVerb definition missing')
  const childIds = Array.from(platBlockMatch[1].matchAll(/id:\s*'([^']+)'/g), (m) => m[1])
  const visibleRing = childIds.slice(0, FAIRIES_ORBIT_GEOMETRY.platformRingLimit)
  assert.equal(visibleRing.includes('fairies_neuralnet_universe'), true)
  assert.equal(visibleRing.includes('fairies_swarm_mcp'), true)

  for (const count of [6, 7, 8]) {
    const cardW = count >= 7 ? FAIRIES_ORBIT_GEOMETRY.cardMaxWidthPx : 178
    const coords = computeOrbitCoords(
      count,
      FAIRIES_ORBIT_GEOMETRY.cx,
      FAIRIES_ORBIT_GEOMETRY.rx,
      FAIRIES_ORBIT_GEOMETRY.ry,
    )
    for (const width of [1024, 1280, 1440]) {
      const capW = Math.min(
        FAIRIES_ORBIT_GEOMETRY.centerCapsuleMaxPx,
        FAIRIES_ORBIT_GEOMETRY.centerCapsuleVw * width,
      )
      const capLeft = (FAIRIES_ORBIT_GEOMETRY.cx / 100) * width - capW / 2
      const capRight = (FAIRIES_ORBIT_GEOMETRY.cx / 100) * width + capW / 2
      for (let i = 0; i < coords.length; i++) {
        const pt = coords[i]
        const nodeLeft = (pt.x / 100) * width - cardW / 2
        const nodeRight = (pt.x / 100) * width + cardW / 2
        assert.ok(
          nodeLeft >= FAIRIES_ORBIT_GEOMETRY.leftRailSafePx + 12,
          `Overlap with left rail for count=${count} node=F${i + 1} at ${width}px (left=${nodeLeft.toFixed(1)}px)`,
        )
        assert.ok(
          nodeRight <= width - 12,
          `Clipped on right edge for count=${count} node=F${i + 1} at ${width}px (right=${nodeRight.toFixed(1)}px)`,
        )
        if (pt.y >= 36 && pt.y <= 64) {
          assert.ok(
            nodeRight <= capLeft - 4 || nodeLeft >= capRight + 4,
            `Overlap with center capsule for count=${count} node=F${i + 1} at ${width}px`,
          )
        }
      }
    }
  }
})

test('FAIRIES verb hotkeys are strictly unique 1-8 with Research mapped cleanly to hotkey 8', () => {
  const appSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/os/apps/uprize-os-app.tsx'),
    'utf8',
  )
  const resMatch = appSource.match(/const researchVerb: ActivityVerb = \{[\s\S]*?id:\s*'research_engine',[\s\S]*?index:\s*(\d+),[\s\S]*?keyHint:\s*'(\d+)'/)
  assert.ok(resMatch, 'researchVerb definition missing')
  assert.equal(Number(resMatch[1]), 7)
  assert.equal(resMatch[2], '8')

  // Verify keyboard handler routes verbs by keyHint cleanly
  assert.match(appSource, /const verbByKey = verbs\.find\(\(v\) => v\.keyHint === e\.key\)/)

  // Verify no duplicate keyHints across [platformVerb, ...reindexed(FAIRIES_CLUSTER_VERBS), researchVerb]
  const reindexedHints = FAIRIES_CLUSTER_VERBS.map((_, i) => String(i + 2))
  const allHints = ['1', ...reindexedHints, resMatch[2]]
  assert.deepEqual(allHints, ['1', '2', '3', '4', '5', '6', '7', '8'])
  assert.equal(new Set(allHints).size, allHints.length)
})

test('WaybarTopBar exposes NeuralNet + live AitherPulse vital pill at md+ and FairiesClusterSurface exposes WS4 launch', () => {
  const noop = () => {}
  const baseWaybarProps: WaybarTopBarProps = {
    accentHex: '#38BDF8',
    workspace: 1,
    shellMode: 'workspace',
    dateTimeText: 'Wed 30 Dec  15:00',
    openWindows: [],
    voiceListening: false,
    voiceTranscript: '',
    ttsEnabled: false,
    fieldOnly: false,
    activeAgentsCount: 8,
    totalBeadsCount: 16,
    computePct: 42,
    taskCount: 0,
    densityLabel: '524K',
    fps: 60,
    sceneName: 'Galaxy',
    rolodexOpen: false,
    radialOpen: false,
    copilotOpen: false,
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
    activeOsTier: 'fairies',
    pulseStatus: { painLevel: 'none', activePain: 0, servicesOnline: 43, servicesTotal: 43, live: true },
  }

  const calmHtml = renderToStaticMarkup(React.createElement(WaybarTopBar, baseWaybarProps))
  assert.match(calmHtml, /data-waybar-neuralnet="true"/)
  assert.match(calmHtml, /data-waybar-pulse-pill="true"/)
  assert.match(calmHtml, /data-pulse-state="healthy"/)
  assert.match(calmHtml, /Pulse calm/)
  assert.match(calmHtml, /md:inline-flex/)
  assert.equal(/data-waybar-neuralnet="true"[^>]*xl:inline-flex/.test(calmHtml), false)

  const alertHtml = renderToStaticMarkup(
    React.createElement(WaybarTopBar, {
      ...baseWaybarProps,
      pulseStatus: { painLevel: 'high', activePain: 2, cpuPercent: 89, live: true },
    }),
  )
  assert.match(alertHtml, /data-pulse-state="critical"/)
  assert.match(alertHtml, /Pulse 2 alerts/)

  const clusterHtml = renderToStaticMarkup(
    React.createElement(FairiesClusterSurface, {
      org: 'openaw',
      onOpenNeuralNet: noop,
    }),
  )
  assert.match(clusterHtml, /data-fairies-neuralnet-launch="true"/)
  assert.match(clusterHtml, /NeuralNet · WS4/)
})
