'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Bot,
  Check,
  ChevronDown,
  Cpu,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  PenTool,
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
  type HydraOpsBriefResponse,
} from './platform-bridge'

const PRIMARY_DOMAIN_TABS = [
  { id: 'all', label: 'Command Center' },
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

const HYDRA_10_HEADS: readonly HydraHeadTile[] = [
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

export interface UprizeBentoCommandCenterProps {
  org: string
  isEmbedded?: boolean
  onOpenBasicWindow: (id: BasicWindowId, url?: string) => void
  onOpenOccupyHead: (tab: OccupySaasTab) => void
  onOpenA2aStudio: (tab: A2aStudioTab) => void
  onOpenHydraDrawer: () => void
  onOpenSwarms: () => void
  onRunAiPrompt: (prompt: string, verb?: string) => void
}

export function UprizeBentoCommandCenter({
  org,
  isEmbedded = false,
  onOpenBasicWindow,
  onOpenOccupyHead,
  onOpenA2aStudio,
  onOpenHydraDrawer,
  onOpenSwarms,
  onRunAiPrompt,
}: UprizeBentoCommandCenterProps) {
  const [domain, setDomain] = useState<DomainTabId>('all')
  const [moreOpen, setMoreOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [bundle, setBundle] = useState<OpenawHydraBundle | null>(null)
  const [brief, setBrief] = useState<HydraOpsBriefResponse>({
    ok: false,
    org,
    t0_receipts: [],
    t1_brief_cards: [],
    t2_decision_cards: [],
  })
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState<string | null>(null)

  const refreshLiveState = useCallback(async () => {
    setLoading(true)
    try {
      const [cloudRes, bridgeRes] = await Promise.allSettled([
        fetchOpenawHydraBundle(org),
        isPlatformBridgeAvailable() ? getHydraOpsBrief(org) : Promise.resolve(null),
      ])
      const cloud = cloudRes.status === 'fulfilled' ? cloudRes.value : null
      if (cloud) setBundle(cloud)
      if (cloud?.brief) {
        setBrief(cloud.brief)
      } else if (bridgeRes.status === 'fulfilled' && bridgeRes.value?.ok && bridgeRes.value.data) {
        setBrief(bridgeRes.value.data)
      } else {
        setBrief({ ok: Boolean(cloud?.live), org, t0_receipts: [], t1_brief_cards: [], t2_decision_cards: [] })
      }
    } finally {
      setLoading(false)
    }
  }, [org])

  useEffect(() => {
    void refreshLiveState()
  }, [refreshLiveState])

  const pendingT1 = useMemo(
    () => (brief.t1_brief_cards || []).filter((c) => c.status === 'pending'),
    [brief.t1_brief_cards],
  )
  const pendingT2 = useMemo(
    () => (brief.t2_decision_cards || []).filter((c) => c.status === 'pending'),
    [brief.t2_decision_cards],
  )
  const recentT0 = useMemo(() => (brief.t0_receipts || []).slice(0, 4), [brief.t0_receipts])

  const handleApproveAllT1 = async () => {
    if (pendingT1.length === 0 || busyKey) return
    const ids = pendingT1.map((c) => c.id)
    setBusyKey('t1_all')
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
        setStatusNote('Workspace T1 approve returned offline — connect OpenAW or :47940.')
      }
    } finally {
      setBusyKey(null)
    }
  }

  const handleDecideT2 = async (cardId: string, decision: 'approve' | 'reject', approvalCardId: string) => {
    if (busyKey) return
    setBusyKey(`t2:${cardId}`)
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
        setStatusNote('T2 decision endpoint unreachable.')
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
        setStatusNote('Receipt rollback endpoint unreachable.')
      }
    } finally {
      setBusyKey(null)
    }
  }

  const headLiveMetric = (headId: string): string => {
    if (!bundle?.live) return 'Ready'
    switch (headId) {
      case 'salescompel':
        return bundle.deals ? `${bundle.deals.length} deals` : 'Ready'
      case 'servidora':
        return bundle.incidents ? `${bundle.incidents.length} tickets` : 'Ready'
      case 'gidora':
        return bundle.issues ? `${bundle.issues.length} issues` : 'Ready'
      case 'sophidora':
        return bundle.pages ? `${bundle.pages.length} docs` : 'Ready'
      case 'whisperwell':
        return bundle.streams ? `${bundle.streams.length} streams` : 'Ready'
      case 'serenehr':
        return bundle.employees ? `${bundle.employees.length} staff` : 'Ready'
      default:
        return 'Live'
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

  return (
    <div
      data-uprize-bento-command="true"
      className={`pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-[#07080B] text-[#E4E8F0] ${
        isEmbedded ? '' : 'pt-1'
      }`}
    >
      {/* Top Domain & Action Bar (zero clipped labels, zero horizontal scrollbar track) */}
      <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1E2330] bg-[#0C0E14]/95 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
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
                className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-[#38BDF8]/55 bg-[#38BDF8]/16 text-white'
                    : 'border-transparent bg-transparent text-slate-400 hover:border-[#1E2330] hover:bg-[#11141B] hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            )
          })}

          {/* Inline secondary tabs on wide desktop */}
          <div className="hidden items-center gap-1 xl:flex">
            {SECONDARY_DOMAIN_TABS.map((t) => {
              const active = domain === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDomain(t.id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-[#38BDF8]/55 bg-[#38BDF8]/16 text-white'
                      : 'border-transparent bg-transparent text-slate-400 hover:border-[#1E2330] hover:bg-[#11141B] hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
          </div>

          {/* Crisp More dropdown below xl so nothing clips ("Knowle") and no scrollbar ever appears */}
          <div className="relative xl:hidden">
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                SECONDARY_DOMAIN_TABS.some((s) => s.id === domain)
                  ? 'border-[#38BDF8]/55 bg-[#38BDF8]/16 text-white'
                  : 'border-[#1E2330] bg-[#11141B] text-slate-300 hover:border-[#38BDF8]/45 hover:text-white'
              }`}
            >
              <span>
                {SECONDARY_DOMAIN_TABS.find((s) => s.id === domain)?.label || 'More'}
              </span>
              <ChevronDown className="h-3 w-3" />
            </button>
            {moreOpen && (
              <div className="absolute left-0 top-full z-30 mt-1.5 w-40 rounded-xl border border-[#1E2330] bg-[#0C0E14] p-1 shadow-2xl">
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

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-hydra-apps-toggle="true"
            onClick={onOpenHydraDrawer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
          >
            <span>☰ Hydra Apps</span>
            <span className="rounded bg-[#38BDF8]/18 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#38BDF8]">
              10
            </span>
          </button>
          <button
            type="button"
            onClick={() => onOpenBasicWindow('server_manager')}
            className="hidden items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white sm:inline-flex"
          >
            <Server className="h-3 w-3 text-[#38BDF8]" />
            <span>Server</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenBasicWindow('terminal')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1 font-mono text-[11px] text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
          >
            <Terminal className="h-3 w-3 text-[#38BDF8]" />
            <span>&gt;_ Shell</span>
          </button>
        </div>
      </div>

      {/* Scrollable Obsidian Bento Workspace */}
      <div className={`flex-1 space-y-3.5 overflow-y-auto p-3 sm:p-4 ${isEmbedded ? 'pb-4' : 'pb-16'}`}>
        {statusNote && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/30 bg-[#0C0E14] px-3 py-1.5 font-mono text-[11px] text-[#38BDF8]">
            <span>{statusNote}</span>
            <button type="button" onClick={() => setStatusNote(null)} className="text-slate-400 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Primary Bento Row (~65% Autonomous Ops Morning Brief + ~35% Sovereign Stack & Roles) */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Card 1: Autonomous Ops Morning Brief */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#1E2330] bg-[#0C0E14] p-4 lg:col-span-8">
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
                      w/{org} · {bundle?.live ? 'Live D1 Workspace' : loading ? 'Syncing workspace…' : 'Ready'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="rounded-full border border-[#1E2330] bg-[#11141B] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {pendingT1.length} T1 · {pendingT2.length} T2 pending
                  </span>
                  {pendingT1.length > 0 && (
                    <button
                      type="button"
                      disabled={busyKey === 't1_all'}
                      onClick={() => void handleApproveAllT1()}
                      className="rounded-lg bg-[#38BDF8] px-2.5 py-1 text-[10.5px] font-bold text-[#03101E] transition hover:brightness-110 disabled:opacity-50"
                    >
                      {busyKey === 't1_all' ? 'Approving…' : 'Approve All T1'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void refreshLiveState()}
                    title="Refresh live brief"
                    className="rounded-lg border border-[#1E2330] bg-[#11141B] p-1.5 text-slate-300 transition hover:border-[#38BDF8]/45 hover:text-white"
                  >
                    <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenA2aStudio('hydra')}
                    className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2.5 py-1 text-[10.5px] font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/22"
                  >
                    Full Studio →
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {/* T1 Batch + T2 Fail-Closed Decisions */}
                <div className="space-y-2 rounded-xl border border-[#1E2330] bg-[#11141B]/75 p-3">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    <span>T1 Batch &amp; T2 Decision Cards</span>
                    <span className="text-[#38BDF8]">
                      {pendingT1.length + pendingT2.length === 0 ? 'All clear' : `${pendingT1.length + pendingT2.length} open`}
                    </span>
                  </div>

                  {pendingT2.length === 0 && pendingT1.length === 0 ? (
                    <div className="rounded-lg border border-[#1E2330] bg-[#0C0E14] px-3 py-2.5 text-[11px] text-slate-400">
                      0 pending approvals in <span className="font-mono text-slate-200">w/{org}</span> — Autonomous Ops ready.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {pendingT2.slice(0, 2).map((c) => {
                        const cardRef = c.approval_card_id || c.id
                        return (
                          <div key={c.id} className="rounded-lg border border-amber-400/30 bg-[#0C0E14] p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[11px] font-semibold text-white">{c.title}</span>
                              <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-200">
                                T2
                              </span>
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">{c.risk_reason}</div>
                            <div className="mt-2 flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyKey === `t2:${c.id}`}
                                onClick={() => void handleDecideT2(c.id, 'approve', cardRef)}
                                className="inline-flex items-center gap-1 rounded bg-[#38BDF8] px-2 py-0.5 text-[10px] font-bold text-[#03101E] hover:brightness-110"
                              >
                                <Check className="h-2.5 w-2.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `t2:${c.id}`}
                                onClick={() => void handleDecideT2(c.id, 'reject', cardRef)}
                                className="rounded border border-[#1E2330] bg-[#11141B] px-2 py-0.5 text-[10px] text-slate-300 hover:border-rose-400/45 hover:text-rose-200"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        )
                      })}
                      {pendingT1.slice(0, 2).map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#0C0E14] px-2.5 py-2">
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-medium text-slate-100">{c.title}</div>
                            <div className="truncate font-mono text-[9.5px] text-slate-400">{c.hydra_head}</div>
                          </div>
                          <span className="shrink-0 rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#38BDF8]">
                            T1
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* T0 Silent Autonomous Receipts */}
                <div className="space-y-2 rounded-xl border border-[#1E2330] bg-[#11141B]/75 p-3">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    <span>T0 Autonomous Receipts</span>
                    <span>awseal SHA-256</span>
                  </div>

                  {recentT0.length === 0 ? (
                    <div className="rounded-lg border border-[#1E2330] bg-[#0C0E14] px-3 py-2.5 text-[11px] text-slate-400">
                      0 overnight T0 receipts logged yet. Open <span className="text-slate-200">Full Studio</span> to trigger a playbook.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {recentT0.map((r) => {
                        const rid = r.receipt_id || r.id
                        return (
                          <div key={rid} className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#0C0E14] px-2.5 py-2">
                            <div className="min-w-0">
                              <div className="truncate text-[11px] font-medium text-slate-100">{r.summary || r.action}</div>
                              <div className="truncate font-mono text-[9.5px] text-slate-500">
                                {r.sha256 ? `sha256:${r.sha256.slice(0, 12)}` : r.hydra_head || 'receipt'}
                              </div>
                            </div>
                            {r.reversible && !r.rolled_back && (
                              <button
                                type="button"
                                disabled={busyKey === `rb:${rid}`}
                                onClick={() => void handleRollback(rid)}
                                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#1E2330] bg-[#11141B] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300 hover:border-[#38BDF8]/45 hover:text-white"
                              >
                                <RotateCcw className="h-2.5 w-2.5" />
                                <span>Rollback</span>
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

          {/* Card 2: Sovereign Stack & Roles */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#1E2330] bg-[#0C0E14] p-4 lg:col-span-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-xs font-bold tracking-wide text-white">Sovereign Stack &amp; Roles</h2>
                    <p className="font-mono text-[10px] text-slate-400">4 Foundation Roles · Plane 2 Isolated</p>
                  </div>
                </div>
                <Lock className="h-3.5 w-3.5 text-[#38BDF8]" />
              </div>

              <div className="mt-3 space-y-1.5">
                {rolesList.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => onOpenBasicWindow('server_manager')}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#1E2330] bg-[#11141B]/75 px-3 py-2 text-left transition hover:border-[#38BDF8]/45"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold text-white">{role.label}</div>
                      <div className="truncate font-mono text-[9.5px] text-slate-400">{role.detail}</div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#38BDF8]">
                      {role.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#1E2330] pt-3">
              <button
                type="button"
                onClick={() => onOpenBasicWindow('server_manager')}
                className="flex-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
              >
                ▣ Server Manager
              </button>
              <button
                type="button"
                onClick={onOpenSwarms}
                className="flex-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-200 transition hover:border-[#38BDF8]/45 hover:text-white"
              >
                🐝 Swarms
              </button>
              <button
                type="button"
                onClick={() => onRunAiPrompt(`Generate an executive brief for workspace ${org} across all 10 OccupySaaS heads`, 'finance')}
                className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/22"
              >
                ✦ AI Brief
              </button>
            </div>
          </section>
        </div>

        {/* Full-Width 10-Headed OccupySaaS Hydra Live Engine Grid (5x2 desktop, 2x5 embedded narrow, 0px overlap) */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
              10-Headed OccupySaaS Hydra · Live Business Engines
            </h3>
            <button
              type="button"
              onClick={() => onOpenOccupyHead('suite')}
              className="font-mono text-[10.5px] text-[#38BDF8] hover:underline"
            >
              Open Full Suite →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {orderedHeads.map((head) => {
              const Icon = head.icon
              const highlighted = domain !== 'all' && head.domain === domain
              return (
                <button
                  key={head.id}
                  type="button"
                  data-hydra-tile={head.id}
                  onClick={() => {
                    if (head.action.kind === 'basic') onOpenBasicWindow(head.action.id)
                    else onOpenOccupyHead(head.action.tab)
                  }}
                  className={`group flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                    highlighted
                      ? 'border-[#38BDF8]/65 bg-[#11141B] shadow-[0_0_20px_rgba(56,189,248,0.10)]'
                      : 'border-[#1E2330] bg-[#0C0E14] hover:border-[#38BDF8]/45 hover:bg-[#11141B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#1E2330] bg-[#11141B] text-[#38BDF8] group-hover:border-[#38BDF8]/45">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="rounded-full border border-[#1E2330] bg-[#11141B] px-2 py-0.5 font-mono text-[9.5px] text-slate-300">
                      {headLiveMetric(head.id)}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <div className="truncate text-xs font-semibold text-white">{head.name}</div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">{head.subtitle}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}

