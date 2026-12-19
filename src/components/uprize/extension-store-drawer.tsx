'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   EXTENSIONS & SHOP DRAWER — Dark Glass emerald (Apache-2.0)

   Packs · Skills · Agents · Shop · Hardware Models, backed by the same-origin
   local desktop bridge (`/api/extensions`, `/api/posture`). On public static
   hosts it renders an honest "local desktop required" state — no localhost
   probing, no fabricated catalog.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bot, Cpu, Loader2, Package, RefreshCw, Search, ShoppingBag, Sparkles, Wand2, X, Zap } from 'lucide-react'
import {
  applyPosture,
  getPosturePlan,
  isPlatformBridgeAvailable,
  listExtensions,
  LOCAL_HOST_REQUIRED,
  runExtensionAction,
  type ExtensionAction,
  type ExtensionItem,
  type ExtensionKind,
  type PosturePlan,
} from './platform-bridge'

export const EXTENSION_STORE_DRAWER_MARKER = 'uprize-extension-store-drawer-v1'

type StoreTab = Exclude<ExtensionKind, 'all'> | 'models'

const TABS: readonly { id: StoreTab; label: string; icon: typeof Package }[] = [
  { id: 'packs', label: 'Packs', icon: Package },
  { id: 'skills', label: 'Skills', icon: Wand2 },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'models', label: 'Hardware Models', icon: Cpu },
]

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
  onOpenChange: (open: boolean) => void
  initialTab?: StoreTab
}

function statusTone(status?: string): string {
  const s = String(status || '').toLowerCase()
  if (s === 'installed' || s === 'enabled' || s === 'learned') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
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

export function ExtensionStoreDrawer({ open, accentHex, onOpenChange, initialTab = 'packs' }: ExtensionStoreDrawerProps) {
  const [tab, setTab] = useState<StoreTab>(initialTab)
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<ExtensionItem[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [plan, setPlan] = useState<PosturePlan | null>(null)
  const bridge = isPlatformBridgeAvailable()

  const refresh = useCallback(async () => {
    if (!open) return
    setLoading(true)
    if (tab === 'models') {
      const r = await getPosturePlan()
      setPlan(r.data && Object.keys(r.data).length > 0 ? r.data : null)
      if (!r.ok && r.offline) setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
      else if (r.data?.available === false) setNotice({ tone: 'warn', text: r.data.detail || 'Hardware posture helper not installed yet' })
      else setNotice(null)
    } else {
      const r = await listExtensions(tab, query.trim())
      setItems(Array.isArray(r.data?.items) ? r.data.items : [])
      setCounts(r.data?.counts || {})
      if (r.offline) setNotice({ tone: 'warn', text: r.error || LOCAL_HOST_REQUIRED })
      else if (r.data?.available === false) setNotice({ tone: 'warn', text: r.data.detail || 'Extension spine not installed on this desktop yet' })
      else if (!r.ok) setNotice({ tone: 'err', text: r.error || 'Could not load extensions' })
      else if (r.data?.adk_available === false) setNotice({ tone: 'warn', text: 'adk CLI not found — showing locally installed items only' })
      else setNotice(null)
    }
    setLoading(false)
  }, [open, tab, query])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => void refresh(), query ? 260 : 0)
    return () => window.clearTimeout(t)
  }, [open, refresh, query])

  const doAction = async (item: ExtensionItem, action: ExtensionAction) => {
    if (tab === 'models') return
    const key = `${item.id}:${action}`
    setBusyKey(key)
    const r = await runExtensionAction(tab, item.id, action)
    setBusyKey(null)
    setNotice(
      r.ok
        ? { tone: 'ok', text: `${action} ${item.name || item.id} ✓` }
        : { tone: 'err', text: `${action} ${item.name || item.id} failed: ${r.error || 'error'}` },
    )
    void refresh()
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
    void refresh()
  }

  const hw = plan?.hardware || {}
  const tabCount = useMemo(() => {
    const map: Record<string, number | undefined> = {
      packs: counts.packs,
      skills: counts.skills,
      agents: counts.agents,
      shop: counts.shop,
    }
    return map
  }, [counts])

  if (!open) return null

  return (
    <aside
      data-uprize-extension-store="true"
      aria-label="Extensions and Shop"
      className="pointer-events-auto fixed bottom-[86px] left-3 top-[48px] z-[58] flex w-[min(440px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#05080D]/95 text-white shadow-[0_24px_70px_rgba(0,0,0,0.7)] backdrop-blur-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">▲ UprizeOS // Extensions</div>
          <div className="text-sm font-semibold">Extensions &amp; Shop</div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
            title="Close (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-white/[0.06] px-3 py-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          const n = tabCount[id]
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] transition ${
                active ? 'text-slate-950' : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
              style={active ? { backgroundColor: accentHex } : undefined}
            >
              <Icon className="h-3 w-3" />
              <span>{label}</span>
              {typeof n === 'number' && <span className={active ? 'opacity-70' : 'text-slate-500'}>{n}</span>}
            </button>
          )
        })}
      </div>

      {tab !== 'models' && (
        <div className="px-3 pt-2.5">
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 focus-within:border-emerald-400/50">
            <Search className="h-3.5 w-3.5 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${tab}…`}
              className="w-full bg-transparent font-mono text-[11px] text-white placeholder:text-slate-600 focus:outline-none"
            />
          </label>
        </div>
      )}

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

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {tab === 'models' ? (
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
                    Recommended: <span className="text-emerald-300">{plan?.recommended || '—'}</span>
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
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.04] p-2.5">
                <div className="mb-1.5 font-mono text-[9.5px] uppercase tracking-wider text-emerald-300">
                  AitherCore-14B MoLoRA Specialists (Hot-Swap)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {plan.specialists.map((sp) => (
                    <span
                      key={sp.id}
                      title={sp.role || sp.id}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                        sp.available
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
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
                  m.selected ? 'border-emerald-400/50 bg-emerald-500/[0.09]' : 'border-white/[0.08] bg-white/[0.02]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white">{m.tier_label || m.posture}</span>
                    <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">{m.family}</span>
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
                  {m.headroom_note && <div className="mt-0.5 truncate font-mono text-[9.5px] text-emerald-200/80">{m.headroom_note}</div>}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                      m.fits ? 'border-emerald-400/40 text-emerald-200' : 'border-rose-400/35 text-rose-200'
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
                  c.selected ? 'border-emerald-400/45 bg-emerald-500/[0.07]' : 'border-white/[0.07] bg-white/[0.02]'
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
                      c.fits ? 'border-emerald-400/40 text-emerald-200' : 'border-rose-400/35 text-rose-200'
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
        ) : (
          <>
            {items.map((item) => {
              const acts = itemActions(tab, item)
              return (
                <div key={`${item.kind || tab}:${item.id}`} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 transition hover:border-emerald-400/30">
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
                <Sparkles className="mx-auto mb-1.5 h-4 w-4 text-emerald-400/60" />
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
