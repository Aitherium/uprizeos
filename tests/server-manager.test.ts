import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ServerManagerWindow } from '@/components/uprize/server-manager-window'
import { ServerOobeModal } from '@/components/uprize/server-oobe-modal'
import {
  UprizeBasicWindowHost,
  type BasicOsWindow,
  type BasicWindowHostProps,
} from '@/components/uprize/uprize-basic-windows'
import { UPRIZE_BASIC_APPS, UPRIZE_DEFAULT_ROLODEX } from '@/components/uprize/uprize-basics'
import { parseShellCommand } from '@/components/uprize/voice-command-engine'
import {
  buildSplitHorizonCaddyfilePreview,
  computeServerPlanPreview,
  FEATURED_SERVER_BRICKS,
  getServerDefaultGpo,
  getServerManagerStaticCatalog,
  getServerStaticBricks,
  getServerStaticPatchStatus,
  normalizeServerBricksResponse,
  SERVER_STATIC_PREVIEW_BANNER,
} from '@/components/uprize/static-client-fallback'
import {
  applyServerOobe,
  applyServerPatch,
  createServerJoinCode,
  deployServerPlan,
  exportServerPatchAwpack,
  getServerBricks,
  getServerCatalog,
  getServerPatchStatus,
  planServerDeployment,
  rollbackServerPatch,
  setServerExposure,
  updateServerGpo,
  verifyServerPatch,
} from '@/components/uprize/platform-bridge'
import { describeOsTier } from '@/lib/context-envelope'
import { OS_TIER_LADDER, UPRIZE_OS_APP_REGISTRY } from '@/components/os/app-registry'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('Voice Server Copilot intents parse deterministically and ALWAYS enforce dryRunOnly=true', () => {
  // 1. Open Server Manager / Server Roles
  for (const phrase of ['open server manager', 'show server roles', 'add roles and features']) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot', `Expected server_copilot for "${phrase}"`)
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'open_server_manager')
      assert.equal(intent.tab, 'roles')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  // 2. Deploy 4 Company Blueprints — MUST open dry-run preview, NEVER auto-apply
  const blueprintCases: Array<[string, string]> = [
    ['deploy small business in a box', 'smb-in-a-box'],
    ['deploy engineering agency', 'engineering-agency'],
    ['deploy engineering & agency', 'engineering-agency'],
    ['deploy creative studio', 'creative-studio'],
    ['deploy it compliance core', 'it-compliance-core'],
    ['deploy it and compliance core', 'it-compliance-core'],
  ]
  for (const [phrase, expectedId] of blueprintCases) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot', `Expected server_copilot for "${phrase}"`)
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'plan_blueprint')
      assert.equal(intent.blueprintId, expectedId)
      assert.equal(intent.tab, 'blueprints')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  // 3. Per-app Exposure voice commands — MUST open Ingress dry-run diff, NEVER auto-apply
  const expPublic = parseShellCommand('expose crm publicly')
  assert.equal(expPublic.kind, 'server_copilot')
  if (expPublic.kind === 'server_copilot') {
    assert.equal(expPublic.action, 'plan_exposure')
    assert.equal(expPublic.itemId, 'crm-salescompel')
    assert.equal(expPublic.exposureMode, 'public-acme')
    assert.equal(expPublic.tab, 'ingress')
    assert.equal(expPublic.dryRunOnly, true)
  }

  const expTunnel = parseShellCommand('expose signxline via tunnel')
  assert.equal(expTunnel.kind, 'server_copilot')
  if (expTunnel.kind === 'server_copilot') {
    assert.equal(expTunnel.action, 'plan_exposure')
    assert.equal(expTunnel.itemId, 'esign-signxline')
    assert.equal(expTunnel.exposureMode, 'public-tunnel')
    assert.equal(expTunnel.dryRunOnly, true)
  }

  const expPrivate = parseShellCommand('make crm private')
  assert.equal(expPrivate.kind, 'server_copilot')
  if (expPrivate.kind === 'server_copilot') {
    assert.equal(expPrivate.action, 'plan_exposure')
    assert.equal(expPrivate.itemId, 'crm-salescompel')
    assert.equal(expPrivate.exposureMode, 'private')
    assert.equal(expPrivate.dryRunOnly, true)
  }

  // 4. Workstation Join Code
  for (const phrase of ['generate workstation join code', 'join a workstation']) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot')
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'open_join_code')
      assert.equal(intent.tab, 'domain')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  // 5. Server First-Boot OOBE
  for (const phrase of ['open server setup', 'run server oobe']) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot')
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'open_oobe')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  // 6. awpatch Cryptographic Patch Manager voice intents — NEVER auto-mutate!
  for (const phrase of ['check patch status', 'open patch manager', 'show awpatch']) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot', `Expected server_copilot for "${phrase}"`)
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'patch_status')
      assert.equal(intent.tab, 'patches')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  for (const phrase of ['verify security patches', 'verify awpatch']) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot', `Expected server_copilot for "${phrase}"`)
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'patch_verify')
      assert.equal(intent.tab, 'patches')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  for (const phrase of ['rollback last patch', 'rollback awpatch']) {
    const intent = parseShellCommand(phrase)
    assert.equal(intent.kind, 'server_copilot', `Expected server_copilot for "${phrase}"`)
    if (intent.kind === 'server_copilot') {
      assert.equal(intent.action, 'patch_rollback_preview')
      assert.equal(intent.tab, 'patches')
      assert.equal(intent.dryRunOnly, true)
    }
  }

  const expPatches = parseShellCommand('expose patches publicly')
  assert.equal(expPatches.kind, 'server_copilot')
  if (expPatches.kind === 'server_copilot') {
    assert.equal(expPatches.action, 'plan_exposure')
    assert.equal(expPatches.itemId, 'patch-awpatch')
    assert.equal(expPatches.exposureMode, 'public-acme')
    assert.equal(expPatches.dryRunOnly, true)
  }
})

test('getServerManagerStaticCatalog defines 9 Core Roles (incl. patch-awpatch), 11 Solutions, 4 Blueprints & full aw* brick stack', () => {
  const cat = getServerManagerStaticCatalog('acme', 'acme.internal')
  assert.equal(cat.mode, 'static_preview')
  assert.equal(cat.org, 'acme')
  assert.equal(cat.internal_domain, 'acme.internal')

  assert.deepEqual(
    cat.core_roles.map((r) => r.id),
    [
      'zeroauthy-dc',
      'ingress-caddy',
      'storage-strata',
      'mail-smtp',
      'ai-local-engine',
      'backup-recover',
      'workstation-fleet',
      'soc-microsec',
      'patch-awpatch',
    ],
  )
  assert.deepEqual(
    cat.solutions.map((s) => s.id),
    [
      'crm-salescompel',
      'issues-gidora',
      'esign-signxline',
      'wiki-sophidora',
      'itsm-servidora',
      'hr-serenehr',
      'chat-whisperwell',
      'support-greetwell',
      'obs-datawell',
      'community-discourse',
      'office-aitherone',
      'forms-formbridge',
      'company-brain',
      'smb-field-kit',
      'taxdesk',
    ],
  )
  assert.deepEqual(
    cat.blueprints.map((b) => b.id),
    ['smb-in-a-box', 'engineering-agency', 'creative-studio', 'it-compliance-core'],
  )

  // Fail-open free core (8 roles incl. patch-awpatch) vs fail-closed commercial add-on (1 role)
  const coreRolesFree = cat.core_roles.filter((r) => r.license === 'core')
  assert.equal(coreRolesFree.length, 8)
  assert.ok(coreRolesFree.every((r) => r.entitled === true))

  const awpatchRole = cat.core_roles.find((r) => r.id === 'patch-awpatch')
  assert.ok(awpatchRole, 'Missing patch-awpatch Core Server Role #9')
  assert.equal(awpatchRole.license, 'core')
  assert.equal(awpatchRole.entitled, true)
  assert.equal(awpatchRole.subdomain, 'patches')
  assert.equal(awpatchRole.port, 8240)
  for (const brick of ['awpatch', 'awseal', 'awdit', 'awshare', 'awrise', 'awdecide', 'awpack', 'awlert']) {
    assert.ok(awpatchRole.aw_bricks.includes(brick), `patch-awpatch missing brick ${brick}`)
  }

  // patch-awpatch included in smb-in-a-box and it-compliance-core blueprints
  const smbBp = cat.blueprints.find((b) => b.id === 'smb-in-a-box')
  const itBp = cat.blueprints.find((b) => b.id === 'it-compliance-core')
  assert.ok(smbBp?.roles.includes('patch-awpatch'), 'smb-in-a-box missing patch-awpatch')
  assert.ok(itBp?.roles.includes('patch-awpatch'), 'it-compliance-core missing patch-awpatch')

  const microsec = cat.core_roles.find((r) => r.id === 'soc-microsec')
  assert.equal(microsec?.license, 'addon:microsec')
  assert.equal(microsec?.entitled, false)
  assert.ok(microsec?.aw_bricks.includes('awpatch'))

  // Full aw* brick stack coverage across all roles & solutions
  const staticBricks = getServerStaticBricks(cat)
  const brickList = Array.isArray(staticBricks.bricks) ? staticBricks.bricks : []
  const brickNames = new Set(brickList.map((b) => b.name))
  for (const expected of [
    ...FEATURED_SERVER_BRICKS,
    'awpack',
    'awshare',
    'awclassify',
    'awport',
    'awnode',
    'awpermit',
    'awtoll',
    'awnboard',
    'awscope',
    'awdesk',
    'awdecide',
    'awbrain',
    'awm',
    'awresearch',
    'awrelay',
    'awdiscourse',
    'awtax',
  ]) {
    assert.ok(brickNames.has(expected), `Catalog aw* brick stack missing ${expected}`)
  }

  // Live brick normalization handles dict responses cleanly
  const normalizedLive = normalizeServerBricksResponse(
    {
      ok: true,
      mode: 'live',
      bricks: {
        awpatch: { installed: true, binary_path: '/home/wzns/.local/bin/awpatch' },
        awseal: { installed: true, binary_path: '/home/wzns/.local/bin/awseal' },
      },
    },
    cat,
  )
  assert.equal(normalizedLive.isLive, true)
  assert.equal(normalizedLive.entries.find((b) => b.name === 'awpatch')?.installed, true)

  // Default GPO carries awpatch_mode & awpatch_signer_pubkey
  const defaultGpo = getServerDefaultGpo('acme')
  assert.equal(defaultGpo.awpatch_mode, 'enforce')
  assert.equal(typeof defaultGpo.awpatch_signer_pubkey, 'string')

  // Static patch status fallback is honest (never fakes awseal_verified=true when offline)
  const staticPatch = getServerStaticPatchStatus('acme')
  assert.equal(staticPatch.available, false)
  assert.equal(staticPatch.local_policy?.awseal_verified, false)
})

test('computeServerPlanPreview resolves requires_roles closure, isolates unlicensed addons, and renders split-horizon Caddyfile', () => {
  // 1. Small Business in a Box — 100% Free Core
  const smbPlan = computeServerPlanPreview({
    org: 'acme',
    internal_domain: 'acme.internal',
    blueprint_id: 'smb-in-a-box',
    items: [],
    engine: 'auto',
  })
  assert.equal(smbPlan.ok, true)
  assert.equal(smbPlan.blocked_addons.length, 0)
  for (const r of ['zeroauthy-dc', 'ingress-caddy', 'backup-recover', 'workstation-fleet', 'patch-awpatch']) {
    assert.ok(smbPlan.resolved_roles.includes(r), `Missing role ${r}`)
  }
  for (const s of ['crm-salescompel', 'issues-gidora', 'esign-signxline']) {
    assert.ok(smbPlan.resolved_solutions.includes(s), `Missing solution ${s}`)
  }
  assert.ok(smbPlan.caddyfile_preview.includes('auth.acme.internal'))
  assert.ok(smbPlan.caddyfile_preview.includes('patches.acme.internal'))
  assert.ok(smbPlan.caddyfile_preview.includes('crm.acme.internal'))
  assert.ok(smbPlan.caddyfile_preview.includes('issues.acme.internal'))
  assert.ok(smbPlan.caddyfile_preview.includes('sign.acme.internal'))
  assert.ok(smbPlan.caddyfile_preview.includes('tls internal'))
  assert.ok(smbPlan.aw_bricks_activated.includes('awdit'))
  assert.ok(smbPlan.aw_bricks_activated.includes('awseal'))
  assert.ok(smbPlan.aw_bricks_activated.includes('awsettings'))
  assert.ok(smbPlan.aw_bricks_activated.includes('awpatch'))

  // 2. Creative Studio without commercial license: core items deploy freely, addon:office blocked cleanly
  const studioUnlicensed = computeServerPlanPreview({
    org: 'acme',
    internal_domain: 'acme.internal',
    blueprint_id: 'creative-studio',
    items: [],
  })
  assert.ok(studioUnlicensed.resolved_solutions.includes('crm-salescompel'))
  assert.ok(studioUnlicensed.resolved_solutions.includes('esign-signxline'))
  assert.equal(studioUnlicensed.resolved_solutions.includes('office-aitherone'), false)
  assert.equal(studioUnlicensed.blocked_addons.length, 1)
  assert.equal(studioUnlicensed.blocked_addons[0].license, 'addon:office')

  // 3. Creative Studio WITH addon:office entitled: deploys cleanly with 0 blocked addons
  const entitledCat = getServerManagerStaticCatalog('acme', 'acme.internal', 'acme.com', ['addon:office'])
  const studioLicensed = computeServerPlanPreview(
    { org: 'acme', internal_domain: 'acme.internal', public_domain: 'acme.com', blueprint_id: 'creative-studio', items: [] },
    entitledCat,
  )
  assert.equal(studioLicensed.blocked_addons.length, 0)
  assert.ok(studioLicensed.resolved_solutions.includes('office-aitherone'))
  assert.ok(studioLicensed.resolved_roles.includes('storage-strata'))

  // 4. Transitive requires_roles closure for a single solution
  const singleSolPlan = computeServerPlanPreview({
    org: 'acme',
    internal_domain: 'acme.internal',
    items: ['esign-signxline'],
  })
  assert.deepEqual(singleSolPlan.resolved_solutions, ['esign-signxline'])
  assert.ok(singleSolPlan.resolved_roles.includes('zeroauthy-dc'))
  assert.ok(singleSolPlan.resolved_roles.includes('ingress-caddy'))

  // 5. Split-horizon Caddyfile renders private vs public-acme vs public-tunnel
  const caddy = buildSplitHorizonCaddyfilePreview({
    org: 'acme',
    internalDomain: 'acme.internal',
    publicDomain: 'acme.com',
    entries: [
      { item_id: 'crm-salescompel', subdomain: 'crm', port: 8080, mode: 'public-acme' },
      { item_id: 'esign-signxline', subdomain: 'sign', port: 8444, scheme: 'https', mode: 'public-tunnel' },
    ],
  })
  assert.ok(caddy.includes('crm.acme.internal'))
  assert.ok(caddy.includes('crm.acme.com'))
  assert.ok(caddy.includes('sign.acme.com'))
  assert.ok(caddy.includes('X-Uprize-Origin "aithertunnel"'))
})

test('ServerManagerWindow renders all 6 tabs (incl. Patches awpatch), aw* Brick Stack, GPO signer pin & Dry-Run Drawers with zero STANDBY text', () => {
  // Roles tab
  const rolesHtml = renderToStaticMarkup(React.createElement(ServerManagerWindow, { initialTab: 'roles' }))
  assert.ok(rolesHtml.includes('data-server-manager="true"'))
  assert.ok(rolesHtml.includes(SERVER_STATIC_PREVIEW_BANNER))
  assert.ok(rolesHtml.includes('ZeroAuthy DC · Apache-2.0'))
  assert.ok(rolesHtml.includes('Domain &amp; Identity Controller'))
  assert.ok(rolesHtml.includes('Patch &amp; Update Server (awpatch / WSUS)'))
  assert.ok(rolesHtml.includes('Autonomous SOC (AitherMicroSec)'))
  assert.ok(rolesHtml.includes('8 FREE CORE · 1 COMMERCIAL ADD-ON'))
  assert.ok(rolesHtml.includes('data-server-brick-strip="true"'))
  assert.ok(rolesHtml.includes('data-server-brick-pill="awpatch"'))
  assert.ok(rolesHtml.includes('data-server-tab="patches"'))
  assert.equal(/standby/i.test(rolesHtml), false)

  // Solutions tab
  const solutionsHtml = renderToStaticMarkup(React.createElement(ServerManagerWindow, { initialTab: 'solutions' }))
  for (const name of [
    'SalesCompel',
    'Gidora',
    'SignXLine',
    'Sophidora',
    'Servidora',
    'Discourse',
    'AitherOne Office',
    'FormBridge',
    'AitherNexus Brain',
    'SMB Field Kit',
    'TaxDesk',
  ]) {
    assert.ok(solutionsHtml.includes(name), `Missing business solution: ${name}`)
  }
  assert.equal(/standby/i.test(solutionsHtml), false)

  // Blueprints tab + pre-loaded Dry-Run Plan Drawer
  const bpDrawerHtml = renderToStaticMarkup(
    React.createElement(ServerManagerWindow, {
      initialTab: 'blueprints',
      initialDryRunBlueprintId: 'creative-studio',
    }),
  )
  for (const bp of [
    'Small Business in a Box',
    'Engineering &amp; Agency',
    'Creative Studio',
    'IT &amp; Compliance Core',
  ]) {
    assert.ok(bpDrawerHtml.includes(bp), `Missing blueprint: ${bp}`)
  }
  assert.ok(bpDrawerHtml.includes('data-server-dry-run-drawer="true"'))
  assert.ok(bpDrawerHtml.includes('DRY-RUN PREVIEW'))
  assert.ok(bpDrawerHtml.includes('data-server-blocked-addons="true"'))
  assert.ok(bpDrawerHtml.includes('addon:office'))
  assert.ok(bpDrawerHtml.includes('Connect :47940 to Apply'))
  assert.equal(/standby/i.test(bpDrawerHtml), false)

  // Domain & Workstations tab (Join Code + QR + GPO)
  const domainHtml = renderToStaticMarkup(React.createElement(ServerManagerWindow, { initialTab: 'domain' }))
  assert.ok(domainHtml.includes('1-Code Workstation Domain Join'))
  assert.ok(domainHtml.includes('UPRIZE-ACME-XXXX-XXXX'))
  assert.ok(domainHtml.includes('data-server-gpo-panel="true"'))
  assert.ok(domainHtml.includes('trust_org_ca'))
  assert.ok(domainHtml.includes('require_awdit'))
  assert.ok(domainHtml.includes('allow_cloud_byok'))
  assert.ok(domainHtml.includes('ai_routing_mode'))
  assert.ok(domainHtml.includes('pinned_apps'))
  assert.ok(domainHtml.includes('data-server-gpo-awpatch="true"'))
  assert.ok(domainHtml.includes('awpatch_mode'))
  assert.ok(domainHtml.includes('awpatch_signer_pubkey'))
  assert.equal(/standby/i.test(domainHtml), false)

  // Ingress & Caddy tab + pre-loaded Exposure Diff Drawer
  const ingressHtml = renderToStaticMarkup(
    React.createElement(ServerManagerWindow, {
      initialTab: 'ingress',
      initialDryRunExposure: { itemId: 'crm-salescompel', mode: 'public-acme' },
    }),
  )
  assert.ok(ingressHtml.includes('data-server-caddyfile-preview="true"'))
  assert.ok(ingressHtml.includes('auth.acme.internal'))
  assert.ok(ingressHtml.includes('patches.acme.internal'))
  assert.ok(ingressHtml.includes('crm.acme.internal'))
  assert.ok(ingressHtml.includes('data-server-dry-run-drawer="true"'))
  assert.ok(ingressHtml.includes('Exposure Change · SalesCompel'))
  assert.equal(/standby/i.test(ingressHtml), false)

  // Patches (awpatch) tab — honest static preview (UNVERIFIED when offline)
  const patchesStaticHtml = renderToStaticMarkup(
    React.createElement(ServerManagerWindow, { initialTab: 'patches' }),
  )
  assert.ok(patchesStaticHtml.includes('data-server-panel="patches"'))
  assert.ok(patchesStaticHtml.includes('data-server-patches-header="true"'))
  assert.ok(patchesStaticHtml.includes('data-server-awseal-badge="unverified"'))
  assert.ok(patchesStaticHtml.includes('data-server-brick-strip="true"'))
  assert.ok(patchesStaticHtml.includes('data-server-patch-verify-card="true"'))
  assert.ok(patchesStaticHtml.includes('data-server-patch-apply-card="true"'))
  assert.ok(patchesStaticHtml.includes('data-server-patch-export-card="true"'))
  assert.ok(patchesStaticHtml.includes('data-server-patch-snapshots="true"'))
  assert.ok(patchesStaticHtml.includes(SERVER_STATIC_PREVIEW_BANNER))
  assert.equal(/standby/i.test(patchesStaticHtml), false)

  // Patches (awpatch) tab — verified live status + Rollback Snapshots + Dry-Run Rollback Drawer
  const verifiedStatus = {
    ok: true,
    available: true,
    mode: 'enforce' as const,
    threat_feed_url: 'http://127.0.0.1:8240',
    local_policy: {
      awseal_present: true,
      awseal_verified: true,
      bundle_id: 'mpb-20261216T142547Z-32f193e3',
      mode: 'enforce' as const,
      policy_dir: '/etc/aither/microsec-rules',
      rules_count: 30,
      signer_public_key_hex: '3249be9b8c7f7ad43a93494adf804377682f2c21d0d14f0008724c4d98680626',
      tree_digest: 'ea9feae31686954533cdef3cd8d7aee206f00e1f48c0ba25d32af4c3f5e6a67b',
      updated_utc: '2026-12-18T12:41:27Z',
      snapshots: [
        {
          snapshot_id: 'snap-20261218T124127Z-d1b33b3e',
          bundle_id: 'mpb-20261210T090936Z-fddf8ff6',
          created_utc: '2026-12-18T12:41:27Z',
          mode: 'enforce',
          reason: 'pre-apply:mpb-20261216T142547Z-32f193e3',
          tree_digest: 'd1b33b3e6c744bff993feb4f0614124dadcaf84de953d5d564cd8ab86c74f852',
          files: ['active_rules.json', 'manifest.json'],
        },
      ],
    },
    hosts: [],
    deployments: [],
  }
  const patchesLiveHtml = renderToStaticMarkup(
    React.createElement(ServerManagerWindow, {
      initialTab: 'patches',
      initialPatchStatus: verifiedStatus,
      initialDryRunPatch: {
        kind: 'patch_rollback',
        snapshotId: 'snap-20261218T124127Z-d1b33b3e',
      },
    }),
  )
  assert.ok(patchesLiveHtml.includes('data-server-awseal-badge="verified"'))
  assert.ok(patchesLiveHtml.includes('mpb-20261216T142547Z-32f193e3'))
  assert.ok(patchesLiveHtml.includes('snap-20261218T124127Z-d1b33b3e'))
  assert.ok(patchesLiveHtml.includes('data-server-dry-run-kind="patch_rollback"'))
  assert.ok(patchesLiveHtml.includes('Atomic Rollback · snap-20261218T124127Z-d1b33b3e'))
  assert.equal(/standby/i.test(patchesLiveHtml), false)
})

test('ServerOobeModal renders all 4 first-boot steps cleanly with Sovereign Offline default', () => {
  for (const step of [1, 2, 3, 4] as const) {
    const html = renderToStaticMarkup(
      React.createElement(ServerOobeModal, { open: true, initialStep: step, onClose: () => {} }),
    )
    assert.ok(html.includes('data-server-oobe-modal="true"'))
    assert.ok(html.includes(`data-server-oobe-step="${step}"`))
    assert.ok(html.includes(SERVER_STATIC_PREVIEW_BANNER))
    assert.equal(/standby/i.test(html), false)
    if (step === 3) {
      assert.ok(html.includes('Small Business in a Box'))
      assert.ok(html.includes('data-server-oobe-dry-run="true"'))
    }
    if (step === 4) {
      assert.ok(html.includes('Stay 100% Sovereign Offline'))
      assert.ok(html.includes('DEFAULT'))
      assert.ok(html.includes('Optional Tier-4 FAIRIES GPU Cluster Uplink'))
    }
  }
})

test('UprizeBasicWindowHost, shell wiring, 4-tier OS copy, and bridge offline guards work cleanly', async () => {
  // 1. UprizeBasicWindowHost renders server_manager window
  const win: BasicOsWindow = {
    id: 'server_manager',
    title: 'Server Manager · UprizeOS Business Server',
    minimized: false,
    maximized: false,
    x: 40,
    y: 40,
    w: 1200,
    h: 720,
    z: 32,
  }
  const hostProps: BasicWindowHostProps = {
    windows: [win],
    focusedId: 'server_manager',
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
  assert.ok(hostHtml.includes('data-server-manager="true"'))
  assert.equal(/standby/i.test(hostHtml), false)

  // 2. Shell registration & Decision 1 tier alignment
  assert.ok(UPRIZE_BASIC_APPS.some((a) => a.id === 'basic_server_manager' && a.basicWindowId === 'server_manager'))
  assert.ok(UPRIZE_DEFAULT_ROLODEX.some((r) => r.target === 'server_manager'))
  assert.ok(UPRIZE_OS_APP_REGISTRY.some((r) => r.id === 'server_manager'))

  const tier3 = describeOsTier('uprizeos')
  const tier4 = describeOsTier('fairies')
  assert.equal(tier3.tier, 3)
  assert.ok(/Business/i.test(tier3.role) && /Server OS/i.test(tier3.role))
  assert.equal(tier4.tier, 4)
  assert.ok(/Supercomputer/i.test(tier4.role) && /GPU Cluster/i.test(tier4.role))

  const ladderT3 = OS_TIER_LADDER.find((t) => t.id === 'uprizeos')
  const ladderT4 = OS_TIER_LADDER.find((t) => t.id === 'fairies')
  assert.ok(ladderT3 && /Server OS/i.test(ladderT3.role))
  assert.ok(ladderT4 && /GPU Cluster/i.test(ladderT4.role))

  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  assert.ok(appSrc.includes('data-uprize-server-pill="true"'))
  assert.ok(appSrc.includes("qs.get('scene')"))
  assert.ok(appSrc.includes("case 'server_copilot':"))
  assert.ok(appSrc.includes("patch_rollback_preview"))
  assert.ok(appSrc.includes("patch_verify"))
  assert.ok(appSrc.includes('<ServerOobeModal'))

  for (const rel of [
    'src/components/uprize/server-manager-window.tsx',
    'src/components/uprize/server-oobe-modal.tsx',
  ]) {
    assert.equal(/standby/i.test(readSrc(rel)), false, `Unexpected standby text in ${rel}`)
  }

  // 3. All server bridge calls (including /api/server/patches/* & /api/server/bricks) fail cleanly with offline=true when outside loopback :47940
  const origWin = (globalThis as { window?: unknown }).window
  try {
    ;(globalThis as { window?: unknown }).window = {
      location: { hostname: 'uprize.aitherium.com', port: '' },
    }
    const results = await Promise.all([
      getServerCatalog('acme', 'acme.internal'),
      planServerDeployment({ org: 'acme', internal_domain: 'acme.internal', blueprint_id: 'smb-in-a-box' }),
      deployServerPlan({ org: 'acme', internal_domain: 'acme.internal', blueprint_id: 'smb-in-a-box', dry_run: true }),
      setServerExposure({ org: 'acme', item_id: 'crm-salescompel', mode: 'private', dry_run: true }),
      createServerJoinCode({ org: 'acme', ttl_minutes: 60, max_uses: 5, gpo_profile: 'default-workstation', include_mesh: true, label: 'Test' }),
      updateServerGpo({ org: 'acme', trust_org_ca: true, awpatch_mode: 'enforce', awpatch_signer_pubkey: '' }),
      applyServerOobe({ org_slug: 'acme', dry_run: true }),
      getServerPatchStatus(),
      verifyServerPatch({ require_red_patch_green: true }),
      applyServerPatch({ mode: 'audit', dry_run: true }),
      rollbackServerPatch({ dry_run: true }),
      exportServerPatchAwpack({ pack_id: 'awpatch.rules', version: '0.1.0', dry_run: true }),
      getServerBricks(),
    ])
    for (const r of results) {
      assert.equal(r.ok, false)
      assert.equal(r.offline, true)
    }
  } finally {
    ;(globalThis as { window?: unknown }).window = origWin
  }
})
