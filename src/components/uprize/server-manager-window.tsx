'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS SERVER MANAGER — Business & Organization Server OS Control Plane

   Windows-Server-inspired "Add Roles & Features" experience upgraded for
   modern sovereign business stacks:
     1. Core Server Roles     — 9 sovereign core/add-on roles (pure ZeroAuthy DC + awpatch)
     2. Business Solutions    — 11 suite apps (6 OccupySaaS + Discourse + add-ons)
     3. 1-Click Blueprints    — 4 turnkey company stacks with live dry-run plans
     4. Domain & Workstations — 1-Code Workstation Join, QR/CLI, inventory & GPO
     5. Ingress & Caddy       — Split-horizon *.org.internal TLS & Exposure control
     6. Patches (awpatch)     — Cryptographic WSUS: awseal Ed25519 + RED->PATCH->GREEN,
                                approval-gated rollout, atomic rollback & .awpack export

   Safety invariant: EVERY mutating Role, Solution, Blueprint, Exposure, or
   awpatch Rollout/Rollback/Export opens the Live Dry-Run Plan Drawer first and
   requires explicit confirmation before applying. Offline static preview never
   fakes live deploys or verified cryptographic signatures.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { registerGestureDismissHandler } from '../../lib/uprize-gestures'
import { OsDrilldownModal, OsSmallActionModal } from './os-drill-modals'
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  FileCheck2,
  Filter,
  Globe,
  HardDrive,
  History,
  KeyRound,
  Laptop,
  Layers,
  Loader2,
  Lock,
  Network,
  Package,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Server,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import {
  applyServerPatch,
  createServerJoinCode,
  deployServerPlan,
  exportServerPatchAwpack,
  fetchPlatformSummary,
  getServerBricks,
  getServerCatalog,
  getServerExposure,
  getServerPatchStatus,
  getServerWorkstations,
  getStaticPlatformSummary,
  isPlatformBridgeAvailable,
  launchNativeApp,
  listServerJoinCodes,
  planServerDeployment,
  revokeServerJoinCode,
  rollbackServerPatch,
  runPacksSkillsAction,
  setServerExposure,
  updateServerGpo,
  verifyServerPatch,
  type OccupySaasUnitStatus,
  type RoutingMode,
  type ServerBlueprint,
  type ServerBricksResponse,
  type ServerBusinessSolution,
  type ServerCatalogResponse,
  type ServerCoreRole,
  type ServerDeployEngine,
  type ServerDeployResponse,
  type ServerExposureEntry,
  type ServerExposureMode,
  type ServerGpoPolicy,
  type ServerJoinCode,
  type ServerPatchApplyResponse,
  type ServerPatchExportAwpackResponse,
  type ServerPatchMode,
  type ServerPatchRollbackResponse,
  type ServerPatchSnapshot,
  type ServerPatchStatusResponse,
  type ServerPatchVerifyResponse,
  type ServerPlanResponse,
  type ServerWorkstation,
} from './platform-bridge'
import {
  buildServerStaticExposureEntries,
  buildSplitHorizonCaddyfilePreview,
  computeServerPlanPreview,
  FEATURED_SERVER_BRICKS,
  getServerDefaultGpo,
  getServerManagerStaticCatalog,
  getServerStaticPatchStatus,
  normalizeOrgSlug,
  normalizeServerBricksResponse,
  SERVER_STATIC_PREVIEW_BANNER,
} from './static-client-fallback'

export type ServerManagerTab =
  | 'roles'
  | 'solutions'
  | 'blueprints'
  | 'domain'
  | 'ingress'
  | 'patches'

export interface ServerManagerLaunchCommand {
  nonce: number
  tab?: ServerManagerTab
  planBlueprintId?: string
  planItemIds?: string[]
  exposureChange?: { itemId: string; mode: ServerExposureMode }
  focusJoinCode?: boolean
  patchAction?: 'status' | 'verify' | 'rollback_dry_run'
  patchSnapshotId?: string
}

export interface ServerManagerWindowProps {
  accentHex?: string
  initialTab?: ServerManagerTab
  initialOrg?: string
  initialDryRunBlueprintId?: string
  initialDryRunExposure?: { itemId: string; mode: ServerExposureMode }
  initialPatchStatus?: ServerPatchStatusResponse | null
  initialDryRunPatch?: {
    kind: 'patch_apply' | 'patch_rollback' | 'patch_export'
    snapshotId?: string
  }
  launchCommand?: ServerManagerLaunchCommand | null
  onOpenServerOobe?: () => void
  onOpenWindow?: (
    id: 'occupysaas' | 'zeroauthy' | 'salescompel' | 'workos' | 'browser',
    url?: string,
  ) => void
  onSpawnChildWindow?: (target: {
    basicId?: 'salescompel' | 'zeroauthy' | 'server_manager' | 'terminal' | 'browser' | 'a2a_studio' | 'proton' | 'files'
    hydraTab?: 'servidora' | 'gidora' | 'datawell'
    title?: string
  }) => void
  onGenerateFromText?: (prompt: string) => void
}

interface PendingPlanDrawer {
  kind: 'deploy'
  title: string
  subtitle: string
  blueprintId?: string | null
  items: string[]
  plan: ServerPlanResponse
}

interface PendingExposureDrawer {
  kind: 'exposure'
  itemId: string
  itemName: string
  subdomain: string
  previousMode: ServerExposureMode
  nextMode: ServerExposureMode
  caddyfileBefore: string
  caddyfileAfter: string
  diffSummary: string
}

interface PendingPatchApplyDrawer {
  kind: 'patch_apply'
  mode: ServerPatchMode
  targets: string
  bundle: string
  includeProd: boolean
  prodApproved: boolean
  approvalCardId: string
  preview: ServerPatchApplyResponse
}

interface PendingPatchRollbackDrawer {
  kind: 'patch_rollback'
  snapshotId: string
  snapshot?: ServerPatchSnapshot | null
  preview: ServerPatchRollbackResponse
}

interface PendingPatchExportDrawer {
  kind: 'patch_export'
  packId: string
  version: string
  source: string
  preview: ServerPatchExportAwpackResponse
}

type DryRunDrawerState =
  | PendingPlanDrawer
  | PendingExposureDrawer
  | PendingPatchApplyDrawer
  | PendingPatchRollbackDrawer
  | PendingPatchExportDrawer
  | null

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

function isValidEd25519Hex(val: string): boolean {
  const s = val.trim()
  return /^[0-9a-fA-F]{64}$/.test(s)
}

const EXPOSURE_META: Record<
  ServerExposureMode,
  { label: string; shortLabel: string; badgeClass: string; tlsNote: string }
> = {
  private: {
    label: 'Private LAN/Mesh',
    shortLabel: 'Private',
    badgeClass: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200',
    tlsNote: 'Org Internal CA (tls internal) — LAN & AitherMesh Tailnet only',
  },
  'public-acme': {
    label: 'Public ACME',
    shortLabel: 'Public ACME',
    badgeClass: 'border-amber-400/40 bg-amber-500/12 text-amber-200',
    tlsNote: "Direct Caddy ACME Let's Encrypt HTTPS on org public domain",
  },
  'public-tunnel': {
    label: 'Public Tunnel',
    shortLabel: 'Public Tunnel',
    badgeClass: 'border-sky-400/40 bg-sky-500/12 text-sky-200',
    tlsNote: 'Zero-port-forward AitherTunnel / Cloudflare Tunnel edge HTTPS',
  },
}

const SERVER_SMB_FIELD_KITS: ReadonlyArray<{
  id: 'smb-ops-desk' | 'smb-lead-response' | 'smb-order-intake' | 'smb-invoicing' | 'smb-customer-followup'
  label: string
  hint: string
}> = [
  { id: 'smb-ops-desk', label: 'SMB Ops Desk', hint: 'Operations triage & brief' },
  { id: 'smb-lead-response', label: 'SMB Lead Response', hint: 'CRM lead qualification' },
  { id: 'smb-order-intake', label: 'SMB Order Intake', hint: 'Structured order parsing' },
  { id: 'smb-invoicing', label: 'SMB Invoicing', hint: 'Quotes, seals & billing' },
  { id: 'smb-customer-followup', label: 'SMB Follow-Up', hint: 'Support & retention cadence' },
]

const GPO_APP_CHOICES: readonly { id: string; label: string }[] = [
  { id: 'crm-salescompel', label: 'SalesCompel CRM' },
  { id: 'issues-gidora', label: 'Gidora Issues' },
  { id: 'esign-signxline', label: 'SignXLine eSign' },
  { id: 'wiki-sophidora', label: 'Sophidora Wiki' },
  { id: 'itsm-servidora', label: 'Servidora ITSM' },
  { id: 'community-discourse', label: 'Discourse Forum' },
  { id: 'zeroauthy-dc', label: 'ZeroAuthy SSO' },
  { id: 'server_manager', label: 'Server Manager' },
]

/** Deterministic visual SVG data-block matrix representing a Join Code payload. */
function JoinCodeQrMatrix({ payload }: { payload: string }) {
  const size = 15
  const cells = useMemo(() => {
    const grid: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const border = r === 0 || r === 4 || c === 0 || c === 4
          const center = r === 2 && c === 2
          grid[r0 + r][c0 + c] = border || center
        }
      }
    }
    drawFinder(0, 0)
    drawFinder(0, size - 5)
    drawFinder(size - 5, 0)
    let h = 0x811c9dc5
    for (let i = 0; i < payload.length; i++) {
      h ^= payload.charCodeAt(i)
      h = Math.imul(h, 0x01000193) >>> 0
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5)
        if (inFinder) continue
        h ^= (r * 31 + c * 17 + payload.charCodeAt((r * size + c) % Math.max(1, payload.length))) & 0xff
        h = Math.imul(h, 0x01000193) >>> 0
        grid[r][c] = (h & 3) !== 0
      }
    }
    return grid
  }, [payload])

  return (
    <svg
      viewBox={`0 0 ${size * 8} ${size * 8}`}
      aria-label={`Join code QR matrix for ${payload}`}
      className="h-28 w-28 shrink-0 rounded-xl border border-sky-400/30 bg-white p-1.5"
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}_${c}`}
              x={c * 8 + 0.5}
              y={r * 8 + 0.5}
              width={7}
              height={7}
              rx={1}
              fill="#060911"
            />
          ) : null,
        ),
      )}
    </svg>
  )
}

function normalizeServerExposureMode(raw?: string): ServerExposureMode {
  if (raw === 'public-acme' || raw === 'public-tunnel') return raw
  return 'private'
}

function truncateHex(hex?: string | null, head = 12, tail = 8): string {
  const clean = String(hex || '').trim()
  if (!clean) return '—'
  if (clean.length <= head + tail + 3) return clean
  return `${clean.slice(0, head)}…${clean.slice(-tail)}`
}

export function ServerManagerWindow({
  accentHex = '#38BDF8',
  initialTab = 'roles',
  initialOrg = 'acme',
  initialDryRunBlueprintId,
  initialDryRunExposure,
  initialPatchStatus = null,
  initialDryRunPatch,
  launchCommand,
  onOpenServerOobe,
  onOpenWindow,
  onSpawnChildWindow,
  onGenerateFromText,
}: ServerManagerWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const [org, setOrg] = useState(() => normalizeOrgSlug(initialOrg))
  const [internalDomain, setInternalDomain] = useState(() => `${normalizeOrgSlug(initialOrg)}.internal`)
  const [publicDomain, setPublicDomain] = useState('')
  const [tab, setTab] = useState<ServerManagerTab>(initialTab)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)

  const [liveCatalog, setLiveCatalog] = useState<ServerCatalogResponse | null>(null)
  const [bridgeOffline, setBridgeOffline] = useState(!bridgeAvailable)
  const [exposureOverrides, setExposureOverrides] = useState<Record<string, ServerExposureMode>>({})
  const [liveExposureEntries, setLiveExposureEntries] = useState<ServerExposureEntry[] | null>(null)
  const [liveCaddyfile, setLiveCaddyfile] = useState<string | null>(null)

  // Live aw* Brick Stack health & filter state
  const [liveBricks, setLiveBricks] = useState<ServerBricksResponse | null>(null)
  const [selectedBrick, setSelectedBrick] = useState<string | null>(null)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [platformUnits, setPlatformUnits] = useState<OccupySaasUnitStatus[]>(
    () => getStaticPlatformSummary().occupysaas_units || [],
  )
  const [platformUnitsLive, setPlatformUnitsLive] = useState(false)
  const [showAllBricks, setShowAllBricks] = useState(false)
  const [roleDrill, setRoleDrill] = useState<
    | { kind: 'sovereign'; id: string; name: string; summary: string; bricks: string[]; plane2: boolean }
    | { kind: 'core'; role: ServerCoreRole }
    | null
  >(null)
  const [roleSmallModal, setRoleSmallModal] = useState<'add_note' | 'edit_domain' | null>(null)
  const [roleNoteDraft, setRoleNoteDraft] = useState('')
  const [roleDomainDraft, setRoleDomainDraft] = useState('')
  const [roleModalError, setRoleModalError] = useState<string | null>(null)
  const [roleNotes, setRoleNotes] = useState<Record<string, Array<{ id: string; text: string }>>>({})

  // Patches (awpatch / WSUS) state
  const [livePatchStatus, setLivePatchStatus] = useState<ServerPatchStatusResponse | null>(
    initialPatchStatus,
  )
  const [patchVerifySource, setPatchVerifySource] = useState('')
  const [patchVerifyExpectKey, setPatchVerifyExpectKey] = useState('')
  const [patchRequireRpg, setPatchRequireRpg] = useState(true)
  const [patchVerifyResult, setPatchVerifyResult] = useState<ServerPatchVerifyResponse | null>(null)
  const [patchApplyMode, setPatchApplyMode] = useState<ServerPatchMode>('audit')
  const [patchApplyTargets, setPatchApplyTargets] = useState('local')
  const [patchApplyBundle, setPatchApplyBundle] = useState('')
  const [patchIncludeProd, setPatchIncludeProd] = useState(false)
  const [patchProdApproved, setPatchProdApproved] = useState(false)
  const [patchApprovalCardId, setPatchApprovalCardId] = useState('')
  const [patchExportPackId, setPatchExportPackId] = useState('awpatch.rules')
  const [patchExportVersion, setPatchExportVersion] = useState('0.1.0')
  const [patchExportSource, setPatchExportSource] = useState('')
  const [lastPatchReceipt, setLastPatchReceipt] = useState<{
    kind: 'apply' | 'rollback' | 'export'
    summary: string
    auditEventId?: string
  } | null>(null)

  // Domain & Workstations state
  const [joinCodes, setJoinCodes] = useState<ServerJoinCode[]>([])
  const [latestJoinCode, setLatestJoinCode] = useState<ServerJoinCode | null>(null)
  const [workstations, setWorkstations] = useState<ServerWorkstation[]>([])
  const [gpo, setGpo] = useState<ServerGpoPolicy>(() => getServerDefaultGpo(initialOrg))
  const [joinLabel, setJoinLabel] = useState('Engineering Laptop Wave')
  const [joinTtl, setJoinTtl] = useState(60)
  const [joinMaxUses, setJoinMaxUses] = useState(5)
  const [joinProfile, setJoinProfile] = useState('default-workstation')
  const [joinIncludeMesh, setJoinIncludeMesh] = useState(true)

  // Dry-Run Plan Drawer state
  const [deployEngine, setDeployEngine] = useState<ServerDeployEngine>('auto')
  const [startServices, setStartServices] = useState(true)
  const [enableOidc, setEnableOidc] = useState(true)
  const [enableIngress, setEnableIngress] = useState(true)
  const [lastDeployReceipt, setLastDeployReceipt] = useState<ServerDeployResponse | null>(null)

  const staticCatalog = useMemo(
    () => getServerManagerStaticCatalog(org, internalDomain, publicDomain),
    [org, internalDomain, publicDomain],
  )
  const catalog = liveCatalog || staticCatalog

  const patchStatus = useMemo<ServerPatchStatusResponse>(
    () => livePatchStatus || getServerStaticPatchStatus(org),
    [livePatchStatus, org],
  )
  const localPolicy = patchStatus.local_policy
  const patchSnapshots = useMemo<ServerPatchSnapshot[]>(() => {
    const raw =
      localPolicy?.snapshots && localPolicy.snapshots.length > 0
        ? localPolicy.snapshots
        : patchStatus.snapshots || []
    return [...raw].sort((a, b) => String(b.created_utc || '').localeCompare(String(a.created_utc || '')))
  }, [localPolicy, patchStatus.snapshots])

  const activeSignerKey =
    localPolicy?.signer_public_key_hex || patchStatus.signer_public_key_hex || ''
  const prodGateBlocked =
    patchIncludeProd && (!patchProdApproved || !patchApprovalCardId.trim())

  const { entries: brickEntries, isLive: bricksLive } = useMemo(
    () => normalizeServerBricksResponse(liveBricks, catalog),
    [liveBricks, catalog],
  )
  const visibleBricks = useMemo(
    () =>
      showAllBricks
        ? brickEntries
        : brickEntries.filter(
            (b) => FEATURED_SERVER_BRICKS.includes(b.name) || b.name === selectedBrick,
          ),
    [brickEntries, selectedBrick, showAllBricks],
  )
  const filteredCoreRoles = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    return catalog.core_roles.filter((r) => {
      if (selectedBrick && !(r.aw_bricks || []).includes(selectedBrick)) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        (r.aw_bricks || []).some((b) => b.toLowerCase().includes(q))
      )
    })
  }, [catalog.core_roles, catalogSearch, selectedBrick])
  const filteredSolutions = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    return catalog.solutions.filter((s) => {
      if (selectedBrick && !(s.aw_bricks || []).includes(selectedBrick)) return false
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.replaces.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q)
      )
    })
  }, [catalog.solutions, catalogSearch, selectedBrick])
  const coreFreeCount = useMemo(
    () => catalog.core_roles.filter((r) => r.license === 'core').length,
    [catalog.core_roles],
  )
  const coreAddonCount = catalog.core_roles.length - coreFreeCount

  const exposureEntries = useMemo<ServerExposureEntry[]>(() => {
    if (liveExposureEntries && liveExposureEntries.length > 0) {
      return liveExposureEntries.map((e) => {
        const override = exposureOverrides[e.item_id]
        if (!override || override === e.mode) return e
        return {
          ...e,
          mode: override,
          tls_label: EXPOSURE_META[override].tlsNote,
          public_url:
            override === 'private'
              ? null
              : `https://${e.subdomain}.${publicDomain || `${org}.example.com`}`,
        }
      })
    }
    return buildServerStaticExposureEntries(catalog, exposureOverrides)
  }, [catalog, exposureOverrides, liveExposureEntries, org, publicDomain])

  const renderedCaddyfile = useMemo(() => {
    if (liveCaddyfile && Object.keys(exposureOverrides).length === 0) return liveCaddyfile
    return buildSplitHorizonCaddyfilePreview({
      org: catalog.org,
      internalDomain,
      publicDomain,
      entries: exposureEntries.map((e) => ({
        item_id: e.item_id,
        subdomain: e.subdomain,
        port: e.port,
        scheme: e.scheme,
        mode: e.mode,
      })),
    })
  }, [catalog.org, exposureEntries, exposureOverrides, internalDomain, liveCaddyfile, publicDomain])

  // Support SSR/initial dry-run drawer pre-loading for tests & voice launches
  const [drawer, setDrawer] = useState<DryRunDrawerState>(() => {
    if (initialDryRunBlueprintId) {
      const cat = getServerManagerStaticCatalog(initialOrg)
      const bp = cat.blueprints.find((b) => b.id === initialDryRunBlueprintId)
      if (bp) {
        const plan = computeServerPlanPreview(
          {
            org: cat.org,
            internal_domain: cat.internal_domain,
            public_domain: cat.public_domain,
            blueprint_id: bp.id,
            items: [...bp.roles, ...bp.solutions],
            engine: 'auto',
          },
          cat,
        )
        return {
          kind: 'deploy',
          title: `Blueprint Dry-Run · ${bp.label}`,
          subtitle:
            bp.footprint ||
            `${bp.min_vcpu} vCPU / ${Math.max(4, Math.ceil((bp.total_ram_mb || 4096) / 1024))} GiB RAM`,
          blueprintId: bp.id,
          items: [...bp.roles, ...bp.solutions],
          plan,
        }
      }
    }
    if (initialDryRunExposure) {
      const cat = getServerManagerStaticCatalog(initialOrg)
      const entries = buildServerStaticExposureEntries(cat)
      const target =
        entries.find((e) => e.item_id === initialDryRunExposure.itemId) || entries[0]
      if (target) {
        const nextMode = initialDryRunExposure.mode
        const before = buildSplitHorizonCaddyfilePreview({
          org: cat.org,
          internalDomain: cat.internal_domain,
          publicDomain: cat.public_domain,
          entries: [target],
        })
        const after = buildSplitHorizonCaddyfilePreview({
          org: cat.org,
          internalDomain: cat.internal_domain,
          publicDomain: cat.public_domain,
          entries: [{ ...target, mode: nextMode }],
        })
        return {
          kind: 'exposure',
          itemId: target.item_id,
          itemName: target.name,
          subdomain: target.subdomain,
          previousMode: target.mode,
          nextMode,
          caddyfileBefore: before,
          caddyfileAfter: after,
          diffSummary: `${target.name} (${target.subdomain}.${cat.internal_domain}): ${target.mode} → ${nextMode}`,
        }
      }
    }
    if (initialDryRunPatch) {
      const baseStatus = initialPatchStatus || getServerStaticPatchStatus(initialOrg)
      const snaps = baseStatus.local_policy?.snapshots || baseStatus.snapshots || []
      if (initialDryRunPatch.kind === 'patch_rollback') {
        const snap =
          snaps.find((s) => s.snapshot_id === initialDryRunPatch.snapshotId) || snaps[snaps.length - 1] || null
        const snapId = initialDryRunPatch.snapshotId || snap?.snapshot_id || 'latest'
        return {
          kind: 'patch_rollback',
          snapshotId: snapId,
          snapshot: snap,
          preview: {
            ok: true,
            dry_run: true,
            snapshot_id: snapId,
            restored_bundle_id: snap?.bundle_id || '',
            tree_digest: snap?.tree_digest || '',
            would_actions: [
              `Re-verify Ed25519 awseal signature on snapshot ${snapId} (fail-closed)`,
              `Atomically restore ${snap?.files?.length || 4} policy files into ${baseStatus.local_policy?.policy_dir || '/etc/aither/microsec-rules'}`,
              `Record tamper-evident awdit rollback receipt`,
            ],
          },
        }
      }
      if (initialDryRunPatch.kind === 'patch_export') {
        return {
          kind: 'patch_export',
          packId: 'awpatch.rules',
          version: '0.1.0',
          source: baseStatus.threat_feed_url || 'http://127.0.0.1:8240',
          preview: {
            ok: true,
            dry_run: true,
            pack_id: 'awpatch.rules',
            version: '0.1.0',
            would_actions: [
              `Verify active Ed25519 awseal + RED->PATCH->GREEN receipts before packaging`,
              `Export signed awpatch.rules@0.1.0 .awpack workstation feed`,
              `Emit awdit supply-chain export receipt`,
            ],
          },
        }
      }
      return {
        kind: 'patch_apply',
        mode: 'audit',
        targets: 'local',
        bundle: '',
        includeProd: false,
        prodApproved: false,
        approvalCardId: '',
        preview: {
          ok: true,
          dry_run: true,
          mode: 'audit',
          targets: ['local'],
          would_actions: [
            `Verify Ed25519 awseal + RED->PATCH->GREEN proof receipts`,
            `Create atomic pre-apply rollback snapshot`,
            `Apply signed security patch bundle in audit mode to local`,
            `Emit awdit rollout receipt`,
          ],
        },
      }
    }
    return null
  })

  const copyText = (key: string, value: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(value)
      }
    } catch {
      /* ignore clipboard failures */
    }
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600)
  }

  const refreshPatchesAndBricks = useCallback(async () => {
    if (!bridgeAvailable) {
      setLivePatchStatus(null)
      setLiveBricks(null)
      return
    }
    const [patchRes, bricksRes] = await Promise.all([
      getServerPatchStatus(),
      getServerBricks(),
    ])
    if (patchRes.ok && patchRes.data) {
      setLivePatchStatus(patchRes.data)
    } else if (patchRes.offline) {
      setLivePatchStatus(null)
    } else {
      setLivePatchStatus({
        ...getServerStaticPatchStatus(org),
        ok: false,
        available: false,
        error: patchRes.error || patchRes.data?.error || 'awpatch_status_failed',
        detail:
          patchRes.error ||
          patchRes.data?.detail ||
          patchRes.data?.error ||
          'Failed to query /api/server/patches/status',
      })
    }
    if (bricksRes.ok && bricksRes.data) {
      setLiveBricks(bricksRes.data)
    } else {
      setLiveBricks(null)
    }
  }, [bridgeAvailable, org])

  const refreshAll = useCallback(async () => {
    if (!bridgeAvailable) {
      setBridgeOffline(true)
      return
    }
    setLoading(true)
    const patchBricksPromise = refreshPatchesAndBricks()
    try {
      const [catRes, expRes, jcRes, wsRes, platRes] = await Promise.all([
        getServerCatalog(org, internalDomain),
        getServerExposure(org),
        listServerJoinCodes(org),
        getServerWorkstations(org),
        fetchPlatformSummary(),
      ])
      if (platRes.ok && Array.isArray(platRes.data?.occupysaas_units)) {
        setPlatformUnits(platRes.data.occupysaas_units)
        setPlatformUnitsLive(true)
      } else {
        setPlatformUnitsLive(false)
      }
      if (catRes.ok && catRes.data && Array.isArray(catRes.data.core_roles)) {
        setLiveCatalog(catRes.data)
        setBridgeOffline(false)
        if (catRes.data.internal_domain) setInternalDomain(catRes.data.internal_domain)
        if (typeof catRes.data.public_domain === 'string') setPublicDomain(catRes.data.public_domain)
      } else {
        setBridgeOffline(true)
      }
      if (expRes.ok && expRes.data) {
        const rawList = expRes.data.entries || expRes.data.items || []
        if (Array.isArray(rawList) && rawList.length > 0) {
          const normalized: ServerExposureEntry[] = rawList.map((raw) => {
            const itemId = String(raw.item_id || raw.id || '')
            const mode = normalizeServerExposureMode(raw.mode)
            const sub = String(raw.subdomain || '')
            return {
              id: itemId,
              item_id: itemId,
              name: String(raw.name || itemId),
              subdomain: sub,
              port: Number(raw.port || 0),
              scheme: raw.scheme || 'http',
              mode,
              internal_url: String(raw.internal_url || `https://${sub}.${internalDomain}`),
              public_url: raw.public_url || null,
              tls_label: raw.tls_label || EXPOSURE_META[mode].tlsNote,
              installed: Boolean(raw.installed),
            }
          })
          setLiveExposureEntries(normalized)
        }
        if (typeof expRes.data.caddyfile_preview === 'string') setLiveCaddyfile(expRes.data.caddyfile_preview)
      }
      if (jcRes.ok && jcRes.data) {
        const list = jcRes.data.join_codes || jcRes.data.codes || []
        setJoinCodes(list)
        if (list.length > 0 && !latestJoinCode) setLatestJoinCode(list[0])
      }
      if (wsRes.ok && wsRes.data) {
        if (Array.isArray(wsRes.data.workstations)) setWorkstations(wsRes.data.workstations)
        if (wsRes.data.gpo) {
          setGpo((prev) => ({
            ...prev,
            ...wsRes.data.gpo,
          }))
        }
      }
    } finally {
      setLoading(false)
    }
    await patchBricksPromise
  }, [bridgeAvailable, internalDomain, latestJoinCode, org, refreshPatchesAndBricks])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  // Escape closes Dry-Run Drawer (when no nested Level-2/3 modal is active) or dismisses toast banner
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (roleSmallModal || roleDrill) return
      if (drawer) {
        e.stopPropagation()
        setDrawer(null)
        return
      }
      if (banner) {
        e.stopPropagation()
        setBanner(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [banner, drawer, roleDrill, roleSmallModal])

  // Native touchpad gestures (`3f_down` / `close`) dismiss Dry-Run Drawer before Server Manager window
  useEffect(() => {
    if (!drawer || roleDrill || roleSmallModal) return
    return registerGestureDismissHandler('server-manager:dry-run-drawer', 60, () => {
      setDrawer(null)
      return true
    })
  }, [drawer, roleDrill, roleSmallModal])

  const openDryRunPlan = useCallback(
    async (opts: {
      title: string
      subtitle: string
      blueprintId?: string | null
      items: string[]
      engine?: ServerDeployEngine
    }) => {
      const req = {
        org,
        internal_domain: internalDomain,
        public_domain: publicDomain,
        blueprint_id: opts.blueprintId ?? null,
        items: opts.items,
        engine: opts.engine || deployEngine,
      }
      setBusy('plan')
      let plan: ServerPlanResponse | null = null
      if (bridgeAvailable && !bridgeOffline) {
        const res = await planServerDeployment(req)
        if (res.ok && res.data && Array.isArray(res.data.resolved_roles)) {
          plan = res.data
        }
      }
      if (!plan) {
        plan = computeServerPlanPreview(req, catalog, exposureOverrides)
      }
      setBusy(null)
      setDrawer({
        kind: 'deploy',
        title: opts.title,
        subtitle: opts.subtitle,
        blueprintId: opts.blueprintId ?? null,
        items: opts.items,
        plan,
      })
    },
    [bridgeAvailable, bridgeOffline, catalog, deployEngine, exposureOverrides, internalDomain, org, publicDomain],
  )

  const openDryRunExposure = useCallback(
    async (itemId: string, nextMode: ServerExposureMode) => {
      const entry =
        exposureEntries.find((e) => e.item_id === itemId) ||
        exposureEntries.find((e) => e.subdomain === itemId || e.name.toLowerCase() === itemId.toLowerCase())
      if (!entry) return
      const before = buildSplitHorizonCaddyfilePreview({
        org,
        internalDomain,
        publicDomain,
        entries: [entry],
      })
      let after = buildSplitHorizonCaddyfilePreview({
        org,
        internalDomain,
        publicDomain,
        entries: [{ ...entry, mode: nextMode }],
      })
      setBusy(`exp_plan:${entry.item_id}`)
      if (bridgeAvailable && !bridgeOffline) {
        const res = await setServerExposure({
          org,
          item_id: entry.item_id,
          mode: nextMode,
          public_domain: publicDomain || undefined,
          dry_run: true,
        })
        if (res.ok && res.data?.caddyfile_preview) {
          after = res.data.caddyfile_preview
        }
      }
      setBusy(null)
      setDrawer({
        kind: 'exposure',
        itemId: entry.item_id,
        itemName: entry.name,
        subdomain: entry.subdomain,
        previousMode: entry.mode,
        nextMode,
        caddyfileBefore: before,
        caddyfileAfter: after,
        diffSummary: `${entry.name} (${entry.subdomain}.${internalDomain}): ${EXPOSURE_META[entry.mode].label} → ${EXPOSURE_META[nextMode].label}`,
      })
    },
    [bridgeAvailable, bridgeOffline, exposureEntries, internalDomain, org, publicDomain],
  )

  const handleVerifyPatch = useCallback(
    async (opts?: { source?: string; expectKey?: string; requireRpg?: boolean }) => {
      const source = (opts?.source ?? patchVerifySource).trim()
      const expectKey = (opts?.expectKey ?? patchVerifyExpectKey).trim()
      const requireRpg = opts?.requireRpg ?? patchRequireRpg
      if (bridgeOffline) {
        setPatchVerifyResult({
          ok: false,
          available: false,
          signature_ok: false,
          content_ok: false,
          red_patch_green_ok: false,
          errors: [SERVER_STATIC_PREVIEW_BANNER],
        })
        setBanner({
          kind: 'info',
          text: `Static preview cannot execute live Ed25519 awpatch verify. ${SERVER_STATIC_PREVIEW_BANNER}`,
        })
        return
      }
      setBusy('patch_verify')
      const res = await verifyServerPatch({
        ...(source ? { source } : {}),
        ...(expectKey ? { expect_key: expectKey } : {}),
        require_red_patch_green: requireRpg,
      })
      setBusy(null)
      if (res.data && Object.keys(res.data).length > 0) {
        setPatchVerifyResult(res.data)
      }
      const details = res.data?.result || res.data
      if (res.ok && res.data?.ok) {
        const verifiedCount =
          details?.red_patch_green?.verified_count ?? details?.files_verified?.length ?? 0
        setBanner({
          kind: 'ok',
          text: `awseal Ed25519 VERIFIED (${verifiedCount} proof receipt${verifiedCount === 1 ? '' : 's'} · ${truncateHex(details?.tree_digest)})${res.data.audit_event_id ? ` · awdit ${res.data.audit_event_id}` : ''}.`,
        })
      } else {
        setBanner({
          kind: 'err',
          text:
            res.error ||
            details?.errors?.[0] ||
            res.data?.errors?.[0] ||
            res.data?.detail ||
            'awpatch verification failed closed — check signature, signer key, or RED->PATCH->GREEN receipts.',
        })
      }
    },
    [bridgeOffline, patchRequireRpg, patchVerifyExpectKey, patchVerifySource],
  )

  const openDryRunPatchApply = useCallback(async () => {
    if (patchIncludeProd && (!patchProdApproved || !patchApprovalCardId.trim())) {
      setBanner({
        kind: 'err',
        text: 'Fail-closed: prod rollout requires BOTH explicit human sign-off and a Decision Card Approval ID (approval_card_id).',
      })
      return
    }
    const targetsList = patchApplyTargets
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    const bundle = patchApplyBundle.trim()
    const approvalId = patchApprovalCardId.trim()
    setBusy('patch_apply_plan')
    let preview: ServerPatchApplyResponse | null = null
    if (bridgeAvailable && !bridgeOffline) {
      const res = await applyServerPatch({
        mode: patchApplyMode,
        ...(targetsList.length > 0 ? { targets: targetsList } : {}),
        ...(bundle ? { bundle } : {}),
        ...(gpo.awpatch_signer_pubkey?.trim() ? { expect_key: gpo.awpatch_signer_pubkey.trim() } : {}),
        include_prod: patchIncludeProd,
        prod_approved: patchIncludeProd ? patchProdApproved : false,
        ...(patchIncludeProd && approvalId ? { approval_card_id: approvalId } : {}),
        dry_run: true,
      })
      if (res.ok && res.data) {
        preview = res.data
      } else if (!res.offline) {
        setBusy(null)
        setBanner({
          kind: 'err',
          text: res.error || res.data?.detail || 'Dry-run patch apply refused by server bridge.',
        })
        return
      }
    }
    setBusy(null)
    if (!preview) {
      preview = {
        ok: true,
        available: !bridgeOffline,
        dry_run: true,
        mode: patchApplyMode,
        targets: targetsList.length > 0 ? targetsList : ['local'],
        bundle: bundle || patchStatus.threat_feed_url || 'http://127.0.0.1:8240',
        include_prod: patchIncludeProd,
        prod_approved: patchIncludeProd ? patchProdApproved : false,
        approval_card_id: patchIncludeProd ? approvalId : undefined,
        would_actions: [
          `Verify Ed25519 awseal + RED->PATCH->GREEN receipts on ${bundle || 'active threat feed'}`,
          `Snapshot active policy directory (${localPolicy?.policy_dir || '/etc/aither/microsec-rules'}) for 1-click atomic rollback`,
          `Apply signed patch bundle in '${patchApplyMode}' mode to [${(targetsList.length > 0 ? targetsList : ['local']).join(', ')}]`,
          ...(patchIncludeProd
            ? [`Validate prod approval gate: Decision Card ${approvalId} + explicit human sign-off`]
            : ['Prod ring excluded (staging/local only)']),
          'Record immutable awdit rollout event receipt',
        ],
      }
    }
    setDrawer({
      kind: 'patch_apply',
      mode: patchApplyMode,
      targets: targetsList.join(', ') || 'local',
      bundle,
      includeProd: patchIncludeProd,
      prodApproved: patchIncludeProd ? patchProdApproved : false,
      approvalCardId: patchIncludeProd ? approvalId : '',
      preview,
    })
  }, [
    bridgeAvailable,
    bridgeOffline,
    gpo.awpatch_signer_pubkey,
    localPolicy?.policy_dir,
    patchApplyBundle,
    patchApplyMode,
    patchApplyTargets,
    patchApprovalCardId,
    patchIncludeProd,
    patchProdApproved,
    patchStatus.threat_feed_url,
  ])

  const openDryRunPatchRollback = useCallback(
    async (explicitSnapshotId?: string) => {
      const targetSnap = explicitSnapshotId
        ? patchSnapshots.find((s) => s.snapshot_id === explicitSnapshotId) || null
        : patchSnapshots[0] || null
      const snapId = explicitSnapshotId || targetSnap?.snapshot_id || 'latest'
      setBusy(`patch_rb_plan:${snapId}`)
      let preview: ServerPatchRollbackResponse | null = null
      if (bridgeAvailable && !bridgeOffline) {
        const res = await rollbackServerPatch({
          ...(snapId !== 'latest' ? { snapshot_id: snapId } : {}),
          ...(gpo.awpatch_signer_pubkey?.trim() ? { expect_key: gpo.awpatch_signer_pubkey.trim() } : {}),
          dry_run: true,
        })
        if (res.ok && res.data) {
          preview = res.data
        } else if (!res.offline) {
          setBusy(null)
          setBanner({
            kind: 'err',
            text: res.error || res.data?.detail || 'Dry-run rollback preview failed.',
          })
          return
        }
      }
      setBusy(null)
      if (!preview) {
        preview = {
          ok: true,
          available: !bridgeOffline,
          dry_run: true,
          snapshot_id: snapId,
          restored_bundle_id: targetSnap?.bundle_id || '',
          tree_digest: targetSnap?.tree_digest || '',
          would_actions: [
            `Re-verify Ed25519 awseal signature on snapshot '${snapId}' (fail-closed)`,
            `Atomically restore ${targetSnap?.files?.length || 4} verified policy files into ${localPolicy?.policy_dir || '/etc/aither/microsec-rules'}`,
            'Record immutable awdit atomic rollback receipt',
          ],
        }
      }
      setDrawer({
        kind: 'patch_rollback',
        snapshotId: snapId,
        snapshot: targetSnap,
        preview,
      })
    },
    [bridgeAvailable, bridgeOffline, gpo.awpatch_signer_pubkey, localPolicy?.policy_dir, patchSnapshots],
  )

  const openDryRunPatchExport = useCallback(async () => {
    const packId = patchExportPackId.trim() || 'awpatch.rules'
    const version = patchExportVersion.trim() || '0.1.0'
    const source = patchExportSource.trim()
    setBusy('patch_export_plan')
    let preview: ServerPatchExportAwpackResponse | null = null
    if (bridgeAvailable && !bridgeOffline) {
      const res = await exportServerPatchAwpack({
        org,
        pack_id: packId,
        version,
        ...(source ? { source } : {}),
        ...(gpo.awpatch_signer_pubkey?.trim() ? { expect_key: gpo.awpatch_signer_pubkey.trim() } : {}),
        dry_run: true,
      })
      if (res.ok && res.data) {
        preview = res.data
      } else if (!res.offline) {
        setBusy(null)
        setBanner({
          kind: 'err',
          text: res.error || res.data?.detail || 'Dry-run .awpack export preview failed.',
        })
        return
      }
    }
    setBusy(null)
    if (!preview) {
      preview = {
        ok: true,
        available: !bridgeOffline,
        dry_run: true,
        pack_id: packId,
        version,
        out_dir: `<state_dir>/${org}/awpacks`,
        would_actions: [
          `Verify Ed25519 awseal + RED->PATCH->GREEN receipts before packaging`,
          `Build signed ${packId}@${version}.awpack workstation supply-chain bundle`,
          `Write .awpack + sidecar signature into <state_dir>/${org}/awpacks & emit awdit receipt`,
        ],
      }
    }
    setDrawer({
      kind: 'patch_export',
      packId,
      version,
      source,
      preview,
    })
  }, [
    bridgeAvailable,
    bridgeOffline,
    gpo.awpatch_signer_pubkey,
    org,
    patchExportPackId,
    patchExportSource,
    patchExportVersion,
  ])

  const handleConfirmPatchApply = async () => {
    if (!drawer || drawer.kind !== 'patch_apply') return
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    if (drawer.includeProd && (!drawer.prodApproved || !drawer.approvalCardId.trim())) {
      setBanner({
        kind: 'err',
        text: 'Fail-closed: prod rollout blocked — missing human sign-off or Decision Card Approval ID.',
      })
      return
    }
    const targetsList = drawer.targets
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    setBusy('apply_patch')
    const res = await applyServerPatch({
      mode: drawer.mode,
      ...(targetsList.length > 0 ? { targets: targetsList } : {}),
      ...(drawer.bundle ? { bundle: drawer.bundle } : {}),
      ...(gpo.awpatch_signer_pubkey?.trim() ? { expect_key: gpo.awpatch_signer_pubkey.trim() } : {}),
      include_prod: drawer.includeProd,
      prod_approved: drawer.includeProd ? drawer.prodApproved : false,
      ...(drawer.includeProd && drawer.approvalCardId ? { approval_card_id: drawer.approvalCardId } : {}),
      dry_run: false,
    })
    setBusy(null)
    if (res.ok && res.data?.ok) {
      setLastPatchReceipt({
        kind: 'apply',
        summary: `Applied awpatch bundle in ${drawer.mode} mode to ${drawer.targets}${res.data.snapshot_id ? ` (snapshot ${res.data.snapshot_id})` : ''}`,
        auditEventId: res.data.audit_event_id,
      })
      setBanner({
        kind: 'ok',
        text: `Applied verified security patches (${drawer.mode}) to ${drawer.targets}.${res.data.audit_event_id ? ` awdit: ${res.data.audit_event_id}` : ''}`,
      })
      setDrawer(null)
      await refreshAll()
    } else {
      setBanner({
        kind: 'err',
        text: res.error || res.data?.detail || 'Patch rollout failed — verify signature, feed, or approval gate.',
      })
    }
  }

  const handleConfirmPatchRollback = async () => {
    if (!drawer || drawer.kind !== 'patch_rollback') return
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy('apply_patch_rollback')
    const res = await rollbackServerPatch({
      ...(drawer.snapshotId !== 'latest' ? { snapshot_id: drawer.snapshotId } : {}),
      ...(gpo.awpatch_signer_pubkey?.trim() ? { expect_key: gpo.awpatch_signer_pubkey.trim() } : {}),
      dry_run: false,
    })
    setBusy(null)
    if (res.ok && res.data?.ok) {
      setLastPatchReceipt({
        kind: 'rollback',
        summary: `Atomically rolled back to verified snapshot ${res.data.snapshot_id || drawer.snapshotId}`,
        auditEventId: res.data.audit_event_id,
      })
      setBanner({
        kind: 'ok',
        text: `Atomic rollback complete → ${res.data.snapshot_id || drawer.snapshotId}.${res.data.audit_event_id ? ` awdit: ${res.data.audit_event_id}` : ''}`,
      })
      setDrawer(null)
      await refreshAll()
    } else {
      setBanner({
        kind: 'err',
        text: res.error || res.data?.detail || 'Atomic rollback failed — snapshot verification refused.',
      })
    }
  }

  const handleConfirmPatchExport = async () => {
    if (!drawer || drawer.kind !== 'patch_export') return
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy('apply_patch_export')
    const res = await exportServerPatchAwpack({
      org,
      pack_id: drawer.packId,
      version: drawer.version,
      ...(drawer.source ? { source: drawer.source } : {}),
      ...(gpo.awpatch_signer_pubkey?.trim() ? { expect_key: gpo.awpatch_signer_pubkey.trim() } : {}),
      dry_run: false,
    })
    setBusy(null)
    if (res.ok && res.data?.ok) {
      setLastPatchReceipt({
        kind: 'export',
        summary: `Exported signed .awpack ${drawer.packId}@${drawer.version}${res.data.artifact_path ? ` → ${res.data.artifact_path}` : ''}`,
        auditEventId: res.data.audit_event_id,
      })
      setBanner({
        kind: 'ok',
        text: `Exported signed .awpack feed (${drawer.packId}@${drawer.version}).${res.data.audit_event_id ? ` awdit: ${res.data.audit_event_id}` : ''}`,
      })
      setDrawer(null)
      await refreshAll()
    } else {
      setBanner({
        kind: 'err',
        text: res.error || res.data?.detail || '.awpack supply-chain export failed.',
      })
    }
  }

  // Handle incoming Voice Server Copilot / deep-link launch commands (ALWAYS dry-run only!)
  useEffect(() => {
    if (!launchCommand) return
    if (launchCommand.tab) setTab(launchCommand.tab)
    if (launchCommand.planBlueprintId) {
      const bp = catalog.blueprints.find((b) => b.id === launchCommand.planBlueprintId)
      if (bp) {
        setTab('blueprints')
        void openDryRunPlan({
          title: `Blueprint Dry-Run · ${bp.label}`,
          subtitle: `${
            bp.footprint || `${bp.min_vcpu} vCPU / ${Math.max(4, Math.ceil((bp.total_ram_mb || 4096) / 1024))} GiB RAM`
          } (Voice Copilot dry-run preview — confirm below to apply)`,
          blueprintId: bp.id,
          items: [...bp.roles, ...bp.solutions],
        })
      }
    } else if (launchCommand.planItemIds && launchCommand.planItemIds.length > 0) {
      void openDryRunPlan({
        title: `Dry-Run Plan · ${launchCommand.planItemIds.join(', ')}`,
        subtitle: 'Confirm resolved dependencies before applying',
        items: launchCommand.planItemIds,
      })
    } else if (launchCommand.exposureChange) {
      setTab('ingress')
      void openDryRunExposure(launchCommand.exposureChange.itemId, launchCommand.exposureChange.mode)
    } else if (launchCommand.focusJoinCode) {
      setTab('domain')
    } else if (launchCommand.patchAction === 'status') {
      setTab('patches')
      void refreshAll()
    } else if (launchCommand.patchAction === 'verify') {
      setTab('patches')
      void handleVerifyPatch()
    } else if (launchCommand.patchAction === 'rollback_dry_run') {
      setTab('patches')
      void openDryRunPatchRollback(launchCommand.patchSnapshotId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchCommand?.nonce])

  const handleConfirmDeploy = async () => {
    if (!drawer || drawer.kind !== 'deploy') return
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy('apply_deploy')
    const res = await deployServerPlan({
      org,
      internal_domain: internalDomain,
      public_domain: publicDomain,
      blueprint_id: drawer.blueprintId ?? null,
      items: drawer.items,
      engine: deployEngine,
      dry_run: false,
      start_services: startServices,
      enable_oidc: enableOidc,
      enable_ingress: enableIngress,
    })
    setBusy(null)
    if (res.ok && res.data?.ok) {
      setLastDeployReceipt(res.data)
      setBanner({
        kind: 'ok',
        text: `Applied ${res.data.deployed_ids?.length ?? drawer.plan.resolved_roles.length + drawer.plan.resolved_solutions.length} item(s) for ${org}.${
          res.data.audit_event_id ? ` awdit receipt: ${res.data.audit_event_id}` : ''
        }`,
      })
      setDrawer(null)
      await refreshAll()
    } else {
      setBanner({
        kind: 'err',
        text: res.error || res.data?.detail || 'Server deployment failed — check local Aither bridge.',
      })
    }
  }

  const handleConfirmExposure = async () => {
    if (!drawer || drawer.kind !== 'exposure') return
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy('apply_exposure')
    const res = await setServerExposure({
      org,
      item_id: drawer.itemId,
      mode: drawer.nextMode,
      public_domain: publicDomain || undefined,
      dry_run: false,
    })
    setBusy(null)
    if (res.ok && res.data?.ok) {
      setExposureOverrides((prev) => ({ ...prev, [drawer.itemId]: drawer.nextMode }))
      setBanner({
        kind: 'ok',
        text: `Updated exposure for ${drawer.itemName} → ${EXPOSURE_META[drawer.nextMode].label}.${
          res.data.audit_event_id ? ` awdit: ${res.data.audit_event_id}` : ''
        }`,
      })
      setDrawer(null)
      await refreshAll()
    } else {
      setBanner({
        kind: 'err',
        text: res.error || res.data?.detail || 'Exposure update failed.',
      })
    }
  }

  const handleMintJoinCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy('mint_code')
    const res = await createServerJoinCode({
      org,
      ttl_minutes: Math.max(5, Math.min(10080, Number(joinTtl) || 60)),
      max_uses: Math.max(1, Math.min(100, Number(joinMaxUses) || 5)),
      gpo_profile: joinProfile || 'default-workstation',
      include_mesh: joinIncludeMesh,
      label: joinLabel.trim() || 'Workstation Enrollment',
    })
    setBusy(null)
    const created = res.data?.join_code || res.data?.code
    if (res.ok && created) {
      setLatestJoinCode(created)
      setBanner({
        kind: 'ok',
        text: `Issued signed Workstation Join Code ${created.code}${res.data.audit_event_id ? ` (awdit ${res.data.audit_event_id})` : ''}.`,
      })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: res.error || 'Could not mint Join Code.' })
    }
  }

  const handleRevokeJoinCode = async (codeId: string) => {
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy(`revoke:${codeId}`)
    const res = await revokeServerJoinCode({ org, code_id: codeId })
    setBusy(null)
    if (res.ok) {
      setBanner({ kind: 'ok', text: `Revoked join code ${codeId} (recorded in awdit).` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: res.error || 'Failed to revoke join code.' })
    }
  }

  const handleSaveGpo = async () => {
    if (bridgeOffline) {
      setBanner({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }
    setBusy('save_gpo')
    const res = await updateServerGpo({
      org,
      trust_org_ca: gpo.trust_org_ca,
      require_awdit: gpo.require_awdit,
      allow_cloud_byok: gpo.allow_cloud_byok,
      ai_routing_mode: gpo.ai_routing_mode,
      pinned_apps: gpo.pinned_apps,
      ...(gpo.default_shell_tier ? { default_shell_tier: gpo.default_shell_tier } : {}),
      awpatch_mode: gpo.awpatch_mode === 'audit' ? 'audit' : 'enforce',
      awpatch_signer_pubkey: (gpo.awpatch_signer_pubkey || '').trim(),
    })
    setBusy(null)
    if (res.ok && res.data?.ok) {
      if (res.data.gpo) setGpo(res.data.gpo)
      setBanner({
        kind: 'ok',
        text: `Saved awsettings Group Policy for '${org}'${res.data.audit_event_id ? ` (awdit ${res.data.audit_event_id})` : ''}.`,
      })
    } else {
      setBanner({ kind: 'err', text: res.error || 'Failed to save awsettings GPO.' })
    }
  }

  const togglePinnedApp = (appId: string) => {
    setGpo((prev) => {
      const has = prev.pinned_apps.includes(appId)
      return {
        ...prev,
        pinned_apps: has ? prev.pinned_apps.filter((x) => x !== appId) : [...prev.pinned_apps, appId],
      }
    })
  }

  const handleLaunchSmbKit = async (packId: (typeof SERVER_SMB_FIELD_KITS)[number]['id'], label: string) => {
    setBusy(`kit:${packId}`)
    try {
      if (bridgeAvailable && !bridgeOffline) {
        const res = await runPacksSkillsAction('packs', packId, 'enable')
        if (res.ok) {
          setBanner({ kind: 'ok', text: res.data?.detail || `Enabled ${label} (${packId}) via local Aither bridge.` })
          return
        }
      }
      if (onGenerateFromText) {
        onGenerateFromText(`Launch the ${label} (${packId}) SMB Field Kit workspace for organization ${org}`)
      }
      setBanner({
        kind: 'info',
        text: `Opened ${label} (${packId}) preview — connect local Aither bridge to activate live awpack.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const handleLaunchSuiteApp = async (suite: 'aitherone' | 'proton') => {
    setBusy(`suite:${suite}`)
    try {
      if (bridgeAvailable && !bridgeOffline) {
        const appId = suite === 'aitherone' ? 'aitherone' : 'aither-mail'
        const res = await launchNativeApp(appId, 'uprizeos')
        if (res.ok && (res.data?.launched || res.data?.focused)) {
          setBanner({
            kind: 'ok',
            text: `Launched ${suite === 'aitherone' ? 'AitherOne Office Suite' : 'Proton Suite'} (${res.data.method || 'native'}).`,
          })
          return
        }
      }
      if (suite === 'proton') {
        if (onSpawnChildWindow) onSpawnChildWindow({ basicId: 'proton', title: 'Proton Sovereign Suite' })
        else if (onGenerateFromText) onGenerateFromText('Open the Proton Sovereign Suite workspace')
      } else {
        if (onSpawnChildWindow) onSpawnChildWindow({ basicId: 'files', title: 'AitherOne Office Suite' })
        else if (onGenerateFromText) onGenerateFromText('Open the AitherOne Office Suite & Files workspace')
      }
      setBanner({
        kind: 'info',
        text: `Opened ${suite === 'aitherone' ? 'AitherOne Office Suite' : 'Proton Suite'} in-OS workspace.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const findUnitForSolution = (sol: ServerBusinessSolution): OccupySaasUnitStatus | undefined => {
    const key = (sol.occupysaas_id || sol.id).toLowerCase()
    return platformUnits.find(
      (u) =>
        u.id.toLowerCase() === key ||
        u.unit.toLowerCase().includes(key) ||
        (sol.port > 0 && u.port === sol.port),
    )
  }

  const handleOpenSolution = (sol: ServerBusinessSolution) => {
    if (!onOpenWindow) return
    if (sol.occupysaas_id === 'salescompel') {
      onOpenWindow('salescompel')
      return
    }
    if (sol.occupysaas_id === 'zeroauthy') {
      onOpenWindow('zeroauthy')
      return
    }
    if (
      sol.occupysaas_id === 'gidora' ||
      sol.occupysaas_id === 'signxline' ||
      sol.occupysaas_id === 'sophidora' ||
      sol.occupysaas_id === 'servidora'
    ) {
      onOpenWindow('occupysaas')
      return
    }
    onOpenWindow('browser', sol.url || `https://${sol.subdomain}.${internalDomain}`)
  }

  const tabs: ReadonlyArray<{ id: ServerManagerTab; label: string; count?: number; icon: typeof Server }> = [
    { id: 'roles', label: 'Core Server Roles', count: catalog.core_roles.length, icon: Server },
    { id: 'solutions', label: 'Business Solutions', count: catalog.solutions.length, icon: Boxes },
    { id: 'blueprints', label: '1-Click Blueprints', count: catalog.blueprints.length, icon: Rocket },
    { id: 'domain', label: 'Domain & Workstations', count: workstations.length, icon: Laptop },
    { id: 'ingress', label: 'Ingress & Caddy', count: exposureEntries.length, icon: Globe },
    { id: 'patches', label: 'Patches (awpatch)', count: localPolicy?.rules_count ?? 0, icon: ShieldCheck },
  ]

  const renderBrickHealthStrip = (context: 'roles' | 'patches') => {
    const installedCount = brickEntries.filter((b) => b.installed).length
    const hiddenCount = Math.max(0, brickEntries.length - visibleBricks.length)
    const activeBrickEntry = selectedBrick
      ? brickEntries.find((b) => b.name === selectedBrick) || null
      : null
    return (
      <section
        data-server-brick-strip="true"
        data-server-brick-context={context}
        style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
        className="rounded-xl border border-white/[0.08] px-3.5 py-2.5 font-mono"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-sky-300">
              <Filter className="h-3 w-3" />
              <span>aw* Brick Stack</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] font-medium ${
                bricksLive
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  : 'border-white/[0.10] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${bricksLive ? 'bg-emerald-400' : 'bg-[var(--dg-muted,#7b8ba1)]'}`}
              />
              {bricksLive
                ? `${installedCount}/${brickEntries.length} installed live`
                : `${brickEntries.length} bricks wired (static preview)`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[9.5px]">
            {selectedBrick && (
              <button
                type="button"
                data-server-brick-clear="true"
                onClick={() => setSelectedBrick(null)}
                className={`inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
              >
                <span>Clear filter: {selectedBrick}</span>
                <X className="h-3 w-3" strokeWidth={1.7} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAllBricks((v) => !v)}
              className={`rounded-md border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 text-slate-300 transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
            >
              {showAllBricks ? 'Show Core 17' : `+${hiddenCount} more bricks`}
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {visibleBricks.map((brick) => {
            const active = selectedBrick === brick.name
            const dotClass = bricksLive
              ? brick.installed
                ? 'bg-emerald-400'
                : 'bg-amber-400/85'
              : 'bg-slate-500'
            const titleParts = [
              `${brick.name}: ${brick.description || 'Portable aw* brick'}`,
              bricksLive
                ? brick.installed
                  ? `Installed (${brick.binary_path || brick.path || 'PATH'})`
                  : 'Not found in PATH on this host'
                : 'Static preview — connect local server bridge for live binary probe',
              brick.roles && brick.roles.length > 0 ? `Roles: ${brick.roles.join(', ')}` : '',
              brick.solutions && brick.solutions.length > 0
                ? `Solutions: ${brick.solutions.join(', ')}`
                : '',
            ].filter(Boolean)
            return (
              <button
                key={brick.name}
                type="button"
                data-server-brick-pill={brick.name}
                data-server-brick-installed={brick.installed ? 'true' : 'false'}
                title={titleParts.join(' · ')}
                onClick={() => setSelectedBrick((cur) => (cur === brick.name ? null : brick.name))}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[9.5px] transition-colors duration-150 ${FOCUS_RING} ${
                  active
                    ? 'border-sky-400/60 bg-sky-500/20 font-bold text-white'
                    : bricksLive && brick.installed
                      ? 'border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/45'
                      : 'border-white/[0.09] bg-black/35 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                <span>{brick.name}</span>
              </button>
            )
          })}
        </div>

        {activeBrickEntry && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/25 bg-black/40 px-3 py-1.5 text-[10px] text-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-sky-300">{activeBrickEntry.name}</span>
              <span className="text-slate-400">— {activeBrickEntry.description}</span>
              <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-slate-300">
                {activeBrickEntry.roles?.length || 0} role(s) · {activeBrickEntry.solutions?.length || 0}{' '}
                solution(s)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {context === 'patches' && (activeBrickEntry.roles?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('roles')}
                  className={`rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                >
                  View Roles →
                </button>
              )}
              {context === 'roles' && activeBrickEntry.name === 'awpatch' && (
                <button
                  type="button"
                  onClick={() => setTab('patches')}
                  className={`rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                >
                  Open Patches (awpatch) →
                </button>
              )}
              {context === 'roles' && (activeBrickEntry.solutions?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('solutions')}
                  className={`rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                >
                  View {activeBrickEntry.solutions?.length} Solution(s) →
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    )
  }

  const previewCodeSample = `UPRIZE-${org.toUpperCase().slice(0, 8)}-XXXX-XXXX`
  const activeCodeDisplay = latestJoinCode?.code || previewCodeSample
  const activeCliCommand =
    latestJoinCode?.cli_command ||
    `awnix-oobe --join-code ${activeCodeDisplay} --server https://server.${internalDomain}`
  const activeQrPayload =
    latestJoinCode?.qr_payload ||
    `uprize://join?org=${org}&code=${activeCodeDisplay}&domain=${internalDomain}`

  const isBusyOrLoading = loading || busy !== null

  return (
    <div
      data-server-manager="true"
      style={{
        background: 'var(--dg-bg-deep, #07080b)',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
      className="relative flex h-full min-h-0 flex-col font-sans"
    >
      <style>{`
        @keyframes dgServerDrawerIn {
          from { opacity: 0; transform: translateX(18px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes dgServerProgress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .dg-server-drawer-panel {
          animation: dgServerDrawerIn 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .dg-server-progress-bar {
          animation: dgServerProgress 1.15s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .dg-server-details > summary::-webkit-details-marker { display: none; }
        .dg-server-details[open] .dg-server-chevron { transform: rotate(180deg); }
        @media (prefers-reduced-motion: reduce) {
          .dg-server-drawer-panel { animation: none; }
          .dg-server-progress-bar { animation: none; transform: translateX(0); width: 100%; opacity: 0.45; }
        }
        [data-reduce-motion="true"] .dg-server-drawer-panel { animation: none; }
        [data-reduce-motion="true"] .dg-server-progress-bar {
          animation: none;
          transform: translateX(0);
          width: 100%;
          opacity: 0.45;
        }
      `}</style>

      {/* Specular top hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full shrink-0"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.14) 35%, rgba(255,255,255,0.14) 65%, transparent 100%)',
        }}
      />

      {/* ── Flagship Server Manager Header ── */}
      <div
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)',
          borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.08))',
        }}
        className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-5 py-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.09]"
            style={{ backgroundColor: 'var(--dg-bg-elevated, #141824)' }}
          >
            <Server className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                {catalog.edition || 'UprizeOS Business Server OS'} · {catalog.form_factor || 'Desktop Experience / Server Core'}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.10] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[var(--dg-accent,#38bdf8)]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${bridgeOffline ? 'bg-amber-400' : 'bg-emerald-400'}`}
                />
                {internalDomain}
              </span>
              <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                · ZeroAuthy DC · Apache-2.0 · {catalog.license?.tier || 'Free Core · Unlimited Seats'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
              Tier 3 Sovereign Server OS · Dry-run by default · $0/seat Core + flat per-server packs · Zero AitherIdentity monolith
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <input
            aria-label="Organization slug"
            value={org}
            onChange={(e) => {
              const nextOrg = normalizeOrgSlug(e.target.value)
              setOrg(nextOrg)
              setInternalDomain(`${nextOrg}.internal`)
            }}
            className={`w-24 rounded-lg border border-white/[0.09] bg-black/35 px-2.5 py-1.5 text-[11px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-[var(--dg-accent,#38bdf8)] ${FOCUS_RING}`}
            placeholder="acme"
          />
          {onOpenServerOobe && (
            <button
              type="button"
              data-server-open-oobe="true"
              onClick={onOpenServerOobe}
              className={`flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-medium text-slate-200 transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] ${FOCUS_RING}`}
            >
              <Wand2 className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>Server Setup OOBE</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-slate-300 transition-colors hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-white disabled:opacity-45 ${FOCUS_RING}`}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} /> : <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Non-jumping 2px loading hairline */}
      <div className="relative h-[2px] w-full shrink-0 overflow-hidden bg-transparent" aria-hidden="true">
        {isBusyOrLoading && (
          <div
            className="dg-server-progress-bar h-full w-1/3 rounded-full"
            style={{ backgroundColor: accentHex }}
          />
        )}
      </div>

      {/* ── Honest Static Preview Banner (when local server bridge is offline) ── */}
      {bridgeOffline && (
        <div
          data-server-static-banner="true"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 bg-amber-500/10 px-5 py-2 text-[11px] text-amber-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" strokeWidth={1.7} />
            <span>{SERVER_STATIC_PREVIEW_BANNER}</span>
          </span>
          <span className="text-[10.5px] text-amber-200/80">
            Dry-run planner &amp; ingress diffs are interactive; applying live changes requires a connected local host bridge.
          </span>
        </div>
      )}

      {/* ── Feedback Banner ── */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2 text-[11.5px] ${
            banner.kind === 'ok'
              ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
              : banner.kind === 'err'
                ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                : 'border-white/[0.08] bg-white/[0.03] text-slate-200'
          }`}
        >
          <span className="truncate">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className={`shrink-0 rounded-md p-1 text-current opacity-75 transition-opacity hover:opacity-100 ${FOCUS_RING}`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* ── Clean Underline Navigation Tabs ── */}
      <div
        role="tablist"
        aria-label="Server Manager sections"
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-base, #090b10) 92%, transparent)',
          borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.08))',
        }}
        className="flex shrink-0 items-center gap-1 overflow-x-auto border-b px-4 pt-1 font-mono text-[11px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-server-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 transition-colors duration-150 ${FOCUS_RING} ${
                active
                  ? 'border-[var(--dg-accent,#38bdf8)] font-semibold text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: active ? 'var(--dg-accent, ' + accentHex + ')' : undefined }} />
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span className="rounded-full bg-white/[0.04] px-1.5 py-0.5 text-[9.5px] tabular-nums opacity-75">
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
        {onOpenWindow && (
          <button
            type="button"
            data-server-jump-occupysaas="true"
            onClick={() => onOpenWindow('occupysaas')}
            className={`ml-auto my-1 flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-[10.5px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/22 ${FOCUS_RING}`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Suite Apps →</span>
          </button>
        )}
      </div>

      {/* ── Main Content Area ── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-14">
        {/* TAB 1: CORE SERVER ROLES (9 Roles) */}
        {tab === 'roles' && (
          <div className="space-y-4" data-server-panel="roles">
            <div
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] px-4 py-3"
            >
              <div>
                <h3 className="text-[13px] font-semibold text-white">Add Roles &amp; Core Infrastructure</h3>
                <p className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                  Pure Apache-2.0 ZeroAuthy Domain Controller + built-in Caddy split-horizon TLS + awpatch cryptographic WSUS + portable aw* bricks. Core roles are Free Forever ($0/seat).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" />
                  <input
                    aria-label="Filter core roles"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter roles or bricks..."
                    className={`w-44 rounded-lg border border-white/[0.09] bg-black/35 py-1.5 pl-8 pr-2.5 text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  />
                </label>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-200">
                  {coreFreeCount} FREE CORE · {coreAddonCount} COMMERCIAL ADD-ON
                </span>
              </div>
            </div>

            {renderBrickHealthStrip('roles')}

            {/* 4 UprizeOS Sovereign Foundation Roles */}
            {Array.isArray(catalog.sovereign_foundation_roles) && catalog.sovereign_foundation_roles.length > 0 && (
              <section
                data-server-sovereign-foundation="true"
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="rounded-xl border border-white/[0.09] p-4"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-[11.5px] font-semibold uppercase tracking-wider text-sky-200">
                      4 UprizeOS Sovereign Foundation Roles
                    </h4>
                    <p className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                      AI Governance · Secure Networking · Secure Storage · Secure Secrets (Plane-2 Isolated)
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[9.5px] text-emerald-200">
                    Sovereign Baseline
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {catalog.sovereign_foundation_roles.map((pillar) => (
                    <div
                      key={pillar.id}
                      data-sovereign-role={pillar.id}
                      onClick={() =>
                        setRoleDrill({
                          kind: 'sovereign',
                          id: pillar.id,
                          name: pillar.name,
                          summary: pillar.summary,
                          bricks: pillar.aw_bricks || [],
                          plane2: Boolean(pillar.plane2_isolated),
                        })
                      }
                      className="cursor-pointer rounded-xl border border-white/[0.08] bg-black/35 p-3 transition-colors duration-150 hover:border-sky-400/40 hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[11.5px] font-semibold text-white">{pillar.name}</span>
                        {pillar.plane2_isolated && (
                          <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 font-mono text-[8.5px] font-semibold text-rose-200">
                            PLANE-2
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{pillar.summary}</p>
                      <div className="mt-2 flex flex-wrap gap-1 font-mono text-[9px] text-sky-300">
                        {pillar.aw_bricks.map((b) => (
                          <span key={b} className="rounded-md bg-white/[0.05] px-1.5 py-0.5">
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {filteredCoreRoles.length === 0 ? (
              <div
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] p-5 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]"
              >
                <div>
                  No Core Server Roles match the active filter
                  {selectedBrick ? ` (brick: ${selectedBrick})` : ''}
                  {catalogSearch.trim() ? ` (query: "${catalogSearch.trim()}")` : ''}.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrick(null)
                    setCatalogSearch('')
                  }}
                  className={`rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-white hover:bg-white/[0.09] ${FOCUS_RING}`}
                >
                  Reset filters
                </button>
              </div>
            ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredCoreRoles.map((role: ServerCoreRole) => {
                const isCore = role.license === 'core'
                const isLive = role.healthy || role.status === 'running'
                const isInstalled = role.deployed || role.installed || role.status === 'installed'
                return (
                  <div
                    key={role.id}
                    data-server-role-card={role.id}
                    onClick={() => setRoleDrill({ kind: 'core', role })}
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="flex cursor-pointer flex-col justify-between rounded-xl border border-white/[0.08] p-4 transition-colors duration-150 hover:border-sky-400/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                isLive
                                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]'
                                  : isInstalled
                                    ? 'bg-amber-400'
                                    : 'bg-slate-500'
                              }`}
                            />
                            <h4 className="truncate text-[13px] font-semibold text-white">{role.name}</h4>
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                            {role.id}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase ${
                            isCore
                              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                              : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                          }`}
                        >
                          {isCore ? 'FREE CORE' : 'ADD-ON'}
                        </span>
                      </div>

                      <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{role.summary}</p>

                      <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[9.5px]">
                        {role.aw_bricks.map((brick) => (
                          <button
                            key={brick}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedBrick((cur) => (cur === brick ? null : brick))
                            }}
                            className={`rounded-md border px-1.5 py-0.5 transition-colors ${FOCUS_RING} ${
                              selectedBrick === brick
                                ? 'border-sky-400/60 bg-sky-500/25 font-bold text-white'
                                : 'border-white/[0.08] bg-white/[0.03] text-sky-200 hover:border-sky-400/40'
                            }`}
                          >
                            {brick}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <div className="flex items-center justify-between text-[var(--dg-muted,#7b8ba1)]">
                        <span className="flex items-center gap-1.5">
                          <Cpu className="h-3 w-3 text-sky-400" />
                          {role.ram_mb} MiB · {role.disk_gb} GiB
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] uppercase ${
                            isLive
                              ? 'bg-emerald-500/12 text-emerald-300'
                              : isInstalled
                                ? 'bg-amber-500/12 text-amber-300'
                                : 'bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)]'
                          }`}
                        >
                          {isLive
                            ? 'Live'
                            : isInstalled
                              ? 'Installed'
                              : bridgeOffline
                                ? 'Preview'
                                : 'Available'}
                        </span>
                      </div>
                      <button
                        type="button"
                        data-server-plan-role={role.id}
                        disabled={busy === 'plan'}
                        onClick={(e) => {
                          e.stopPropagation()
                          void openDryRunPlan({
                            title: `Plan Core Role · ${role.name}`,
                            subtitle: `${role.id} (${isCore ? 'Free Core' : role.license}) — dry-run dependency check`,
                            items: [role.id],
                          })
                        }}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-[10.5px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        <Plus className="h-3 w-3" />
                        <span>Plan / Add Role</span>
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            )}
          </div>
        )}

        {/* TAB 2: BUSINESS SOLUTIONS (11 Solutions) */}
        {tab === 'solutions' && (
          <div className="space-y-4" data-server-panel="solutions">
            <div
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] px-4 py-3"
            >
              <div>
                <h3 className="text-[13px] font-semibold text-white">Business Solutions (&ldquo;The Suite&rdquo;)</h3>
                <p className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                  All 6 Apache-2.0 OccupySaaS apps + Discourse Free Forever, plus optional flat per-server add-ons. Every route defaults to Private LAN/Mesh TLS.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" />
                  <input
                    aria-label="Filter business solutions"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search solutions..."
                    className={`w-44 rounded-lg border border-white/[0.09] bg-black/35 py-1.5 pl-8 pr-2.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  />
                </label>
                {onOpenWindow && (
                  <button
                    type="button"
                    onClick={() => onOpenWindow('occupysaas')}
                    className={`flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/22 ${FOCUS_RING}`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Interactive OccupySaaS CRUD Workspace →</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live OccupySaaS Systemd Units + SMB Field Kit + AitherOne Office & Proton Launchers */}
            <section
              data-server-native-suites="true"
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="space-y-3 rounded-xl border border-white/[0.08] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-[11.5px] font-semibold uppercase tracking-wider text-sky-200">
                    Live OccupySaaS Systemd Units · SMB Field Kit · Office &amp; Proton
                  </h4>
                  <p className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                    {platformUnitsLive
                      ? `Live host telemetry (${platformUnits.filter((u) => u.active || u.port_open).length}/${platformUnits.length} active)`
                      : 'Static Preview · Connect local server bridge for live host systemd status'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    data-server-launch-aitherone="true"
                    disabled={busy === 'suite:aitherone'}
                    onClick={() => void handleLaunchSuiteApp('aitherone')}
                    className={`rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 font-semibold text-sky-200 transition-colors hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    AitherOne Office Suite
                  </button>
                  <button
                    type="button"
                    data-server-launch-proton="true"
                    disabled={busy === 'suite:proton'}
                    onClick={() => void handleLaunchSuiteApp('proton')}
                    className={`rounded-lg border border-violet-400/35 bg-violet-500/12 px-2.5 py-1.5 font-semibold text-violet-200 transition-colors hover:bg-violet-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    Proton Suite
                  </button>
                </div>
              </div>

              {platformUnits.length > 0 && (
                <div className="flex flex-wrap gap-1.5 font-mono text-[9.5px]" data-server-systemd-units="true">
                  {platformUnits.map((u) => (
                    <span
                      key={u.unit}
                      data-server-unit-pill={u.unit}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${
                        u.active || u.port_open
                          ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                          : 'border-white/[0.08] bg-black/35 text-[var(--dg-muted,#7b8ba1)]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          u.active || u.port_open ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]' : 'bg-slate-600'
                        }`}
                      />
                      <span>{u.unit}</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px]">
                <span className="text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">SMB Field Kit:</span>
                {SERVER_SMB_FIELD_KITS.map((kit) => (
                  <button
                    key={kit.id}
                    type="button"
                    data-server-smb-kit={kit.id}
                    disabled={busy === `kit:${kit.id}`}
                    onClick={() => void handleLaunchSmbKit(kit.id, kit.label)}
                    title={kit.hint}
                    className={`rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-amber-100 transition-colors hover:border-amber-400/55 hover:bg-amber-500/20 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    {busy === `kit:${kit.id}` ? '…' : kit.label}
                  </button>
                ))}
              </div>
            </section>

            {(selectedBrick || catalogSearch.trim()) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3.5 py-2 font-mono text-[10.5px] text-sky-200">
                <span>
                  Showing {filteredSolutions.length} of {catalog.solutions.length} solutions
                  {selectedBrick ? ` · brick: ${selectedBrick}` : ''}
                  {catalogSearch.trim() ? ` · query: "${catalogSearch.trim()}"` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrick(null)
                    setCatalogSearch('')
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border border-sky-400/40 px-2 py-0.5 text-[10px] hover:bg-sky-500/20 ${FOCUS_RING}`}
                >
                  <span>Clear filters</span>
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {filteredSolutions.length === 0 ? (
              <div
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] p-5 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]"
              >
                <span>No Business Solutions match your current filter.</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrick(null)
                    setCatalogSearch('')
                  }}
                  className={`rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-white hover:bg-white/[0.09] ${FOCUS_RING}`}
                >
                  Show all solutions
                </button>
              </div>
            ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredSolutions.map((sol: ServerBusinessSolution) => {
                const isCore = sol.license === 'core'
                const currentExposure = normalizeServerExposureMode(
                  exposureOverrides[sol.id] ||
                    exposureEntries.find((e) => e.item_id === sol.id)?.mode ||
                    sol.exposure,
                )
                const expMeta = EXPOSURE_META[currentExposure]
                return (
                  <div
                    key={sol.id}
                    data-server-solution-card={sol.id}
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] p-4 transition-colors duration-150 hover:border-white/[0.16]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                sol.healthy
                                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]'
                                  : sol.deployed
                                    ? 'bg-amber-400'
                                    : 'bg-slate-500'
                              }`}
                            />
                            <h4 className="text-[13px] font-semibold text-white">{sol.name}</h4>
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] text-sky-300/90">
                            Replaces {sol.replaces}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase ${
                            isCore
                              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                              : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                          }`}
                        >
                          {isCore ? 'FREE CORE' : sol.license}
                        </span>
                      </div>

                      <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{sol.summary}</p>

                      {(() => {
                        const unit = findUnitForSolution(sol)
                        if (!unit) return null
                        return (
                          <div className="mt-2 flex items-center gap-1.5 font-mono text-[9.5px]">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 ${
                                unit.active || unit.port_open
                                  ? 'bg-emerald-500/12 text-emerald-200'
                                  : 'bg-white/[0.05] text-[var(--dg-muted,#7b8ba1)]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  unit.active || unit.port_open ? 'bg-emerald-400' : 'bg-slate-500'
                                }`}
                              />
                              <span>{unit.unit}</span>
                            </span>
                            <span className="uppercase text-[var(--dg-muted,#7b8ba1)]">
                              {unit.state || (unit.active ? 'active' : 'preview')}
                            </span>
                          </div>
                        )
                      })()}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/[0.07] bg-black/35 px-2.5 py-1.5 font-mono text-[9.5px]">
                        <span className="truncate text-sky-300">
                          {sol.subdomain}.{internalDomain}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[8.5px] font-semibold ${expMeta.badgeClass}`}>
                          {expMeta.label}
                        </span>
                      </div>

                      {/* Inline Exposure Switcher — always triggers Dry-Run Diff before applying */}
                      <div className="mt-2 flex items-center gap-1 font-mono text-[9.5px]">
                        <span className="text-[var(--dg-muted,#7b8ba1)]">Exposure:</span>
                        {(['private', 'public-acme', 'public-tunnel'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            data-server-solution-exposure={`${sol.id}:${m}`}
                            onClick={() => void openDryRunExposure(sol.id, m)}
                            className={`rounded-md border px-1.5 py-0.5 transition-colors ${FOCUS_RING} ${
                              currentExposure === m
                                ? 'border-sky-400/50 bg-sky-500/15 font-semibold text-white'
                                : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200'
                            }`}
                          >
                            {EXPOSURE_META[m].shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                      <button
                        type="button"
                        data-server-plan-solution={sol.id}
                        onClick={() =>
                          void openDryRunPlan({
                            title: `Plan Business Solution · ${sol.name}`,
                            subtitle: `Replaces ${sol.replaces} · Auto-resolves requires_roles (${sol.requires_roles.join(', ')})`,
                            items: [sol.id],
                          })
                        }
                        className={`flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 font-semibold text-sky-200 transition-colors hover:bg-sky-500/22 ${FOCUS_RING}`}
                      >
                        <Plus className="h-3 w-3" />
                        <span>Plan &amp; Add</span>
                      </button>
                      {onOpenWindow && (
                        <button
                          type="button"
                          onClick={() => handleOpenSolution(sol)}
                          className={`flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 text-slate-200 transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
                        >
                          <Play className="h-2.5 w-2.5" />
                          <span>Open App</span>
                        </button>
                      )}
                      <span className="ml-auto text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                        {sol.ram_mb}M · {sol.disk_gb}G
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
            )}
          </div>
        )}

        {/* TAB 3: 1-CLICK COMPANY BLUEPRINTS (4 Blueprints) */}
        {tab === 'blueprints' && (
          <div className="space-y-4" data-server-panel="blueprints">
            <div
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="rounded-xl border border-sky-400/25 px-4 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-semibold text-white">1-Click Sovereign Company Blueprints</h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Deploy an entire business infrastructure in one audited plan — ZeroAuthy DC, Caddy *.{internalDomain} TLS, Backups &amp; Solutions. Always previews Dry-Run first.
                  </p>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[9.5px] text-emerald-200">
                  Dry-Run Mandatory Before Apply
                </span>
              </div>
            </div>

            <div className="grid gap-3.5 md:grid-cols-2">
              {catalog.blueprints.map((bp: ServerBlueprint) => (
                <div
                  key={bp.id}
                  data-server-blueprint-card={bp.id}
                  style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.09] p-4 transition-colors duration-150 hover:border-sky-400/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-[14px] font-semibold text-white">{bp.label}</h4>
                        {bp.audience && (
                          <div className="mt-0.5 font-mono text-[10px] text-sky-300">{bp.audience}</div>
                        )}
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] font-semibold ${
                          bp.free_core_only
                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                            : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                        }`}
                      >
                        {bp.free_core_only ? '100% FREE CORE' : `CORE + ${(bp.required_addons || []).join(', ')}`}
                      </span>
                    </div>

                    <p className="mt-2 text-[12px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{bp.description}</p>

                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/35 px-2.5 py-1 font-mono text-[10px] text-slate-200">
                      <HardDrive className="h-3 w-3 text-sky-400" />
                      <span>
                        {bp.footprint ||
                          `${bp.min_vcpu} vCPU / ${Math.max(4, Math.ceil((bp.total_ram_mb || 4096) / 1024))} GiB RAM · ${
                            bp.free_core_only ? '100% Free Core' : 'Core + Add-On'
                          }`}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 font-mono text-[9.5px]">
                      <div>
                        <div className="mb-1 text-[9px] uppercase tracking-wider text-[var(--dg-muted,#7b8ba1)]">
                          Core Roles ({bp.roles.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {bp.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-sky-200"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 text-[9px] uppercase tracking-wider text-[var(--dg-muted,#7b8ba1)]">
                          Business Solutions ({bp.solutions.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {bp.solutions.map((s) => (
                            <span
                              key={s}
                              className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-sky-200"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-white/[0.08] pt-3 font-mono text-[10.5px]">
                    <button
                      type="button"
                      data-server-plan-blueprint={bp.id}
                      onClick={() =>
                        void openDryRunPlan({
                          title: `Blueprint Dry-Run · ${bp.label}`,
                          subtitle:
                            bp.footprint ||
                            `${bp.min_vcpu} vCPU / ${Math.max(4, Math.ceil((bp.total_ram_mb || 4096) / 1024))} GiB RAM`,
                          blueprintId: bp.id,
                          items: [...bp.roles, ...bp.solutions],
                        })
                      }
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3 py-2 font-semibold text-sky-100 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      <span>Preview Plan (Dry-Run) → Deploy Blueprint</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: DOMAIN & WORKSTATIONS ("Active Directory + GPO") */}
        {tab === 'domain' && (
          <div className="space-y-4" data-server-panel="domain">
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Generate Join Code Form */}
              <form
                onSubmit={handleMintJoinCode}
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="space-y-3 rounded-xl border border-white/[0.08] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                      <KeyRound className="h-3.5 w-3.5 text-sky-400" />
                      <span>1-Code Workstation Domain Join</span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Mint an awseal-signed Join Code for Linux awnix-oobe &amp; Electron Desk (auto-installs Org Internal CA + ZeroAuthy SSO + awsettings GPO).
                    </p>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 font-mono text-[10.5px]">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Label / Cohort</span>
                    <input
                      value={joinLabel}
                      onChange={(e) => setJoinLabel(e.target.value)}
                      placeholder="New Hires Q1"
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">TTL (minutes)</span>
                    <input
                      type="number"
                      min={5}
                      max={10080}
                      value={joinTtl}
                      onChange={(e) => setJoinTtl(Number(e.target.value))}
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Max Uses</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={joinMaxUses}
                      onChange={(e) => setJoinMaxUses(Number(e.target.value))}
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">GPO Profile</span>
                    <select
                      value={joinProfile}
                      onChange={(e) => setJoinProfile(e.target.value)}
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    >
                      <option value="default-workstation">default-workstation</option>
                      <option value="engineering-sovereign">engineering-sovereign</option>
                      <option value="strict-regulated">strict-regulated</option>
                      <option value="kiosk-field">kiosk-field</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 self-end rounded-lg border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-slate-200">
                    <input
                      type="checkbox"
                      checked={joinIncludeMesh}
                      onChange={(e) => setJoinIncludeMesh(e.target.checked)}
                      className="accent-sky-400"
                    />
                    <span>Enroll AitherMesh Tailnet</span>
                  </label>
                </div>

                <button
                  type="submit"
                  data-server-mint-join-code="true"
                  disabled={busy === 'mint_code'}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-mono text-xs font-bold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-50 ${FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  {busy === 'mint_code' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Generate Join Code</span>
                </button>
              </form>

              {/* Issued Join Code Display + QR + Copy Code + Copy CLI */}
              <div
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="flex flex-col justify-between rounded-xl border border-sky-400/25 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                      <QrCode className="h-3.5 w-3.5" />
                      <span>{latestJoinCode ? 'Active Signed Join Bundle' : 'Join Code Preview Format'}</span>
                    </span>
                    <span className="rounded-full border border-white/[0.10] bg-black/40 px-2 py-0.5 font-mono text-[9px] text-slate-300">
                      {latestJoinCode ? `${latestJoinCode.uses}/${latestJoinCode.max_uses} uses` : 'awseal HMAC-SHA256'}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
                    <JoinCodeQrMatrix payload={activeQrPayload} />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div
                        data-server-join-code-value="true"
                        className="rounded-lg border border-sky-400/35 bg-black/50 px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-sky-200"
                      >
                        {activeCodeDisplay}
                      </div>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => copyText('join_code', activeCodeDisplay)}
                          className={`flex flex-1 items-center justify-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                        >
                          {copiedKey === 'join_code' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedKey === 'join_code' ? 'Copied Code' : 'Copy Code'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText('join_cli', activeCliCommand)}
                          className={`flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                        >
                          {copiedKey === 'join_cli' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedKey === 'join_cli' ? 'Copied CLI' : 'Copy 1-Line CLI'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <details className="dg-server-details mt-3 rounded-lg border border-white/[0.07] bg-black/35">
                  <summary className={`flex cursor-pointer list-none items-center justify-between px-3 py-1.5 text-[10.5px] text-[var(--dg-muted,#7b8ba1)] hover:text-slate-200 ${FOCUS_RING} rounded-lg`}>
                    <span>Details · Enrollment CLI command</span>
                    <ChevronDown className="dg-server-chevron h-3.5 w-3.5 transition-transform duration-150" />
                  </summary>
                  <pre className="overflow-x-auto border-t border-white/[0.06] px-3 py-2 font-mono text-[10px] text-slate-300">
                    {activeCliCommand}
                  </pre>
                </details>
              </div>
            </div>

            {/* Active Join Codes + Enrolled Workstations */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="rounded-xl border border-white/[0.08] p-4"
              >
                <h4 className="mb-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-300">
                  Active Join Codes ({joinCodes.length})
                </h4>
                {joinCodes.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/30 p-3.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    <span>
                      {bridgeOffline
                        ? 'Connect your local server bridge to issue and revoke signed join codes.'
                        : 'No active join codes yet. Mint one above to enroll workstations.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('join_cli', activeCliCommand)}
                      className={`shrink-0 rounded-md border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Copy Preview CLI
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {joinCodes.map((jc) => (
                      <div
                        key={jc.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-black/35 px-3 py-2 font-mono text-[10.5px]"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sky-200">{jc.code}</div>
                          <div className="truncate text-[9.5px] text-slate-400">
                            {jc.label} · {jc.uses}/{jc.max_uses} uses · {jc.gpo_profile} · {jc.status}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={jc.status === 'revoked' || busy === `revoke:${jc.id}`}
                          onClick={() => void handleRevokeJoinCode(jc.id)}
                          className={`flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2 py-1 text-[10px] text-rose-200 hover:bg-rose-500/22 disabled:opacity-40 ${FOCUS_RING}`}
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="rounded-xl border border-white/[0.08] p-4"
              >
                <h4 className="mb-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-300">
                  Enrolled Workstations ({workstations.length})
                </h4>
                {workstations.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/30 p-3.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    <span>
                      No domain-joined workstations recorded yet. Paste a Join Code in awnix-oobe or Electron Desk to enroll a PC.
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('join_code', activeCodeDisplay)}
                      className={`shrink-0 rounded-md border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Copy Code Format
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[10px]">
                      <thead>
                        <tr className="border-b border-white/[0.08] text-slate-400">
                          <th className="py-1.5 pr-2">Hostname</th>
                          <th className="py-1.5 pr-2">User / OS</th>
                          <th className="py-1.5 pr-2">GPO</th>
                          <th className="py-1.5">Trust</th>
                        </tr>
                      </thead>
                      <tbody>
                        {workstations.map((ws) => (
                          <tr key={ws.id} className="border-b border-white/[0.05] text-slate-200">
                            <td className="py-1.5 pr-2 font-semibold text-white">{ws.hostname}</td>
                            <td className="py-1.5 pr-2 text-slate-300">
                              {ws.user} · {ws.os_name}
                            </td>
                            <td className="py-1.5 pr-2 text-sky-300">{ws.gpo_profile}</td>
                            <td className="py-1.5">
                              <span className={ws.ca_trusted ? 'text-emerald-300' : 'text-amber-300'}>
                                {ws.ca_trusted ? 'CA Trusted' : 'Pending'}
                                {ws.mesh_enrolled ? ' · Mesh' : ''}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            {/* Interactive awsettings Group Policy (GPO) Toggles */}
            <section
              data-server-gpo-panel="true"
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="rounded-xl border border-white/[0.08] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Sliders className="h-3.5 w-3.5 text-sky-400" />
                    <span>awsettings Group Policy (GPO) Baseline</span>
                  </h4>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Synced automatically to every domain-joined workstation on enrollment and check-in.
                  </p>
                </div>
                <button
                  type="button"
                  data-server-save-gpo="true"
                  disabled={
                    busy === 'save_gpo' ||
                    (Boolean((gpo.awpatch_signer_pubkey || '').trim()) &&
                      !isValidEd25519Hex(gpo.awpatch_signer_pubkey || ''))
                  }
                  onClick={() => void handleSaveGpo()}
                  className={`flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{busy === 'save_gpo' ? 'Saving…' : 'Save GPO'}</span>
                </button>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10.5px]">
                <label className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <input
                    type="checkbox"
                    checked={gpo.trust_org_ca}
                    onChange={(e) => setGpo((p) => ({ ...p, trust_org_ca: e.target.checked }))}
                    className="mt-0.5 accent-sky-400"
                  />
                  <div>
                    <div className="font-semibold text-white">trust_org_ca</div>
                    <div className="text-[9.5px] text-slate-400">Auto-trust *.{internalDomain} Internal CA</div>
                  </div>
                </label>

                <label className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <input
                    type="checkbox"
                    checked={gpo.require_awdit}
                    onChange={(e) => setGpo((p) => ({ ...p, require_awdit: e.target.checked }))}
                    className="mt-0.5 accent-sky-400"
                  />
                  <div>
                    <div className="font-semibold text-white">require_awdit</div>
                    <div className="text-[9.5px] text-slate-400">Tamper-evident audit trail on all mutations</div>
                  </div>
                </label>

                <label className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <input
                    type="checkbox"
                    checked={gpo.allow_cloud_byok}
                    onChange={(e) => setGpo((p) => ({ ...p, allow_cloud_byok: e.target.checked }))}
                    className="mt-0.5 accent-sky-400"
                  />
                  <div>
                    <div className="font-semibold text-white">allow_cloud_byok</div>
                    <div className="text-[9.5px] text-slate-400">Allow workstation cloud BYOK escalation</div>
                  </div>
                </label>

                <label className="space-y-1 rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <span className="block font-semibold text-white">ai_routing_mode</span>
                  <select
                    aria-label="GPO AI routing mode"
                    value={gpo.ai_routing_mode}
                    onChange={(e) =>
                      setGpo((p) => ({ ...p, ai_routing_mode: e.target.value as RoutingMode }))
                    }
                    className={`w-full rounded-md border border-white/[0.12] bg-black/60 px-2 py-1 text-[10.5px] text-sky-200 outline-none ${FOCUS_RING}`}
                  >
                    <option value="local_only">local_only ($0 strict)</option>
                    <option value="local_first">local_first (recommended)</option>
                    <option value="hybrid_fusion">hybrid_fusion</option>
                  </select>
                </label>
              </div>

              {/* awpatch Signer Pin & Enforcement Mode GPO */}
              <div
                data-server-gpo-awpatch="true"
                className="mt-3 grid gap-2.5 rounded-xl border border-sky-400/25 bg-black/35 p-3 font-mono text-[10.5px] sm:grid-cols-3"
              >
                <label className="space-y-1">
                  <span className="block font-semibold text-sky-200">awpatch_mode</span>
                  <span className="block text-[9px] text-slate-400">
                    Workstation cryptographic patch enforcement
                  </span>
                  <select
                    aria-label="GPO awpatch enforcement mode"
                    value={gpo.awpatch_mode || 'enforce'}
                    onChange={(e) =>
                      setGpo((p) => ({ ...p, awpatch_mode: e.target.value as ServerPatchMode }))
                    }
                    className={`w-full rounded-md border border-white/[0.12] bg-black/60 px-2 py-1 text-[10.5px] text-sky-200 outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                  >
                    <option value="enforce">enforce (fail-closed)</option>
                    <option value="audit">audit (log-only)</option>
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sky-200">awpatch_signer_pubkey</span>
                    {activeSignerKey && (
                      <button
                        type="button"
                        onClick={() =>
                          setGpo((p) => ({ ...p, awpatch_signer_pubkey: activeSignerKey }))
                        }
                        className={`rounded border border-sky-400/35 bg-sky-500/12 px-1.5 py-0.5 text-[9px] text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                      >
                        Pin Active Signer
                      </button>
                    )}
                  </div>
                  <span className="block text-[9px] text-slate-400">
                    Pinned 64-hex Ed25519 awseal public key synced to joined workstations
                  </span>
                  <input
                    aria-label="GPO awpatch signer public key"
                    value={gpo.awpatch_signer_pubkey || ''}
                    onChange={(e) =>
                      setGpo((p) => ({ ...p, awpatch_signer_pubkey: e.target.value.trim() }))
                    }
                    placeholder="64-hex Ed25519 public key (auto-populated from live awpatch status)"
                    aria-invalid={
                      Boolean((gpo.awpatch_signer_pubkey || '').trim()) &&
                      !isValidEd25519Hex(gpo.awpatch_signer_pubkey || '')
                    }
                    className={`w-full rounded-md border bg-black/60 px-2.5 py-1 text-[10.5px] text-sky-200 outline-none ${FOCUS_RING} ${
                      Boolean((gpo.awpatch_signer_pubkey || '').trim()) &&
                      !isValidEd25519Hex(gpo.awpatch_signer_pubkey || '')
                        ? 'border-rose-400/55'
                        : 'border-white/[0.12] focus:border-sky-400/50'
                    }`}
                  />
                  {Boolean((gpo.awpatch_signer_pubkey || '').trim()) && (
                    <span
                      className={`block text-[9.5px] ${
                        isValidEd25519Hex(gpo.awpatch_signer_pubkey || '')
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {isValidEd25519Hex(gpo.awpatch_signer_pubkey || '')
                        ? 'Valid 64-hex Ed25519 public key'
                        : 'Expected exactly 64 hexadecimal characters (0-9, a-f).'}
                    </span>
                  )}
                </label>
              </div>

              <div className="mt-3">
                <div className="mb-1.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                  pinned_apps (auto-pinned on joined workstations)
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {GPO_APP_CHOICES.map((app) => {
                    const active = gpo.pinned_apps.includes(app.id)
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => togglePinnedApp(app.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 transition-colors ${FOCUS_RING} ${
                          active
                            ? 'border-emerald-400/45 bg-emerald-500/12 font-semibold text-emerald-100'
                            : 'border-white/[0.08] bg-black/35 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {active ? <Check className="h-3 w-3 text-emerald-300" /> : <Plus className="h-3 w-3" />}
                        <span>{app.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: INGRESS & CADDY (Split-Horizon Subdomains + Exposure + Collapsible Caddyfile) */}
        {tab === 'ingress' && (
          <div className="space-y-4" data-server-panel="ingress">
            {/* Domain Controls */}
            <div
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="grid gap-3 rounded-xl border border-white/[0.08] p-4 sm:grid-cols-2 font-mono text-[11px]"
            >
              <label className="space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Internal Split-Horizon Domain (Org CA)</span>
                <input
                  aria-label="Internal domain"
                  value={internalDomain}
                  onChange={(e) => setInternalDomain(e.target.value.trim().toLowerCase())}
                  placeholder="acme.internal"
                  className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-3 py-1.5 text-xs text-sky-200 outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Optional Public Domain (ACME / Tunnel)</span>
                <input
                  aria-label="Public domain"
                  value={publicDomain}
                  onChange={(e) => setPublicDomain(e.target.value.trim().toLowerCase())}
                  placeholder="acme.com (optional — apps stay private by default)"
                  className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-3 py-1.5 text-xs text-sky-200 outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                />
              </label>
            </div>

            {/* Split-Horizon Subdomain Table */}
            <section
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="overflow-hidden rounded-xl border border-white/[0.08]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <Network className="h-3.5 w-3.5 text-sky-400" />
                  <span>Split-Horizon Subdomain Routing</span>
                </div>
                <span className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                  Switching exposure opens Dry-Run Caddyfile Diff + awdit confirmation
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[10.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.07] bg-black/30 text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                      <th className="px-4 py-2">Service</th>
                      <th className="px-3 py-2">Internal FQDN</th>
                      <th className="px-3 py-2">TLS Mode</th>
                      <th className="px-4 py-2">Exposure</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exposureEntries.map((entry) => (
                      <tr
                        key={entry.item_id}
                        data-server-ingress-row={entry.item_id}
                        className="border-b border-white/[0.05] hover:bg-white/[0.02]"
                      >
                        <td className="px-4 py-2.5 font-semibold text-white">{entry.name}</td>
                        <td className="px-3 py-2.5 text-sky-300">
                          {entry.subdomain}.{internalDomain}
                        </td>
                        <td className="px-3 py-2.5 text-[10px] text-slate-300">{entry.tls_label}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1">
                            {(['private', 'public-acme', 'public-tunnel'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                data-server-exposure-btn={`${entry.item_id}:${m}`}
                                onClick={() => void openDryRunExposure(entry.item_id, m)}
                                className={`rounded-md border px-2 py-0.5 text-[9.5px] transition-colors ${FOCUS_RING} ${
                                  entry.mode === m
                                    ? EXPOSURE_META[m].badgeClass + ' font-semibold'
                                    : 'border-white/[0.08] bg-black/35 text-slate-400 hover:border-white/20 hover:text-slate-200'
                                }`}
                              >
                                {EXPOSURE_META[m].shortLabel}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Collapsible Rendered Caddyfile Preview (raw config tucked behind Details) */}
            <details
              data-server-caddyfile-details="true"
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="dg-server-details overflow-hidden rounded-xl border border-white/[0.08]"
            >
              <summary
                className={`flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-[12px] font-medium text-sky-200 transition-colors hover:bg-white/[0.02] ${FOCUS_RING}`}
              >
                <span className="flex items-center gap-2">
                  <span>Details · Caddyfile Preview (Split-Horizon TLS)</span>
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                    {exposureEntries.length} route blocks
                  </span>
                </span>
                <ChevronDown className="dg-server-chevron h-4 w-4 text-[var(--dg-muted,#7b8ba1)] transition-transform duration-150" />
              </summary>
              <div className="border-t border-white/[0.07] p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    Auto-generated split-horizon Caddy config for *.{internalDomain}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('caddyfile', renderedCaddyfile)}
                    className={`flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    {copiedKey === 'caddyfile' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === 'caddyfile' ? 'Copied' : 'Copy Caddyfile'}</span>
                  </button>
                </div>
                <pre
                  data-server-caddyfile-preview="true"
                  className="max-h-72 overflow-auto rounded-lg border border-white/[0.07] bg-[#06080d] p-3 font-mono text-[10.5px] leading-relaxed text-sky-200"
                >
                  {renderedCaddyfile}
                </pre>
              </div>
            </details>
          </div>
        )}

        {/* TAB 6: PATCHES (awpatch / Cryptographic WSUS) */}
        {tab === 'patches' && (
          <div className="space-y-4" data-server-panel="patches">
            {/* Cryptographic Status Header */}
            <section
              data-server-patches-header="true"
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="rounded-xl border border-white/[0.08] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                      <ShieldCheck className="h-4 w-4 text-sky-400" />
                      <span>Patches (awpatch) · Cryptographic WSUS Control Plane</span>
                    </h3>
                    <span
                      data-server-awseal-badge={localPolicy?.awseal_verified ? 'verified' : 'unverified'}
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                        localPolicy?.awseal_verified
                          ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                          : 'border-rose-400/45 bg-rose-500/12 text-rose-200'
                      }`}
                    >
                      {localPolicy?.awseal_verified ? 'awseal Ed25519 · VERIFIED' : 'awseal Ed25519 · UNVERIFIED'}
                    </span>
                    <span
                      data-server-patch-mode={patchStatus.mode || localPolicy?.mode || 'audit'}
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                        (patchStatus.mode || localPolicy?.mode) === 'enforce'
                          ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                          : 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                      }`}
                    >
                      mode: {patchStatus.mode || localPolicy?.mode || 'audit'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Fail-closed Ed25519 awseal signatures + RED→PATCH→GREEN proof receipts, approval-gated prod rollouts (awdecide), 1-click atomic rollback snapshots, and signed .awpack workstation feeds.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    data-server-patch-verify-quick="true"
                    disabled={busy === 'patch_verify'}
                    onClick={() => void handleVerifyPatch()}
                    className={`flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/12 px-2.5 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    {busy === 'patch_verify' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <FileCheck2 className="h-3 w-3" />
                    )}
                    <span>Verify Active Bundle</span>
                  </button>
                  <button
                    type="button"
                    data-server-patch-rollback-latest="true"
                    onClick={() => void openDryRunPatchRollback()}
                    className={`flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/22 ${FOCUS_RING}`}
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Dry-Run Rollback Latest</span>
                  </button>
                </div>
              </div>

              {!bridgeOffline && patchStatus.available === false && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/12 px-3 py-2 font-mono text-[10px] text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    awpatch CLI binary was not detected on this host ({patchStatus.detail || 'available: false'}). Install awpatch or enable the patch-awpatch Core Role to activate live verification &amp; rollouts.
                  </span>
                </div>
              )}

              {/* Telemetry Grid */}
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10px]">
                <div className="rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Active Bundle ID</div>
                  <div className="mt-0.5 truncate font-bold text-white" title={localPolicy?.bundle_id || ''}>
                    {localPolicy?.bundle_id || 'none'}
                  </div>
                  <div className="mt-0.5 text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                    {localPolicy?.updated_utc || 'No live bundle timestamp'}
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Active Rules &amp; Policy Dir</div>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-sm font-bold text-sky-300">{localPolicy?.rules_count ?? 0}</span>
                    <span className="text-[9.5px] text-slate-300">verified rules</span>
                  </div>
                  <div className="truncate text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                    {localPolicy?.policy_dir || '/etc/aither/microsec-rules'}
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <div className="flex items-center justify-between text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                    <span>Signer Pubkey (Ed25519)</span>
                    {activeSignerKey && (
                      <button
                        type="button"
                        onClick={() => copyText('patch_signer', activeSignerKey)}
                        className={`text-sky-300 hover:text-sky-200 ${FOCUS_RING} rounded`}
                      >
                        {copiedKey === 'patch_signer' ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                  <div
                    className="mt-0.5 truncate font-semibold text-sky-200"
                    title={activeSignerKey || 'No signer key detected'}
                  >
                    {truncateHex(activeSignerKey, 14, 8)}
                  </div>
                  <div className="mt-0.5 truncate text-[9px] text-[var(--dg-muted,#7b8ba1)]" title={localPolicy?.tree_digest || ''}>
                    tree: {truncateHex(localPolicy?.tree_digest, 12, 8)}
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.08] bg-black/35 p-2.5">
                  <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">AitherThreatFeed</div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-bold">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        patchStatus.signed_patches_endpoint?.available
                          ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]'
                          : 'bg-amber-400'
                      }`}
                    />
                    <span
                      className={
                        patchStatus.signed_patches_endpoint?.available
                          ? 'text-emerald-200'
                          : 'text-amber-200'
                      }
                    >
                      {patchStatus.signed_patches_endpoint?.available
                        ? 'Feed Online'
                        : bridgeOffline
                          ? 'Static Preview'
                          : 'Local Policy Only'}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                    {(patchStatus.hosts || []).length} host(s) · {(patchStatus.deployments || []).length} deploy(s)
                  </div>
                </div>
              </div>
            </section>

            {/* Live aw* Brick Stack Health Strip */}
            {renderBrickHealthStrip('patches')}

            {/* 3 Core Patch Operations: Verify, Approval-Gated Rollout, Export .awpack */}
            <div className="grid gap-4 lg:grid-cols-3">
              {/* 1. Cryptographic Bundle Verification (Read-only Form) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (patchVerifyExpectKey.trim() && !isValidEd25519Hex(patchVerifyExpectKey)) return
                  void handleVerifyPatch()
                }}
                data-server-patch-verify-card="true"
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="flex flex-col justify-between space-y-3 rounded-xl border border-white/[0.08] p-4 font-mono text-[10.5px]"
              >
                <div className="space-y-2.5">
                  <div>
                    <h4 className="flex items-center gap-1.5 font-sans text-[13px] font-semibold text-white">
                      <FileCheck2 className="h-3.5 w-3.5 text-sky-400" />
                      <span>Verify Bundle (awseal + RED→PATCH→GREEN)</span>
                    </h4>
                    <p className="mt-0.5 font-sans text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Read-only fail-closed check of Ed25519 signature, file tree digest &amp; exploit-to-fix proof receipts.
                    </p>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Source (optional URL / dir / .awpack)</span>
                    <input
                      aria-label="Patch verify source"
                      value={patchVerifySource}
                      onChange={(e) => setPatchVerifySource(e.target.value)}
                      placeholder="/etc/aither/microsec-rules (blank = live feed)"
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-[10.5px] text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Expect Signer Key (optional 64-hex)</span>
                      {(gpo.awpatch_signer_pubkey || activeSignerKey) && (
                        <button
                          type="button"
                          onClick={() =>
                            setPatchVerifyExpectKey(gpo.awpatch_signer_pubkey || activeSignerKey)
                          }
                          className={`text-[9px] text-sky-300 hover:text-sky-200 ${FOCUS_RING} rounded`}
                        >
                          Use pinned
                        </button>
                      )}
                    </div>
                    <input
                      aria-label="Expected Ed25519 signer public key"
                      value={patchVerifyExpectKey}
                      onChange={(e) => setPatchVerifyExpectKey(e.target.value.trim())}
                      placeholder="64-hex Ed25519 public key"
                      aria-invalid={Boolean(patchVerifyExpectKey.trim()) && !isValidEd25519Hex(patchVerifyExpectKey)}
                      className={`w-full rounded-lg border bg-black/40 px-2.5 py-1.5 text-[10.5px] text-sky-200 outline-none ${FOCUS_RING} ${
                        Boolean(patchVerifyExpectKey.trim()) && !isValidEd25519Hex(patchVerifyExpectKey)
                          ? 'border-rose-400/55'
                          : 'border-white/[0.10] focus:border-sky-400/50'
                      }`}
                    />
                    {Boolean(patchVerifyExpectKey.trim()) && !isValidEd25519Hex(patchVerifyExpectKey) && (
                      <span className="block text-[9.5px] text-rose-300">
                        Enter a 64-character hexadecimal Ed25519 public key.
                      </span>
                    )}
                  </label>

                  <label className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-slate-200">
                    <input
                      type="checkbox"
                      checked={patchRequireRpg}
                      onChange={(e) => setPatchRequireRpg(e.target.checked)}
                      className="accent-sky-400"
                    />
                    <span>Require RED→PATCH→GREEN proof receipts</span>
                  </label>

                  {patchVerifyResult && (() => {
                    const details = patchVerifyResult.result || patchVerifyResult
                    const sigOk = details.signature_ok ?? patchVerifyResult.signature_ok ?? patchVerifyResult.verified
                    const rpgOk = details.red_patch_green_ok ?? patchVerifyResult.red_patch_green_ok ?? details.red_patch_green?.ok
                    const rpg = details.red_patch_green || patchVerifyResult.red_patch_green
                    const digest = details.tree_digest || patchVerifyResult.tree_digest
                    const errList = details.errors?.length ? details.errors : patchVerifyResult.errors || (patchVerifyResult.error ? [patchVerifyResult.error] : [])
                    return (
                      <div
                        data-server-patch-verify-result="true"
                        className={`rounded-lg border p-2.5 text-[9.5px] ${
                          patchVerifyResult.ok
                            ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                            : 'border-rose-400/40 bg-rose-500/12 text-rose-100'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span>{patchVerifyResult.ok ? 'VERIFIED PASS' : 'VERIFICATION FAILED CLOSED'}</span>
                          <span>
                            sig:{sigOk ? 'ok' : 'fail'} · rpg:{rpgOk ? 'ok' : 'fail'}
                          </span>
                        </div>
                        {rpg && (
                          <div className="mt-1 text-slate-200">
                            RED→PATCH→GREEN: {rpg.verified_count ?? 0}/{rpg.patch_count ?? 0} verified
                          </div>
                        )}
                        {digest && (
                          <div className="mt-0.5 truncate text-slate-300">
                            digest: {truncateHex(digest, 14, 10)}
                          </div>
                        )}
                        {errList.length > 0 && (
                          <div className="mt-1 text-rose-200">{errList[0]}</div>
                        )}
                      </div>
                    )
                  })()}
                </div>

                <button
                  type="submit"
                  data-server-patch-verify-btn="true"
                  disabled={
                    busy === 'patch_verify' ||
                    (Boolean(patchVerifyExpectKey.trim()) && !isValidEd25519Hex(patchVerifyExpectKey))
                  }
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-[11px] font-bold text-sky-100 transition-colors hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                >
                  {busy === 'patch_verify' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>Run Cryptographic Verify</span>
                </button>
              </form>

              {/* 2. Approval-Gated Rollout (Apply Patch Form) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (prodGateBlocked) return
                  void openDryRunPatchApply()
                }}
                data-server-patch-apply-card="true"
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="flex flex-col justify-between space-y-3 rounded-xl border border-white/[0.08] p-4 font-mono text-[10.5px]"
              >
                <div className="space-y-2.5">
                  <div>
                    <h4 className="flex items-center gap-1.5 font-sans text-[13px] font-semibold text-white">
                      <Rocket className="h-3.5 w-3.5 text-sky-400" />
                      <span>Approval-Gated Rollout (Apply Patch)</span>
                    </h4>
                    <p className="mt-0.5 font-sans text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Always previews Dry-Run first. Prod ring enforces fail-closed human sign-off + Decision Card ID.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Mode</span>
                      <select
                        aria-label="Patch rollout mode"
                        value={patchApplyMode}
                        onChange={(e) => setPatchApplyMode(e.target.value as ServerPatchMode)}
                        className={`w-full rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1.5 text-[10.5px] text-sky-200 outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                      >
                        <option value="audit">audit (safe observe)</option>
                        <option value="enforce">enforce (active block)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Targets</span>
                      <input
                        aria-label="Patch rollout targets"
                        value={patchApplyTargets}
                        onChange={(e) => setPatchApplyTargets(e.target.value)}
                        placeholder="local,staging-node"
                        className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-[10.5px] text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Bundle Override (optional)</span>
                    <input
                      aria-label="Patch rollout bundle"
                      value={patchApplyBundle}
                      onChange={(e) => setPatchApplyBundle(e.target.value)}
                      placeholder="Blank = active verified feed bundle"
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-[10.5px] text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-slate-200">
                    <input
                      type="checkbox"
                      data-server-patch-include-prod="true"
                      checked={patchIncludeProd}
                      onChange={(e) => setPatchIncludeProd(e.target.checked)}
                      className="accent-amber-400"
                    />
                    <span>Include prod ring targets (approval-gated)</span>
                  </label>

                  {patchIncludeProd && (
                    <div
                      data-server-prod-approval-guard="true"
                      className="space-y-2 rounded-lg border border-amber-400/40 bg-amber-500/12 p-2.5 text-[9.5px] text-amber-100"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-amber-200">
                        <Lock className="h-3 w-3" />
                        <span>Fail-Closed Prod Approval Gate (awdecide)</span>
                      </div>
                      <label className="flex items-center gap-2 text-amber-100">
                        <input
                          type="checkbox"
                          data-server-patch-prod-approved="true"
                          checked={patchProdApproved}
                          onChange={(e) => setPatchProdApproved(e.target.checked)}
                          className="accent-amber-400"
                        />
                        <span>Explicit human sign-off confirmed (prod_approved)</span>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[9px] uppercase text-amber-200">
                          Mandatory Decision Card Approval ID (approval_card_id)
                        </span>
                        <input
                          aria-label="Decision Card Approval ID"
                          data-server-patch-approval-id="true"
                          value={patchApprovalCardId}
                          onChange={(e) => setPatchApprovalCardId(e.target.value)}
                          placeholder="dec-2026-prod-patch-001"
                          className={`w-full rounded-lg border border-amber-400/40 bg-black/55 px-2.5 py-1 text-[10.5px] text-white outline-none focus:border-amber-300 ${FOCUS_RING}`}
                        />
                      </label>
                      {prodGateBlocked && (
                        <div className="text-[9px] font-semibold text-rose-200">
                          Blocked until BOTH human sign-off and a non-empty Decision Card ID are supplied.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  data-server-patch-apply-preview="true"
                  disabled={prodGateBlocked || busy === 'patch_apply_plan'}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold text-[#07080b] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  {busy === 'patch_apply_plan' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Shield className="h-3.5 w-3.5" />
                  )}
                  <span>Preview Dry-Run Rollout → Apply</span>
                </button>
              </form>

              {/* 3. Export .awpack Supply-Chain Feed Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void openDryRunPatchExport()
                }}
                data-server-patch-export-card="true"
                style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                className="flex flex-col justify-between space-y-3 rounded-xl border border-white/[0.08] p-4 font-mono text-[10.5px]"
              >
                <div className="space-y-2.5">
                  <div>
                    <h4 className="flex items-center gap-1.5 font-sans text-[13px] font-semibold text-white">
                      <Package className="h-3.5 w-3.5 text-sky-400" />
                      <span>Export .awpack Workstation Feed</span>
                    </h4>
                    <p className="mt-0.5 font-sans text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Package verified security rules as a signed .awpack supply-chain bundle for air-gapped &amp; joined workstations.
                    </p>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Pack ID</span>
                    <input
                      aria-label="awpack Pack ID"
                      value={patchExportPackId}
                      onChange={(e) => setPatchExportPackId(e.target.value)}
                      placeholder="awpatch.rules"
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-[10.5px] text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Semver Version</span>
                    <input
                      aria-label="awpack Version"
                      value={patchExportVersion}
                      onChange={(e) => setPatchExportVersion(e.target.value)}
                      placeholder="0.1.0"
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-[10.5px] text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Source (optional)</span>
                    <input
                      aria-label="awpack Export Source"
                      value={patchExportSource}
                      onChange={(e) => setPatchExportSource(e.target.value)}
                      placeholder="Blank = active verified policy"
                      className={`w-full rounded-lg border border-white/[0.10] bg-black/40 px-2.5 py-1.5 text-[10.5px] text-white outline-none focus:border-sky-400/50 ${FOCUS_RING}`}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  data-server-patch-export-preview="true"
                  disabled={busy === 'patch_export_plan'}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-[11px] font-bold text-sky-100 transition-colors hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                >
                  {busy === 'patch_export_plan' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Package className="h-3.5 w-3.5" />
                  )}
                  <span>Preview Dry-Run Export → .awpack</span>
                </button>
              </form>
            </div>

            {/* Verified Rollback Snapshots Table */}
            <section
              data-server-patch-snapshots="true"
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="overflow-hidden rounded-xl border border-white/[0.08]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <History className="h-3.5 w-3.5 text-sky-400" />
                  <span>Verified Rollback Snapshots ({patchSnapshots.length})</span>
                </div>
                <span className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                  Every rollback re-verifies Ed25519 awseal before atomic restore · Dry-Run preview mandatory
                </span>
              </div>

              {patchSnapshots.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <span>
                    {bridgeOffline
                      ? 'Connect your local server bridge to inspect live pre-apply rollback snapshots.'
                      : 'No pre-apply snapshots recorded yet. Snapshots are captured automatically before every awpatch rollout.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void openDryRunPatchRollback()}
                    className={`shrink-0 rounded-lg border border-amber-400/35 bg-amber-500/12 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-amber-200 hover:bg-amber-500/22 ${FOCUS_RING}`}
                  >
                    Preview Rollback Flow
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-[10px]">
                    <thead>
                      <tr className="border-b border-white/[0.07] bg-black/30 text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                        <th className="px-4 py-2">Snapshot ID</th>
                        <th className="px-3 py-2">Bundle ID</th>
                        <th className="px-3 py-2">Mode</th>
                        <th className="px-3 py-2">Created (UTC)</th>
                        <th className="px-3 py-2">Tree Digest</th>
                        <th className="px-3 py-2">Reason</th>
                        <th className="px-4 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {patchSnapshots.map((snap) => (
                        <tr
                          key={snap.snapshot_id}
                          data-server-patch-snapshot-row={snap.snapshot_id}
                          className="border-b border-white/[0.05] text-slate-200 hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-2 font-semibold text-white">{snap.snapshot_id}</td>
                          <td className="px-3 py-2 text-sky-300">{snap.bundle_id || 'initial'}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[9px] uppercase ${
                                snap.mode === 'enforce'
                                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                  : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                              }`}
                            >
                              {snap.mode}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-300">{snap.created_utc}</td>
                          <td className="px-3 py-2 text-slate-400" title={snap.tree_digest}>
                            {truncateHex(snap.tree_digest, 10, 6)}
                          </td>
                          <td className="max-w-[200px] truncate px-3 py-2 text-slate-400" title={snap.reason}>
                            {snap.reason || 'pre-apply'}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <button
                              type="button"
                              data-server-patch-rollback-btn={snap.snapshot_id}
                              disabled={busy === `patch_rb_plan:${snap.snapshot_id}`}
                              onClick={() => void openDryRunPatchRollback(snap.snapshot_id)}
                              className={`inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1 text-[9.5px] font-semibold text-amber-200 hover:bg-amber-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Dry-Run Rollback</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Patch Operation Receipt */}
            {lastPatchReceipt && (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/[0.08] p-3 font-mono text-[10.5px] text-emerald-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Last Applied awpatch Action ({lastPatchReceipt.kind})</span>
                </div>
                <div className="mt-1 text-slate-300">
                  {lastPatchReceipt.summary}
                  {lastPatchReceipt.auditEventId ? ` · awdit: ${lastPatchReceipt.auditEventId}` : ''}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent Deploy Receipt */}
        {lastDeployReceipt && (
          <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/[0.08] p-3 font-mono text-[10.5px] text-emerald-200">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Last Applied Server Deployment</span>
            </div>
            <div className="mt-1 text-slate-300">
              Deployed: {(lastDeployReceipt.deployed_ids || []).join(', ') || 'none'} · Audit:{' '}
              {lastDeployReceipt.audit_event_id || 'recorded'}
              {lastDeployReceipt.caddyfile_path ? ` · Caddyfile: ${lastDeployReceipt.caddyfile_path}` : ''}
            </div>
          </div>
        )}
      </div>

      {/* ── MANDATORY LIVE DRY-RUN PLAN / EXPOSURE / AWPATCH DIFF DRAWER ── */}
      {drawer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Server dry-run preview drawer"
          data-server-dry-run-drawer="true"
          data-server-dry-run-kind={drawer.kind}
          className="absolute inset-0 z-30 flex justify-end bg-[#04060a]/72 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawer(null)
          }}
        >
          <div
            style={{ backgroundColor: 'var(--dg-bg-deep, #07080b)' }}
            className="dg-server-drawer-panel flex h-full w-full max-w-[540px] flex-col border-l border-white/[0.12] shadow-2xl"
          >
            <div
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-sky-400/40 bg-sky-500/12 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-sky-200">
                    DRY-RUN PREVIEW
                  </span>
                  <h3 className="truncate text-[13px] font-semibold text-white">
                    {drawer.kind === 'deploy'
                      ? drawer.title
                      : drawer.kind === 'exposure'
                        ? `Exposure Change · ${drawer.itemName}`
                        : drawer.kind === 'patch_apply'
                          ? `awpatch Rollout · ${drawer.mode.toUpperCase()}`
                          : drawer.kind === 'patch_rollback'
                            ? `Atomic Rollback · ${drawer.snapshotId}`
                            : `Export .awpack · ${drawer.packId}@${drawer.version}`}
                  </h3>
                </div>
                <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                  {drawer.kind === 'deploy'
                    ? drawer.subtitle
                    : drawer.kind === 'exposure'
                      ? drawer.diffSummary
                      : drawer.kind === 'patch_apply'
                        ? `Targets: ${drawer.targets}${drawer.includeProd ? ` · prod approved (${drawer.approvalCardId})` : ' · non-prod only'}`
                        : drawer.kind === 'patch_rollback'
                          ? `Re-verifies Ed25519 awseal before atomic policy restore`
                          : `Signed workstation supply-chain export (${org})`}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dry-run drawer"
                onClick={() => setDrawer(null)}
                className={`rounded-lg border border-white/[0.10] p-1.5 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white ${FOCUS_RING}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 font-mono text-[10.5px]">
              {bridgeOffline && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 text-amber-200">
                  {SERVER_STATIC_PREVIEW_BANNER}
                </div>
              )}

              {drawer.kind === 'deploy' ? (
                <>
                  {/* Footprint Summary */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                      <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Total RAM</div>
                      <div className="mt-0.5 text-sm font-bold text-white">
                        {(drawer.plan.total_ram_mb / 1024).toFixed(1)} GiB
                      </div>
                      <div className="text-[9px] text-[var(--dg-muted,#7b8ba1)]">{drawer.plan.total_ram_mb} MiB</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                      <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Total Disk</div>
                      <div className="mt-0.5 text-sm font-bold text-white">{drawer.plan.total_disk_gb} GiB</div>
                      <div className="text-[9px] text-[var(--dg-muted,#7b8ba1)]">Local volumes</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                      <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">Services</div>
                      <div className="mt-0.5 text-sm font-bold text-sky-300">{drawer.plan.ports.length}</div>
                      <div className="truncate text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                        {drawer.plan.subdomains.length} routes
                      </div>
                    </div>
                  </div>

                  {/* Resolved requires_roles Closure */}
                  <div
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="rounded-xl border border-white/[0.08] p-3"
                  >
                    <div className="mb-1.5 text-[9.5px] font-bold uppercase text-sky-300">
                      Resolved requires_roles Closure ({drawer.plan.resolved_roles.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {drawer.plan.resolved_roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-md border border-sky-400/30 bg-sky-500/12 px-2 py-0.5 text-sky-200"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                    {drawer.plan.resolved_solutions.length > 0 && (
                      <>
                        <div className="mb-1.5 mt-2.5 text-[9.5px] font-bold uppercase text-sky-300">
                          Business Solutions ({drawer.plan.resolved_solutions.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {drawer.plan.resolved_solutions.map((s) => (
                            <span
                              key={s}
                              className="rounded-md border border-sky-400/30 bg-sky-500/12 px-2 py-0.5 text-sky-200"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Blocked Commercial Add-ons */}
                  {drawer.plan.blocked_addons.length > 0 && (
                    <div
                      data-server-blocked-addons="true"
                      className="rounded-xl border border-amber-400/40 bg-amber-500/12 p-3 text-amber-100"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-amber-200">
                        <Lock className="h-3.5 w-3.5" />
                        <span>Commercial Add-Ons Skipped (Flat Per-Server Pack Required)</span>
                      </div>
                      <p className="mt-1 text-[10px] text-amber-200/90">
                        Anti-SaaS-Tax Licensing: $0/seat Core roles &amp; OccupySaaS apps still deploy freely! Add flat per-server entitlement to /etc/aither/appliance.lic to unlock:
                      </p>
                      <ul className="mt-2 space-y-1">
                        {drawer.plan.blocked_addons.map((b) => (
                          <li key={b.id} className="rounded-lg bg-black/35 px-2 py-1 text-[10px]">
                            <span className="font-bold text-white">{b.name || b.id}</span> ({b.license}) — {b.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Split-Horizon URLs & aw* Bricks */}
                  <div
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="space-y-2 rounded-xl border border-white/[0.08] p-3"
                  >
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">
                      Split-Horizon *.{internalDomain} URLs ({drawer.plan.subdomains.length})
                    </div>
                    <div className="space-y-1">
                      {drawer.plan.subdomains.map((sd) => {
                        const sdKey = sd.item_id || sd.id || sd.fqdn
                        const sdUrl = sd.url || sd.internal_url || `https://${sd.fqdn}`
                        return (
                          <div key={sdKey} className="flex items-center justify-between text-[10px]">
                            <span className="text-sky-300">{sdUrl}</span>
                            <span className="text-slate-400">{sd.exposure}</span>
                          </div>
                        )
                      })}
                    </div>
                    <div className="border-t border-white/[0.07] pt-2">
                      <div className="mb-1 text-[9.5px] font-bold uppercase text-slate-300">
                        Portable aw* Bricks Activated
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {drawer.plan.aw_bricks_activated.map((b) => (
                          <span
                            key={b}
                            className="rounded border border-sky-400/25 bg-sky-500/10 px-1.5 py-0.5 text-[9.5px] text-sky-200"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Would Actions & Deploy Options */}
                  <div
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="space-y-2 rounded-xl border border-white/[0.08] p-3"
                  >
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">Exact Actions on Apply</div>
                    <ul className="space-y-1 text-[10px] text-slate-300">
                      {drawer.plan.would_actions.map((act, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-sky-400">→</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-2 text-[10px]">
                      <label className="col-span-2 space-y-1">
                        <span className="text-slate-400">Execution Engine</span>
                        <select
                          value={deployEngine}
                          onChange={(e) => setDeployEngine(e.target.value as ServerDeployEngine)}
                          className={`w-full rounded-lg border border-white/[0.12] bg-black/55 px-2 py-1 text-white ${FOCUS_RING}`}
                        >
                          <option value="auto">auto (Quadlet / awrun)</option>
                          <option value="quadlet">Podman Quadlet</option>
                          <option value="awrun">awrun Priority Queue</option>
                          <option value="aithercomet">AitherComet Fleet</option>
                          <option value="aitherzero">AitherZero Playbook</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-1.5 text-slate-200">
                        <input
                          type="checkbox"
                          checked={startServices}
                          onChange={(e) => setStartServices(e.target.checked)}
                          className="accent-sky-400"
                        />
                        <span>Start services</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-slate-200">
                        <input
                          type="checkbox"
                          checked={enableOidc}
                          onChange={(e) => setEnableOidc(e.target.checked)}
                          className="accent-sky-400"
                        />
                        <span>Wire ZeroAuthy OIDC</span>
                      </label>
                      <label className="col-span-2 flex items-center gap-1.5 text-slate-200">
                        <input
                          type="checkbox"
                          checked={enableIngress}
                          onChange={(e) => setEnableIngress(e.target.checked)}
                          className="accent-sky-400"
                        />
                        <span>Write &amp; reload split-horizon Caddyfile</span>
                      </label>
                    </div>
                  </div>

                  {/* Collapsible Caddyfile Preview */}
                  <details className="dg-server-details rounded-xl border border-white/[0.08] bg-[#06080d]">
                    <summary className={`flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[10px] font-semibold text-sky-300 hover:bg-white/[0.02] ${FOCUS_RING} rounded-xl`}>
                      <span>Details · Caddyfile Diff / Preview &amp; Host Ports</span>
                      <ChevronDown className="dg-server-chevron h-3.5 w-3.5 transition-transform duration-150" />
                    </summary>
                    <div className="space-y-2 border-t border-white/[0.06] p-3">
                      {drawer.plan.ports.length > 0 && (
                        <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                          Ports: {drawer.plan.ports.map((p) => `:${p}`).join(' ')}
                        </div>
                      )}
                      <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-[10px] leading-relaxed text-sky-200">
                        {drawer.plan.caddyfile_preview}
                      </pre>
                    </div>
                  </details>
                </>
              ) : drawer.kind === 'exposure' ? (
                <>
                  {/* Exposure Transition Warning */}
                  <div
                    className={`rounded-xl border p-3 ${
                      drawer.nextMode === 'private'
                        ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                        : 'border-amber-400/45 bg-amber-500/12 text-amber-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <Shield className="h-3.5 w-3.5" />
                      <span>
                        {EXPOSURE_META[drawer.previousMode].label} → {EXPOSURE_META[drawer.nextMode].label}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] opacity-90">
                      {drawer.nextMode === 'private'
                        ? `Restricts ${drawer.itemName} strictly to LAN & AitherMesh Tailnet using Org Internal CA (tls internal).`
                        : `Exposes ${drawer.itemName} outside LAN/Tailnet (${EXPOSURE_META[drawer.nextMode].tlsNote}). Recorded permanently in awdit.`}
                    </p>
                  </div>

                  <details className="dg-server-details rounded-xl border border-white/[0.08] bg-[#06080d]" open>
                    <summary className={`flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[10px] font-semibold text-sky-300 hover:bg-white/[0.02] ${FOCUS_RING} rounded-xl`}>
                      <span>Details · Before &amp; After Caddyfile Diff</span>
                      <ChevronDown className="dg-server-chevron h-3.5 w-3.5 transition-transform duration-150" />
                    </summary>
                    <div className="space-y-2 border-t border-white/[0.06] p-3">
                      <div>
                        <div className="mb-1 text-[9.5px] uppercase text-slate-400">Before (Current Block)</div>
                        <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-2 text-[10px] text-slate-400">
                          {drawer.caddyfileBefore}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1 text-[9.5px] uppercase text-sky-300">After (Proposed Block)</div>
                        <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-lg border border-sky-400/20 bg-black/40 p-2 text-[10px] text-sky-200">
                          {drawer.caddyfileAfter}
                        </pre>
                      </div>
                    </div>
                  </details>
                </>
              ) : drawer.kind === 'patch_apply' ? (
                <>
                  <div
                    className={`rounded-xl border p-3 ${
                      drawer.includeProd
                        ? 'border-amber-400/45 bg-amber-500/12 text-amber-100'
                        : 'border-sky-400/35 bg-sky-500/10 text-sky-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        awpatch Rollout ({drawer.mode.toUpperCase()}) → {drawer.targets}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] opacity-90">
                      {drawer.includeProd
                        ? `Prod ring included · Decision Card Approval ID: ${drawer.approvalCardId || 'MISSING'} · Human sign-off: ${drawer.prodApproved ? 'CONFIRMED' : 'MISSING'}`
                        : 'Non-prod / local target rollout. Automatic pre-apply snapshot will be created before mutating.'}
                    </p>
                  </div>

                  <div
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="space-y-2 rounded-xl border border-white/[0.08] p-3"
                  >
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">
                      Exact Actions on Confirm (dry_run=false)
                    </div>
                    <ul className="space-y-1 text-[10px] text-slate-300">
                      {(drawer.preview.would_actions || [
                        `Verify Ed25519 awseal + RED->PATCH->GREEN receipts`,
                        `Apply verified bundle in ${drawer.mode} mode to ${drawer.targets}`,
                        `Emit tamper-evident awdit event`,
                      ]).map((act, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-sky-400">→</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                    {Array.isArray(drawer.preview.command) && drawer.preview.command.length > 0 && (
                      <details className="dg-server-details mt-2 rounded-lg border border-white/[0.07] bg-black/45">
                        <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1.5 text-[9.5px] text-slate-400">
                          <span>Details · Underlying CLI command</span>
                          <ChevronDown className="dg-server-chevron h-3 w-3 transition-transform duration-150" />
                        </summary>
                        <pre className="overflow-x-auto border-t border-white/[0.06] p-2 text-[9.5px] text-sky-200">
                          {drawer.preview.command.join(' ')}
                        </pre>
                      </details>
                    )}
                  </div>
                </>
              ) : drawer.kind === 'patch_rollback' ? (
                <>
                  <div className="rounded-xl border border-amber-400/45 bg-amber-500/12 p-3 text-amber-100">
                    <div className="flex items-center gap-1.5 font-bold text-amber-200">
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Atomic Rollback Preview · {drawer.snapshotId}</span>
                    </div>
                    <p className="mt-1 text-[10px] opacity-90">
                      Re-verifies snapshot Ed25519 awseal signature before replacing active policy rules atomically. Zero partial writes.
                    </p>
                  </div>

                  {drawer.snapshot && (
                    <div className="space-y-1 rounded-xl border border-white/[0.08] bg-black/40 p-3 text-[10px]">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Snapshot ID</span>
                        <span className="font-bold text-white">{drawer.snapshot.snapshot_id}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Bundle ID</span>
                        <span className="text-sky-300">{drawer.snapshot.bundle_id || 'initial'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Mode / Created</span>
                        <span className="text-sky-200">
                          {drawer.snapshot.mode} · {drawer.snapshot.created_utc}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Tree Digest</span>
                        <span className="truncate text-slate-300">{drawer.snapshot.tree_digest}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Files Restored</span>
                        <span className="text-slate-200">{(drawer.snapshot.files || []).join(', ')}</span>
                      </div>
                    </div>
                  )}

                  <div
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="space-y-2 rounded-xl border border-white/[0.08] p-3"
                  >
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">
                      Exact Actions on Confirm Atomic Rollback
                    </div>
                    <ul className="space-y-1 text-[10px] text-slate-300">
                      {(drawer.preview.would_actions || [
                        `Re-verify Ed25519 awseal signature on ${drawer.snapshotId}`,
                        `Atomically restore policy tree & emit awdit receipt`,
                      ]).map((act, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-amber-400">→</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                    {Array.isArray(drawer.preview.command) && drawer.preview.command.length > 0 && (
                      <details className="dg-server-details mt-2 rounded-lg border border-white/[0.07] bg-black/45">
                        <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1.5 text-[9.5px] text-slate-400">
                          <span>Details · Underlying CLI command</span>
                          <ChevronDown className="dg-server-chevron h-3 w-3 transition-transform duration-150" />
                        </summary>
                        <pre className="overflow-x-auto border-t border-white/[0.06] p-2 text-[9.5px] text-sky-200">
                          {drawer.preview.command.join(' ')}
                        </pre>
                      </details>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-sky-400/40 bg-sky-500/12 p-3 text-sky-100">
                    <div className="flex items-center gap-1.5 font-bold text-sky-200">
                      <Package className="h-3.5 w-3.5" />
                      <span>
                        Signed .awpack Export · {drawer.packId}@{drawer.version}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] opacity-90">
                      Exports verified rules into an Ed25519-signed .awpack archive for offline &amp; workstation supply-chain distribution.
                    </p>
                  </div>

                  <div
                    style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
                    className="space-y-2 rounded-xl border border-white/[0.08] p-3"
                  >
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">
                      Exact Actions on Confirm Export
                    </div>
                    <ul className="space-y-1 text-[10px] text-slate-300">
                      {(drawer.preview.would_actions || [
                        `Verify Ed25519 awseal + RED->PATCH->GREEN receipts`,
                        `Export ${drawer.packId}@${drawer.version}.awpack into org supply-chain feed`,
                        `Emit awdit receipt`,
                      ]).map((act, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-sky-400">→</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                    {Array.isArray(drawer.preview.command) && drawer.preview.command.length > 0 && (
                      <details className="dg-server-details mt-2 rounded-lg border border-white/[0.07] bg-black/45">
                        <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1.5 text-[9.5px] text-slate-400">
                          <span>Details · Underlying CLI command</span>
                          <ChevronDown className="dg-server-chevron h-3 w-3 transition-transform duration-150" />
                        </summary>
                        <pre className="overflow-x-auto border-t border-white/[0.06] p-2 text-[9.5px] text-sky-200">
                          {drawer.preview.command.join(' ')}
                        </pre>
                      </details>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Explicit Confirm & Apply Footer */}
            <div
              style={{ backgroundColor: 'var(--dg-bg-surface, #0c0e13)' }}
              className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-3.5 font-mono text-[11px]"
            >
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className={`rounded-lg border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-slate-200 transition-colors hover:bg-white/[0.10] ${FOCUS_RING}`}
              >
                Cancel
              </button>
              <button
                type="button"
                data-server-confirm-apply="true"
                disabled={
                  bridgeOffline ||
                  busy === 'apply_deploy' ||
                  busy === 'apply_exposure' ||
                  busy === 'apply_patch' ||
                  busy === 'apply_patch_rollback' ||
                  busy === 'apply_patch_export' ||
                  (drawer.kind === 'patch_apply' &&
                    drawer.includeProd &&
                    (!drawer.prodApproved || !drawer.approvalCardId.trim()))
                }
                onClick={() => {
                  if (drawer.kind === 'deploy') void handleConfirmDeploy()
                  else if (drawer.kind === 'exposure') void handleConfirmExposure()
                  else if (drawer.kind === 'patch_apply') void handleConfirmPatchApply()
                  else if (drawer.kind === 'patch_rollback') void handleConfirmPatchRollback()
                  else void handleConfirmPatchExport()
                }}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 font-bold text-[#07080b] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
                style={{ backgroundColor: accentHex }}
              >
                {busy === 'apply_deploy' ||
                busy === 'apply_exposure' ||
                busy === 'apply_patch' ||
                busy === 'apply_patch_rollback' ||
                busy === 'apply_patch_export' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Settings2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {bridgeOffline
                    ? 'Connect :47940 to Apply'
                    : drawer.kind === 'deploy'
                      ? 'Confirm & Apply'
                      : drawer.kind === 'exposure'
                        ? 'Confirm & Apply Exposure'
                        : drawer.kind === 'patch_apply'
                          ? 'Confirm & Apply Patch'
                          : drawer.kind === 'patch_rollback'
                            ? 'Confirm Atomic Rollback'
                            : 'Confirm & Export .awpack'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Level 2: Large Data Drill-Down Modal for Sovereign & Server Roles ── */}
      {roleDrill && (
        <OsDrilldownModal
          open={true}
          title={roleDrill.kind === 'sovereign' ? roleDrill.name : roleDrill.role.name}
          subtitle={
            roleDrill.kind === 'sovereign'
              ? `${roleDrill.id} · ${roleDrill.plane2 ? 'Plane-2 Isolated' : 'Sovereign Core'}`
              : `${roleDrill.role.id} · ${roleDrill.role.license} · ${internalDomain}`
          }
          statusBadge={
            roleDrill.kind === 'sovereign'
              ? roleDrill.plane2 ? 'PLANE-2' : 'ACTIVE'
              : roleDrill.role.healthy ? 'Live' : 'Ready'
          }
          description={roleDrill.kind === 'sovereign' ? roleDrill.summary : roleDrill.role.summary}
          metadata={
            roleDrill.kind === 'sovereign'
              ? [
                  { label: 'Role ID', value: roleDrill.id, mono: true },
                  { label: 'Domain', value: internalDomain, mono: true },
                  { label: 'Bricks', value: roleDrill.bricks.join(', ') || 'core', mono: true },
                ]
              : [
                  { label: 'Role ID', value: roleDrill.role.id, mono: true },
                  { label: 'Port', value: roleDrill.role.port ? `:${roleDrill.role.port}` : 'internal', mono: true },
                  { label: 'Footprint', value: `${roleDrill.role.ram_mb} MiB / ${roleDrill.role.disk_gb} GiB`, mono: true },
                ]
          }
          subItemsTitle="Operational Checks & Sub-Items"
          subItems={(roleNotes[roleDrill.kind === 'sovereign' ? roleDrill.id : roleDrill.role.id] || []).map((n) => ({
            id: n.id,
            title: n.text,
            badge: 'Check',
            onRemove: () => {
              const key = roleDrill.kind === 'sovereign' ? roleDrill.id : roleDrill.role.id
              setRoleNotes((prev) => ({ ...prev, [key]: (prev[key] || []).filter((x) => x.id !== n.id) }))
            },
          }))}
          onAddSubItem={() => {
            setRoleNoteDraft('')
            setRoleModalError(null)
            setRoleSmallModal('add_note')
          }}
          addSubItemLabel="Add Role Note"
          onEdit={() => {
            setRoleDomainDraft(internalDomain)
            setRoleModalError(null)
            setRoleSmallModal('edit_domain')
          }}
          childWindowActions={[
            {
              id: 'shell',
              label: 'Open >_ Shell Window',
              onClick: () => onSpawnChildWindow?.({ basicId: 'terminal', title: 'awsh Shell' }),
            },
            {
              id: 'dw',
              label: 'Open DataWell Window',
              onClick: () => {
                if (onSpawnChildWindow) onSpawnChildWindow({ hydraTab: 'datawell', title: 'DataWell' })
                else onOpenWindow?.('occupysaas')
              },
            },
            {
              id: 'za',
              label: 'Open ZeroAuthy Window',
              onClick: () => {
                if (onSpawnChildWindow) onSpawnChildWindow({ basicId: 'zeroauthy', title: 'ZeroAuthy' })
                else onOpenWindow?.('zeroauthy')
              },
            },
          ]}
          hasNestedModal={Boolean(roleSmallModal)}
          onClose={() => setRoleDrill(null)}
        />
      )}

      {/* ── Level 3: Small Action Modal inside Role Drill-Down ── */}
      {roleSmallModal && roleDrill && (
        <OsSmallActionModal
          open={true}
          title={roleSmallModal === 'add_note' ? 'Add Role Operational Note' : 'Update Server Internal Domain'}
          subtitle={roleDrill.kind === 'sovereign' ? roleDrill.name : roleDrill.role.name}
          onClose={() => {
            setRoleModalError(null)
            setRoleSmallModal(null)
          }}
        >
          {roleSmallModal === 'add_note' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const txt = roleNoteDraft.trim()
                if (!txt) {
                  setRoleModalError('Enter a verification step or rollout note before saving.')
                  return
                }
                const key = roleDrill.kind === 'sovereign' ? roleDrill.id : roleDrill.role.id
                setRoleNotes((prev) => ({ ...prev, [key]: [...(prev[key] || []), { id: String(Date.now()), text: txt }] }))
                setRoleModalError(null)
                setRoleSmallModal(null)
              }}
              className="space-y-3 font-mono text-[11px]"
            >
              <textarea
                rows={3}
                value={roleNoteDraft}
                onChange={(e) => {
                  setRoleNoteDraft(e.target.value)
                  if (roleModalError) setRoleModalError(null)
                }}
                placeholder="Enter verification step or rollout note…"
                className={`w-full rounded-lg border bg-black/50 p-2.5 text-white outline-none ${FOCUS_RING} ${
                  roleModalError ? 'border-rose-400/55' : 'border-white/[0.14] focus:border-sky-400'
                }`}
              />
              {roleModalError && <div className="text-[10px] text-rose-300">{roleModalError}</div>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRoleModalError(null)
                    setRoleSmallModal(null)
                  }}
                  className={`rounded-lg border border-white/[0.14] px-3 py-1.5 text-slate-300 hover:bg-white/[0.06] ${FOCUS_RING}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] hover:opacity-90 ${FOCUS_RING}`}
                >
                  Save Note
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const dom = roleDomainDraft.trim().toLowerCase()
                if (!dom || !dom.includes('.')) {
                  setRoleModalError('Enter a valid internal domain (for example, acme.internal).')
                  return
                }
                setInternalDomain(dom)
                setRoleModalError(null)
                setRoleSmallModal(null)
              }}
              className="space-y-3 font-mono text-[11px]"
            >
              <input
                value={roleDomainDraft}
                onChange={(e) => {
                  setRoleDomainDraft(e.target.value)
                  if (roleModalError) setRoleModalError(null)
                }}
                placeholder="openaw.internal"
                className={`w-full rounded-lg border bg-black/50 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${
                  roleModalError ? 'border-rose-400/55' : 'border-white/[0.14] focus:border-sky-400'
                }`}
              />
              {roleModalError && <div className="text-[10px] text-rose-300">{roleModalError}</div>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRoleModalError(null)
                    setRoleSmallModal(null)
                  }}
                  className={`rounded-lg border border-white/[0.14] px-3 py-1.5 text-slate-300 hover:bg-white/[0.06] ${FOCUS_RING}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] hover:opacity-90 ${FOCUS_RING}`}
                >
                  Save Domain
                </button>
              </div>
            </form>
          )}
        </OsSmallActionModal>
      )}
    </div>
  )
}

export default ServerManagerWindow
