import type {
  Deal,
  GidoraIssue,
  HydraOpsBriefResponse,
  SereneHrEmployee,
  SereneHrOnboardingItem,
  SereneHrPtoRequest,
  ServidoraIncident,
  SophidoraPage,
  WhisperwellMessage,
  WhisperwellStream,
} from './platform-bridge'

export interface OpenawContextConfig {
  apiBase: string
  slug: string
  token?: string
}

const DEFAULT_API_BASE = 'https://www.openaw.org'
const DEFAULT_SLUG = 'aitherium'

let runtimeCtx: OpenawContextConfig = {
  apiBase: DEFAULT_API_BASE,
  slug: DEFAULT_SLUG,
}

export function setOpenawContext(next: Partial<OpenawContextConfig>): OpenawContextConfig {
  runtimeCtx = {
    apiBase: (next.apiBase || runtimeCtx.apiBase || DEFAULT_API_BASE).replace(/\/+$/, ''),
    slug: (next.slug || runtimeCtx.slug || DEFAULT_SLUG).trim().toLowerCase(),
    token: next.token !== undefined ? next.token : runtimeCtx.token,
  }
  return runtimeCtx
}

export function getOpenawContext(): OpenawContextConfig {
  if (typeof window !== 'undefined') {
    try {
      const sp = new URLSearchParams(window.location.search)
      const qApi = sp.get('openaw_api')?.trim()
      const qSlug = (sp.get('workspace') || sp.get('project') || sp.get('slug') || sp.get('org') || '').trim().toLowerCase()
      if (qApi || qSlug) {
        runtimeCtx = {
          ...runtimeCtx,
          ...(qApi ? { apiBase: qApi.replace(/\/+$/, '') } : {}),
          ...(qSlug ? { slug: qSlug } : {}),
        }
      }
    } catch {
      /* ignore URL parse errors */
    }
  }
  return runtimeCtx
}

async function tryParentWorkspaceFetch<T = Record<string, unknown>>(
  path: string,
  method: string,
  body: unknown,
  timeoutMs: number,
): Promise<{ ok: boolean; status: number; data: T; error?: string } | null> {
  if (typeof window === 'undefined' || window.self === window.top || typeof window.parent?.postMessage !== 'function') {
    return null
  }
  if (path.startsWith('http')) return null
  const requestId = `oaw_ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  return await new Promise((resolve) => {
    let done = false
    const finish = (val: { ok: boolean; status: number; data: T; error?: string } | null) => {
      if (done) return
      done = true
      window.removeEventListener('message', onMsg)
      clearTimeout(timer)
      resolve(val)
    }
    const onMsg = (ev: MessageEvent) => {
      if (!ev.origin || !/^(https:\/\/([a-z0-9-]+\.)?(openaw\.org|aitherium\.com)|https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/i.test(ev.origin)) return
      const d = ev.data as { type?: string; requestId?: string; ok?: boolean; status?: number; data?: unknown; error?: string } | null
      if (!d || (d.type !== 'openaw:workspace_fetch_result' && d.type !== 'openaw:workspace_result') || d.requestId !== requestId) return
      finish({
        ok: Boolean(d.ok),
        status: Number(d.status || (d.ok ? 200 : 500)),
        data: ((d.data && typeof d.data === 'object' ? d.data : {}) as T),
        error: d.error ? String(d.error) : undefined,
      })
    }
    const timer = setTimeout(() => finish(null), Math.min(timeoutMs, 2200))
    window.addEventListener('message', onMsg)
    try {
      window.parent.postMessage(
        {
          type: 'openaw:workspace_fetch',
          requestId,
          path,
          method,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          },
          body,
        },
        '*',
      )
    } catch {
      finish(null)
    }
  })
}

export async function openawFetch<T = Record<string, unknown>>(
  path: string,
  opts: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown; timeoutMs?: number } = {},
): Promise<{ ok: boolean; status: number; data: T; error?: string }> {
  const ctx = getOpenawContext()
  const url = path.startsWith('http') ? path : `${ctx.apiBase}${path.startsWith('/') ? path : `/${path}`}`
  const method = opts.method || (opts.body !== undefined ? 'POST' : 'GET')
  const bridged = await tryParentWorkspaceFetch<T>(path, method, opts.body, opts.timeoutMs ?? 6000)
  if (bridged && bridged.ok) return bridged
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  }
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (ctx.token) headers.Authorization = `Bearer ${ctx.token}`
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      mode: 'cors',
      cache: 'no-store',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 6000),
    })
    const ctype = (res.headers.get('content-type') || '').toLowerCase()
    const data = ctype.includes('application/json')
      ? ((await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string; detail?: string })
      : ({} as T & { ok?: boolean; error?: string; detail?: string })
    const ok = res.ok && data?.ok !== false
    return {
      ok,
      status: res.status,
      data,
      error: ok ? undefined : String(data?.detail || data?.error || `HTTP ${res.status}`),
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: {} as T,
      error: err instanceof Error ? err.message : 'OpenAW API unreachable',
    }
  }
}

export interface OpenawSearchResult {
  title: string
  url: string
  snippet: string
  source?: string
}

export async function searchOpenawLive(query: string): Promise<{
  ok: boolean
  answer?: string
  results: OpenawSearchResult[]
  source: 'openaw_api' | 'offline'
  error?: string
}> {
  const q = query.trim()
  if (!q) return { ok: false, results: [], source: 'offline', error: 'Empty query' }
  let r = await openawFetch<{
    answer?: string
    summary?: string
    results?: Array<{ title?: string; url?: string; snippet?: string; description?: string; source?: string }>
    items?: Array<{ title?: string; url?: string; snippet?: string; description?: string; source?: string }>
  }>('/api/search', { body: { query: q, mode: 'quick', synthesize: true }, timeoutMs: 8000 })
  if (!r.ok) {
    r = await openawFetch(`/api/search?q=${encodeURIComponent(q)}`, { timeoutMs: 6000 })
  }
  if (r.ok) {
    const raw = r.data.results || r.data.items || []
    return {
      ok: true,
      answer: r.data.answer || r.data.summary,
      results: raw.map((it) => ({
        title: String(it.title || it.url || 'Result'),
        url: String(it.url || ''),
        snippet: String(it.snippet || it.description || ''),
        source: it.source,
      })),
      source: 'openaw_api',
    }
  }
  return { ok: false, results: [], source: 'offline', error: r.error }
}

export interface OpenawFeedItem {
  id: string
  title: string
  body: string
  author: string
  space?: string
  created_at?: string
}

export async function fetchOpenawPublicFeed(): Promise<{
  ok: boolean
  items: OpenawFeedItem[]
  spaces: Array<{ slug: string; name: string; description?: string }>
}> {
  const [feedRes, wsRes] = await Promise.allSettled([
    openawFetch<{ posts?: Array<Record<string, unknown>>; items?: Array<Record<string, unknown>> }>('/api/posts?limit=12', {
      timeoutMs: 5000,
    }),
    openawFetch<{ workspaces?: Array<Record<string, unknown>>; projects?: Array<Record<string, unknown>> }>(
      '/api/workspaces?limit=12',
      { timeoutMs: 5000 },
    ),
  ])
  const items: OpenawFeedItem[] = []
  if (feedRes.status === 'fulfilled' && feedRes.value.ok) {
    const raw = feedRes.value.data.posts || feedRes.value.data.items || []
    for (const p of raw) {
      items.push({
        id: String(p.id || Math.random()),
        title: String(p.title || p.subject || 'OpenAW Post'),
        body: String(p.body || p.content || p.summary || ''),
        author: String(p.author_login || p.author || 'openaw'),
        space: p.space_slug ? String(p.space_slug) : p.project_slug ? String(p.project_slug) : undefined,
        created_at: p.created_at ? String(p.created_at) : undefined,
      })
    }
  }
  const spaces: Array<{ slug: string; name: string; description?: string }> = []
  if (wsRes.status === 'fulfilled' && wsRes.value.ok) {
    const raw = wsRes.value.data.workspaces || wsRes.value.data.projects || []
    for (const s of raw) {
      const slug = String(s.slug || '').trim()
      if (!slug) continue
      spaces.push({
        slug,
        name: String(s.name || s.title || slug),
        description: s.description ? String(s.description) : '',
      })
    }
  }
  return { ok: items.length > 0 || spaces.length > 0, items, spaces }
}

export interface OpenawHydraBundle {
  live: boolean
  slug: string
  brief?: HydraOpsBriefResponse
  incidents?: ServidoraIncident[]
  pages?: SophidoraPage[]
  streams?: WhisperwellStream[]
  messages?: WhisperwellMessage[]
  employees?: SereneHrEmployee[]
  pto?: SereneHrPtoRequest[]
  onboarding?: SereneHrOnboardingItem[]
  deals?: Deal[]
  issues?: GidoraIssue[]
  roles?: Array<{ id: string; name: string; plane?: string; status?: string; summary?: string }>
}

export async function fetchOpenawHydraBundle(slugOverride?: string): Promise<OpenawHydraBundle> {
  const ctx = getOpenawContext()
  const slug = (slugOverride || ctx.slug || DEFAULT_SLUG).trim().toLowerCase()
  const enc = encodeURIComponent(slug)

  const [
    briefRes,
    servRes,
    sophRes,
    wwSubRes,
    wwMsgRes,
    hrEmpRes,
    hrPtoRes,
    hrChkRes,
    crmRes,
    gidRes,
    rolesRes,
  ] = await Promise.allSettled([
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/hydra-ops/brief`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/servidora/portal`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/sophidora/articles`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/whisperwell/api/v1/users/me/subscriptions`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/whisperwell/api/v1/messages?num_before=30`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/serenehr/employees`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/serenehr/time-off/requests`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/serenehr/checklists`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/crm/deals`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/gidora/issues`),
    openawFetch<Record<string, unknown>>(`/api/projects/${enc}/uprize-roles`),
  ])

  let live = false
  const out: OpenawHydraBundle = { live: false, slug }

  if (briefRes.status === 'fulfilled' && briefRes.value.ok) {
    live = true
    const d = briefRes.value.data
    const t1 = Array.isArray(d.pending_t1_batch) ? (d.pending_t1_batch as Array<Record<string, unknown>>) : []
    const t2 = Array.isArray(d.urgent_t2_cards) ? (d.urgent_t2_cards as Array<Record<string, unknown>>) : []
    const t0 = Array.isArray(d.overnight_t0_receipts) ? (d.overnight_t0_receipts as Array<Record<string, unknown>>) : []
    out.brief = {
      ok: true,
      org: slug,
      mode: 'openaw_d1',
      t1_brief_cards: t1.map((c) => ({
        id: String(c.id || ''),
        title: String(c.title || c.playbook || 'T1 Card'),
        summary: String(c.summary || ''),
        hydra_head: String(c.hydra_head || 'hydra-ops'),
        status: String(c.status || 'pending'),
        created_at: c.created_at ? String(c.created_at) : undefined,
      })),
      t2_decision_cards: t2.map((c) => ({
        id: String(c.id || ''),
        approval_card_id: String(c.approval_card_id || c.id || ''),
        title: String(c.title || c.playbook || 'T2 Decision'),
        summary: String(c.summary || ''),
        hydra_head: String(c.hydra_head || 'hydra-ops'),
        risk_reason: String(c.risk_reason || 'Fail-closed T2 review'),
        status: String(c.status || 'pending'),
        created_at: c.created_at ? String(c.created_at) : undefined,
      })),
      t0_receipts: t0.map((r) => ({
        id: String(r.id || ''),
        receipt_id: String(r.id || ''),
        action: String(r.playbook || r.action || 'autopilot'),
        hydra_head: r.hydra_head ? String(r.hydra_head) : undefined,
        summary: String(r.summary || r.status || 'Executed'),
        sha256: r.receipt_hash ? String(r.receipt_hash) : r.sha256 ? String(r.sha256) : undefined,
        reversible: r.status !== 'rolled_back',
        rolled_back: r.status === 'rolled_back',
        created_at: String(r.created_at || new Date().toISOString()),
      })),
    }
  }

  if (servRes.status === 'fulfilled' && servRes.value.ok) {
    live = true
    const incs = Array.isArray(servRes.value.data.incidents) ? (servRes.value.data.incidents as Array<Record<string, unknown>>) : []
    out.incidents = incs.map((i) => ({
      id: String(i.id || i.number || ''),
      number: String(i.number || 'INC0001'),
      short_description: String(i.short_description || ''),
      description: String(i.description || ''),
      priority: String(i.priority || 'P2') as ServidoraIncident['priority'],
      state: String(i.state || 'new') as ServidoraIncident['state'],
      category: String(i.category || 'software'),
      assigned_to: String(i.assigned_to || 'ops'),
      linked_gidora_key: i.linked_gidora_key ? String(i.linked_gidora_key) : undefined,
      created_at: i.created_at ? String(i.created_at) : undefined,
    }))
  }

  if (sophRes.status === 'fulfilled' && sophRes.value.ok) {
    live = true
    const arts = Array.isArray(sophRes.value.data.articles) ? (sophRes.value.data.articles as Array<Record<string, unknown>>) : []
    out.pages = arts.map((a) => ({
      id: String(a.id || a.article_number || ''),
      space_key: String(a.space_key || 'KB'),
      title: String(a.title || ''),
      body_markdown: String(a.body_md || a.excerpt || a.summary || ''),
      version: Number(a.version || 1),
      author: String(a.author_login || 'openaw'),
      created_at: a.created_at ? String(a.created_at) : undefined,
    }))
  }

  if (wwSubRes.status === 'fulfilled' && wwSubRes.value.ok) {
    live = true
    const subs = Array.isArray(wwSubRes.value.data.subscriptions)
      ? (wwSubRes.value.data.subscriptions as Array<Record<string, unknown>>)
      : []
    out.streams = subs.map((s) => ({
      id: String(s.stream_id || s.id || s.name || ''),
      name: `#${String(s.name || 'general').replace(/^#/, '')}`,
      description: s.description ? String(s.description) : '',
    }))
  }

  if (wwMsgRes.status === 'fulfilled' && wwMsgRes.value.ok) {
    live = true
    const msgs = Array.isArray(wwMsgRes.value.data.messages) ? (wwMsgRes.value.data.messages as Array<Record<string, unknown>>) : []
    out.messages = msgs.map((m) => ({
      id: String(m.id || ''),
      stream: `#${String(m.display_recipient || m.stream_name || 'general').replace(/^#/, '')}`,
      topic: String(m.subject || m.topic || 'general'),
      sender: String(m.sender_full_name || m.sender_email || 'openaw'),
      content: String(m.content || ''),
      created_at: m.timestamp ? new Date(Number(m.timestamp) * 1000).toISOString() : '',
    }))
  }

  if (hrEmpRes.status === 'fulfilled' && hrEmpRes.value.ok) {
    live = true
    const emps = Array.isArray(hrEmpRes.value.data.employees) ? (hrEmpRes.value.data.employees as Array<Record<string, unknown>>) : []
    out.employees = emps.map((e) => ({
      id: String(e.id || e.employee_number || ''),
      name: String(e.full_name || `${e.first_name || ''} ${e.last_name || ''}`.trim() || 'Member'),
      email: String(e.work_email || ''),
      role: String(e.job_title || e.title || 'Member'),
      department: String(e.department || 'Operations'),
      start_date: String(e.start_date || new Date().toISOString().slice(0, 10)),
      status: String(e.status || 'active'),
    }))
  }

  if (hrPtoRes.status === 'fulfilled' && hrPtoRes.value.ok) {
    live = true
    const reqs = Array.isArray(hrPtoRes.value.data.requests) ? (hrPtoRes.value.data.requests as Array<Record<string, unknown>>) : []
    out.pto = reqs.map((r) => ({
      id: String(r.id || ''),
      employee_id: String(r.employee_id || ''),
      employee_name: r.employee_name ? String(r.employee_name) : undefined,
      start_date: String(r.start_date || ''),
      end_date: String(r.end_date || ''),
      reason: String(r.note || r.reason || 'PTO'),
      status: (String(r.status || 'requested') === 'requested'
        ? 'pending'
        : String(r.status || 'pending')) as SereneHrPtoRequest['status'],
    }))
  }

  if (hrChkRes.status === 'fulfilled' && hrChkRes.value.ok) {
    live = true
    const chks = Array.isArray(hrChkRes.value.data.checklists)
      ? (hrChkRes.value.data.checklists as Array<Record<string, unknown>>)
      : []
    out.onboarding = chks.map((c) => ({
      id: String(c.id || ''),
      employee_id: String(c.employee_id || 'EMP-1'),
      employee_name: String(c.title || 'Checklist'),
      step: String(c.kind || 'onboarding'),
      owner_head: String(c.servidora_ticket_ref || 'serenehr'),
      status: String(c.status || 'pending'),
    }))
  }

  if (crmRes.status === 'fulfilled' && crmRes.value.ok) {
    live = true
    const ds = Array.isArray(crmRes.value.data.deals) ? (crmRes.value.data.deals as Array<Record<string, unknown>>) : []
    out.deals = ds.map((d) => ({
      id: String(d.id || ''),
      name: String(d.name || d.title || 'Deal'),
      account_name: d.account_name ? String(d.account_name) : undefined,
      amount: Number(d.amount || 0),
      currency: String(d.currency || 'USD'),
      stage: String(d.stage || 'prospecting'),
      close_date: d.close_date ? String(d.close_date) : undefined,
    }))
  }

  if (gidRes.status === 'fulfilled' && gidRes.value.ok) {
    live = true
    const is = Array.isArray(gidRes.value.data.issues) ? (gidRes.value.data.issues as Array<Record<string, unknown>>) : []
    out.issues = is.map((i) => ({
      id: String(i.id || i.issue_key || ''),
      issue_key: String(i.issue_key || i.key || 'GID-1'),
      project: String(i.project || 'HYDRA'),
      title: String(i.title || ''),
      description: String(i.description || ''),
      issue_type: String(i.issue_type || 'task'),
      status: String(i.status || 'todo') as GidoraIssue['status'],
      priority: String(i.priority || 'medium') as GidoraIssue['priority'],
      sprint: String(i.sprint || 'Current'),
      assignee: String(i.assignee || 'unassigned'),
    }))
  }

  if (rolesRes.status === 'fulfilled' && rolesRes.value.ok) {
    live = true
    const rs = Array.isArray(rolesRes.value.data.roles) ? (rolesRes.value.data.roles as Array<Record<string, unknown>>) : []
    out.roles = rs.map((r) => ({
      id: String(r.id || ''),
      name: String(r.name || r.id || 'Role'),
      plane: r.plane ? String(r.plane) : undefined,
      status: r.status ? String(r.status) : undefined,
      summary: r.description ? String(r.description) : undefined,
    }))
  }

  out.live = live
  return out
}


export interface DeployedProjectEntry {
  id: string
  slug: string
  title: string
  summary: string
  url?: string
  htmlSource?: string
  a2uiSource?: string
  status: 'project' | 'completed'
  updatedAt?: string
}

export async function fetchOpenawWfpApps(slugOverride?: string): Promise<DeployedProjectEntry[]> {
  const ctx = getOpenawContext()
  const slug = (slugOverride || ctx.slug || DEFAULT_SLUG).trim().toLowerCase()
  const r = await openawFetch<{ apps?: Array<Record<string, unknown>>; items?: Array<Record<string, unknown>> }>(
    `/api/projects/${encodeURIComponent(slug)}/wfp/apps`,
    { timeoutMs: 4500 },
  )
  if (!r.ok) return []
  const raw = r.data.apps || r.data.items || []
  return raw
    .map((a) => ({
      id: String(a.id || a.script_name || a.slug || ''),
      slug: String(a.script_name || a.slug || a.id || ''),
      title: String(a.title || a.name || a.script_name || 'Build App'),
      summary: String(a.description || a.prompt || 'OpenAW Build App'),
      url: a.url ? String(a.url) : undefined,
      htmlSource: a.html_source ? String(a.html_source) : undefined,
      a2uiSource: a.a2ui_source ? String(a.a2ui_source) : undefined,
      status: (String(a.status || '') === 'completed' ? 'completed' : 'project') as 'project' | 'completed',
      updatedAt: a.updated_at ? String(a.updated_at) : undefined,
    }))
    .filter((a) => Boolean(a.id))
}
