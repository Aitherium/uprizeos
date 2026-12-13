'use client'

/**
 * Renders an A2UI v0.9 block (Basic catalog) from an agent's chat message. Only catalog
 * components render; nothing the agent sends is executed. Inputs are two-way bound to the
 * surface's data model; a Button sends an `action` message back through onEvent; validation
 * problems show inline with a button that sends them back as `error` messages.
 */
import { useCallback, useMemo, useState } from 'react'
import {
  type A2uiComponent, type A2uiError, type ActionMessage, type ErrorMessage, type Json, type Surface,
  absolutePath, buildAction, failedChecks, getAt, isPathRef, load, resolve, resolveText,
} from '@/lib/a2ui/protocol'
import { encodeEvent } from '@/lib/a2ui/chat'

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
