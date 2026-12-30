import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { load as loadA2ui } from '@/lib/a2ui/protocol'
import { agUiBus, type AgUiEvent } from '@/components/uprize/ag-ui-bus'
import { A2aMcpStudioWindow } from '@/components/uprize/a2a-mcp-studio-window'
import { OccupySaasSuiteWindow } from '@/components/uprize/occupysaas-suite-window'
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
import { McpUiPanel, McpUiProjectorCard } from '@/components/a2ui/a2ui-block'
import { AgentWorkBeadspace } from '@/components/uprize/agent-work-beadspace'
import { WaybarTopBar, type WaybarTopBarProps } from '@/components/uprize/waybar-top-bar'
import {
  HydraDeskRail,
  HYDRA_DESK_BUSINESS_GROUPS,
  HYDRA_DESK_FKEY_SLOTS,
} from '@/components/uprize/hydra-desk-rail'
import { describeOsTier } from '@/lib/context-envelope'
import { OFFLINE_AWDIVE_STATUS } from '@/components/uprize/awdive-bridge'
import { parseShellCommand } from '@/components/uprize/voice-command-engine'
import { UPRIZE_BASIC_APPS, UPRIZE_DEFAULT_ROLODEX } from '@/components/uprize/uprize-basics'
import {
  buildClientA2aDelegatePreview,
  buildClientA2aTaskEventPreview,
  buildClientMcpUiInvokePreview,
  buildClientMcpUiProjection,
  buildStaticPlaybookPreview,
  evaluateMcpInvokeGate,
  getOccupySaasStaticPreview,
  getServerManagerStaticCatalog,
  getStaticA2aAgents,
  getStaticDataWellPreview,
  getStaticGreetwellPreview,
  getStaticHydraOpsBrief,
  getStaticHydraPlaybooks,
  getStaticMcpUiCatalog,
  getStaticSereneHrPreview,
  getStaticSovereignFoundationRoles,
  getStaticWhisperwellPreview,
  resolveHydraSceneRoute,
} from '@/components/uprize/static-client-fallback'
import {
  approveHydraT1Batch,
  createDataWellMonitor,
  createGreetwellConversation,
  createSereneHrEmployee,
  createWhisperwellStream,
  decideHydraT2Card,
  delegateA2aTask,
  getHydraOpsBrief,
  getMcpUiCatalog,
  handoffA2aTask,
  ingestDataWellEvent,
  invokeMcpUiTool,
  listA2aAgents,
  listA2aEvents,
  listA2aTasks,
  listDataWellEvents,
  listDataWellMonitors,
  listGreetwellConversations,
  listSereneHrEmployees,
  listSereneHrOnboarding,
  listSereneHrPto,
  listWhisperwellMessages,
  listWhisperwellStreams,
  postWhisperwellMessage,
  projectMcpUi,
  replyGreetwellConversation,
  rollbackHydraReceipt,
  runHydraPlaybook,
  seedHydraDemo,
  sendA2aTaskEvent,
} from '@/components/uprize/platform-bridge'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('16 A2A Agent Cards (5 Spirits + 10 Occupy Hydra Heads + 1 Autopilot) compile valid A2UI v0.9 & handoffs', () => {
  const res = getStaticA2aAgents('acme')
  assert.equal(res.ok, true)
  assert.equal(res.protocol, 'a2a/1.0')
  assert.equal(res.a2ui_version, 'v0.9')
  const agents = res.agents || []
  assert.equal(agents.length, 16)

  const expectedIds = [
    'atlas',
    'demi',
    'lyra',
    'iris',
    'hydra',
    'zeroauthy-agent',
    'salescompel-agent',
    'gidora-agent',
    'signxline-agent',
    'sophidora-agent',
    'servidora-agent',
    'serenehr-agent',
    'whisperwell-agent',
    'greetwell-agent',
    'datawell-agent',
    'hydra-ops-agent',
  ]
  assert.deepEqual(
    agents.map((a) => a.id),
    expectedIds,
  )

  for (const agent of agents) {
    const delegated = buildClientA2aDelegatePreview(agent.id, `Test workspace for ${agent.id}`)
    assert.equal(delegated.ok, true)
    assert.ok(delegated.a2uiSource, `Missing a2uiSource for ${agent.id}`)
    const parsed = loadA2ui(delegated.a2uiSource!)
    assert.equal(
      parsed.errors.length,
      0,
      `A2UI v0.9 validation errors for ${agent.id}: ${JSON.stringify(parsed.errors)}`,
    )
  }

  // Bidirectional task event preview supports A2A handoff spawning a child window
  const handoffEv = buildClientA2aTaskEventPreview(
    'task_parent_1',
    'a2a_handoff',
    { to_agent: 'datawell-agent', prompt: 'Record .anb replay receipt' },
    'greetwell-agent',
  )
  assert.equal(handoffEv.ok, true)
  assert.ok(handoffEv.spawn_window)
  assert.equal(handoffEv.spawn_window?.agentId, 'datawell-agent')
  assert.equal(loadA2ui(handoffEv.spawn_window?.a2uiSource || '').errors.length, 0)
})

test('30+ MCP-to-UI tools compile error-free A2UI v0.9 forms and enforce fail-closed Hard T2 gate', () => {
  const catalog = getStaticMcpUiCatalog('acme')
  assert.equal(catalog.ok, true)
  const tools = catalog.tools || []
  assert.ok(tools.length >= 30, `Expected >= 30 MCP tools, got ${tools.length}`)

  const packs = new Set(catalog.packs || [])
  for (const expectedPack of [
    'zeroauthy',
    'salescompel',
    'gidora',
    'signxline',
    'sophidora',
    'servidora',
    'serenehr',
    'whisperwell',
    'greetwell',
    'datawell',
    'hydra-ops',
    'uprize-server',
  ]) {
    assert.ok(packs.has(expectedPack), `Missing MCP pack: ${expectedPack}`)
  }

  // Validate schema projection for every single tool in the catalog
  for (const t of tools) {
    const proj = buildClientMcpUiProjection(t.pack, t.tool, t.schema, {
      org: 'acme',
      trustTier: t.trust_tier,
    })
    assert.equal(proj.ok, true)
    const parsed = loadA2ui(proj.a2uiSource)
    assert.equal(
      parsed.errors.length,
      0,
      `Projection errors for ${t.pack}.${t.tool}: ${JSON.stringify(parsed.errors)}`,
    )
  }

  // Fail-closed T2 pre-gate & offline fallback enforce identical authorization rules
  const gateBlocked = evaluateMcpInvokeGate(
    'uprize-server',
    'join_code.create',
    { label: 'Prod Fleet' },
    { org: 'Acme Corp!!', dryRun: false },
  )
  assert.equal(gateBlocked.allowed, false)
  assert.equal(gateBlocked.requiresApproval, true)
  assert.equal(gateBlocked.trustTier, 'T2')
  assert.equal(gateBlocked.org, 'acmecorp')
  assert.ok(gateBlocked.suggestedCardId)

  const gatePlaybookBlocked = evaluateMcpInvokeGate(
    'hydra-ops',
    'playbook.run',
    { playbook_id: 'terminate_kill_switch' },
    { org: 'acme', dryRun: false },
  )
  assert.equal(gatePlaybookBlocked.allowed, false)
  assert.equal(gatePlaybookBlocked.requiresApproval, true)

  const gateDryAllowed = evaluateMcpInvokeGate(
    'hydra-ops',
    'playbook.run',
    { playbook_id: 'terminate_kill_switch' },
    { org: 'acme', dryRun: true },
  )
  assert.equal(gateDryAllowed.allowed, true)

  const gateConfirmed = evaluateMcpInvokeGate(
    'uprize-server',
    'join_code.create',
    { label: 'Prod Fleet' },
    { org: 'acme', dryRun: false, confirmT2: true, approvalCardId: 'DC-2026-JOIN-01' },
  )
  assert.equal(gateConfirmed.allowed, true)

  // McpUiPanel / McpUiProjectorCard renders cleanly for T0 & T2 tools
  const panelHtml = renderToStaticMarkup(
    React.createElement(McpUiPanel, { pack: 'uprize-server', toolName: 'join_code.create' }),
  )
  assert.ok(panelHtml.includes('data-uprize-mcp-ui="true"'))
  assert.equal(/standby/i.test(panelHtml), false)

  // Fail-closed T2 enforcement without confirm_t2 + approval_card_id
  const blocked = buildClientMcpUiInvokePreview({
    pack: 'uprize-server',
    tool: 'join_code.create',
    arguments: { label: 'Prod Fleet' },
    dry_run: false,
  })
  assert.equal(blocked.ok, false)
  assert.equal(blocked.approval_required, true)
  assert.equal(blocked.error, 'approval_required')

  // Succeeds with explicit confirm_t2 + Decision Card ID and returns validated result A2UI
  const approved = buildClientMcpUiInvokePreview({
    pack: 'uprize-server',
    tool: 'join_code.create',
    arguments: { label: 'Prod Fleet' },
    dry_run: false,
    confirm_t2: true,
    approval_card_id: 'DC-2026-JOIN-01',
  })
  assert.equal(approved.ok, true)
  assert.ok(approved.receipt_id)
  assert.equal(loadA2ui(approved.result_a2uiSource || '').errors.length, 0)
})

test('10-Headed Occupy Hydra preview, 6 Playbooks (Hard T2 guarded) & 4 Sovereign Foundation Roles', () => {
  const preview = getOccupySaasStaticPreview()
  assert.equal(preview.mode, 'static_preview')
  assert.deepEqual(
    preview.apps.map((a) => a.id),
    [
      'zeroauthy',
      'salescompel',
      'gidora',
      'signxline',
      'sophidora',
      'servidora',
      'serenehr',
      'whisperwell',
      'greetwell',
      'datawell',
    ],
  )
  assert.ok(preview.bundles.some((b) => b.id === 'occupy-hydra-10' && b.apps.length === 10))
  assert.ok(preview.bundles.some((b) => b.id === 'occupy-hydra-8' && b.apps.length === 8))
  assert.ok(preview.bundles.some((b) => b.id === 'people-comms'))

  // SereneHR, Whisperwell, Greetwell & DataWell static previews
  const hr = getStaticSereneHrPreview('acme')
  assert.ok(hr.employees.length >= 3)
  assert.ok(hr.employees.every((e) => e.ada_vault_isolated === true))
  const ww = getStaticWhisperwellPreview('acme')
  assert.ok(ww.streams.some((s) => s.name === '#ops-events'))
  const gw = getStaticGreetwellPreview('acme')
  assert.ok(gw.conversations.some((c) => c.ai_resolved === true && c.resolution_cost_usd === 0))
  const dw = getStaticDataWellPreview('acme')
  assert.ok(dw.monitors.length >= 3)
  assert.ok(dw.events.some((e) => String(e.chronicle_anb || '').endsWith('.anb')))

  // 6 Hydra Ops Playbooks & fail-closed Hard T2 floor
  const playbooks = getStaticHydraPlaybooks()
  assert.equal(playbooks.length, 6)
  assert.deepEqual(
    playbooks.map((p) => p.id),
    [
      'hire_to_onboard',
      'terminate_kill_switch',
      'deal_to_delivery',
      'incident_to_kb',
      'cve_to_patch',
      'ticket_to_resolution',
    ],
  )
  const hardT2Blocked = buildStaticPlaybookPreview('terminate_kill_switch', { dry_run: false })
  assert.equal(hardT2Blocked.ok, false)
  assert.equal(hardT2Blocked.approval_required, true)
  const hardT2DryRun = buildStaticPlaybookPreview('terminate_kill_switch', { dry_run: true })
  assert.equal(hardT2DryRun.ok, true)

  // 4 UprizeOS Sovereign Foundation Roles + Server Manager solutions
  const roles = getStaticSovereignFoundationRoles()
  assert.deepEqual(
    roles.map((r) => r.id),
    ['ai-governance', 'secure-networking', 'secure-storage', 'secure-secrets'],
  )
  assert.equal(roles.find((r) => r.id === 'secure-secrets')?.plane2_isolated, true)
  const srvCat = getServerManagerStaticCatalog('acme', 'acme.internal')
  assert.equal(srvCat.sovereign_foundation_roles?.length, 4)
  for (const solId of ['hr-serenehr', 'chat-whisperwell', 'support-greetwell', 'obs-datawell']) {
    assert.ok(srvCat.solutions.some((s) => s.id === solId), `Server catalog missing ${solId}`)
  }

  // Morning Brief preview includes T0/T1/T2 + Earned Autonomy + 6 Playbooks
  const brief = getStaticHydraOpsBrief('acme')
  assert.equal(brief.mode, 'static_preview')
  assert.ok((brief.t0_receipts || []).length >= 2)
  assert.ok((brief.t1_brief_cards || []).length >= 3)
  assert.ok((brief.t2_decision_cards || []).length >= 2)
  assert.ok((brief.earned_autonomy || []).length >= 4)
  assert.equal((brief.playbooks || []).length, 6)
})

test('A2aMcpStudioWindow renders all 3 flagship tabs cleanly with zero STANDBY regressions', () => {
  // Tab 1: A2A Agents & Dynamic UIs (16 Agent Cards + Handoff Studio)
  const a2aHtml = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'a2a' }))
  assert.ok(a2aHtml.includes('data-a2a-mcp-studio="true"'))
  assert.ok(a2aHtml.includes('data-a2a-panel="a2a"'))
  assert.ok(a2aHtml.includes('data-a2a-handoff-studio="true"'))
  for (const id of ['atlas', 'hydra', 'serenehr-agent', 'whisperwell-agent', 'greetwell-agent', 'datawell-agent', 'hydra-ops-agent']) {
    assert.ok(a2aHtml.includes(`data-a2a-agent-card="${id}"`), `Missing agent card ${id}`)
  }
  assert.ok(a2aHtml.includes('Summon Agent UI'))
  assert.ok(a2aHtml.includes('Customer Ticket → KB &amp; $0 AI → Gidora Bug → DataWell Receipt'))
  assert.equal(/standby/i.test(a2aHtml), false)

  // Tab 2: MCP-to-UI Studio
  const mcpHtml = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'mcp' }))
  assert.ok(mcpHtml.includes('data-a2a-panel="mcp"'))
  assert.ok(mcpHtml.includes('data-mcp-tool-item="greetwell.conversations.ai_resolve"'))
  assert.ok(mcpHtml.includes('data-mcp-tool-item="datawell.monitors.list"'))
  assert.ok(mcpHtml.includes('data-mcp-tool-item="serenehr.employees.create"'))
  assert.ok(mcpHtml.includes('Pop Out as Dynamic Window'))
  assert.ok(mcpHtml.includes('Hand Off to Agent'))
  assert.equal(/standby/i.test(mcpHtml), false)

  // Tab 3: Hydra Ops · Morning Brief
  const hydraHtml = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'hydra' }))
  assert.ok(hydraHtml.includes('data-a2a-panel="hydra"'))
  assert.ok(hydraHtml.includes('data-hydra-approve-all-t1="true"'))
  assert.ok(hydraHtml.includes('data-hydra-t2-cards="true"'))
  assert.ok(hydraHtml.includes('data-hydra-t0-receipts="true"'))
  assert.ok(hydraHtml.includes('data-hydra-earned-autonomy="true"'))
  assert.ok(hydraHtml.includes('data-hydra-playbook-card="ticket_to_resolution"'))
  assert.ok(hydraHtml.includes('data-hydra-playbook-card="terminate_kill_switch"'))
  assert.ok(hydraHtml.includes('data-sovereign-foundation-roles="true"'))
  assert.equal(/standby/i.test(hydraHtml), false)
})

test('OccupySaasSuiteWindow renders all 10 Occupy Hydra Heads, SereneHR, Whisperwell, Greetwell & DataWell tabs', () => {
  const suiteHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'suite' }))
  assert.ok(suiteHtml.includes('10-Headed Hydra'))
  for (const head of [
    'zeroauthy',
    'salescompel',
    'gidora',
    'signxline',
    'sophidora',
    'servidora',
    'serenehr',
    'whisperwell',
    'greetwell',
    'datawell',
  ]) {
    assert.ok(suiteHtml.includes(`data-occupysaas-app-card="${head}"`), `Missing head card ${head}`)
    assert.ok(suiteHtml.includes(`data-hydra-summon-agent="${head}"`), `Missing Summon Agent UI on ${head}`)
    assert.ok(suiteHtml.includes(`data-hydra-mcp-ui="${head}"`), `Missing MCP-to-UI on ${head}`)
  }
  assert.equal(/standby/i.test(suiteHtml), false)

  const hrHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'serenehr' }))
  assert.ok(hrHtml.includes('data-occupysaas-panel="serenehr"'))
  assert.ok(hrHtml.includes('ADA Medical Vault Isolation Active'))
  assert.ok(hrHtml.includes('EMP-1001'))
  assert.equal(/standby/i.test(hrHtml), false)

  const wwHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'whisperwell' }))
  assert.ok(wwHtml.includes('data-occupysaas-panel="whisperwell"'))
  assert.ok(wwHtml.includes('#ops-events'))
  assert.ok(wwHtml.includes('Zulip /api/v1/*'))
  assert.equal(/standby/i.test(wwHtml), false)

  const gwHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'greetwell' }))
  assert.ok(gwHtml.includes('data-occupysaas-panel="greetwell"'))
  assert.ok(gwHtml.includes('$0.00/resolution Local AI Reply'))
  assert.ok(gwHtml.includes('Escalate Bug → Gidora'))
  assert.ok(gwHtml.includes('data-greetwell-widget-preview="true"'))
  assert.equal(/standby/i.test(gwHtml), false)

  const dwHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'datawell' }))
  assert.ok(dwHtml.includes('data-occupysaas-panel="datawell"'))
  assert.ok(dwHtml.includes('SLO Monitors'))
  assert.ok(dwHtml.includes('.anb'))
  assert.equal(/standby/i.test(dwHtml), false)
})

test('DynamicAiWindowHost renders A2A agent pill, trust tier, MCP badge, receipt strip & Hand Off button', () => {
  const win: DynamicAiWindow = {
    id: 'a2aw_test_1',
    surfaceId: 'a2a_hydra_ops',
    title: 'Hydra Ops Autopilot',
    subtitle: '@hydra-ops-agent · Live A2A/1.0',
    prompt: 'Render 60s Morning Brief',
    verb: 'ops',
    accent: '#10B981',
    engine: 'a2ui-compiler',
    a2uiSource: buildClientA2aDelegatePreview('hydra-ops-agent', 'Render Morning Brief').a2uiSource,
    actions: [],
    minimized: false,
    maximized: false,
    x: 40,
    y: 40,
    w: 700,
    h: 520,
    z: 20,
    agentId: 'hydra-ops-agent',
    agentName: 'Hydra Ops Autopilot',
    a2aTaskId: 'task_hydra_01',
    mcpBinding: { pack: 'hydra-ops', tool: 'brief.get' },
    trustTier: 'T2',
    handoffTargets: ['hydra', 'datawell-agent'],
    receiptId: 'rcpt_a2a_999',
  }
  const props: DynamicAiWindowHostProps = {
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
    onHandoff: () => {},
  }
  const html = renderToStaticMarkup(React.createElement(DynamicAiWindowHost, props))
  assert.ok(html.includes('data-dynamic-agent-pill="hydra-ops-agent"'))
  assert.ok(html.includes('@hydra-ops-agent'))
  assert.ok(html.includes('data-dynamic-trust-tier="T2"'))
  assert.ok(html.includes('data-dynamic-mcp-badge="hydra-ops.brief.get"'))
  assert.ok(html.includes('data-dynamic-handoff-trigger="a2aw_test_1"'))
  assert.ok(html.includes('Hand Off'))
  assert.ok(html.includes('rcpt_a2a_999'))
  assert.equal(/standby/i.test(html), false)

  // McpUiPanel alias & BeadSpace specialists & Waybar A2A·MCP pill
  assert.equal(McpUiPanel, McpUiProjectorCard)
  const beadHtml = renderToStaticMarkup(
    React.createElement(AgentWorkBeadspace, {
      agentFilter: null,
      accentHex: '#10B981',
      onAgentFilterChange: () => {},
    }),
  )
  assert.ok(beadHtml.includes('@hydra'))
  assert.ok(beadHtml.includes('@serenehr-agent'))
  assert.ok(beadHtml.includes('@whisperwell-agent'))
  assert.ok(beadHtml.includes('@greetwell-agent'))
  assert.ok(beadHtml.includes('@datawell-agent'))
  assert.ok(beadHtml.includes('@hydra-ops-agent'))
  assert.ok(beadHtml.includes('Spawn Agent UI'))
  assert.equal(/standby/i.test(beadHtml), false)

  const waybarProps: WaybarTopBarProps = {
    accentHex: '#10B981',
    workspace: 1,
    shellMode: 'workspace',
    dateTimeText: 'Tue 29 Dec 18:10',
    openWindows: [],
    voiceListening: false,
    voiceTranscript: '',
    ttsEnabled: false,
    fieldOnly: false,
    activeAgentsCount: 4,
    totalBeadsCount: 16,
    computePct: 32,
    taskCount: 1,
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
    onOpenA2aStudio: () => {},
  }
  const wbHtml = renderToStaticMarkup(React.createElement(WaybarTopBar, waybarProps))
  assert.ok(wbHtml.includes('data-waybar-a2a-studio="true"'))
  assert.ok(wbHtml.includes('A2A · MCP'))

  // UprizeBasicWindowHost renders a2a_studio cleanly
  const studioWin: BasicOsWindow = {
    id: 'a2a_studio',
    title: 'A2A · MCP-to-UI · Hydra Ops Studio',
    minimized: false,
    maximized: false,
    x: 40,
    y: 40,
    w: 1200,
    h: 720,
    z: 35,
  }
  const hostProps: BasicWindowHostProps = {
    windows: [studioWin],
    focusedId: 'a2a_studio',
    swept: false,
    accentHex: '#10B981',
    shellMode: 'workspace',
    density: 524288,
    sceneId: 0,
    ttsEnabled: false,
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
  const hostHtml = renderToStaticMarkup(React.createElement(UprizeBasicWindowHost, hostProps))
  assert.ok(hostHtml.includes('data-a2a-mcp-studio="true"'))
  assert.equal(/standby/i.test(hostHtml), false)
})

test('Voice Copilot A2A/MCP/Hydra intents parse deterministically and ALWAYS enforce dryRunOnly=true', () => {
  const openA2a = parseShellCommand('open a2a studio')
  assert.equal(openA2a.kind, 'hydra_copilot')
  if (openA2a.kind === 'hydra_copilot') {
    assert.equal(openA2a.action, 'open_a2a_studio')
    assert.equal(openA2a.tab, 'a2a')
    assert.equal(openA2a.dryRunOnly, true)
  }

  const openMcp = parseShellCommand('open mcp studio')
  assert.equal(openMcp.kind, 'hydra_copilot')
  if (openMcp.kind === 'hydra_copilot') {
    assert.equal(openMcp.action, 'open_mcp_studio')
    assert.equal(openMcp.tab, 'mcp')
    assert.equal(openMcp.dryRunOnly, true)
  }

  const openBrief = parseShellCommand('open hydra morning brief')
  assert.equal(openBrief.kind, 'hydra_copilot')
  if (openBrief.kind === 'hydra_copilot') {
    assert.equal(openBrief.action, 'open_hydra_brief')
    assert.equal(openBrief.tab, 'hydra')
    assert.equal(openBrief.dryRunOnly, true)
  }

  for (const [phrase, expectedAgent] of [
    ['summon serenehr agent', 'serenehr-agent'],
    ['summon whisperwell agent', 'whisperwell-agent'],
    ['summon greetwell agent', 'greetwell-agent'],
    ['summon datawell agent', 'datawell-agent'],
    ['summon hydra ops agent', 'hydra-ops-agent'],
    ['summon atlas agent', 'atlas'],
  ] as const) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'hydra_copilot', `Expected hydra_copilot for "${phrase}"`)
    if (intent.kind === 'hydra_copilot') {
      assert.equal(intent.action, 'summon_agent')
      assert.equal(intent.agentId, expectedAgent)
      assert.equal(intent.dryRunOnly, true)
    }
  }

  const projIntent = parseShellCommand('project mcp ui for salescompel deals.list')
  assert.equal(projIntent.kind, 'hydra_copilot')
  if (projIntent.kind === 'hydra_copilot') {
    assert.equal(projIntent.action, 'project_mcp_ui')
    assert.equal(projIntent.pack, 'salescompel')
    assert.equal(projIntent.tool, 'deals.list')
    assert.equal(projIntent.dryRunOnly, true)
  }

  for (const [phrase, expectedPb] of [
    ['run hire to onboard', 'hire_to_onboard'],
    ['run deal to delivery', 'deal_to_delivery'],
    ['run terminate kill switch', 'terminate_kill_switch'],
    ['run cve to patch', 'cve_to_patch'],
    ['run ticket to resolution', 'ticket_to_resolution'],
  ] as const) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'hydra_copilot', `Expected hydra_copilot for "${phrase}"`)
    if (intent.kind === 'hydra_copilot') {
      assert.equal(intent.action, 'run_playbook_preview')
      assert.equal(intent.playbookId, expectedPb)
      assert.equal(intent.dryRunOnly, true)
    }
  }

  for (const appPhrase of ['open serenehr', 'open whisperwell', 'open greetwell', 'open datawell']) {
    assert.deepEqual(parseShellCommand(appPhrase), {
      kind: 'open_app',
      appId: 'occupysaas',
      label: 'OccupySaaS Business Suite',
    })
  }
})

test('AG-UI event bus emits A2A_HANDOFF & APPROVAL_REQUIRED, shell wires a2a_studio, and bridge calls fail closed offline', async () => {
  const seen: AgUiEvent[] = []
  const unsub = agUiBus.subscribe((ev) => seen.push(ev))
  try {
    agUiBus.emit({
      type: 'A2A_HANDOFF',
      runId: 'run_t1',
      agentId: 'greetwell-agent',
      taskId: 'task_1',
      trustTier: 'T1',
      label: '@greetwell-agent → @datawell-agent',
    })
    agUiBus.emit({
      type: 'APPROVAL_REQUIRED',
      runId: 'run_t2',
      agentId: 'hydra-ops-agent',
      taskId: 'task_2',
      trustTier: 'T2',
      label: 'Hard T2 Gate',
    })
    assert.equal(seen.length, 2)
    assert.equal(seen[0].type, 'A2A_HANDOFF')
    assert.equal(seen[1].type, 'APPROVAL_REQUIRED')
    assert.equal(seen[1].trustTier, 'T2')
  } finally {
    unsub()
  }

  assert.ok(UPRIZE_BASIC_APPS.some((a) => a.id === 'basic_a2a_studio' && a.basicWindowId === 'a2a_studio'))
  assert.ok(UPRIZE_DEFAULT_ROLODEX.some((r) => r.target === 'a2a_studio'))

  // Zero STANDBY regressions across all new/touched UI files
  for (const rel of [
    'src/components/uprize/a2a-mcp-studio-window.tsx',
    'src/components/uprize/hydra-desk-rail.tsx',
    'src/components/uprize/dynamic-ai-windows.tsx',
    'src/components/uprize/occupysaas-suite-window.tsx',
    'src/components/a2ui/a2ui-block.tsx',
    'src/components/uprize/agent-work-beadspace.tsx',
    'src/components/uprize/waybar-top-bar.tsx',
    'src/components/os/apps/uprize-os-app.tsx',
  ]) {
    assert.equal(/standby/i.test(readSrc(rel)), false, `Unexpected STANDBY string in ${rel}`)
  }

  // Offline bridge guard check on public web hostname
  const origWin = (globalThis as { window?: unknown }).window
  try {
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: 'uprize.aitherium.com', port: '' },
    }
    const results = await Promise.all([
      listA2aAgents('acme'),
      delegateA2aTask('hydra', 'test'),
      handoffA2aTask({ from_agent: 'greetwell-agent', to_agent: 'datawell-agent', parent_task_id: 't1', prompt: 'test' }),
      listA2aTasks(),
      listA2aEvents(),
      sendA2aTaskEvent('t1', { action_name: 'refine_surface' }),
      getMcpUiCatalog('acme'),
      projectMcpUi({ pack: 'greetwell', tool: 'conversations.list' }),
      invokeMcpUiTool({ pack: 'datawell', tool: 'monitors.list', arguments: {} }),
      getHydraOpsBrief('acme'),
      approveHydraT1Batch({ org: 'acme' }),
      decideHydraT2Card({ card_id: 'c1', decision: 'reject' }),
      runHydraPlaybook({ playbook_id: 'ticket_to_resolution', dry_run: true }),
      rollbackHydraReceipt({ receipt_id: 'r1' }),
      seedHydraDemo('acme'),
      listSereneHrEmployees('acme'),
      createSereneHrEmployee({ name: 'Test', email: 't@acme.internal', role: 'Eng', department: 'Eng', start_date: '2027-01-01' }),
      listSereneHrPto('acme'),
      listSereneHrOnboarding('acme'),
      listWhisperwellStreams('acme'),
      createWhisperwellStream({ name: '#test' }),
      listWhisperwellMessages('acme'),
      postWhisperwellMessage({ stream: '#ops-events', content: 'hi' }),
      listGreetwellConversations('acme'),
      createGreetwellConversation({ customer_name: 'A', customer_email: 'a@b.c', subject: 'Hi' }),
      replyGreetwellConversation({ conversation_id: 'c1', sender: 'op', body: 'ok' }),
      listDataWellMonitors('acme'),
      createDataWellMonitor({ name: 'm', query: 'q', threshold: 1 }),
      listDataWellEvents('acme'),
      ingestDataWellEvent({ source_head: 'greetwell', metric_or_event: 'ev', value: 1 }),
    ])
    for (const r of results) {
      assert.equal(r.ok, false)
      assert.equal(r.offline, true)
    }
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('Hydra Desk pure-business mode: voice intents, 10-head rail, F1-F10 slots, scene routing & 4-OS positioning', () => {
  // 1. Voice intents map both Hydra Desk & legacy WorkOS aliases cleanly to shell_mode='hydra'
  for (const phrase of [
    'hydra desk',
    'hydra desk mode',
    'hydra work mode',
    'work mode',
    'workos mode',
    'enter workos',
    'switch to workos',
    'enter hydra desk',
    'business mode',
  ]) {
    assert.deepEqual(
      parseShellCommand(phrase),
      { kind: 'shell_mode', mode: 'hydra' },
      `Expected "${phrase}" to enter hydra mode`,
    )
  }
  assert.deepEqual(parseShellCommand('spatial mode'), { kind: 'shell_mode', mode: 'workspace' })
  assert.deepEqual(parseShellCommand('exit hydra desk'), { kind: 'shell_mode', mode: 'workspace' })

  // 2. HydraDeskRail renders all 5 Business Job groups, all 10 Occupy Hydra heads, live T1/T2 badge, and zero spatial clutter
  const railHtml = renderToStaticMarkup(
    React.createElement(HydraDeskRail, {
      org: 'acme',
      t1PendingCount: 3,
      t2PendingCount: 2,
      activeWindowId: 'salescompel',
      onOpenBasicWindow: () => {},
      onOpenA2aStudio: () => {},
      onOpenOccupyHead: () => {},
      onOpenBrain: () => {},
      onSummonAgentUi: () => {},
      onSwitchToSpatial: () => {},
    }),
  )
  assert.ok(railHtml.includes('data-hydra-desk-rail="true"'))
  assert.ok(railHtml.includes('Hydra Desk'))
  assert.ok(railHtml.includes('data-hydra-desk-brief-badge="true"'))
  assert.ok(railHtml.includes('3 T1'))
  assert.ok(railHtml.includes('2 T2'))

  for (const group of ['Autopilot &amp; AI', 'Revenue &amp; Customers', 'Build &amp; Operate', 'People &amp; Comms', 'Work Basics']) {
    assert.ok(railHtml.includes(group), `Missing Business Job group ${group}`)
  }
  assert.equal(HYDRA_DESK_BUSINESS_GROUPS.length, 5)

  const tenHeads = [
    ['salescompel', 'salescompel-agent'],
    ['signxline', 'signxline-agent'],
    ['greetwell', 'greetwell-agent'],
    ['gidora', 'gidora-agent'],
    ['sophidora', 'sophidora-agent'],
    ['servidora', 'servidora-agent'],
    ['datawell', 'datawell-agent'],
    ['serenehr', 'serenehr-agent'],
    ['whisperwell', 'whisperwell-agent'],
    ['zeroauthy', 'zeroauthy-agent'],
  ]
  for (const [appId, agentId] of tenHeads) {
    assert.ok(railHtml.includes(`data-hydra-desk-app="${appId}"`), `Missing Hydra Desk app ${appId}`)
    assert.ok(railHtml.includes(`data-hydra-desk-summon="${agentId}"`), `Missing ✨ summon button for ${agentId}`)
  }
  // Zero consumer/spatial clutter or legacy mode name inside HydraDeskRail
  for (const forbidden of ['Shop', 'Planet Earth', 'XR Deck', 'Demo', 'WorkOS', 'STANDBY']) {
    assert.equal(railHtml.includes(forbidden), false, `HydraDeskRail must not include "${forbidden}"`)
  }

  // 3. Dedicated Hydra Desk F1–F10 Action Bar shortcuts
  assert.equal(HYDRA_DESK_FKEY_SLOTS.length, 10)
  assert.deepEqual(
    HYDRA_DESK_FKEY_SLOTS.map((s) => `${s.key} ${s.label}`),
    [
      'F1 Morning Brief',
      'F2 A2A/MCP',
      'F3 Summon Hydra',
      'F4 SalesCompel',
      'F5 SignXLine',
      'F6 Gidora',
      'F7 Greetwell',
      'F8 Whisperwell',
      'F9 Server Mgr',
      'F10 Voice Ops',
    ],
  )

  // 4. Waybar renders 1-click Hydra Desk toggle pill cleanly
  const waybarHydraHtml = renderToStaticMarkup(
    React.createElement(WaybarTopBar, {
      accentHex: '#10B981',
      workspace: 1,
      shellMode: 'hydra',
      dateTimeText: 'Tue 09:00',
      openWindows: [],
      voiceListening: false,
      voiceTranscript: '',
      ttsEnabled: false,
      fieldOnly: false,
      activeAgentsCount: 16,
      totalBeadsCount: 8,
      computePct: 12,
      taskCount: 3,
      densityLabel: '524K',
      fps: 60,
      sceneName: 'Obsidian',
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
      onOpenA2aStudio: () => {},
    } satisfies WaybarTopBarProps),
  )
  assert.ok(waybarHydraHtml.includes('data-waybar-hydra-desk-toggle="true"'))
  assert.ok(waybarHydraHtml.includes('Hydra Desk'))
  assert.equal(/standby/i.test(waybarHydraHtml), false)

  // 5. Tenant-scoped deterministic scene router
  assert.deepEqual(resolveHydraSceneRoute('hydra-desk', 'Aitherium!'), {
    kind: 'hydra_desk',
    org: 'aitherium',
    scope: 'hydra-desk-shell',
  })
  assert.deepEqual(resolveHydraSceneRoute('workos-mode', 'acme'), {
    kind: 'hydra_desk',
    org: 'acme',
    scope: 'hydra-desk-shell',
  })
  assert.deepEqual(resolveHydraSceneRoute('morning-brief', 'occupysaas'), {
    kind: 'a2a_studio',
    tab: 'hydra',
    org: 'occupysaas',
    scope: 'hydra-control-plane',
  })
  assert.deepEqual(resolveHydraSceneRoute('greetwell', 'acme'), {
    kind: 'occupysaas',
    tab: 'greetwell',
    org: 'acme',
    scope: 'occupy-hydra-head',
  })

  // 6. 4-OS positioning descriptors match HomeOS / AitherOS / UprizeOS / FAIRIES split
  assert.ok(/Personal & Family Only/i.test(describeOsTier('hearth').role))
  assert.ok(/Personal \+ Work Hybrid/i.test(describeOsTier('aitheros').role))
  assert.ok(/Living Particles/i.test(describeOsTier('aitheros').role))
  assert.ok(/Pure Business & Work/i.test(describeOsTier('uprizeos').role))
  assert.ok(/Hydra Desk/i.test(describeOsTier('uprizeos').role))
  assert.ok(/Supercomputer/i.test(describeOsTier('fairies').role))

  // 7. Shell defaults to Hydra Desk, persists to localStorage, supports ?mode=workos & hides consumer clutter
  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  assert.ok(appSrc.includes("useState<UprizeShellMode>('hydra')"))
  assert.ok(appSrc.includes("qMode === 'workos'"))
  assert.ok(appSrc.includes('SHELL_MODE_STORAGE_KEY'))
  assert.ok(appSrc.includes("shellMode !== 'hydra'"))
  assert.ok(appSrc.includes('data-hydra-desk-backdrop="true"'))
})
