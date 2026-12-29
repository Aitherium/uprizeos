import { NextRequest, NextResponse } from 'next/server'
import {
  A2UI_VERSION,
  BASIC_CATALOG_ID,
  load as loadA2ui,
  type A2uiComponent,
  type Json,
  type ServerMessage,
} from '@/lib/a2ui/protocol'

export const dynamic = 'force-dynamic'

// Simple in-memory IP sliding-window rate limiter (40 UI generations / min per IP)
const BUCKET_WINDOW_MS = 60_000
const BUCKET_LIMIT = 40
const ipBuckets = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(req: NextRequest): { allowed: boolean; retryAfter: number } {
  const fwd = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'local'
  const ip = fwd.split(',')[0].trim() || 'local'
  const now = Date.now()
  const entry = ipBuckets.get(ip)
  if (!entry || now > entry.resetAt) {
    ipBuckets.set(ip, { count: 1, resetAt: now + BUCKET_WINDOW_MS })
    return { allowed: true, retryAfter: 0 }
  }
  if (entry.count >= BUCKET_LIMIT) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) }
  }
  entry.count += 1
  return { allowed: true, retryAfter: 0 }
}

interface GenerateUiRequest {
  prompt?: string
  verb?: string
  surfaceId?: string
  action?: {
    name?: string
    sourceComponentId?: string
    context?: Record<string, unknown>
  }
  dataModel?: Record<string, unknown>
}

interface ExtractedAction {
  id: string
  label: string
  actionName: string
  hint: string
}

const VERB_ACCENT: Record<string, string> = {
  shop: '#34D399',
  create: '#F472B6',
  research: '#38BDF8',
  news: '#F97316',
  watch: '#10B981',
  listen: '#A78BFA',
  read: '#38BDF8',
  fix: '#F59E0B',
  locate: '#F97316',
  social: '#EC4899',
  finance: '#10B981',
}

function inferVerb(prompt: string, explicit?: string): string {
  if (explicit && VERB_ACCENT[explicit]) return explicit
  const p = prompt.toLowerCase()
  if (/(budget|finance|money|runway|expense|tax|salary|invest|savings|loan|mortgage)/.test(p)) return 'finance'
  if (/(buy|shop|compare|price|deal|laptop|monitor|headphones|gear|cart|wishlist)/.test(p)) return 'shop'
  if (/(news|headline|briefing|world|alert|breaking|osint)/.test(p)) return 'news'
  if (/(watch|video|stream|movie|show|youtube|twitch|anime)/.test(p)) return 'watch'
  if (/(listen|music|podcast|playlist|audio|focus|ambient|radio)/.test(p)) return 'listen'
  if (/(read|book|article|paper|summary|digest|pdf)/.test(p)) return 'read'
  if (/(fix|debug|bug|error|repair|troubleshoot|diagnose|slow|broken)/.test(p)) return 'fix'
  if (/(map|locate|trip|travel|route|flight|hotel|weather|city)/.test(p)) return 'locate'
  if (/(social|post|tweet|linkedin|thread|reply|caption|dm)/.test(p)) return 'social'
  if (/(research|study|cite|dossier|fact|compare|benchmark|paper|arxiv)/.test(p)) return 'research'
  if (/(create|design|build|write|draft|note|todo|checklist|task|timer|plan)/.test(p)) return 'create'
  return 'create'
}

function makeTitle(prompt: string, verb: string): string {
  const cleaned = prompt
    .replace(/^(?:generate|build|create|make|open|show|give me|i need|can you)\s+(?:an?\s+)?(?:interactive\s+|dynamic\s+)?/i, '')
    .replace(/[.?!]+$/, '')
    .trim()
  if (!cleaned) return `${verb[0].toUpperCase()}${verb.slice(1)} Studio`
  const short = cleaned.length > 36 ? `${cleaned.slice(0, 35)}…` : cleaned
  return short[0].toUpperCase() + short.slice(1)
}

function extractActionsFromMessages(messages: ServerMessage[]): ExtractedAction[] {
  const out: ExtractedAction[] = []
  for (const m of messages) {
    if ('updateComponents' in m && Array.isArray(m.updateComponents.components)) {
      for (const c of m.updateComponents.components) {
        if (c.component === 'Button') {
          const label = typeof c.text === 'string' && c.text.trim() ? c.text.trim() : c.id
          const actObj = c.action as { event?: { name?: string }; name?: string } | undefined
          const actionName =
            (actObj?.event && typeof actObj.event.name === 'string' && actObj.event.name) ||
            (typeof actObj?.name === 'string' && actObj.name) ||
            c.id
          out.push({
            id: c.id,
            label: label.slice(0, 18),
            actionName,
            hint: `Run "${label}"`,
          })
        }
      }
    }
  }
  return out.slice(0, 8)
}

function buildDynamicFallbackA2ui(
  prompt: string,
  verb: string,
  surfaceId: string,
  action?: GenerateUiRequest['action'],
  prevData?: Record<string, unknown>,
): { title: string; subtitle: string; messages: ServerMessage[] } {
  const title = makeTitle(prompt, verb)
  const actName = action?.name || ''
  const actCtx = (action?.context || {}) as Record<string, Json>
  const prev = (prevData || {}) as Record<string, Json>
  const statusNote = actName
    ? `Executed "${actName}" at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
    : 'Generated live via A2UI v0.9 — edit controls or use F1–F10.'

  const wrap = (components: A2uiComponent[], data: Record<string, Json>, subtitle: string) => ({
    title,
    subtitle,
    messages: [
      {
        version: A2UI_VERSION,
        createSurface: { surfaceId, catalogId: BASIC_CATALOG_ID, sendDataModel: true },
      },
      {
        version: A2UI_VERSION,
        updateComponents: { surfaceId, components },
      },
      {
        version: A2UI_VERSION,
        updateDataModel: { surfaceId, value: data },
      },
    ] as ServerMessage[],
  })

  if (verb === 'finance') {
    const income = Number(actCtx.income ?? prev.income ?? 8500)
    const fixed = Number(actCtx.fixed ?? prev.fixed ?? 3400)
    const savingsTarget = Number(actCtx.savingsPct ?? prev.savingsPct ?? 30)
    const savings = Math.round((income * savingsTarget) / 100)
    const discretionary = Math.max(0, income - fixed - savings)
    const runwayMonths = Math.max(1, Math.round((savings * 12) / Math.max(1, fixed)))
    const summary =
      actName === 'stress_test'
        ? `Stress test (-20% income): $${Math.max(0, Math.round(income * 0.8) - fixed).toLocaleString()}/mo net buffer · ${Math.max(1, runwayMonths - 2)} mo runway.`
        : `Monthly free cash: $${discretionary.toLocaleString()} · Auto-save: $${savings.toLocaleString()}/mo (${savingsTarget}%) · 12m reserve: $${(savings * 12).toLocaleString()}.`

    return wrap(
      [
        { id: 'root', component: 'Column', children: ['hdr', 'sub', 'card_inputs', 'card_out', 'actions'] },
        { id: 'hdr', component: 'Text', variant: 'h1', text: title },
        { id: 'sub', component: 'Text', variant: 'caption', text: statusNote },
        { id: 'card_inputs', component: 'Card', child: 'in_col' },
        { id: 'in_col', component: 'Column', children: ['s_inc', 's_fix', 's_sav', 'chk_auto'] },
        { id: 's_inc', component: 'Slider', label: 'Monthly Income ($)', min: 2000, max: 30000, value: { path: '/income' } },
        { id: 's_fix', component: 'Slider', label: 'Fixed Costs ($)', min: 500, max: 18000, value: { path: '/fixed' } },
        { id: 's_sav', component: 'Slider', label: 'Savings Target (%)', min: 5, max: 70, value: { path: '/savingsPct' } },
        { id: 'chk_auto', component: 'CheckBox', label: 'Auto-sweep surplus into reserve', value: { path: '/autoSweep' } },
        { id: 'card_out', component: 'Card', child: 'out_txt' },
        { id: 'out_txt', component: 'Text', variant: 'body', text: { path: '/summary' } },
        { id: 'actions', component: 'Row', children: ['btn_recalc', 'btn_stress', 'btn_export'] },
        {
          id: 'btn_recalc',
          component: 'Button',
          text: 'Recalculate',
          action: { event: { name: 'recalculate', context: { income: { path: '/income' }, fixed: { path: '/fixed' }, savingsPct: { path: '/savingsPct' } } } },
        },
        {
          id: 'btn_stress',
          component: 'Button',
          variant: 'secondary',
          text: 'Stress Test -20%',
          action: { event: { name: 'stress_test', context: { income: { path: '/income' }, fixed: { path: '/fixed' }, savingsPct: { path: '/savingsPct' } } } },
        },
        {
          id: 'btn_export',
          component: 'Button',
          variant: 'secondary',
          text: 'Snapshot Plan',
          action: { event: { name: 'snapshot_plan', context: { summary: { path: '/summary' } } } },
        },
      ],
      { income, fixed, savingsPct: savingsTarget, autoSweep: true, summary },
      'Interactive Finance & Runway App',
    )
  }

  if (verb === 'shop') {
    const budget = Number(actCtx.budget ?? prev.budget ?? 1200)
    const priority = String(actCtx.priority ?? prev.priority ?? 'value')
    const query = String(actCtx.query ?? prev.query ?? prompt)
    const verdict =
      actName === 'rank_picks'
        ? `Re-ranked for "${priority.toUpperCase()}" under $${budget.toLocaleString()}: Option A leads on performance/dollar; Option B wins battery & warranty.`
        : `Comparing top contenders for "${query.slice(0, 60)}" within a $${budget.toLocaleString()} ceiling (${priority} focus).`

    return wrap(
      [
        { id: 'root', component: 'Column', children: ['hdr', 'sub', 'c_filter', 'c_verdict', 'actions'] },
        { id: 'hdr', component: 'Text', variant: 'h1', text: title },
        { id: 'sub', component: 'Text', variant: 'caption', text: statusNote },
        { id: 'c_filter', component: 'Card', child: 'f_col' },
        { id: 'f_col', component: 'Column', children: ['tf_q', 'sl_budget', 'cp_prio', 'chk_local'] },
        { id: 'tf_q', component: 'TextField', label: 'What are we comparing?', placeholder: 'Model, spec, or category...', value: { path: '/query' } },
        { id: 'sl_budget', component: 'Slider', label: 'Max Budget ($)', min: 50, max: 5000, value: { path: '/budget' } },
        {
          id: 'cp_prio',
          component: 'ChoicePicker',
          label: 'Optimize For',
          value: { path: '/priority' },
          options: [
            { label: 'Best Value / Dollar', value: 'value' },
            { label: 'Max Performance', value: 'performance' },
            { label: 'Longevity & Repairability', value: 'durability' },
            { label: 'Fastest Local Pickup', value: 'local' },
          ],
        },
        { id: 'chk_local', component: 'CheckBox', label: 'Include price-drop & warranty alerts', value: { path: '/alerts' } },
        { id: 'c_verdict', component: 'Card', child: 'txt_v' },
        { id: 'txt_v', component: 'Text', variant: 'body', text: { path: '/verdict' } },
        { id: 'actions', component: 'Row', children: ['btn_rank', 'btn_shortlist', 'btn_alert'] },
        {
          id: 'btn_rank',
          component: 'Button',
          text: 'Re-Rank Matrix',
          action: { event: { name: 'rank_picks', context: { budget: { path: '/budget' }, priority: { path: '/priority' }, query: { path: '/query' } } } },
        },
        {
          id: 'btn_shortlist',
          component: 'Button',
          variant: 'secondary',
          text: 'Save Shortlist',
          action: { event: { name: 'save_shortlist', context: { query: { path: '/query' } } } },
        },
        {
          id: 'btn_alert',
          component: 'Button',
          variant: 'secondary',
          text: 'Watch Price Drop',
          action: { event: { name: 'watch_price', context: { budget: { path: '/budget' } } } },
        },
      ],
      { query, budget, priority, alerts: true, verdict },
      'Dynamic Product Comparator',
    )
  }

  if (verb === 'fix') {
    const symptom = String(actCtx.symptom ?? prev.symptom ?? prompt)
    const severity = String(actCtx.severity ?? prev.severity ?? 'high')
    const step1 = Boolean(prev.step1 ?? (actName === 'verify_step'))
    const step2 = Boolean(prev.step2 ?? false)
    const step3 = Boolean(prev.step3 ?? false)
    const diag =
      actName === 'run_diag'
        ? `Diagnostic pass queued for "${symptom.slice(0, 60)}" [${severity.toUpperCase()}]: isolate repro -> inspect logs -> verify rollback path.`
        : `Triage checklist ready for "${symptom.slice(0, 60)}". Check off each gate or trigger an automated diagnostic pass.`

    return wrap(
      [
        { id: 'root', component: 'Column', children: ['hdr', 'sub', 'c_form', 'c_steps', 'c_diag', 'actions'] },
        { id: 'hdr', component: 'Text', variant: 'h1', text: title },
        { id: 'sub', component: 'Text', variant: 'caption', text: statusNote },
        { id: 'c_form', component: 'Card', child: 'f_col' },
        { id: 'f_col', component: 'Column', children: ['tf_sym', 'cp_sev'] },
        { id: 'tf_sym', component: 'TextField', label: 'Symptom / Error', value: { path: '/symptom' } },
        {
          id: 'cp_sev',
          component: 'ChoicePicker',
          label: 'Impact Severity',
          value: { path: '/severity' },
          options: [
            { label: 'Critical — Blocking work', value: 'critical' },
            { label: 'High — Degraded', value: 'high' },
            { label: 'Normal — Annoying', value: 'normal' },
          ],
        },
        { id: 'c_steps', component: 'Card', child: 'st_col' },
        { id: 'st_col', component: 'Column', children: ['c1', 'c2', 'c3'] },
        { id: 'c1', component: 'CheckBox', label: '1. Reproduce cleanly & capture exact error', value: { path: '/step1' } },
        { id: 'c2', component: 'CheckBox', label: '2. Isolate root cause vs. environment noise', value: { path: '/step2' } },
        { id: 'c3', component: 'CheckBox', label: '3. Apply minimal fix & verify live', value: { path: '/step3' } },
        { id: 'c_diag', component: 'Card', child: 'txt_d' },
        { id: 'txt_d', component: 'Text', variant: 'body', text: { path: '/diag' } },
        { id: 'actions', component: 'Row', children: ['btn_diag', 'btn_verify', 'btn_escalate'] },
        {
          id: 'btn_diag',
          component: 'Button',
          text: 'Run Diagnostics',
          action: { event: { name: 'run_diag', context: { symptom: { path: '/symptom' }, severity: { path: '/severity' } } } },
        },
        {
          id: 'btn_verify',
          component: 'Button',
          variant: 'secondary',
          text: 'Mark Step 1 Done',
          action: { event: { name: 'verify_step', context: { symptom: { path: '/symptom' } } } },
        },
        {
          id: 'btn_escalate',
          component: 'Button',
          variant: 'secondary',
          text: 'Open Fix Plan',
          action: { event: { name: 'fix_plan', context: { symptom: { path: '/symptom' } } } },
        },
      ],
      { symptom, severity, step1, step2, step3, diag },
      'Interactive Troubleshooter',
    )
  }

  const brief = String(actCtx.brief ?? prev.brief ?? prompt)
  const depth = String(actCtx.depth ?? prev.depth ?? 'balanced')
  const focusSlider = Number(actCtx.focus ?? prev.focus ?? 70)
  const pinToDesk = Boolean(prev.pinToDesk ?? true)
  const outputText =
    actName === 'iterate'
      ? `Refined "${brief.slice(0, 72)}" at ${depth.toUpperCase()} depth (focus ${focusSlider}%). Ready for next voice/keyboard edit or F-key trigger.`
      : actName === 'checklist'
        ? `Generated 3-step execution flow for "${brief.slice(0, 64)}": (1) Gather live inputs, (2) Synthesize core artifact, (3) Review & ship.`
        : `Live workspace spawned for "${brief.slice(0, 80)}". Adjust controls below, press F1–F10, or type/speak a follow-up in the bottom bar to reshape this app.`

  return wrap(
    [
      { id: 'root', component: 'Column', children: ['hdr', 'sub', 'c_ctrl', 'c_out', 'actions'] },
      { id: 'hdr', component: 'Text', variant: 'h1', text: title },
      { id: 'sub', component: 'Text', variant: 'caption', text: statusNote },
      { id: 'c_ctrl', component: 'Card', child: 'ctrl_col' },
      { id: 'ctrl_col', component: 'Column', children: ['tf_brief', 'cp_depth', 'sl_focus', 'chk_pin'] },
      { id: 'tf_brief', component: 'TextField', label: 'Intent / Workspace Goal', placeholder: 'Describe what to update...', value: { path: '/brief' } },
      {
        id: 'cp_depth',
        component: 'ChoicePicker',
        label: 'Detail Depth',
        value: { path: '/depth' },
        options: [
          { label: 'Simple (ELI5)', value: 'simple' },
          { label: 'Balanced Workspace', value: 'balanced' },
          { label: 'Power User (Full Detail)', value: 'power' },
        ],
      },
      { id: 'sl_focus', component: 'Slider', label: 'Signal Density (%)', min: 10, max: 100, value: { path: '/focus' } },
      { id: 'chk_pin', component: 'CheckBox', label: 'Keep pinned in Workspace 4', value: { path: '/pinToDesk' } },
      { id: 'c_out', component: 'Card', child: 'txt_out' },
      { id: 'txt_out', component: 'Text', variant: 'body', text: { path: '/outputText' } },
      { id: 'actions', component: 'Row', children: ['btn_iter', 'btn_plan', 'btn_reset'] },
      {
        id: 'btn_iter',
        component: 'Button',
        text: 'Apply & Evolve',
        action: { event: { name: 'iterate', context: { brief: { path: '/brief' }, depth: { path: '/depth' }, focus: { path: '/focus' } } } },
      },
      {
        id: 'btn_plan',
        component: 'Button',
        variant: 'secondary',
        text: 'Generate Steps',
        action: { event: { name: 'checklist', context: { brief: { path: '/brief' } } } },
      },
      {
        id: 'btn_reset',
        component: 'Button',
        variant: 'secondary',
        text: 'Refresh View',
        action: { event: { name: 'refresh', context: { brief: { path: '/brief' } } } },
      },
    ],
    { brief, depth, focus: focusSlider, pinToDesk, outputText },
    `Dynamic ${verb[0].toUpperCase()}${verb.slice(1)} App`,
  )
}

const BLOCKED_PROVIDER_RE = /(?:^|[:/_.-])(?:anthropic|claude)(?:$|[:/_.-])|api\.anthropic\.com/i

function isBlockedProvider(value: string | undefined): boolean {
  return BLOCKED_PROVIDER_RE.test(String(value || ''))
}

function normalizeOpenAiRoot(raw: string): string {
  return raw.trim().replace(/\/v1\/?$/i, '').replace(/\/+$/, '')
}

let cachedDiscoveredModel: { baseUrl: string; model: string; expiresAt: number } | null = null

async function resolveLiveModel(rootUrl: string, headers: Record<string, string>): Promise<string | null> {
  const configured = (
    process.env.UPRIZE_MODEL ||
    process.env.AITHER_FAST_LLM_MODEL ||
    process.env.AITHER_LLM_MODEL ||
    ''
  ).trim()
  if (configured) {
    return isBlockedProvider(configured) ? null : configured
  }

  const now = Date.now()
  if (cachedDiscoveredModel && cachedDiscoveredModel.baseUrl === rootUrl && now < cachedDiscoveredModel.expiresAt) {
    return cachedDiscoveredModel.model || null
  }

  try {
    const res = await fetch(`${rootUrl}/v1/models`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(900),
    })
    if (!res.ok) return null
    const doc = (await res.json()) as { data?: Array<{ id?: string; aither?: { available?: boolean } }> }
    const ids = (doc.data || [])
      .filter((m) => m && typeof m.id === 'string' && m.id.trim().length > 0)
      .filter((m) => m.aither?.available !== false)
      .map((m) => String(m.id).trim())
      .filter((id) => !/^byok[:/]/i.test(id) && !isBlockedProvider(id) && !/embed|whisper|tts/i.test(id))
    const rank = (id: string) =>
      /^(?:aithercore|aitherbits|aitherzeal|bonsai2)/i.test(id) ? 0 : /bonsai/i.test(id) ? 1 : id.toLowerCase() === 'default' ? 8 : 2
    ids.sort((a, b) => rank(a) - rank(b))
    const picked = ids[0] || ''
    cachedDiscoveredModel = { baseUrl: rootUrl, model: picked, expiresAt: now + 30_000 }
    return picked || null
  } catch {
    return null
  }
}

async function tryOpenAiCompatibleA2ui(
  prompt: string,
  verb: string,
  surfaceId: string,
  action?: GenerateUiRequest['action'],
  dataModel?: Record<string, unknown>,
): Promise<{ messages: ServerMessage[]; model: string } | null> {
  const rawBase = (
    process.env.OPENAI_BASE_URL ||
    process.env.AITHER_FAST_LLM_URL ||
    process.env.AITHER_LLM_URL ||
    process.env.AITHER_LOCAL_LLM_URL ||
    (!process.env.VERCEL && !process.env.CF_PAGES && process.env.UPRIZE_LOCAL_DESKTOP === '1'
      ? 'http://127.0.0.1:10000'
      : '')
  ).trim()
  if (!rawBase || isBlockedProvider(rawBase)) return null

  const rootUrl = normalizeOpenAiRoot(rawBase)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (process.env.OPENAI_API_KEY) {
    headers.Authorization = `Bearer ${process.env.OPENAI_API_KEY}`
  }

  const model = await resolveLiveModel(rootUrl, headers)
  if (!model || isBlockedProvider(model)) return null

  const sysPrompt = [
    'You are the UprizeOS Dynamic UI Generator. Output ONLY a valid JSON array of A2UI v0.9 messages (no markdown fences, no commentary).',
    `The array MUST contain: 1) {"version":"${A2UI_VERSION}","createSurface":{"surfaceId":"${surfaceId}","catalogId":"${BASIC_CATALOG_ID}","sendDataModel":true}},`,
    `2) {"version":"${A2UI_VERSION}","updateComponents":{"surfaceId":"${surfaceId}","components":[...]}} with root id="root",`,
    `3) {"version":"${A2UI_VERSION}","updateDataModel":{"surfaceId":"${surfaceId}","value":{...}}}.`,
    'Allowed components ONLY: Text (text,variant:h1|h2|body|caption), Column (children), Row (children), Card (child), Divider (axis), TextField (label,value:{path},placeholder), CheckBox (label,value:{path}), ChoicePicker (label,value:{path},options:[{label,value}]), Slider (label,min,max,value:{path}), Button (text,variant:primary|secondary,action:{event:{name,context}}).',
    'Include 2-4 useful interactive controls and 2-3 clear Button actions.',
  ].join(' ')

  const userMsg = action?.name
    ? `Update existing app "${prompt}" (category: ${verb}) after user clicked action "${action.name}" with context ${JSON.stringify(action.context || {})} and data ${JSON.stringify(dataModel || {})}.`
    : `Generate an interactive UprizeOS app window for: "${prompt}" (category: ${verb}).`

  try {
    const res = await fetch(`${rootUrl}/v1/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.25,
        max_tokens: 900,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: userMsg },
        ],
      }),
      signal: AbortSignal.timeout(4500),
    })
    if (!res.ok) return null
    const body = (await res.json()) as {
      model?: string
      choices?: Array<{ message?: { content?: string } }>
    }
    const raw = body?.choices?.[0]?.message?.content?.trim() || ''
    if (!raw) return null
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    const start = cleaned.indexOf('[')
    const end = cleaned.lastIndexOf(']')
    if (start < 0 || end <= start) return null
    const slice = cleaned.slice(start, end + 1)
    const validated = loadA2ui(slice)
    if (validated.errors.length > 0 || validated.store.surfaces.size === 0) return null
    const parsed = JSON.parse(slice) as ServerMessage[]
    return Array.isArray(parsed) && parsed.length >= 2
      ? { messages: parsed, model: body.model || model }
      : null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req)
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Rate limit exceeded — slow down UI generation.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    )
  }

  let body: GenerateUiRequest = {}
  try {
    body = (await req.json()) as GenerateUiRequest
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 })
  }

  const prompt = String(body.prompt || '').trim().slice(0, 600)
  if (!prompt) {
    return NextResponse.json({ ok: false, error: 'prompt is required' }, { status: 400 })
  }

  const verb = inferVerb(prompt, typeof body.verb === 'string' ? body.verb : undefined)
  const surfaceId =
    typeof body.surfaceId === 'string' && /^[a-zA-Z0-9_-]{3,48}$/.test(body.surfaceId)
      ? body.surfaceId
      : `up_${verb}_${Date.now().toString(36)}`
  const accent = VERB_ACCENT[verb] || '#10B981'

  const llmResult = await tryOpenAiCompatibleA2ui(prompt, verb, surfaceId, body.action, body.dataModel)
  const fallback = buildDynamicFallbackA2ui(prompt, verb, surfaceId, body.action, body.dataModel)
  const messages = llmResult?.messages || fallback.messages
  const engine = llmResult ? 'openai-compatible-llm' : 'a2ui-compiler'
  const a2uiSource = JSON.stringify(messages)
  const actions = extractActionsFromMessages(messages)

  return NextResponse.json({
    ok: true,
    engine,
    model: llmResult?.model || 'deterministic-a2ui',
    routingTier: llmResult ? 1 : 0,
    title: fallback.title,
    subtitle: fallback.subtitle,
    verb,
    accent,
    surfaceId,
    a2uiSource,
    actions,
  })
}
