'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

export type DomainTabId = (typeof DOMAIN_TABS)[number]['id']

const DOMAIN_LABEL_MAP: Record<Exclude<DomainTabId, 'all'>, string> = {
  autopilot: 'Autopilot',
  revenue: 'Revenue',
  ops: 'Ops & IT',
  people: 'People',
  security: 'Security',
  deploy: 'Deploy',
  finance: 'Finance',
  knowledge: 'Knowledge',
}

const SOVEREIGN_ROLES_CANONICAL = [
  { id: 'ai-governance', label: 'AI Governance', detail: 'Plane-2 policy · $0 sovereign route', plane: 'Plane 2' },
  { id: 'secure-networking', label: 'Secure Networking', detail: 'AitherMesh mTLS · fail-closed egress', plane: 'Plane 1' },
  { id: 'secure-storage', label: 'Secure Storage', detail: 'Strata tenant isolation · SHA-256', plane: 'Plane 3' },
  { id: 'secure-secrets', label: 'Secure Secrets', detail: 'AitherSecrets vault · zero-copy', plane: 'Plane 2' },
] as const

export interface HydraHeadTile {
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

export function groupHydraHeadsByDomain(
  heads: readonly HydraHeadTile[],
  domain: DomainTabId,
): { matched: readonly HydraHeadTile[]; others: readonly HydraHeadTile[] } {
  if (domain === 'all') {
    return { matched: heads, others: [] }
  }
  return {
    matched: heads.filter((h) => h.domain === domain),
    others: heads.filter((h) => h.domain !== domain),
  }
}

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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75'

const BENTO_TRANSITION =
  'transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none'

const GLASS_CARD_STYLE = {
  background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 92%, transparent)',
  borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 20px 56px rgba(0, 0, 0, 0.52)',
  contain: 'layout paint',
} as const

function UprizeBentoCommandCenterImpl({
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
  const moreMenuRef = useRef<HTMLDivElement | null>(null)

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds])
  const operatorLabel = userLabel || `operator@${org}`
  const primaryAppLabel = activeWindowTitle || 'Work · UprizeOS'

  // Close the "More" domain dropdown on Escape or outside click
  useEffect(() => {
    if (!moreOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [moreOpen])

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

  const { matched: matchedHeads, others: otherHeads } = useMemo(
    () => groupHydraHeadsByDomain(HYDRA_10_HEADS, domain),
    [domain],
  )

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

  const saveVerificationNote = () => {
    if (!hudDrill) return
    const txt = hudNoteDraft.trim()
    if (!txt) return
    const key = `${hudDrill.kind}:${hudDrill.id}`
    setHudSubNotes((prev) => ({ ...prev, [key]: [...(prev[key] || []), txt] }))
    setHudSmallAction(null)
  }

  const renderHeadTile = (tile: HydraHeadTile, highlighted: boolean, dimmed = false) => {
    const Icon = tile.icon
    const count = headLiveMetric(tile.id)
    const isPinned = pinnedSet.has(tile.id)
    return (
      <div
        key={tile.id}
        className={`group flex items-center justify-between gap-1 rounded-[12px] border px-2.5 py-2 ${BENTO_TRANSITION} hover:-translate-y-[1px] ${
          highlighted
            ? 'border-[#38bdf8]/50 bg-[#38bdf8]/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]'
            : dimmed
              ? 'border-white/[0.06] bg-white/[0.02] opacity-75 hover:border-white/[0.16] hover:bg-white/[0.05] hover:opacity-100'
              : 'border-white/[0.08] bg-white/[0.025] hover:border-white/[0.18] hover:bg-white/[0.055]'
        }`}
      >
        <button
          type="button"
          data-hydra-tile={tile.id}
          onClick={() => launchHead(tile)}
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-[6px] text-left ${FOCUS_RING}`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border border-white/[0.08] bg-white/[0.03]">
            <Icon className="h-3.5 w-3.5 text-[#38bdf8]" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="truncate text-[11px] font-medium text-[#f1f5f9]">{tile.name}</span>
              {count ? (
                <span className="rounded-[6px] bg-[#38bdf8]/16 px-1 font-mono text-[9px] tabular-nums text-[#38bdf8]">
                  {count}
                </span>
              ) : null}
            </div>
            <div className="truncate font-mono text-[9px] text-[#7b8ba1]">{tile.subtitle}</div>
          </div>
        </button>
        {onTogglePinItem && (
          <button
            type="button"
            onClick={() => onTogglePinItem(tile.id)}
            aria-label={isPinned ? `Unpin ${tile.name} from Adaptive Bar` : `Pin ${tile.name} to Adaptive Bar`}
            aria-pressed={isPinned}
            title={isPinned ? `Unpin ${tile.name} from Adaptive Bar` : `Pin ${tile.name} to Adaptive Bar`}
            className={`rounded-[6px] p-1 ${BENTO_TRANSITION} ${FOCUS_RING} ${
              isPinned
                ? 'text-[#38bdf8] opacity-100'
                : 'text-[#7b8ba1] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:bg-white/[0.08] hover:text-[#f1f5f9]'
            }`}
          >
            <Pin className="h-3 w-3" />
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      data-uprize-bento-command="true"
      data-uprize-os-desktop="true"
      className="pointer-events-none flex h-full w-full flex-col justify-between overflow-hidden bg-transparent text-[#f1f5f9]"
    >
      {/* Clean Top OS Bar: User + Workspace + Primary Active App + Quiet Navigation */}
      <div
        data-uprize-user-topbar="true"
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 92%, transparent)',
          borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
        }}
        className="pointer-events-auto flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5 backdrop-blur-md"
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" />
            <span className="max-w-[115px] truncate text-slate-200">{operatorLabel}</span>
            <span className="text-[#7b8ba1]">·</span>
            <span className="text-[#38bdf8]">w/{org}</span>
          </div>
          <span
            data-uprize-primary-app="true"
            className="max-w-[180px] shrink-0 truncate whitespace-nowrap rounded-[8px] border border-[#38bdf8]/35 bg-[#38bdf8]/12 px-2 py-0.5 text-[11px] font-semibold text-[#f1f5f9]"
          >
            {primaryAppLabel}
          </span>
          <div
            role="tablist"
            aria-label="Business domains"
            className="hidden min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex"
          >
            {PRIMARY_DOMAIN_TABS.map((t) => {
              const active = domain === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setDomain(t.id)
                    setMoreOpen(false)
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-[8px] border px-2 py-0.5 text-[11px] font-medium ${BENTO_TRANSITION} ${FOCUS_RING} ${
                    active
                      ? 'border-[#38bdf8]/50 bg-[#38bdf8]/16 text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]'
                      : 'border-transparent text-[#94a3b8] hover:border-white/[0.09] hover:bg-white/[0.05] hover:text-[#f1f5f9]'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
            <div ref={moreMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border px-2 py-0.5 text-[11px] font-medium ${BENTO_TRANSITION} ${FOCUS_RING} ${
                  SECONDARY_DOMAIN_TABS.some((s) => s.id === domain)
                    ? 'border-[#38bdf8]/50 bg-[#38bdf8]/16 text-[#f1f5f9]'
                    : 'border-transparent text-[#94a3b8] hover:border-white/[0.09] hover:bg-white/[0.05] hover:text-[#f1f5f9]'
                }`}
              >
                <span>{SECONDARY_DOMAIN_TABS.find((s) => s.id === domain)?.label || 'More'}</span>
                <ChevronDown
                  className={`h-3 w-3 opacity-80 transition-transform duration-[180ms] motion-reduce:transition-none ${
                    moreOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {moreOpen && (
                <div
                  role="menu"
                  aria-label="More business domains"
                  style={GLASS_CARD_STYLE}
                  className="absolute left-0 top-full z-40 mt-1.5 w-36 rounded-[12px] border p-1 backdrop-blur-md"
                >
                  {SECONDARY_DOMAIN_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={domain === t.id}
                      onClick={() => {
                        setDomain(t.id)
                        setMoreOpen(false)
                      }}
                      className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[11px] font-medium ${BENTO_TRANSITION} ${FOCUS_RING} ${
                        domain === t.id
                          ? 'bg-[#38bdf8]/18 text-[#38bdf8]'
                          : 'text-slate-200 hover:bg-white/[0.06] hover:text-[#f1f5f9]'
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
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-[#38bdf8]/35 bg-[#38bdf8]/10 px-2 py-1 font-mono text-[10px] font-semibold text-[#38bdf8] ${BENTO_TRANSITION} hover:bg-[#38bdf8]/20 ${FOCUS_RING}`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Adaptive (Off)</span>
            </button>
          )}
          <button
            type="button"
            data-hydra-apps-toggle="true"
            onClick={onOpenHydraDrawer}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
          >
            <span>☰ Apps</span>
            <span className="rounded-[6px] bg-[#38bdf8]/18 px-1 font-mono text-[9px] font-semibold tabular-nums text-[#38bdf8]">
              10
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('server_manager')
              onOpenBasicWindow('server_manager')
            }}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[10.5px] font-medium text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
          >
            <Server className="h-3 w-3 text-[#38bdf8]" />
            <span className="hidden sm:inline">Server</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTrackAdaptive?.('terminal')
              onOpenBasicWindow('terminal')
            }}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-1 font-mono text-[10px] text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
          >
            <Terminal className="h-3 w-3 text-[#38bdf8]" />
            <span className="hidden sm:inline">Shell</span>
          </button>
        </div>
      </div>

      {/* Middle Open Desktop Canvas (pb-16 clears the Unified Adaptive Action Bar below) */}
      <div className="relative flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-3 py-3 pb-16 sm:px-5 sm:py-4 sm:pb-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.16) 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />

        {!hasActiveWindow && (
          <div className="pointer-events-auto relative z-10 w-full max-w-4xl space-y-3">
            {statusNote && (
              <div
                role="status"
                style={GLASS_CARD_STYLE}
                className="flex items-center justify-between gap-2 rounded-[12px] border px-3 py-1.5 font-mono text-[11px] text-[#38bdf8] backdrop-blur-md"
              >
                <span>{statusNote}</span>
                <button
                  type="button"
                  aria-label="Dismiss status message"
                  onClick={() => setStatusNote(null)}
                  className={`rounded-[6px] p-0.5 text-[#94a3b8] hover:bg-white/[0.08] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Calm High-Signal HUD Row: Morning Brief + Sovereign Stack */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <section
                style={GLASS_CARD_STYLE}
                className="flex flex-col justify-between rounded-[16px] border p-3.5 backdrop-blur-md lg:col-span-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#38bdf8]/35 bg-[#38bdf8]/12 text-[#38bdf8]">
                        <Bot className="h-4 w-4" strokeWidth={1.6} />
                      </span>
                      <div>
                        <h2 className="text-xs font-semibold tracking-[-0.015em] text-[#f1f5f9]">
                          Autonomous Ops · Morning Brief
                        </h2>
                        <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#94a3b8]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              bundle?.live ? 'bg-[#34d399]' : loading ? 'bg-[#f5a642]' : 'bg-[#38bdf8]'
                            }`}
                          />
                          <span>
                            Click any item to drill deep · {bundle?.live ? 'Live Workspace' : loading ? 'Syncing…' : 'OS Ready'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tabular-nums text-slate-200">
                        {pendingT1.length} T1 · {pendingT2.length} T2
                      </span>
                      {pendingT1.length > 0 && (
                        <button
                          type="button"
                          disabled={busyKey === 't1_all'}
                          onClick={() => void handleApproveAllT1()}
                          className={`rounded-[8px] bg-[#38bdf8] px-2.5 py-1 text-[10px] font-bold text-[#03101e] ${BENTO_TRANSITION} hover:bg-sky-300 active:scale-[0.97] disabled:opacity-50 ${FOCUS_RING}`}
                        >
                          Approve T1
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void refreshLiveState()}
                        aria-label="Refresh live brief"
                        title="Refresh live brief"
                        className={`rounded-[8px] border border-white/[0.09] bg-white/[0.03] p-1 text-[#94a3b8] ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                      >
                        <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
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
                        className={`rounded-[8px] border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-1 text-[10px] font-semibold text-[#38bdf8] ${BENTO_TRANSITION} hover:bg-[#38bdf8]/22 ${FOCUS_RING}`}
                      >
                        Open Window →
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-[12px] border border-white/[0.07] bg-white/[0.025] p-2.5">
                      <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-[#94a3b8]">
                        <span>T1 / T2 Queue</span>
                        <span className="tabular-nums text-[#38bdf8]">
                          {pendingT1.length + pendingT2.length === 0 ? 'Clear' : `${pendingT1.length + pendingT2.length} Open`}
                        </span>
                      </div>
                      {pendingT2.length === 0 && pendingT1.length === 0 ? (
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-[#94a3b8]">
                          <span>0 pending in w/{org}.</span>
                          <button
                            type="button"
                            disabled={busyKey === 'seed_ops'}
                            onClick={() => void handleSeedDemoOps()}
                            className={`shrink-0 rounded-[6px] border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#38bdf8] ${BENTO_TRANSITION} hover:bg-[#38bdf8]/22 ${FOCUS_RING}`}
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
                                className="rounded-[8px] border border-[#f5a642]/35 bg-[#f5a642]/[0.06] p-2"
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
                                  className={`block w-full truncate rounded-[6px] text-left text-[10.5px] font-semibold text-[#f1f5f9] hover:text-[#38bdf8] ${FOCUS_RING}`}
                                >
                                  {c.title}
                                </button>
                                <div className="mt-1.5 flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busyKey === `t2:${c.id}`}
                                    onClick={() => void handleDecideT2(c.id, 'approve', cardRef)}
                                    className={`inline-flex items-center gap-1 rounded-[6px] bg-[#38bdf8] px-2 py-0.5 text-[9.5px] font-bold text-[#03101e] ${BENTO_TRANSITION} hover:bg-sky-300 ${FOCUS_RING}`}
                                  >
                                    <Check className="h-2.5 w-2.5" />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `t2:${c.id}`}
                                    onClick={() => void handleDecideT2(c.id, 'reject', cardRef)}
                                    className={`rounded-[6px] border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 text-[9.5px] text-slate-200 ${BENTO_TRANSITION} hover:bg-white/[0.08] ${FOCUS_RING}`}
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
                              className={`flex w-full items-center justify-between gap-2 rounded-[8px] border border-white/[0.07] bg-white/[0.025] px-2 py-1 text-left text-[10.5px] ${BENTO_TRANSITION} hover:border-[#38bdf8]/40 hover:bg-white/[0.05] ${FOCUS_RING}`}
                            >
                              <span className="truncate text-slate-200">{c.title}</span>
                              <span className="shrink-0 font-mono text-[9px] text-[#38bdf8]">T1</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-[12px] border border-white/[0.07] bg-white/[0.025] p-2.5">
                      <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-[#94a3b8]">
                        <span>T0 Autonomous Receipts</span>
                        <span className="tabular-nums">{recentT0.length}</span>
                      </div>
                      {recentT0.length === 0 ? (
                        <div className="mt-1.5 text-[10.5px] text-[#94a3b8]">
                          Reversible SHA-256 receipts appear as apps run.
                        </div>
                      ) : (
                        <div className="mt-1.5 space-y-1">
                          {recentT0.slice(0, 2).map((r) => {
                            const rid = r.receipt_id || r.id
                            return (
                              <div
                                key={r.id}
                                className="flex items-center justify-between gap-1.5 rounded-[8px] border border-white/[0.07] bg-white/[0.025] px-2 py-1 text-[10px]"
                              >
                                <span className="truncate font-mono text-slate-200">{r.summary || r.action}</span>
                                {r.reversible && !r.rolled_back && (
                                  <button
                                    type="button"
                                    onClick={() => void handleRollback(rid)}
                                    className={`inline-flex shrink-0 items-center gap-0.5 rounded-[6px] px-1 text-[9px] text-[#94a3b8] hover:text-[#38bdf8] ${FOCUS_RING}`}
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

              <section
                style={GLASS_CARD_STYLE}
                className="flex flex-col justify-between rounded-[16px] border p-3.5 backdrop-blur-md lg:col-span-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#34d399]/35 bg-[#34d399]/12 text-[#34d399]">
                        <ShieldCheck className="h-4 w-4" strokeWidth={1.6} />
                      </span>
                      <div>
                        <h2 className="text-xs font-semibold tracking-[-0.015em] text-[#f1f5f9]">
                          Sovereign Roles · OS Host
                        </h2>
                        <p className="font-mono text-[10px] text-[#94a3b8]">
                          Plane 1–3 Isolation · Click to drill
                        </p>
                      </div>
                    </div>
                    <Lock className="h-3.5 w-3.5 text-[#38bdf8]" />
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
                        className={`rounded-[12px] border border-white/[0.08] bg-white/[0.025] px-2.5 py-1.5 text-left ${BENTO_TRANSITION} hover:-translate-y-[1px] hover:border-white/[0.18] hover:bg-white/[0.06] ${FOCUS_RING}`}
                      >
                        <div className="truncate text-[10.5px] font-semibold text-[#f1f5f9]">
                          {role.label}
                        </div>
                        <div className="font-mono text-[9px] text-[#34d399]">{role.status}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-white/[0.07] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('terminal')
                      onOpenBasicWindow('terminal')
                    }}
                    className={`inline-flex items-center gap-1 rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-1 font-mono text-[10px] text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                  >
                    <Terminal className="h-3 w-3 text-[#38bdf8]" />
                    <span>Terminal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('files')
                      onOpenBasicWindow('files')
                    }}
                    className={`inline-flex items-center gap-1 rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[10px] text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                  >
                    <FolderOpen className="h-3 w-3 text-[#38bdf8]" />
                    <span>Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBasicWindow('browser')}
                    className={`inline-flex items-center gap-1 rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[10px] text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                  >
                    <Globe2 className="h-3 w-3 text-[#38bdf8]" />
                    <span>Browser</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAdaptive?.('swarms')
                      onOpenSwarms()
                    }}
                    className={`inline-flex items-center gap-1 rounded-[8px] border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[10px] text-slate-200 ${BENTO_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                  >
                    <Layers className="h-3 w-3 text-[#a78bfa]" />
                    <span>Swarms</span>
                  </button>
                  {onOpenCopilot && (
                    <button
                      type="button"
                      onClick={onOpenCopilot}
                      className={`inline-flex items-center gap-1 rounded-[8px] border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-1 text-[10px] font-semibold text-[#38bdf8] ${BENTO_TRANSITION} hover:bg-[#38bdf8]/22 ${FOCUS_RING}`}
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
                    className={`inline-flex items-center gap-1 rounded-[8px] border border-[#34d399]/40 bg-[#34d399]/12 px-2 py-1 text-[10px] font-semibold text-[#34d399] ${BENTO_TRANSITION} hover:bg-[#34d399]/22 ${FOCUS_RING}`}
                  >
                    <span>✦ AI Brief</span>
                  </button>
                </div>
              </section>
            </div>

            {/* Clean 10-Headed Hydra Window Launcher Grid with Domain Grouping */}
            <section
              style={GLASS_CARD_STYLE}
              className="rounded-[16px] border p-3.5 backdrop-blur-md"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#94a3b8]">
                  <span>
                    {domain === 'all'
                      ? 'OccupySaaS 10-Headed Hydra · Click to launch window'
                      : `${DOMAIN_LABEL_MAP[domain]} Focus`}
                  </span>
                  {domain !== 'all' && (
                    <span className="rounded-full border border-[#38bdf8]/35 bg-[#38bdf8]/12 px-2 py-px text-[9px] tabular-nums text-[#38bdf8]">
                      {matchedHeads.length} {matchedHeads.length === 1 ? 'head' : 'heads'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenOccupyHead('suite')}
                  className={`rounded-[6px] px-1.5 py-0.5 font-mono text-[10px] text-[#38bdf8] hover:bg-[#38bdf8]/12 ${FOCUS_RING}`}
                >
                  Open Full Suite →
                </button>
              </div>

              <div
                data-bento-group="primary"
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-5"
              >
                {matchedHeads.map((tile) => renderHeadTile(tile, domain !== 'all', false))}
              </div>

              {otherHeads.length > 0 && (
                <div data-bento-group="other" className="mt-3 border-t border-white/[0.07] pt-2.5">
                  <div className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7b8ba1]">
                    Other Workspace Heads
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {otherHeads.map((tile) => renderHeadTile(tile, false, true))}
                  </div>
                </div>
              )}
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
                  className={`rounded-[8px] bg-[#38bdf8] px-3 py-1.5 text-xs font-bold text-[#03101e] ${BENTO_TRANSITION} hover:bg-sky-300 ${FOCUS_RING}`}
                >
                  Approve Decision Card
                </button>
                <button
                  type="button"
                  onClick={() => void handleDecideT2(hudDrill.id, 'reject', hudDrill.approvalCardId)}
                  className={`rounded-[8px] border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 ${BENTO_TRANSITION} hover:bg-white/[0.08] ${FOCUS_RING}`}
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
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault()
                    saveVerificationNote()
                  }
                }}
                placeholder="Enter verification note or handoff instruction… (Ctrl+Enter to save)"
                className={`w-full rounded-[8px] border border-white/[0.10] bg-[#07080b] p-2.5 text-xs text-[#f1f5f9] placeholder:text-[#7b8ba1] focus:border-[#38bdf8]/55 ${FOCUS_RING}`}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setHudSmallAction(null)}
                  className={`rounded-[8px] border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 hover:bg-white/[0.08] ${FOCUS_RING}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveVerificationNote}
                  className={`rounded-[8px] bg-[#38bdf8] px-3 py-1.5 text-xs font-bold text-[#03101e] hover:bg-sky-300 ${FOCUS_RING}`}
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

export const UprizeBentoCommandCenter = memo(UprizeBentoCommandCenterImpl)
UprizeBentoCommandCenter.displayName = 'UprizeBentoCommandCenter'

export default UprizeBentoCommandCenter
