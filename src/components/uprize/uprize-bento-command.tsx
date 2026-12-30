'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Bot,
  Check,
  ChevronDown,
  Cpu,
  FolderOpen,
  GitBranch,
  Globe2,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  PenTool,
  Pin,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  TicketCheck,
  Users,
  X,
} from 'lucide-react'
import type { BasicWindowId } from './uprize-basic-windows'
import type { OccupySaasTab } from './occupysaas-suite-window'
import type { A2aStudioTab } from './a2a-mcp-studio-window'
import {
  fetchOpenawHydraBundle,
  openawFetch,
  type OpenawHydraBundle,
} from './openaw-cloud-bridge'
import {
  approveHydraT1Batch,
  decideHydraT2Card,
  getHydraOpsBrief,
  isPlatformBridgeAvailable,
  rollbackHydraReceipt,
  seedHydraDemo,
  type HydraOpsBriefResponse,
} from './platform-bridge'
import { OsDrilldownModal, OsSmallActionModal } from './os-drill-modals'

const PRIMARY_DOMAIN_TABS = [
  { id: 'all', label: 'Desktop' },
  { id: 'autopilot', label: 'Autopilot' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'ops', label: 'Ops & IT' },
  { id: 'people', label: 'People' },
] as const

const SECONDARY_DOMAIN_TABS = [
  { id: 'security', label: 'Security' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'finance', label: 'Finance' },
  { id: 'knowledge', label: 'Knowledge' },
] as const

const DOMAIN_TABS = [...PRIMARY_DOMAIN_TABS, ...SECONDARY_DOMAIN_TABS] as const

type DomainTabId = (typeof DOMAIN_TABS)[number]['id']

const SOVEREIGN_ROLES_CANONICAL = [
  { id: 'ai-governance', label: 'AI Governance', detail: 'Plane-2 policy · $0 sovereign route', plane: 'Plane 2' },
  { id: 'secure-networking', label: 'Secure Networking', detail: 'AitherMesh mTLS · fail-closed egress', plane: 'Plane 1' },
  { id: 'secure-storage', label: 'Secure Storage', detail: 'Strata tenant isolation · SHA-256', plane: 'Plane 3' },
  { id: 'secure-secrets', label: 'Secure Secrets', detail: 'AitherSecrets vault · zero-copy', plane: 'Plane 2' },
] as const

interface HydraHeadTile {
  id: string
  name: string
  subtitle: string
  domain: Exclude<DomainTabId, 'all'>
  action: { kind: 'occupy'; tab: OccupySaasTab } | { kind: 'basic'; id: BasicWindowId }
  icon: typeof Activity
}

export const HYDRA_10_HEADS: readonly HydraHeadTile[] = [
  { id: 'salescompel', name: 'SalesCompel', subtitle: 'CRM & Pipeline', domain: 'revenue', action: { kind: 'basic', id: 'salescompel' }, icon: Activity },
  { id: 'servidora', name: 'Servidora', subtitle: 'ITSM & CMDB', domain: 'ops', action: { kind: 'occupy', tab: 'servidora' }, icon: TicketCheck },
  { id: 'gidora', name: 'Gidora', subtitle: 'Issues & Sprints', domain: 'deploy', action: { kind: 'occupy', tab: 'gidora' }, icon: GitBranch },
  { id: 'sophidora', name: 'Sophidora', subtitle: 'Wiki & Knowledge', domain: 'knowledge', action: { kind: 'occupy', tab: 'sophidora' }, icon: Layers },
  { id: 'whisperwell', name: 'Whisperwell', subtitle: 'Team & Agent Chat', domain: 'autopilot', action: { kind: 'occupy', tab: 'whisperwell' }, icon: MessageSquare },
  { id: 'serenehr', name: 'SereneHR', subtitle: 'HR, PTO & Vault', domain: 'people', action: { kind: 'occupy', tab: 'serenehr' }, icon: Users },
  { id: 'signxline', name: 'SignXLine', subtitle: 'eSignature & Vault', domain: 'finance', action: { kind: 'occupy', tab: 'signxline' }, icon: PenTool },
  { id: 'greetwell', name: 'Greetwell', subtitle: 'Support · $0 AI', domain: 'revenue', action: { kind: 'occupy', tab: 'greetwell' }, icon: Sparkles },
  { id: 'datawell', name: 'DataWell', subtitle: 'SLO & Chronicle', domain: 'ops', action: { kind: 'occupy', tab: 'datawell' }, icon: Cpu },
  { id: 'zeroauthy', name: 'ZeroAuthy', subtitle: 'SSO, OIDC & SCIM', domain: 'security', action: { kind: 'basic', id: 'zeroauthy' }, icon: KeyRound },
]

export interface ChildWindowTarget {
  basicId?: BasicWindowId
  hydraTab?: OccupySaasTab
  title?: string
}

export interface UprizeBentoCommandCenterProps {
  org: string
  userLabel?: string
  activeWindowTitle?: string
  isEmbedded?: boolean
  hasActiveWindow?: boolean
  adaptiveEnabled?: boolean
  pinnedIds?: readonly string[]
  onToggleAdaptiveEnabled?: () => void
  onTogglePinItem?: (itemId: string) => void
  onTrackAdaptive?: (itemId: string) => void
  onOpenBasicWindow: (id: BasicWindowId, url?: string) => void
  onOpenOccupyHead: (tab: OccupySaasTab) => void
  onSpawnChildWindow?: (target: ChildWindowTarget) => void
  onOpenA2aStudio: (tab: A2aStudioTab) => void
  onOpenHydraDrawer: () => void
  onOpenSwarms: () => void
  onOpenCopilot?: () => void
  onRunAiPrompt: (prompt: string, verb?: string) => void
}

type HudDrillSelection =
  | { kind: 't2'; id: string; approvalCardId: string; title: string; summary: string; head: string; status: string }
  | { kind: 't1'; id: string; title: string; summary: string; head: string; status: string }
  | { kind: 'role'; id: string; label: string; detail: string; plane: string; status: string }
  | null

export function UprizeBentoCommandCenter({
  org,
  userLabel,
  activeWindowTitle,
  hasActiveWindow = false,
  adaptiveEnabled = true,
  pinnedIds = [],
  onToggleAdaptiveEnabled,
  onTogglePinItem,
  onTrackAdaptive,
  onOpenBasicWindow,
  onOpenOccupyHead,
  onSpawnChildWindow,
  onOpenA2aStudio,
  onOpenHydraDrawer,
  onOpenSwarms,
  onOpenCopilot,
  onRunAiPrompt,
}: UprizeBentoCommandCenterProps) {
  const [domain, setDomain] = useState<DomainTabId>('all')
  const [moreOpen, setMoreOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const [bundle, setBundle] = useState<OpenawHydraBundle | null>(null)
  const [localBrief, setLocalBrief] = useState<HydraOpsBriefResponse | null>(null)
  const [hudDrill, setHudDrill] = useState<HudDrillSelection>(null)
  const [hudSmallAction, setHudSmallAction] = useState<{ mode: 'note'; notes: string[] } | null>(null)
  const [hudNoteDraft, setHudNoteDraft] = useState('')
  const [hudSubNotes, setHudSubNotes] = useState<Record<string, string[]>>({})

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds])
  const operatorLabel = userLabel || `operator@${org}`
  const primaryAppLabel = activeWindowTitle || 'Work · UprizeOS'

  const refreshLiveState = useCallback(async () => {
    setLoading(true)
    try {
      const [cloud, local] = await Promise.all([
        fetchOpenawHydraBundle(org),
        isPlatformBridgeAvailable() ? getHydraOpsBrief(org) : Promise.resolve(null),
      ])
      setBundle(cloud)
      if (local && local.ok && local.data?.ok) {
        setLocalBrief(local.data)
      }
    } finally {
      setLoading(false)
    }
  }, [org])

  useEffect(() => {
    void refreshLiveState()
  }, [refreshLiveState])

  const brief: HydraOpsBriefResponse = useMemo(() => {
    if (localBrief && (localBrief.t1_brief_cards?.length || localBrief.t2_decision_cards?.length || localBrief.t0_receipts?.length)) {
      return localBrief
    }
    if (bundle?.brief) return bundle.brief
    return {
      ok: true,
      org,
      mode: 'ready',
      t1_brief_cards: [],
      t2_decision_cards: [],
      t0_receipts: [],
    }
  }, [bundle?.brief, localBrief, org])

  const pendingT1 = useMemo(
    () => (brief.t1_brief_cards || []).filter((c) => c.status === 'pending'),
    [brief.t1_brief_cards],
  )
  const pendingT2 = useMemo(
    () => (brief.t2_decision_cards || []).filter((c) => c.status === 'pending'),
    [brief.t2_decision_cards],
  )
  const recentT0 = useMemo(() => (brief.t0_receipts || []).slice(0, 4), [brief.t0_receipts])

  const launchHead = (tile: HydraHeadTile) => {
    onTrackAdaptive?.(tile.id)
    if (tile.action.kind === 'basic') {
      onOpenBasicWindow(tile.action.id)
    } else if (onSpawnChildWindow) {
      onSpawnChildWindow({ hydraTab: tile.action.tab, title: tile.name })
    } else {
      onOpenOccupyHead(tile.action.tab)
    }
  }

  const handleSeedDemoOps = async () => {
    if (busyKey) return
    setBusyKey('seed_ops')
    try {
      if (isPlatformBridgeAvailable()) {
        await seedHydraDemo(org)
      } else {
        await openawFetch<{ ok?: boolean }>(`/api/projects/${encodeURIComponent(org)}/hydra-ops/seed-demo`, {
          body: { org },
        })
      }
      setStatusNote(`Seeded Autonomous Ops & Hydra records for w/${org}.`)
      await refreshLiveState()
    } finally {
      setBusyKey(null)
    }
  }

  const handleApproveAllT1 = async () => {
    if (pendingT1.length === 0 || busyKey) return
    const ids = pendingT1.map((c) => c.id)
    setBusyKey('t1_all')
    onTrackAdaptive?.('hydra_ops')
    try {
      const r = isPlatformBridgeAvailable()
        ? await approveHydraT1Batch({ org, card_ids: ids })
        : await openawFetch<{ ok?: boolean; approved_count?: number; receipt_id?: string }>(
            `/api/projects/${encodeURIComponent(org)}/hydra-ops/brief/approve-batch`,
            { body: { card_ids: ids } },
          )
      if (r.ok && r.data?.ok) {
        setStatusNote(`Approved ${r.data.approved_count ?? ids.length} T1 item(s).`)
        await refreshLiveState()
      } else {
        setBundle((prev) =>
          prev?.brief
            ? {
                ...prev,
                brief: {
                  ...prev.brief,
                  t1_brief_cards: (prev.brief.t1_brief_cards || []).map((c) =>
                    ids.includes(c.id) ? { ...c, status: 'approved' } : c,
                  ),
                },
              }
            : prev,
        )
        setStatusNote(`Approved ${ids.length} T1 item(s) in session.`)
      }
    } finally {
      setBusyKey(null)
    }
  }

  const handleDecideT2 = async (cardId: string, decision: 'approve' | 'reject', approvalCardId: string) => {
    if (busyKey) return
    setBusyKey(`t2:${cardId}`)
    onTrackAdaptive?.('hydra_ops')
    try {
      const r = isPlatformBridgeAvailable()
        ? await decideHydraT2Card({ org, card_id: cardId, decision, approval_card_id: approvalCardId })
        : await openawFetch<{ ok?: boolean }>(
            `/api/projects/${encodeURIComponent(org)}/hydra-ops/decisions/${encodeURIComponent(cardId)}/resolve`,
            { body: { decision, approval_card_id: approvalCardId } },
          )
      if (r.ok && r.data?.ok) {
        setStatusNote(`Decision ${decision} recorded for ${approvalCardId}.`)
        await refreshLiveState()
      } else {
        setBundle((prev) =>
          prev?.brief
            ? {
                ...prev,
                brief: {
                  ...prev.brief,
                  t2_decision_cards: (prev.brief.t2_decision_cards || []).map((c) =>
                    c.id === cardId ? { ...c, status: decision === 'approve' ? 'approved' : 'rejected' } : c,
                  ),
                },
              }
            : prev,
        )
        setStatusNote(`Decision ${decision} applied in session.`)
      }
      if (hudDrill && hudDrill.kind === 't2' && hudDrill.id === cardId) {
        setHudDrill(null)
      }
    } finally {
      setBusyKey(null)
    }
  }

  const handleRollback = async (receiptId: string) => {
    if (busyKey) return
    setBusyKey(`rb:${receiptId}`)
    try {
      const r = isPlatformBridgeAvailable()
        ? await rollbackHydraReceipt({ org, receipt_id: receiptId })
        : await openawFetch<{ ok?: boolean }>(
            `/api/projects/${encodeURIComponent(org)}/hydra-ops/receipts/${encodeURIComponent(receiptId)}/rollback`,
            { body: {} },
          )
      if (r.ok && r.data?.ok) {
        setStatusNote(`Rolled back receipt ${receiptId}.`)
        await refreshLiveState()
      } else {
        setStatusNote('Receipt rollback noted locally.')
      }
    } finally {
      setBusyKey(null)
    }
  }

  const headLiveMetric = (headId: string): string => {
    if (!bundle?.live) return ''
    switch (headId) {
      case 'salescompel':
        return bundle.deals ? String(bundle.deals.length) : ''
      case 'servidora':
        return bundle.incidents ? String(bundle.incidents.length) : ''
      case 'gidora':
        return bundle.issues ? String(bundle.issues.length) : ''
      case 'sophidora':
        return bundle.pages ? String(bundle.pages.length) : ''
      case 'whisperwell':
        return bundle.streams ? String(bundle.streams.length) : ''
      case 'serenehr':
        return bundle.employees ? String(bundle.employees.length) : ''
      case 'signxline':
        return bundle.envelopes ? String(bundle.envelopes.length) : ''
      case 'greetwell':
        return bundle.conversations ? String(bundle.conversations.length) : ''
      case 'datawell':
        return bundle.dwMonitors ? String(bundle.dwMonitors.length) : ''
      default:
        return ''
    }
  }

  const orderedHeads = useMemo(() => {
    if (domain === 'all') return HYDRA_10_HEADS
    const matched = HYDRA_10_HEADS.filter((h) => h.domain === domain)
    const rest = HYDRA_10_HEADS.filter((h) => h.domain !== domain)
    return [...matched, ...rest]
  }, [domain])

  const rolesList = useMemo(() => {
    const liveRoles = bundle?.roles || []
    return SOVEREIGN_ROLES_CANONICAL.map((canon) => {
      const found = liveRoles.find((r) => r.id.toLowerCase() === canon.id)
      return {
        id: canon.id,
        label: found?.name || canon.label,
        detail: found?.summary || canon.detail,
        plane: found?.plane || canon.plane,
        status: found?.status || (bundle?.live ? 'active' : 'enforced'),
      }
    })
  }, [bundle?.roles, bundle?.live])

  const spawnForHeadName = (headName: string): ChildWindowTarget => {
    const low = (headName || '').toLowerCase()
    if (low.includes('sales')) return { basicId: 'salescompel', title: 'SalesCompel' }
    if (low.includes('zero')) return { basicId: 'zeroauthy', title: 'ZeroAuthy' }
    if (low.includes('gidora')) return { hydraTab: 'gidora', title: 'Gidora' }
    if (low.includes('signx')) return { hydraTab: 'signxline', title: 'SignXLine' }
    if (low.includes('sophi')) return { hydraTab: 'sophidora', title: 'Sophidora' }
    if (low.includes('serene')) return { hydraTab: 'serenehr', title: 'SereneHR' }
    if (low.includes('whisper')) return { hydraTab: 'whisperwell', title: 'Whisperwell' }
    if (low.includes('greet')) return { hydraTab: 'greetwell', title: 'Greetwell' }
    if (low.includes('data')) return { hydraTab: 'datawell', title: 'DataWell' }
    return { hydraTab: 'servidora', title: 'Servidora' }
  }

  return (
    <div
      data-uprize-bento-command="true"
      data-uprize-os-desktop="true"
      className="pointer-events-none flex h-full w-full flex-col justify-between overflow-hidden bg-transparent text-[#E4E8F0]"
    >
      {/* Clean Top OS Bar: User + Workspace + Primary Active App + Quiet Navigation */}
      <div
        data-uprize-user-topbar="true"
        className="pointer-events-auto flex shrink-0 items-center justify-between gap-2 border-b border-[#1E2330]/90 bg-[#07080B]/90 px-3 py-1.5 backdrop-blur-xl"
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-lg border border-[#1E2330] bg-[#0C0E14] px-2 py-0.5 font-mono text-[10px] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" />
            <span className="max-w-[115px] truncate text-slate-300">{operatorLabel}</span>
            <span className="text-slate-600">·</span>
            <span className="text-[#38BDF8]">w/{org}</span>
          </div>
          <span
            data-uprize-primary-app="true"
            className="max-w-[180px] truncate rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 text-[11px] font-semibold text-[#E4E8F0]"
          >
            {primaryAppLabel}
          </span>
          <div className="hidden min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex">
            {PRIMARY_DOMAIN_TABS.map((t) => {
              const active = domain === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setDomain(t.id)
                    setMoreOpen(false)
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                    active
                      ? 'border-[#38BDF8]/55 bg-[#38BDF8]/16 text-white'
                      : 'border-transparent text-slate-400 hover:border-[#1E2330] hover:bg-[#11141B] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
            <div className="relative shrink-0">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                  SECONDARY_DOMAIN_TABS.some((s) => s.id === domain)
                    ? 'border-[#38BDF8]/55 bg-[#38BDF8]/16 text-white'
                    : 'border-transparent text-slate-400 hover:border-[#1E2330] hover:bg-[#11141B] hover:text-white'
                }`}
              >
                <span>{SECONDARY_DOMAIN_TABS.find((s) => s.id === domain)?.label || 'More'}</span>
                <ChevronDown className="h-3 w-3 opacity-80" />
              </button>
              {moreOpen && (
                <div className="absolute left-0 top-full z-40 mt-1.5 w-36 rounded-xl border border-[#1E2330] bg-[#0C0E14] p-1 shadow-2xl">
                  {SECONDARY_DOMAIN_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setDomain(t.id)
                        setMoreOpen(false)
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                        domain === t.id
                          ? 'bg-[#38BDF8]/18 text-[#38BDF8]'
                          : 'text-slate-300 hover:bg-[#11141B] hover:text-white'
                      }`}
                    >
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!adaptiveEnabled && onToggleAdaptiveEnabled && (
            <button
              type="button"
              data-adaptive-toggle="true"
              data-adaptive-reenable="true"
              onClick={onToggleAdaptiveEnabled}
              title="Adaptive Action Bar is OFF — click to enable"
              className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-1 font-mono text-[10px] font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/20"
            >
              <Sparkles className="h-3 w-3" />
              <span>Adaptive (Off)</span>
            </button>
          )}
          <button
            type="button"
            data-hydra-apps-toggle="true"
            onClick={onOpenHydraDrawer}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
          >
            <span>☰ Apps</span>
            <span className="rounded bg-[#38BDF8]/18 px-1 font-mono text-[9px] font-semibold text-[#38BDF8]">
              10
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('server_manager')
              onOpenBasicWindow('server_manager')
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 text-[10.5px] font-medium text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
          >
            <Server className="h-3 w-3 text-[#38BDF8]" />
            <span className="hidden sm:inline">Server</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('terminal')
              onOpenBasicWindow('terminal')
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
          >
            <Terminal className="h-3 w-3 text-[#38BDF8]" />
            <span className="hidden sm:inline">Shell</span>
          </button>
        </div>
      </div>

      {/* Middle Open Desktop Canvas (pb-16 clears the ONE Unified Adaptive Action Bar below) */}
      <div className="relative flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-3 py-3 pb-16 sm:px-5 sm:py-4 sm:pb-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.16) 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />

        {!hasActiveWindow && (
          <div className="pointer-events-auto relative z-10 w-full max-w-4xl space-y-3">
            {statusNote && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#0C0E14]/92 px-3 py-1.5 font-mono text-[11px] text-[#38BDF8] backdrop-blur-xl">
                <span>{statusNote}</span>
                <button type="button" onClick={() => setStatusNote(null)} className="text-slate-400 hover:text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Calm High-Signal HUD Row: Morning Brief + Sovereign Stack */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <section className="flex flex-col justify-between rounded-2xl border border-[#1E2330] bg-[#0C0E14]/90 p-3.5 shadow-2xl backdrop-blur-xl lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]">
                        <Bot className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-xs font-bold tracking-wide text-white">
                          Autonomous Ops · Morning Brief
                        </h2>
                        <p className="font-mono text-[10px] text-slate-400">
                          Click any item to drill deep · {bundle?.live ? 'Live Workspace' : loading ? 'Syncing…' : 'OS Ready'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-[#1E2330] bg-[#11141B] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                        {pendingT1.length} T1 · {pendingT2.length} T2
                      </span>
                      {pendingT1.length > 0 && (
                        <button
                          type="button"
                          disabled={busyKey === 't1_all'}
                          onClick={() => void handleApproveAllT1()}
                          className="rounded-lg bg-[#38BDF8] px-2 py-1 text-[10px] font-bold text-[#03101E] transition hover:brightness-110 disabled:opacity-50"
                        >
                          Approve T1
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void refreshLiveState()}
                        title="Refresh live brief"
                        className="rounded-lg border border-[#1E2330] bg-[#11141B] p-1 text-slate-300 hover:border-[#38BDF8]/45 hover:text-white"
                      >
                        <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onTrackAdaptive?.('hydra_ops')
                          if (onSpawnChildWindow) {
                            onSpawnChildWindow({ hydraTab: 'hydra_ops', title: 'Morning Brief' })
                          } else {
                            onOpenA2aStudio('hydra')
                          }
                        }}
                        className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2 py-1 text-[10px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
                      >
                        Open Window →
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#1E2330] bg-[#11141B]/75 p-2.5">
                      <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                        <span>T1 / T2 Queue</span>
                        <span className="text-[#38BDF8]">
                          {pendingT1.length + pendingT2.length === 0 ? 'Clear' : `${pendingT1.length + pendingT2.length} Open`}
                        </span>
                      </div>
                      {pendingT2.length === 0 && pendingT1.length === 0 ? (
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
                          <span>0 pending in w/{org}.</span>
                          <button
                            type="button"
                            disabled={busyKey === 'seed_ops'}
                            onClick={() => void handleSeedDemoOps()}
                            className="shrink-0 rounded border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
                          >
                            {busyKey === 'seed_ops' ? 'Seeding…' : 'Seed Ops'}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1.5 space-y-1.5">
                          {pendingT2.slice(0, 1).map((c) => {
                            const cardRef = c.approval_card_id || c.id
                            return (
                              <div
                                key={c.id}
                                className="rounded-lg border border-amber-400/30 bg-[#0C0E14] p-2"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHudDrill({
                                      kind: 't2',
                                      id: c.id,
                                      approvalCardId: cardRef,
                                      title: c.title,
                                      summary: c.summary || c.title,
                                      head: c.hydra_head || 'servidora',
                                      status: c.status,
                                    })
                                  }
                                  className="block w-full truncate text-left text-[10.5px] font-semibold text-white hover:text-[#38BDF8]"
                                >
                                  {c.title}
                                </button>
                                <div className="mt-1 flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busyKey === `t2:${c.id}`}
                                    onClick={() => void handleDecideT2(c.id, 'approve', cardRef)}
                                    className="inline-flex items-center gap-1 rounded bg-[#38BDF8] px-2 py-0.5 text-[9.5px] font-bold text-[#03101E]"
                                  >
                                    <Check className="h-2.5 w-2.5" />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `t2:${c.id}`}
                                    onClick={() => void handleDecideT2(c.id, 'reject', cardRef)}
                                    className="rounded border border-[#1E2330] bg-[#11141B] px-2 py-0.5 text-[9.5px] text-slate-300"
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                          {pendingT1.slice(0, 2).map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                setHudDrill({
                                  kind: 't1',
                                  id: c.id,
                                  title: c.title,
                                  summary: c.summary || c.title,
                                  head: c.hydra_head || 'gidora',
                                  status: c.status,
                                })
                              }
                              className="flex w-full items-center justify-between gap-2 rounded border border-[#1E2330] bg-[#0C0E14] px-2 py-1 text-left text-[10.5px] hover:border-[#38BDF8]/40"
                            >
                              <span className="truncate text-slate-200">{c.title}</span>
                              <span className="shrink-0 font-mono text-[9px] text-[#38BDF8]">T1</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#1E2330] bg-[#11141B]/75 p-2.5">
                      <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                        <span>T0 Autonomous Receipts</span>
                        <span>{recentT0.length}</span>
                      </div>
                      {recentT0.length === 0 ? (
                        <div className="mt-1.5 text-[10.5px] text-slate-400">
                          Reversible SHA-256 receipts appear as apps run.
                        </div>
                      ) : (
                        <div className="mt-1.5 space-y-1">
                          {recentT0.slice(0, 2).map((r) => {
                            const rid = r.receipt_id || r.id
                            return (
                              <div key={r.id} className="flex items-center justify-between gap-1.5 rounded border border-[#1E2330] bg-[#0C0E14] px-2 py-1 text-[10px]">
                                <span className="truncate font-mono text-slate-200">{r.summary || r.action}</span>
                                {r.reversible && !r.rolled_back && (
                                  <button
                                    type="button"
                                    onClick={() => void handleRollback(rid)}
                                    className="inline-flex shrink-0 items-center gap-0.5 text-[9px] text-slate-400 hover:text-[#38BDF8]"
                                  >
                                    <RotateCcw className="h-2.5 w-2.5" />
                                    Undo
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <section className="flex flex-col justify-between rounded-2xl border border-[#1E2330] bg-[#0C0E14]/90 p-3.5 shadow-2xl backdrop-blur-xl lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-xs font-bold tracking-wide text-white">Sovereign Roles · OS Host</h2>
                        <p className="font-mono text-[10px] text-slate-400">Plane 1–3 Isolation · Click to drill</p>
                      </div>
                    </div>
                    <Lock className="h-3.5 w-3.5 text-[#38BDF8]" />
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    {rolesList.map((role) => (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() =>
                          setHudDrill({
                            kind: 'role',
                            id: role.id,
                            label: role.label,
                            detail: role.detail,
                            plane: role.plane,
                            status: role.status,
                          })
                        }
                        className="rounded-xl border border-[#1E2330] bg-[#11141B]/75 px-2.5 py-1.5 text-left transition hover:border-[#38BDF8]/45"
                      >
                        <div className="truncate text-[10.5px] font-semibold text-white">{role.label}</div>
                        <div className="font-mono text-[9px] text-[#38BDF8]">{role.status}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-[#1E2330] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('terminal')
                      onOpenBasicWindow('terminal')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-[#38BDF8]/45"
                  >
                    <Terminal className="h-3 w-3 text-[#38BDF8]" />
                    <span>Terminal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('files')
                      onOpenBasicWindow('files')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 text-[10px] text-slate-200 hover:border-[#38BDF8]/45"
                  >
                    <FolderOpen className="h-3 w-3 text-[#38BDF8]" />
                    <span>Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBasicWindow('browser')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 text-[10px] text-slate-200 hover:border-[#38BDF8]/45"
                  >
                    <Globe2 className="h-3 w-3 text-[#38BDF8]" />
                    <span>Browser</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('swarms')
                      onOpenSwarms()
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 text-[10px] text-slate-200 hover:border-[#38BDF8]/45"
                  >
                    <span>🐝 Swarms</span>
                  </button>
                  {onOpenCopilot && (
                    <button
                      type="button"
                      onClick={onOpenCopilot}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2 py-1 text-[10px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Copilot</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('ai_brief')
                      onRunAiPrompt(`Generate an executive operational brief for workspace ${org}`, 'finance')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2 py-1 text-[10px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/22"
                  >
                    <span>✦ AI Brief</span>
                  </button>
                </div>
              </section>
            </div>

            {/* Clean 10-Headed Hydra Window Launcher Grid (quiet, organized, 1-click Pin to Adaptive Bar) */}
            <section className="rounded-2xl border border-[#1E2330] bg-[#0C0E14]/88 p-3 backdrop-blur-xl">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  OccupySaaS 10-Headed Hydra · Click to launch window
                </div>
                <button
                  type="button"
                  onClick={() => onOpenOccupyHead('suite')}
                  className="font-mono text-[10px] text-[#38BDF8] hover:underline"
                >
                  Open Full Suite →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {orderedHeads.map((tile) => {
                  const Icon = tile.icon
                  const count = headLiveMetric(tile.id)
                  const matchedDomain = domain !== 'all' && tile.domain === domain
                  const isPinned = pinnedSet.has(tile.id)
                  return (
                    <div
                      key={tile.id}
                      className={`group flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 transition ${
                        matchedDomain
                          ? 'border-[#38BDF8]/55 bg-[#38BDF8]/12'
                          : 'border-[#1E2330] bg-[#11141B]/75 hover:border-[#38BDF8]/45'
                      }`}
                    >
                      <button
                        type="button"
                        data-hydra-tile={tile.id}
                        onClick={() => launchHead(tile)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-[11px] font-medium text-[#E4E8F0]">{tile.name}</span>
                            {count ? (
                              <span className="rounded bg-[#38BDF8]/15 px-1 font-mono text-[9px] text-[#38BDF8]">
                                {count}
                              </span>
                            ) : null}
                          </div>
                          <div className="truncate font-mono text-[9px] text-slate-500">{tile.subtitle}</div>
                        </div>
                      </button>
                      {onTogglePinItem && (
                        <button
                          type="button"
                          onClick={() => onTogglePinItem(tile.id)}
                          title={isPinned ? `Unpin ${tile.name} from Adaptive Bar` : `Pin ${tile.name} to Adaptive Bar`}
                          className={`rounded p-1 transition ${
                            isPinned
                              ? 'text-[#38BDF8] opacity-100'
                              : 'text-slate-500 opacity-0 group-hover:opacity-100 hover:text-white'
                          }`}
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          </div>
        )}

        {/* Level 2 Drill-Down Modal for Morning Brief & Sovereign Roles */}
        {hudDrill && (
          <OsDrilldownModal
            open={true}
            title={hudDrill.kind === 'role' ? hudDrill.label : hudDrill.title}
            subtitle={
              hudDrill.kind === 'role'
                ? `${hudDrill.id} · ${hudDrill.plane}`
                : `${hudDrill.kind.toUpperCase()} · ${hudDrill.head}`
            }
            statusBadge={hudDrill.status}
            description={hudDrill.kind === 'role' ? hudDrill.detail : hudDrill.summary}
            metadata={
              hudDrill.kind === 'role'
                ? [
                    { label: 'Role ID', value: hudDrill.id, mono: true },
                    { label: 'Control Plane', value: hudDrill.plane, mono: true },
                    { label: 'Workspace', value: `w/${org}`, mono: true },
                  ]
                : [
                    { label: 'Card ID', value: hudDrill.id, mono: true },
                    { label: 'Hydra Head', value: hudDrill.head, mono: true },
                    { label: 'Workspace', value: `w/${org}`, mono: true },
                  ]
            }
            subItemsTitle="Operator Notes & Verification Steps"
            subItems={(hudSubNotes[`${hudDrill.kind}:${hudDrill.id}`] || []).map(
              (n, i) => ({
                id: String(i),
                title: n,
                badge: 'Note',
              }),
            )}
            addSubItemLabel="Add Note"
            onAddSubItem={() => {
              setHudNoteDraft('')
              setHudSmallAction({ mode: 'note', notes: [] })
            }}
            childWindowActions={
              hudDrill.kind === 'role'
                ? [
                    {
                      id: 'open_srv',
                      label: 'Open Server Manager',
                      onClick: () => {
                        setHudDrill(null)
                        onOpenBasicWindow('server_manager')
                      },
                    },
                    {
                      id: 'open_term',
                      label: 'Open >_ Shell',
                      onClick: () => {
                        setHudDrill(null)
                        onOpenBasicWindow('terminal')
                      },
                    },
                  ]
                : [
                    {
                      id: 'open_head',
                      label: `Open ${spawnForHeadName(hudDrill.head).title} Window`,
                      onClick: () => {
                        const target = spawnForHeadName(hudDrill.head)
                        setHudDrill(null)
                        if (onSpawnChildWindow) onSpawnChildWindow(target)
                        else if (target.basicId) onOpenBasicWindow(target.basicId)
                        else if (target.hydraTab) onOpenOccupyHead(target.hydraTab)
                      },
                    },
                  ]
            }
            hasNestedModal={Boolean(hudSmallAction)}
            onClose={() => setHudDrill(null)}
          >
            {hudDrill.kind === 't2' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleDecideT2(hudDrill.id, 'approve', hudDrill.approvalCardId)}
                  className="rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-bold text-[#03101E]"
                >
                  Approve Decision Card
                </button>
                <button
                  type="button"
                  onClick={() => void handleDecideT2(hudDrill.id, 'reject', hudDrill.approvalCardId)}
                  className="rounded-lg border border-[#1E2330] bg-[#11141B] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
                >
                  Reject
                </button>
              </div>
            )}
          </OsDrilldownModal>
        )}

        {/* Level 3 Small Action Modal inside HUD Drill-Down */}
        {hudSmallAction && hudDrill && (
          <OsSmallActionModal
            open={true}
            title="Add Verification Note"
            subtitle={hudDrill.kind === 'role' ? hudDrill.label : hudDrill.title}
            onClose={() => setHudSmallAction(null)}
          >
            <div className="space-y-3">
              <textarea
                rows={3}
                value={hudNoteDraft}
                onChange={(e) => setHudNoteDraft(e.target.value)}
                placeholder="Enter verification note or handoff instruction…"
                className="w-full rounded-lg border border-[#1E2330] bg-[#07080B] p-2.5 text-xs text-[#E4E8F0] outline-none focus:border-[#38BDF8]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setHudSmallAction(null)}
                  className="rounded-lg border border-[#1E2330] bg-[#11141B] px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = hudNoteDraft.trim()
                    if (!txt) return
                    const key = `${hudDrill.kind}:${hudDrill.id}`
                    setHudSubNotes((prev) => ({ ...prev, [key]: [...(prev[key] || []), txt] }))
                    setHudSmallAction(null)
                  }}
                  className="rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-bold text-[#03101E]"
                >
                  Save Note
                </button>
              </div>
            </div>
          </OsSmallActionModal>
        )}
      </div>
    </div>
  )
}
