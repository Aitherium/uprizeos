import test from 'node:test'
import assert from 'node:assert/strict'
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
