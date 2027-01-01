import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  AGENT_CAPABILITY_ENVELOPES,
  AITHER_STACK_INSTALL_COMMAND,
  AWBRICKS_102_CATALOG,
  AWPACK_37_CATALOG,
  AWSKILLS_112_CATALOG,
  buildHarnessConnectCommands,
  buildStaticMcpToolInvoke,
  classifyMcpToolAccess,
  connectAitherStack,
  connectCodingHarness,
  DECOY_TOOLS_QUARANTINE,
  dispatchPlatformAction,
  fetchConnectStack,
  fetchConnectStatus,
  fetchNativeAppsCatalog,
  fetchPacksSkillsCatalog,
  fetchPlatformSummary,
  fetchSoftwareFactorySnapshot,
  FLAGSHIP_10_NATIVE_APPS,
  FORGE_62_PERSONAS,
  FORGE_DIVISIONS_ORDER,
  getStaticConnectStack,
  getStaticConnectStatus,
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
  parseMcpJsonSnippet,
  registerByoMcp,
  registerExternalAgent,
  REMOTE_MCP_PRESETS,
  removeConnectedResource,
  resolveAgentOwnerForTool,
  runPacksSkillsAction,
  searchMcpTools,
  validateRemoteHttpsUrl,
} from '@/components/uprize/platform-bridge'
import { FairiesResearchSoftwareWindow } from '@/components/uprize/fairies-research-software-window'
import { AgentWorkBeadspace } from '@/components/uprize/agent-work-beadspace'
import { A2aMcpStudioWindow } from '@/components/uprize/a2a-mcp-studio-window'
import { ConnectWorkspaceWindow } from '@/components/uprize/connect-workspace-window'
import { UprizeBasicWindowHost, type BasicOsWindow } from '@/components/uprize/uprize-basic-windows'
import { WaybarTopBar } from '@/components/uprize/waybar-top-bar'
import {
  AdaptiveActionBar,
  computeNextActionBarLane,
  getAvailableActionBarLanes,
} from '@/components/uprize/adaptive-action-bar'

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

test('Universal + Connect helpers generate scoped configs, strip mcp.json secret values, enforce SSRF guard & fail closed offline', async () => {
  const bundle = buildHarnessConnectCommands('my-lab')
  assert.equal(bundle.workspace, 'my-lab')
  assert.equal(bundle.mcp_url, 'https://mcp.aitherium.com/w/my-lab/mcp')
  assert.equal(bundle.device_pair_url, 'https://a30.link/pair?workspace=my-lab')
  assert.equal(bundle.commands.antigravity, 'adk connect w/my-lab --antigravity')
  assert.equal(
    bundle.commands.claude,
    'claude mcp add --transport http aitherium-w-my-lab https://mcp.aitherium.com/w/my-lab/mcp',
  )
  assert.equal(bundle.harnesses.length, 6)
  assert.deepEqual(
    bundle.harnesses.map((h) => h.id),
    ['antigravity', 'claude', 'codex', 'cursor', 'windsurf', 'hermes'],
  )
  assert.equal(
    bundle.harnesses.find((h) => h.id === 'antigravity')?.config_path,
    '~/.gemini/antigravity/mcp_config.json',
  )
  assert.ok(bundle.harnesses.find((h) => h.id === 'codex')?.snippet.includes('[mcp_servers.aitherium_w_my_lab]'))
  assert.ok(bundle.harnesses.find((h) => h.id === 'hermes')?.snippet.includes('routed: true'))

  // parseMcpJsonSnippet keeps env_keys ONLY and strips raw secret values
  const secretToken = 'sk-live-secret-never-store-12345'
  const parsed = parseMcpJsonSnippet(
    JSON.stringify({
      mcpServers: {
        fs: { command: 'npx', args: ['-y', '@mcp/fs', '~/work'], env: { API_TOKEN: secretToken } },
      },
    }),
  )
  assert.equal(parsed.ok, true)
  assert.equal(parsed.servers.length, 1)
  assert.equal(parsed.servers[0].transport, 'stdio')
  assert.deepEqual(parsed.servers[0].env_keys, ['API_TOKEN'])
  assert.equal(parsed.servers[0].confinement.runner, 'awrun')
  assert.equal(parsed.servers[0].confinement.firewall, 'awwall')
  assert.equal(parsed.servers[0].confinement.confined, true)
  assert.equal(JSON.stringify(parsed).includes(secretToken), false)

  // SSRF guard blocks non-HTTPS, loopback, RFC1918, metadata & embedded creds
  assert.equal(validateRemoteHttpsUrl('https://mcp.linear.app/mcp').ok, true)
  for (const bad of [
    'http://mcp.linear.app/mcp',
    'https://127.0.0.1:8182/mcp',
    'https://localhost/mcp',
    'https://169.254.169.254/latest/meta-data',
    'https://10.0.0.5/mcp',
    'https://192.168.1.10/mcp',
    'https://user:pass@mcp.example.com/mcp',
  ]) {
    assert.equal(validateRemoteHttpsUrl(bad).ok, false, `Expected SSRF guard to block ${bad}`)
  }

  // Offline bridge guard on public static host
  const origWin = (globalThis as { window?: unknown }).window
  try {
    ;(globalThis as { window?: unknown }).window = { location: { hostname: 'fairies.space', port: '' } }
    const results = await Promise.all([
      fetchConnectStatus('my-lab'),
      fetchConnectStack('my-lab'),
      connectAitherStack('my-lab', 'all', 'connect'),
      connectCodingHarness('antigravity', 'my-lab', true),
      registerByoMcp({ name: 'Linear', transport: 'http', url: 'https://mcp.linear.app/mcp' }),
      registerExternalAgent({ name: 'qa', protocol: 'a2a', agent_card_url: 'https://agent.example.com/.well-known/agent.json' }),
      removeConnectedResource('mcp', 'mcp-1'),
    ])
    for (const r of results) {
      assert.equal(r.ok, false)
      assert.equal(r.offline, true)
      assert.equal(r.status, 0)
    }
    assert.equal(getStaticConnectStatus('my-lab').harnesses.length, 6)
    const staticStack = getStaticConnectStack('my-lab')
    assert.equal(staticStack.workspace, 'my-lab')
    assert.equal(staticStack.stack_command, 'adk connect w/my-lab --stack')
    assert.equal(staticStack.install_command, AITHER_STACK_INSTALL_COMMAND)
    assert.equal(staticStack.store_path, '~/.aither/stack_bindings.json')
    assert.equal(staticStack.total, 4)
    assert.deepEqual(
      staticStack.components.map((c) => c.id),
      ['awdk', 'awsh', 'awnode', 'awdaemons'],
    )
    assert.deepEqual(
      staticStack.daemons.map((d) => d.id),
      ['awdesk', 'aither-desktop', 'awnix-bridge', 'mcp-gateway', 'world-model', 'microsec'],
    )
    assert.equal(JSON.stringify(staticStack).includes('deepseek-v4-flash-pool'), false)
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('ConnectWorkspaceWindow defaults to Tab 1 Aither Stack, renders all 5 tabs, 4 components, 6 daemons, and preserves ownerTier isolation & Waybar nowrap', () => {
  // Default render (no initialTab) MUST land on Tab 1: Aither Stack
  const stackHtml = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { workspace: 'openaw' }))
  assert.ok(stackHtml.includes('data-connect-workspace-window="true"'))
  assert.ok(stackHtml.includes('data-connect-panel="aither_stack"'))
  assert.ok(stackHtml.includes('data-connect-stack-all="true"'))
  assert.ok(stackHtml.includes('Copy Full Stack Command'))
  assert.ok(stackHtml.includes('Copy Install'))
  assert.ok(stackHtml.includes('Re-Probe'))
  assert.ok(stackHtml.includes('adk connect w/openaw --stack'))
  assert.ok(stackHtml.includes('curl -fsSL https://a30.sh/install -o aither-install.sh &amp;&amp; sh aither-install.sh'))
  assert.equal(stackHtml.includes('curl -fsSL https://a30.sh/install | sh'), false)
  for (const tabId of ['aither_stack', 'harnesses', 'remote_mcp', 'local_mcp', 'external_agents']) {
    assert.ok(stackHtml.includes(`data-connect-tab="${tabId}"`), `Missing connect tab ${tabId}`)
  }
  for (const compId of ['awdk', 'awsh', 'awnode', 'awdaemons']) {
    assert.ok(stackHtml.includes(`data-connect-stack-component="${compId}"`), `Missing stack component ${compId}`)
    assert.ok(stackHtml.includes(`data-copy-stack-cmd="${compId}"`), `Missing copy cmd for ${compId}`)
  }
  assert.ok(stackHtml.includes('data-connect-daemons-strip="true"'))
  for (const daemonId of ['awdesk', 'aither-desktop', 'awnix-bridge', 'mcp-gateway', 'world-model', 'microsec']) {
    assert.ok(stackHtml.includes(`data-connect-daemon="${daemonId}"`), `Missing daemon ${daemonId}`)
  }
  assert.equal(stackHtml.includes('deepseek-v4-flash-pool'), false)

  // Explicit aitherStack prop surfaces connected counts & live ports cleanly
  const customStack = getStaticConnectStack('acme-lab')
  customStack.connected_count = 3
  customStack.healthy_count = 4
  customStack.components[0].connected = true
  customStack.components[0].status = 'connected'
  const liveStackHtml = renderToStaticMarkup(
    React.createElement(ConnectWorkspaceWindow, { workspace: 'acme-lab', aitherStack: customStack }),
  )
  assert.ok(liveStackHtml.includes('3/4 wired · 4 live'))
  assert.ok(liveStackHtml.includes('adk connect w/acme-lab --stack'))

  const hHtml = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { workspace: 'openaw', initialTab: 'harnesses' }))
  assert.ok(hHtml.includes('data-connect-workspace-window="true"'))
  assert.ok(hHtml.includes('data-connect-panel="harnesses"'))
  assert.ok(hHtml.includes('https://mcp.aitherium.com/w/openaw/mcp'))
  assert.ok(hHtml.includes('~/.gemini/antigravity/mcp_config.json'))
  assert.ok(hHtml.includes('web · copy &amp; pair'))
  for (const id of ['antigravity', 'claude', 'codex', 'cursor', 'windsurf', 'hermes']) {
    assert.ok(hHtml.includes(`data-connect-harness="${id}"`), `Missing harness row ${id}`)
  }

  const rHtml = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { workspace: 'openaw', initialTab: 'remote_mcp' }))
  assert.ok(rHtml.includes('data-connect-panel="remote_mcp"'))
  for (const preset of REMOTE_MCP_PRESETS) {
    assert.ok(rHtml.includes(`data-mcp-preset="${preset.id}"`), `Missing preset ${preset.id}`)
  }

  const lHtml = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { workspace: 'openaw', initialTab: 'local_mcp' }))
  assert.ok(lHtml.includes('data-connect-panel="local_mcp"'))
  assert.ok(lHtml.includes('data-connect-mcp-json-input="true"'))
  assert.ok(lHtml.includes('data-connect-device-pair="true"'))
  assert.ok(lHtml.includes('https://a30.link/pair?workspace=openaw'))

  const eHtml = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { workspace: 'openaw', initialTab: 'external_agents' }))
  assert.ok(eHtml.includes('data-connect-panel="external_agents"'))
  assert.ok(eHtml.includes('A2A/1.0 (/.well-known/agent.json)'))
  assert.ok(eHtml.includes('ACP Local Agent Binary'))

  // ownerTier isolation: UprizeBasicWindowHost renders only the tier-filtered connect_workspace window (and defaults to Aither Stack)
  const fairiesConnectWin: BasicOsWindow = {
    id: 'connect_workspace',
    ownerTier: 'fairies',
    title: 'Connect · Agents & MCP',
    minimized: false,
    maximized: false,
    x: 24,
    y: 24,
    w: 920,
    h: 600,
    z: 10,
  }
  const fairiesHostHtml = renderToStaticMarkup(
    React.createElement(UprizeBasicWindowHost, {
      windows: [fairiesConnectWin],
      focusedId: 'connect_workspace',
      swept: false,
      accentHex: '#38BDF8',
      shellMode: 'workspace',
      density: 524288,
      sceneId: 0,
      ttsEnabled: false,
      workspaceSlug: 'openaw',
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
    }),
  )
  assert.ok(fairiesHostHtml.includes('data-uprize-window="connect_workspace"'))
  assert.ok(fairiesHostHtml.includes('data-connect-panel="aither_stack"'))

  const uprizeFiltered = [fairiesConnectWin].filter((w) => (w.ownerTier ?? 'uprizeos') === 'uprizeos')
  assert.equal(uprizeFiltered.length, 0, 'FAIRIES connect_workspace window must never bleed into UprizeOS tier')
  const appSrc = readOwned('src/components/os/apps/uprize-os-app.tsx')
  assert.ok(
    appSrc.includes("targetId === 'platform_command' ? 'fairies' : activeOsTier"),
    'connect_workspace must bind ownerTier to activeOsTier for strict tier isolation',
  )
  assert.ok(
    appSrc.includes("useState<ConnectWorkspaceTab>('aither_stack')"),
    'uprize-os-app must default ConnectWorkspaceWindow to Tab 1 aither_stack',
  )

  // WaybarTopBar $0 · 40/40 quota pill + + Connect button stay single-line (whitespace-nowrap shrink-0)
  const wbHtml = renderToStaticMarkup(
    React.createElement(WaybarTopBar, {
      accentHex: '#38BDF8',
      workspace: 1,
      shellMode: 'hydra',
      dateTimeText: 'Wed 30 Dec 15:15',
      openWindows: [],
      voiceListening: false,
      voiceTranscript: '',
      ttsEnabled: false,
      fieldOnly: false,
      activeAgentsCount: 2,
      totalBeadsCount: 5,
      computePct: 12,
      taskCount: 0,
      densityLabel: '524K',
      fps: 60,
      sceneName: 'Nebula',
      rolodexOpen: false,
      radialOpen: false,
      copilotOpen: false,
      quotaLabel: '$0 · 40/40',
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
      onOpenConnectWorkspace: () => {},
      activeOsTier: 'uprizeos',
    }),
  )
  const quotaIdx = wbHtml.indexOf('data-uprize-waybar-quota="true"')
  assert.ok(quotaIdx >= 0, 'Waybar quota pill must render')
  const quotaChunk = wbHtml.slice(quotaIdx, quotaIdx + 360)
  assert.ok(quotaChunk.includes('whitespace-nowrap'), 'Waybar $0 · 40/40 pill must include whitespace-nowrap')
  assert.ok(quotaChunk.includes('shrink-0'), 'Waybar $0 · 40/40 pill must include shrink-0')
})

test('AdaptiveActionBar horizontal arrow skips window lane when idle, never yanks back when window open, and prevents sub-deck label crowding', () => {
  // (a) No active window: '>' from 'ring' lands on 'agents' (skips 'window', never bounces back to 'ring')
  assert.equal(computeNextActionBarLane('ring', 1, false), 'agents')
  assert.equal(computeNextActionBarLane('agents', -1, false), 'ring')
  assert.equal(computeNextActionBarLane('window', 1, false), 'agents')
  assert.equal(
    getAvailableActionBarLanes(false).some((l) => l.id === 'window'),
    false,
    'window lane dot must be omitted when hasActiveWindow=false',
  )

  // (b) Active window open: '>' from 'window' advances to 'agents', and uprize-os-app uses transition-only ref effect
  assert.equal(computeNextActionBarLane('window', 1, true), 'agents')
  assert.equal(computeNextActionBarLane('ring', 1, true), 'window')
  assert.equal(computeNextActionBarLane('agents', -1, true), 'window')
  const appSrc = readOwned('src/components/os/apps/uprize-os-app.tsx')
  assert.ok(
    appSrc.includes('const prevHasActiveWindowRef = useRef(hasActiveWindow)'),
    'uprize-os-app must guard auto-switch with transition-only prevHasActiveWindowRef',
  )
  assert.ok(
    appSrc.includes('if (!prev && hasActiveWindow)'),
    'uprize-os-app must only auto-switch to window lane on false -> true transition',
  )
  assert.ok(
    appSrc.includes('computeNextActionBarLane(cur, delta, hasActiveWindow)'),
    'flipBarHorizontal must use computeNextActionBarLane to skip window lane when idle',
  )

  // (c) '<' and '>' buttons have shrink-0 and sub-deck label has max-w-[108px] truncate whitespace-nowrap
  const barHtml = renderToStaticMarkup(
    React.createElement(AdaptiveActionBar, {
      brandGlyph: '▲',
      lane: 'ring',
      laneTitle: 'FAIRIES · PLATFORM',
      subDeckLabel: 'COMMAND F1–F10',
      subDeckIndex: 0,
      subDeckCount: 3,
      accentHex: '#F5A642',
      slots: [],
      openWindows: [],
      hasActiveWindow: false,
      onOpenRadial: () => {},
      onFocusWindow: () => {},
      onCloseWindow: () => {},
      onFlipHorizontal: () => {},
      onSelectLane: () => {},
      onFlipVertical: () => {},
    }),
  )
  const prevIdx = barHtml.indexOf('data-adaptive-lane-prev="true"')
  const nextIdx = barHtml.indexOf('data-adaptive-lane-next="true"')
  const subIdx = barHtml.indexOf('data-adaptive-subdeck-label="true"')
  assert.ok(prevIdx >= 0 && nextIdx >= 0 && subIdx >= 0, 'AdaptiveActionBar arrow & sub-deck markers must render')
  assert.ok(barHtml.slice(prevIdx, prevIdx + 240).includes('shrink-0'), '< arrow must have shrink-0')
  assert.ok(barHtml.slice(nextIdx, nextIdx + 240).includes('shrink-0'), '> arrow must have shrink-0')
  const subChunk = barHtml.slice(subIdx, subIdx + 200)
  assert.ok(subChunk.includes('truncate'), 'sub-deck label must have truncate')
  assert.ok(subChunk.includes('whitespace-nowrap'), 'sub-deck label must have whitespace-nowrap')
  assert.ok(subChunk.includes('max-w-[108px]'), 'sub-deck label must have max-w-[108px]')
  assert.equal(barHtml.includes('data-adaptive-lane-dot="window"'), false, 'no dead window lane dot when idle')

  // (d) Embedded UprizeOS/FAIRIES dock: unclipped pill height/width + zero native scrollbar leak
  const embeddedHtml = renderToStaticMarkup(
    React.createElement(AdaptiveActionBar, {
      brandGlyph: '▲',
      lane: 'ring',
      laneTitle: 'HYDRA',
      subDeckLabel: 'HYDRA F1–F10',
      subDeckIndex: 0,
      subDeckCount: 1,
      accentHex: '#F5A642',
      embeddedMode: true,
      slots: [
        { key: 'F1', id: 'hd_brief', icon: '◎', label: 'Morning Brief', hint: '60s Hydra Ops', accent: '#F5A642', highlight: true, onRun: () => {} },
        { key: 'F6', id: 'hd_gidora', icon: '⬡', label: 'Gidora', hint: 'Issues', accent: '#6366F1', onRun: () => {} },
      ],
      openWindows: [],
      hasActiveWindow: false,
      onOpenRadial: () => {},
      onFocusWindow: () => {},
      onCloseWindow: () => {},
      onFlipHorizontal: () => {},
      onSelectLane: () => {},
      onFlipVertical: () => {},
    }),
  )
  assert.ok(embeddedHtml.includes('h-[56px]'), 'embedded AdaptiveActionBar must reserve 56px height so F1-F6 labels never clip')
  assert.ok(embeddedHtml.includes('h-[44px] min-w-[104px]'), 'embedded F1-F6 slots must stay >=44px tall and >=104px wide')
  assert.ok(embeddedHtml.includes('no-scrollbar'), 'slots track must carry hard no-scrollbar suppression class')
  const globalsCss = readOwned('src/app/globals.css')
  assert.ok(globalsCss.includes('@layer base {\n  * {\n    scrollbar-width: thin;'), 'globals.css must scope default scrollbar rules inside @layer base for Tailwind v4')
  assert.ok(globalsCss.includes('[data-adaptive-slots-track="true"]::-webkit-scrollbar'), 'globals.css must explicitly suppress webkit scrollbars on adaptive slots track')
})

test('Law #0 & Aitherium Engineering Dark Glass policy: zero emojis, --dg-* tokens, zero banned teal/cyan, zero WorkOS, zero STANDBY, LF-only', () => {
  const ownedFiles = [
    'src/components/uprize/platform-bridge.ts',
    'src/components/uprize/fairies-research-software-window.tsx',
    'src/components/uprize/connect-workspace-window.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/a2a-mcp-studio-window.tsx',
  ]
  const uiFiles = [
    'src/components/uprize/fairies-research-software-window.tsx',
    'src/components/uprize/connect-workspace-window.tsx',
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
    assert.equal(/deepseek-v4-flash-pool/i.test(content), false, `Retired model deepseek-v4-flash-pool found in ${rel}`)
    assert.equal(/curl\s+[^|\n]*\|\s*sh\b/i.test(content), false, `MicroSec MSEC-002 curl|sh found in ${rel}`)
  }
  for (const rel of uiFiles) {
    const content = readOwned(rel)
    for (const tok of ['--dg-bg-deep', '--dg-bg-surface', '--dg-fg', '--dg-accent']) {
      assert.ok(content.includes(tok), `Missing canonical DarkGlass CSS token ${tok} in ${rel}`)
    }
  }
})
