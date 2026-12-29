'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AITHER TWO-TIER BRAIN & LOCAL INTELLIGENCE DRAWER (Apache-2.0)

   Unified 5-tab Local Intelligence Hub inside UprizeOS:
     • Memory (Nexus + awm): [ 🔒 Personal | 🏢 Company | ✦ Both ] fused search,
       provenance chips, and two-step fail-closed 428 -> confirm promotion
     • Web Search (awfind): local AitherSearch (:8114) / unified web search
     • Deep Research: async cited reports (`awresearch`) + 1-click "Save Report → Brain"
       (Decision-Card gated for Company scope)
     • Code Graph (awgraph): live local code knowledge graph query + stats
     • Browse (Obscura): headless local page extraction via Obscura (:3000) / awbrowse
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Building2,
  CheckCircle2,
  CornerDownLeft,
  ExternalLink,
  GitBranch,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import {
  awmRecall,
  browseUrl,
  confirmBrainPromotion,
  getBrainStatus,
  getCodeGraphStats,
  getDeepResearchStatus,
  hitText,
  isPlatformBridgeAvailable,
  LOCAL_HOST_REQUIRED,
  queryCodeGraph,
  requestBrainPromotion,
  saveResearchToBrain,
  searchBrain,
  searchWeb,
  startDeepResearch,
  type BrainHit,
  type BrainScope,
  type BrainStatus,
  type PromoteResponse,
  type ResearchJob,
  type WebSearchResult,
} from './platform-bridge'

export const AITHER_BRAIN_DRAWER_MARKER = 'uprize-aither-two-tier-brain-v2'

export type BrainDrawerTab = 'memory' | 'search' | 'research' | 'graph' | 'browse'
type ScopeMode = 'personal' | 'company' | 'both'

const DRAWER_TABS: readonly { id: BrainDrawerTab; label: string }[] = [
  { id: 'memory', label: 'Memory' },
  { id: 'search', label: 'Web Search' },
  { id: 'research', label: 'Deep Research' },
  { id: 'graph', label: 'Code Graph' },
  { id: 'browse', label: 'Browse' },
]

const SCOPE_PILLS: readonly { id: ScopeMode; label: string; icon: string }[] = [
  { id: 'personal', label: 'Personal', icon: '🔒' },
  { id: 'company', label: 'Company', icon: '🏢' },
  { id: 'both', label: 'Both', icon: '✦' },
]

const SCOPE_STORAGE_KEY = 'uprizeos:brain-scope:v1'

export function scopesForMode(mode: ScopeMode): BrainScope[] {
  if (mode === 'both') return ['personal', 'company']
  return [mode]
}

interface PendingPromotion {
  kind: 'memory' | 'research'
  memoryId: string
  title: string
  token?: string
  decisionId?: string
  preview?: Record<string, unknown>
  reportMd?: string
  citations?: Array<{ title?: string; url?: string; snippet?: string }>
}

export interface AitherBrainDrawerProps {
  open: boolean
  accentHex: string
  initialTab?: BrainDrawerTab
  onOpenChange: (open: boolean) => void
  onOpenInWorkspace?: (prompt: string) => void
}

export function AitherBrainDrawer({
  open,
  accentHex,
  initialTab = 'memory',
  onOpenChange,
  onOpenInWorkspace,
}: AitherBrainDrawerProps) {
  const [tab, setTab] = useState<BrainDrawerTab>(initialTab)
  const [mode, setMode] = useState<ScopeMode>(() => {
    if (typeof window === 'undefined') return 'personal'
    const raw = window.localStorage.getItem(SCOPE_STORAGE_KEY)
    return raw === 'company' || raw === 'both' ? raw : 'personal'
  })
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<BrainStatus | null>(null)
  const [hits, setHits] = useState<BrainHit[]>([])
  const [awmItems, setAwmItems] = useState<Array<Record<string, unknown>>>([])
  const [webHits, setWebHits] = useState<WebSearchResult[]>([])
  const [webSource, setWebSource] = useState('')
  const [researchDepth, setResearchDepth] = useState<'standard' | 'deep'>('standard')
  const [researchJob, setResearchJob] = useState<ResearchJob | null>(null)
  const [graphStats, setGraphStats] = useState<Record<string, unknown> | null>(null)
  const [graphHits, setGraphHits] = useState<Array<Record<string, unknown>>>([])
  const [browseTarget, setBrowseTarget] = useState('https://aitherium.com')
  const [browseResult, setBrowseResult] = useState<{ title?: string; engine?: string; text?: string; url?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [searched, setSearched] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null)
  const [pending, setPending] = useState<PendingPromotion | null>(null)
  const [promoting, setPromoting] = useState(false)
  const [withDecision, setWithDecision] = useState(true)
  const pollRef = useRef<number | null>(null)
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const refreshStatus = useCallback(async () => {
    const r = await getBrainStatus()
    setStatus(r.ok ? r.data : null)
    if (r.offline) {
      setBridgeLive(false)
      setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
    } else if (r.ok) {
      setBridgeLive(true)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      if (pollRef.current) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
      return
    }
    void refreshStatus()
    if (tab === 'graph' && bridge && !graphStats) {
      void getCodeGraphStats().then((r) => {
        if (r.ok) setGraphStats((r.data.stats as Record<string, unknown>) || (r.data as unknown as Record<string, unknown>))
      })
    }
  }, [open, tab, bridge, graphStats, refreshStatus])

  useEffect(() => {
    return () => {
      if (pollRef.current) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [])

  const changeMode = (next: ScopeMode) => {
    setMode(next)
    try {
      window.localStorage.setItem(SCOPE_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const runMemorySearch = async () => {
    const q = query.trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const [r, a] = await Promise.all([searchBrain(q, scopesForMode(mode)), awmRecall(q, '', 6)])
    setBusy(false)
    setSearched(true)
    setHits(Array.isArray(r.data?.results) ? r.data.results : [])
    setAwmItems(Array.isArray(a.data?.items) ? a.data.items : [])
    if (!r.ok) setNotice({ tone: r.offline ? 'warn' : 'err', text: r.error || 'Memory search failed' })
  }

  const runWebSearch = async () => {
    const q = query.trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const r = await searchWeb(q, 8)
    setBusy(false)
    setWebHits(Array.isArray(r.data?.results) ? r.data.results : [])
    setWebSource(String(r.data?.source || 'aithersearch'))
    if (!r.ok) setNotice({ tone: r.offline ? 'warn' : 'err', text: r.error || 'Web search unavailable' })
  }

  const runDeepResearch = async () => {
    const q = query.trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const r = await startDeepResearch(q, researchDepth)
    setBusy(false)
    if (!r.ok) {
      setNotice({ tone: r.offline ? 'warn' : 'err', text: r.error || 'Deep research start failed' })
      return
    }
    const jobId = String(r.data.job_id || r.data.id || '')
    setResearchJob({ ...r.data, job_id: jobId, question: q })
    if (pollRef.current) window.clearInterval(pollRef.current)
    if (jobId) {
      pollRef.current = window.setInterval(async () => {
        const st = await getDeepResearchStatus(jobId)
        if (st.ok) {
          setResearchJob(st.data)
          if (st.data.status === 'completed' || st.data.status === 'failed') {
            if (pollRef.current) window.clearInterval(pollRef.current)
            pollRef.current = null
          }
        }
      }, 2000)
    }
  }

  const saveReport = async (scope: BrainScope) => {
    if (!researchJob) return
    setPromoting(true)
    const r = await saveResearchToBrain({
      job_id: researchJob.job_id,
      title: researchJob.question || 'Deep Research Report',
      report_md: researchJob.report_md || researchJob.summary || '',
      citations: researchJob.citations,
      scope,
      request_decision: scope === 'company' ? withDecision : false,
    })
    setPromoting(false)
    if (scope === 'company' && r.status === 428 && (r.data.promote_token || r.data.decision_id)) {
      setPending({
        kind: 'research',
        memoryId: String(researchJob.job_id || 'research'),
        title: String(researchJob.question || 'Deep Research Report'),
        token: r.data.promote_token,
        decisionId: r.data.decision_id,
        preview: r.data.preview,
        reportMd: researchJob.report_md || researchJob.summary,
        citations: researchJob.citations,
      })
      return
    }
    setNotice(
      r.ok
        ? { tone: 'ok', text: `Saved report to ${scope === 'company' ? '🏢 Company' : '🔒 Personal'} Brain ✓` }
        : { tone: 'err', text: `Save failed: ${r.error || `HTTP ${r.status}`}` },
    )
    if (r.ok) void refreshStatus()
  }

  const runGraphQuery = async () => {
    const q = query.trim()
    if (!q) return
    setBusy(true)
    setNotice(null)
    const r = await queryCodeGraph(q, '', 10)
    setBusy(false)
    const rows = Array.isArray(r.data?.results) ? r.data.results : Array.isArray(r.data?.matches) ? r.data.matches : []
    setGraphHits(rows)
    if (!r.ok) setNotice({ tone: r.offline ? 'warn' : 'err', text: r.error || 'Code graph query failed' })
  }

  const runBrowse = async () => {
    const u = browseTarget.trim()
    if (!u) return
    setBusy(true)
    setNotice(null)
    const r = await browseUrl(u, false)
    setBusy(false)
    if (r.ok) setBrowseResult(r.data)
    else setNotice({ tone: r.offline ? 'warn' : 'err', text: r.error || 'Browse failed' })
  }

  const beginPromote = async (hit: BrainHit) => {
    const memoryId = String(hit.memory_id || hit.id || '')
    if (!memoryId) return
    setPromoting(true)
    const r = await requestBrainPromotion(memoryId, withDecision)
    setPromoting(false)
    const d: PromoteResponse = r.data || {}
    if (r.status === 428 && (d.promote_token || d.decision_id)) {
      setPending({
        kind: 'memory',
        memoryId,
        title: String(hit.title || hitText(hit).slice(0, 60) || memoryId),
        token: d.promote_token,
        decisionId: d.decision_id,
        preview: d.preview,
      })
      return
    }
    setNotice({ tone: 'err', text: `Promotion preview refused: ${r.error || d.error || `HTTP ${r.status}`}` })
  }

  const confirmPromote = async (via: 'token' | 'decision') => {
    if (!pending) return
    setPromoting(true)
    const r =
      pending.kind === 'research'
        ? await saveResearchToBrain({
            job_id: pending.memoryId,
            title: pending.title,
            report_md: pending.reportMd,
            citations: pending.citations,
            scope: 'company',
            ...(via === 'decision' ? { decision_id: pending.decisionId } : { promote_token: pending.token, confirm: true }),
          })
        : await confirmBrainPromotion(
            pending.memoryId,
            via === 'decision' ? { decisionId: pending.decisionId } : { promoteToken: pending.token },
          )
    setPromoting(false)
    if (r.ok) {
      setNotice({ tone: 'ok', text: `Shared “${pending.title}” to the Company Brain ✓` })
      if (pending.kind === 'memory') {
        setHits((prev) =>
          prev.map((h) => (String(h.memory_id || h.id) === pending.memoryId ? { ...h, scope: 'company', visibility: 'team' } : h)),
        )
      }
      setPending(null)
      void refreshStatus()
      return
    }
    setNotice({ tone: 'err', text: `Promotion refused: ${r.error || `HTTP ${r.status}`}` })
    if (via === 'token') setPending(null)
  }

  if (!open) return null

  const counts = status?.counts || {}

  return (
    <aside
      data-uprize-brain-drawer="true"
      aria-label="Aither Two-Tier Brain and Local Intelligence"
      className="pointer-events-auto fixed bottom-[calc(var(--awnix-bottom-inset,60px)+26px)] right-3 top-[calc(var(--awnix-top-inset,34px)+10px)] z-[58] flex w-[min(510px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#05080D]/95 text-white shadow-[0_24px_70px_rgba(0,0,0,0.7)] backdrop-blur-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
            ▲ UprizeOS // Aither Intelligence
          </div>
          <div className="text-sm font-semibold">Brain · Search · Research · Graph · Browse</div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
              status?.online ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            {status?.online ? 'NEXUS ONLINE' : 'NEXUS OFFLINE'}
          </span>
          <button type="button" onClick={() => void refreshStatus()} className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10" title="Refresh">
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => onOpenChange(false)} className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10" title="Close (Esc)">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 5-Tab Intelligence Switcher */}
      <div className="flex gap-1 overflow-x-auto border-b border-white/[0.06] px-3 py-2">
        {DRAWER_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id)
              setNotice(null)
            }}
            className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[10.5px] transition ${
              tab === t.id ? 'font-semibold text-slate-950' : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
            style={tab === t.id ? { backgroundColor: accentHex } : undefined}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Input / Scope Header per tab */}
      <div className="space-y-2 border-b border-white/[0.06] px-3 py-2.5">
        {tab === 'memory' && (
          <div role="radiogroup" aria-label="Brain scope" className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
            {SCOPE_PILLS.map((p) => {
              const active = mode === p.id
              const n = p.id === 'both' ? (counts.personal || 0) + (counts.company || 0) : counts[p.id as BrainScope]
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => changeMode(p.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 font-mono text-[11px] transition ${
                    active ? 'font-semibold text-slate-950' : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                  style={active ? { backgroundColor: accentHex } : undefined}
                >
                  <span>{p.icon}</span>
                  <span>{p.label}</span>
                  {typeof n === 'number' && <span className={active ? 'opacity-70' : 'text-slate-500'}>{n}</span>}
                </button>
              )
            })}
          </div>
        )}

        {tab === 'browse' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void runBrowse()
            }}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 focus-within:border-emerald-400/50"
          >
            <Globe className="h-3.5 w-3.5 text-slate-500" />
            <input
              value={browseTarget}
              onChange={(e) => setBrowseTarget(e.target.value)}
              placeholder="https://… (Obscura local headless browse)"
              className="w-full bg-transparent font-mono text-[11px] text-white placeholder:text-slate-600 focus:outline-none"
            />
            <button type="submit" disabled={!bridge || busy} className="text-slate-300 hover:text-white disabled:opacity-40">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (tab === 'memory') void runMemorySearch()
              else if (tab === 'search') void runWebSearch()
              else if (tab === 'research') void runDeepResearch()
              else if (tab === 'graph') void runGraphQuery()
            }}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 focus-within:border-emerald-400/50"
          >
            <Search className="h-3.5 w-3.5 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'memory'
                  ? 'Search Nexus + awm memory…'
                  : tab === 'search'
                    ? 'Search local AitherSearch (awfind :8114)…'
                    : tab === 'research'
                      ? 'Ask a Deep Research question (awresearch)…'
                      : 'Query symbols / files in awgraph…'
              }
              className="w-full bg-transparent font-mono text-[11px] text-white placeholder:text-slate-600 focus:outline-none"
            />
            {tab === 'research' && (
              <select
                value={researchDepth}
                onChange={(e) => setResearchDepth(e.target.value === 'deep' ? 'deep' : 'standard')}
                className="rounded border border-white/10 bg-black/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
              >
                <option value="standard">Standard</option>
                <option value="deep">Deep</option>
              </select>
            )}
            <button type="submit" disabled={!bridge || busy} className="text-slate-300 hover:text-white disabled:opacity-40" title="Run">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
            </button>
          </form>
        )}

        {(tab === 'memory' || tab === 'research') && (
          <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              {mode === 'personal' ? <Lock className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
              {tab === 'research' ? 'Cited local research · save to Personal or Company Brain' : mode === 'personal' ? 'Private · stays on device' : 'Includes Company Brain'}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1">
              <input type="checkbox" checked={withDecision} onChange={(e) => setWithDecision(e.target.checked)} className="accent-emerald-500" />
              Decision Card on share
            </label>
          </div>
        )}
      </div>

      {notice && (
        <div
          className={`mx-3 mt-2 rounded-xl border px-3 py-1.5 font-mono text-[10.5px] ${
            notice.tone === 'ok'
              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
              : notice.tone === 'warn'
                ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {pending && (
        <div className="mx-3 mt-2 rounded-2xl border border-amber-400/40 bg-amber-500/[0.07] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-100">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            Share to Company Brain?
          </div>
          <p className="mt-1 text-[11px] text-slate-300">
            “{pending.title}” will become visible in <b>🏢 Company</b> scope.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {pending.token && (
              <button
                type="button"
                disabled={promoting}
                onClick={() => void confirmPromote('token')}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-950"
                style={{ backgroundColor: accentHex }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm Share
              </button>
            )}
            {pending.decisionId && (
              <button
                type="button"
                disabled={promoting}
                onClick={() => void confirmPromote('decision')}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] text-amber-100"
              >
                Verify Decision Card
              </button>
            )}
            <button type="button" onClick={() => setPending(null)} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-300">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {tab === 'memory' && (
          <>
            {hits.map((hit, idx) => {
              const scope = String(hit.scope || 'personal')
              const isPersonal = scope === 'personal'
              const memoryId = String(hit.memory_id || hit.id || '')
              return (
                <div key={`${memoryId || idx}:${scope}`} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 text-xs font-semibold text-white">{hit.title || hitText(hit).slice(0, 80) || memoryId}</div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${isPersonal ? 'border-sky-400/40 bg-sky-500/10 text-sky-200' : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'}`}>
                      {isPersonal ? '🔒 PERSONAL' : '🏢 COMPANY'}
                    </span>
                  </div>
                  {hitText(hit) && <p className="mt-1 line-clamp-3 text-[11px] text-slate-400">{hitText(hit)}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {isPersonal && memoryId && (
                      <button
                        type="button"
                        disabled={!bridge || promoting || pending !== null}
                        onClick={() => void beginPromote(hit)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-40"
                      >
                        <Building2 className="h-3 w-3" />
                        Promote to Company Brain
                      </button>
                    )}
                    {onOpenInWorkspace && (
                      <button
                        type="button"
                        onClick={() => onOpenInWorkspace(`Use this ${scope} memory as context: ${hit.title || ''} — ${hitText(hit).slice(0, 400)}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
                      >
                        <Sparkles className="h-3 w-3" />
                        Open in AI Workspace
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {awmItems.length > 0 && (
              <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.04] p-2.5">
                <div className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-sky-300">awm Scoped Agent Memory ({awmItems.length})</div>
                {awmItems.slice(0, 5).map((it, i) => (
                  <div key={i} className="truncate border-t border-white/[0.05] py-1 font-mono text-[10.5px] text-slate-300">
                    {String(it.key || it.id || 'item')}: {String(it.value || it.content || JSON.stringify(it)).slice(0, 110)}
                  </div>
                ))}
              </div>
            )}
            {hits.length === 0 && awmItems.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
                {!bridge ? LOCAL_HOST_REQUIRED : searched ? 'No memories matched.' : 'Search AitherNexus + awm scoped memory.'}
              </div>
            )}
          </>
        )}

        {tab === 'search' && (
          <>
            {webSource && <div className="font-mono text-[10px] text-emerald-300">Provider: {webSource} ({webHits.length} results)</div>}
            {webHits.map((w, i) => (
              <div key={i} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-semibold text-white">{w.title || w.url || 'Result'}</div>
                  {w.url && /^https?:\/\//i.test(w.url) && (
                    <a href={w.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-emerald-300 hover:text-emerald-200">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                {w.snippet && <p className="mt-1 line-clamp-3 text-[11px] text-slate-400">{w.snippet}</p>}
                <div className="mt-1.5 flex items-center gap-2 font-mono text-[9.5px] text-slate-500">
                  {w.provider && <span className="rounded bg-white/[0.05] px-1.5 py-0.5">{w.provider}</span>}
                  {w.url && <span className="truncate">{w.url}</span>}
                </div>
              </div>
            ))}
            {webHits.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
                Local keyless web search via AitherSearch (:8114) &amp; awfind.
              </div>
            )}
          </>
        )}

        {tab === 'research' && (
          <div className="space-y-2.5">
            {researchJob ? (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.04] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-emerald-200">
                    <BookOpen className="h-3.5 w-3.5" />
                    {researchJob.status?.toUpperCase() || 'RUNNING'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={promoting}
                      onClick={() => void saveReport('personal')}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/10 px-2 py-1 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20"
                    >
                      <Save className="h-3 w-3" />
                      Save → Personal
                    </button>
                    <button
                      type="button"
                      disabled={promoting}
                      onClick={() => void saveReport('company')}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <Building2 className="h-3 w-3" />
                      Save → Company
                    </button>
                  </div>
                </div>
                <div className="mt-2 whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-slate-200">
                  {(researchJob.report_md || researchJob.summary || 'Synthesizing cited local research report…').slice(0, 2400)}
                </div>
                {researchJob.citations && researchJob.citations.length > 0 && (
                  <div className="mt-2 border-t border-white/10 pt-2 font-mono text-[9.5px] text-slate-400">
                    Citations: {researchJob.citations.slice(0, 5).map((c) => c.title || c.url).join(' · ')}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
                Start a cited Deep Research report via local awresearch / AitherSearch (:8114).
              </div>
            )}
          </div>
        )}

        {tab === 'graph' && (
          <div className="space-y-2">
            {graphStats && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[10.5px] text-slate-300">
                <GitBranch className="h-3.5 w-3.5 text-emerald-300" />
                <span>awgraph index: {JSON.stringify(graphStats).slice(0, 140)}</span>
              </div>
            )}
            {graphHits.map((g, i) => (
              <div key={i} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5 font-mono text-[10.5px]">
                <div className="font-semibold text-emerald-200">{String(g.symbol || g.name || g.id || 'node')}</div>
                <div className="truncate text-slate-400">{String(g.path || g.file || g.summary || JSON.stringify(g)).slice(0, 140)}</div>
              </div>
            ))}
            {graphHits.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
                Query local codebase symbols &amp; dependencies via awgraph.
              </div>
            )}
          </div>
        )}

        {tab === 'browse' && (
          <div className="space-y-2">
            {browseResult ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-xs font-semibold text-white">{browseResult.title || browseResult.url}</div>
                  <span className="rounded-full border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 font-mono text-[9.5px] text-sky-200">
                    {browseResult.engine || 'obscura'}
                  </span>
                </div>
                <div className="mt-2 max-h-[340px] overflow-y-auto whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-slate-300">
                  {(browseResult.text || '').slice(0, 3000) || '(no text extracted)'}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
                Extract clean text &amp; links locally through Obscura (:3000) / awbrowse.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

export default AitherBrainDrawer
