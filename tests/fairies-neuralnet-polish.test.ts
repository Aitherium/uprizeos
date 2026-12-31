import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  CAMERA_MAX_K,
  CAMERA_MIN_K,
  LAYER_META,
  LAYER_ORDER,
  buildFallbackNeuralNetFrame,
  clampCameraZoom,
  computeNeuralLayout,
  createCameraState,
  describeLayerFlux,
  describeNodeFlux,
  searchNeuralNodes,
  stepDampedCamera,
  zoomCameraAtScreenPoint,
} from '../src/components/uprize/neuralnet-engine'
import { NeuralNetUniverseCanvas } from '../src/components/uprize/neuralnet-universe-canvas'
import {
  NeuralNetInspectorWindow,
  clampInspectorOffset,
} from '../src/components/uprize/neuralnet-inspector-window'
import {
  AetherParticleField,
  MAX_PARTICLE_DPR,
  PARTICLE_IDLE_AFTER_MS,
  STATS_REPORT_INTERVAL_MS,
  computeParticleBackingSize,
  createOrbitCameraState,
  stepOrbitCamera,
} from '../src/components/uprize/aether-particle-field'
import {
  GLOBE_IDLE_AFTER_MS,
  MAX_GLOBE_DPR,
  ShadowBrokerEarthGlobe,
  shortestAngleDeltaDeg,
  stepGlobeMotion,
} from '../src/components/uprize/shadowbroker-earth-globe'

const BANNED_CYAN_HEXES = ['#00E5FF', '#22D3EE', '#2DD4BF', '#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF']
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

function readSource(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
}

test('NeuralNet camera physics pins cursor world point on zoom and damps glide inertia cleanly', () => {
  const cam = createCameraState(1.0)
  const vw = 1280
  const vh = 800
  const sx = 920
  const sy = 260
  const beforeWx = (sx - vw / 2) / cam.targetK + cam.targetX
  const beforeWy = (sy - vh / 2) / cam.targetK + cam.targetY

  const nextK = zoomCameraAtScreenPoint(cam, 1.5, sx, sy, vw, vh)
  assert.equal(nextK, 1.5)

  const afterWx = (sx - vw / 2) / cam.targetK + cam.targetX
  const afterWy = (sy - vh / 2) / cam.targetK + cam.targetY
  assert.ok(Math.abs(afterWx - beforeWx) < 1e-6, 'cursor X drifted during zoom')
  assert.ok(Math.abs(afterWy - beforeWy) < 1e-6, 'cursor Y drifted during zoom')

  assert.equal(clampCameraZoom(0.01), CAMERA_MIN_K)
  assert.equal(clampCameraZoom(99), CAMERA_MAX_K)
  assert.equal(clampCameraZoom(Number.NaN), 1)

  // Damped release inertia glides and settles
  cam.vx = 600
  cam.vy = -300
  let moving = true
  for (let i = 0; i < 160; i++) {
    moving = stepDampedCamera(cam, 1 / 60, { dragging: false, reducedMotion: false })
  }
  assert.equal(moving, false, 'damped camera failed to settle')
  assert.equal(cam.vx, 0)
  assert.equal(cam.vy, 0)
  assert.ok(cam.x > 0, 'positive inertia velocity should glide camera +X')

  // Reduced motion snaps immediately in 1 step
  cam.targetX = -140
  cam.targetY = 85
  cam.targetK = 1.25
  cam.vx = 400
  const rmMoving = stepDampedCamera(cam, 1 / 60, { reducedMotion: true })
  assert.equal(rmMoving, false)
  assert.equal(cam.x, -140)
  assert.equal(cam.y, 85)
  assert.equal(cam.k, 1.25)
  assert.equal(cam.vx, 0)
})

test('NeuralNet engine exposes human-readable L0-L12 layer metadata, Flux diagnostics, bidirectional deps, and fuzzy search', () => {
  const frame = buildFallbackNeuralNetFrame()
  assert.equal(LAYER_ORDER.length, 13)
  for (const lid of LAYER_ORDER) {
    const meta = LAYER_META[lid]
    assert.ok(meta, `Missing LAYER_META for ${lid}`)
    assert.ok(meta.shortDesc.length > 12)
    assert.ok(meta.fluxRole.length > 12)
    const diag = describeLayerFlux(lid, frame)
    assert.match(diag.title, new RegExp(`^${lid} · `))
    assert.equal(diag.healthTone, 'healthy')
  }

  // Bidirectional dependents backfilled in fallback blueprint
  const fluxNode = frame.nodes.find((n) => n.id === 'svc:Flux')!
  assert.ok(fluxNode.dependents.includes('svc:Strata'))
  assert.ok(fluxNode.dependents.includes('svc:Genesis'))
  assert.ok(fluxNode.dependents.includes('svc:Pulse'))
  assert.ok(frame.totals.flux_rps > 0)

  // Node Flux human-readable explanations across states
  assert.equal(describeNodeFlux(fluxNode).tone, 'healthy')
  assert.equal(describeNodeFlux({ ...fluxNode, flux_inbox: 310 }).tone, 'warn')
  assert.equal(describeNodeFlux({ ...fluxNode, flux_dropped: 2.5 }).tone, 'critical')
  assert.equal(describeNodeFlux({ ...fluxNode, health: 'down' }).tone, 'critical')

  // Layer label & fuzzy subsequence matching in Neural Jump
  const servingHits = searchNeuralNodes(frame, 'serving')
  assert.equal(servingHits[0]?.node.id, 'layer:L6')
  const fuzzyRouter = searchNeuralNodes(frame, 'ar')
  assert.equal(fuzzyRouter.some((h) => h.node.id === 'svc:AitherRouter'), true)
})

test('NeuralNetInspectorWindow clamps viewport offset and renders L0-L12 ladder + plain-English Flux view', () => {
  const clamped = clampInspectorOffset({ x: -1600, y: 1200 }, 1280, 800, 388, 460, 76)
  assert.ok(clamped.x >= -900, 'Inspector allowed dragging past left viewport edge')
  assert.ok(clamped.y <= 700, 'Inspector allowed dragging below bottom viewport edge')

  const frame = buildFallbackNeuralNetFrame()
  const router = frame.nodes.find((n) => n.id === 'svc:AitherRouter')!
  const html = renderToStaticMarkup(
    React.createElement(NeuralNetInspectorWindow, {
      frame,
      node: router,
      blastRadiusActive: false,
      topOffsetPx: 72,
      canGoBack: true,
      onGoBack: () => {},
      onToggleBlastRadius: () => {},
      onNavigateNode: () => {},
      onEnterLayer: () => {},
      onDeepLink: () => {},
      onRefreshSnapshot: () => {},
      onClose: () => {},
    }),
  )
  assert.match(html, /data-neuralnet-inspector="true"/)
  assert.match(html, /data-inspector-layer-ladder="true"/)
  assert.match(html, /L0–L12 Stack Position/)
  assert.match(html, /AitherFlux/)
  assert.match(html, /Runtime details/)
  assert.equal(/\baether\b/i.test(html), false, 'Found forbidden "Aether" spelling in Inspector HTML')
  assert.equal(/standby/i.test(html), false, 'Found forbidden "standby" copy in Inspector HTML')
  assert.equal(EMOJI_RE.test(html), false)
  for (const hex of BANNED_CYAN_HEXES) {
    assert.equal(html.toUpperCase().includes(hex), false, `Found banned teal/cyan ${hex}`)
  }
})

test('AetherParticleField enforces HiDPI DPR cap, damped orbit inertia, reduced-motion snap, and clean SSR', () => {
  assert.equal(MAX_PARTICLE_DPR, 2)
  const hi = computeParticleBackingSize(1440, 900, 3)
  assert.equal(hi.dpr, 2)
  assert.equal(hi.width, 2880)
  assert.equal(hi.height, 1800)

  const cam = createOrbitCameraState()
  cam.velYaw = 2.0
  cam.targetZoom = 1.6
  let moving = true
  for (let i = 0; i < 180; i++) {
    moving = stepOrbitCamera(cam, 1 / 60, { dragging: false, reducedMotion: false })
  }
  assert.equal(moving, false)
  assert.ok(cam.yaw > 0)
  assert.ok(Math.abs(cam.zoom - 1.6) < 0.002)

  cam.targetYaw = -0.8
  cam.velYaw = 3.0
  assert.equal(stepOrbitCamera(cam, 1 / 60, { reducedMotion: true }), false)
  assert.equal(cam.yaw, -0.8)
  assert.equal(cam.velYaw, 0)

  const html = renderToStaticMarkup(
    React.createElement(AetherParticleField, {
      scene: 0,
      particleCount: 262144,
    }),
  )
  assert.match(html, /data-aither-particle-field="true"/)
  assert.match(html, /aria-label="Aither Swarm Particle Field"/)
  assert.equal(/\baether\b/i.test(html), false, 'Found forbidden "Aether" spelling in Particle Field HTML')
})

test('ShadowBrokerEarthGlobe handles shortest-angle fly-to, dt-normalized inertia, reduced-motion, and clean Obsidian SSR', () => {
  assert.equal(MAX_GLOBE_DPR, 2)
  assert.equal(shortestAngleDeltaDeg(350, 10), 20)
  assert.equal(shortestAngleDeltaDeg(10, 350), -20)

  const state = { lon: 350, lat: 10, velLon: 0, velLat: 0, targetLon: 10, targetLat: 25 }
  for (let i = 0; i < 120; i++) {
    stepGlobeMotion(state, 1 / 60, { dragging: false, reducedMotion: false, autoSpinDegPerSec: 0 })
  }
  assert.equal(state.targetLon, null)
  assert.ok(Math.abs(shortestAngleDeltaDeg(state.lon, 10)) < 0.25)
  assert.ok(Math.abs(state.lat - 25) < 0.25)

  // dt-normalized ambient rotation advances identically at 60Hz and 120Hz
  const spin60 = { lon: 0, lat: 0, velLon: 0, velLat: 0, targetLon: null, targetLat: null }
  const spin120 = { lon: 0, lat: 0, velLon: 0, velLat: 0, targetLon: null, targetLat: null }
  for (let i = 0; i < 60; i++) stepGlobeMotion(spin60, 1 / 60, { autoSpinDegPerSec: 8.4 })
  for (let i = 0; i < 120; i++) stepGlobeMotion(spin120, 1 / 120, { autoSpinDegPerSec: 8.4 })
  assert.ok(Math.abs(spin60.lon - 8.4) < 0.05)
  assert.ok(Math.abs(spin60.lon - spin120.lon) < 0.05)

  // Reduced motion snaps fly-to and halts ambient spin
  const rmState = { lon: 20, lat: 10, velLon: 80, velLat: 10, targetLon: 120, targetLat: 35 }
  assert.equal(stepGlobeMotion(rmState, 1 / 60, { reducedMotion: true }), false)
  assert.equal(rmState.lon, 120)
  assert.equal(rmState.lat, 35)
  assert.equal(rmState.velLon, 0)

  const orbHtml = renderToStaticMarkup(
    React.createElement(ShadowBrokerEarthGlobe, {
      headlines: [{ title: 'Indo-Pacific Maritime Signal', source: 'ShadowBroker', riskScore: 4 }],
      accentHex: '#38BDF8',
      expanded: false,
      onExpandedChange: () => {},
      onOpenShadowBrokerWindow: () => {},
      onAskOsint: () => {},
    }),
  )
  assert.match(orbHtml, /data-earth-globe-orb="true"/)
  assert.match(orbHtml, /PLANET EARTH/)

  const modalHtml = renderToStaticMarkup(
    React.createElement(ShadowBrokerEarthGlobe, {
      headlines: [{ title: 'Indo-Pacific Maritime Signal', source: 'ShadowBroker', riskScore: 4 }],
      accentHex: '#38BDF8',
      expanded: true,
      onExpandedChange: () => {},
      onOpenShadowBrokerWindow: () => {},
      onAskOsint: () => {},
    }),
  )
  assert.match(modalHtml, /data-earth-globe-expanded="true"/)
  assert.match(modalHtml, /role="dialog"/)
  assert.equal(/cyan/i.test(modalHtml), false, 'Earth Globe user-facing copy should not reference cyan')
  assert.equal(/\baether\b/i.test(modalHtml), false, 'Earth Globe HTML should never spell Aether')
  for (const hex of BANNED_CYAN_HEXES) {
    assert.equal(modalHtml.toUpperCase().includes(hex), false, `Found banned teal/cyan ${hex}`)
  }
})

test('Fairies 3D/Canvas surfaces enforce ResizeObserver, visibility pause, reduced-motion, and clean disposal contracts', () => {
  const neuralCanvasSrc = readSource('src/components/uprize/neuralnet-universe-canvas.tsx')
  const particleSrc = readSource('src/components/uprize/aether-particle-field.tsx')
  const globeSrc = readSource('src/components/uprize/shadowbroker-earth-globe.tsx')

  for (const [name, src] of [
    ['neuralnet-universe-canvas.tsx', neuralCanvasSrc],
    ['aether-particle-field.tsx', particleSrc],
    ['shadowbroker-earth-globe.tsx', globeSrc],
  ] as const) {
    assert.match(src, /new ResizeObserver/, `${name} must use ResizeObserver`)
    assert.match(src, /visibilitychange/, `${name} must pause RAF when tab hidden`)
    assert.match(src, /prefers-reduced-motion:\s*reduce/, `${name} must honor prefers-reduced-motion`)
    assert.match(src, /data-reduce-motion/, `${name} must honor [data-reduce-motion="true"]`)
    assert.match(src, /canvas\.width\s*=\s*0/, `${name} must release canvas backing store on unmount`)
    assert.equal(src.includes('\r\n'), false, `CRLF detected in ${name}`)
  }

  // Non-passive wheel listener & zero shadowBlur jank in NeuralNet Universe Canvas
  assert.match(neuralCanvasSrc, /addEventListener\('wheel',\s*onWheel,\s*\{\s*passive:\s*false\s*\}\)/)
  assert.equal(/ctx\.shadowBlur\s*=/.test(neuralCanvasSrc), false, 'NeuralNet canvas should avoid costly ctx.shadowBlur')

  // WebGL2 context loss + resource disposal in Particle Field
  assert.match(particleSrc, /webglcontextlost/)
  assert.match(particleSrc, /webglcontextrestored/)
  assert.match(particleSrc, /deleteVertexArray/)
  assert.match(particleSrc, /deleteProgram/)
  assert.match(particleSrc, /deleteShader/)

  // SSR sanity on upgraded NeuralNetUniverseCanvas (zero Aether, split zoom/controls docks, Guide toggle)
  const canvasHtml = renderToStaticMarkup(
    React.createElement(NeuralNetUniverseCanvas, {
      onBackToOrbital: () => {},
      onDeepLink: () => {},
    }),
  )
  assert.match(canvasHtml, /data-neuralnet-zoom-dock="true"/)
  assert.match(canvasHtml, /data-neuralnet-controls-dock="true"/)
  assert.match(canvasHtml, /data-neuralnet-legend-toggle="true"/)
  assert.match(canvasHtml, /aria-label="Zoom in"/)
  assert.match(canvasHtml, /aria-label="Zoom out"/)
  assert.equal(/\baether\b/i.test(canvasHtml), false)
  assert.equal(/standby/i.test(canvasHtml), false)
  assert.equal(EMOJI_RE.test(canvasHtml), false)

  // Round 2: 2D fallback early-return guard prevents double-init/flash
  assert.match(particleSrc, /if\s*\(!use2D\)\s*\{\s*setUse2D\(true\)\s*\n\s*return\s*\}/)
})

test('Round 2 spatial geometry prevents Z1 GPU/layer overlap, Z2 12-oclock ring caption collision, and Inspector snake_case/4px leaks', () => {
  const frame = buildFallbackNeuralNetFrame()

  // Z1: every GPU node clears every layer anchor node by >= 85 world px
  const z1 = computeNeuralLayout(frame, { level: 'neuralnet', selectedLayer: null, inspectedNodeId: null, transition: null })
  const z1Gpus = z1.neurons.filter((p) => p.node.kind === 'gpu')
  const z1Layers = z1.neurons.filter((p) => p.node.kind === 'layer')
  assert.ok(z1Gpus.length >= 3)
  for (const gpu of z1Gpus) {
    for (const lay of z1Layers) {
      const dist = Math.hypot(gpu.x - lay.x, gpu.y - lay.y)
      assert.ok(
        dist >= 85,
        `Z1 GPU ${gpu.node.id} too close to ${lay.node.id} (${dist.toFixed(1)}px)`,
      )
    }
  }

  // Z2: no primary or satellite node sits at 12 o'clock (-π/2) where ring captions render
  for (const lid of ['L0', 'L5', 'L6', 'L11']) {
    const z2 = computeNeuralLayout(frame, { level: 'constellation', selectedLayer: lid, inspectedNodeId: null, transition: null })
    for (const p of z2.neurons) {
      if (p.node.id === `layer:${lid}`) continue
      const ang = Math.atan2(p.y, p.x)
      const diffFrom12 = Math.abs(Math.atan2(Math.sin(ang + Math.PI / 2), Math.cos(ang + Math.PI / 2)))
      assert.ok(
        diffFrom12 >= 0.28,
        `Z2 ${lid} node ${p.node.id} collides with 12-o'clock ring caption (delta=${diffFrom12.toFixed(2)} rad)`,
      )
    }
  }

  // Inspector: canonical rounded-[6px] (zero rounded-[4px]) and humanized pulse source (zero CLIENT_BLUEPRINT underscore)
  const router = frame.nodes.find((n) => n.id === 'svc:AitherRouter')!
  const inspectorHtml = renderToStaticMarkup(
    React.createElement(NeuralNetInspectorWindow, {
      frame,
      node: router,
      blastRadiusActive: false,
      onToggleBlastRadius: () => {},
      onNavigateNode: () => {},
      onEnterLayer: () => {},
      onDeepLink: () => {},
      onRefreshSnapshot: () => {},
      onClose: () => {},
    }),
  )
  assert.equal(inspectorHtml.includes('rounded-[4px]'), false, 'Inspector should use canonical rounded-[6px]')
  assert.equal(inspectorHtml.includes('client_blueprint'), false, 'Inspector should humanize snake_case pulse source')
  assert.match(inspectorHtml, /client blueprint/)
})

test('Wave 1A perf budget: React.memo, >=2s deduped stats, 60->30fps idle pacing, LRU text caches, and lighter blur layers', () => {
  const particleSrc = readSource('src/components/uprize/aether-particle-field.tsx')
  const neuralSrc = readSource('src/components/uprize/neuralnet-universe-canvas.tsx')
  const inspectorSrc = readSource('src/components/uprize/neuralnet-inspector-window.tsx')
  const globeSrc = readSource('src/components/uprize/shadowbroker-earth-globe.tsx')

  // 1. React.memo wrapping & >=2s deduped onStats cadence
  assert.equal(
    (AetherParticleField as unknown as { $$typeof?: symbol }).$$typeof,
    Symbol.for('react.memo'),
    'AetherParticleField must be wrapped in React.memo',
  )
  assert.equal(
    (ShadowBrokerEarthGlobe as unknown as { $$typeof?: symbol }).$$typeof,
    Symbol.for('react.memo'),
    'ShadowBrokerEarthGlobe must be wrapped in React.memo',
  )
  assert.ok(STATS_REPORT_INTERVAL_MS >= 2000, 'onStats cadence must be >= 2000ms')
  assert.ok(PARTICLE_IDLE_AFTER_MS >= 1000 && GLOBE_IDLE_AFTER_MS >= 1000)
  assert.match(particleSrc, /shallowEqualRecords/)

  // 2. Adaptive 60fps active -> 30fps idle pacing across all 3 canvas/WebGL loops
  for (const [name, src] of [
    ['aether-particle-field.tsx', particleSrc],
    ['neuralnet-universe-canvas.tsx', neuralSrc],
    ['shadowbroker-earth-globe.tsx', globeSrc],
  ] as const) {
    assert.match(src, /getAdaptiveFrameBudgetMs/, `${name} must use getAdaptiveFrameBudgetMs`)
    assert.match(src, /subscribePageVisibility/, `${name} must subscribe to unified page visibility`)
  }

  // 3. Cached ctx.measureText via createLruMemoizer & visibility-aware NeuralNet delta poller
  assert.match(neuralSrc, /createLruMemoizer/)
  assert.match(neuralSrc, /measureCachedTextWidth/)
  assert.match(neuralSrc, /scheduleVisibilityAwareInterval/)
  assert.equal(/window\.setInterval\(/.test(neuralSrc), false, 'NeuralNet canvas should use scheduleVisibilityAwareInterval')
  assert.match(globeSrc, /createLruMemoizer/)
  assert.match(globeSrc, /measureLabelWidth/)

  // 4. Lighter GPU compositor blur layers (zero heavy backdrop-blur-2xl/xl sprawl)
  for (const [name, src] of [
    ['neuralnet-universe-canvas.tsx', neuralSrc],
    ['neuralnet-inspector-window.tsx', inspectorSrc],
    ['shadowbroker-earth-globe.tsx', globeSrc],
  ] as const) {
    assert.equal(src.includes('backdrop-blur-2xl'), false, `${name} should not use heavy backdrop-blur-2xl`)
    assert.equal(src.includes('backdrop-blur-xl'), false, `${name} should avoid heavy backdrop-blur-xl`)
  }
})
