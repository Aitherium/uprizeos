'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   EXTENSIONS, MODELS & BACKENDS DRAWER — Dark Glass emerald (Apache-2.0)

   Packs · Skills · Agents · Shop · Hardware Models · Backends, backed by the
   same-origin local desktop bridge (`/api/extensions`, `/api/posture`,
   `/api/backends`). On public static hosts it renders an honest "local desktop
   required" state — no localhost probing, no fabricated catalog, and zero
   secrets ever stored in browser localStorage.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Boxes,
  Cloud,
  Cpu,
  KeyRound,
  Loader2,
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

export interface ExtensionStoreDrawerProps {
  open: boolean
  accentHex: string
  activeOsTier?: PlatformTierId
  onOpenChange: (open: boolean) => void
  initialTab?: StoreTab
  onBackendChanged?: (snap: BackendsSnapshot) => void
  onSummonPersona?: (personaId: string, prompt: string, flagshipApp?: string | null) => void
  onLaunchEcosystemApp?: (app: EcosystemAppItem) => void
  onPinToRolodex?: (app: EcosystemAppItem) => void
}

function statusTone(status?: string): string {
  const s = String(status || '').toLowerCase()
  if (s === 'installed' || s === 'enabled' || s === 'learned') return 'border-sky-400/45 bg-sky-500/15 text-sky-200'
  if (s === 'disabled') return 'border-slate-500/40 bg-slate-500/10 text-slate-300'
  return 'border-sky-400/35 bg-sky-500/10 text-sky-200'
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
  onBackendChanged,
  onSummonPersona,
  onLaunchEcosystemApp,
  onPinToRolodex,
}: ExtensionStoreDrawerProps) {
  const [tab, setTab] = useState<StoreTab>(initialTab)
  const [query, setQuery] = useState('')
  const [divisionFilter, setDivisionFilter] = useState<string>('')
  const [scopeToTier, setScopeToTier] = useState(false)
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
  const bridge = bridgeLive

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab)
    }
  }, [open, initialTab])

  const refresh = useCallback(async (probeAll = false) => {
    if (!open) return
    setLoading(true)
    if (tab === 'apps') {
      const cat = await fetchEcosystemAppsCatalog()
      setEcoApps(cat.apps)
      setEcoLive(cat.live)
      setEcoWorkspaceSlug(cat.workspaceSlug)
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
        const catRes = await fetchPacksSkillsCatalog(tab, tierParam, qTrim, divParam)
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
  }, [open, tab, query, divisionFilter, scopeToTier, activeOsTier, onBackendChanged])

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
        ? { tone: 'ok', text: `${action} ${item.name || item.id} ✓` }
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
        setNotice({ tone: 'ok', text: `Opened @${persona.name} workspace preview (connect awnix0 for native launch)` })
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
        text: r.data.detail || `${action} ${id} ✓${r.data.method ? ` (${r.data.method})` : ''}`,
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
      text: `Active routing updated: ${r.data.active_backend_id || payload.backend_id || backends?.active_backend_id || 'local'} (${r.data.routing_mode || payload.routing_mode || backends?.routing_mode || 'local_only'}) ✓`,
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
      setNotice({ tone: 'ok', text: `Stored key for ${backendId} in OS keyring (${r.data.secret_key_name || 'adk secret'}) ✓` })
      void refresh(false)
    } else {
      setNotice({ tone: 'err', text: `Key save failed: ${r.error || 'rejected'}` })
    }
  }

  const saveCustomBackend = async () => {
    const id = customId.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-')
    const url = customUrl.trim()
    if (!id || !url) {
      setNotice({ tone: 'warn', text: 'Custom backend ID and OpenAI-compatible base URL are required.' })
      return
    }
    const blockedRe = /(?:^|[:/_.-])(?:anthropic|claude)(?:$|[:/_.-])|api\.anthropic\.com/i
    if (blockedRe.test(id) || blockedRe.test(url) || blockedRe.test(customModel.trim()) || blockedRe.test(customLabel.trim())) {
      setNotice({
        tone: 'err',
        text: 'Blocked by AitherMesh sovereignty policy: Anthropic / Claude endpoints and models are permanently prohibited.',
      })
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
      setNotice({ tone: 'err', text: `Add custom endpoint failed (${r.status}): ${r.error || 'invalid URL'}` })
      return
    }
    setCustomId('')
    setCustomLabel('')
    setCustomUrl('')
    setCustomModel('')
    setShowCustomForm(false)
    setNotice({ tone: 'ok', text: `Added custom OpenAI-compatible backend “${id}” ✓` })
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
        className={`rounded-xl border p-3 transition ${
          isActive
            ? 'border-sky-400/55 bg-sky-500/[0.09]'
            : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  b.reachable ? 'bg-sky-400 shadow-[0_0_8px_#38BDF8]' : 'bg-slate-600'
                }`}
              />
              <span className="truncate text-xs font-semibold text-white">{b.label || b.name || b.id}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                  isLocal
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'bg-sky-500/15 text-sky-200'
                }`}
              >
                {isLocal ? '$0 LOCAL' : b.cost_tier === 'metered' ? 'CLOUD' : 'BYOK'}
              </span>
              {b.key_configured && !isLocal && (
                <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[9px] text-violet-200">
                  Key ✓
                </span>
              )}
              {typeof b.latency_ms === 'number' && (
                <span className="font-mono text-[9.5px] text-slate-400">{b.latency_ms}ms</span>
              )}
            </div>
            {b.base_url && (
              <div className="mt-0.5 truncate font-mono text-[9.5px] text-slate-400" title={b.base_url}>
                {b.base_url}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={!bridge || busyKey !== null}
              onClick={() => void doProbe(b.id)}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[9.5px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
              title="Probe endpoint & discover models"
            >
              {busyKey === `probe:${b.id}` ? '…' : 'Probe'}
            </button>
            <button
              type="button"
              disabled={!bridge || busyKey !== null || isActive}
              onClick={() => void doSwitch({ backend_id: b.id, ...(selectedModel ? { model: selectedModel } : {}) })}
              className={`rounded-lg px-2 py-1 font-mono text-[9.5px] font-semibold disabled:opacity-40 ${
                isActive
                  ? 'border border-sky-400/50 bg-sky-500/25 text-sky-100'
                  : 'text-slate-950'
              }`}
              style={!isActive ? { backgroundColor: accentHex } : undefined}
            >
              {busyKey === `switch:${b.id}` ? '…' : isActive ? 'Active' : 'Activate'}
            </button>
          </div>
        </div>

        {/* Model picker & Keyring controls */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {modelsList.length > 1 ? (
            <select
              value={selectedModel}
              onChange={(e) => setModelDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))}
              className="min-w-[140px] flex-1 rounded-lg border border-white/10 bg-[#04070D] px-2 py-1 font-mono text-[10px] text-slate-200 focus:border-sky-400/50 focus:outline-none"
            >
              {modelsList.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          ) : tab === 'packs' ? (
          <div className="space-y-2" data-uprize-packs-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogPacks.length} of {MASTER_CATALOG_COUNTS.packs} awpack Toolpacks</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            {catalogPacks.map((pk) => {
              const enabled = Boolean(pk.enabled || pk.status === 'published' || pk.status === 'enabled')
              const nextAct: PacksSkillsAction = enabled ? 'disable' : 'enable'
              return (
                <div
                  key={`awpack:${pk.id}`}
                  data-awpack-card={pk.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{pk.id}</div>
                      <div className="truncate font-mono text-[9.5px] text-slate-400">
                        {pk.version ? `v${pk.version}` : 'v0.1'}
                        {pk.license ? ` · ${pk.license}` : ''}
                        {typeof pk.tool_count === 'number' ? ` · ${pk.tool_count} tools` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(pk.status)}`}>
                      {pk.status || (enabled ? 'enabled' : 'preview')}
                    </span>
                  </div>
                  {pk.summary && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{pk.summary}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void doCatalogAction('packs', pk.id, nextAct)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950 disabled:opacity-45"
                      style={{ backgroundColor: accentHex }}
                    >
                      {busyKey === `packs:${pk.id}:${nextAct}` && <Loader2 className="h-3 w-3 animate-spin" />}
                      {enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void doCatalogAction('packs', pk.id, 'info')}
                      className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-45"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : tab === 'skills' ? (
          <div className="space-y-2" data-uprize-skills-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogSkills.length} of {MASTER_CATALOG_COUNTS.skills} awskills</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            {catalogSkills.map((sk) => (
              <div
                key={`awskill:${sk.id}`}
                data-awskill-card={sk.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">{sk.name || sk.id}</div>
                    <div className="truncate font-mono text-[9.5px] text-slate-500">{sk.id}</div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(sk.installed ? 'installed' : 'available')}`}>
                    {sk.installed ? 'installed' : 'catalog'}
                  </span>
                </div>
                {sk.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{sk.description}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('skills', sk.id, 'enable')}
                    className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45"
                  >
                    Enable
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('skills', sk.id, 'info')}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-45"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'bricks' ? (
          <div className="space-y-2" data-uprize-bricks-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogBricks.length} of {MASTER_CATALOG_COUNTS.bricks} aw* Bricks</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            {catalogBricks.map((br) => (
              <div
                key={`awbrick:${br.id}`}
                data-awbrick-card={br.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-xs font-semibold text-white">{br.name || br.id}</span>
                      {br.layer && (
                        <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-sky-300">
                          {br.layer}
                        </span>
                      )}
                    </div>
                    {br.bin_path && <div className="truncate font-mono text-[9px] text-slate-500">{br.bin_path}</div>}
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(br.installed ? 'installed' : br.status)}`}>
                    {br.installed ? 'installed' : br.status || 'brick'}
                  </span>
                </div>
                {br.summary && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{br.summary}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('bricks', br.id, 'info')}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-45"
                  >
                    Inspect Brick
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'personas' ? (
          <div className="space-y-2.5" data-uprize-personas-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogPersonas.length} of {MASTER_CATALOG_COUNTS.personas} Forge Personas · {MASTER_CATALOG_COUNTS.divisions} Divisions</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setDivisionFilter('')}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] transition ${
                  divisionFilter === ''
                    ? 'border-sky-400/55 bg-sky-500/20 font-semibold text-sky-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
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
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] capitalize transition ${
                      active
                        ? 'border-amber-400/55 bg-amber-500/20 font-semibold text-amber-100'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                    }`}
                  >
                    {divId}
                    {typeof count === 'number' ? ` (${count})` : ''}
                  </button>
                )
              })}
            </div>
            {catalogPersonas.map((p) => (
              <div
                key={`persona:${p.id}`}
                data-forge-persona-card={p.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-amber-400/35"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">{p.name}</span>
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-amber-200">
                        {p.division}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{p.role}</div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('personas', p.id, 'summon_persona', p)}
                    className="shrink-0 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950 disabled:opacity-45"
                    style={{ backgroundColor: accentHex }}
                  >
                    {busyKey === `personas:${p.id}:summon_persona` ? '…' : 'Summon'}
                  </button>
                </div>
                {((p.allowed_namespaces && p.allowed_namespaces.length > 0) || p.flagship_app) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[9px] text-slate-400">
                    {p.flagship_app && (
                      <span className="rounded border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-sky-200">
                        Flagship: {p.flagship_app}
                      </span>
                    )}
                    {(p.allowed_namespaces || []).slice(0, 4).map((ns) => (
                      <span key={ns} className="rounded bg-white/[0.05] px-1.5 py-0.5 text-slate-300">
                        {ns}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
            <input
              value={selectedModel}
              onChange={(e) => setModelDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))}
              placeholder="Model ID…"
              className="min-w-[130px] flex-1 rounded-lg border border-white/10 bg-[#04070D] px-2 py-1 font-mono text-[10px] text-slate-200 placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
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
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[9.5px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
              title="Store API key write-only in OS keyring (adk secret set)"
            >
              <KeyRound className="h-3 w-3 text-violet-300" />
              <span>{b.key_configured ? 'Update Key' : 'Set Key'}</span>
            </button>
          )}
          {isCustom && (
            <button
              type="button"
              disabled={!bridge || busyKey !== null}
              onClick={() => void doDeleteCustom(b.id)}
              className="rounded-lg border border-rose-400/30 bg-rose-500/10 p-1 text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
              title="Delete custom endpoint"
            >
              <Trash2 className="h-3 w-3" />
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
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={`Write-only ${b.secret_key_name || 'API_KEY'} (keyring)…`}
              className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/60 px-2 py-1 font-mono text-[10px] text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!keyInput.trim() || busyKey === `key:${b.id}`}
              className="rounded-md bg-violet-400 px-2 py-1 font-mono text-[10px] font-semibold text-slate-950 disabled:opacity-40"
            >
              Save
            </button>
          </form>
        )}
      </div>
    )
  }

  return (
    <aside
      data-uprize-extension-store="true"
      aria-label="Extensions, Models and Backends"
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 92%, transparent)',
        borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.08))',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 32px 90px rgba(0,0,0,0.75)',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
      className="pointer-events-auto fixed bottom-[calc(var(--awnix-bottom-inset,60px)+26px)] left-3 top-[calc(var(--awnix-top-inset,34px)+10px)] z-[58] flex w-[min(480px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border font-sans backdrop-blur-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.015] px-4 py-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--dg-muted,#64748b)]">
            UprizeOS · {tab === 'backends' ? 'AI Backends' : tab === 'models' ? 'Hardware Models' : 'Catalog'}
          </div>
          <div className="text-[14px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
            {tab === 'backends' ? 'Local ↔ Cloud AI Backends' : 'Packs, Skills, Bricks & Personas'}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void refresh(tab === 'backends')}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            title={tab === 'backends' ? 'Probe all backends' : 'Refresh'}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            title="Close (Esc)"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-white/[0.07] px-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          const n = tabCount[id]
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-2 font-mono text-[10.5px] transition ${
                active
                  ? 'border-[var(--dg-accent,#38bdf8)] font-medium text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#64748b)] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{label}</span>
              {typeof n === 'number' && <span className="text-[9.5px] opacity-65">{n}</span>}
            </button>
          )
        })}
      </div>

      {tab !== 'models' && tab !== 'backends' && (
        <div className="flex items-center gap-1.5 px-3 pt-2.5">
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 focus-within:border-sky-400/50">
            <Search className="h-3.5 w-3.5 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${tab}…`}
              className="w-full bg-transparent font-mono text-[11px] text-white placeholder:text-slate-600 focus:outline-none"
            />
          </label>
          {activeOsTier && (tab === 'packs' || tab === 'skills' || tab === 'bricks') && (
            <button
              type="button"
              onClick={() => setScopeToTier((v) => !v)}
              title={scopeToTier ? `Filtered to ${activeOsTier} tier — click to show all` : `Showing all catalog items — click to filter to ${activeOsTier}`}
              className={`shrink-0 rounded-xl border px-2.5 py-2 font-mono text-[10px] transition ${
                scopeToTier
                  ? 'border-sky-400/50 bg-sky-500/18 font-semibold text-sky-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              {scopeToTier ? activeOsTier : 'All'}
            </button>
          )}
        </div>
      )}

      {notice && (
        <div
          className={`mx-3 mt-2.5 rounded-xl border px-3 py-2 font-mono text-[10.5px] ${
            notice.tone === 'ok'
              ? 'border-sky-400/35 bg-sky-500/10 text-sky-200'
              : notice.tone === 'warn'
                ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {tab === 'backends' ? (
          <div className="space-y-3" data-uprize-backends-tab="true">
            {/* Active routing banner + 4-way Routing Mode selector */}
            <div className="space-y-2.5 rounded-2xl border border-sky-400/20 bg-black/45 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{backends?.billing_badge || '$0 Sovereign Local'}</span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-white">
                    {backends?.active_backend_id || 'awzeal-local'}
                    {backends?.active_model ? ` · ${backends.active_model}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {backends?.os_tier && (
                    <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[9px] uppercase text-sky-200">
                      {backends.os_tier === 'hearth' ? 'HomeOS' : backends.os_tier}
                    </span>
                  )}
                  {backends?.local_only_enforced && (
                    <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[9px] text-sky-200">
                      OFFLINE LOCK
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!bridge || loading}
                    onClick={() => void refresh(true)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
                  >
                    Probe All
                  </button>
                </div>
              </div>

              {/* OS-Tier Privacy Policy & Live Local VRAM / Slot Telemetry */}
              {(backends?.tier_policy || backends?.vram_telemetry) && (
                <div
                  data-uprize-routing-telemetry="true"
                  className="space-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5 font-mono text-[9.5px]"
                >
                  {backends?.tier_policy && (
                    <div className="flex flex-wrap items-center justify-between gap-1 text-slate-300">
                      <span className="text-sky-200">
                        {backends.tier_policy.label || backends.os_tier || 'Sovereign Policy'}
                      </span>
                      <span className="text-slate-400">
                        {backends.tier_policy.allow_cloud_byok ? 'BYOK Allowed' : 'Local/Mesh Only ($0)'}
                        {backends.tier_policy.allow_mesh_burst === false ? ' · Mesh Off' : ''}
                      </span>
                    </div>
                  )}
                  {backends?.tier_policy?.privacy_guard && (
                    <div className="text-[9px] text-slate-400">{backends.tier_policy.privacy_guard}</div>
                  )}
                  {backends?.vram_telemetry && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[9px]">
                      {typeof backends.vram_telemetry.vram_free_mb === 'number' &&
                        typeof backends.vram_telemetry.vram_total_mb === 'number' &&
                        backends.vram_telemetry.vram_total_mb > 0 && (
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              backends.vram_telemetry.vram_pressure
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-sky-500/15 text-sky-200'
                            }`}
                          >
                            VRAM {(backends.vram_telemetry.vram_free_mb / 1024).toFixed(1)}/
                            {(backends.vram_telemetry.vram_total_mb / 1024).toFixed(1)} GiB free
                          </span>
                        )}
                      {typeof backends.vram_telemetry.local_slots_total === 'number' &&
                        backends.vram_telemetry.local_slots_total > 0 && (
                          <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-slate-200">
                            Slots {backends.vram_telemetry.local_slots_active ?? 0}/
                            {backends.vram_telemetry.local_slots_total}
                          </span>
                        )}
                      {backends.vram_telemetry.local_vision_ready && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">Vision ✓</span>
                      )}
                      {backends.vram_telemetry.local_audio_ready && (
                        <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-200">Audio ✓</span>
                      )}
                      {backends.vram_telemetry.gpu_leased && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">GPU LEASED</span>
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
                          <div className="flex items-center justify-between gap-1 text-[8.5px] uppercase text-slate-400">
                            <span>T{tr.tier ?? '?'} · {(tr.task_class || '').replace(/_/g, ' ')}</span>
                            <span className={tr.cloud_egress ? 'text-sky-300' : 'text-sky-300'}>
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
                      <span className="text-slate-400">Usage:</span>
                      <span>{backends.usage_summary.totals.requests ?? 0} req</span>
                      <span>·</span>
                      <span>{(backends.usage_summary.totals.tokens_est ?? 0).toLocaleString()} tok</span>
                      <span>·</span>
                      <span
                        className={
                          (backends.usage_summary.totals.cost_usd ?? 0) === 0
                            ? 'text-sky-300'
                            : 'text-sky-300'
                        }
                      >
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
                        <span className="text-sky-300">
                          {Math.round(backends.usage_summary.totals.sovereign_pct)}% $0
                        </span>
                      )}
                    </div>
                  )}
                  {Array.isArray(backends?.blocked_providers) && backends.blocked_providers.length > 0 && (
                    <div className="text-[8.5px] text-slate-500">
                      Policy blocklist enforced: {backends.blocked_providers.join(', ')}
                    </div>
                  )}
                </div>
              )}

              {/* Unified Quota & Cloudflare Edge Worker Telemetry (works in SSR, static, and loopback modes) */}
              {(quotaSnap || edgeTelemetry) && (
                <div
                  data-uprize-unified-quota-card="true"
                  className="space-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 font-mono text-[9.5px]"
                >
                  {quotaSnap && (
                    <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                      <span className="text-sky-300 font-semibold">Quota ({quotaSnap.source}):</span>
                      <span>{quotaSnap.local.requests} req</span>
                      <span>·</span>
                      <span>{quotaSnap.local.tokens_est.toLocaleString()} tok</span>
                      <span>·</span>
                      <span>Rate {quotaSnap.local.rate_remaining}/{quotaSnap.local.rate_limit}</span>
                      <span>·</span>
                      <span className={quotaSnap.cloud.used_usd === 0 ? 'text-sky-300' : 'text-sky-300'}>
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
                      <span className="text-slate-400">Workers:</span>
                      {edgeTelemetry.edge_workers.map((w) => (
                        <span
                          key={w.id}
                          title={w.detail}
                          className={`rounded border px-1.5 py-0.5 text-[9px] ${
                            w.online
                              ? 'border-sky-400/35 bg-sky-500/10 text-sky-200'
                              : 'border-white/10 bg-black/40 text-slate-400'
                          }`}
                        >
                          {w.online ? '●' : '○'} {w.label}
                          {w.cf_colo ? ` (${w.cf_colo})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {ROUTING_MODES.map((m) => {
                  const active = (backends?.routing_mode || 'local_only') === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!bridge || busyKey !== null}
                      onClick={() => void doSwitch({ routing_mode: m.id })}
                      className={`rounded-xl border px-2.5 py-2 text-left transition disabled:opacity-40 ${
                        active
                          ? 'border-sky-400/55 bg-sky-500/20 text-sky-100'
                          : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="font-mono text-[10.5px] font-semibold">{m.label}</div>
                      <div className="font-mono text-[9px] text-slate-400">{m.sub}</div>
                    </button>
                  )
                })}
              </div>

              {/* Fallback & Fusion Preset */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="grid gap-1 font-mono text-[9.5px] text-slate-400">
                  <span>Fallback Backend</span>
                  <select
                    disabled={!bridge || busyKey !== null}
                    value={backends?.fallback_backend_id || ''}
                    onChange={(e) => void doSwitch({ fallback_backend_id: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#04070D] px-2 py-1 font-mono text-[10px] text-white focus:outline-none"
                  >
                    <option value="">None (Fail Closed)</option>
                    {allBackends.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label || b.name || b.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 font-mono text-[9.5px] text-slate-400">
                  <span>Fusion Preset</span>
                  <select
                    disabled={!bridge || busyKey !== null}
                    value={String(backends?.fusion_preset || 'sovereign')}
                    onChange={(e) => void doSwitch({ fusion_preset: e.target.value as FusionPreset })}
                    className="rounded-lg border border-white/10 bg-[#04070D] px-2 py-1 font-mono text-[10px] text-white focus:outline-none"
                  >
                    {FUSION_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Local & Mesh ($0) Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                <span>Local &amp; Mesh ($0 Sovereign)</span>
                <span className="text-slate-500">{localBackends.length} runtime(s)</span>
              </div>
              {localBackends.map(renderBackendCard)}
            </div>

            {/* Cloud / BYOK & Custom Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                <span className="inline-flex items-center gap-1">
                  <Cloud className="h-3 w-3" />
                  <span>Cloud / BYOK &amp; Custom</span>
                </span>
                <button
                  type="button"
                  disabled={!bridge}
                  onClick={() => setShowCustomForm((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] normal-case text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Custom</span>
                </button>
              </div>

              {showCustomForm && (
                <div className="space-y-2 rounded-xl border border-sky-400/30 bg-black/50 p-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-sky-200">
                    + Custom OpenAI-Compatible Endpoint
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={customId}
                      onChange={(e) => setCustomId(e.target.value)}
                      placeholder="id (e.g. my-vllm)"
                      className="rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[10.5px] text-white"
                    />
                    <input
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                      placeholder="Label (optional)"
                      className="rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[10.5px] text-white"
                    />
                  </div>
                  <input
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://host:port/v1 (http/https, SSRF protected)"
                    className="w-full rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[10.5px] text-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      placeholder="Default model"
                      className="rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[10.5px] text-white"
                    />
                    <input
                      type="password"
                      autoComplete="off"
                      value={customKey}
                      onChange={(e) => setCustomKey(e.target.value)}
                      placeholder="Optional API key (keyring)"
                      className="rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[10.5px] text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowCustomForm(false)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-[10px] text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === 'custom:add'}
                      onClick={() => void saveCustomBackend()}
                      className="rounded-lg px-3 py-1 font-mono text-[10px] font-semibold text-slate-950"
                      style={{ backgroundColor: accentHex }}
                    >
                      Save Endpoint
                    </button>
                  </div>
                </div>
              )}

              {cloudBackends.map(renderBackendCard)}
            </div>

            {allBackends.length === 0 && !loading && (
              <div className="rounded-xl border border-dashed border-white/10 p-4 text-center font-mono text-[11px] text-slate-400">
                {bridge ? 'No inference backends detected yet — click Probe All.' : LOCAL_HOST_REQUIRED}
              </div>
            )}
          </div>
        ) : tab === 'models' ? (
          <>
            <div className="rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">This Device</span>
                {plan?.gpu_lease_active && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[9.5px] text-amber-200">
                    GPU LEASED
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded-xl bg-white/[0.03] p-2">
                  <div className="text-[9px] uppercase text-slate-500">GPU</div>
                  <div className="truncate text-white" title={hw.gpu_name || ''}>{hw.gpu_name || hw.gpu_vendor || '—'}</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-2">
                  <div className="text-[9px] uppercase text-slate-500">VRAM free</div>
                  <div className="text-white">
                    {typeof hw.vram_free_mb === 'number' ? `${(hw.vram_free_mb / 1024).toFixed(1)} GB` : '—'}
                    {typeof hw.vram_total_mb === 'number' && <span className="text-slate-500"> / {(hw.vram_total_mb / 1024).toFixed(0)}</span>}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-2">
                  <div className="text-[9px] uppercase text-slate-500">RAM</div>
                  <div className="text-white">{typeof hw.ram_total_gb === 'number' ? `${hw.ram_total_gb.toFixed(0)} GB` : '—'}</div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0 font-mono text-[10.5px] text-slate-300">
                  <div>
                    Recommended: <span className="text-sky-300">{plan?.recommended || '—'}</span>
                    {plan?.current && <span className="text-slate-500"> · current {plan.current}</span>}
                  </div>
                  {plan?.reason && <div className="truncate text-slate-500" title={plan.reason}>{plan.reason}</div>}
                </div>
                <button
                  type="button"
                  disabled={!bridge || busyKey !== null}
                  onClick={() => void doPosture('auto')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-[11px] font-semibold text-slate-950 disabled:opacity-50"
                  style={{ backgroundColor: accentHex }}
                >
                  {busyKey === 'posture:auto' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                  Auto-Tune
                </button>
              </div>
            </div>
            {plan?.specialists && plan.specialists.length > 0 && (
              <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.04] p-2.5">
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
                          ? 'border-sky-400/45 bg-sky-500/15 text-sky-100'
                          : 'border-white/10 bg-white/[0.03] text-slate-400'
                      }`}
                    >
                      <span>{sp.label || sp.id}</span>
                      {sp.verifier_lora_present && <span className="text-amber-300">★</span>}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(plan?.aither_family && plan.aither_family.length > 0 ? plan.aither_family : []).map((m) => (
              <div
                key={`af:${m.id || m.posture}`}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                  m.selected ? 'border-sky-400/50 bg-sky-500/[0.09]' : 'border-white/[0.08] bg-white/[0.02]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white">{m.tier_label || m.posture}</span>
                    <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-sky-300">{m.family}</span>
                    {m.license && <span className="font-mono text-[9px] text-slate-500">{m.license}</span>}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {typeof m.needs_vram_mb === 'number' && m.needs_vram_mb > 0
                      ? `${(m.needs_vram_mb / 1024).toFixed(1)} GB VRAM`
                      : 'CPU / 0 VRAM'}
                    {typeof m.needs_ram_gb === 'number' && ` · ${m.needs_ram_gb} GB RAM`}
                    {typeof m.size_mb === 'number' && m.size_mb > 0 && ` · ${(m.size_mb / 1024).toFixed(2)} GiB GGUF`}
                    {m.gguf && ` · ${m.gguf_present ? 'on disk ✓' : 'downloadable'}`}
                  </div>
                  {m.headroom_note && <div className="mt-0.5 truncate font-mono text-[9.5px] text-sky-200/80">{m.headroom_note}</div>}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                      m.fits ? 'border-sky-400/40 text-sky-200' : 'border-rose-400/35 text-rose-200'
                    }`}
                  >
                    {m.fits ? 'FITS' : 'TOO BIG'}
                  </span>
                  <button
                    type="button"
                    disabled={!bridge || busyKey !== null || !m.fits}
                    onClick={() => void doPosture(m.posture)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
                  >
                    {busyKey === `posture:${m.posture}` ? '…' : m.selected ? 'Active' : 'Apply'}
                  </button>
                </div>
              </div>
            ))}

            {(!plan?.aither_family || plan.aither_family.length === 0) && (plan?.candidates || []).map((c) => (
              <div
                key={c.posture}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                  c.selected ? 'border-sky-400/45 bg-sky-500/[0.07]' : 'border-white/[0.07] bg-white/[0.02]'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">{c.label || c.posture}</div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {typeof c.needs_vram_mb === 'number' && c.needs_vram_mb > 0 ? `${(c.needs_vram_mb / 1024).toFixed(1)} GB VRAM` : 'CPU / 0 VRAM'}
                    {typeof c.needs_ram_gb === 'number' && ` · ${c.needs_ram_gb} GB RAM`}
                    {c.gguf && ` · ${c.gguf_present ? 'model on disk' : 'model missing'}`}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                      c.fits ? 'border-sky-400/40 text-sky-200' : 'border-rose-400/35 text-rose-200'
                    }`}
                  >
                    {c.fits ? 'FITS' : 'TOO BIG'}
                  </span>
                  <button
                    type="button"
                    disabled={!bridge || busyKey !== null || !c.fits}
                    onClick={() => void doPosture(c.posture)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
                  >
                    {busyKey === `posture:${c.posture}` ? '…' : c.selected ? 'Active' : 'Apply'}
                  </button>
                </div>
              </div>
            ))}
            {!plan?.aither_family?.length && !plan?.candidates?.length && !loading && (
              <div className="rounded-xl border border-dashed border-white/10 p-4 text-center font-mono text-[11px] text-slate-500">
                No local model postures detected yet.
              </div>
            )}
          </>
        ) : tab === 'packs' ? (
          <div className="space-y-2" data-uprize-packs-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogPacks.length} of {MASTER_CATALOG_COUNTS.packs} awpack Toolpacks</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            {catalogPacks.map((pk) => {
              const enabled = Boolean(pk.enabled || pk.status === 'published' || pk.status === 'enabled')
              const nextAct: PacksSkillsAction = enabled ? 'disable' : 'enable'
              return (
                <div
                  key={`awpack:${pk.id}`}
                  data-awpack-card={pk.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{pk.id}</div>
                      <div className="truncate font-mono text-[9.5px] text-slate-400">
                        {pk.version ? `v${pk.version}` : 'v0.1'}
                        {pk.license ? ` · ${pk.license}` : ''}
                        {typeof pk.tool_count === 'number' ? ` · ${pk.tool_count} tools` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(pk.status)}`}>
                      {pk.status || (enabled ? 'enabled' : 'preview')}
                    </span>
                  </div>
                  {pk.summary && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{pk.summary}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void doCatalogAction('packs', pk.id, nextAct)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950 disabled:opacity-45"
                      style={{ backgroundColor: accentHex }}
                    >
                      {busyKey === `packs:${pk.id}:${nextAct}` && <Loader2 className="h-3 w-3 animate-spin" />}
                      {enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void doCatalogAction('packs', pk.id, 'info')}
                      className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-45"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : tab === 'skills' ? (
          <div className="space-y-2" data-uprize-skills-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogSkills.length} of {MASTER_CATALOG_COUNTS.skills} awskills</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            {catalogSkills.map((sk) => (
              <div
                key={`awskill:${sk.id}`}
                data-awskill-card={sk.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">{sk.name || sk.id}</div>
                    <div className="truncate font-mono text-[9.5px] text-slate-500">{sk.id}</div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(sk.installed ? 'installed' : 'available')}`}>
                    {sk.installed ? 'installed' : 'catalog'}
                  </span>
                </div>
                {sk.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{sk.description}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('skills', sk.id, 'enable')}
                    className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45"
                  >
                    Enable
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('skills', sk.id, 'info')}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-45"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'bricks' ? (
          <div className="space-y-2" data-uprize-bricks-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogBricks.length} of {MASTER_CATALOG_COUNTS.bricks} aw* Bricks</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            {catalogBricks.map((br) => (
              <div
                key={`awbrick:${br.id}`}
                data-awbrick-card={br.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-sky-400/35"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-xs font-semibold text-white">{br.name || br.id}</span>
                      {br.layer && (
                        <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-sky-300">
                          {br.layer}
                        </span>
                      )}
                    </div>
                    {br.bin_path && <div className="truncate font-mono text-[9px] text-slate-500">{br.bin_path}</div>}
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(br.installed ? 'installed' : br.status)}`}>
                    {br.installed ? 'installed' : br.status || 'brick'}
                  </span>
                </div>
                {br.summary && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{br.summary}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('bricks', br.id, 'info')}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-45"
                  >
                    Inspect Brick
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'personas' ? (
          <div className="space-y-2.5" data-uprize-personas-catalog="true">
            <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{catalogPersonas.length} of {MASTER_CATALOG_COUNTS.personas} Forge Personas · {MASTER_CATALOG_COUNTS.divisions} Divisions</span>
              <span className={catalogLive ? 'text-sky-300' : 'text-amber-300'}>
                {catalogLive ? '● awnix0 Live' : 'Static Preview'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setDivisionFilter('')}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] transition ${
                  divisionFilter === ''
                    ? 'border-sky-400/55 bg-sky-500/20 font-semibold text-sky-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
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
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] capitalize transition ${
                      active
                        ? 'border-amber-400/55 bg-amber-500/20 font-semibold text-amber-100'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                    }`}
                  >
                    {divId}
                    {typeof count === 'number' ? ` (${count})` : ''}
                  </button>
                )
              })}
            </div>
            {catalogPersonas.map((p) => (
              <div
                key={`persona:${p.id}`}
                data-forge-persona-card={p.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 transition hover:border-amber-400/35"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">{p.name}</span>
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-amber-200">
                        {p.division}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{p.role}</div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void doCatalogAction('personas', p.id, 'summon_persona', p)}
                    className="shrink-0 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950 disabled:opacity-45"
                    style={{ backgroundColor: accentHex }}
                  >
                    {busyKey === `personas:${p.id}:summon_persona` ? '…' : 'Summon'}
                  </button>
                </div>
                {((p.allowed_namespaces && p.allowed_namespaces.length > 0) || p.flagship_app) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[9px] text-slate-400">
                    {p.flagship_app && (
                      <span className="rounded border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-sky-200">
                        Flagship: {p.flagship_app}
                      </span>
                    )}
                    {(p.allowed_namespaces || []).slice(0, 4).map((ns) => (
                      <span key={ns} className="rounded bg-white/[0.05] px-1.5 py-0.5 text-slate-300">
                        {ns}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : tab === 'apps' || (tab === 'shop' && items.length === 0) ? (
          <div className="space-y-2.5" data-uprize-apps-store="true">
            <div className="flex items-center justify-between gap-2 px-0.5 font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
              <span>{ecoApps.length} Built Aitherium · OccupySaaS · OpenAW Apps</span>
              <div className="flex items-center gap-2">
                <span className={ecoLive ? 'text-emerald-300' : 'text-sky-300'}>
                  {ecoLive ? '● OpenAW Live' : 'Catalog Ready'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddEcoApp((v) => !v)}
                  className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  {showAddEcoApp ? 'Close' : '+ Add App'}
                </button>
              </div>
            </div>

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
                  setNotice({ tone: 'ok', text: `Added & pinned “${created.name}” to OS ✓` })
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
                    className="rounded-lg border border-white/10 bg-[#04070D] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
                  />
                  <input
                    required
                    value={newAppUrl}
                    onChange={(e) => setNewAppUrl(e.target.value)}
                    placeholder="https://my-app.a30.run"
                    className="rounded-lg border border-white/10 bg-[#04070D] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
                  />
                  <input
                    value={newAppCat}
                    onChange={(e) => setNewAppCat(e.target.value)}
                    placeholder="Category"
                    className="rounded-lg border border-white/10 bg-[#04070D] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
                  />
                  <input
                    value={newAppTagline}
                    onChange={(e) => setNewAppTagline(e.target.value)}
                    placeholder="Short description"
                    className="rounded-lg border border-white/10 bg-[#04070D] px-2 py-1.5 font-mono text-[10.5px] text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg px-3 py-1 font-mono text-[10px] font-semibold text-slate-950"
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
                          setNotice({ tone: 'ok', text: `${res.message} ✓` })
                        })()
                      }}
                      className="rounded-lg border border-sky-400/35 bg-sky-500/12 px-2 py-1 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20 disabled:opacity-45"
                    >
                      {busyKey === `eco:${app.slug}` ? '…' : app.installed ? 'Installed ✓' : 'Install + Pin'}
                    </button>
                    {onPinToRolodex && (
                      <button
                        type="button"
                        onClick={() => {
                          onPinToRolodex(app)
                          setNotice({ tone: 'ok', text: `Pinned ${app.name} to Rolodex ✓` })
                        }}
                        className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
                      >
                        ★ Pin Rolodex
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <>
            {items.map((item) => {
              const acts = itemActions(tab, item)
              return (
                <div key={`${item.kind || tab}:${item.id}`} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 transition hover:border-sky-400/30">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{item.name || item.id}</div>
                      <div className="truncate font-mono text-[10px] text-slate-500">
                        {item.id}
                        {item.version ? ` · v${item.version}` : ''}
                        {item.tier ? ` · ${item.tier}` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${statusTone(item.status)}`}>
                      {item.status || (item.installed ? 'installed' : 'available')}
                    </span>
                  </div>
                  {item.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">{item.description}</p>}
                  {acts.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {acts.map((a) => (
                        <button
                          key={a}
                          type="button"
                          disabled={!bridge || busyKey !== null}
                          onClick={() => void doAction(item, a)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] disabled:opacity-40 ${
                            a === 'install'
                              ? 'font-semibold text-slate-950'
                              : a === 'remove'
                                ? 'border border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                                : 'border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                          }`}
                          style={a === 'install' ? { backgroundColor: accentHex } : undefined}
                        >
                          {busyKey === `${item.id}:${a}` && <Loader2 className="h-3 w-3 animate-spin" />}
                          {a}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
            {items.length === 0 && !loading && (
              <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
                <Sparkles className="mx-auto mb-1.5 h-4 w-4 text-sky-400/60" />
                {bridge ? `No ${tab} found${query ? ` for “${query}”` : ''}.` : LOCAL_HOST_REQUIRED}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  )
}

export default ExtensionStoreDrawer
