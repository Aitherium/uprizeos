'use client'

/**
 * Renders an A2UI v0.9 block (Basic catalog) from an agent's chat message. Only catalog
 * components render; nothing the agent sends is executed. Inputs are two-way bound to the
 * surface's data model; a Button sends an `action` message back through onEvent; validation
 * problems show inline with a button that sends them back as `error` messages.
 */
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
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

export interface PartialA2uiPreview {
  title?: string
  subtitle?: string
  rows: Array<{ label: string; value: string }>
  table?: { columns: string[]; rows: string[][] }
  unknownTypes: string[]
}

const BTN =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-[background-color,border-color,color,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:pointer-events-none disabled:opacity-45'
const FIELD =
  'w-full min-w-0 rounded-lg border border-white/[0.10] bg-[#07080b]/85 px-2.5 py-1.5 text-[12.5px] text-[#f1f5f9] placeholder:text-[#7b8ba1] transition-[border-color,box-shadow] duration-[140ms] focus:border-sky-400/60 focus:outline-none focus:ring-2 focus:ring-sky-400/15'

const JUSTIFY_CLASS: Record<string, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
  spaceBetween: 'justify-between',
  around: 'justify-around',
  evenly: 'justify-evenly',
}

const ALIGN_CLASS: Record<string, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
  baseline: 'items-baseline',
}

function safeScalarText(val: unknown): string {
  if (typeof val === 'string') return val.trim()
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  return ''
}

/**
 * Extracts a safe, read-only fallback summary from partial, streaming, or extended A2UI
 * payloads that strict v0.9 catalog validation couldn't fully mount. Never throws or executes code.
 */
export function extractSafePartialPreview(source: string): PartialA2uiPreview | null {
  const trimmed = (source || '').trim()
  if (!trimmed) return null

  const objects: Record<string, unknown>[] = []
  const tryPush = (candidate: unknown) => {
    if (Array.isArray(candidate)) {
      for (const item of candidate) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          objects.push(item as Record<string, unknown>)
        }
      }
    } else if (candidate && typeof candidate === 'object') {
      objects.push(candidate as Record<string, unknown>)
    }
  }

  try {
    tryPush(JSON.parse(trimmed))
  } catch {
    for (const line of trimmed.split(/\r?\n/)) {
      const l = line.trim()
      if (!l) continue
      try {
        tryPush(JSON.parse(l))
      } catch {
        /* ignore incomplete streaming line */
      }
    }
  }

  if (objects.length === 0) return null

  let title: string | undefined
  let subtitle: string | undefined
  const rows: Array<{ label: string; value: string }> = []
  const unknownTypes = new Set<string>()
  let table: { columns: string[]; rows: string[][] } | undefined

  const inspectComponent = (comp: Record<string, unknown>) => {
    const kind = typeof comp.component === 'string' ? comp.component : ''
    if (kind && !['Text', 'Button', 'TextField', 'CheckBox', 'ChoicePicker', 'Row', 'Column', 'List', 'Card', 'Image', 'Icon', 'DateTimeInput', 'Slider', 'Divider', 'Tabs'].includes(kind)) {
      unknownTypes.add(kind)
    }

    const t = safeScalarText(comp.title) || (comp.variant === 'h1' || comp.variant === 'h2' ? safeScalarText(comp.text) : '')
    if (t && !title) title = t
    else if (t && title && t !== title && !subtitle && comp.variant === 'h2') subtitle = t

    if (Array.isArray(comp.columns) && Array.isArray(comp.rows) && !table) {
      const cols = comp.columns.map((c) => safeScalarText(c)).filter(Boolean).slice(0, 8)
      const parsedRows = comp.rows
        .slice(0, 20)
        .map((r) =>
          Array.isArray(r)
            ? r.slice(0, Math.max(cols.length, 8)).map((cell) => safeScalarText(cell) || '—')
            : r && typeof r === 'object'
              ? cols.map((col) => safeScalarText((r as Record<string, unknown>)[col]) || '—')
              : [safeScalarText(r) || '—'],
        )
      if (cols.length > 0 && parsedRows.length > 0) {
        table = { columns: cols, rows: parsedRows }
      }
    }

    const label = safeScalarText(comp.label) || safeScalarText(comp.name) || kind || 'Item'
    const val = safeScalarText(comp.text) || safeScalarText(comp.value) || safeScalarText(comp.description)
    if (val && val !== title && val !== subtitle && rows.length < 10) {
      rows.push({ label, value: val })
    }
  }

  for (const obj of objects) {
    const uc = obj.updateComponents as { components?: unknown } | undefined
    if (uc && Array.isArray(uc.components)) {
      for (const c of uc.components) {
        if (c && typeof c === 'object' && !Array.isArray(c)) {
          inspectComponent(c as Record<string, unknown>)
        }
      }
      continue
    }
    if (typeof obj.component === 'string') {
      inspectComponent(obj)
      continue
    }
    const udm = obj.updateDataModel as { value?: unknown; path?: string } | undefined
    if (udm && udm.value && typeof udm.value === 'object' && !Array.isArray(udm.value)) {
      for (const [k, v] of Object.entries(udm.value as Record<string, unknown>)) {
        const sv = safeScalarText(v)
        if (sv && rows.length < 10) rows.push({ label: k, value: sv })
      }
      continue
    }
    // Plain JSON fallback object
    if (!('createSurface' in obj) && !('deleteSurface' in obj)) {
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'version' || k === 'surfaceId') continue
        if (k === 'title' && !title && typeof v === 'string') {
          title = v.trim()
          continue
        }
        if (k === 'subtitle' && !subtitle && typeof v === 'string') {
          subtitle = v.trim()
          continue
        }
        const sv = safeScalarText(v)
        if (sv && rows.length < 10) rows.push({ label: k, value: sv })
      }
    }
  }

  if (!title && !subtitle && rows.length === 0 && !table && unknownTypes.size === 0) {
    return null
  }
  return { title, subtitle, rows, table, unknownTypes: [...unknownTypes] }
}

export const A2uiBlock = memo(function A2uiBlock({ source, onEvent }: A2uiBlockProps) {
  const loaded = useMemo(() => load(source), [source])
  const [, bump] = useState(0)
  const [sent, setSent] = useState(false)
  const { store, errors } = loaded

  useEffect(() => {
    setSent(false)
  }, [source])

  const setData = useCallback((s: Surface, pointer: string, v: Json) => {
    store.setData(s.surfaceId, pointer, v)
    bump((n) => n + 1)
  }, [store])

  const send = useCallback((label: string, msg: ActionMessage | ErrorMessage) => {
    onEvent?.(encodeEvent(label, msg), msg)
  }, [onEvent])

  const surfaces = [...store.surfaces.values()]
  const partialPreview = useMemo(() => {
    if (surfaces.some((s) => s.components.size > 0)) return null
    return extractSafePartialPreview(source)
  }, [source, surfaces])

  return (
    <div data-testid="a2ui-block" className="not-prose my-2 grid min-w-0 gap-2.5">
      {surfaces.map((s) => {
        const entryId = s.components.has('root') ? 'root' : s.components.keys().next().value
        return (
          <div
            key={s.surfaceId}
            data-a2ui-surface={s.surfaceId}
            className="min-w-0 overflow-x-hidden rounded-xl border border-white/[0.09] bg-[#0c0e13]/92 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
          >
            {entryId ? (
              <Node s={s} id={entryId} scope="" depth={0} setData={setData} send={send} interactive={!!onEvent} />
            ) : (
              <div data-testid="a2ui-surface-pending" className="py-2 text-center font-mono text-[11px] text-[#94a3b8]">
                Surface initialized — waiting for interface blocks…
              </div>
            )}
          </div>
        )
      })}

      {partialPreview && (
        <div
          data-testid="a2ui-partial-preview"
          className="min-w-0 space-y-2.5 overflow-x-hidden rounded-xl border border-white/[0.09] bg-[#0c0e13]/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
        >
          {(partialPreview.title || partialPreview.subtitle) && (
            <div className="min-w-0">
              {partialPreview.title && (
                <div className="break-words text-[14.5px] font-semibold tracking-[-0.015em] text-[#f1f5f9]">
                  {partialPreview.title}
                </div>
              )}
              {partialPreview.subtitle && (
                <div className="mt-0.5 break-words text-[12px] text-[#94a3b8]">{partialPreview.subtitle}</div>
              )}
            </div>
          )}
          {partialPreview.table && (
            <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#07080b]/80">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.03] font-mono text-[10.5px] uppercase tracking-wide text-[#94a3b8]">
                    {partialPreview.table.columns.map((col, idx) => (
                      <th key={idx} className="whitespace-nowrap px-3 py-2 font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {partialPreview.table.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-t border-white/[0.06] text-[#e2e8f0] hover:bg-white/[0.02]">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-1.5 font-mono text-[11.5px] tabular-nums">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {partialPreview.rows.length > 0 && (
            <div className="grid gap-1.5">
              {partialPreview.rows.map((r, idx) => (
                <div
                  key={idx}
                  className="flex min-w-0 items-baseline justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#090b10]/80 px-2.5 py-1.5 text-[12px]"
                >
                  <span className="shrink-0 font-mono text-[10.5px] text-[#94a3b8]">{r.label}</span>
                  <span className="min-w-0 break-words text-right text-[#f1f5f9]">{r.value}</span>
                </div>
              ))}
            </div>
          )}
          {partialPreview.unknownTypes.length > 0 && (
            <div className="font-mono text-[10.5px] text-[#7b8ba1]">
              Safe summary preview ({partialPreview.unknownTypes.join(', ')})
            </div>
          )}
        </div>
      )}

      {errors.length > 0 && (
        <div
          role="alert"
          data-testid="a2ui-errors"
          className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] p-3 text-[12px] text-amber-100"
        >
          <div className="font-medium">
            {partialPreview || surfaces.length > 0
              ? `Some interface elements used a simplified view (${errors.length} note${errors.length > 1 ? 's' : ''}).`
              : `This interface didn't fully load (${errors.length} problem${errors.length > 1 ? 's' : ''}).`}
          </div>
          {/* The parser's own wording and JSON pointers are for the person fixing it, not for
              the person reading the chat: one plain line up top, the detail one click away. */}
          <details data-testid="a2ui-error-details" className="mt-1.5">
            <summary className="cursor-pointer text-[11.5px] text-amber-200/90 hover:text-amber-100">
              Technical details
            </summary>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 font-mono text-[11px] text-amber-100/85">
              {errors.slice(0, 5).map((e, i) => (
                <li key={i} className="break-words">
                  {e.message}
                  {e.path ? ` (${e.path})` : ''}
                </li>
              ))}
            </ul>
          </details>
          {onEvent && !sent && (
            <button
              type="button"
              data-testid="a2ui-report"
              className={`${BTN} mt-2 border border-amber-400/35 bg-amber-500/20 text-amber-50 hover:bg-amber-500/30`}
              onClick={() => {
                setSent(true)
                sendErrors(errors, send)
              }}
            >
              Ask Aither to repair interface
            </button>
          )}
        </div>
      )}
    </div>
  )
})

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

function SafeA2uiImage({ url, alt, fit }: { url: string; alt: string; fit?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#090b10] px-3 py-4 font-mono text-[11px] text-[#94a3b8]">
        {alt || 'Image unavailable'}
      </div>
    )
  }
  const fitCls = fit === 'cover' ? 'object-cover' : fit === 'fill' ? 'object-fill' : 'object-contain'
  return (
    <img
      src={url}
      alt={alt}
      onError={() => setFailed(true)}
      className={`max-h-64 w-full rounded-lg border border-white/[0.09] bg-[#07080b] ${fitCls}`}
      loading="lazy"
    />
  )
}

function Component({ c, ...p }: NodeProps & { c: A2uiComponent }) {
  const { s, scope, interactive } = p
  const text = (v: unknown) => resolveText(v, s.data, scope)
  const bound = (v: unknown) => (isPathRef(v) ? absolutePath(v.path, scope) : null)
  const [problems, setProblems] = useState<string[]>([])

  switch (c.component) {
    case 'Text': {
      const variant = String(c.variant || 'body')
      const cls =
        variant === 'h1'
          ? 'text-[17px] font-semibold tracking-[-0.02em] text-[#f1f5f9]'
          : variant === 'h2'
            ? 'text-[14.5px] font-semibold tracking-[-0.015em] text-[#f1f5f9]'
            : variant === 'h3' || variant === 'h4'
              ? 'text-[13px] font-semibold text-[#f1f5f9]'
              : variant === 'caption'
                ? 'text-[11.5px] text-[#94a3b8]'
                : variant === 'code'
                  ? 'inline-block rounded-[6px] border border-white/[0.08] bg-[#07080b] px-1.5 py-0.5 font-mono text-[12px] text-sky-200'
                  : 'text-[13px] leading-relaxed text-[#e2e8f0]'
      return <p className={`${cls} my-0.5 min-w-0 break-words`}>{text(c.text)}</p>
    }
    case 'Row':
    case 'Column':
    case 'List': {
      const row = c.component === 'Row' || c.direction === 'horizontal'
      const justify = typeof c.justify === 'string' && JUSTIFY_CLASS[c.justify] ? JUSTIFY_CLASS[c.justify] : ''
      const align = typeof c.align === 'string' && ALIGN_CLASS[c.align] ? ALIGN_CLASS[c.align] : row ? 'items-center' : ''
      return (
        <div className={`flex min-w-0 ${row ? 'flex-row flex-wrap' : 'flex-col'} ${justify} ${align} gap-2`}>
          <Children c={c} {...p} />
        </div>
      )
    }
    case 'Card':
      return (
        <div className="min-w-0 rounded-xl border border-white/[0.08] bg-[#090b10]/78 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          {typeof c.child === 'string' ? <Node {...p} id={c.child} depth={p.depth + 1} /> : null}
        </div>
      )
    case 'Divider':
      return c.axis === 'vertical' ? (
        <span className="mx-1 w-px self-stretch bg-white/[0.09]" />
      ) : (
        <hr className="my-1.5 border-white/[0.08]" />
      )
    case 'Image': {
      const url = text(c.url)
      if (!/^https:\/\//.test(url) && !url.startsWith('data:image/')) return null
      return <SafeA2uiImage url={url} alt={text(c.alt)} fit={typeof c.fit === 'string' ? c.fit : undefined} />
    }
    case 'Icon':
      return <span aria-hidden className="inline-flex shrink-0 items-center text-[13px] text-[#94a3b8]">{text(c.name)}</span>
    case 'Button': {
      const label = text(c.text) || 'Continue'
      const variant = String(c.variant || 'primary')
      const variantCls =
        variant === 'destructive'
          ? 'border border-rose-400/35 bg-rose-500/18 text-rose-100 hover:border-rose-400/55 hover:bg-rose-500/28'
          : variant === 'borderless'
            ? 'border border-transparent bg-transparent text-[#cbd5e1] hover:bg-white/[0.06] hover:text-white'
            : variant === 'secondary'
              ? 'border border-white/[0.10] bg-white/[0.04] text-[#e2e8f0] hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white'
              : 'border border-sky-400/35 bg-sky-500/18 text-sky-100 hover:border-sky-400/55 hover:bg-sky-500/28'
      return (
        <span className="inline-flex min-w-0 flex-col gap-1">
          <button
            type="button"
            disabled={!interactive}
            data-testid={`a2ui-button-${c.id}`}
            className={`${BTN} ${variantCls}`}
            onClick={() => {
              const bad = failedChecks(c, s.data, scope)
              setProblems(bad)
              if (bad.length) return
              const msg = buildAction(s, c, scope)
              if (msg) p.send(label, msg)
            }}
          >
            {typeof c.child === 'string' ? <Node {...p} id={c.child} depth={p.depth + 1} /> : label}
          </button>
          {problems.map((m, i) => (
            <span key={i} className="text-[11px] text-amber-300">
              {m}
            </span>
          ))}
        </span>
      )
    }
    case 'TextField': {
      const ptr = bound(c.value)
      return (
        <label className="grid min-w-0 gap-1 text-[12px] text-[#94a3b8]">
          {text(c.label) && <span className="font-medium text-[#cbd5e1]">{text(c.label)}</span>}
          <input
            className={FIELD}
            data-testid={`a2ui-field-${c.id}`}
            value={text(c.value)}
            placeholder={text(c.placeholder)}
            readOnly={!ptr}
            onChange={(e) => {
              if (ptr) p.setData(s, ptr, e.target.value)
            }}
          />
        </label>
      )
    }
    case 'CheckBox': {
      const ptr = bound(c.value)
      return (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-1 py-0.5 text-[12.5px] text-[#e2e8f0] transition-colors hover:text-white">
          <input
            type="checkbox"
            data-testid={`a2ui-check-${c.id}`}
            className="h-3.5 w-3.5 rounded border-white/20 accent-sky-400 focus-visible:ring-2 focus-visible:ring-sky-400/70"
            checked={resolve(c.value, s.data, scope) === true}
            onChange={(e) => {
              if (ptr) p.setData(s, ptr, e.target.checked)
            }}
          />
          <span className="min-w-0 break-words">{text(c.label)}</span>
        </label>
      )
    }
    case 'ChoicePicker': {
      const ptr = bound(c.value)
      const opts = (Array.isArray(c.options) ? c.options : []) as Array<{ label?: unknown; value?: unknown }>
      const cur = resolve(c.value, s.data, scope)
      return (
        <label className="grid min-w-0 gap-1 text-[12px] text-[#94a3b8]">
          {text(c.label) && <span className="font-medium text-[#cbd5e1]">{text(c.label)}</span>}
          <select
            className={FIELD}
            data-testid={`a2ui-choice-${c.id}`}
            value={cur == null ? '' : String(cur)}
            onChange={(e) => {
              if (ptr) p.setData(s, ptr, e.target.value)
            }}
          >
            <option value="" disabled className="bg-[#0c0e13] text-[#94a3b8]">
              Choose…
            </option>
            {opts.map((o, i) => (
              <option key={i} value={String(o.value ?? '')} className="bg-[#0c0e13] text-[#f1f5f9]">
                {text(o.label ?? o.value)}
              </option>
            ))}
          </select>
        </label>
      )
    }
    case 'Slider': {
      const ptr = bound(c.value)
      const min = Number(resolve(c.min, s.data, scope) ?? 0)
      const max = Number(resolve(c.max, s.data, scope) ?? 100)
      const curVal = Number(resolve(c.value, s.data, scope) ?? min)
      return (
        <label className="grid min-w-0 gap-1.5 text-[12px] text-[#94a3b8]">
          <span className="flex items-center justify-between gap-2">
            <span className="font-medium text-[#cbd5e1]">{text(c.label)}</span>
            <span className="rounded-[6px] border border-white/[0.08] bg-[#07080b] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-sky-300">
              {curVal}
            </span>
          </span>
          <input
            type="range"
            min={min}
            max={max}
            value={curVal}
            className="w-full cursor-pointer accent-sky-400"
            onChange={(e) => {
              if (ptr) p.setData(s, ptr, Number(e.target.value))
            }}
          />
        </label>
      )
    }
    case 'DateTimeInput': {
      const ptr = bound(c.value)
      const kind = c.enableTime && c.enableDate === false ? 'time' : c.enableTime ? 'datetime-local' : 'date'
      return (
        <label className="grid min-w-0 gap-1 text-[12px] text-[#94a3b8]">
          {text(c.label) && <span className="font-medium text-[#cbd5e1]">{text(c.label)}</span>}
          <input
            type={kind}
            className={FIELD}
            value={text(c.value)}
            onChange={(e) => {
              if (ptr) p.setData(s, ptr, e.target.value)
            }}
          />
        </label>
      )
    }
    case 'Tabs': {
      return <TabsView c={c} {...p} />
    }
    case 'Table': {
      const cols = Array.isArray(c.columns) ? c.columns.map((col) => text(col)).filter(Boolean) : []
      const rawRows = resolve(c.rows, s.data, scope)
      const rows = Array.isArray(rawRows) ? rawRows : Array.isArray(c.rows) ? c.rows : []
      return (
        <div className="min-w-0 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#07080b]/80">
          <table className="w-full border-collapse text-left text-[12px]">
            {cols.length > 0 && (
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.03] font-mono text-[10.5px] uppercase tracking-wide text-[#94a3b8]">
                  {cols.map((col, idx) => (
                    <th key={idx} className="whitespace-nowrap px-3 py-2 font-semibold">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {rows.slice(0, 100).map((row, rIdx) => {
                const cells = Array.isArray(row)
                  ? row.map((cell) => text(cell))
                  : row && typeof row === 'object'
                    ? (cols.length > 0 ? cols : Object.keys(row as Record<string, unknown>)).map((k) =>
                        text((row as Record<string, unknown>)[k]),
                      )
                    : [text(row)]
                return (
                  <tr key={rIdx} className="border-t border-white/[0.06] text-[#e2e8f0] hover:bg-white/[0.02]">
                    {cells.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-1.5 font-mono text-[11.5px] tabular-nums">
                        {cell || '—'}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )
    }
    default: {
      const summary = text(c.title) || text(c.text) || text(c.label) || text(c.value) || text(c.description)
      if (!summary) return null
      return (
        <div
          data-testid="a2ui-fallback-component"
          className="min-w-0 rounded-lg border border-white/[0.08] bg-[#090b10]/80 px-3 py-2 text-[12px] text-[#e2e8f0]"
        >
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#7b8ba1]">{c.component}</div>
          <div className="mt-0.5 break-words">{summary}</div>
        </div>
      )
    }
  }
}

function TabsView({ c, ...p }: NodeProps & { c: A2uiComponent }) {
  const tabs = (Array.isArray(c.tabs) ? c.tabs : []) as Array<{ title?: unknown; child?: string }>
  const [i, setI] = useState(0)
  if (!tabs.length) return <Children c={c} {...p} />
  const cur = tabs[Math.min(i, tabs.length - 1)]
  return (
    <div className="grid min-w-0 gap-2.5">
      <div
        role="tablist"
        className="flex gap-1 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#07080b]/75 p-1"
      >
        {tabs.map((t, k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === i}
            onClick={() => setI(k)}
            className={`${BTN} shrink-0 px-2.5 py-1 text-[12px] ${
              k === i
                ? 'border border-white/[0.12] bg-[#141824] text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                : 'border border-transparent text-[#94a3b8] hover:bg-white/[0.04] hover:text-[#f1f5f9]'
            }`}
          >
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
export const McpUiProjectorCard = memo(function McpUiProjectorCard({
  pack: initialPack = 'salescompel',
  toolName: initialTool = 'deals.list',
  org: initialOrg = 'acme',
  schema,
  accentHex = '#38BDF8',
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
    <div
      data-uprize-mcp-ui="true"
      style={{ contain: 'layout paint' }}
      className="min-w-0 overflow-hidden rounded-2xl border border-white/[0.10] bg-[#0c0e13]/95 p-4 text-xs text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_22px_58px_rgba(0,0,0,0.72)] backdrop-blur-md"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300">
            MCP-to-UI · Dynamic A2UI Projection
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#94a3b8]">
            Synthesizes interactive forms &amp; F1–F10 hotbar actions from any Aither pack or MCP tool schema
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            data-mcp-policy-badge="true"
            className="rounded-full border border-white/[0.10] bg-[#090b10] px-2.5 py-0.5 font-mono text-[10px] tabular-nums text-[#cbd5e1]"
          >
            org:{activeGatePreview.org} · {activeGatePreview.trustTier}
          </span>
          {via && (
            <span className="rounded-full border border-sky-400/35 bg-sky-500/12 px-2.5 py-0.5 font-mono text-[10px] text-sky-200">
              {via}
            </span>
          )}
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        <input
          value={pack}
          onChange={(e) => setPack(e.target.value)}
          placeholder="pack (e.g. salescompel)"
          aria-label="MCP pack name"
          className="w-36 rounded-lg border border-white/[0.10] bg-[#07080b] px-2.5 py-1.5 font-mono text-[11.5px] text-[#f1f5f9] placeholder:text-[#7b8ba1] transition-[border-color,box-shadow] duration-[140ms] focus:border-sky-400/60 focus:outline-none focus:ring-2 focus:ring-sky-400/15"
        />
        <input
          value={tool}
          onChange={(e) => setTool(e.target.value)}
          placeholder="tool_name (e.g. deals.list)"
          aria-label="MCP tool name"
          className="min-w-[140px] flex-1 rounded-lg border border-white/[0.10] bg-[#07080b] px-2.5 py-1.5 font-mono text-[11.5px] text-[#f1f5f9] placeholder:text-[#7b8ba1] transition-[border-color,box-shadow] duration-[140ms] focus:border-sky-400/60 focus:outline-none focus:ring-2 focus:ring-sky-400/15"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => void project(pack, tool)}
          className="rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-950 transition-[opacity,transform] duration-[140ms] hover:opacity-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-50"
          style={{ backgroundColor: accentHex }}
        >
          {loading ? 'Projecting…' : 'Project MCP UI'}
        </button>
      </div>
      {error && (
        <div
          role="alert"
          className="mb-2.5 rounded-xl border border-amber-400/30 bg-amber-500/[0.09] px-3 py-2 font-mono text-[11px] text-amber-100"
        >
          {error}
        </div>
      )}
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
          className="mt-2.5 space-y-2 rounded-xl border border-rose-400/35 bg-rose-500/[0.09] p-3 font-mono text-[10.5px] text-rose-100"
        >
          <div className="font-semibold text-rose-50">T2 Decision Card Approval Required</div>
          <div className="text-rose-200/90">{t2Pending.reason}</div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={t2CardId}
              onChange={(e) => setT2CardId(e.target.value)}
              placeholder={t2Pending.cardId}
              aria-label="Decision Card ID"
              className="w-40 rounded-lg border border-rose-400/35 bg-[#07080b]/85 px-2.5 py-1 text-[#f1f5f9] focus:border-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-400/20"
            />
            <label className="flex cursor-pointer items-center gap-1.5 text-rose-100">
              <input
                type="checkbox"
                checked={t2Confirm}
                onChange={(e) => setT2Confirm(e.target.checked)}
                className="accent-rose-400"
              />
              <span>Confirm approval</span>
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
              className="rounded-lg border border-rose-400/45 bg-rose-500/25 px-2.5 py-1 font-semibold text-white transition-[background-color,transform] duration-[140ms] hover:bg-rose-500/35 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-40"
            >
              Approve &amp; Run
            </button>
          </div>
        </div>
      )}
      {invokeResult?.result_a2uiSource && (
        <div
          data-mcp-panel-result="true"
          className="mt-2.5 rounded-xl border border-sky-400/25 bg-[#090b10]/90 p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-sky-300">
            <span className="truncate">
              Result Surface · {invokeResult.pack}.{invokeResult.tool}
            </span>
            {invokeResult.receipt_id && <span className="shrink-0 tabular-nums text-[#94a3b8]">receipt: {invokeResult.receipt_id}</span>}
          </div>
          <A2uiBlock
            source={invokeResult.result_a2uiSource}
            onEvent={(txt, msg) => onActionResult?.(txt, msg)}
          />
        </div>
      )}
      {hotbar.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10.5px]">
          <span className="text-[#7b8ba1]">Hotbar:</span>
          {hotbar.slice(0, 6).map((h, i) => (
            <button
              key={i}
              type="button"
              disabled={invoking}
              onClick={() => triggerHotbarAction(h)}
              className="rounded-[6px] border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-sky-200 transition-[background-color,border-color,transform] duration-[140ms] hover:border-sky-400/50 hover:bg-sky-500/20 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45"
            >
              {h.key || `F${i + 1}`} · {h.label || h.actionName}
            </button>
          ))}
        </div>
      )}
      {lastEvent && (
        <div className="mt-2 font-mono text-[10.5px] text-sky-300/90">
          {invoking ? 'Invoking… ' : ''}
          {lastEvent}
        </div>
      )}
    </div>
  )
})

export const McpUiPanel = McpUiProjectorCard
