import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  AGENT_CAPABILITY_ENVELOPES,
  AWBRICKS_102_CATALOG,
  AWPACK_37_CATALOG,
  AWSKILLS_112_CATALOG,
  buildStaticMcpToolInvoke,
  classifyMcpToolAccess,
  DECOY_TOOLS_QUARANTINE,
  dispatchPlatformAction,
  fetchNativeAppsCatalog,
  fetchPacksSkillsCatalog,
  fetchPlatformSummary,
  fetchSoftwareFactorySnapshot,
  FLAGSHIP_10_NATIVE_APPS,
  FORGE_62_PERSONAS,
  FORGE_DIVISIONS_ORDER,
  getStaticMcpToolsSearch,
  getStaticNativeAppsCatalog,
  getStaticPacksSkillsCatalog,
  getStaticPlatformSummary,
  getStaticSoftwareFactorySnapshot,
  invokeMcpTool,
  isPlatformBridgeAvailable,
  launchNativeApp,
  MASTER_CATALOG_COUNTS,
  MCP_MAX_ROUTED_SCHEMAS,
  MCP_META_TOOLS,
  resolveAgentOwnerForTool,
  runPacksSkillsAction,
  searchMcpTools,
} from '@/components/uprize/platform-bridge'
import { FairiesResearchSoftwareWindow } from '@/components/uprize/fairies-research-software-window'
import { AgentWorkBeadspace } from '@/components/uprize/agent-work-beadspace'
import { A2aMcpStudioWindow } from '@/components/uprize/a2a-mcp-studio-window'

const ROOT = process.cwd()

function readOwned(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

test('Canonical master catalog counts & complete static datasets match master_catalog.md', () => {
  assert.equal(MASTER_CATALOG_COUNTS.mcp_modules, 336)
  assert.equal(MASTER_CATALOG_COUNTS.mcp_tools, 2568)
  assert.equal(MASTER_CATALOG_COUNTS.packs, 37)
  assert.equal(MASTER_CATALOG_COUNTS.skills, 112)
  assert.equal(MASTER_CATALOG_COUNTS.bricks, 102)
  assert.equal(MASTER_CATALOG_COUNTS.personas, 62)
  assert.equal(MASTER_CATALOG_COUNTS.divisions, 11)

  assert.equal(AWPACK_37_CATALOG.length, 37)
  assert.equal(AWSKILLS_112_CATALOG.length, 112)
  assert.equal(AWBRICKS_102_CATALOG.length, 102)
  assert.equal(FORGE_62_PERSONAS.length, 62)
  assert.equal(FORGE_DIVISIONS_ORDER.length, 11)
  assert.equal(FLAGSHIP_10_NATIVE_APPS.length, 10)

  const expectedFlagshipIds = [
    'atlas',
    'iris',
    'saga',
    'demi',
    'vera',
    'hera',
    'eusyra-studio',
    'darkmatter-engine',
    'dark-matters',
    'aithernet',
  ]
  assert.deepEqual(
    FLAGSHIP_10_NATIVE_APPS.map((a) => a.id),
    expectedFlagshipIds,
  )

  const divisionCounts: Record<string, number> = {}
  for (const p of FORGE_62_PERSONAS) {
    divisionCounts[p.division] = (divisionCounts[p.division] || 0) + 1
  }
  assert.equal(divisionCounts.core, 3)
  assert.equal(divisionCounts.specialists, 7)
  assert.equal(divisionCounts.elementals, 4)
  assert.equal(divisionCounts.commerce, 3)
  assert.equal(divisionCounts.creative, 3)
  assert.equal(divisionCounts.heralds, 2)
  assert.equal(divisionCounts.knights, 12)
  assert.equal(divisionCounts.social, 6)
  assert.equal(divisionCounts.sins, 5)
  assert.equal(divisionCounts.civic, 4)
  assert.equal(divisionCounts.unassigned, 13)

  const ps = getStaticPacksSkillsCatalog('all')
  assert.equal(ps.packs?.length, 37)
  assert.equal(ps.skills?.length, 112)
  assert.equal(ps.bricks?.length, 102)
  assert.equal(ps.personas?.length, 62)
  assert.equal(ps.divisions?.length, 11)
})

test('6-layer routed MCP search enforces top-8 schema cap, per-agent envelopes, A2A delegation & decoy quarantine', () => {
  assert.equal(MCP_MAX_ROUTED_SCHEMAS, 8)
  assert.deepEqual([...MCP_META_TOOLS], ['aither_find_tools', 'aither_call', 'aither_status'])

  const hugeReq = getStaticMcpToolsSearch({ limit: 500 })
  assert.equal(hugeReq.routed_mode, true)
  assert.equal(hugeReq.max_schema_cap, 8)
  assert.equal(hugeReq.total_modules, 336)
  assert.equal(hugeReq.total_tools, 2568)
  assert.ok((hugeReq.tools || []).length <= 8)
  assert.ok((hugeReq.hygiene?.decoy_quarantined_count || 0) >= DECOY_TOOLS_QUARANTINE.length)
  for (const t of hugeReq.tools || []) {
    assert.equal(DECOY_TOOLS_QUARANTINE.includes(t.name), false)
  }

  // Prospero asking for Demiurge's gidora namespace delegates via A2A to demiurge
  const cross = getStaticMcpToolsSearch({ agent: 'prospero', module: 'gidora', limit: 6 })
  assert.equal(cross.envelope?.agent, 'prospero')
  assert.equal(cross.delegate_to, 'demiurge')
  assert.ok(cross.delegation_reason?.includes('@demiurge'))

  // Athena asking for Prospero's salescompel delegates to prospero
  const cross2 = getStaticMcpToolsSearch({ agent: 'athena', q: 'salescompel', limit: 6 })
  assert.equal(cross2.delegate_to, 'prospero')

  // Verify owner resolution for key namespaces
  assert.equal(resolveAgentOwnerForTool('salescompel_list_deals'), 'prospero')
  assert.equal(resolveAgentOwnerForTool('gidora_list_issues'), 'demiurge')
  assert.equal(resolveAgentOwnerForTool('servidora_list_incidents'), 'atlas')
  assert.equal(resolveAgentOwnerForTool('zeroauthy_oidc_status'), 'athena')
  assert.ok(AGENT_CAPABILITY_ENVELOPES.prospero.allowed_namespaces.includes('salescompel.*'))
})

test('Routed MCP call splits Read-Auto vs Write-Gated Decision Card staging, exact replay & 3-step LoRA trace', () => {
  assert.equal(classifyMcpToolAccess('salescompel_list_deals'), 'read')
  assert.equal(classifyMcpToolAccess('aither_status'), 'read')
  assert.equal(classifyMcpToolAccess('salescompel_upsert_lead'), 'write')
  assert.equal(classifyMcpToolAccess('threat_deploy_awpatch'), 'write')

  // Read-Auto executes immediately with 3-step LoRA trace
  const readRes = buildStaticMcpToolInvoke('salescompel_list_deals', { org: 'aitherium' }, { agent: 'prospero' })
  assert.equal(readRes.ok, true)
  assert.equal(readRes.status, 'executed')
  assert.equal(readRes.access, 'read')
  assert.equal(readRes.lora_trace?.length, 3)
  assert.equal(readRes.lora_trace?.[0].adapter, ':intent-slot-router')
  assert.equal(readRes.lora_trace?.[1].adapter, ':tool-reach')
  assert.equal(readRes.lora_trace?.[2].adapter, ':ignis')
  assert.ok((readRes.awtoll?.est_tokens || 0) > 0)

  // Write-Gated without approval stages Decision Card and NEVER reports ok: true
  const staged = buildStaticMcpToolInvoke(
    'salescompel_upsert_lead',
    { name: 'Acme Lead', email: 'lead@example.org' },
    { agent: 'prospero' },
  )
  assert.equal(staged.ok, false)
  assert.equal(staged.status, 'pending_approval')
  assert.ok(staged.decision_card_id)
  assert.equal(staged.decision_card?.status, 'pending')

  // Exact Decision Card replay executes cleanly
  const replayed = buildStaticMcpToolInvoke(
    'salescompel_upsert_lead',
    { name: 'Acme Lead', email: 'lead@example.org' },
    { agent: 'prospero', approved: true, decision_card_id: staged.decision_card_id! },
  )
  assert.equal(replayed.ok, true)
  assert.equal(replayed.status, 'executed')
  assert.equal(replayed.decision_card_id, staged.decision_card_id)

  // Out-of-envelope invocation blocks with delegate_required
  const denied = buildStaticMcpToolInvoke('threat_deploy_awpatch', { bundle_id: 'b1' }, { agent: 'prospero' })
  assert.equal(denied.ok, false)
  assert.equal(denied.status, 'delegate_required')
  assert.equal(denied.delegate_to, 'athena')
})

test('Public static hosts never probe localhost across all new platform-bridge helpers', async () => {
  const origWin = (globalThis as { window?: unknown }).window
  try {
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: 'fairies.space', port: '' },
    }
    assert.equal(isPlatformBridgeAvailable(), false)
    const results = await Promise.all([
      fetchNativeAppsCatalog({ tier: 'fairies' }),
      launchNativeApp('atlas', 'fairies'),
      fetchPlatformSummary(),
      searchMcpTools({ q: 'deals', limit: 6 }),
      invokeMcpTool('salescompel_list_deals', {}, false),
      fetchPacksSkillsCatalog('all', 'fairies'),
      runPacksSkillsAction('packs', 'deep-research', 'info'),
      fetchSoftwareFactorySnapshot(),
      dispatchPlatformAction('run_fusion_sovereign', { preset: 'sovereign' }),
    ])
    for (const r of results) {
      assert.equal(r.ok, false)
      assert.equal(r.offline, true)
      assert.equal(r.status, 0)
    }

    // Static preview builders still return rich data offline
    assert.equal(getStaticNativeAppsCatalog({ kind: 'flagship' }).apps?.length, 10)
    assert.equal(getStaticPlatformSummary().catalog_counts?.mcp_tools, 2568)
    assert.equal(getStaticSoftwareFactorySnapshot().fusion_sovereign?.cost_usd, 0)
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('FairiesResearchSoftwareWindow renders all 4 command tabs in Aitherium Engineering Dark Glass with zero emojis or pill-spam', () => {
  const swHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'software' }))
  assert.ok(swHtml.includes('data-fairies-platform-command="true"'))
  assert.ok(swHtml.includes('data-fairies-panel="software"'))
  assert.ok(swHtml.includes('data-fairies-kpi-strip="true"'))
  assert.ok(swHtml.includes('preview · connect awnix0'))
  assert.ok(swHtml.includes('Spawn Harness'))
  assert.ok(swHtml.includes('Run Sovereign Fusion ($0)'))
  assert.ok(swHtml.includes('Trigger Wake'))
  assert.ok(swHtml.includes('Open Shell'))
  assert.ok(swHtml.includes('awsh (:8362)'))
  assert.ok(swHtml.includes('336 MCP'))
  assert.ok(swHtml.includes('2,568'))
  assert.ok(swHtml.includes('--dg-bg-deep'))
  assert.ok(swHtml.includes('--dg-bg-surface'))
  assert.equal(swHtml.includes('PREVIEW'), false, 'Must not stack repeated uppercase PREVIEW pill badges')

  const resHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'research' }))
  assert.ok(resHtml.includes('data-fairies-panel="research"'))
  assert.ok(resHtml.includes('Deep Research'))
  assert.ok(resHtml.includes('Lyra / AitherBrain (:8270)'))
  assert.ok(resHtml.includes('Math Swarm'))
  assert.ok(resHtml.includes('Lean 4 kernel'))
  assert.ok(resHtml.includes('AitherWorldModel (:8197 JEPA)'))
  assert.ok(resHtml.includes('aither_find_tools'))

  const perHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'personas' }))
  assert.ok(perHtml.includes('data-fairies-panel="personas"'))
  for (const app of FLAGSHIP_10_NATIVE_APPS) {
    assert.ok(perHtml.includes(`data-flagship-app="${app.id}"`), `Missing flagship app ${app.id}`)
  }
  for (const div of FORGE_DIVISIONS_ORDER) {
    assert.ok(perHtml.includes(`data-division-filter="${div}"`), `Missing division ${div}`)
  }
  for (const p of FORGE_62_PERSONAS) {
    assert.ok(perHtml.includes(`data-forge-persona="${p.id}"`), `Missing persona ${p.id}`)
  }
  assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(perHtml), false, 'Zero cartoon emojis allowed in Personas/Flagship HTML')

  const silHtml = renderToStaticMarkup(React.createElement(FairiesResearchSoftwareWindow, { initialTab: 'silicon' }))
  assert.ok(silHtml.includes('data-fairies-panel="silicon"'))
  assert.ok(silHtml.includes('RTX 5090 (:8126)'))
  assert.ok(silHtml.includes('DGX Spark'))
  assert.ok(silHtml.includes('Onyx Zero (awnix0)'))
  assert.ok(silHtml.includes('awzeal-3fs KV'))
  assert.ok(silHtml.includes('awboot PXE'))
  assert.ok(silHtml.includes('Swarm100K'))
  assert.ok(silHtml.includes('AitherMicroSec Autonomous SOC (:8240)'))
  assert.equal(silHtml.includes('PREVIEW'), false, 'Silicon tab must not stack repeated uppercase PREVIEW pill badges')
})

test('AgentWorkBeadspace surfaces 11 Forge divisions / 62 personas + Summon Persona + Open Platform Command', () => {
  const html = renderToStaticMarkup(
    React.createElement(AgentWorkBeadspace, {
      agentFilter: null,
      accentHex: '#38BDF8',
      onAgentFilterChange: () => {},
      onOpenPlatformCommand: () => {},
    }),
  )
  assert.ok(html.includes('data-beadspace-forge-divisions="true"'))
  assert.ok(html.includes('62 Forge Personas · 11 Divisions'))
  assert.ok(html.includes('Summon Persona'))
  assert.ok(html.includes('Open Platform Command'))
  for (const div of FORGE_DIVISIONS_ORDER) {
    assert.ok(html.includes(`data-beadspace-division="${div}"`), `Missing BeadSpace division ${div}`)
  }
  assert.ok(html.includes('@hydra'))
  assert.ok(html.includes('Spawn Agent UI'))
})

test('A2aMcpStudioWindow keeps non-acme default and upgrades MCP-to-UI Studio with 2-hop 2,568 tools & 37/112/102 Shelf', () => {
  const mcpHtml = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'mcp' }))
  assert.ok(mcpHtml.includes('data-routed-mcp-gateway="true"'))
  assert.ok(mcpHtml.includes('336 Modules'))
  assert.ok(mcpHtml.includes('2,568 Tools'))
  assert.ok(mcpHtml.includes('--routed'))
  assert.ok(mcpHtml.includes('aither_find_tools'))
  assert.ok(mcpHtml.includes('data-mcp-tool-item="greetwell.conversations.ai_resolve"'))
  assert.ok(mcpHtml.includes('data-mcp-tool-item="datawell.monitors.list"'))

  const shelfHtml = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'shelf' }))
  assert.ok(shelfHtml.includes('data-a2a-panel="shelf"'))
  assert.ok(shelfHtml.includes('37 awpack Packs'))
  assert.ok(shelfHtml.includes('112 awskills'))
  assert.ok(shelfHtml.includes('102 aw* Bricks'))
  assert.ok(shelfHtml.includes('data-shelf-pack="deep-research"'))
  assert.ok(shelfHtml.includes('data-shelf-pack="math-swarm"'))

  const src = readOwned('src/components/uprize/a2a-mcp-studio-window.tsx')
  assert.ok(src.includes("initialOrg = 'aitherium'"), 'Must keep non-acme default in a2a-mcp-studio-window.tsx')
})

test('Law #0 & Aitherium Engineering Dark Glass policy: zero emojis, --dg-* tokens, zero banned teal/cyan, zero WorkOS, zero STANDBY, LF-only', () => {
  const ownedFiles = [
    'src/components/uprize/platform-bridge.ts',
    'src/components/uprize/fairies-research-software-window.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/a2a-mcp-studio-window.tsx',
  ]
  const uiFiles = [
    'src/components/uprize/fairies-research-software-window.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/a2a-mcp-studio-window.tsx',
  ]
  const bannedHexes = ['#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF', '#00E5FF', '#22D3EE', '#2DD4BF']
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
  for (const rel of ownedFiles) {
    const content = readOwned(rel)
    assert.equal(content.includes('\r\n'), false, `CRLF detected in ${rel}`)
    assert.equal(emojiRe.test(content), false, `Cartoon emoji or dingbat found in ${rel}`)
    for (const hex of bannedHexes) {
      assert.equal(content.toUpperCase().includes(hex), false, `Banned teal/cyan ${hex} found in ${rel}`)
    }
    assert.equal(/WorkOS/.test(content), false, `Forbidden 'WorkOS' copy found in ${rel}`)
    assert.equal(/standby/i.test(content), false, `Forbidden 'standby' copy found in ${rel}`)
  }
  for (const rel of uiFiles) {
    const content = readOwned(rel)
    for (const tok of ['--dg-bg-deep', '--dg-bg-surface', '--dg-fg', '--dg-accent']) {
      assert.ok(content.includes(tok), `Missing canonical DarkGlass CSS token ${tok} in ${rel}`)
    }
  }
})
