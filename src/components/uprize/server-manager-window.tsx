'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS SERVER MANAGER — Business & Organization Server OS Control Plane

   Windows-Server-inspired "Add Roles & Features" experience upgraded for
   modern sovereign business stacks:
     1. Core Server Roles     — 8 sovereign core/add-on roles (pure ZeroAuthy DC)
     2. Business Solutions    — 11 suite apps (6 OccupySaaS + Discourse + add-ons)
     3. 1-Click Blueprints    — 4 turnkey company stacks with live dry-run plans
     4. Domain & Workstations — 1-Code Workstation Join, QR/CLI, inventory & GPO
     5. Ingress & Caddy       — Split-horizon *.org.internal TLS & Exposure control

   Safety invariant: EVERY mutating Role, Solution, Blueprint, or Exposure
   change opens the Live Dry-Run Plan Drawer first and requires explicit
   confirmation before applying. Offline static preview never fakes live deploys.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Globe,
  HardDrive,
  KeyRound,
  Laptop,
  Layers,
  Loader2,
  Lock,
  Network,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  Server,
  Settings2,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import {
  createServerJoinCode,
  deployServerPlan,
  getServerCatalog,
  getServerExposure,
  getServerWorkstations,
  isPlatformBridgeAvailable,
  listServerJoinCodes,
  planServerDeployment,
  revokeServerJoinCode,
  setServerExposure,
  updateServerGpo,
  type RoutingMode,
  type ServerBlueprint,
  type ServerBusinessSolution,
  type ServerCatalogResponse,
  type ServerCoreRole,
  type ServerDeployEngine,
  type ServerDeployResponse,
  type ServerExposureEntry,
  type ServerExposureMode,
  type ServerGpoPolicy,
  type ServerJoinCode,
  type ServerPlanResponse,
  type ServerWorkstation,
} from './platform-bridge'
import {
  buildServerStaticExposureEntries,
  buildSplitHorizonCaddyfilePreview,
  computeServerPlanPreview,
  getServerDefaultGpo,
  getServerManagerStaticCatalog,
  normalizeOrgSlug,
  SERVER_STATIC_PREVIEW_BANNER,
} from './static-client-fallback'

export type ServerManagerTab = 'roles' | 'solutions' | 'blueprints' | 'domain' | 'ingress'

export interface ServerManagerLaunchCommand {
  nonce: number
  tab?: ServerManagerTab
  planBlueprintId?: string
  planItemIds?: string[]
  exposureChange?: { itemId: string; mode: ServerExposureMode }
  focusJoinCode?: boolean
}

export interface ServerManagerWindowProps {
  accentHex?: string
  initialTab?: ServerManagerTab
  initialOrg?: string
  initialDryRunBlueprintId?: string
  initialDryRunExposure?: { itemId: string; mode: ServerExposureMode }
  launchCommand?: ServerManagerLaunchCommand | null
  onOpenServerOobe?: () => void
  onOpenWindow?: (
    id: 'occupysaas' | 'zeroauthy' | 'salescompel' | 'workos' | 'browser',
    url?: string,
  ) => void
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

type DryRunDrawerState = PendingPlanDrawer | PendingExposureDrawer | null

const EXPOSURE_META: Record<
  ServerExposureMode,
  { label: string; shortLabel: string; badgeClass: string; tlsNote: string }
> = {
  private: {
    label: 'Private LAN/Mesh',
    shortLabel: 'Private',
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
    tlsNote: 'Org Internal CA (tls internal) — LAN & AitherMesh Tailnet only',
  },
  'public-acme': {
    label: 'Public ACME',
    shortLabel: 'Public ACME',
    badgeClass: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
    tlsNote: "Direct Caddy ACME Let's Encrypt HTTPS on org public domain",
  },
  'public-tunnel': {
    label: 'Public Tunnel',
    shortLabel: 'Public Tunnel',
    badgeClass: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
    tlsNote: 'Zero-port-forward AitherTunnel / Cloudflare Tunnel edge HTTPS',
  },
}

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
      className="h-28 w-28 shrink-0 rounded-xl border border-emerald-400/30 bg-white p-1.5"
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

export function ServerManagerWindow({
  accentHex = '#10B981',
  initialTab = 'roles',
  initialOrg = 'acme',
  initialDryRunBlueprintId,
  initialDryRunExposure,
  launchCommand,
  onOpenServerOobe,
  onOpenWindow,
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

  const refreshAll = useCallback(async () => {
    if (!bridgeAvailable) {
      setBridgeOffline(true)
      return
    }
    setLoading(true)
    try {
      const [catRes, expRes, jcRes, wsRes] = await Promise.all([
        getServerCatalog(org, internalDomain),
        getServerExposure(org),
        listServerJoinCodes(org),
        getServerWorkstations(org),
      ])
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
        if (wsRes.data.gpo) setGpo(wsRes.data.gpo)
      }
    } finally {
      setLoading(false)
    }
  }, [bridgeAvailable, internalDomain, latestJoinCode, org])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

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
        text: res.error || res.data?.detail || 'Server deployment failed — check bridge (:47940).',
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
  ]

  const previewCodeSample = `UPRIZE-${org.toUpperCase().slice(0, 8)}-XXXX-XXXX`
  const activeCodeDisplay = latestJoinCode?.code || previewCodeSample
  const activeCliCommand =
    latestJoinCode?.cli_command ||
    `awnix-oobe --join-code ${activeCodeDisplay} --server https://server.${internalDomain}`
  const activeQrPayload =
    latestJoinCode?.qr_payload ||
    `uprize://join?org=${org}&code=${activeCodeDisplay}&domain=${internalDomain}`

  return (
    <div
      data-server-manager="true"
      className="relative flex h-full min-h-0 flex-col bg-[#060911] text-slate-100"
    >
      {/* ── Flagship Server Manager Header ── */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#080D18] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-emerald-500/15 text-emerald-300"
            style={{ borderColor: `${accentHex}55` }}
          >
            <Server className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-xs font-bold tracking-wide text-white">
                {catalog.edition || 'UprizeOS Business Server OS'} · {catalog.form_factor || 'Desktop Experience / Server Core'}
              </h2>
              <span className="rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200">
                {internalDomain}
              </span>
              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-emerald-200">
                ZeroAuthy DC · Apache-2.0
              </span>
              <span className="rounded-full border border-violet-400/35 bg-violet-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-violet-200">
                {catalog.license?.tier || 'Free Core · Unlimited Seats'}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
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
            className="w-24 rounded-lg border border-white/[0.12] bg-black/45 px-2 py-1 text-[11px] text-white outline-none focus:border-emerald-400/60"
            placeholder="acme"
          />
          {onOpenServerOobe && (
            <button
              type="button"
              data-server-open-oobe="true"
              onClick={onOpenServerOobe}
              className="flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <Wand2 className="h-3 w-3" />
              <span>Server Setup OOBE</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-slate-200 transition hover:bg-white/[0.09]"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Honest Static Preview Banner (when :47940 loopback bridge is offline) ── */}
      {bridgeOffline && (
        <div
          data-server-static-banner="true"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-amber-500/10 px-4 py-1.5 font-mono text-[10.5px] text-amber-200"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{SERVER_STATIC_PREVIEW_BANNER}</span>
          </span>
          <span className="text-[9.5px] text-amber-300/80">
            Dry-run planner &amp; Caddyfile previews are live; live mutations require local :47940 bridge.
          </span>
        </div>
      )}

      {/* ── Feedback Banner ── */}
      {banner && (
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-4 py-1.5 font-mono text-[10.5px] ${
            banner.kind === 'ok'
              ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
              : banner.kind === 'err'
                ? 'border-rose-400/25 bg-rose-500/10 text-rose-200'
                : 'border-sky-400/25 bg-sky-500/10 text-sky-200'
          }`}
        >
          <span className="truncate">{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* ── 5 Clean Windows-Server-Style Navigation Tabs ── */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#070B14] px-3 py-1.5 font-mono text-[11px]">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              data-server-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition ${
                active
                  ? 'border-emerald-400/50 bg-emerald-500/15 font-semibold text-white'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: active ? accentHex : undefined }} />
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[9px] text-slate-300">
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
            className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-[10.5px] font-semibold text-sky-200 transition hover:bg-sky-500/22"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Open OccupySaaS Workspace →</span>
          </button>
        )}
      </div>

      {/* ── Main Content Area ── */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {/* TAB 1: CORE SERVER ROLES (8 Roles) */}
        {tab === 'roles' && (
          <div className="space-y-4" data-server-panel="roles">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#090F1B] px-4 py-3">
              <div>
                <h3 className="text-xs font-bold text-white">Add Roles &amp; Core Infrastructure</h3>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  Pure Apache-2.0 ZeroAuthy Domain Controller + built-in Caddy split-horizon TLS + portable aw* bricks. Core roles are Free Forever ($0/seat).
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px]">
                <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-200">
                  7 FREE CORE · 1 COMMERCIAL ADD-ON
                </span>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {catalog.core_roles.map((role: ServerCoreRole) => {
                const isCore = role.license === 'core'
                return (
                  <div
                    key={role.id}
                    data-server-role-card={role.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5 transition hover:border-white/[0.18]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                role.healthy
                                  ? 'bg-emerald-400'
                                  : role.deployed
                                    ? 'bg-amber-400'
                                    : 'bg-slate-500'
                              }`}
                            />
                            <h4 className="truncate text-xs font-bold text-white">{role.name}</h4>
                          </div>
                          <div className="mt-0.5 font-mono text-[9.5px] text-slate-400">
                            {role.id}
                            {role.port ? ` · :${role.port}` : ''}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase ${
                            isCore
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {isCore ? 'FREE CORE' : `ADD-ON`}
                        </span>
                      </div>

                      <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{role.summary}</p>

                      <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[9px]">
                        {role.aw_bricks.map((brick) => (
                          <span
                            key={brick}
                            className="rounded border border-emerald-400/20 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200"
                          >
                            {brick}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-2.5 font-mono text-[9.5px]">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="flex items-center gap-1">
                          <Cpu className="h-3 w-3 text-sky-400" />
                          {role.ram_mb} MiB · {role.disk_gb} GiB
                        </span>
                        <span className="uppercase text-slate-300">
                          {role.healthy || role.status === 'running'
                            ? 'Live'
                            : role.deployed || role.installed || role.status === 'installed'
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
                        onClick={() =>
                          void openDryRunPlan({
                            title: `Plan Core Role · ${role.name}`,
                            subtitle: `${role.id} (${isCore ? 'Free Core' : role.license}) — dry-run dependency check`,
                            items: [role.id],
                          })
                        }
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-45"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Plan / Add Role</span>
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* TAB 2: BUSINESS SOLUTIONS (11 Solutions) */}
        {tab === 'solutions' && (
          <div className="space-y-4" data-server-panel="solutions">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#090F1B] px-4 py-3">
              <div>
                <h3 className="text-xs font-bold text-white">Business Solutions (&ldquo;The Suite&rdquo;)</h3>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  All 6 Apache-2.0 OccupySaaS apps + Discourse Free Forever, plus optional flat per-server add-ons. Every route defaults to Private LAN/Mesh TLS.
                </p>
              </div>
              {onOpenWindow && (
                <button
                  type="button"
                  onClick={() => onOpenWindow('occupysaas')}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Interactive OccupySaaS CRUD Workspace →</span>
                </button>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {catalog.solutions.map((sol: ServerBusinessSolution) => {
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
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5 transition hover:border-white/[0.18]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                sol.healthy ? 'bg-emerald-400' : sol.deployed ? 'bg-amber-400' : 'bg-slate-500'
                              }`}
                            />
                            <h4 className="text-xs font-bold text-white">{sol.name}</h4>
                            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                              :{sol.port}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] text-emerald-300/90">
                            Replaces {sol.replaces}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase ${
                            isCore
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {isCore ? 'FREE CORE' : sol.license}
                        </span>
                      </div>

                      <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{sol.summary}</p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/[0.07] bg-black/40 px-2.5 py-1.5 font-mono text-[9.5px]">
                        <span className="truncate text-sky-300">
                          {sol.subdomain}.{internalDomain}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[8.5px] font-semibold ${expMeta.badgeClass}`}>
                          {expMeta.label}
                        </span>
                      </div>

                      {/* Inline Exposure Switcher — always triggers Dry-Run Diff before applying */}
                      <div className="mt-2 flex items-center gap-1 font-mono text-[9px]">
                        <span className="text-slate-500">Exposure:</span>
                        {(['private', 'public-acme', 'public-tunnel'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            data-server-solution-exposure={`${sol.id}:${m}`}
                            onClick={() => void openDryRunExposure(sol.id, m)}
                            className={`rounded-md border px-1.5 py-0.5 transition ${
                              currentExposure === m
                                ? 'border-emerald-400/50 bg-emerald-500/15 font-semibold text-white'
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
                        className="flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Plan &amp; Add</span>
                      </button>
                      {onOpenWindow && (
                        <button
                          type="button"
                          onClick={() => handleOpenSolution(sol)}
                          className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-sky-200 hover:bg-sky-500/22"
                        >
                          <Play className="h-2.5 w-2.5" />
                          <span>Open App</span>
                        </button>
                      )}
                      <span className="ml-auto text-[9px] text-slate-500">
                        {sol.ram_mb}M · {sol.disk_gb}G
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* TAB 3: 1-CLICK COMPANY BLUEPRINTS (4 Blueprints) */}
        {tab === 'blueprints' && (
          <div className="space-y-4" data-server-panel="blueprints">
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.07] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-white">1-Click Sovereign Company Blueprints</h3>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-300">
                    Deploy an entire business infrastructure in one audited plan — ZeroAuthy DC, Caddy *.{internalDomain} TLS, Backups &amp; Solutions. Always previews Dry-Run first!
                  </p>
                </div>
                <span className="rounded-full border border-emerald-400/35 bg-black/40 px-2.5 py-1 font-mono text-[9.5px] text-emerald-200">
                  Dry-Run Mandatory Before Apply
                </span>
              </div>
            </div>

            <div className="grid gap-3.5 md:grid-cols-2">
              {catalog.blueprints.map((bp: ServerBlueprint) => (
                <div
                  key={bp.id}
                  data-server-blueprint-card={bp.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/[0.10] bg-[#090F1B] p-4 transition hover:border-emerald-400/45"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{bp.label}</h4>
                        {bp.audience && (
                          <div className="mt-0.5 font-mono text-[10px] text-sky-300">{bp.audience}</div>
                        )}
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] font-semibold ${
                          bp.free_core_only
                            ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                            : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {bp.free_core_only ? '100% FREE CORE' : `CORE + ${(bp.required_addons || []).join(', ')}`}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{bp.description}</p>

                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1 font-mono text-[10px] text-slate-200">
                      <HardDrive className="h-3 w-3 text-emerald-400" />
                      <span>
                        {bp.footprint ||
                          `${bp.min_vcpu} vCPU / ${Math.max(4, Math.ceil((bp.total_ram_mb || 4096) / 1024))} GiB RAM · ${
                            bp.free_core_only ? '100% Free Core' : 'Core + Add-On'
                          }`}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 font-mono text-[9.5px]">
                      <div>
                        <div className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">
                          Core Roles ({bp.roles.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {bp.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-md border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">
                          Business Solutions ({bp.solutions.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {bp.solutions.map((s) => (
                            <span
                              key={s}
                              className="rounded-md border border-sky-400/25 bg-sky-500/10 px-1.5 py-0.5 text-sky-200"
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
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/18 px-3 py-2 font-semibold text-emerald-100 transition hover:bg-emerald-500/28"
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
                className="space-y-3 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                      <span>1-Code Workstation Domain Join</span>
                    </h3>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                      Mint an awseal-signed Join Code for Linux awnix-oobe &amp; Electron Desk (auto-installs Org Internal CA + ZeroAuthy SSO + awsettings GPO).
                    </p>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 font-mono text-[10.5px]">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[9.5px] uppercase text-slate-400">Label / Cohort</span>
                    <input
                      value={joinLabel}
                      onChange={(e) => setJoinLabel(e.target.value)}
                      placeholder="New Hires Q1"
                      className="w-full rounded-lg border border-white/[0.12] bg-black/50 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400/50"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[9.5px] uppercase text-slate-400">TTL (minutes)</span>
                    <input
                      type="number"
                      min={5}
                      max={10080}
                      value={joinTtl}
                      onChange={(e) => setJoinTtl(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/[0.12] bg-black/50 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400/50"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[9.5px] uppercase text-slate-400">Max Uses</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={joinMaxUses}
                      onChange={(e) => setJoinMaxUses(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/[0.12] bg-black/50 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400/50"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[9.5px] uppercase text-slate-400">GPO Profile</span>
                    <select
                      value={joinProfile}
                      onChange={(e) => setJoinProfile(e.target.value)}
                      className="w-full rounded-lg border border-white/[0.12] bg-black/70 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400/50"
                    >
                      <option value="default-workstation">default-workstation</option>
                      <option value="engineering-sovereign">engineering-sovereign</option>
                      <option value="strict-regulated">strict-regulated</option>
                      <option value="kiosk-field">kiosk-field</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 self-end rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-slate-200">
                    <input
                      type="checkbox"
                      checked={joinIncludeMesh}
                      onChange={(e) => setJoinIncludeMesh(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    <span>Enroll AitherMesh Tailnet</span>
                  </label>
                </div>

                <button
                  type="submit"
                  data-server-mint-join-code="true"
                  disabled={busy === 'mint_code'}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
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
              <div className="flex flex-col justify-between rounded-2xl border border-emerald-400/25 bg-[#090F1B] p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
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
                        className="rounded-xl border border-emerald-400/35 bg-black/60 px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-emerald-200"
                      >
                        {activeCodeDisplay}
                      </div>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => copyText('join_code', activeCodeDisplay)}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-emerald-200 hover:bg-emerald-500/25"
                        >
                          {copiedKey === 'join_code' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedKey === 'join_code' ? 'Copied Code' : 'Copy Code'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText('join_cli', activeCliCommand)}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-sky-200 hover:bg-sky-500/22"
                        >
                          {copiedKey === 'join_cli' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedKey === 'join_cli' ? 'Copied CLI' : 'Copy 1-Line CLI'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <pre className="mt-3 overflow-x-auto rounded-xl border border-white/[0.07] bg-black/55 px-3 py-2 font-mono text-[10px] text-slate-300">
                  {activeCliCommand}
                </pre>
              </div>
            </div>

            {/* Active Join Codes + Enrolled Workstations */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4">
                <h4 className="mb-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-300">
                  Active Join Codes ({joinCodes.length})
                </h4>
                {joinCodes.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.06] bg-black/35 p-3 font-mono text-[10.5px] text-slate-400">
                    {bridgeOffline
                      ? 'No live join codes in static preview. Connect UprizeOS Server Bridge (:47940) to issue & revoke signed codes.'
                      : 'No active join codes yet. Generate one above to onboard workstations.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {joinCodes.map((jc) => (
                      <div
                        key={jc.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/40 px-3 py-2 font-mono text-[10.5px]"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-emerald-200">{jc.code}</div>
                          <div className="truncate text-[9.5px] text-slate-400">
                            {jc.label} · {jc.uses}/{jc.max_uses} uses · {jc.gpo_profile} · {jc.status}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={jc.status === 'revoked' || busy === `revoke:${jc.id}`}
                          onClick={() => void handleRevokeJoinCode(jc.id)}
                          className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2 py-1 text-[10px] text-rose-200 hover:bg-rose-500/22 disabled:opacity-40"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4">
                <h4 className="mb-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-300">
                  Enrolled Workstations ({workstations.length})
                </h4>
                {workstations.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.06] bg-black/35 p-3 font-mono text-[10.5px] text-slate-400">
                    No domain-joined workstations recorded yet. Enter a Join Code inside awnix-oobe or Electron Desk to enroll a PC.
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
                            <td className="py-1.5 text-emerald-300">
                              {ws.ca_trusted ? 'CA ✓' : 'Pending'}
                              {ws.mesh_enrolled ? ' · Mesh ✓' : ''}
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
              className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Sliders className="h-3.5 w-3.5 text-emerald-400" />
                    <span>awsettings Group Policy (GPO) Baseline</span>
                  </h4>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Synced automatically to every domain-joined workstation on enrollment and check-in.
                  </p>
                </div>
                <button
                  type="button"
                  data-server-save-gpo="true"
                  disabled={busy === 'save_gpo'}
                  onClick={() => void handleSaveGpo()}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/18 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-100 hover:bg-emerald-500/28 disabled:opacity-45"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{busy === 'save_gpo' ? 'Saving…' : 'Save GPO'}</span>
                </button>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10.5px]">
                <label className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                  <input
                    type="checkbox"
                    checked={gpo.trust_org_ca}
                    onChange={(e) => setGpo((p) => ({ ...p, trust_org_ca: e.target.checked }))}
                    className="mt-0.5 accent-emerald-400"
                  />
                  <div>
                    <div className="font-semibold text-white">trust_org_ca</div>
                    <div className="text-[9.5px] text-slate-400">Auto-trust *.{internalDomain} Internal CA</div>
                  </div>
                </label>

                <label className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                  <input
                    type="checkbox"
                    checked={gpo.require_awdit}
                    onChange={(e) => setGpo((p) => ({ ...p, require_awdit: e.target.checked }))}
                    className="mt-0.5 accent-emerald-400"
                  />
                  <div>
                    <div className="font-semibold text-white">require_awdit</div>
                    <div className="text-[9.5px] text-slate-400">Tamper-evident audit trail on all mutations</div>
                  </div>
                </label>

                <label className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                  <input
                    type="checkbox"
                    checked={gpo.allow_cloud_byok}
                    onChange={(e) => setGpo((p) => ({ ...p, allow_cloud_byok: e.target.checked }))}
                    className="mt-0.5 accent-emerald-400"
                  />
                  <div>
                    <div className="font-semibold text-white">allow_cloud_byok</div>
                    <div className="text-[9.5px] text-slate-400">Allow workstation cloud BYOK escalation</div>
                  </div>
                </label>

                <label className="space-y-1 rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                  <span className="block font-semibold text-white">ai_routing_mode</span>
                  <select
                    aria-label="GPO AI routing mode"
                    value={gpo.ai_routing_mode}
                    onChange={(e) =>
                      setGpo((p) => ({ ...p, ai_routing_mode: e.target.value as RoutingMode }))
                    }
                    className="w-full rounded-md border border-white/[0.12] bg-black/70 px-2 py-1 text-[10.5px] text-emerald-200 outline-none"
                  >
                    <option value="local_only">local_only ($0 strict)</option>
                    <option value="local_first">local_first (recommended)</option>
                    <option value="hybrid_fusion">hybrid_fusion</option>
                  </select>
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
                        className={`rounded-lg border px-2.5 py-1 transition ${
                          active
                            ? 'border-emerald-400/50 bg-emerald-500/15 font-semibold text-emerald-100'
                            : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {app.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: INGRESS & CADDY (Split-Horizon Subdomains + Exposure + Live Caddyfile) */}
        {tab === 'ingress' && (
          <div className="space-y-4" data-server-panel="ingress">
            {/* Domain Controls */}
            <div className="grid gap-3 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4 sm:grid-cols-2 font-mono text-[11px]">
              <label className="space-y-1">
                <span className="text-[9.5px] uppercase text-slate-400">Internal Split-Horizon Domain (Org CA)</span>
                <input
                  aria-label="Internal domain"
                  value={internalDomain}
                  onChange={(e) => setInternalDomain(e.target.value.trim().toLowerCase())}
                  placeholder="acme.internal"
                  className="w-full rounded-lg border border-white/[0.12] bg-black/50 px-3 py-1.5 text-xs text-emerald-200 outline-none focus:border-emerald-400/50"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[9.5px] uppercase text-slate-400">Optional Public Domain (ACME / Tunnel)</span>
                <input
                  aria-label="Public domain"
                  value={publicDomain}
                  onChange={(e) => setPublicDomain(e.target.value.trim().toLowerCase())}
                  placeholder="acme.com (optional — apps stay private by default)"
                  className="w-full rounded-lg border border-white/[0.12] bg-black/50 px-3 py-1.5 text-xs text-sky-200 outline-none focus:border-sky-400/50"
                />
              </label>
            </div>

            {/* Split-Horizon Subdomain Table */}
            <section className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#090F1B]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Network className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Split-Horizon Subdomain Routing</span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  Switching exposure opens Dry-Run Caddyfile Diff + awdit confirmation
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[10.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.07] bg-black/30 text-[9.5px] uppercase text-slate-400">
                      <th className="px-4 py-2">Service</th>
                      <th className="px-3 py-2">Internal FQDN</th>
                      <th className="px-3 py-2">Port</th>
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
                        <td className="px-4 py-2 font-semibold text-white">{entry.name}</td>
                        <td className="px-3 py-2 text-emerald-300">
                          {entry.subdomain}.{internalDomain}
                        </td>
                        <td className="px-3 py-2 text-slate-400">:{entry.port}</td>
                        <td className="px-3 py-2 text-[10px] text-slate-300">{entry.tls_label}</td>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-1">
                            {(['private', 'public-acme', 'public-tunnel'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                data-server-exposure-btn={`${entry.item_id}:${m}`}
                                onClick={() => void openDryRunExposure(entry.item_id, m)}
                                className={`rounded-md border px-2 py-0.5 text-[9.5px] transition ${
                                  entry.mode === m
                                    ? EXPOSURE_META[m].badgeClass + ' font-semibold'
                                    : 'border-white/[0.08] bg-black/40 text-slate-400 hover:border-white/20 hover:text-slate-200'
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

            {/* Live Rendered Caddyfile Preview */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-emerald-300">
                  Caddyfile Preview (Split-Horizon TLS)
                </span>
                <button
                  type="button"
                  onClick={() => copyText('caddyfile', renderedCaddyfile)}
                  className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/[0.10]"
                >
                  {copiedKey === 'caddyfile' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedKey === 'caddyfile' ? 'Copied' : 'Copy Caddyfile'}</span>
                </button>
              </div>
              <pre
                data-server-caddyfile-preview="true"
                className="max-h-72 overflow-auto rounded-xl border border-white/[0.07] bg-[#04070D] p-3 font-mono text-[10.5px] leading-relaxed text-emerald-200"
              >
                {renderedCaddyfile}
              </pre>
            </section>
          </div>
        )}

        {/* Recent Deploy Receipt */}
        {lastDeployReceipt && (
          <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.08] p-3 font-mono text-[10.5px] text-emerald-200">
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

      {/* ── MANDATORY LIVE DRY-RUN PLAN / EXPOSURE DIFF DRAWER ── */}
      {drawer && (
        <div
          data-server-dry-run-drawer="true"
          className="absolute inset-0 z-30 flex justify-end bg-[#020409]/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawer(null)
          }}
        >
          <div className="flex h-full w-full max-w-[540px] flex-col border-l border-emerald-400/35 bg-[#070B13] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0A101D] px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-200">
                    DRY-RUN PREVIEW
                  </span>
                  <h3 className="truncate text-xs font-bold text-white">
                    {drawer.kind === 'deploy' ? drawer.title : `Exposure Change · ${drawer.itemName}`}
                  </h3>
                </div>
                <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                  {drawer.kind === 'deploy' ? drawer.subtitle : drawer.diffSummary}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dry-run drawer"
                onClick={() => setDrawer(null)}
                className="rounded-lg border border-white/[0.10] p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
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
                    <div className="rounded-xl border border-white/[0.08] bg-black/45 p-2.5">
                      <div className="text-[9px] uppercase text-slate-400">Total RAM</div>
                      <div className="mt-0.5 text-sm font-bold text-white">
                        {(drawer.plan.total_ram_mb / 1024).toFixed(1)} GiB
                      </div>
                      <div className="text-[9px] text-slate-500">{drawer.plan.total_ram_mb} MiB</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-black/45 p-2.5">
                      <div className="text-[9px] uppercase text-slate-400">Total Disk</div>
                      <div className="mt-0.5 text-sm font-bold text-white">{drawer.plan.total_disk_gb} GiB</div>
                      <div className="text-[9px] text-slate-500">Local volumes</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-black/45 p-2.5">
                      <div className="text-[9px] uppercase text-slate-400">Host Ports</div>
                      <div className="mt-0.5 text-sm font-bold text-emerald-300">{drawer.plan.ports.length}</div>
                      <div className="truncate text-[9px] text-slate-500">
                        {drawer.plan.ports.map((p) => `:${p}`).join(' ')}
                      </div>
                    </div>
                  </div>

                  {/* Resolved requires_roles Closure */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0A101D] p-3">
                    <div className="mb-1.5 text-[9.5px] font-bold uppercase text-emerald-300">
                      Resolved requires_roles Closure ({drawer.plan.resolved_roles.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {drawer.plan.resolved_roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-md border border-emerald-400/30 bg-emerald-500/12 px-2 py-0.5 text-emerald-200"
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

                  {/* Blocked Commercial Add-ons (Fail-closed addon vs fail-open free core) */}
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
                  <div className="rounded-xl border border-white/[0.08] bg-[#0A101D] p-3 space-y-2">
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
                            <span className="text-slate-400">
                              :{sd.port} · {sd.exposure}
                            </span>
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
                            className="rounded border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] text-emerald-200"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Would Actions & Deploy Options */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0A101D] p-3 space-y-2">
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">Exact Actions on Apply</div>
                    <ul className="space-y-1 text-[10px] text-slate-300">
                      {drawer.plan.would_actions.map((act, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-400">→</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-2 text-[10px]">
                      <label className="space-y-1 col-span-2">
                        <span className="text-slate-400">Execution Engine</span>
                        <select
                          value={deployEngine}
                          onChange={(e) => setDeployEngine(e.target.value as ServerDeployEngine)}
                          className="w-full rounded-lg border border-white/[0.12] bg-black/60 px-2 py-1 text-white"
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
                          className="accent-emerald-400"
                        />
                        <span>Start services</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-slate-200">
                        <input
                          type="checkbox"
                          checked={enableOidc}
                          onChange={(e) => setEnableOidc(e.target.checked)}
                          className="accent-emerald-400"
                        />
                        <span>Wire ZeroAuthy OIDC</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-slate-200 col-span-2">
                        <input
                          type="checkbox"
                          checked={enableIngress}
                          onChange={(e) => setEnableIngress(e.target.checked)}
                          className="accent-emerald-400"
                        />
                        <span>Write &amp; reload split-horizon Caddyfile</span>
                      </label>
                    </div>
                  </div>

                  {/* Caddyfile Preview */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#04070D] p-3">
                    <div className="mb-1.5 text-[9.5px] font-bold uppercase text-emerald-300">
                      Caddyfile Diff / Preview
                    </div>
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-[10px] leading-relaxed text-emerald-200">
                      {drawer.plan.caddyfile_preview}
                    </pre>
                  </div>
                </>
              ) : (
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

                  <div className="space-y-2">
                    <div className="rounded-xl border border-white/[0.08] bg-[#04070D] p-3">
                      <div className="mb-1 text-[9.5px] uppercase text-slate-400">Before (Current Caddyfile Block)</div>
                      <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-[10px] text-slate-400">
                        {drawer.caddyfileBefore}
                      </pre>
                    </div>
                    <div className="rounded-xl border border-emerald-400/30 bg-[#04070D] p-3">
                      <div className="mb-1 text-[9.5px] uppercase text-emerald-300">After (Proposed Caddyfile Block)</div>
                      <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-[10px] text-emerald-200">
                        {drawer.caddyfileAfter}
                      </pre>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Explicit Confirm & Apply Footer */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0A101D] px-4 py-3 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-slate-200 hover:bg-white/[0.10]"
              >
                Cancel
              </button>
              <button
                type="button"
                data-server-confirm-apply="true"
                disabled={bridgeOffline || busy === 'apply_deploy' || busy === 'apply_exposure'}
                onClick={() =>
                  void (drawer.kind === 'deploy' ? handleConfirmDeploy() : handleConfirmExposure())
                }
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                style={{ backgroundColor: accentHex }}
              >
                {busy === 'apply_deploy' || busy === 'apply_exposure' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Settings2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {bridgeOffline
                    ? 'Connect :47940 to Apply'
                    : drawer.kind === 'deploy'
                      ? 'Confirm & Apply'
                      : 'Confirm & Apply Exposure'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ServerManagerWindow
