'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AITHER TWO-TIER BRAIN DRAWER — Personal ↔ Company memory (Apache-2.0)

   Scope pills [ 🔒 Personal | 🏢 Company | ✦ Both ], fused search through the
   same-origin local desktop bridge (`/api/brain/search` → local Nexus), and
   provenance badges on every hit. Promotion of a personal memory into the
   Company Brain is two-step and fail-closed:
     1. request preview  → server returns HTTP 428 + single-use promote_token
        (optionally posting an approval Decision Card)
     2. explicit confirm → server promotes only with the token / approved card
   Personal-only searches never leave the device.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useState } from 'react'
import { Building2, CheckCircle2, CornerDownLeft, Loader2, Lock, RefreshCw, Search, ShieldCheck, Sparkles, X } from 'lucide-react'
import {
  confirmBrainPromotion,
  getBrainStatus,
  hitText,
  isPlatformBridgeAvailable,
  LOCAL_HOST_REQUIRED,
  requestBrainPromotion,
  searchBrain,
  type BrainHit,
  type BrainScope,
  type BrainStatus,
  type PromoteResponse,
} from './platform-bridge'

export const AITHER_BRAIN_DRAWER_MARKER = 'uprize-aither-two-tier-brain-v1'

type ScopeMode = 'personal' | 'company' | 'both'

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
  memoryId: string
  title: string
  token?: string
  decisionId?: string
  expiresAt?: number
  preview?: Record<string, unknown>
}

export interface AitherBrainDrawerProps {
  open: boolean
  accentHex: string
  onOpenChange: (open: boolean) => void
  onOpenInWorkspace?: (prompt: string) => void
}

export function AitherBrainDrawer({ open, accentHex, onOpenChange, onOpenInWorkspace }: AitherBrainDrawerProps) {
  const [mode, setMode] = useState<ScopeMode>(() => {
    if (typeof window === 'undefined') return 'personal'
    const raw = window.localStorage.getItem(SCOPE_STORAGE_KEY)
    return raw === 'company' || raw === 'both' ? raw : 'personal'
  })
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<BrainStatus | null>(null)
  const [hits, setHits] = useState<BrainHit[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null)
  const [pending, setPending] = useState<PendingPromotion | null>(null)
  const [promoting, setPromoting] = useState(false)
  const [withDecision, setWithDecision] = useState(true)
  const bridge = isPlatformBridgeAvailable()

  const refreshStatus = useCallback(async () => {
    const r = await getBrainStatus()
    setStatus(r.ok ? r.data : null)
    if (r.offline) setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
  }, [])

  useEffect(() => {
    if (open) void refreshStatus()
  }, [open, refreshStatus])

  const changeMode = (next: ScopeMode) => {
    setMode(next)
    try {
      window.localStorage.setItem(SCOPE_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const runSearch = async () => {
    const q = query.trim()
    if (!q) return
    setSearching(true)
    setNotice(null)
    const r = await searchBrain(q, scopesForMode(mode))
    setSearching(false)
    setSearched(true)
    setHits(Array.isArray(r.data?.results) ? r.data.results : [])
    if (!r.ok) setNotice({ tone: r.offline ? 'warn' : 'err', text: r.error || 'Search failed' })
  }

  useEffect(() => {
    if (open && searched && query.trim()) void runSearch()
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const beginPromote = async (hit: BrainHit) => {
    const memoryId = String(hit.memory_id || hit.id || '')
    if (!memoryId) return
    setPromoting(true)
    const r = await requestBrainPromotion(memoryId, withDecision)
    setPromoting(false)
    const d: PromoteResponse = r.data || {}
    if (r.status === 428 && (d.promote_token || d.decision_id)) {
      setPending({
        memoryId,
        title: String(hit.title || hitText(hit).slice(0, 60) || memoryId),
        token: d.promote_token,
        decisionId: d.decision_id,
        expiresAt: d.expires_in_s ? Date.now() + d.expires_in_s * 1000 : undefined,
        preview: d.preview,
      })
      setNotice(
        d.decision_error
          ? { tone: 'warn', text: `Decision Card unavailable (${d.decision_error}) — confirm here instead.` }
          : null,
      )
      return
    }
    setNotice({ tone: 'err', text: `Promotion preview refused: ${r.error || d.error || `HTTP ${r.status}`}` })
  }

  const confirmPromote = async (via: 'token' | 'decision') => {
    if (!pending) return
    setPromoting(true)
    const r = await confirmBrainPromotion(
      pending.memoryId,
      via === 'decision' ? { decisionId: pending.decisionId } : { promoteToken: pending.token },
    )
    setPromoting(false)
    if (r.ok) {
      setNotice({ tone: 'ok', text: `Shared “${pending.title}” to the Company Brain ✓` })
      setPending(null)
      setHits((prev) =>
        prev.map((h) => (String(h.memory_id || h.id) === pending.memoryId ? { ...h, scope: 'company', visibility: 'team' } : h)),
      )
      void refreshStatus()
      return
    }
    setNotice({
      tone: 'err',
      text:
        via === 'decision'
          ? `Decision not approved yet (${r.error || `HTTP ${r.status}`}). Approve it in Aither Desk, then verify again.`
          : `Promotion refused: ${r.error || `HTTP ${r.status}`}`,
    })
    if (via === 'token') setPending(null)
  }

  if (!open) return null

  const counts = status?.counts || {}

  return (
    <aside
      data-uprize-brain-drawer="true"
      aria-label="Aither Two-Tier Brain"
      className="pointer-events-auto fixed bottom-[86px] right-3 top-[48px] z-[58] flex w-[min(460px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#05080D]/95 text-white shadow-[0_24px_70px_rgba(0,0,0,0.7)] backdrop-blur-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">▲ UprizeOS // Aither Brain</div>
          <div className="text-sm font-semibold">Personal ↔ Company Memory</div>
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

      <div className="space-y-2.5 border-b border-white/[0.06] px-3 py-3">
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
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void runSearch()
          }}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 focus-within:border-emerald-400/50"
        >
          <Search className="h-3.5 w-3.5 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'company' ? 'Search the Company Brain…' : mode === 'both' ? 'Search personal + company memory…' : 'Search your private memory…'}
            className="w-full bg-transparent font-mono text-[11px] text-white placeholder:text-slate-600 focus:outline-none"
          />
          <button type="submit" disabled={!bridge || searching} className="text-slate-400 hover:text-white disabled:opacity-40" title="Search">
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
          </button>
        </form>
        <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            {mode === 'personal' ? <Lock className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
            {mode === 'personal' ? 'Private · never leaves this device' : mode === 'company' ? 'Team-visible company knowledge' : 'Fused personal + company results'}
          </span>
          <label className="inline-flex cursor-pointer items-center gap-1">
            <input type="checkbox" checked={withDecision} onChange={(e) => setWithDecision(e.target.checked)} className="accent-emerald-500" />
            Decision Card on share
          </label>
        </div>
      </div>

      {notice && (
        <div
          className={`mx-3 mt-2.5 rounded-xl border px-3 py-2 font-mono text-[10.5px] ${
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
        <div className="mx-3 mt-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/[0.07] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-100">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            Share to Company Brain?
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-300">
            “{pending.title}” moves from <b>🔒 Personal</b> to <b>🏢 Company</b> and becomes visible to your team.
          </p>
          {typeof pending.preview?.snippet === 'string' && (
            <p className="mt-1.5 line-clamp-3 rounded-lg bg-black/40 p-2 font-mono text-[10px] text-slate-400">{pending.preview.snippet}</p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {pending.token && (
              <button
                type="button"
                disabled={promoting}
                onClick={() => void confirmPromote('token')}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-950 disabled:opacity-50"
                style={{ backgroundColor: accentHex }}
              >
                {promoting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Confirm Share
              </button>
            )}
            {pending.decisionId && (
              <button
                type="button"
                disabled={promoting}
                onClick={() => void confirmPromote('decision')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-mono text-[11px] text-amber-100 hover:bg-amber-500/25 disabled:opacity-50"
              >
                Verify Decision Card
              </button>
            )}
            <button
              type="button"
              onClick={() => setPending(null)}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-[11px] text-slate-300 hover:bg-white/10"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {hits.map((hit, idx) => {
          const scope = String(hit.scope || 'personal')
          const isPersonal = scope === 'personal'
          const memoryId = String(hit.memory_id || hit.id || '')
          return (
            <div key={`${memoryId || idx}:${scope}`} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 text-xs font-semibold text-white">{hit.title || hitText(hit).slice(0, 80) || memoryId}</div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                    isPersonal ? 'border-sky-400/40 bg-sky-500/10 text-sky-200' : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  {isPersonal ? '🔒 PERSONAL' : '🏢 COMPANY'}
                </span>
              </div>
              {hitText(hit) && <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug text-slate-400">{hitText(hit)}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[9.5px] text-slate-500">
                {hit.source_app && <span className="rounded bg-white/[0.05] px-1.5 py-0.5">{hit.source_app}</span>}
                {hit.workspace_id && <span className="rounded bg-white/[0.05] px-1.5 py-0.5">ws:{hit.workspace_id}</span>}
                {hit.visibility && <span className="rounded bg-white/[0.05] px-1.5 py-0.5">{hit.visibility}</span>}
                {typeof hit.score === 'number' && <span className="rounded bg-white/[0.05] px-1.5 py-0.5">{hit.score.toFixed(2)}</span>}
              </div>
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
        {hits.length === 0 && (
          <div className="rounded-xl border border-dashed border-white/10 p-5 text-center font-mono text-[11px] text-slate-500">
            {!bridge ? LOCAL_HOST_REQUIRED : searched ? 'No memories matched.' : 'Search your memory — results show where each item came from.'}
          </div>
        )}
      </div>
    </aside>
  )
}

export default AitherBrainDrawer
