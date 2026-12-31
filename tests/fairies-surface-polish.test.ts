import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  FairiesClusterSurface,
  summarizeFairiesSwarm,
  type FairiesSurfaceNodeItem,
} from '@/components/uprize/fairies-cluster-surface'
import {
  AgentWorkBeadspace,
  computeOrbitalGraphLayout,
  cycleSelectedBead,
  filterBeadNodes,
  groupBeadsIntoLanes,
  type RawWorkNode,
} from '@/components/uprize/agent-work-beadspace'
import {
  FairiesResearchSoftwareWindow,
  filterForgePersonas,
  filterResearchReports,
} from '@/components/uprize/fairies-research-software-window'
import {
  FORGE_62_PERSONAS,
  getStaticSoftwareFactorySnapshot,
} from '@/components/uprize/platform-bridge'

const ROOT = process.cwd()

function readOwned(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

test('FairiesClusterSurface renders uncluttered Obsidian HUD, 1-click swarm controls, and zero emoji or raw jargon', () => {
  const html = renderToStaticMarkup(
    React.createElement(FairiesClusterSurface, {
      org: 'openaw',
      onOpenNeuralNet: () => {},
      onOpenSwarmBeadspace: () => {},
      onOpenA30Engine: () => {},
      onOpenEarth: () => {},
      onOpenTerminal: () => {},
      onSwitchTier: () => {},
    }),
  )

  assert.ok(html.includes('data-fairies-cluster-surface="true"'))
  assert.ok(html.includes('data-fairies-hud-top="true"'))
  assert.ok(html.includes('data-fairies-hud-more="true"'))
  assert.ok(html.includes('data-fairies-neuralnet-launch="true"'))
  assert.ok(html.includes('NeuralNet · WS4'))
  assert.ok(html.includes('data-fairies-a30-engine="true"'))
  assert.ok(html.includes('data-fairies-swarm-dock="true"'))
  assert.ok(html.includes('data-fairies-swarm-overview="true"'))
  for (const action of ['focus', 'pause', 'steer', 'probe', 'spawn']) {
    assert.ok(html.includes(`data-fairies-action="${action}"`), `Missing 1-click swarm action ${action}`)
  }
  assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), false, 'Zero emojis or dingbats allowed')
  assert.equal(html.includes('w/openaw'), false, 'Default surface should avoid raw w/openaw jargon')
  assert.equal(html.includes('NVML VRAM'), false, 'Default surface should avoid raw NVML VRAM jargon')
  assert.equal(html.includes('Mesh / PXE'), false, 'Secondary cluster items belong inside clean Cluster menu')

  const nodes: FairiesSurfaceNodeItem[] = [
    { id: 'fleet:1', kind: 'fleet', label: 'Node A', subtitle: 'GPU', online: true },
    { id: 'worker:1', kind: 'worker', label: 'Edge', subtitle: '22ms', online: false },
  ]
  const liveSum = summarizeFairiesSwarm(nodes, null, false)
  assert.equal(liveSum.state, 'live')
  assert.equal(liveSum.onlineNodes, 1)
  assert.equal(liveSum.totalNodes, 2)

  const pausedSum = summarizeFairiesSwarm(nodes, null, true)
  assert.equal(pausedSum.state, 'paused')

  const readySum = summarizeFairiesSwarm([], null, false)
  assert.equal(readySum.state, 'ready')
})

test('AgentWorkBeadspace renders search, status filter, Orbital/Lanes toggle, and pure filter/lane/keyboard helpers work cleanly', () => {
  const html = renderToStaticMarkup(
    React.createElement(AgentWorkBeadspace, {
      agentFilter: null,
      accentHex: '#38BDF8',
      onAgentFilterChange: () => {},
      onOpenPlatformCommand: () => {},
      onBack: () => {},
    }),
  )

  assert.ok(html.includes('data-beadspace-root="true"'))
  assert.ok(html.includes('data-beadspace-search="true"'))
  assert.ok(html.includes('data-beadspace-status-filter="true"'))
  assert.ok(html.includes('data-beadspace-view-toggle="true"'))
  assert.ok(html.includes('data-beadspace-mode-btn="orbital"'))
  assert.ok(html.includes('data-beadspace-mode-btn="lanes"'))
  assert.ok(html.includes('data-beadspace-connection-state='))
  assert.ok(html.includes('data-swarm-back="true"'))

  const sample: RawWorkNode[] = [
    { id: 'n1', title: 'Audit AitherMesh latency', cluster: 'monitor', status: 'in_progress', stage: 'mesh', source: 'awsh' },
    { id: 'n2', title: 'Index research citations', cluster: 'researcher', status: 'open', stage: 'dr_sweep', source: 'lyra' },
    { id: 'n3', title: 'Investigate blocked pipeline', cluster: 'verifier', status: 'blocked', stage: 'gate', source: 'harbor' },
    { id: 'n4', title: 'Build A2UI dashboard', cluster: 'builder', status: 'active', stage: 'ui', source: 'local' },
  ]

  // Cluster + status + free-text filtering
  assert.equal(filterBeadNodes(sample, { agentFilter: null, statusFilter: 'all', query: '' }).length, 4)
  assert.equal(filterBeadNodes(sample, { agentFilter: 'monitor', statusFilter: 'all', query: '' }).length, 1)
  assert.equal(filterBeadNodes(sample, { agentFilter: null, statusFilter: 'in_progress', query: '' }).length, 2)
  assert.equal(filterBeadNodes(sample, { agentFilter: null, statusFilter: 'blocked', query: '' }).length, 1)
  assert.deepEqual(
    filterBeadNodes(sample, { agentFilter: null, statusFilter: 'all', query: 'citations' }).map((n) => n.id),
    ['n2'],
  )
  assert.deepEqual(
    filterBeadNodes(sample, { agentFilter: null, statusFilter: 'all', query: 'harbor' }).map((n) => n.id),
    ['n3'],
  )

  // Lane grouping
  const grouped = groupBeadsIntoLanes(sample)
  assert.deepEqual(
    grouped.in_progress.map((n) => n.id),
    ['n1', 'n4'],
  )
  assert.deepEqual(
    grouped.open.map((n) => n.id),
    ['n2'],
  )
  assert.deepEqual(
    grouped.blocked.map((n) => n.id),
    ['n3'],
  )

  // Keyboard wrap-around cycling (ArrowRight / ArrowLeft)
  assert.equal(cycleSelectedBead(sample, null, 1)?.id, 'n1')
  assert.equal(cycleSelectedBead(sample, null, -1)?.id, 'n4')
  assert.equal(cycleSelectedBead(sample, 'n1', 1)?.id, 'n2')
  assert.equal(cycleSelectedBead(sample, 'n4', 1)?.id, 'n1')
  assert.equal(cycleSelectedBead(sample, 'n1', -1)?.id, 'n4')
  assert.equal(cycleSelectedBead([], null, 1), null)

  // Round 2 orbital layout guarantees zero bead-dot overlap on outward cluster labels across 10 clusters / 15 beads
  const fullTopology: RawWorkNode[] = [
    { id: 'b1', title: 'Coordinate Spatial Desktop', cluster: 'orchestrator', status: 'in_progress' },
    { id: 'b2', title: 'Plan 3-Ring Workflows', cluster: 'planner', status: 'in_progress' },
    { id: 'b3', title: 'Synthesize Tools', cluster: 'builder', status: 'in_progress' },
    { id: 'b4', title: 'Index Local Docs', cluster: 'researcher', status: 'open' },
    { id: 'b5', title: 'Monitor Sovereign Daemons', cluster: 'monitor', status: 'in_progress' },
    { id: 'b6', title: 'Verify Security Gates', cluster: 'verifier', status: 'open' },
    { id: 'a1', title: 'awsh session 1', cluster: 'awsh', status: 'open' },
    { id: 'a2', title: 'awsh session 2', cluster: 'awsh', status: 'open' },
    { id: 'a3', title: 'awsh session 3', cluster: 'awsh', status: 'open' },
    { id: 'f1', title: 'Fusion lane 1', cluster: 'fusion', status: 'open' },
    { id: 'f2', title: 'Fusion lane 2', cluster: 'fusion', status: 'open' },
    { id: 'r1', title: 'Research report 1', cluster: 'research', status: 'open' },
    { id: 'r2', title: 'Research report 2', cluster: 'research', status: 'open' },
    { id: 'h1', title: 'Harbor eval 1', cluster: 'harbor', status: 'in_progress' },
    { id: 'h2', title: 'Harbor eval 2', cluster: 'harbor', status: 'in_progress' },
  ]
  const allClusters = Array.from(new Set(fullTopology.map((n) => n.cluster))).sort()
  const orbital = computeOrbitalGraphLayout(fullTopology, allClusters, '#38BDF8')
  for (const pt of orbital.nodePos.values()) {
    for (const [clusterName, anchor] of orbital.clusterPos.entries()) {
      const dist = Math.hypot(pt.x - anchor.labelX, pt.y - anchor.labelY)
      assert.ok(
        dist >= 28,
        `Orbital bead ${pt.node.id} (${pt.x.toFixed(1)},${pt.y.toFixed(1)}) collides with cluster label ${clusterName} (${anchor.labelX.toFixed(1)},${anchor.labelY.toFixed(1)}), dist=${dist.toFixed(1)}`,
      )
    }
  }

  // Visible SWARM_ENGINES button labels omit raw :8240/:8150 ports (ports remain tucked in title tooltips)
  assert.equal(html.includes('>awzeal-microsec (:8240)<'), false, 'Visible swarm chip must omit raw :8240')
  assert.equal(html.includes('>Fusion (:8150)<'), false, 'Visible swarm chip must omit raw :8150')
  assert.ok(html.includes('>awzeal-microsec<'))
  assert.ok(html.includes('>Fusion<'))
  assert.ok(html.includes('Fusion (:8150)'), 'Tooltip hint retains Fusion (:8150) for contract parity')

  // Bottom task strip clears floating tier switcher & dock, and zero inline transition: 'all' remains
  const beadSrc = readOwned('src/components/uprize/agent-work-beadspace.tsx')
  assert.ok(beadSrc.includes('bottom-[62px]'), 'Active task strip must clear floating bottom tier dock')
  assert.ok(beadSrc.includes('max-h-[calc(100%-84px)]'), 'Inspector must clear floating bottom tier dock')
  assert.equal(/transition:\s*['"]all\b/.test(beadSrc), false, 'Must not use inline transition: all')
})

test('FairiesResearchSoftwareWindow exposes WAI-ARIA tablist, report/persona filters, clickable silicon cards, and zero leaked tailnet IPs', () => {
  const swHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'software' }))
  assert.ok(swHtml.includes('role="tablist"'))
  assert.ok(swHtml.includes('role="tab"'))
  assert.ok(swHtml.includes('role="tabpanel"'))
  assert.ok(swHtml.includes('aria-selected="true"'))

  const resHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'research' }))
  assert.ok(resHtml.includes('data-research-search="true"'))
  assert.ok(resHtml.includes('architecture decisions'))

  const perHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'personas' }))
  assert.ok(perHtml.includes('data-persona-search="true"'))

  const silHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'silicon' }))
  assert.ok(silHtml.includes('data-silicon-node="rtx5090"'))
  assert.ok(silHtml.includes('data-silicon-node="dgx_spark_35b"'))
  assert.ok(silHtml.includes('data-silicon-node="dgx_spark_284b"'))
  assert.ok(silHtml.includes('data-silicon-node="onyx_zero_local"'))
  assert.equal(/100\.64\.0\.\d+/.test(silHtml), false, 'Silicon tab must not leak literal private tailnet IPs')
  assert.equal(/192\.168\.1\.\d+/.test(silHtml), false, 'Silicon tab must not leak literal home-LAN IPs')

  const snap = getStaticSoftwareFactorySnapshot()
  const reports = snap.research?.deep_research?.recent_reports || []
  assert.equal(filterResearchReports(reports, '').length, reports.length)
  assert.equal(filterResearchReports(reports, 'zzz-no-match-999').length, 0)

  const corePersonas = filterForgePersonas(FORGE_62_PERSONAS, 'core', '')
  assert.equal(corePersonas.length, 3)
  assert.equal(filterForgePersonas(FORGE_62_PERSONAS, 'all', 'atlas').some((p) => p.id === 'atlas'), true)
  assert.equal(filterForgePersonas(FORGE_62_PERSONAS, 'all', 'zzz-no-match-999').length, 0)
})

test('All 3 Fairies surface files strictly obey Obsidian DarkGlass tokens, Aither spelling, a11y motion/focus, and zero privacy/emoji leaks', () => {
  const files = [
    'src/components/uprize/fairies-cluster-surface.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/fairies-research-software-window.tsx',
  ]
  const bannedHexes = ['#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF', '#00E5FF', '#22D3EE', '#2DD4BF']
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

  for (const rel of files) {
    const src = readOwned(rel)
    assert.equal(src.includes('\r\n'), false, `CRLF detected in ${rel}`)
    assert.equal(emojiRe.test(src), false, `Emoji or dingbat detected in ${rel}`)
    assert.equal(/\bAether\b/i.test(src), false, `Forbidden 'Aether' spelling detected in ${rel}`)
    assert.equal(/WorkOS/.test(src), false, `Forbidden 'WorkOS' copy in ${rel}`)
    assert.equal(/standby/i.test(src), false, `Forbidden 'standby' copy in ${rel}`)
    assert.equal(/SF Pro|Spotlight/i.test(src), false, `Apple cliché detected in ${rel}`)
    assert.equal(/100\.64\.0\.\d+/.test(src), false, `Private tailnet IP leaked in ${rel}`)
    assert.equal(/\btransition-all\b/.test(src), false, `Avoid transition-all in ${rel}`)
    for (const hex of bannedHexes) {
      assert.equal(src.toUpperCase().includes(hex), false, `Banned teal/cyan ${hex} in ${rel}`)
    }
    for (const tok of ['--dg-bg-deep', '--dg-bg-surface', '--dg-fg', '--dg-accent']) {
      assert.ok(src.includes(tok), `Missing canonical DarkGlass token ${tok} in ${rel}`)
    }
    assert.ok(src.includes('focus-visible:ring-2'), `Missing 2px focus-visible ring in ${rel}`)
    assert.ok(src.includes('motion-reduce:'), `Missing reduced-motion guard in ${rel}`)
  }
})

test('Wave 1B perf optimizations: visibility-aware pollers, React.memo boundaries, downgraded compositor blur, and layout/paint containment', () => {
  const REACT_MEMO_TYPE = Symbol.for('react.memo')
  assert.equal((FairiesClusterSurface as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'FairiesClusterSurface must be React.memo wrapped')
  assert.equal((AgentWorkBeadspace as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'AgentWorkBeadspace must be React.memo wrapped')
  assert.equal((FairiesResearchSoftwareWindow as { $$typeof?: symbol }).$$typeof, REACT_MEMO_TYPE, 'FairiesResearchSoftwareWindow must be React.memo wrapped')

  const clusterSrc = readOwned('src/components/uprize/fairies-cluster-surface.tsx')
  const beadSrc = readOwned('src/components/uprize/agent-work-beadspace.tsx')
  const researchSrc = readOwned('src/components/uprize/fairies-research-software-window.tsx')

  for (const [name, src] of [
    ['fairies-cluster-surface.tsx', clusterSrc],
    ['agent-work-beadspace.tsx', beadSrc],
  ]) {
    assert.equal(/\bsetInterval\s*\(/.test(src), false, `Raw setInterval must be migrated to scheduleVisibilityAwareInterval in ${name}`)
    assert.ok(src.includes('scheduleVisibilityAwareInterval'), `Missing scheduleVisibilityAwareInterval in ${name}`)
    assert.ok(src.includes("hiddenMode: 'pause'"), `Missing hiddenMode: 'pause' in ${name}`)
    assert.ok(src.includes('preventOverlap: true'), `Missing preventOverlap: true in ${name}`)
    assert.ok(src.includes('backoffOnError: true'), `Missing backoffOnError: true in ${name}`)
  }

  for (const [name, src] of [
    ['fairies-cluster-surface.tsx', clusterSrc],
    ['agent-work-beadspace.tsx', beadSrc],
    ['fairies-research-software-window.tsx', researchSrc],
  ]) {
    assert.equal(/backdrop-blur-(2xl|xl)\b/.test(src), false, `Heavy backdrop-blur-2xl/xl must be downgraded in ${name}`)
    assert.ok(src.includes("contain: 'layout paint'"), `Missing CSS layout+paint containment in ${name}`)
  }
})
