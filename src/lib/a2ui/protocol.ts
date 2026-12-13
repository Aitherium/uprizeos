/**
 * A2UI v0.9 (https://a2ui.org/specification/v0.9-a2ui/, v0.9.1): an agent describes UI as JSON
 * messages and the client renders it from a CATALOG of known components, so no agent-written
 * code ever runs. This module is the renderer-agnostic half: parse, validate, apply messages to
 * per-surface state, resolve data bindings, build the client->server action / error messages.
 *
 * Malformed input never throws to the UI: every problem becomes an A2uiError (VALIDATION_FAILED,
 * with a JSON Pointer path) that the chat shows inline and can send back to the agent.
 */

export const A2UI_VERSION = 'v0.9'
export const BASIC_CATALOG_ID = 'https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json'
export const SUPPORTED_CATALOG_IDS = [BASIC_CATALOG_ID] as const

/** The Basic catalog's components (spec v0.9) and the props each one reads. */
export const BASIC_COMPONENTS: Record<string, readonly string[]> = {
  Text: ['text', 'variant'],
  Button: ['text', 'action', 'checks', 'variant', 'child'],
  TextField: ['value', 'label', 'checks', 'placeholder', 'variant'],
  CheckBox: ['value', 'label'],
  ChoicePicker: ['value', 'options', 'variant', 'label'],
  Row: ['children', 'justify', 'align'],
  Column: ['children', 'justify', 'align'],
  List: ['children', 'direction'],
  Card: ['child'],
  Image: ['url', 'alt', 'fit'],
  Icon: ['name'],
  DateTimeInput: ['value', 'label', 'enableDate', 'enableTime'],
  Slider: ['value', 'min', 'max', 'label'],
  Divider: ['axis'],
  Tabs: ['tabs', 'children'],
}

const MAX_COMPONENTS = 500
const MAX_SOURCE_CHARS = 200_000

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json }
export interface PathRef { path: string }
export type Dynamic = Json | PathRef

export interface A2uiComponent {
  id: string
  component: string
  [prop: string]: unknown
}

export interface ChildTemplate { componentId: string; path: string }
export type ChildList = string[] | ChildTemplate

export interface Surface {
  surfaceId: string
  catalogId: string
  sendDataModel: boolean
  theme?: Record<string, unknown>
  components: Map<string, A2uiComponent>
  data: Json
}

export interface A2uiError {
  code: 'VALIDATION_FAILED'
  surfaceId?: string
  path: string
  message: string
}

export type ServerMessage =
  | { version: string; createSurface: { surfaceId: string; catalogId: string; sendDataModel?: boolean; theme?: Record<string, unknown> } }
  | { version: string; updateComponents: { surfaceId: string; components: A2uiComponent[] } }
  | { version: string; updateDataModel: { surfaceId: string; path?: string; value?: Json } }
  | { version: string; deleteSurface: { surfaceId: string } }

export interface ActionMessage {
  action: {
    name: string
    surfaceId: string
    sourceComponentId: string
    timestamp: string
    context: Record<string, Json>
  }
}

export interface ErrorMessage { error: A2uiError }

const KINDS = ['createSurface', 'updateComponents', 'updateDataModel', 'deleteSurface'] as const

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** One JSON message per line (JSONL), or a single JSON array of messages. */
export function parseSource(source: string): { messages: unknown[]; errors: A2uiError[] } {
  const errors: A2uiError[] = []
  const text = (source || '').trim()
  if (!text) return { messages: [], errors: [{ code: 'VALIDATION_FAILED', path: '', message: 'Empty A2UI block' }] }
  if (text.length > MAX_SOURCE_CHARS) {
    return { messages: [], errors: [{ code: 'VALIDATION_FAILED', path: '', message: `A2UI block over ${MAX_SOURCE_CHARS} characters` }] }
  }
  if (text.startsWith('[')) {
    try {
      const arr = JSON.parse(text)
      if (Array.isArray(arr)) return { messages: arr, errors }
    } catch { /* fall through to JSONL, which reports the line */ }
  }
  const messages: unknown[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    const l = line.trim()
    if (!l) return
    try {
      messages.push(JSON.parse(l))
    } catch (e) {
      errors.push({ code: 'VALIDATION_FAILED', path: `/line/${i + 1}`, message: `Line ${i + 1} is not JSON: ${(e as Error).message}` })
    }
  })
  return { messages, errors }
}

function validateChildren(v: unknown, at: string, errs: A2uiError[], sid: string) {
  if (Array.isArray(v)) {
    v.forEach((c, i) => { if (typeof c !== 'string') errs.push(err(sid, `${at}/${i}`, 'child ids must be strings')) })
  } else if (isObj(v)) {
    if (typeof v.componentId !== 'string' || typeof v.path !== 'string') {
      errs.push(err(sid, at, 'a child template needs componentId and path'))
    }
  } else {
    errs.push(err(sid, at, 'children must be a list of ids or a {componentId, path} template'))
  }
}

function err(surfaceId: string | undefined, path: string, message: string): A2uiError {
  return { code: 'VALIDATION_FAILED', surfaceId, path, message }
}

/** Shape check for one component against the Basic catalog. */
export function validateComponent(c: unknown, at: string, sid: string): A2uiError[] {
  const errs: A2uiError[] = []
  if (!isObj(c)) return [err(sid, at, 'a component must be an object')]
  if (typeof c.id !== 'string' || !c.id) errs.push(err(sid, `${at}/id`, 'id must be a non-empty string'))
  if (typeof c.component !== 'string' || !(c.component in BASIC_COMPONENTS)) {
    errs.push(err(sid, `${at}/component`, `unknown component ${JSON.stringify(c.component)}; the catalog has ${Object.keys(BASIC_COMPONENTS).join(', ')}`))
    return errs
  }
  if ('children' in c) validateChildren(c.children, `${at}/children`, errs, sid)
  if ('child' in c && typeof c.child !== 'string') errs.push(err(sid, `${at}/child`, 'child must be a component id'))
  if (c.component === 'ChoicePicker' && !Array.isArray(c.options)) errs.push(err(sid, `${at}/options`, 'ChoicePicker needs options'))
  if (c.component === 'Button' && 'action' in c) {
    const a = c.action as Record<string, unknown>
    const ev = isObj(a) ? a.event : undefined
    if (!isObj(ev) || typeof ev.name !== 'string' || !ev.name) errs.push(err(sid, `${at}/action`, 'Button action needs event.name'))
  }
  return errs
}

/** Envelope check for one server message. Returns the typed message or the errors. */
export function validateMessage(m: unknown, index: number): { msg?: ServerMessage; errors: A2uiError[] } {
  const at = `/messages/${index}`
  if (!isObj(m)) return { errors: [err(undefined, at, 'a message must be an object')] }
  const kinds = KINDS.filter((k) => k in m)
  if (kinds.length !== 1) {
    return { errors: [err(undefined, at, `a message needs exactly one of ${KINDS.join(', ')}`)] }
  }
  // "v0.9" per spec; a model often drops the "v" ("0.9"), which means the same version.
  if (typeof m.version !== 'string' || !/^v?0\.9(\.|$)/.test(m.version)) {
    return { errors: [err(undefined, `${at}/version`, `version must be ${A2UI_VERSION}`)] }
  }
  const kind = kinds[0]
  const body = m[kind]
  if (!isObj(body) || typeof body.surfaceId !== 'string' || !body.surfaceId) {
    return { errors: [err(undefined, `${at}/${kind}/surfaceId`, 'surfaceId is required')] }
  }
  const sid = body.surfaceId
  const errors: A2uiError[] = []
  if (kind === 'createSurface') {
    if (typeof body.catalogId !== 'string') errors.push(err(sid, `${at}/createSurface/catalogId`, 'catalogId is required'))
    else if (!(SUPPORTED_CATALOG_IDS as readonly string[]).includes(body.catalogId)) {
      errors.push(err(sid, `${at}/createSurface/catalogId`, `unsupported catalog; this client supports ${SUPPORTED_CATALOG_IDS.join(', ')}`))
    }
  } else if (kind === 'updateComponents') {
    if (!Array.isArray(body.components)) errors.push(err(sid, `${at}/updateComponents/components`, 'components must be a list'))
    else {
      if (body.components.length > MAX_COMPONENTS) errors.push(err(sid, `${at}/updateComponents/components`, `over ${MAX_COMPONENTS} components`))
      body.components.forEach((c, i) => errors.push(...validateComponent(c, `${at}/updateComponents/components/${i}`, sid)))
    }
  } else if (kind === 'updateDataModel') {
    if ('path' in body && typeof body.path !== 'string') errors.push(err(sid, `${at}/updateDataModel/path`, 'path must be a JSON Pointer string'))
  }
  return errors.length ? { errors } : { msg: m as unknown as ServerMessage, errors }
}

// ── JSON Pointer ───────────────────────────────────────────────────────────

function tokens(pointer: string): string[] {
  if (!pointer || pointer === '/') return []
  return pointer.replace(/^\//, '').split('/').map((t) => t.replace(/~1/g, '/').replace(/~0/g, '~'))
}

export function getAt(data: Json, pointer: string): Json | undefined {
  let cur: Json | undefined = data
  for (const t of tokens(pointer)) {
    if (Array.isArray(cur)) cur = cur[Number(t)]
    else if (isObj(cur)) cur = (cur as Record<string, Json>)[t]
    else return undefined
  }
  return cur
}

/** Immutable set; value undefined removes the key. Creates objects along the way. */
export function setAt(data: Json, pointer: string, value: Json | undefined): Json {
  const ts = tokens(pointer)
  if (!ts.length) return value === undefined ? {} : value
  const [head, ...rest] = ts
  const restPtr = rest.length ? '/' + rest.join('/') : ''
  if (Array.isArray(data)) {
    const copy = data.slice()
    const i = Number(head)
    const next = setAt(copy[i] ?? {}, restPtr, value)
    if (value === undefined && !rest.length) copy.splice(i, 1)
    else copy[i] = next
    return copy
  }
  const obj: Record<string, Json> = isObj(data) ? { ...(data as Record<string, Json>) } : {}
  if (value === undefined && !rest.length) { delete obj[head]; return obj }
  obj[head] = setAt(obj[head] ?? {}, restPtr, value)
  return obj
}

/** A relative path resolves inside the current template item (scope), an absolute one at root. */
export function absolutePath(path: string, scope = ''): string {
  if (path.startsWith('/')) return path
  return `${scope}/${path}`.replace(/\/+/g, '/')
}

export function isPathRef(v: unknown): v is PathRef {
  return isObj(v) && typeof v.path === 'string' && Object.keys(v).length === 1
}

/** A literal, a {path} binding, or (unsupported) a function call, which resolves to undefined. */
export function resolve(v: unknown, data: Json, scope = ''): Json | undefined {
  if (isPathRef(v)) return getAt(data, absolutePath(v.path, scope))
  if (isObj(v) && 'call' in v) return undefined
  return v as Json
}

export function resolveText(v: unknown, data: Json, scope = ''): string {
  const r = resolve(v, data, scope)
  if (r === undefined || r === null) return ''
  return typeof r === 'string' ? r : typeof r === 'object' ? JSON.stringify(r) : String(r)
}

// ── Surface state ──────────────────────────────────────────────────────────

export class SurfaceStore {
  readonly surfaces = new Map<string, Surface>()

  /** Apply one validated message. Returns errors for messages that reference unknown surfaces. */
  apply(m: ServerMessage): A2uiError[] {
    if ('createSurface' in m) {
      const b = m.createSurface
      this.surfaces.set(b.surfaceId, {
        surfaceId: b.surfaceId, catalogId: b.catalogId, sendDataModel: !!b.sendDataModel,
        theme: b.theme, components: new Map(), data: {},
      })
      return []
    }
    if ('deleteSurface' in m) { this.surfaces.delete(m.deleteSurface.surfaceId); return [] }
    const sid = 'updateComponents' in m ? m.updateComponents.surfaceId : m.updateDataModel.surfaceId
    const s = this.surfaces.get(sid)
    if (!s) return [err(sid, '', `surface ${sid} was never created (send createSurface first)`)]
    if ('updateComponents' in m) {
      for (const c of m.updateComponents.components) s.components.set(c.id, c)
    } else {
      const b = m.updateDataModel
      s.data = setAt(s.data, b.path || '/', 'value' in b ? (b.value as Json) : undefined)
    }
    return []
  }

  setData(surfaceId: string, pointer: string, value: Json) {
    const s = this.surfaces.get(surfaceId)
    if (s) s.data = setAt(s.data, pointer, value)
  }
}

/** Every component id reachable from root must exist; report dangling references once. */
export function danglingRefs(s: Surface): A2uiError[] {
  const out: A2uiError[] = []
  if (!s.components.has('root')) out.push(err(s.surfaceId, '/components', 'no component has id "root"'))
  for (const c of s.components.values()) {
    const refs: string[] = []
    if (Array.isArray(c.children)) refs.push(...(c.children as string[]))
    else if (isObj(c.children) && typeof c.children.componentId === 'string') refs.push(c.children.componentId)
    if (typeof c.child === 'string') refs.push(c.child)
    for (const r of refs) if (!s.components.has(r)) out.push(err(s.surfaceId, `/components/${c.id}`, `${c.id} references missing component ${r}`))
  }
  return out
}

/** Parse + validate + apply a whole block. Never throws. */
export function load(source: string): { store: SurfaceStore; errors: A2uiError[] } {
  const store = new SurfaceStore()
  const { messages, errors } = parseSource(source)
  messages.forEach((m, i) => {
    const v = validateMessage(m, i)
    if (v.msg) errors.push(...store.apply(v.msg))
    else errors.push(...v.errors)
  })
  for (const s of store.surfaces.values()) errors.push(...danglingRefs(s))
  return { store, errors }
}

// ── Client -> server ───────────────────────────────────────────────────────

/** Resolve a Button's event context against the surface data (relative to the item scope). */
export function buildAction(s: Surface, c: A2uiComponent, scope = '', now = new Date()): ActionMessage | null {
  const action = c.action as { event?: { name?: string; context?: Record<string, unknown> } } | undefined
  const ev = action?.event
  if (!ev?.name) return null
  const context: Record<string, Json> = {}
  for (const [k, v] of Object.entries(ev.context || {})) {
    const r = resolve(v, s.data, scope)
    if (r !== undefined) context[k] = r
  }
  return { action: { name: ev.name, surfaceId: s.surfaceId, sourceComponentId: c.id, timestamp: now.toISOString(), context } }
}

/** Client-side checks the client can evaluate: required, email. Unknown calls pass. */
export function failedChecks(c: A2uiComponent, data: Json, scope = ''): string[] {
  const out: string[] = []
  const checks = Array.isArray(c.checks) ? c.checks : []
  for (const ch of checks as Array<Record<string, unknown>>) {
    const args = (ch?.args || {}) as Record<string, unknown>
    const val = resolve(args.value, data, scope)
    const msg = typeof ch?.message === 'string' ? ch.message : 'Invalid value'
    if (ch?.call === 'required' && (val === undefined || val === null || val === '')) out.push(msg)
    if (ch?.call === 'email' && typeof val === 'string' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) out.push(msg)
  }
  return out
}

export function errorMessage(e: A2uiError): ErrorMessage { return { error: e } }
