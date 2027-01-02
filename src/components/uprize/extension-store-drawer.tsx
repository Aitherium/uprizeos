'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   EXTENSIONS, MODELS & BACKENDS DRAWER — Dark Glass emerald (Apache-2.0)

   Packs · Skills · Agents · Shop · Hardware Models · Backends, backed by the
   same-origin local desktop bridge (`/api/extensions`, `/api/posture`,
   `/api/backends`). On public static hosts it renders an honest "local desktop
   required" state — no localhost probing, no fabricated catalog, and zero
   secrets ever stored in browser localStorage.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpCircle,
  Bot,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Package,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import {
  getTierCapabilities,
  useResolvedSovereignTier,
} from '@/lib/sovereign-trinity'
import {
  applyPosture,
  configureBackend,
  deleteCustomBackend,
  fetchPacksSkillsCatalog,
  FORGE_DIVISIONS_ORDER,
  getEdgeWorkerTelemetry,
  getPosturePlan,
  getQuotaUsage,
  getStaticPacksSkillsCatalog,
  isPlatformBridgeAvailable,
  listBackends,
  listExtensions,
  LOCAL_HOST_REQUIRED,
  MASTER_CATALOG_COUNTS,
  platformFetch,
  probeBackend,
  runExtensionAction,
  runPacksSkillsAction,
  switchBackend,
  type AwBrickItem,
  type AwpackItem,
  type AwskillItem,
  type BackendEntry,
  type BackendsSnapshot,
  type ExtensionAction,
  type ExtensionItem,
  type ExtensionKind,
  type ForgeDivisionSummary,
  type ForgePersonaItem,
  type FusionPreset,
  type PacksSkillsAction,
  type PacksSkillsCatalogResponse,
  type PlatformTierId,
  type PosturePlan,
  type RoutingMode,
} from './platform-bridge'
import type { UnifiedQuotaSnapshot } from '@/lib/quota-telemetry'
import type { TelemetrySummaryResponse } from '@/lib/edge-triage'
import {
  addLocalCustomApp,
  CANONICAL_ECOSYSTEM_APPS,
  fetchEcosystemAppsCatalog,
  installEcosystemApp,
  type EcosystemAppItem,
} from '@/lib/ecosystem-apps'
import {
  AITHERSHOP_BASE_URL,
  CANONICAL_OS_EDITIONS,
  HOMEOS_ISO_RELEASE_URL,
  OPENAW_SIGNUP_URL,
} from '@/lib/os-editions'

export const EXTENSION_STORE_DRAWER_MARKER = 'uprize-extension-store-drawer-v2'

export type StoreTab = 'apps' | Exclude<ExtensionKind, 'all'> | 'bricks' | 'personas' | 'models' | 'backends'

const TABS: readonly { id: StoreTab; label: string; icon: typeof Package }[] = [
  { id: 'apps', label: 'Apps', icon: ShoppingBag },
  { id: 'packs', label: 'Packs', icon: Package },
  { id: 'skills', label: 'Skills', icon: Wand2 },
  { id: 'bricks', label: 'Bricks', icon: Boxes },
  { id: 'personas', label: 'Personas', icon: Users },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'models', label: 'Hardware Models', icon: Cpu },
  { id: 'backends', label: 'Backends', icon: Server },
]

const ROUTING_MODES: readonly { id: RoutingMode; label: string; sub: string }[] = [
  { id: 'local_only', label: 'Local Only ($0)', sub: 'AITHER_OFFLINE=1' },
  { id: 'local_first', label: 'Local First', sub: 'Local → Cloud fallback' },
  { id: 'hybrid_fusion', label: 'Hybrid Fusion', sub: 'Local + Cloud mix' },
  { id: 'cloud_primary', label: 'Cloud Primary', sub: 'BYOK / Cloud lead' },
]

const FUSION_PRESETS: readonly FusionPreset[] = ['sovereign', 'balanced', 'max']

const ACTION_ORDER: readonly ExtensionAction[] = ['install', 'enable', 'disable', 'update', 'remove']
const ALLOWED_ACTIONS: Record<Exclude<ExtensionKind, 'all'>, readonly ExtensionAction[]> = {
  packs: ['install', 'enable', 'disable', 'remove', 'update'],
  agents: ['install', 'enable', 'disable', 'remove', 'update'],
  shop: ['install', 'enable', 'disable', 'remove', 'update'],
  skills: ['install', 'update', 'remove'],
}

export interface StoreAwpackPackage {
  name: string
  kind: string
  installedVersion: string
  latestVersion: string
  updateAvailable: boolean
  held: boolean
  summary: string
}

export interface StoreAwpackSnapshot {
  live: boolean
  repoId: string
  signedPackageCount: number
  packages: StoreAwpackPackage[]
  updatesCount: number
  awcode: {
    installed: boolean
    version: string
    latestVersion: string
    updateAvailable: boolean
  }
}

export interface ExtensionStoreDrawerProps {
  open: boolean
  accentHex: string
  activeOsTier?: PlatformTierId
  onOpenChange: (open: boolean) => void
  initialTab?: StoreTab
  initialAwpackStatus?: Partial<StoreAwpackSnapshot> | null
  onBackendChanged?: (snap: BackendsSnapshot) => void
  onSummonPersona?: (personaId: string, prompt: string, flagshipApp?: string | null) => void
  onLaunchEcosystemApp?: (app: EcosystemAppItem) => void
  onPinToRolodex?: (app: EcosystemAppItem) => void
  onOpenEditions?: (focusTier?: PlatformTierId) => void
}

const STATIC_STORE_AWPACK_PACKAGES: readonly StoreAwpackPackage[] = [
  {
    name: 'awcode',
    kind: 'app',
    installedVersion: '0.1.0',
    latestVersion: '0.1.0',
    updateAvailable: false,
    held: false,
    summary: 'Native Aitherium coding IDE with singleton window focus and awsh terminal.',
  },
  {
    name: 'awpack',
    kind: 'brick',
    installedVersion: '0.4.0',
    latestVersion: '0.4.0',
    updateAvailable: false,
    held: false,
    summary: 'Signed Ed25519 package manager for aw* bricks, toolpacks, and UI bundles.',
  },
  {
    name: 'awdk',
    kind: 'brick',
    installedVersion: '0.4.0',
    latestVersion: '0.4.0',
    updateAvailable: false,
    held: false,
    summary: 'Aither developer kit (adk-pack) and local workspace bridge runtime.',
  },
  {
    name: 'awsh',
    kind: 'brick',
    installedVersion: '0.4.0',
    latestVersion: '0.4.0',
    updateAvailable: false,
    held: false,
    summary: 'Sovereign shell with local-first intent routing and receipts.',
  },
  {
    name: 'aitheros-ui',
    kind: 'ui',
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    updateAvailable: false,
    held: false,
    summary: 'Signed AitherOS / UprizeOS desktop shell and Hearth experience.',
  },
]

function getStaticStoreAwpackSnapshot(
  override?: Partial<StoreAwpackSnapshot> | null,
): StoreAwpackSnapshot {
  const packages = override?.packages
    ? override.packages.map((p) => ({ ...p }))
    : STATIC_STORE_AWPACK_PACKAGES.map((p) => ({ ...p }))
  const updatesCount =
    typeof override?.updatesCount === 'number'
      ? override.updatesCount
      : packages.filter((p) => p.updateAvailable && !p.held).length
  const awcodePkg = packages.find((p) => p.name === 'awcode')
  return {
    live: Boolean(override?.live),
    repoId: override?.repoId || 'aitherium-official',
    signedPackageCount: override?.signedPackageCount ?? 45,
    packages,
    updatesCount,
    awcode: override?.awcode || {
      installed: false,
      version: awcodePkg?.installedVersion || '0.1.0',
      latestVersion: awcodePkg?.latestVersion || '0.1.0',
      updateAvailable: Boolean(awcodePkg?.updateAvailable),
    },
  }
}

export function normalizeStoreAwpackPayload(raw: unknown): StoreAwpackSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const hasSnapshotFields =
    Array.isArray(obj.packages) ||
    Array.isArray(obj.stack) ||
    Array.isArray(obj.items) ||
    Array.isArray(obj.installed) ||
    Array.isArray(obj.updates) ||
    Array.isArray(obj.available_updates) ||
    (obj.awcode !== null && typeof obj.awcode === 'object')
  if (!hasSnapshotFields) return null
  const heldSet = new Set<string>()
  if (Array.isArray(obj.holds)) {
    for (const h of obj.holds) if (typeof h === 'string') heldSet.add(h)
  } else if (obj.holds && typeof obj.holds === 'object') {
    for (const [k, v] of Object.entries(obj.holds as Record<string, unknown>)) {
      if (v) heldSet.add(k)
    }
  }
  const updateMap = new Map<string, Record<string, unknown>>()
  const rawUpdates = Array.isArray(obj.updates)
    ? obj.updates
    : Array.isArray(obj.available_updates)
      ? obj.available_updates
      : []
  for (const item of rawUpdates) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>
      const name = String(rec.name || rec.package || rec.id || '').trim()
      if (name) updateMap.set(name, rec)
    }
  }
  const rawPkgs = Array.isArray(obj.packages)
    ? obj.packages
    : Array.isArray(obj.stack)
      ? obj.stack
      : Array.isArray(obj.items)
        ? obj.items
        : Array.isArray(obj.installed)
          ? obj.installed
          : []
  const byName = new Map<string, StoreAwpackPackage>()
  for (const item of rawPkgs) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const name = String(rec.name || rec.package || rec.id || '').trim()
    if (!name) continue
    const upd = updateMap.get(name)
    const installedVersion = String(
      rec.installed_version || rec.installedVersion || rec.current_version || rec.version || '0.0.0',
    )
    const latestVersion = String(
      upd?.latest_version ||
        upd?.target_version ||
        upd?.available_version ||
        upd?.version ||
        rec.latest_version ||
        rec.latestVersion ||
        rec.available_version ||
        installedVersion,
    )
    const held = Boolean(rec.held || heldSet.has(name))
    const updateAvailable = Boolean(
      upd || rec.update_available || rec.updateAvailable || (latestVersion && latestVersion !== installedVersion),
    )
    byName.set(name, {
      name,
      kind: String(rec.kind || rec.category || 'brick'),
      installedVersion,
      latestVersion,
      updateAvailable,
      held,
      summary: String(rec.summary || rec.description || ''),
    })
  }
  for (const [name, upd] of updateMap.entries()) {
    if (!byName.has(name)) {
      const installedVersion = String(upd.installed_version || upd.current_version || '0.0.0')
      const latestVersion = String(upd.latest_version || upd.target_version || upd.version || installedVersion)
      byName.set(name, {
        name,
        kind: String(upd.kind || 'brick'),
        installedVersion,
        latestVersion,
        updateAvailable: true,
        held: Boolean(upd.held || heldSet.has(name)),
        summary: String(upd.summary || upd.description || ''),
      })
    }
  }
  const packages = byName.size > 0 ? Array.from(byName.values()) : STATIC_STORE_AWPACK_PACKAGES.map((p) => ({ ...p }))
  const rawAwcode = (obj.awcode && typeof obj.awcode === 'object' ? obj.awcode : {}) as Record<string, unknown>
  const awcodePkg = packages.find((p) => p.name === 'awcode')
  const awcodeVer = String(rawAwcode.version || rawAwcode.installed_version || awcodePkg?.installedVersion || '0.1.0')
  const awcodeLatest = String(rawAwcode.latest_version || awcodePkg?.latestVersion || awcodeVer)
  const updatesCount =
    typeof obj.updates_count === 'number'
      ? obj.updates_count
      : typeof obj.available_count === 'number'
        ? obj.available_count
        : typeof obj.available_updates === 'number'
          ? obj.available_updates
          : packages.filter((p) => p.updateAvailable && !p.held).length
  const reposArr = Array.isArray(obj.repos) ? (obj.repos as Record<string, unknown>[]) : []
  const repoId = String(
    obj.repo_id ||
      (obj.repo && typeof obj.repo === 'object' ? (obj.repo as Record<string, unknown>).id : obj.repo) ||
      reposArr[0]?.id ||
      'aitherium-official',
  )
  return {
    live: true,
    repoId,
    signedPackageCount: Number(obj.signed_package_count || obj.repo_package_count || obj.total_packages || 45),
    packages,
    updatesCount,
    awcode: {
      installed: Boolean(rawAwcode.installed ?? rawAwcode.present ?? rawAwcode.available ?? false),
      version: awcodeVer,
      latestVersion: awcodeLatest,
      updateAvailable: Boolean(rawAwcode.update_available ?? awcodePkg?.updateAvailable ?? awcodeLatest !== awcodeVer),
    },
  }
}

function statusTone(status?: string): string {
  const s = String(status || '').toLowerCase()
  if (s === 'installed' || s === 'enabled' || s === 'learned' || s === 'published' || s === 'active') {
    return 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
  }
  if (s === 'preview' || s === 'pending' || s === 'updating') {
    return 'border-amber-400/35 bg-amber-500/12 text-amber-200'
  }
  if (s === 'disabled' || s === 'error' || s === 'failed') {
    return 'border-white/[0.10] bg-white/[0.04] text-slate-300'
  }
  return 'border-white/[0.10] bg-white/[0.04] text-slate-300'
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

function DrawerSkeletonCards() {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading items">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="animate-pulse motion-reduce:animate-none rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-36 rounded bg-white/[0.08]" />
            <div className="h-4 w-16 rounded-full bg-white/[0.06]" />
          </div>
          <div className="mt-2.5 h-2.5 w-4/5 rounded bg-white/[0.05]" />
          <div className="mt-3 flex gap-2">
            <div className="h-6 w-16 rounded-lg bg-white/[0.07]" />
            <div className="h-6 w-16 rounded-lg bg-white/[0.05]" />
          </div>
        </div>
      ))}
    </div>
  )
}

function itemActions(kind: Exclude<ExtensionKind, 'all'>, item: ExtensionItem): ExtensionAction[] {
  const allowed = ALLOWED_ACTIONS[kind]
  const offered = Array.isArray(item.actions) && item.actions.length > 0
    ? item.actions.map((a) => String(a).toLowerCase())
    : item.installed
      ? ['update', 'remove']
      : ['install']
  return ACTION_ORDER.filter((a) => allowed.includes(a) && offered.includes(a))
}

function isLocalKind(b: BackendEntry): boolean {
  const k = String(b.kind || b.category || '').toLowerCase()
  return k === 'local' || k === 'mesh' || k === 'lan'
}

export function ExtensionStoreDrawer({
  open,
  accentHex,
  activeOsTier,
  onOpenChange,
  initialTab = 'apps',
  initialAwpackStatus = null,
  onBackendChanged,
  onSummonPersona,
  onLaunchEcosystemApp,
  onPinToRolodex,
  onOpenEditions,
}: ExtensionStoreDrawerProps) {
  const resolvedTier = useResolvedSovereignTier(activeOsTier, 'uprizeos')
  const tierCaps = useMemo(() => getTierCapabilities(resolvedTier, 'uprizeos'), [resolvedTier])
  const showAwStackControls = tierCaps.openCopilot

  const [tab, setTab] = useState<StoreTab>(initialTab)
  const [query, setQuery] = useState('')
  const [divisionFilter, setDivisionFilter] = useState<string>('')
  const [scopeToTier, setScopeToTier] = useState(false)
  const [packsFilter, setPacksFilter] = useState<'all' | 'aw_stack' | 'updates'>('all')
  const [awpackSnap, setAwpackSnap] = useState<StoreAwpackSnapshot>(() =>
    getStaticStoreAwpackSnapshot(initialAwpackStatus),
  )
  const [copiedCmdKey, setCopiedCmdKey] = useState<string | null>(null)
  const [items, setItems] = useState<ExtensionItem[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [catalogSnap, setCatalogSnap] = useState<PacksSkillsCatalogResponse>(() =>
    getStaticPacksSkillsCatalog('all'),
  )
  const [catalogLive, setCatalogLive] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [plan, setPlan] = useState<PosturePlan | null>(null)
  const [backends, setBackends] = useState<BackendsSnapshot | null>(null)
  const [quotaSnap, setQuotaSnap] = useState<UnifiedQuotaSnapshot | null>(null)
  const [edgeTelemetry, setEdgeTelemetry] = useState<TelemetrySummaryResponse | null>(null)
  const [keyEditId, setKeyEditId] = useState<string | null>(null)
  const [keyInput, setKeyInput] = useState('')
  const [modelDrafts, setModelDrafts] = useState<Record<string, string>>({})
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [customId, setCustomId] = useState('')
  const [customLabel, setCustomLabel] = useState('')
  const [customUrl, setCustomUrl] = useState('')
  const [customModel, setCustomModel] = useState('')
  const [customKey, setCustomKey] = useState('')
  const [customFormError, setCustomFormError] = useState<string | null>(null)
  const [ecoApps, setEcoApps] = useState<EcosystemAppItem[]>(() => [...CANONICAL_ECOSYSTEM_APPS])
  const [ecoLive, setEcoLive] = useState(false)
  const [ecoWorkspaceSlug, setEcoWorkspaceSlug] = useState('')
  const [ecoCat, setEcoCat] = useState('All')
  const [showAddEcoApp, setShowAddEcoApp] = useState(false)
  const [newAppName, setNewAppName] = useState('')
  const [newAppUrl, setNewAppUrl] = useState('')
  const [newAppCat, setNewAppCat] = useState('Custom')
  const [newAppTagline, setNewAppTagline] = useState('')
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const bridge = bridgeLive

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab)
    }
  }, [open, initialTab])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (keyEditId) {
          setKeyEditId(null)
          setKeyInput('')
        } else if (showCustomForm) {
          setShowCustomForm(false)
          setCustomFormError(null)
        } else {
          onOpenChange(false)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, keyEditId, showCustomForm, onOpenChange])

  const refresh = useCallback(async (probeAll = false) => {
    if (!open) return
    setLoading(true)
    if (tab === 'apps') {
      const cat = await fetchEcosystemAppsCatalog()
      setEcoApps(cat.apps)
      setEcoLive(cat.live)
      setEcoWorkspaceSlug(cat.workspaceSlug)
      if (isPlatformBridgeAvailable() && showAwStackControls) {
        const awRes = await platformFetch<Record<string, unknown>>(
          `/api/awpack/status?tier=${encodeURIComponent(resolvedTier)}`,
          { timeoutMs: 5000 },
        )
        if (awRes.ok && awRes.data) {
          const parsed = normalizeStoreAwpackPayload(awRes.data)
          if (parsed) setAwpackSnap(parsed)
        }
      }
      setNotice(null)
    } else if (tab === 'models') {
      const r = await getPosturePlan()
      setPlan(r.data && Object.keys(r.data).length > 0 ? r.data : null)
      if (!r.ok && r.offline) setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
      else if (r.data?.available === false) setNotice({ tone: 'warn', text: r.data.detail || 'Hardware posture helper not installed yet' })
      else setNotice(null)
    } else if (tab === 'backends') {
      const [r, qSnap, edgeTel] = await Promise.all([
        listBackends(probeAll),
        getQuotaUsage(),
        getEdgeWorkerTelemetry(),
      ])
      setQuotaSnap(qSnap)
      setEdgeTelemetry(edgeTel)
      if (r.ok && r.data) {
        setBridgeLive(true)
        setBackends(r.data)
        onBackendChanged?.(r.data)
        setNotice(null)
      } else if (r.offline) {
        setBridgeLive(false)
        setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
      } else {
        setNotice({ tone: 'err', text: r.error || 'Could not load backends' })
      }
    } else if (tab === 'packs' || tab === 'skills' || tab === 'bricks' || tab === 'personas') {
      const qTrim = query.trim()
      const divParam = tab === 'personas' ? divisionFilter : ''
      const tierParam = scopeToTier && activeOsTier ? activeOsTier : ''
      if (isPlatformBridgeAvailable()) {
        const [catRes, awRes] = await Promise.all([
          fetchPacksSkillsCatalog(tab, tierParam, qTrim, divParam),
          tab === 'packs' && showAwStackControls
            ? platformFetch<Record<string, unknown>>(
                `/api/awpack/status?tier=${encodeURIComponent(resolvedTier)}`,
                { timeoutMs: 5000 },
              )
            : Promise.resolve(null),
        ])
        if (awRes?.ok && awRes.data) {
          const parsedAw = normalizeStoreAwpackPayload(awRes.data)
          if (parsedAw) setAwpackSnap(parsedAw)
        }
        if (catRes.ok && catRes.data) {
          setBridgeLive(true)
          setCatalogLive(true)
          setCatalogSnap((prev) => ({
            ...prev,
            ...catRes.data,
            counts: catRes.data.counts || prev.counts,
          }))
          setNotice(null)
        } else {
          setCatalogLive(false)
          if (catRes.offline) setBridgeLive(false)
          setCatalogSnap(getStaticPacksSkillsCatalog(tab, tierParam, qTrim, divParam))
          setNotice({
            tone: 'warn',
            text: `Static Preview (${MASTER_CATALOG_COUNTS.packs} packs · ${MASTER_CATALOG_COUNTS.skills} skills · ${MASTER_CATALOG_COUNTS.bricks} bricks · ${MASTER_CATALOG_COUNTS.personas} personas) — ${LOCAL_HOST_REQUIRED}`,
          })
        }
      } else {
        setBridgeLive(false)
        setCatalogLive(false)
        setCatalogSnap(getStaticPacksSkillsCatalog(tab, tierParam, qTrim, divParam))
        setNotice({
          tone: 'warn',
          text: `Static Preview (${MASTER_CATALOG_COUNTS.packs} packs · ${MASTER_CATALOG_COUNTS.skills} skills · ${MASTER_CATALOG_COUNTS.bricks} bricks · ${MASTER_CATALOG_COUNTS.personas} personas) — ${LOCAL_HOST_REQUIRED}`,
        })
      }
    } else {
      const r = await listExtensions(tab, query.trim())
      const nextItems = Array.isArray(r.data?.items) ? r.data.items : []
      if (tab === 'shop' && (r.offline || nextItems.length === 0)) {
        const cat = await fetchEcosystemAppsCatalog()
        setEcoApps(cat.apps)
        setEcoLive(cat.live)
        setEcoWorkspaceSlug(cat.workspaceSlug)
        setItems([])
        setNotice(null)
      } else {
        setItems(nextItems)
        setCounts(r.data?.counts || {})
        if (r.offline) {
          setBridgeLive(false)
          setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
        } else if (r.data?.available === false) setNotice({ tone: 'warn', text: r.data.detail || 'Extension spine not installed on this desktop yet' })
        else if (!r.ok) setNotice({ tone: 'err', text: r.error || 'Could not load extensions' })
        else {
          setBridgeLive(true)
          if (r.data?.adk_available === false) setNotice({ tone: 'warn', text: 'adk CLI not found — showing locally installed items only' })
          else setNotice(null)
        }
      }
    }
    setLoading(false)
  }, [open, tab, query, divisionFilter, scopeToTier, activeOsTier, onBackendChanged, resolvedTier, showAwStackControls])

  const copyGuidanceCmd = useCallback((key: string, cmd: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(cmd).catch(() => {})
    }
    setCopiedCmdKey(key)
    setNotice({ tone: 'ok', text: `Copied ${label}: ${cmd}` })
    window.setTimeout(() => setCopiedCmdKey((prev) => (prev === key ? null : prev)), 1800)
  }, [])

  const doAwpackCheck = async () => {
    if (!isPlatformBridgeAvailable()) {
      copyGuidanceCmd('awpack:check', 'awpack repo sync && awpack check', 'awpack check command')
      return
    }
    setBusyKey('awpack:check')
    const r = await platformFetch<Record<string, unknown>>('/api/awpack/check', {
      method: 'POST',
      body: { sync: true, tier: resolvedTier },
      timeoutMs: 30000,
    })
    setBusyKey(null)
    if (r.ok && r.data) {
      const parsed = normalizeStoreAwpackPayload(r.data)
      if (parsed) {
        setAwpackSnap(parsed)
        setNotice({
          tone: 'ok',
          text:
            parsed.updatesCount > 0
              ? `Synced ${parsed.repoId}: ${parsed.updatesCount} signed update(s) ready.`
              : `Synced ${parsed.repoId}: all aw* stack packages are up to date.`,
        })
        return
      }
    }
    setNotice({ tone: 'err', text: r.error || 'Could not check signed awpack updates.' })
  }

  const doAwpackUpgrade = async (pkgName?: string) => {
    const key = pkgName ? `awpack:upgrade:${pkgName}` : 'awpack:upgrade:all'
    if (!isPlatformBridgeAvailable()) {
      const cmd = pkgName
        ? `awpack upgrade --package ${pkgName} --apply --execute`
        : 'awpack upgrade --apply --execute'
      copyGuidanceCmd(key, cmd, pkgName ? `${pkgName} upgrade command` : 'awpack upgrade command')
      return
    }
    setBusyKey(key)
    const r = await platformFetch<Record<string, unknown>>('/api/awpack/upgrade', {
      method: 'POST',
      body: pkgName
        ? { apply: true, execute: true, package: pkgName, packages: [pkgName], tier: resolvedTier }
        : { apply: true, execute: true, tier: resolvedTier },
      timeoutMs: 90000,
    })
    setBusyKey(null)
    if (r.ok) {
      const parsed = normalizeStoreAwpackPayload(r.data)
      if (parsed) setAwpackSnap(parsed)
      else void refresh(false)
      setNotice({
        tone: 'ok',
        text: pkgName ? `Updated ${pkgName} via signed awpack.` : 'Applied all available signed awpack updates.',
      })
      return
    }
    setNotice({ tone: 'err', text: r.error || `Upgrade failed for ${pkgName || 'aw* stack'}.` })
  }

  const doAwcodeAction = async (action: 'launch' | 'install') => {
    const key = `awcode:${action}`
    if (!isPlatformBridgeAvailable()) {
      const cmd = action === 'install' ? 'awnix-awcode --install' : 'awnix-awcode'
      copyGuidanceCmd(key, cmd, `AwCode ${action} command`)
      return
    }
    if (action === 'install' && awpackSnap.awcode.installed && awpackSnap.awcode.updateAvailable) {
      await doAwpackUpgrade('awcode')
      return
    }
    setBusyKey(key)
    const r = await platformFetch<Record<string, unknown>>('/api/awcode/launch', {
      method: 'POST',
      body: { action, install: action === 'install', tier: resolvedTier },
      timeoutMs: 30000,
    })
    setBusyKey(null)
    if (r.ok) {
      const detail = typeof r.data?.detail === 'string' ? r.data.detail : ''
      setNotice({
        tone: 'ok',
        text:
          detail ||
          (action === 'install'
            ? 'AwCode Native IDE install/update triggered via local bridge.'
            : 'Launched or focused AwCode Native IDE.'),
      })
      if (action === 'install') void refresh(false)
      return
    }
    setNotice({ tone: 'err', text: r.error || `Could not ${action} AwCode.` })
  }

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => void refresh(false), query && tab !== 'models' && tab !== 'backends' ? 260 : 0)
    return () => window.clearTimeout(t)
  }, [open, refresh, query, tab])

  const doAction = async (item: ExtensionItem, action: ExtensionAction) => {
    if (tab === 'apps' || tab === 'models' || tab === 'backends' || tab === 'bricks' || tab === 'personas') return
    const key = `${item.id}:${action}`
    setBusyKey(key)
    const r = await runExtensionAction(tab, item.id, action)
    setBusyKey(null)
    setNotice(
      r.ok
        ? { tone: 'ok', text: `${action} ${item.name || item.id} complete.` }
        : { tone: 'err', text: `${action} ${item.name || item.id} failed: ${r.error || 'error'}` },
    )
    void refresh(false)
  }

  const doCatalogAction = async (
    kind: 'packs' | 'skills' | 'bricks' | 'personas',
    id: string,
    action: PacksSkillsAction,
    persona?: ForgePersonaItem,
  ) => {
    const key = `${kind}:${id}:${action}`
    if (!bridge) {
      if (kind === 'personas' && action === 'summon_persona' && persona && onSummonPersona) {
        onSummonPersona(
          persona.id,
          `Summon @${persona.name} (${persona.division}) — ${persona.role}`,
          persona.flagship_app,
        )
        setNotice({ tone: 'ok', text: `Opened @${persona.name} workspace preview (connect local Aither bridge for native launch)` })
        return
      }
      setNotice({ tone: 'warn', text: `${LOCAL_HOST_REQUIRED} (${kind}/${id} · ${action})` })
      return
    }
    setBusyKey(key)
    const r = await runPacksSkillsAction(kind, id, action)
    setBusyKey(null)
    if (r.ok && r.data) {
      setNotice({
        tone: 'ok',
        text: r.data.detail || `${action} ${id} complete${r.data.method ? ` (${r.data.method})` : ''}.`,
      })
      if (kind === 'personas' && action === 'summon_persona' && persona && onSummonPersona && !r.data.launched) {
        onSummonPersona(
          persona.id,
          `Summon @${persona.name} (${persona.division}) — ${persona.role}`,
          persona.flagship_app,
        )
      }
      void refresh(false)
    } else {
      setNotice({ tone: 'err', text: `${action} ${id} failed: ${r.error || r.data?.error || 'error'}` })
    }
  }

  const doPosture = async (posture: string, dryRun = false) => {
    setBusyKey(`posture:${posture}`)
    const r = await applyPosture(posture, dryRun)
    setBusyKey(null)
    const out = r.data as { posture?: string; applied?: boolean; output_tail?: string }
    setNotice(
      r.ok
        ? { tone: 'ok', text: dryRun ? `Preview: ${out.posture || posture}` : `Applied posture ${out.posture || posture}` }
        : { tone: 'err', text: `Posture ${posture} failed: ${r.error || 'error'}` },
    )
    void refresh(false)
  }

  const doSwitch = async (payload: {
    backend_id?: string
    model?: string
    routing_mode?: RoutingMode
    fallback_backend_id?: string
    fusion_preset?: FusionPreset
  }) => {
    if (!bridge) {
      setNotice({ tone: 'warn', text: LOCAL_HOST_REQUIRED })
      return
    }
    const key = `switch:${payload.backend_id || payload.routing_mode || payload.fallback_backend_id || payload.fusion_preset || 'mode'}`
    setBusyKey(key)
    const r = await switchBackend(payload)
    setBusyKey(null)
    if (!r.ok) {
      setNotice({ tone: 'err', text: `Switch failed (${r.status}): ${r.error || 'configure API key first'}` })
      return
    }
    setNotice({
      tone: 'ok',
      text: `Active routing updated: ${r.data.active_backend_id || payload.backend_id || backends?.active_backend_id || 'local'} (${r.data.routing_mode || payload.routing_mode || backends?.routing_mode || 'local_only'}).`,
    })
    void refresh(false)
  }

  const doProbe = async (backendId: string) => {
    if (!bridge) return
    setBusyKey(`probe:${backendId}`)
    const r = await probeBackend(backendId)
    setBusyKey(null)
    if (r.ok && r.data) {
      const ms = typeof r.data.latency_ms === 'number' ? `${r.data.latency_ms}ms` : ''
      const mods = Array.isArray(r.data.discovered_models) ? r.data.discovered_models : []
      setNotice({
        tone: r.data.reachable ? 'ok' : 'warn',
        text: r.data.reachable
          ? `${backendId} online ${ms}${mods.length ? ` · ${mods.length} model(s)` : ''}`
          : `${backendId} unreachable: ${r.data.error || `HTTP ${r.data.status_code || 0}`}`,
      })
      setBackends((prev) => {
        if (!prev?.backends) return prev
        return {
          ...prev,
          backends: prev.backends.map((b) =>
            b.id === backendId
              ? {
                  ...b,
                  reachable: Boolean(r.data.reachable),
                  latency_ms: r.data.latency_ms ?? b.latency_ms,
                  discovered_models: mods.length > 0 ? mods : b.discovered_models,
                }
              : b,
          ),
        }
      })
    } else {
      setNotice({ tone: 'err', text: `Probe ${backendId} failed: ${r.error || 'offline'}` })
    }
  }

  const saveBackendKey = async (backendId: string) => {
    const secretVal = keyInput.trim()
    setKeyInput('') // Clear immediately from React state — never persist in browser storage
    if (!secretVal) return
    setBusyKey(`key:${backendId}`)
    const r = await configureBackend({ backend_id: backendId, api_key: secretVal })
    setBusyKey(null)
    setKeyEditId(null)
    if (r.ok) {
      setNotice({ tone: 'ok', text: `Stored key for ${backendId} in OS keyring (${r.data.secret_key_name || 'adk secret'}).` })
      void refresh(false)
    } else {
      setNotice({ tone: 'err', text: `Key save failed: ${r.error || 'rejected'}` })
    }
  }

  const saveCustomBackend = async () => {
    setCustomFormError(null)
    const id = customId.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-')
    const url = customUrl.trim()
    if (!id) {
      setCustomFormError('Enter an endpoint ID (for example: my-vllm).')
      setNotice({ tone: 'warn', text: 'Custom backend ID is required.' })
      return
    }
    if (!url || !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url)) {
      setCustomFormError('Enter a valid http:// or https:// OpenAI-compatible base URL.')
      setNotice({ tone: 'warn', text: 'Enter a valid http:// or https:// base URL.' })
      return
    }
    const blockedRe = /(?:^|[:/_.-])(?:anthropic|claude)(?:$|[:/_.-])|api\.anthropic\.com/i
    if (blockedRe.test(id) || blockedRe.test(url) || blockedRe.test(customModel.trim()) || blockedRe.test(customLabel.trim())) {
      const msg = 'Blocked by AitherMesh sovereignty policy: Anthropic / Claude endpoints and models are prohibited.'
      setCustomFormError(msg)
      setNotice({ tone: 'err', text: msg })
      return
    }
    const secretVal = customKey.trim()
    setCustomKey('') // Clear write-only secret immediately
    setBusyKey('custom:add')
    const r = await configureBackend({
      backend_id: id,
      label: customLabel.trim() || id,
      base_url: url,
      model: customModel.trim() || 'default',
      kind: 'custom',
      ...(secretVal ? { api_key: secretVal } : {}),
    })
    setBusyKey(null)
    if (!r.ok) {
      const errMsg = `Add custom endpoint failed (${r.status}): ${r.error || 'invalid URL'}`
      setCustomFormError(errMsg)
      setNotice({ tone: 'err', text: errMsg })
      return
    }
    setCustomId('')
    setCustomLabel('')
    setCustomUrl('')
    setCustomModel('')
    setCustomFormError(null)
    setShowCustomForm(false)
    setNotice({ tone: 'ok', text: `Added custom OpenAI-compatible backend "${id}".` })
    void refresh(false)
  }

  const doDeleteCustom = async (backendId: string) => {
    setBusyKey(`del:${backendId}`)
    const r = await deleteCustomBackend(backendId)
    setBusyKey(null)
    setNotice(
      r.ok
        ? { tone: 'ok', text: `Deleted custom backend ${backendId}` }
        : { tone: 'err', text: `Delete failed: ${r.error || 'built-in preset cannot be deleted'}` },
    )
    void refresh(false)
  }

  const hw = plan?.hardware || {}
  const tabCount = useMemo(() => {
    const c = catalogSnap.counts || MASTER_CATALOG_COUNTS
    const map: Record<string, number | undefined> = {
      apps: ecoApps.length,
      packs: c.packs ?? counts.packs ?? MASTER_CATALOG_COUNTS.packs,
      skills: c.skills ?? counts.skills ?? MASTER_CATALOG_COUNTS.skills,
      bricks: c.bricks ?? MASTER_CATALOG_COUNTS.bricks,
      personas: c.personas ?? MASTER_CATALOG_COUNTS.personas,
      agents: counts.agents,
      shop: counts.shop ?? ecoApps.length,
      backends: backends?.backends?.length,
    }
    return map
  }, [catalogSnap.counts, counts, backends?.backends?.length, ecoApps.length])

  const catalogPacks: AwpackItem[] = catalogSnap.packs || []
  const catalogSkills: AwskillItem[] = catalogSnap.skills || []
  const catalogBricks: AwBrickItem[] = catalogSnap.bricks || []
  const catalogPersonas: ForgePersonaItem[] = catalogSnap.personas || []
  const catalogDivisions: ForgeDivisionSummary[] = catalogSnap.divisions || []

  const allBackends = useMemo(() => backends?.backends || [], [backends?.backends])
  const localBackends = useMemo(() => allBackends.filter(isLocalKind), [allBackends])
  const cloudBackends = useMemo(() => allBackends.filter((b) => !isLocalKind(b)), [allBackends])

  if (!open) return null

  const renderBackendCard = (b: BackendEntry) => {
    const isActive = backends?.active_backend_id === b.id || b.active === true
    const modelsList = Array.from(
      new Set([...(b.discovered_models || []), ...(b.models || []), ...(b.model ? [b.model] : [])].filter(Boolean)),
    )
    const selectedModel = modelDrafts[b.id] ?? b.model ?? modelsList[0] ?? ''
    const isCustom = b.is_custom === true || b.builtin === false || b.kind === 'custom'
    const isLocal = isLocalKind(b)

    return (
      <div
        key={b.id}
        data-uprize-backend-card={b.id}
        className={`rounded-xl border p-3 transition-colors duration-150 ${
          isActive
            ? 'border-[var(--dg-accent,#38bdf8)]/50 bg-[var(--dg-accent,#38bdf8)]/[0.08]'
            : 'border-white/[0.08] bg-white/[0.025] hover:border-white/[0.16]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                title={b.reachable ? 'Online and reachable' : 'Offline or not yet probed'}
                className={`h-2 w-2 shrink-0 rounded-full ${
                  b.reachable ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : 'bg-slate-500'
                }`}
              />
              <span className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{b.label || b.name || b.id}</span>
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                  isLocal
                    ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200'
                    : 'border-sky-400/30 bg-sky-500/12 text-sky-200'
                }`}
              >
                {isLocal ? '$0 LOCAL' : b.cost_tier === 'metered' ? 'CLOUD' : 'BYOK'}
              </span>
              {b.key_configured && !isLocal && (
                <span className="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/30 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9px] text-emerald-200">
                  <Check className="h-2.5 w-2.5" strokeWidth={2} />
                  <span>Key</span>
                </span>
              )}
              {typeof b.latency_ms === 'number' && (
                <span className="font-mono text-[9.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">{b.latency_ms}ms</span>
              )}
            </div>
            {b.base_url && (
              <div className="mt-0.5 truncate font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]" title={b.base_url}>
                {b.base_url}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={!bridge || busyKey !== null}
              onClick={() => void doProbe(b.id)}
              className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-1 font-mono text-[9.5px] text-slate-200 transition-colors duration-150 hover:bg-white/[0.09] disabled:opacity-40 ${FOCUS_RING}`}
              title="Probe endpoint & discover models"
            >
              {busyKey === `probe:${b.id}` ? 'Probing…' : 'Probe'}
            </button>
            <button
              type="button"
              disabled={!bridge || busyKey !== null || isActive}
              onClick={() => void doSwitch({ backend_id: b.id, ...(selectedModel ? { model: selectedModel } : {}) })}
              className={`rounded-lg px-2.5 py-1 font-mono text-[9.5px] font-semibold transition-colors duration-150 disabled:opacity-45 ${FOCUS_RING} ${
                isActive
                  ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                  : 'text-[#07080b] hover:opacity-90'
              }`}
              style={!isActive ? { backgroundColor: accentHex } : undefined}
            >
              {busyKey === `switch:${b.id}` ? '…' : isActive ? 'Active' : 'Activate'}
            </button>
          </div>
        </div>

        {/* Model picker & Keyring controls */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {modelsList.length > 1 ? (
            <select
              aria-label={`Model for ${b.label || b.id}`}
              value={selectedModel}
              onChange={(e) => setModelDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))}
              className={`min-w-[140px] flex-1 rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1 font-mono text-[10px] text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
            >
              {modelsList.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          ) : (
            <input
              aria-label={`Model ID for ${b.label || b.id}`}
              value={selectedModel}
              onChange={(e) => setModelDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))}
              placeholder="Model ID…"
              className={`min-w-[130px] flex-1 rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1 font-mono text-[10px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
            />
          )}
          {!isLocal && (
            <button
              type="button"
              disabled={!bridge}
              onClick={() => {
                setKeyEditId((cur) => (cur === b.id ? null : b.id))
                setKeyInput('')
              }}
              className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-1 font-mono text-[9.5px] text-slate-200 transition-colors duration-150 hover:bg-white/[0.09] disabled:opacity-40 ${FOCUS_RING}`}
              title="Store API key write-only in OS keyring (adk secret set)"
            >
              <KeyRound className="h-3 w-3 text-violet-300" strokeWidth={1.6} />
              <span>{b.key_configured ? 'Update Key' : 'Set Key'}</span>
            </button>
          )}
          {isCustom && (
            <button
              type="button"
              disabled={!bridge || busyKey !== null}
              onClick={() => void doDeleteCustom(b.id)}
              className={`rounded-lg border border-rose-400/30 bg-rose-500/10 p-1.5 text-rose-200 transition-colors duration-150 hover:bg-rose-500/20 disabled:opacity-40 ${FOCUS_RING}`}
              aria-label={`Delete custom backend ${b.id}`}
              title="Delete custom endpoint"
            >
              <Trash2 className="h-3 w-3" strokeWidth={1.6} />
            </button>
          )}
        </div>

        {keyEditId === b.id && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void saveBackendKey(b.id)
            }}
            className="mt-2 flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/10 p-2"
          >
            <input
              type="password"
              autoComplete="off"
              autoFocus
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={`Write-only ${b.secret_key_name || 'API_KEY'} (keyring)…`}
              className={`min-w-0 flex-1 rounded-lg border border-white/[0.12] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1 font-mono text-[10px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
            />
            <button
              type="submit"
              disabled={!keyInput.trim() || busyKey === `key:${b.id}`}
              className={`rounded-lg bg-violet-400 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-40 ${FOCUS_RING}`}
            >
              Save
            </button>
          </form>
        )}
      </div>
    )
  }

  return (
    <>
      <style>{`
        @keyframes uprizeStoreSlideIn {
          from { opacity: 0; transform: translateX(-14px) scale(0.99); }
          to { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes uprizeStoreBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        [data-uprize-extension-store="true"] {
          animation: uprizeStoreSlideIn 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        [data-extension-store-backdrop="true"] {
          animation: uprizeStoreBackdropIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          [data-uprize-extension-store="true"],
          [data-extension-store-backdrop="true"] {
            animation: none !important;
          }
        }
        [data-reduce-motion="true"] [data-uprize-extension-store="true"],
        [data-reduce-motion="true"] [data-extension-store-backdrop="true"] {
          animation: none !important;
        }
      `}</style>
      <div
        data-extension-store-backdrop="true"
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
        className="pointer-events-auto fixed inset-0 z-[57] bg-[#04060a]/45 backdrop-blur-[2px]"
      />
      <aside
        data-uprize-extension-store="true"
        data-drawer-motion="smooth"
        role="dialog"
        aria-modal="true"
        aria-label="Extensions, Models and Backends"
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 94%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 32px 90px rgba(0,0,0,0.75)',
          color: 'var(--dg-fg, #f1f5f9)',
        }}
        className="pointer-events-auto fixed bottom-[calc(var(--awnix-bottom-inset,60px)+26px)] left-3 top-[calc(var(--awnix-top-inset,34px)+10px)] z-[58] flex w-[min(488px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border font-sans backdrop-blur-md"
      >
        {/* Subtle loading hairline */}
        {loading && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] animate-pulse motion-reduce:animate-none"
            style={{ backgroundColor: accentHex }}
          />
        )}

        {/* Unified Calm Header Bar */}
        <div
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[14px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                {tab === 'backends'
                  ? 'AI Backends & Routing'
                  : tab === 'models'
                    ? 'Hardware Model Posture'
                    : 'Extension Store & Catalog'}
              </h2>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                  bridge
                    ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                    : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${bridge ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <span>{bridge ? 'Live Desktop' : 'Static Preview'}</span>
              </span>
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
              UprizeOS · {tab === 'backends' ? 'Local sovereign & BYOK routing' : tab === 'models' ? 'Device VRAM & local models' : 'Packs, Skills, Bricks & Personas'}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void refresh(tab === 'backends')}
              aria-label={tab === 'backends' ? 'Probe all backends' : 'Refresh catalog'}
              className={`rounded-lg border border-transparent p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.10] hover:bg-white/[0.06] hover:text-white ${FOCUS_RING}`}
              title={tab === 'backends' ? 'Probe all backends' : 'Refresh'}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close extension store"
              className={`rounded-lg border border-transparent p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.10] hover:bg-white/[0.06] hover:text-white ${FOCUS_RING}`}
              title="Close (Esc)"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Clean Underline Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Extension Store sections"
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-base, #090b10) 90%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="flex shrink-0 gap-1 overflow-x-auto border-b px-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id
            const n = tabCount[id]
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-store-tab={id}
                onClick={() => setTab(id)}
                className={`-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2 font-mono text-[10.5px] transition-colors duration-150 ${FOCUS_RING} ${
                  active
                    ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={active ? { color: accentHex } : undefined} />
                <span>{label}</span>
                {typeof n === 'number' && <span className="text-[9.5px] tabular-nums opacity-70">{n}</span>}
              </button>
            )
          })}
        </div>

        {tab !== 'models' && tab !== 'backends' && (
          <div className="flex shrink-0 items-center gap-2 px-3.5 pt-3">
            <label className="flex flex-1 items-center gap-2 rounded-lg border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-1.5 transition-colors duration-150 focus-within:border-[var(--dg-accent,#38bdf8)]/60">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--dg-muted,#7b8ba1)]" strokeWidth={1.6} />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${tab}…`}
                className="w-full bg-transparent font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-[var(--dg-muted,#7b8ba1)] hover:text-white"
                >
                  <X className="h-3 w-3" strokeWidth={1.7} />
                </button>
              )}
            </label>
            {activeOsTier && (tab === 'packs' || tab === 'skills' || tab === 'bricks') && (
              <button
                type="button"
                onClick={() => setScopeToTier((v) => !v)}
                title={scopeToTier ? `Filtered to ${activeOsTier} tier — click to show all` : `Showing all catalog items — click to filter to ${activeOsTier}`}
                className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-mono text-[10px] transition-colors duration-150 ${FOCUS_RING} ${
                  scopeToTier
                    ? 'border-[var(--dg-accent,#38bdf8)]/50 bg-[var(--dg-accent,#38bdf8)]/15 font-semibold text-sky-100'
                    : 'border-white/[0.09] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                }`}
              >
                {scopeToTier ? activeOsTier : 'All Tiers'}
              </button>
            )}
          </div>
        )}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-3.5 mt-2.5 flex shrink-0 items-start justify-between gap-2 rounded-xl border px-3 py-2 font-mono text-[10.5px] ${
              notice.tone === 'ok'
                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                : notice.tone === 'warn'
                  ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                  : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2">
              {notice.tone === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.7} />
              ) : (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              )}
              <span className="leading-snug">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notice"
              className="shrink-0 opacity-75 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
          {tab === 'backends' ? (
            <div className="space-y-3.5" data-uprize-backends-tab="true">
              {/* Active routing banner + 4-way Routing Mode selector */}
              <div
                style={{
                  background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)',
                  borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
                }}
                className="space-y-3 rounded-xl border p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                      <span>{backends?.billing_badge || '$0 Sovereign Local'}</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      {backends?.active_backend_id || 'awzeal-local'}
                      {backends?.active_model ? ` · ${backends.active_model}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {backends?.os_tier && (
                      <span className="rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9px] uppercase text-sky-200">
                        {backends.os_tier === 'hearth' ? 'HearthOS' : backends.os_tier}
                      </span>
                    )}
                    {backends?.local_only_enforced && (
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[9px] text-emerald-200">
                        OFFLINE LOCK
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!bridge || loading}
                      onClick={() => void refresh(true)}
                      className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors duration-150 hover:bg-white/[0.09] disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      Probe All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {ROUTING_MODES.map((m) => {
                    const active = (backends?.routing_mode || 'local_only') === m.id
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!bridge || busyKey !== null}
                        onClick={() => void doSwitch({ routing_mode: m.id })}
                        className={`rounded-xl border px-3 py-2 text-left transition-colors duration-150 disabled:opacity-45 ${FOCUS_RING} ${
                          active
                            ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/15 text-[var(--dg-fg,#f1f5f9)]'
                            : 'border-white/[0.08] bg-white/[0.025] text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="font-mono text-[10.5px] font-semibold">{m.label}</div>
                        <div className="font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{m.sub}</div>
                      </button>
                    )
                  })}
                </div>

                {/* Collapsible Advanced Routing & Telemetry Details */}
                <details
                  data-extension-details="true"
                  className="group rounded-xl border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/60 px-3 py-2"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:text-[var(--dg-fg,#f1f5f9)]">
                    <span className="inline-flex items-center gap-1.5">
                      <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-open:rotate-90" strokeWidth={1.6} />
                      <span>Routing, Fallback &amp; Telemetry Details</span>
                    </span>
                    <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                      {String(backends?.fusion_preset || 'sovereign')}
                    </span>
                  </summary>

                  <div className="mt-2.5 space-y-2.5 border-t border-white/[0.06] pt-2.5">
                    {/* Fallback & Fusion Preset */}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="grid gap-1 font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                        <span>Fallback Backend</span>
                        <select
                          disabled={!bridge || busyKey !== null}
                          value={backends?.fallback_backend_id || ''}
                          onChange={(e) => void doSwitch({ fallback_backend_id: e.target.value })}
                          className={`rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2 py-1 font-mono text-[10px] text-white ${FOCUS_RING}`}
                        >
                          <option value="">None (Fail Closed)</option>
                          {allBackends.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.label || b.name || b.id}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1 font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                        <span>Fusion Preset</span>
                        <select
                          disabled={!bridge || busyKey !== null}
                          value={String(backends?.fusion_preset || 'sovereign')}
                          onChange={(e) => void doSwitch({ fusion_preset: e.target.value as FusionPreset })}
                          className={`rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2 py-1 font-mono text-[10px] text-white ${FOCUS_RING}`}
                        >
                          {FUSION_PRESETS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* OS-Tier Privacy Policy & Live Local VRAM / Slot Telemetry */}
                    {(backends?.tier_policy || backends?.vram_telemetry) && (
                      <div
                        data-uprize-routing-telemetry="true"
                        className="space-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.025] p-2.5 font-mono text-[9.5px]"
                      >
                        {backends?.tier_policy && (
                          <div className="flex flex-wrap items-center justify-between gap-1 text-slate-300">
                            <span className="text-sky-200">
                              {backends.tier_policy.label || backends.os_tier || 'Sovereign Policy'}
                            </span>
                            <span className="text-[var(--dg-muted,#7b8ba1)]">
                              {backends.tier_policy.allow_cloud_byok ? 'BYOK Allowed' : 'Local/Mesh Only ($0)'}
                              {backends.tier_policy.allow_mesh_burst === false ? ' · Mesh Off' : ''}
                            </span>
                          </div>
                        )}
                        {backends?.tier_policy?.privacy_guard && (
                          <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{backends.tier_policy.privacy_guard}</div>
                        )}
                        {backends?.vram_telemetry && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[9px]">
                            {typeof backends.vram_telemetry.vram_free_mb === 'number' &&
                              typeof backends.vram_telemetry.vram_total_mb === 'number' &&
                              backends.vram_telemetry.vram_total_mb > 0 && (
                                <span
                                  className={`rounded-md px-1.5 py-0.5 ${
                                    backends.vram_telemetry.vram_pressure
                                      ? 'bg-amber-500/20 text-amber-200'
                                      : 'bg-emerald-500/15 text-emerald-200'
                                  }`}
                                >
                                  VRAM {(backends.vram_telemetry.vram_free_mb / 1024).toFixed(1)}/
                                  {(backends.vram_telemetry.vram_total_mb / 1024).toFixed(1)} GiB free
                                </span>
                              )}
                            {typeof backends.vram_telemetry.local_slots_total === 'number' &&
                              backends.vram_telemetry.local_slots_total > 0 && (
                                <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-slate-200">
                                  Slots {backends.vram_telemetry.local_slots_active ?? 0}/
                                  {backends.vram_telemetry.local_slots_total}
                                </span>
                              )}
                            {backends.vram_telemetry.local_vision_ready && (
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">Vision Ready</span>
                            )}
                            {backends.vram_telemetry.local_audio_ready && (
                              <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-violet-200">Audio Ready</span>
                            )}
                            {backends.vram_telemetry.gpu_leased && (
                              <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-amber-200">GPU LEASED</span>
                            )}
                          </div>
                        )}
                        {Array.isArray(backends?.task_routing_preview) && backends.task_routing_preview.length > 0 && (
                          <div className="grid grid-cols-2 gap-1 pt-1">
                            {backends.task_routing_preview.map((tr) => (
                              <div
                                key={tr.task_class || String(tr.tier)}
                                className="rounded-lg border border-white/[0.06] bg-black/40 px-2 py-1"
                              >
                                <div className="flex items-center justify-between gap-1 text-[8.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                                  <span>T{tr.tier ?? '?'} · {(tr.task_class || '').replace(/_/g, ' ')}</span>
                                  <span className={tr.cloud_egress ? 'text-sky-300' : 'text-emerald-300'}>
                                    {tr.cost_badge || (tr.cloud_egress ? 'BYOK' : '$0')}
                                  </span>
                                </div>
                                <div className="truncate text-[9.5px] text-slate-100" title={tr.model || tr.backend_id || ''}>
                                  {tr.model || tr.backend_id || '—'}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        {backends?.usage_summary?.totals && (
                          <div
                            data-uprize-usage-telemetry="true"
                            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.06] bg-black/35 px-2 py-1 text-[9px] text-slate-300"
                          >
                            <span className="text-[var(--dg-muted,#7b8ba1)]">Usage:</span>
                            <span>{backends.usage_summary.totals.requests ?? 0} req</span>
                            <span>·</span>
                            <span>{(backends.usage_summary.totals.tokens_est ?? 0).toLocaleString()} tok</span>
                            <span>·</span>
                            <span className={(backends.usage_summary.totals.cost_usd ?? 0) === 0 ? 'text-emerald-300' : 'text-sky-300'}>
                              ${(backends.usage_summary.totals.cost_usd ?? 0).toFixed(2)}
                            </span>
                            {typeof backends.usage_summary.totals.avg_ms === 'number' &&
                              backends.usage_summary.totals.avg_ms > 0 && (
                                <>
                                  <span>·</span>
                                  <span>{Math.round(backends.usage_summary.totals.avg_ms)}ms avg</span>
                                </>
                              )}
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">
                              Swarm {backends.usage_summary.totals.microswarm_runs ?? 0}
                            </span>
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">
                              Workers {backends.usage_summary.totals.worker_offloads ?? 0}
                            </span>
                            {typeof backends.usage_summary.totals.sovereign_pct === 'number' && (
                              <span className="text-emerald-300">
                                {Math.round(backends.usage_summary.totals.sovereign_pct)}% $0
                              </span>
                            )}
                          </div>
                        )}
                        {Array.isArray(backends?.blocked_providers) && backends.blocked_providers.length > 0 && (
                          <div className="text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                            Policy blocklist enforced: {backends.blocked_providers.join(', ')}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Unified Quota & Cloudflare Edge Worker Telemetry */}
                    {(quotaSnap || edgeTelemetry) && (
                      <div
                        data-uprize-unified-quota-card="true"
                        className="space-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 font-mono text-[9.5px]"
                      >
                        {quotaSnap && (
                          <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                            <span className="font-semibold text-sky-300">Quota ({quotaSnap.source}):</span>
                            <span>{quotaSnap.local.requests} req</span>
                            <span>·</span>
                            <span>{quotaSnap.local.tokens_est.toLocaleString()} tok</span>
                            <span>·</span>
                            <span>Rate {quotaSnap.local.rate_remaining}/{quotaSnap.local.rate_limit}</span>
                            <span>·</span>
                            <span className={quotaSnap.cloud.used_usd === 0 ? 'text-emerald-300' : 'text-sky-300'}>
                              ${quotaSnap.cloud.used_usd.toFixed(2)} ({quotaSnap.sovereign_pct}% $0)
                            </span>
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">
                              Swarm {quotaSnap.swarms.microswarm_runs}
                            </span>
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">
                              Edge {quotaSnap.swarms.worker_offloads}
                            </span>
                          </div>
                        )}
                        {edgeTelemetry && edgeTelemetry.edge_workers.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[var(--dg-muted,#7b8ba1)]">Workers:</span>
                            {edgeTelemetry.edge_workers.map((w) => (
                              <span
                                key={w.id}
                                title={w.detail}
                                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] ${
                                  w.online
                                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                                    : 'border-white/10 bg-black/40 text-[var(--dg-fg-dim,#94a3b8)]'
                                }`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${w.online ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                                <span>
                                  {w.label}
                                  {w.cf_colo ? ` (${w.cf_colo})` : ''}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </details>
              </div>

              {/* Local & Mesh ($0) Group */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  <span>Local &amp; Mesh ($0 Sovereign)</span>
                  <span className="tabular-nums text-[var(--dg-muted,#7b8ba1)]">{localBackends.length} runtime(s)</span>
                </div>
                {localBackends.map(renderBackendCard)}
              </div>

              {/* Cloud / BYOK & Custom Group */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                  <span className="inline-flex items-center gap-1">
                    <Cloud className="h-3 w-3" strokeWidth={1.6} />
                    <span>Cloud / BYOK &amp; Custom</span>
                  </span>
                  <button
                    type="button"
                    disabled={!bridge}
                    onClick={() => {
                      setShowCustomForm((v) => !v)
                      setCustomFormError(null)
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] normal-case text-sky-200 transition-colors duration-150 hover:bg-sky-500/22 disabled:opacity-40 ${FOCUS_RING}`}
                  >
                    <Plus className="h-3 w-3" strokeWidth={1.7} />
                    <span>Add Custom</span>
                  </button>
                </div>

                {showCustomForm && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void saveCustomBackend()
                    }}
                    className="space-y-2.5 rounded-xl border border-sky-400/30 bg-[var(--dg-bg-surface,#0c0e13)] p-3"
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider text-sky-200">
                      Custom OpenAI-Compatible Endpoint
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={customId}
                        onChange={(e) => {
                          setCustomId(e.target.value)
                          if (customFormError) setCustomFormError(null)
                        }}
                        placeholder="id (e.g. my-vllm)"
                        aria-label="Custom backend ID"
                        className={`rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                      />
                      <input
                        value={customLabel}
                        onChange={(e) => setCustomLabel(e.target.value)}
                        placeholder="Label (optional)"
                        aria-label="Custom backend label"
                        className={`rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                      />
                    </div>
                    <input
                      value={customUrl}
                      onChange={(e) => {
                        setCustomUrl(e.target.value)
                        if (customFormError) setCustomFormError(null)
                      }}
                      placeholder="https://host:port/v1 (http/https, SSRF protected)"
                      aria-label="Custom backend base URL"
                      className={`w-full rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        placeholder="Default model"
                        aria-label="Default model"
                        className={`rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                      />
                      <input
                        type="password"
                        autoComplete="off"
                        value={customKey}
                        onChange={(e) => setCustomKey(e.target.value)}
                        placeholder="Optional API key (keyring)"
                        aria-label="Optional API key"
                        className={`rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                      />
                    </div>
                    {customFormError && (
                      <div role="alert" className="font-mono text-[10px] text-rose-300">
                        {customFormError}
                      </div>
                    )}
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowCustomForm(false)
                          setCustomFormError(null)
                        }}
                        className={`rounded-lg border border-white/[0.10] px-2.5 py-1 font-mono text-[10px] text-slate-300 transition-colors hover:bg-white/[0.06] ${FOCUS_RING}`}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busyKey === 'custom:add'}
                        className={`rounded-lg px-3 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                        style={{ backgroundColor: accentHex }}
                      >
                        Save Endpoint
                      </button>
                    </div>
                  </form>
                )}

                {cloudBackends.map(renderBackendCard)}
              </div>

              {loading && allBackends.length === 0 && <DrawerSkeletonCards />}

              {allBackends.length === 0 && !loading && (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <Server className="mx-auto mb-2 h-4 w-4 text-[var(--dg-accent,#38bdf8)]/70" strokeWidth={1.6} />
                  <div>{bridge ? 'No inference backends detected yet.' : LOCAL_HOST_REQUIRED}</div>
                  {bridge && (
                    <button
                      type="button"
                      onClick={() => void refresh(true)}
                      className={`mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                    >
                      <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                      <span>Probe All Backends</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : tab === 'models' ? (
            <>
              <div
                style={{
                  background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)',
                  borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
                }}
                className="rounded-xl border p-3.5"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">This Device</span>
                  {plan?.gpu_lease_active && (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[9.5px] text-amber-200">
                      GPU LEASED
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
                    <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">GPU</div>
                    <div className="mt-0.5 truncate text-[var(--dg-fg,#f1f5f9)]" title={hw.gpu_name || ''}>{hw.gpu_name || hw.gpu_vendor || '—'}</div>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
                    <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">VRAM free</div>
                    <div className="mt-0.5 text-[var(--dg-fg,#f1f5f9)]">
                      {typeof hw.vram_free_mb === 'number' ? `${(hw.vram_free_mb / 1024).toFixed(1)} GB` : '—'}
                      {typeof hw.vram_total_mb === 'number' && <span className="text-[var(--dg-muted,#7b8ba1)]"> / {(hw.vram_total_mb / 1024).toFixed(0)}</span>}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
                    <div className="text-[9px] uppercase text-[var(--dg-muted,#7b8ba1)]">RAM</div>
                    <div className="mt-0.5 text-[var(--dg-fg,#f1f5f9)]">{typeof hw.ram_total_gb === 'number' ? `${hw.ram_total_gb.toFixed(0)} GB` : '—'}</div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="min-w-0 font-mono text-[10.5px] text-slate-300">
                    <div>
                      Recommended: <span className="text-sky-300">{plan?.recommended || '—'}</span>
                      {plan?.current && <span className="text-[var(--dg-muted,#7b8ba1)]"> · current {plan.current}</span>}
                    </div>
                    {plan?.reason && <div className="truncate text-[var(--dg-muted,#7b8ba1)]" title={plan.reason}>{plan.reason}</div>}
                  </div>
                  <button
                    type="button"
                    disabled={!bridge || busyKey !== null}
                    onClick={() => void doPosture('auto')}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[10.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                    style={{ backgroundColor: accentHex }}
                  >
                    {busyKey === 'posture:auto' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" strokeWidth={1.7} />}
                    <span>Auto-Tune</span>
                  </button>
                </div>
              </div>
              {plan?.specialists && plan.specialists.length > 0 && (
                <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.04] p-3">
                  <div className="mb-1.5 font-mono text-[9.5px] uppercase tracking-wider text-sky-300">
                    AitherCore-14B MoLoRA Specialists (Hot-Swap)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {plan.specialists.map((sp) => (
                      <span
                        key={sp.id}
                        title={sp.role || sp.id}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                          sp.available
                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-100'
                            : 'border-white/[0.10] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)]'
                        }`}
                      >
                        <span>{sp.label || sp.id}</span>
                        {sp.verifier_lora_present && <span className="text-amber-300">verified</span>}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(plan?.aither_family && plan.aither_family.length > 0 ? plan.aither_family : []).map((m) => (
                <div
                  key={`af:${m.id || m.posture}`}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors duration-150 ${
                    m.selected ? 'border-emerald-400/45 bg-emerald-500/[0.08]' : 'border-white/[0.08] bg-white/[0.025]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{m.tier_label || m.posture}</span>
                      <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-sky-300">{m.family}</span>
                      {m.license && <span className="font-mono text-[9px] text-[var(--dg-muted,#7b8ba1)]">{m.license}</span>}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                      {typeof m.needs_vram_mb === 'number' && m.needs_vram_mb > 0
                        ? `${(m.needs_vram_mb / 1024).toFixed(1)} GB VRAM`
                        : 'CPU / 0 VRAM'}
                      {typeof m.needs_ram_gb === 'number' && ` · ${m.needs_ram_gb} GB RAM`}
                      {typeof m.size_mb === 'number' && m.size_mb > 0 && ` · ${(m.size_mb / 1024).toFixed(2)} GiB GGUF`}
                      {m.gguf && ` · ${m.gguf_present ? 'on disk' : 'downloadable'}`}
                    </div>
                    {m.headroom_note && <div className="mt-0.5 truncate font-mono text-[9.5px] text-sky-200/85">{m.headroom_note}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                        m.fits ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200' : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                      }`}
                    >
                      {m.fits ? 'FITS' : 'TOO BIG'}
                    </span>
                    <button
                      type="button"
                      disabled={!bridge || busyKey !== null || !m.fits}
                      onClick={() => void doPosture(m.posture)}
                      className={`rounded-lg border border-white/[0.10] bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors hover:bg-white/[0.10] disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      {busyKey === `posture:${m.posture}` ? '…' : m.selected ? 'Active' : 'Apply'}
                    </button>
                  </div>
                </div>
              ))}

              {(!plan?.aither_family || plan.aither_family.length === 0) && (plan?.candidates || []).map((c) => (
                <div
                  key={c.posture}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors duration-150 ${
                    c.selected ? 'border-emerald-400/45 bg-emerald-500/[0.08]' : 'border-white/[0.08] bg-white/[0.025]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{c.label || c.posture}</div>
                    <div className="font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                      {typeof c.needs_vram_mb === 'number' && c.needs_vram_mb > 0 ? `${(c.needs_vram_mb / 1024).toFixed(1)} GB VRAM` : 'CPU / 0 VRAM'}
                      {typeof c.needs_ram_gb === 'number' && ` · ${c.needs_ram_gb} GB RAM`}
                      {c.gguf && ` · ${c.gguf_present ? 'model on disk' : 'model missing'}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                        c.fits ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200' : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                      }`}
                    >
                      {c.fits ? 'FITS' : 'TOO BIG'}
                    </span>
                    <button
                      type="button"
                      disabled={!bridge || busyKey !== null || !c.fits}
                      onClick={() => void doPosture(c.posture)}
                      className={`rounded-lg border border-white/[0.10] bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors hover:bg-white/[0.10] disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      {busyKey === `posture:${c.posture}` ? '…' : c.selected ? 'Active' : 'Apply'}
                    </button>
                  </div>
                </div>
              ))}
              {loading && !plan?.aither_family?.length && !plan?.candidates?.length && <DrawerSkeletonCards />}
              {!plan?.aither_family?.length && !plan?.candidates?.length && !loading && (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <Cpu className="mx-auto mb-2 h-4 w-4 text-[var(--dg-accent,#38bdf8)]/70" strokeWidth={1.6} />
                  <div>No local model postures detected yet.</div>
                  <button
                    type="button"
                    onClick={() => void refresh(false)}
                    className={`mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1 text-[10px] text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                    <span>Re-Scan Hardware</span>
                  </button>
                </div>
              )}
            </>
          ) : tab === 'packs' ? (
            <div className="space-y-2.5" data-uprize-packs-catalog="true">
              <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                <span>{catalogPacks.length} of {MASTER_CATALOG_COUNTS.packs} awpack Toolpacks</span>
                <span className={`inline-flex items-center gap-1.5 ${catalogLive ? 'text-emerald-300' : 'text-amber-300'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${catalogLive ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{catalogLive ? 'Local Bridge Live' : 'Static Preview'}</span>
                </span>
              </div>

              {showAwStackControls && (
                <>
                  {/* aw* Stack (awpack) Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all' as const, label: 'All Toolpacks' },
                        { id: 'aw_stack' as const, label: `aw* Stack (awpack) · ${awpackSnap.packages.length}` },
                        {
                          id: 'updates' as const,
                          label:
                            awpackSnap.updatesCount > 0
                              ? `Updates Ready (${awpackSnap.updatesCount})`
                              : 'Updates (0)',
                        },
                      ] as const
                    ).map((f) => {
                      const active = packsFilter === f.id
                      return (
                        <button
                          key={f.id}
                          type="button"
                          data-store-awpack-filter={f.id}
                          onClick={() => setPacksFilter(f.id)}
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] transition-colors duration-150 ${FOCUS_RING} ${
                            active
                              ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/18 font-semibold text-sky-100'
                              : 'border-white/[0.10] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      )
                    })}
                  </div>

                  {/* Live awpack Update Bar (Check / Apply) */}
                  <div
                    data-store-awpack-bar="true"
                    className="space-y-2 rounded-xl border border-white/[0.09] bg-white/[0.025] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Package className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: accentHex }} />
                          <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                            aw* Stack (awpack)
                          </span>
                          <span
                            data-store-awpack-update-badge="true"
                            className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${
                              awpackSnap.updatesCount > 0
                                ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                                : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                            }`}
                          >
                            {awpackSnap.updatesCount > 0
                              ? `${awpackSnap.updatesCount} update${awpackSnap.updatesCount === 1 ? '' : 's'} ready`
                              : 'Up to date'}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                          {awpackSnap.repoId} · Ed25519 signed · {awpackSnap.signedPackageCount} indexed packages
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          data-store-awpack-check="true"
                          disabled={busyKey === 'awpack:check'}
                          onClick={() => void doAwpackCheck()}
                          className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-1 font-mono text-[9.5px] text-slate-200 transition-colors hover:bg-white/[0.09] disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          {busyKey === 'awpack:check' ? (
                            <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.6} />
                          ) : (
                            <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                          )}
                          <span>Check</span>
                        </button>
                        <button
                          type="button"
                          data-store-awpack-apply="true"
                          disabled={busyKey === 'awpack:upgrade:all' || (bridge && awpackSnap.updatesCount === 0)}
                          onClick={() => void doAwpackUpgrade()}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-40 ${FOCUS_RING}`}
                          style={{ backgroundColor: accentHex }}
                        >
                          {busyKey === 'awpack:upgrade:all' ? (
                            <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.7} />
                          ) : (
                            <ArrowUpCircle className="h-3 w-3" strokeWidth={1.7} />
                          )}
                          <span>Apply</span>
                        </button>
                      </div>
                    </div>
                    {!bridge && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[var(--dg-bg-deep,#07080b)]/60 px-2.5 py-1.5 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                        <span className="truncate">Desktop CLI: awpack repo sync &amp;&amp; awpack upgrade --apply</span>
                        <button
                          type="button"
                          onClick={() =>
                            copyGuidanceCmd(
                              'awpack:cli',
                              'awpack repo sync && awpack upgrade --apply --execute',
                              'awpack sync command',
                            )
                          }
                          className={`inline-flex shrink-0 items-center gap-1 text-[var(--dg-accent,#38bdf8)] hover:underline ${FOCUS_RING} rounded`}
                        >
                          {copiedCmdKey === 'awpack:cli' ? (
                            <Check className="h-3 w-3 text-emerald-300" strokeWidth={1.7} />
                          ) : (
                            <Copy className="h-3 w-3" strokeWidth={1.6} />
                          )}
                          <span>{copiedCmdKey === 'awpack:cli' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Featured AwCode Native IDE Card */}
                  <div
                    data-store-awcode-featured="true"
                    className="rounded-xl border border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/[0.06] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--dg-accent,#38bdf8)]/35 bg-[var(--dg-bg-deep,#07080b)]/75">
                          <Code2 className="h-3.5 w-3.5" strokeWidth={1.7} style={{ color: accentHex }} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                              awcode + awcopilot Native IDE
                            </span>
                            <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-sky-200">
                              Featured · awpack
                            </span>
                          </div>
                          <div className="truncate font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {awpackSnap.awcode.updateAvailable
                              ? `v${awpackSnap.awcode.version} → v${awpackSnap.awcode.latestVersion} update ready`
                              : `v${awpackSnap.awcode.version} · Sovereign IDE + awsh terminal`}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                          awpackSnap.awcode.updateAvailable
                            ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                            : awpackSnap.awcode.installed
                              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                              : 'border-white/[0.10] bg-white/[0.04] text-slate-300'
                        }`}
                      >
                        {awpackSnap.awcode.updateAvailable
                          ? 'update'
                          : awpackSnap.awcode.installed
                            ? 'installed'
                            : 'ready'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">
                      {bridge
                        ? 'Launch with singleton window focus or install signed releases directly via awpack.'
                        : 'Run awnix-awcode --install on your local AitherOS desktop to install the signed native IDE.'}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        data-store-awcode-launch="true"
                        disabled={busyKey === 'awcode:launch'}
                        onClick={() => void doAwcodeAction('launch')}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                        style={{ backgroundColor: accentHex }}
                      >
                        {busyKey === 'awcode:launch' ? (
                          <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.7} />
                        ) : (
                          <ExternalLink className="h-3 w-3" strokeWidth={1.7} />
                        )}
                        <span>{bridge ? 'Launch AwCode' : 'Copy Launch Cmd'}</span>
                      </button>
                      <button
                        type="button"
                        data-store-awcode-install="true"
                        disabled={busyKey === 'awcode:install' || busyKey === 'awpack:upgrade:awcode'}
                        onClick={() => void doAwcodeAction('install')}
                        className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors hover:bg-white/[0.09] disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        <Download className="h-3 w-3" strokeWidth={1.6} />
                        <span>
                          {awpackSnap.awcode.updateAvailable
                            ? 'Apply Update'
                            : bridge
                              ? 'Install / Verify'
                              : 'Copy Install Cmd'}
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {showAwStackControls && (packsFilter === 'aw_stack' || packsFilter === 'updates') ? (
                (() => {
                  const ql = query.trim().toLowerCase()
                  const stackPkgs = awpackSnap.packages.filter((p) => {
                    if (packsFilter === 'updates' && !(p.updateAvailable && !p.held)) return false
                    if (!ql) return true
                    return `${p.name} ${p.kind} ${p.summary}`.toLowerCase().includes(ql)
                  })
                  if (stackPkgs.length === 0) {
                    return (
                      <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                        <div>
                          {packsFilter === 'updates'
                            ? 'All signed aw* stack packages are up to date.'
                            : `No aw* stack packages matched "${query}".`}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setQuery('')
                            setPacksFilter('all')
                          }}
                          className={`mt-2.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                        >
                          Show All Toolpacks
                        </button>
                      </div>
                    )
                  }
                  return stackPkgs.map((pkg) => (
                    <div
                      key={`store-awpkg:${pkg.name}`}
                      data-store-awpack-pkg={pkg.name}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition-colors duration-150 hover:border-white/[0.18]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-mono text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                              {pkg.name}
                            </span>
                            <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                              {pkg.kind}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[9.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                            {pkg.updateAvailable
                              ? `v${pkg.installedVersion} → v${pkg.latestVersion}`
                              : `v${pkg.installedVersion} · Ed25519 verified`}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                            pkg.held
                              ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                              : pkg.updateAvailable
                                ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                                : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                          }`}
                        >
                          {pkg.held ? 'held' : pkg.updateAvailable ? 'update' : 'synced'}
                        </span>
                      </div>
                      {pkg.summary && (
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">
                          {pkg.summary}
                        </p>
                      )}
                      {pkg.updateAvailable && !pkg.held && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `awpack:upgrade:${pkg.name}`}
                            onClick={() => void doAwpackUpgrade(pkg.name)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                            style={{ backgroundColor: accentHex }}
                          >
                            {busyKey === `awpack:upgrade:${pkg.name}` && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>{bridge ? 'Apply Update' : 'Copy Update Cmd'}</span>
                          </button>
                        </div>
                      )}
                      {pkg.held && (
                        <div className="mt-2 inline-flex items-center gap-1 font-mono text-[9.5px] text-amber-200/90">
                          <Lock className="h-3 w-3" strokeWidth={1.6} />
                          <span>Pinned via awpack hold</span>
                        </div>
                      )}
                    </div>
                  ))
                })()
              ) : loading && catalogPacks.length === 0 ? (
                <DrawerSkeletonCards />
              ) : catalogPacks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <div>No toolpacks matched {query ? `"${query}"` : 'this filter'}.</div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      setScopeToTier(false)
                    }}
                    className={`mt-2.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                catalogPacks.map((pk) => {
                  const enabled = Boolean(pk.enabled || pk.status === 'published' || pk.status === 'enabled')
                  const nextAct: PacksSkillsAction = enabled ? 'disable' : 'enable'
                  return (
                    <div
                      key={`awpack:${pk.id}`}
                      data-awpack-card={pk.id}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition-colors duration-150 hover:border-white/[0.18]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{pk.id}</div>
                          <div className="truncate font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {pk.version ? `v${pk.version}` : 'v0.1'}
                            {pk.license ? ` · ${pk.license}` : ''}
                            {typeof pk.tool_count === 'number' ? ` · ${pk.tool_count} tools` : ''}
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(pk.status)}`}>
                          {pk.status || (enabled ? 'enabled' : 'preview')}
                        </span>
                      </div>
                      {pk.summary && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">{pk.summary}</p>}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void doCatalogAction('packs', pk.id, nextAct)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                          style={{ backgroundColor: accentHex }}
                        >
                          {busyKey === `packs:${pk.id}:${nextAct}` && <Loader2 className="h-3 w-3 animate-spin" />}
                          <span>{enabled ? 'Disable' : 'Enable'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void doCatalogAction('packs', pk.id, 'info')}
                          className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors hover:bg-white/[0.09] disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          ) : tab === 'skills' ? (
            <div className="space-y-2.5" data-uprize-skills-catalog="true">
              <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                <span>{catalogSkills.length} of {MASTER_CATALOG_COUNTS.skills} awskills</span>
                <span className={`inline-flex items-center gap-1.5 ${catalogLive ? 'text-emerald-300' : 'text-amber-300'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${catalogLive ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{catalogLive ? 'Local Bridge Live' : 'Static Preview'}</span>
                </span>
              </div>
              {loading && catalogSkills.length === 0 ? (
                <DrawerSkeletonCards />
              ) : catalogSkills.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <div>No skills matched {query ? `"${query}"` : 'this filter'}.</div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      setScopeToTier(false)
                    }}
                    className={`mt-2.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                catalogSkills.map((sk) => (
                  <div
                    key={`awskill:${sk.id}`}
                    data-awskill-card={sk.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition-colors duration-150 hover:border-white/[0.18]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{sk.name || sk.id}</div>
                        <div className="truncate font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{sk.id}</div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(sk.installed ? 'installed' : 'available')}`}>
                        {sk.installed ? 'installed' : 'catalog'}
                      </span>
                    </div>
                    {sk.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">{sk.description}</p>}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void doCatalogAction('skills', sk.id, 'enable')}
                        className={`rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        Enable
                      </button>
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void doCatalogAction('skills', sk.id, 'info')}
                        className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors hover:bg-white/[0.09] disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'bricks' ? (
            <div className="space-y-2.5" data-uprize-bricks-catalog="true">
              <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                <span>{catalogBricks.length} of {MASTER_CATALOG_COUNTS.bricks} aw* Bricks</span>
                <span className={`inline-flex items-center gap-1.5 ${catalogLive ? 'text-emerald-300' : 'text-amber-300'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${catalogLive ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{catalogLive ? 'Local Bridge Live' : 'Static Preview'}</span>
                </span>
              </div>
              {loading && catalogBricks.length === 0 ? (
                <DrawerSkeletonCards />
              ) : catalogBricks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <div>No bricks matched {query ? `"${query}"` : 'this filter'}.</div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      setScopeToTier(false)
                    }}
                    className={`mt-2.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                catalogBricks.map((br) => (
                  <div
                    key={`awbrick:${br.id}`}
                    data-awbrick-card={br.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition-colors duration-150 hover:border-white/[0.18]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-mono text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{br.name || br.id}</span>
                          {br.layer && (
                            <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-sky-300">
                              {br.layer}
                            </span>
                          )}
                        </div>
                        {br.bin_path && <div className="truncate font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{br.bin_path}</div>}
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(br.installed ? 'installed' : br.status)}`}>
                        {br.installed ? 'installed' : br.status || 'brick'}
                      </span>
                    </div>
                    {br.summary && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">{br.summary}</p>}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void doCatalogAction('bricks', br.id, 'info')}
                        className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition-colors hover:bg-white/[0.09] disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        Inspect Brick
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'personas' ? (
            <div className="space-y-2.5" data-uprize-personas-catalog="true">
              <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                <span>{catalogPersonas.length} of {MASTER_CATALOG_COUNTS.personas} Forge Personas · {MASTER_CATALOG_COUNTS.divisions} Divisions</span>
                <span className={`inline-flex items-center gap-1.5 ${catalogLive ? 'text-emerald-300' : 'text-amber-300'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${catalogLive ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{catalogLive ? 'Local Bridge Live' : 'Static Preview'}</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDivisionFilter('')}
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] transition-colors duration-150 ${FOCUS_RING} ${
                    divisionFilter === ''
                      ? 'border-sky-400/55 bg-sky-500/20 font-semibold text-sky-100'
                      : 'border-white/[0.10] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                  }`}
                >
                  All ({MASTER_CATALOG_COUNTS.personas})
                </button>
                {FORGE_DIVISIONS_ORDER.map((divId) => {
                  const count = catalogDivisions.find((d) => d.id === divId)?.count
                  const active = divisionFilter === divId
                  return (
                    <button
                      key={divId}
                      type="button"
                      onClick={() => setDivisionFilter(active ? '' : divId)}
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] capitalize transition-colors duration-150 ${FOCUS_RING} ${
                        active
                          ? 'border-amber-400/55 bg-amber-500/20 font-semibold text-amber-100'
                          : 'border-white/[0.10] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                      }`}
                    >
                      {divId}
                      {typeof count === 'number' ? ` (${count})` : ''}
                    </button>
                  )
                })}
              </div>
              {loading && catalogPersonas.length === 0 ? (
                <DrawerSkeletonCards />
              ) : catalogPersonas.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <div>No personas matched {query ? `"${query}"` : 'this division'}.</div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      setDivisionFilter('')
                    }}
                    className={`mt-2.5 rounded-lg border border-amber-400/35 bg-amber-500/12 px-3 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/22 ${FOCUS_RING}`}
                  >
                    Show All Personas
                  </button>
                </div>
              ) : (
                catalogPersonas.map((p) => (
                  <div
                    key={`persona:${p.id}`}
                    data-forge-persona-card={p.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition-colors duration-150 hover:border-amber-400/35"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{p.name}</span>
                          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-amber-200">
                            {p.division}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">{p.role}</div>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void doCatalogAction('personas', p.id, 'summon_persona', p)}
                        className={`shrink-0 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                        style={{ backgroundColor: accentHex }}
                      >
                        {busyKey === `personas:${p.id}:summon_persona` ? '…' : 'Summon'}
                      </button>
                    </div>
                    {((p.allowed_namespaces && p.allowed_namespaces.length > 0) || p.flagship_app) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[9px] text-[var(--dg-fg-dim,#94a3b8)]">
                        {p.flagship_app && (
                          <span className="rounded-md border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-sky-200">
                            Flagship: {p.flagship_app}
                          </span>
                        )}
                        {(p.allowed_namespaces || []).slice(0, 4).map((ns) => (
                          <span key={ns} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-slate-300">
                            {ns}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === 'apps' || (tab === 'shop' && items.length === 0) ? (
          <div className="space-y-2.5" data-uprize-apps-store="true">
            {/* Canonical OS Editions & AitherShop Licensing Strip */}
            <div
              data-store-os-editions-banner="true"
              className="rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      OS Editions &amp; AitherShop
                    </span>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-emerald-300">
                      HearthOS Free Forever
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                    Start free with Pure HearthOS ISO + openaw.org, or upgrade monthly or outright with 100% step-up credit.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {onOpenEditions && (
                    <button
                      type="button"
                      data-store-compare-editions="true"
                      onClick={() => {
                        onOpenChange(false)
                        onOpenEditions(resolvedTier)
                      }}
                      className={`rounded-lg px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                      style={{ backgroundColor: accentHex }}
                    >
                      Compare Editions
                    </button>
                  )}
                  <a
                    href={AITHERSHOP_BASE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-store-aithershop-link="true"
                    className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 font-mono text-[9.5px] text-[var(--dg-fg,#f1f5f9)] transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    <span>AitherShop</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {CANONICAL_OS_EDITIONS.map((ed) => (
                  <a
                    key={ed.id}
                    href={ed.pricing.free_forever ? HOMEOS_ISO_RELEASE_URL : ed.pricing.checkout_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-store-edition-chip={ed.id}
                    className={`flex items-center justify-between gap-1.5 rounded-lg border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/75 px-2.5 py-1.5 transition-colors hover:border-white/[0.18] ${FOCUS_RING}`}
                  >
                    <span className="truncate text-[10.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      {ed.label}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[9px] tabular-nums ${
                        ed.pricing.free_forever ? 'text-emerald-300' : 'text-amber-200'
                      }`}
                    >
                      {ed.priceBadge}
                    </span>
                  </a>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                <span>Unlimited seats/node on UprizeOS · Zero-bricking guarantee</span>
                <a
                  href={OPENAW_SIGNUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-sky-300 hover:underline"
                >
                  Free openaw.org Account
                </a>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{ecoApps.length} Built Aitherium · OccupySaaS · OpenAW Apps</span>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 ${ecoLive ? 'text-emerald-300' : 'text-sky-300'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${ecoLive ? 'bg-emerald-400' : 'bg-sky-400'}`} />
                  <span>{ecoLive ? 'OpenAW Live' : 'Catalog Ready'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddEcoApp((v) => !v)}
                  className={`rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 ${FOCUS_RING}`}
                >
                  {showAddEcoApp ? 'Close' : '+ Add App'}
                </button>
              </div>
            </div>

            {showAwStackControls && (
              <div
                data-store-awcode-featured="true"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--dg-accent,#38bdf8)]/30 bg-[var(--dg-accent,#38bdf8)]/[0.06] p-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--dg-accent,#38bdf8)]/35 bg-[var(--dg-bg-deep,#07080b)]/75">
                    <Code2 className="h-3.5 w-3.5" strokeWidth={1.7} style={{ color: accentHex }} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                        AwCode Native IDE
                      </span>
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[8.5px] text-emerald-200">
                        awpack
                      </span>
                      {awpackSnap.updatesCount > 0 && (
                        <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8.5px] text-amber-200">
                          {awpackSnap.updatesCount} update{awpackSnap.updatesCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                    <div className="truncate font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                      {bridge
                        ? 'Launch native IDE or manage signed aw* stack updates'
                        : 'Local desktop CLI: awnix-awcode --install'}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-store-awcode-launch="true"
                    onClick={() => void doAwcodeAction('launch')}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                    style={{ backgroundColor: accentHex }}
                  >
                    {bridge ? 'Launch' : 'Copy Cmd'}
                  </button>
                  <button
                    type="button"
                    data-store-open-awstack="true"
                    onClick={() => {
                      setTab('packs')
                      setPacksFilter('aw_stack')
                    }}
                    className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-1 font-mono text-[9.5px] text-slate-200 transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    aw* Stack
                  </button>
                </div>
              </div>
            )}

            {showAddEcoApp && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const created = addLocalCustomApp({
                    name: newAppName,
                    url: newAppUrl,
                    category: newAppCat,
                    tagline: newAppTagline,
                  })
                  if (!created) {
                    setNotice({ tone: 'err', text: 'Enter a valid app name and https:// or / URL.' })
                    return
                  }
                  onPinToRolodex?.(created)
                  setNewAppName('')
                  setNewAppUrl('')
                  setNewAppTagline('')
                  setShowAddEcoApp(false)
                  setEcoCat('All')
                  setNotice({ tone: 'ok', text: `Added & pinned “${created.name}” to OS` })
                  void refresh(false)
                }}
                className="space-y-2 rounded-xl border border-sky-400/30 bg-sky-500/[0.06] p-3"
              >
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                  Add Custom App / Build App URL to OS
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    required
                    value={newAppName}
                    onChange={(e) => setNewAppName(e.target.value)}
                    placeholder="App name"
                    className={`rounded-lg border border-white/10 bg-[var(--dg-bg-deep,#07080b)] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  />
                  <input
                    required
                    value={newAppUrl}
                    onChange={(e) => setNewAppUrl(e.target.value)}
                    placeholder="https://my-app.a30.run"
                    className={`rounded-lg border border-white/10 bg-[var(--dg-bg-deep,#07080b)] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  />
                  <input
                    value={newAppCat}
                    onChange={(e) => setNewAppCat(e.target.value)}
                    placeholder="Category"
                    className={`rounded-lg border border-white/10 bg-[var(--dg-bg-deep,#07080b)] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  />
                  <input
                    value={newAppTagline}
                    onChange={(e) => setNewAppTagline(e.target.value)}
                    placeholder="Short description"
                    className={`rounded-lg border border-white/10 bg-[var(--dg-bg-deep,#07080b)] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING}`}
                  />
                </div>
                <button
                  type="submit"
                  className={`rounded-lg px-3 py-1 font-mono text-[10px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  + Add &amp; Pin to Rolodex
                </button>
              </form>
            )}

            <div className="flex flex-wrap gap-1">
              {['All', 'Installed', ...Array.from(new Set(ecoApps.map((a) => a.category || 'Apps')))].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEcoCat(cat)}
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] transition ${
                    ecoCat === cat
                      ? 'border-sky-400/55 bg-sky-500/20 font-semibold text-sky-100'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {ecoApps
              .filter((a) => {
                if (ecoCat === 'Installed' && !a.installed) return false
                if (ecoCat !== 'All' && ecoCat !== 'Installed' && (a.category || 'Apps') !== ecoCat) return false
                const ql = query.trim().toLowerCase()
                if (!ql) return true
                return `${a.slug} ${a.name} ${a.tagline} ${a.category}`.toLowerCase().includes(ql)
              })
              .map((app) => (
                <div
                  key={`eco:${app.slug}`}
                  data-ecosystem-app-card={app.slug}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 font-mono text-[10px] font-bold text-sky-200">
                        {app.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">{app.name}</div>
                        <div className="truncate font-mono text-[9.5px] text-slate-400">
                          {app.category} · {app.priceLabel}
                        </div>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(app.installed ? 'installed' : 'available')}`}>
                      {app.installed ? 'installed' : 'ready'}
                    </span>
                  </div>
                  {app.tagline && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{app.tagline}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (onLaunchEcosystemApp) onLaunchEcosystemApp(app)
                        else window.open(app.launchUrl, '_blank', 'noopener,noreferrer')
                      }}
                      className="rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                      style={{ backgroundColor: accentHex }}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => {
                        void (async () => {
                          setBusyKey(`eco:${app.slug}`)
                          const res = await installEcosystemApp(app.slug, ecoWorkspaceSlug)
                          setBusyKey(null)
                          onPinToRolodex?.(app)
                          setEcoApps((prev) => prev.map((x) => (x.slug === app.slug ? { ...x, installed: true } : x)))
                          setNotice({ tone: 'ok', text: res.message })
                        })()
                      }}
                      className="rounded-lg border border-sky-400/35 bg-sky-500/12 px-2 py-1 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20 disabled:opacity-45"
                    >
                      {busyKey === `eco:${app.slug}` ? '…' : app.installed ? 'Installed' : 'Install + Pin'}
                    </button>
                    {onPinToRolodex && (
                      <button
                        type="button"
                        onClick={() => {
                          onPinToRolodex(app)
                          setNotice({ tone: 'ok', text: `Pinned ${app.name} to Rolodex` })
                        }}
                        className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
                      >
                        Pin Rolodex
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
          ) : (
            <>
              {loading && items.length === 0 ? (
                <DrawerSkeletonCards />
              ) : (
                items.map((item) => {
                  const acts = itemActions(tab, item)
                  return (
                    <div key={`${item.kind || tab}:${item.id}`} className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition-colors duration-150 hover:border-white/[0.18]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{item.name || item.id}</div>
                          <div className="truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                            {item.id}
                            {item.version ? ` · v${item.version}` : ''}
                            {item.tier ? ` · ${item.tier}` : ''}
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${statusTone(item.status)}`}>
                          {item.status || (item.installed ? 'installed' : 'available')}
                        </span>
                      </div>
                      {item.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">{item.description}</p>}
                      {acts.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {acts.map((a) => (
                            <button
                              key={a}
                              type="button"
                              disabled={!bridge || busyKey !== null}
                              onClick={() => void doAction(item, a)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] transition-colors disabled:opacity-40 ${FOCUS_RING} ${
                                a === 'install'
                                  ? 'font-semibold text-[#07080b]'
                                  : a === 'remove'
                                    ? 'border border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                                    : 'border border-white/[0.10] bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]'
                              }`}
                              style={a === 'install' ? { backgroundColor: accentHex } : undefined}
                            >
                              {busyKey === `${item.id}:${a}` && <Loader2 className="h-3 w-3 animate-spin" />}
                              <span>{a}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
              {items.length === 0 && !loading && (
                <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.015] p-5 text-center font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <Sparkles className="mx-auto mb-2 h-4 w-4 text-[var(--dg-accent,#38bdf8)]/70" strokeWidth={1.6} />
                  <div>{bridge ? `No ${tab} found${query ? ` for "${query}"` : ''}.` : LOCAL_HOST_REQUIRED}</div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        className={`rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                      >
                        Clear Search
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('packs')}
                      className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1 text-[10px] text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Browse Toolpacks
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  )
}

export default ExtensionStoreDrawer
