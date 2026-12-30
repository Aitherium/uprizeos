'use client'

/**
 * Renders an A2UI v0.9 block (Basic catalog) from an agent's chat message. Only catalog
 * components render; nothing the agent sends is executed. Inputs are two-way bound to the
 * surface's data model; a Button sends an `action` message back through onEvent; validation
 * problems show inline with a button that sends them back as `error` messages.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  type A2uiComponent, type A2uiError, type ActionMessage, type ErrorMessage, type Json, type Surface,
  absolutePath, buildAction, failedChecks, getAt, isPathRef, load, resolve, resolveText,
} from '@/lib/a2ui/protocol'
import { encodeEvent } from '@/lib/a2ui/chat'
import { invokeMcpUiTool, platformFetch, type McpUiInvokeResponse } from '@/components/uprize/platform-bridge'
import {
  buildClientMcpUiInvokePreview,
  buildClientMcpUiProjection,
  evaluateMcpInvokeGate,
} from '@/components/uprize/static-client-fallback'

export interface A2uiBlockProps {
  source: string
  /** Sends a client message back to the agent as the next turn. Absent: read-only render. */
  onEvent?: (text: string, msg: ActionMessage | ErrorMessage) => void
}

const BTN = 'rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors disabled:opacity-40'
const FIELD = 'w-full rounded-lg bg-black/30 border border-white/15 px-2.5 py-1.5 text-[13px] text-white focus:border-cyan-500/50 focus:outline-none'

export function A2uiBlock({ source, onEvent }: A2uiBlockProps) {
  const loaded = useMemo(() => load(source), [source])
  const [, bump] = useState(0)
  const [sent, setSent] = useState(false)
  const { store, errors } = loaded

  const setData = useCallback((s: Surface, pointer: string, v: Json) => {
    store.setData(s.surfaceId, pointer, v)
    bump((n) => n + 1)
  }, [store])

  const send = useCallback((label: string, msg: ActionMessage | ErrorMessage) => {
    onEvent?.(encodeEvent(label, msg), msg)
  }, [onEvent])

  const surfaces = [...store.surfaces.values()]
  return (
    <div data-testid="a2ui-block" className="not-prose my-2 grid gap-2">
      {surfaces.map((s) => (
        <div key={s.surfaceId} data-a2ui-surface={s.surfaceId}
          className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          {s.components.has('root')
            ? <Node s={s} id="root" scope="" depth={0} setData={setData} send={send} interactive={!!onEvent} />
            : null}
        </div>
      ))}
      {errors.length > 0 && (
        <div role="alert" data-testid="a2ui-errors" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[12px] text-amber-200">
          <div className="font-medium">This interface didn&apos;t fully load ({errors.length} problem{errors.length > 1 ? 's' : ''}).</div>
          {/* The parser's own wording and JSON pointers are for the person fixing it, not for
              the person reading the chat: one plain line up top, the detail one click away. */}
          <details data-testid="a2ui-error-details" className="mt-1">
            <summary className="cursor-pointer text-amber-300/80">What went wrong</summary>
            <ul className="mt-1 list-disc pl-4">
              {errors.slice(0, 5).map((e, i) => <li key={i}>{e.message}{e.path ? ` (${e.path})` : ''}</li>)}
            </ul>
          </details>
          {onEvent && !sent && (
            <button type="button" data-testid="a2ui-report"
              className={`${BTN} mt-2 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30`}
              onClick={() => { setSent(true); sendErrors(errors, send) }}>
              Ask the assistant to fix it
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function sendErrors(errors: A2uiError[], send: (label: string, msg: ErrorMessage) => void) {
  // One message carries the first problem; the rest ride in its text so the agent sees all.
  const first = errors[0]
  const rest = errors.slice(1, 10).map((e) => `${e.path}: ${e.message}`).join('; ')
  send('The interface had problems. Please fix and resend it.',
    { error: { ...first, message: rest ? `${first.message} (also: ${rest})` : first.message } })
}

interface NodeProps {
  s: Surface
  id: string
  scope: string
  depth: number
  interactive: boolean
  setData: (s: Surface, pointer: string, v: Json) => void
  send: (label: string, msg: ActionMessage | ErrorMessage) => void
}

function Node(p: NodeProps) {
  const { s, id, scope, depth } = p
  const c = s.components.get(id)
  if (!c || depth > 24) return null
  return <Component {...p} c={c} />
}

function Children({ c, ...p }: NodeProps & { c: A2uiComponent }) {
  const ch = c.children as unknown
  if (Array.isArray(ch)) {
    return <>{(ch as string[]).map((cid) => <Node key={cid} {...p} id={cid} depth={p.depth + 1} />)}</>
  }
  if (ch && typeof ch === 'object' && typeof (ch as { componentId?: string }).componentId === 'string') {
    const t = ch as { componentId: string; path: string }
    const base = absolutePath(t.path, p.scope)
    const items = getAt(p.s.data, base)
    if (!Array.isArray(items)) return null
    return <>{items.slice(0, 200).map((_, i) => (
      <Node key={i} {...p} id={t.componentId} scope={`${base}/${i}`} depth={p.depth + 1} />
    ))}</>
  }
  return null
}

function Component({ c, ...p }: NodeProps & { c: A2uiComponent }) {
  const { s, scope, interactive } = p
  const text = (v: unknown) => resolveText(v, s.data, scope)
  const bound = (v: unknown) => (isPathRef(v) ? absolutePath(v.path, scope) : null)
  const [problems, setProblems] = useState<string[]>([])

  switch (c.component) {
    case 'Text': {
      const variant = String(c.variant || 'body')
      const cls = variant === 'h1' ? 'text-lg font-semibold' : variant === 'h2' ? 'text-base font-semibold'
        : variant === 'caption' ? 'text-[11px] text-slate-400' : 'text-[13.5px]'
      return <p className={`${cls} text-slate-100 my-0.5`}>{text(c.text)}</p>
    }
    case 'Row':
    case 'Column':
    case 'List': {
      const row = c.component === 'Row' || c.direction === 'horizontal'
      return <div className={`flex ${row ? 'flex-row flex-wrap items-center' : 'flex-col'} gap-2`}><Children c={c} {...p} /></div>
    }
    case 'Card':
      return (
        <div className="rounded-lg border border-white/10 bg-black/20 p-2.5">
          {typeof c.child === 'string' ? <Node {...p} id={c.child} depth={p.depth + 1} /> : null}
        </div>
      )
    case 'Divider':
      return c.axis === 'vertical' ? <span className="mx-1 self-stretch w-px bg-white/10" /> : <hr className="my-1 border-white/10" />
    case 'Image': {
      const url = text(c.url)
      if (!/^https:\/\//.test(url) && !url.startsWith('data:image/')) return null
      return <img src={url} alt={text(c.alt)} className="max-h-64 rounded-lg border border-white/10 object-contain" loading="lazy" />
    }
    case 'Icon':
      return <span aria-hidden className="text-slate-300 text-[13px]">{text(c.name)}</span>
    case 'Button': {
      const label = text(c.text) || 'OK'
      const primary = c.variant !== 'secondary' && c.variant !== 'borderless'
      return (
        <span className="inline-flex flex-col gap-1">
          <button type="button" disabled={!interactive}
            data-testid={`a2ui-button-${c.id}`}
            className={`${BTN} ${primary ? 'bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30' : 'bg-white/5 text-slate-200 hover:bg-white/10'}`}
            onClick={() => {
              const bad = failedChecks(c, s.data, scope)
              setProblems(bad)
              if (bad.length) return
              const msg = buildAction(s, c, scope)
              if (msg) p.send(label, msg)
            }}>
            {label}
          </button>
          {problems.map((m, i) => <span key={i} className="text-[11px] text-amber-300">{m}</span>)}
        </span>
      )
    }
    case 'TextField': {
      const ptr = bound(c.value)
      return (
        <label className="grid gap-1 text-[12px] text-slate-300">
          {text(c.label)}
          <input className={FIELD} data-testid={`a2ui-field-${c.id}`}
            value={text(c.value)} placeholder={text(c.placeholder)} readOnly={!ptr}
            onChange={(e) => { if (ptr) p.setData(s, ptr, e.target.value) }} />
        </label>
      )
    }
    case 'CheckBox': {
      const ptr = bound(c.value)
      return (
        <label className="inline-flex items-center gap-2 text-[13px] text-slate-200">
          <input type="checkbox" data-testid={`a2ui-check-${c.id}`} checked={resolve(c.value, s.data, scope) === true}
            onChange={(e) => { if (ptr) p.setData(s, ptr, e.target.checked) }} />
          {text(c.label)}
        </label>
      )
    }
    case 'ChoicePicker': {
      const ptr = bound(c.value)
      const opts = (Array.isArray(c.options) ? c.options : []) as Array<{ label?: unknown; value?: unknown }>
      const cur = resolve(c.value, s.data, scope)
      return (
        <label className="grid gap-1 text-[12px] text-slate-300">
          {text(c.label)}
          <select className={FIELD} data-testid={`a2ui-choice-${c.id}`} value={cur == null ? '' : String(cur)}
            onChange={(e) => { if (ptr) p.setData(s, ptr, e.target.value) }}>
            <option value="" disabled>Choose…</option>
            {opts.map((o, i) => <option key={i} value={String(o.value ?? '')}>{text(o.label ?? o.value)}</option>)}
          </select>
        </label>
      )
    }
    case 'Slider': {
      const ptr = bound(c.value)
      const min = Number(resolve(c.min, s.data, scope) ?? 0), max = Number(resolve(c.max, s.data, scope) ?? 100)
      return (
        <label className="grid gap-1 text-[12px] text-slate-300">
          {text(c.label)} <span className="text-slate-400">{text(c.value)}</span>
          <input type="range" min={min} max={max} value={Number(resolve(c.value, s.data, scope) ?? min)}
            onChange={(e) => { if (ptr) p.setData(s, ptr, Number(e.target.value)) }} />
        </label>
      )
    }
    case 'DateTimeInput': {
      const ptr = bound(c.value)
      const kind = c.enableTime && c.enableDate === false ? 'time' : c.enableTime ? 'datetime-local' : 'date'
      return (
        <label className="grid gap-1 text-[12px] text-slate-300">
          {text(c.label)}
          <input type={kind} className={FIELD} value={text(c.value)}
            onChange={(e) => { if (ptr) p.setData(s, ptr, e.target.value) }} />
        </label>
      )
    }
    case 'Tabs': {
      return <TabsView c={c} {...p} />
    }
    default:
      return null
  }
}

function TabsView({ c, ...p }: NodeProps & { c: A2uiComponent }) {
  const tabs = (Array.isArray(c.tabs) ? c.tabs : []) as Array<{ title?: unknown; child?: string }>
  const [i, setI] = useState(0)
  if (!tabs.length) return <Children c={c} {...p} />
  const cur = tabs[Math.min(i, tabs.length - 1)]
  return (
    <div className="grid gap-2">
      <div role="tablist" className="flex gap-1">
        {tabs.map((t, k) => (
          <button key={k} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)}
            className={`${BTN} ${k === i ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}>
            {resolveText(t.title, p.s.data, p.scope) || `Tab ${k + 1}`}
          </button>
        ))}
      </div>
      {cur?.child ? <Node {...p} id={cur.child} depth={p.depth + 1} /> : null}
    </div>
  )
}

export interface McpUiProjectorProps {
  pack?: string
  toolName?: string
  org?: string
  schema?: Record<string, unknown>
  accentHex?: string
  autoProject?: boolean
  onActionResult?: (label: string, msg: ActionMessage | ErrorMessage) => void
  onHotbarActions?: (actions: Array<{ key?: string; label?: string; actionName?: string }>) => void
}

/**
 * Dynamic MCP-to-UI Auto-Projection card: calls `POST /api/mcp-ui/project` on the local
 * desktop host (`:47940` -> `awnix-a2ui-host :9454`) and renders the synthesized A2UI v0.9
 * interactive form with F1–F10 hotbar action hints.
 */
export function McpUiProjectorCard({
  pack: initialPack = 'salescompel',
  toolName: initialTool = 'deals.list',
  org: initialOrg = 'acme',
  schema,
  accentHex = '#10B981',
  autoProject = false,
  onActionResult,
  onHotbarActions,
}: McpUiProjectorProps) {
  const [pack, setPack] = useState(initialPack)
  const [tool, setTool] = useState(initialTool)
  const [source, setSource] = useState('')
  const [via, setVia] = useState('')
  const [hotbar, setHotbar] = useState<Array<{ key?: string; label?: string; actionName?: string }>>([])
  const [loading, setLoading] = useState(false)
  const [invoking, setInvoking] = useState(false)
  const [lastEvent, setLastEvent] = useState('')
  const [invokeResult, setInvokeResult] = useState<McpUiInvokeResponse | null>(null)
  const [t2Pending, setT2Pending] = useState<{
    args: Record<string, unknown>
    cardId: string
    reason: string
  } | null>(null)
  const [t2Confirm, setT2Confirm] = useState(false)
  const [t2CardId, setT2CardId] = useState('')
  const [error, setError] = useState('')

  const activeGatePreview = evaluateMcpInvokeGate(pack, tool, {}, { org: initialOrg, dryRun: true })

  const executeInvoke = useCallback(
    async (
      args: Record<string, unknown>,
      opts: { org?: string; dryRun?: boolean; confirmT2?: boolean; approvalCardId?: string } = {},
    ) => {
      setError('')
      const cleanArgs: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(args || {})) {
        if (k !== 'pack' && k !== 'tool' && k !== 'trust_tier') cleanArgs[k] = v
      }

      // Fail-closed client authorization & T2 approval pre-gate (enforced identically on live & offline paths)
      const gate = evaluateMcpInvokeGate(pack, tool, cleanArgs, {
        org: opts.org ?? initialOrg,
        dryRun: opts.dryRun,
        confirmT2: opts.confirmT2,
        approvalCardId: opts.approvalCardId,
      })
      if (!gate.allowed) {
        const cid = gate.suggestedCardId || `DC-${pack.toUpperCase().slice(0, 6)}-001`
        setT2Pending({
          args: cleanArgs,
          cardId: cid,
          reason: gate.reason || `Fail-closed T2 gate: ${pack}.${tool} requires confirm_t2 + Decision Card ID.`,
        })
        setT2CardId(cid)
        setT2Confirm(false)
        setLastEvent(`Approval required (${cid})`)
        return
      }

      setInvoking(true)
      try {
        const res = await invokeMcpUiTool({
          pack,
          tool,
          org: gate.org,
          arguments: cleanArgs,
          dry_run: opts.dryRun,
          confirm_t2: opts.confirmT2,
          approval_card_id: opts.approvalCardId,
        })
        const data = res.offline
          ? buildClientMcpUiInvokePreview({
              pack,
              tool,
              org: gate.org,
              arguments: cleanArgs,
              dry_run: opts.dryRun,
              confirm_t2: opts.confirmT2,
              approval_card_id: opts.approvalCardId,
            })
          : res.data

        if (res.status === 403 || data?.approval_required || data?.error === 'approval_required') {
          const cid = data?.approval_card_id || `DC-${pack.toUpperCase().slice(0, 6)}-001`
          setT2Pending({
            args: cleanArgs,
            cardId: cid,
            reason: data?.detail || `Fail-closed T2 gate: ${pack}.${tool} requires confirm_t2 + Decision Card ID.`,
          })
          setT2CardId(cid)
          setT2Confirm(false)
          setLastEvent(`Approval required (${cid})`)
          return
        }
        setT2Pending(null)
        setInvokeResult(data)
        if (!res.offline && !res.ok) {
          const errMsg = res.error || data?.detail || data?.error || `Invocation failed for ${pack}.${tool}`
          setError(errMsg)
          setLastEvent(`Invoke error: ${errMsg}`)
        } else {
          setLastEvent(
            res.offline
              ? `Preview invoked ${pack}.${tool} [org=${gate.org}] (${data.receipt_id || 'preview'})`
              : `Live invoked ${pack}.${tool} [org=${gate.org}] · receipt ${data.receipt_id || data.audit_event_id || 'ok'}`,
          )
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed to invoke ${pack}.${tool}`
        setError(msg)
        setLastEvent(`Invoke error: ${msg}`)
      } finally {
        setInvoking(false)
      }
    },
    [initialOrg, pack, tool],
  )

  const project = useCallback(async (pName = pack, tName = tool) => {
    setLoading(true)
    setError('')
    setInvokeResult(null)
    setT2Pending(null)
    try {
      const res = await platformFetch<{
        ok?: boolean
        via?: string
        a2uiSource?: string
        a2ui_messages?: Array<Record<string, unknown>>
        hotbar_actions?: Array<{ key?: string; label?: string; actionName?: string }>
        error?: string
      }>('/api/mcp-ui/project', {
        method: 'POST',
        body: { pack: pName, tool: tName, tool_name: tName, skin: 'uprizeos', ...(schema ? { schema } : {}) },
        timeoutMs: 10000,
      })
      const data = res.data || {}
      const src =
        res.ok && typeof data.a2uiSource === 'string' && data.a2uiSource.trim()
          ? data.a2uiSource
          : res.ok && Array.isArray(data.a2ui_messages) && data.a2ui_messages.length > 0
            ? data.a2ui_messages.map((m) => JSON.stringify(m)).join('\n')
            : ''
      if (src) {
        setSource(src)
        setVia(String(data.via || 'a2ui-host'))
        const nextHotbar = Array.isArray(data.hotbar_actions) ? data.hotbar_actions : []
        setHotbar(nextHotbar)
        onHotbarActions?.(nextHotbar)
      } else {
        const preview = buildClientMcpUiProjection(
          pName,
          tName,
          schema as { properties?: Record<string, { type?: string; title?: string; description?: string; default?: unknown; enum?: string[] }> } | undefined,
        )
        setSource(preview.a2uiSource)
        setVia(preview.via)
        setHotbar(preview.hotbar_actions)
        onHotbarActions?.(preview.hotbar_actions)
        if (!res.offline && data.error) {
          setError(`Host returned "${data.error}" — showing interactive client preview`)
        }
      }
    } catch {
      const preview = buildClientMcpUiProjection(
        pName,
        tName,
        schema as { properties?: Record<string, { type?: string; title?: string; description?: string; default?: unknown; enum?: string[] }> } | undefined,
      )
      setSource(preview.a2uiSource)
      setVia(preview.via)
      setHotbar(preview.hotbar_actions)
      onHotbarActions?.(preview.hotbar_actions)
    } finally {
      setLoading(false)
    }
  }, [onHotbarActions, pack, schema, tool])

  const triggerHotbarAction = useCallback(
    (act: { key?: string; label?: string; actionName?: string }) => {
      const actionName = String(act.actionName || act.label || 'mcp_invoke')
      const label = String(act.label || act.actionName || 'Action')
      const msg: ActionMessage = {
        action: {
          name: actionName,
          surfaceId: `${pack}:${tool}`,
          sourceComponentId: act.key || 'hotbar',
          timestamp: new Date().toISOString(),
          context: { pack, tool, key: act.key || 'F1' },
        },
      }
      setLastEvent(`Invoking ${label} (${actionName})…`)
      onActionResult?.(`${label} (${actionName})`, msg)
      void executeInvoke({}, { dryRun: actionName === 'mcp_dry_run' })
    },
    [executeInvoke, onActionResult, pack, tool],
  )

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ index?: number; actionName?: string; label?: string } | null>).detail
      if (!detail) return
      const act =
        typeof detail.index === 'number' && hotbar[detail.index]
          ? hotbar[detail.index]
          : { actionName: detail.actionName, label: detail.label }
      triggerHotbarAction(act)
    }
    window.addEventListener('uprize-mcp-hotbar', handler)
    return () => window.removeEventListener('uprize-mcp-hotbar', handler)
  }, [hotbar, triggerHotbarAction])

  useEffect(() => {
    if (!autoProject) return
    void project(initialPack, initialTool)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoProject])

  return (
    <div data-uprize-mcp-ui="true" className="rounded-2xl border border-emerald-400/25 bg-[#070B12]/95 p-3.5 text-xs text-white shadow-xl backdrop-blur-xl">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
            MCP-to-UI · Dynamic A2UI Projection
          </div>
          <div className="text-[11px] text-slate-400">
            Synthesizes interactive forms &amp; F1–F10 hotbar actions from any awpack / MCP tool schema
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            data-mcp-policy-badge="true"
            className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] text-slate-300"
          >
            org:{activeGatePreview.org} · {activeGatePreview.trustTier}
          </span>
          {via && (
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200">
              {via}
            </span>
          )}
        </div>
      </div>
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        <input
          value={pack}
          onChange={(e) => setPack(e.target.value)}
          placeholder="awpack (e.g. salescompel)"
          className="w-36 rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-emerald-400/50 focus:outline-none"
        />
        <input
          value={tool}
          onChange={(e) => setTool(e.target.value)}
          placeholder="tool_name (e.g. deals.list)"
          className="min-w-[140px] flex-1 rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-emerald-400/50 focus:outline-none"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => void project(pack, tool)}
          className="rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-950 disabled:opacity-50"
          style={{ backgroundColor: accentHex }}
        >
          {loading ? 'Projecting…' : 'Project MCP UI'}
        </button>
      </div>
      {error && <div className="mb-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10.5px] text-amber-200">{error}</div>}
      {source && (
        <A2uiBlock
          source={source}
          onEvent={(txt, msg) => {
            setLastEvent(`Invoking ${pack}.${tool}…`)
            onActionResult?.(txt, msg)
            if ('action' in msg) {
              const ctx = (msg.action.context || {}) as Record<string, unknown>
              void executeInvoke(ctx, { dryRun: msg.action.name === 'mcp_dry_run' })
            }
          }}
        />
      )}
      {t2Pending && (
        <div
          data-mcp-t2-inline-gate="true"
          className="mt-2 space-y-1.5 rounded-xl border border-rose-400/45 bg-rose-500/12 p-2.5 font-mono text-[10px] text-rose-100"
        >
          <div className="font-bold">T2 Decision Card Gate (HTTP 403 fail-closed)</div>
          <div className="text-rose-200/90">{t2Pending.reason}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              value={t2CardId}
              onChange={(e) => setT2CardId(e.target.value)}
              placeholder={t2Pending.cardId}
              className="w-36 rounded border border-rose-400/40 bg-black/50 px-2 py-1 text-white outline-none"
            />
            <label className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={t2Confirm}
                onChange={(e) => setT2Confirm(e.target.checked)}
              />
              <span>confirm_t2</span>
            </label>
            <button
              type="button"
              disabled={!t2Confirm || !t2CardId.trim() || invoking}
              onClick={() =>
                void executeInvoke(t2Pending.args, {
                  dryRun: false,
                  confirmT2: true,
                  approvalCardId: t2CardId.trim(),
                })
              }
              className="rounded border border-rose-400/50 bg-rose-500/25 px-2 py-1 font-bold text-white disabled:opacity-40"
            >
              Approve &amp; Run
            </button>
          </div>
        </div>
      )}
      {invokeResult?.result_a2uiSource && (
        <div
          data-mcp-panel-result="true"
          className="mt-2 rounded-xl border border-emerald-400/30 bg-emerald-500/[0.06] p-2"
        >
          <div className="mb-1 flex items-center justify-between font-mono text-[9.5px] text-emerald-300">
            <span>Result Surface · {invokeResult.pack}.{invokeResult.tool}</span>
            {invokeResult.receipt_id && <span>receipt: {invokeResult.receipt_id}</span>}
          </div>
          <A2uiBlock
            source={invokeResult.result_a2uiSource}
            onEvent={(txt, msg) => onActionResult?.(txt, msg)}
          />
        </div>
      )}
      {hotbar.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2 font-mono text-[10px]">
          <span className="text-slate-500">Hotbar:</span>
          {hotbar.slice(0, 6).map((h, i) => (
            <button
              key={i}
              type="button"
              disabled={invoking}
              onClick={() => triggerHotbarAction(h)}
              className="rounded border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-45"
            >
              {h.key || `F${i + 1}`} · {h.label || h.actionName}
            </button>
          ))}
        </div>
      )}
      {lastEvent && <div className="mt-1.5 font-mono text-[10px] text-emerald-300">{invoking ? 'Invoking… ' : ''}{lastEvent}</div>}
    </div>
  )
}

export const McpUiPanel = McpUiProjectorCard
