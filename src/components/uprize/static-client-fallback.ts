'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS STATIC & LOCAL FALLBACK ENGINE

   Ensures UprizeOS works 100% reliably in EVERY deployment target:
     1. Local sovereign runtime (`http://127.0.0.1:*` via awnix-uprize-desktop)
     2. Static GitHub Pages (`aitherium.github.io/uprizeos`, `aitherium.com/uprize`)
     3. Full SSR server (`next start` / `AitherVeil` container)

   Zero 404 console spam on static hosts, optional direct loopback LLM discovery
   (`127.0.0.1:10000` / `127.0.0.1:8150`), and deterministic rich HTML5/A2UI
   app synthesis when no server backend is present.
   ═══════════════════════════════════════════════════════════════════════════ */

import { hasLocalNodeOptIn, isLoopbackHostname, isLoopbackUrl } from '@/lib/local-node-optin'
import {
  fenceContextForPrompt,
  reScrubContextEnvelope,
  scrubSensitiveText,
  scrubStructuredValue,
  type AitherContextEnvelopeV1,
  type OsTierId,
} from '@/lib/context-envelope'
import {
  classifyPromptTask,
  discoverModelsForEndpoint,
  executeWithModelFallback,
  normalizeOpenAiRoot,
  selectModelRoute,
  type ModelRouteDecision,
} from '@/lib/model-router'
import { ingestRateLimitHeaders, recordLocalModelUsage } from '@/lib/quota-telemetry'

export interface GeneratedUiAction {
  id: string
  label: string
  actionName: string
  hint: string
}

export interface GeneratedUiResult {
  ok: boolean
  engine: 'local-html' | 'local-llm' | 'a2ui-compiler'
  title: string
  subtitle: string
  verb: string
  accent: string
  surfaceId: string
  htmlSource: string
  a2uiSource?: string
  actions: GeneratedUiAction[]
  modelRoute?: ModelRouteDecision
}

export interface IntegrationProbeSummary {
  configured: boolean
  healthy: boolean
  status: number
  url: string
  repo: string
  detail: string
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

export function isStaticOnlyHost(): boolean {
  if (typeof window !== 'undefined') {
    if (isLoopbackHostname()) return false
    const h = window.location.hostname.toLowerCase()
    if (
      h === 'aitherium.com' ||
      h === 'www.aitherium.com' ||
      h === 'uprize.aitherium.com' ||
      h === 'uprizeos.com' ||
      h === 'www.uprizeos.com' ||
      h.endsWith('.github.io') ||
      window.location.protocol === 'file:'
    ) {
      return true
    }
  }
  return process.env.NEXT_PUBLIC_IS_STATIC_EXPORT === 'true'
}

function inferVerb(prompt: string, explicit?: string): string {
  if (explicit && VERB_ACCENT[explicit]) return explicit
  const p = prompt.toLowerCase()
  if (/(budget|finance|money|runway|expense|tax|salary|invest|savings|loan|mortgage|quota|pipeline|revenue|forecast|margin|profit|\barr\b|\bmrr\b)/.test(p)) return 'finance'
  if (/(buy|shop|compare|price|deal|laptop|monitor|headphones|gear|cart|wishlist)/.test(p)) return 'shop'
  if (/(news|headline|briefing|world|alert|breaking|osint)/.test(p)) return 'news'
  if (/(watch|video|stream|movie|show|youtube|twitch|anime)/.test(p)) return 'watch'
  if (/(listen|music|podcast|playlist|audio|focus|ambient|radio)/.test(p)) return 'listen'
  if (/(read|book|article|paper|summary|digest|pdf)/.test(p)) return 'read'
  if (/(fix|debug|bug|error|repair|troubleshoot|diagnose|slow|broken)/.test(p)) return 'fix'
  if (/(map|locate|trip|travel|route|flight|hotel|weather|city)/.test(p)) return 'locate'
  if (/(social|post|tweet|linkedin|thread|reply|caption|dm)/.test(p)) return 'social'
  if (/(research|study|cite|dossier|fact|compare|benchmark|paper|arxiv)/.test(p)) return 'research'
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

export function extractActionsFromHtml(html: string): GeneratedUiAction[] {
  const out: GeneratedUiAction[] = []
  const seen = new Set<string>()
  const re = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null && out.length < 8) {
    const attrs = m[1] || ''
    const label = (m[2] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    if (!label || label.length > 36) continue
    const actMatch = attrs.match(/data-uprize-action=["']([^"']+)["']/i)
    const idMatch = attrs.match(/\bid=["']([^"']+)["']/i)
    const actionName = (actMatch?.[1] || idMatch?.[1] || label.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 32)
    if (!actionName || seen.has(actionName)) continue
    seen.add(actionName)
    out.push({
      id: `btn_${out.length + 1}`,
      label: label.slice(0, 18),
      actionName,
      hint: `Click "${label}"`,
    })
  }
  return out
}

function sanitizeClientHtml(raw: string, title: string, accent: string): string | null {
  let cleaned = raw
    .replace(/^```(?:html|htm)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  const docIdx = cleaned.search(/<!doctype\s+html|<html[\s>]/i)
  if (docIdx > 0) cleaned = cleaned.slice(docIdx)
  const endIdx = cleaned.search(/<\/html>/i)
  if (endIdx > 0) cleaned = cleaned.slice(0, endIdx + 7)
  cleaned = cleaned
    .replace(/<script\b[^>]*\bsrc\s*=\s*["']https?:\/\/[^"']+["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*\bhref\s*=\s*["']https?:\/\/[^"']+["'][^>]*>/gi, '')
  if (!/<(?:div|main|section|canvas|svg|table|form|button|h1|h2)\b/i.test(cleaned)) {
    return null
  }
  const bridgeScript = `<script>
window.addEventListener('message', function(e) {
  if (!e || !e.data || e.data.type !== 'uprize-invoke') return;
  var act = String(e.data.action || '');
  if (!act) return;
  var el = document.querySelector('[data-uprize-action="' + act.replace(/"/g, '') + '"]') || document.getElementById(act);
  if (!el) {
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var slug = (btns[i].textContent || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
      if (slug === act) { el = btns[i]; break; }
    }
  }
  if (el && typeof el.click === 'function') el.click();
});
</script>`
  if (!/<html[\s>]/i.test(cleaned)) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${title.replace(/</g, '&lt;')}</title><style>*{box-sizing:border-box}html,body{margin:0;padding:0;background:#070B12;color:#F1F5F9;font-family:system-ui,sans-serif;min-height:100vh}body{padding:16px}:root{--accent:${accent}}</style></head><body>${cleaned}${bridgeScript}</body></html>`
  }
  if (/<\/body>/i.test(cleaned)) {
    return cleaned.replace(/<\/body>/i, `${bridgeScript}</body>`)
  }
  return `${cleaned}${bridgeScript}`
}

export function buildClientFallbackHtml(
  prompt: string,
  verb: string,
  title: string,
  accent: string,
  appContext?: string,
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const safeTitle = esc(title)
  const safePrompt = esc(prompt)
  const safeCtx = esc(appContext || verb.toUpperCase())
  const rawDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#070B12;color:#F1F5F9;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;min-height:100vh}
body{padding:14px;display:flex;flex-direction:column;gap:12px}
.hdr{display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(255,255,255,.09);padding-bottom:10px}
.badge{font:600 10px/1 monospace;letter-spacing:.1em;text-transform:uppercase;color:${accent};background:${accent}18;border:1px solid ${accent}44;padding:4px 8px;border-radius:999px}
h1{margin:0;font-size:15px;font-weight:700;letter-spacing:-.01em}
.sub{font:11px/1.4 monospace;color:#94A3B8;margin-top:2px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.card{background:#0D1320;border:1px solid rgba(255,255,255,.09);border-radius:12px;padding:10px 12px}
.k{font:600 9px/1 monospace;text-transform:uppercase;letter-spacing:.08em;color:#94A3B8}
.v{font:700 20px/1.2 monospace;color:#F8FAFC;margin-top:4px}
.bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
input{background:#05080F;border:1px solid rgba(255,255,255,.12);color:#F1F5F9;border-radius:8px;padding:6px 9px;font-size:12px;outline:none}
input:focus{border-color:${accent}}
button{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#E2E8F0;border-radius:8px;padding:6px 10px;font:600 11px/1 system-ui,sans-serif;cursor:pointer;transition:.15s}
button:hover{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.25)}
button.pri{background:${accent};border-color:${accent};color:#04100C}
.list{display:flex;flex-direction:column;gap:6px}
.row{display:flex;align-items:center;gap:8px;background:#0D1320;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:8px 10px;font-size:12px}
.row.done{opacity:.55;text-decoration:line-through}
.pill{font:600 9px/1 monospace;padding:3px 6px;border-radius:6px;background:rgba(255,255,255,.06);color:#94A3B8;margin-left:auto}
svg{width:100%;height:74px;display:block}
</style>
</head>
<body>
<div class="hdr">
  <div><h1>${safeTitle}</h1><div class="sub">${safePrompt}</div></div>
  <span class="badge">${safeCtx} · LOCAL</span>
</div>
<div class="grid">
  <div class="card"><div class="k">Active Items</div><div class="v" id="m_open">3</div></div>
  <div class="card"><div class="k">Completed</div><div class="v" id="m_done">1</div></div>
  <div class="card"><div class="k">Signal Score</div><div class="v" id="m_score">84%</div></div>
</div>
<div class="card">
  <div class="k" style="margin-bottom:6px">Live Activity Telemetry</div>
  <svg id="chart" viewBox="0 0 360 74" preserveAspectRatio="none"></svg>
</div>
<div class="bar">
  <input id="inp" style="flex:1;min-width:160px" placeholder="Add item, filter, or note..." />
  <button class="pri" data-uprize-action="add_item" id="btn_add">+ Add</button>
  <button data-uprize-action="filter_open" id="btn_open">Open Only</button>
  <button data-uprize-action="boost_signal" id="btn_sim">Simulate Pulse</button>
  <button data-uprize-action="export_json" id="btn_exp">Copy JSON</button>
</div>
<div class="list" id="list"></div>
<script>
var items = [
  { id: 1, text: "Primary objective: " + ${JSON.stringify(title)}, tag: "HIGH", done: false },
  { id: 2, text: "Interactive filter & local state ready", tag: "LIVE", done: false },
  { id: 3, text: "Evolve this workspace or connect local LLM (:10000 / :8150)", tag: "LOCAL", done: false },
  { id: 4, text: "Workspace initialized", tag: "DONE", done: true }
];
var series = [38, 52, 47, 68, 61, 79, 74, 88, 84];
var onlyOpen = false;
function renderChart(){
  var svg = document.getElementById('chart');
  var pts = series.map(function(v,i){ return (i*(360/(series.length-1))).toFixed(1)+','+(70-(v*0.62)).toFixed(1); }).join(' ');
  svg.innerHTML = '<polyline fill="none" stroke="${accent}" stroke-width="2.2" points="'+pts+'" />' +
    series.map(function(v,i){ return '<circle cx="'+(i*(360/(series.length-1))).toFixed(1)+'" cy="'+(70-(v*0.62)).toFixed(1)+'" r="2.8" fill="${accent}" />'; }).join('');
}
function render(){
  var openCnt = items.filter(function(x){return !x.done}).length;
  document.getElementById('m_open').textContent = String(openCnt);
  document.getElementById('m_done').textContent = String(items.length - openCnt);
  document.getElementById('m_score').textContent = String(series[series.length-1]) + '%';
  var el = document.getElementById('list');
  el.innerHTML = '';
  items.filter(function(x){return !onlyOpen || !x.done}).forEach(function(it){
    var r = document.createElement('div');
    r.className = 'row' + (it.done ? ' done' : '');
    var cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = it.done;
    cb.onchange = function(){ it.done = cb.checked; render(); };
    var sp = document.createElement('span'); sp.textContent = it.text;
    var tg = document.createElement('span'); tg.className = 'pill'; tg.textContent = it.tag;
    r.appendChild(cb); r.appendChild(sp); r.appendChild(tg);
    el.appendChild(r);
  });
  renderChart();
}
document.getElementById('btn_add').onclick = function(){
  var inp = document.getElementById('inp');
  var t = (inp.value || '').trim();
  if(!t) t = 'New item #' + (items.length + 1);
  items.unshift({ id: Date.now(), text: t, tag: 'NEW', done: false });
  inp.value = ''; render();
};
document.getElementById('inp').onkeydown = function(e){ if(e.key==='Enter') document.getElementById('btn_add').click(); };
document.getElementById('btn_open').onclick = function(){
  onlyOpen = !onlyOpen;
  document.getElementById('btn_open').textContent = onlyOpen ? 'Show All' : 'Open Only';
  render();
};
document.getElementById('btn_sim').onclick = function(){
  series.shift(); series.push(Math.min(99, Math.max(25, Math.round(series[series.length-1] + (Math.random()*24-10)))));
  render();
};
document.getElementById('btn_exp').onclick = function(){
  try { navigator.clipboard.writeText(JSON.stringify({ title: ${JSON.stringify(title)}, items: items }, null, 2)); } catch(e){}
  document.getElementById('btn_exp').textContent = 'Copied!';
  setTimeout(function(){ document.getElementById('btn_exp').textContent = 'Copy JSON'; }, 1200);
};
render();
</script>
</body>
</html>`
  return sanitizeClientHtml(rawDoc, title, accent) || rawDoc
}

async function tryDirectLocalLoopbackLlm(
  prompt: string,
  verb: string,
  title: string,
  accent: string,
  previousHtml?: string,
  appContext?: string,
  allowLocalLlm = false,
  contextEnvelope?: AitherContextEnvelopeV1,
  taskClassInput?: string,
  osTier: OsTierId = 'uprizeos',
): Promise<{ html: string; title: string; subtitle: string; modelRoute: ModelRouteDecision } | null> {
  if (!allowLocalLlm && !hasLocalNodeOptIn()) {
    return null
  }
  const taskClass = classifyPromptTask(prompt, { explicitTaskClass: taskClassInput })

  // Check :47940 /api/backends/route first when running on same-origin loopback host
  let routedEndpoint: string | undefined
  let routedModel: string | undefined
  if (typeof window !== 'undefined' && isLoopbackHostname()) {
    try {
      const rRes = await fetch('/api/backends/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_class: taskClass, os_tier: osTier }),
        signal: AbortSignal.timeout(700),
      })
      if (rRes.ok) {
        const rDoc = (await rRes.json().catch(() => null)) as { base_url?: string; model?: string; blocked?: boolean } | null
        if (rDoc && !rDoc.blocked && rDoc.base_url) {
          routedEndpoint = normalizeOpenAiRoot(rDoc.base_url)
          routedModel = rDoc.model
        }
      }
    } catch {
      /* continue to direct loopback discovery */
    }
  }

  const discoveredByEndpoint: Record<string, string[]> = {}
  const [m10000, m8150] = await Promise.all([
    discoverModelsForEndpoint('http://127.0.0.1:10000', { timeoutMs: 450 }),
    discoverModelsForEndpoint('http://127.0.0.1:8150', { timeoutMs: 450 }),
  ])
  if (m10000.length > 0) discoveredByEndpoint['http://127.0.0.1:10000'] = m10000
  if (m8150.length > 0) discoveredByEndpoint['http://127.0.0.1:8150'] = m8150

  const decision = selectModelRoute({
    taskClass,
    osTier,
    configuredBaseUrl: routedEndpoint,
    configuredModel: routedModel,
    discoveredByEndpoint,
    allowLocalLoopback: true,
    allowCloudByok: false,
  })

  const scrubbedCtx = reScrubContextEnvelope(contextEnvelope)
  const fencedCtx = scrubbedCtx ? `\n\n${fenceContextForPrompt(scrubbedCtx, 1200)}` : ''
  const sysPrompt = [
    'You are the UprizeOS Generative UI Engine. Output ONLY a single, complete, self-contained HTML5 document (<!DOCTYPE html><html>...</html>) with ZERO markdown fences.',
    `Obsidian dark theme: #070B12 background, #0D1320 cards, 1px rgba(255,255,255,0.09) borders, #F1F5F9 text, primary accent ${accent}.`,
    'Inline <style> and inline <script> ONLY. Annotate 3-6 action buttons with data-uprize-action="slug". Keep under 160 lines.',
  ].join('\n')
  const userMsg = previousHtml?.trim()
    ? `Customize and evolve this HTML5 app${appContext ? ` (${appContext})` : ''} for: "${prompt}". Output the complete updated <!DOCTYPE html> document.${fencedCtx}\n\nEXISTING HTML:\n${previousHtml.slice(0, 9000)}`
    : `Build a genuinely interactive HTML5/CSS/JS application${appContext ? ` (${appContext})` : ''} for: "${prompt}" (category: ${verb}).${fencedCtx}`

  const exec = await executeWithModelFallback<{ html: string; title: string; subtitle: string }>({
    decision,
    invoke: async (cand) => {
      const base = normalizeOpenAiRoot(cand.endpoint)
      const t0 = Date.now()
      const cRes = await fetch(`${base}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: cand.model,
          temperature: 0.35,
          max_tokens: 1600,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: userMsg },
          ],
        }),
        signal: AbortSignal.timeout(42000),
      })
      if (!cRes.ok) return { ok: false, error: `HTTP ${cRes.status}` }
      const cJson = (await cRes.json().catch(() => null)) as {
        choices?: Array<{ message?: { content?: string } }>
      } | null
      const raw = cJson?.choices?.[0]?.message?.content?.trim() || ''
      if (!raw) return { ok: false, emptyOutput: true, error: 'Empty output' }
      const html = sanitizeClientHtml(raw, title, accent)
      if (!html) return { ok: false, emptyOutput: true, error: 'Unrenderable HTML' }
      const latencyMs = Math.max(1, Date.now() - t0)
      recordLocalModelUsage({
        tokensEst: Math.ceil((sysPrompt.length + userMsg.length + raw.length) / 4),
        latencyMs,
        costUsd: 0,
        sovereign: true,
      })
      const titleMatch = html.match(/<title>([^<]{2,64})<\/title>/i)
      return {
        ok: true,
        value: {
          html,
          title: titleMatch?.[1]?.trim() || title,
          subtitle: appContext ? `Customized ${appContext} · Local AI` : `Local Sovereign AI (${cand.model})`,
        },
      }
    },
  })

  if (exec.ok && exec.value) {
    return { ...exec.value, modelRoute: exec.route }
  }
  return null
}

export async function requestUprizeGenerateUi(params: {
  prompt: string
  verb?: string
  surfaceId?: string
  previousHtml?: string
  appContext?: string
  action?: { name?: string; sourceComponentId?: string; context?: Record<string, unknown> }
  allowLocalLlm?: boolean
  contextEnvelope?: AitherContextEnvelopeV1
  taskClass?: string
  osTier?: OsTierId
}): Promise<GeneratedUiResult> {
  const prompt = scrubSensitiveText(String(params.prompt || '').trim(), 600).text
  const appContext =
    params.appContext !== undefined
      ? scrubSensitiveText(String(params.appContext), 120).text
      : undefined
  const previousHtml =
    params.previousHtml !== undefined
      ? scrubSensitiveText(String(params.previousHtml), 9000).text
      : undefined
  const scrubbedAction = params.action
    ? {
        ...(params.action.name !== undefined
          ? { name: scrubSensitiveText(String(params.action.name), 80).text }
          : {}),
        ...(params.action.sourceComponentId !== undefined
          ? { sourceComponentId: scrubSensitiveText(String(params.action.sourceComponentId), 80).text }
          : {}),
        ...(params.action.context !== undefined
          ? {
              context: scrubStructuredValue(params.action.context, 0, {
                maxDepth: 6,
                maxStringChars: 600,
              }) as Record<string, unknown>,
            }
          : {}),
      }
    : undefined
  const verb = inferVerb(prompt, params.verb)
  const accent = VERB_ACCENT[verb] || '#10B981'
  const title = makeTitle(prompt, verb)
  const surfaceId = params.surfaceId || `up_${verb}_${Date.now().toString(36)}`
  const scrubbedCtx = reScrubContextEnvelope(params.contextEnvelope)
  const osTier: OsTierId = params.osTier || scrubbedCtx?.os_tier || 'uprizeos'
  const taskClass = classifyPromptTask(prompt, {
    explicitTaskClass: params.taskClass,
    hasAction: Boolean(scrubbedAction?.name),
  })

  // 1. Primary: Local Python loopback server (127.0.0.1:47940) or AitherVeil SSR /api/uprize/generate-ui
  if (!isStaticOnlyHost()) {
    const t0 = Date.now()
    try {
      const res = await fetch('/api/uprize/generate-ui', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...params,
          prompt,
          ...(appContext !== undefined ? { appContext } : {}),
          ...(previousHtml !== undefined ? { previousHtml } : {}),
          ...(scrubbedAction !== undefined ? { action: scrubbedAction } : {}),
          ...(scrubbedCtx ? { contextEnvelope: scrubbedCtx } : {}),
          taskClass,
          osTier,
        }),
        signal: AbortSignal.timeout(50000),
      })
      ingestRateLimitHeaders(res.headers)
      const ctype = res.headers.get('content-type') || ''
      if (res.ok && ctype.includes('application/json')) {
        const data = (await res.json()) as Partial<GeneratedUiResult> & {
          engine?: string
          usage?: { prompt_tokens_est?: number; completion_tokens_est?: number; cost_usd?: number; latency_ms?: number; sovereign?: boolean }
        }
        if (data?.ok && (data.htmlSource || data.a2uiSource)) {
          recordLocalModelUsage({
            tokensEst:
              (data.usage?.prompt_tokens_est ?? 0) + (data.usage?.completion_tokens_est ?? 0) ||
              Math.ceil((prompt.length + (data.htmlSource?.length || data.a2uiSource?.length || 0)) / 4),
            latencyMs: data.usage?.latency_ms ?? Math.max(1, Date.now() - t0),
            costUsd: data.usage?.cost_usd ?? 0,
            sovereign: data.usage?.sovereign ?? true,
          })
          const rawEngine = String(data.engine || '')
          const normEngine: GeneratedUiResult['engine'] =
            rawEngine === 'local-llm' || rawEngine === 'openai-compatible-llm'
              ? 'local-llm'
              : rawEngine === 'a2ui-compiler'
                ? 'a2ui-compiler'
                : rawEngine === 'local-html'
                  ? 'local-html'
                  : data.htmlSource
                    ? 'local-html'
                    : 'a2ui-compiler'
          const htmlSource =
            data.htmlSource ||
            (appContext ? buildClientFallbackHtml(prompt, data.verb || verb, data.title || title, data.accent || accent, appContext) : '')
          return {
            ok: true,
            engine: normEngine,
            title: data.title || title,
            subtitle: data.subtitle || 'Live AI App',
            verb: data.verb || verb,
            accent: data.accent || accent,
            surfaceId: data.surfaceId || surfaceId,
            htmlSource,
            a2uiSource: data.a2uiSource,
            actions: Array.isArray(data.actions) ? data.actions : extractActionsFromHtml(htmlSource),
            modelRoute: data.modelRoute,
          }
        }
      }
    } catch {
      /* fall through to direct loopback LLM or client-side synthesis */
    }
  }

  // 2. Direct sovereign loopback LLM (127.0.0.1:10000 -> 127.0.0.1:8150) only when opted in or on loopback origin
  const direct = await tryDirectLocalLoopbackLlm(
    prompt,
    verb,
    title,
    accent,
    previousHtml,
    appContext,
    Boolean(params.allowLocalLlm),
    scrubbedCtx || undefined,
    taskClass,
    osTier,
  )
  if (direct) {
    return {
      ok: true,
      engine: 'local-html',
      title: direct.title,
      subtitle: direct.subtitle,
      verb,
      accent,
      surfaceId,
      htmlSource: direct.html,
      actions: extractActionsFromHtml(direct.html),
      modelRoute: direct.modelRoute,
    }
  }

  // 3. Guaranteed offline / static-export interactive HTML5 fallback (never errors)
  const fallbackHtml = buildClientFallbackHtml(
    prompt,
    verb,
    title,
    accent,
    appContext || (scrubbedCtx ? `${scrubbedCtx.os_tier}·ws${scrubbedCtx.workspace_id}` : undefined),
  )
  recordLocalModelUsage({
    tokensEst: Math.ceil((prompt.length + fallbackHtml.length) / 4),
    latencyMs: 4,
    costUsd: 0,
    sovereign: true,
  })
  return {
    ok: true,
    engine: 'a2ui-compiler',
    title,
    subtitle: appContext ? `Customized ${appContext}` : 'Interactive Workspace (Static/Local)',
    verb,
    accent,
    surfaceId,
    htmlSource: fallbackHtml,
    actions: extractActionsFromHtml(fallbackHtml),
    modelRoute: selectModelRoute({
      taskClass,
      osTier,
      allowLocalLoopback: false,
      allowCloudByok: false,
    }),
  }
}

export async function probeUprizeIntegrationsClient(opts?: {
  zeroauthyUrl?: string
  salescompelUrl?: string
  allowLoopback?: boolean
}): Promise<{ zeroauthy: IntegrationProbeSummary; salescompel: IntegrationProbeSummary }> {
  const zaExplicit = opts?.zeroauthyUrl?.trim()
  const scExplicit = opts?.salescompelUrl?.trim()
  const zaDefault = (zaExplicit || 'http://127.0.0.1:8443').replace(/\/$/, '')
  const scDefault = (scExplicit || 'http://127.0.0.1:8080').replace(/\/$/, '')
  const canProbeLoopback = Boolean(opts?.allowLoopback) || hasLocalNodeOptIn()
  const shouldProbeZa = !scExplicit || Boolean(zaExplicit)
  const shouldProbeSc = !zaExplicit || Boolean(scExplicit)

  if (!isStaticOnlyHost()) {
    try {
      const res = await fetch('/api/uprize/integrations', {
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      })
      const ctype = res.headers.get('content-type') || ''
      if (res.ok && ctype.includes('application/json')) {
        const data = (await res.json()) as {
          zeroauthy?: IntegrationProbeSummary
          salescompel?: IntegrationProbeSummary
        }
        if (data?.zeroauthy && data?.salescompel) {
          return { zeroauthy: data.zeroauthy, salescompel: data.salescompel }
        }
      }
    } catch {
      /* fall through to direct/static status */
    }
  }

  const skippedSummary = (url: string, repo: string, name: string, detail: string): IntegrationProbeSummary => ({
    configured: true,
    healthy: false,
    status: 0,
    url,
    repo,
    detail: detail || `${name} not probed`,
  })

  const probeDirect = async (url: string, healthPath: string, repo: string, name: string): Promise<IntegrationProbeSummary> => {
    if (isLoopbackUrl(url) && !canProbeLoopback) {
      return skippedSummary(
        url,
        repo,
        name,
        `Local ${name} probing (${url}) paused — click Probe / Refresh to scan localhost`,
      )
    }
    try {
      const res = await fetch(`${url}${healthPath}`, {
        method: 'GET',
        signal: AbortSignal.timeout(1500),
      })
      return {
        configured: true,
        healthy: res.ok,
        status: res.status,
        url,
        repo,
        detail: res.ok ? `${name} online (HTTP ${res.status})` : `${name} returned HTTP ${res.status}`,
      }
    } catch {
      return {
        configured: true,
        healthy: false,
        status: 0,
        url,
        repo,
        detail: `${name} unreachable at ${url} — launch locally or click Probe after updating endpoint`,
      }
    }
  }

  const [zeroauthy, salescompel] = await Promise.all([
    shouldProbeZa
      ? probeDirect(zaDefault, '/healthz', 'https://github.com/occupysaas/zeroauthy', 'ZeroAuthy')
      : Promise.resolve(skippedSummary(zaDefault, 'https://github.com/occupysaas/zeroauthy', 'ZeroAuthy', 'ZeroAuthy probe skipped')),
    shouldProbeSc
      ? probeDirect(scDefault, '/', 'https://github.com/occupysaas/salescompel', 'SalesCompel')
      : Promise.resolve(skippedSummary(scDefault, 'https://github.com/occupysaas/salescompel', 'SalesCompel', 'SalesCompel probe skipped')),
  ])
  return { zeroauthy, salescompel }
}

export function buildClientBootstrapScript(
  osKind: string,
  workspace: string,
  track: string,
  ghHandle: string,
): string {
  const cleanWs = workspace.replace(/[^a-zA-Z0-9_-]/g, '') || 'ws_occupysaas'
  const cleanTrack = track.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'core'
  const cleanGh = ghHandle.replace(/^@/, '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 39)
  const trackRepos: Record<string, string[]> = {
    core: [
      'https://github.com/Aitherium/uprizeos.git',
      'https://github.com/occupysaas/website.git',
      'https://github.com/occupysaas/zeroauthy.git',
    ],
    zeroauthy: [
      'https://github.com/Aitherium/uprizeos.git',
      'https://github.com/occupysaas/zeroauthy.git',
    ],
    salescompel: [
      'https://github.com/Aitherium/uprizeos.git',
      'https://github.com/occupysaas/salescompel.git',
    ],
    agents: [
      'https://github.com/Aitherium/uprizeos.git',
      'https://github.com/occupysaas/zeroauthy.git',
      'https://github.com/occupysaas/salescompel.git',
    ],
  }
  const repos = trackRepos[cleanTrack] || trackRepos.core
  const isWin = osKind === 'windows' || osKind === 'ps1' || osKind === 'win'
  if (isWin) {
    const cloneLines = repos
      .map((url) => {
        const name = url.split('/').pop()?.replace(/\.git$/, '') || 'repo'
        return `if (-not (Test-Path "$WorkDir\\${name}")) { git clone --depth 1 "${url}" "$WorkDir\\${name}" }`
      })
      .join('\n')
    return `# UprizeOS Self-Service Local Bootstrap (Windows PowerShell)
$ErrorActionPreference = "Stop"
$UprizeHome = Join-Path $HOME ".uprizeos"
$WorkDir = Join-Path $HOME "occupysaas-dev"
New-Item -ItemType Directory -Force -Path $UprizeHome, $WorkDir | Out-Null
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Error "git is required. Install Git for Windows (winget install Git.Git) and re-run."
}
${cloneLines}
@{
  workspace = "${cleanWs}"
  repo      = "https://github.com/Aitherium/uprizeos"
  host      = "https://occupysaas.aitherium.com"
  track     = "${cleanTrack}"
  github    = "${cleanGh}"
} | ConvertTo-Json | Set-Content -Path (Join-Path $UprizeHome "dev-profile.json")
Set-Location "$WorkDir\\uprizeos"
npm install
npm run dev
`
  }
  const cloneLines = repos
    .map((url) => {
      const name = url.split('/').pop()?.replace(/\.git$/, '') || 'repo'
      return `if [ ! -d "$WORK_DIR/${name}" ]; then git clone --depth 1 "${url}" "$WORK_DIR/${name}"; fi`
    })
    .join('\n')
  return `#!/usr/bin/env sh
# UprizeOS Self-Service Local Bootstrap (${osKind}) · workspace=${cleanWs} · track=${cleanTrack} · github=${cleanGh || 'local'}
set -eu
UPRIZE_HOME="\${UPRIZE_HOME:-\$HOME/.uprizeos}"
WORK_DIR="\${WORK_DIR:-\$HOME/occupysaas-dev}"
mkdir -p "\$UPRIZE_HOME" "\$WORK_DIR"
for cmd in git curl; do
  if ! command -v "\$cmd" >/dev/null 2>&1; then
    echo "Missing required tool: \$cmd — install it and re-run." >&2
    exit 1
  fi
done
${cloneLines}
cat > "\$UPRIZE_HOME/dev-profile.json" <<EOF
{
  "workspace": "${cleanWs}",
  "repo": "https://github.com/Aitherium/uprizeos",
  "host": "https://occupysaas.aitherium.com",
  "track": "${cleanTrack}",
  "github": "${cleanGh}"
}
EOF
cd "\$WORK_DIR/uprizeos"
npm install
npm run dev
`
}

export interface WorkOsStaticPreviewSnapshot {
  mode: 'static_preview'
  label: string
  reason: string
  enrollmentHint: string
  bricks: ReadonlyArray<{ id: string; role: string; available: false }>
  portalIntents: ReadonlyArray<{ id: string; label: string }>
  authKitNote: string
  radarNote: string
  defaultMfaRoles: ReadonlyArray<'admin' | 'operator' | 'member'>
}

/**
 * Honest static/offline preview descriptor for the Enterprise Identity & Trust
 * window when running outside a loopback `awnix-uprize-desktop` (:47940) host.
 * Zero fabricated live counts, sessions, secrets, or audit events.
 */
export function getWorkOsStaticPreviewState(): WorkOsStaticPreviewSnapshot {
  return {
    mode: 'static_preview',
    label: 'Static Preview',
    reason:
      'Running in browser/static preview without a local awnix-uprize-desktop (:47940) loopback bridge or live FAIRIES Server OS connection.',
    enrollmentHint:
      'Launch UprizeOS on an enrolled Enterprise Workstation (http://127.0.0.1:47940) to inspect live FAIRIES Server OS (AitherIdentity / AitherSecrets) and local sovereign aw* bricks.',
    bricks: [
      { id: 'awiam', role: 'Offline principal store & SCIM sync', available: false },
      { id: 'awbac', role: 'Local RBAC / FGA policy explainer', available: false },
      { id: 'awpermit', role: 'Time-bound capability grants', available: false },
      { id: 'awseal', role: 'Ed25519 artifact & directory signing', available: false },
      { id: 'awshare', role: 'Sealed snapshot bundle transport', available: false },
      { id: 'awdit', role: 'Hash-chained OCSF/CEF audit log', available: false },
    ],
    portalIntents: [
      { id: 'sso', label: 'Single Sign-On (SAML / OIDC)' },
      { id: 'dsync', label: 'Directory Sync (SCIM)' },
      { id: 'audit_logs', label: 'Audit Logs' },
      { id: 'log_streams', label: 'SIEM Log Streams (OCSF / CEF)' },
      { id: 'domain_verification', label: 'Domain Verification (DNS TXT)' },
      { id: 'certificate_renewal', label: 'SAML Certificate Renewal' },
    ],
    authKitNote:
      'Passkeys/WebAuthn status, role MFA policies, organization invites, and active sessions require a live loopback bridge or FAIRIES Server OS session.',
    radarNote:
      'Radar bot/brute-force policies, local awwall egress posture, blocklist rules, and live security events require a live loopback bridge or FAIRIES Server OS session.',
    defaultMfaRoles: ['admin', 'operator', 'member'],
  }
}

export interface ClientMcpUiProjection {
  ok: true
  via: 'client-preview'
  pack: string
  tool: string
  surfaceId: string
  a2uiSource: string
  hotbar_actions: Array<{ key: string; id: string; label: string; actionName: string }>
}

/**
 * Deterministic client-side A2UI v0.9 MCP-to-UI projector fallback so clicking
 * "Project UI" in static-export or Next.js mode always renders an interactive
 * A2UI form & F1-F10 hotbar preview instead of failing with HTTP 404.
 */
export function buildClientMcpUiProjection(
  packRaw: string,
  toolRaw: string,
  schema?: { properties?: Record<string, { type?: string; title?: string; description?: string; default?: unknown; enum?: string[] }> },
): ClientMcpUiProjection {
  const pack = (packRaw || 'mcp-tool').trim().slice(0, 80) || 'mcp-tool'
  const tool = (toolRaw || `${pack}.run`).trim().slice(0, 80) || `${pack}.run`
  const slug = tool.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'tool'
  const surfaceId = `mcp_${slug}`
  const props =
    schema?.properties && Object.keys(schema.properties).length > 0
      ? schema.properties
      : {
          query: { type: 'string', title: 'Query / Input', description: `Input for ${tool}` },
          dry_run: { type: 'boolean', title: 'Dry run (preview first)', default: true },
        }

  const components: Array<Record<string, unknown>> = [
    { id: 'title', component: 'Text', variant: 'h2', text: `MCP Tool · ${tool}` },
    { id: 'sub', component: 'Text', variant: 'caption', text: `Projected from ${pack} · A2UI v0.9 (client preview)` },
  ]
  const dataModel: Record<string, unknown> = { pack, tool }
  const childIds = ['title', 'sub']
  let idx = 0
  for (const [fname, fmeta] of Object.entries(props).slice(0, 8)) {
    const cid = `f_${idx++}`
    const lbl = String(fmeta?.title || fname).slice(0, 64)
    const ftype = String(fmeta?.type || 'string').toLowerCase()
    if (ftype === 'boolean') {
      dataModel[fname] = Boolean(fmeta?.default ?? false)
      components.push({ id: cid, component: 'CheckBox', label: lbl, value: { path: `/${fname}` } })
    } else if (Array.isArray(fmeta?.enum) && fmeta.enum.length > 0) {
      const opts = fmeta.enum.slice(0, 12).map((v) => ({ label: String(v), value: String(v) }))
      dataModel[fname] = String(fmeta.default ?? opts[0].value)
      components.push({ id: cid, component: 'ChoicePicker', label: lbl, value: { path: `/${fname}` }, options: opts })
    } else {
      dataModel[fname] = fmeta?.default != null ? String(fmeta.default) : ''
      components.push({
        id: cid,
        component: 'TextField',
        label: lbl,
        placeholder: String(fmeta?.description || `Enter ${lbl}…`).slice(0, 96),
        value: { path: `/${fname}` },
      })
    }
    childIds.push(cid)
  }
  const ctxMap: Record<string, { path: string }> = {}
  for (const k of Object.keys(dataModel).slice(0, 10)) {
    ctxMap[k] = { path: `/${k}` }
  }
  components.push({
    id: 'btn_run',
    component: 'Button',
    text: `Invoke ${tool}`,
    action: { event: { name: 'mcp.invoke', context: ctxMap } },
  })
  childIds.push('btn_run')
  components.unshift({ id: 'root', component: 'Column', children: childIds })

  const messages = [
    {
      version: 'v0.9',
      createSurface: {
        surfaceId,
        catalogId: 'https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json',
      },
    },
    { version: 'v0.9', updateComponents: { surfaceId, components } },
    { version: 'v0.9', updateDataModel: { surfaceId, value: dataModel } },
  ]
  return {
    ok: true,
    via: 'client-preview',
    pack,
    tool,
    surfaceId,
    a2uiSource: messages.map((m) => JSON.stringify(m)).join('\n'),
    hotbar_actions: [{ key: 'F1', id: 'btn_run', label: `Run ${tool}`, actionName: 'mcp.invoke' }],
  }
}

export interface OccupySaasStaticPreviewApp {
  id: 'zeroauthy' | 'salescompel' | 'gidora' | 'signxline' | 'sophidora' | 'servidora'
  name: string
  replaces: string
  category: string
  port: number
  accent: string
  summary: string
  repo: string
}

export interface OccupySaasStaticPreviewState {
  mode: 'static_preview'
  apps: readonly OccupySaasStaticPreviewApp[]
  bundles: ReadonlyArray<{ id: string; name: string; description: string; apps: string[] }>
  engines: ReadonlyArray<{ id: string; label: string; summary: string }>
}

export function getOccupySaasStaticPreview(): OccupySaasStaticPreviewState {
  return {
    mode: 'static_preview',
    apps: [
      { id: 'zeroauthy', name: 'ZeroAuthy', replaces: 'Auth0 / Okta', category: 'Identity & SSO', port: 8443, accent: '#10B981', summary: 'OpenID Certified OIDC, SAML 2.0, Passkeys, MFA & SCIM', repo: 'https://github.com/occupysaas/zeroauthy' },
      { id: 'salescompel', name: 'SalesCompel', replaces: 'Salesforce CRM', category: 'Revenue & CRM', port: 8080, accent: '#38BDF8', summary: 'Salesforce API-compatible accounts, deals & pipeline', repo: 'https://github.com/occupysaas/salescompel' },
      { id: 'gidora', name: 'Gidora', replaces: 'Jira Cloud', category: 'Engineering & Issues', port: 8084, accent: '#60A5FA', summary: 'Jira Cloud REST API projects, sprints, boards & automation', repo: 'https://github.com/occupysaas/gidora' },
      { id: 'signxline', name: 'SignXLine', replaces: 'DocuSign eSignature', category: 'Legal & eSignature', port: 8444, accent: '#F59E0B', summary: 'DocuSign REST v2.1 wire-compatible signing & PDF seals', repo: 'https://github.com/occupysaas/signxline' },
      { id: 'sophidora', name: 'Sophidora', replaces: 'Confluence Wiki', category: 'Knowledge & Docs', port: 8086, accent: '#A78BFA', summary: 'Confluence-compatible versioned team wiki & XML import', repo: 'https://github.com/occupysaas/sophidora' },
      { id: 'servidora', name: 'Servidora', replaces: 'ServiceNow ITSM', category: 'IT Service Desk', port: 8088, accent: '#34D399', summary: 'ServiceNow Table API IT service desk, incidents & CMDB', repo: 'https://github.com/occupysaas/servidora' },
    ],
    bundles: [
      { id: 'full-suite', name: 'Full OccupySaaS WorkOS (All 6)', description: 'Identity, CRM, Jira Issues, DocuSign eSign, Wiki & ITSM', apps: ['zeroauthy', 'salescompel', 'gidora', 'signxline', 'sophidora', 'servidora'] },
      { id: 'revenue-ops', name: 'Revenue & Contracts Stack', description: 'ZeroAuthy SSO + SalesCompel CRM + SignXLine eSignature', apps: ['zeroauthy', 'salescompel', 'signxline'] },
      { id: 'engineering-ops', name: 'Engineering & Knowledge Stack', description: 'ZeroAuthy SSO + Gidora Issues + Sophidora Team Wiki', apps: ['zeroauthy', 'gidora', 'sophidora'] },
      { id: 'it-ops', name: 'IT Service & Operations Stack', description: 'ZeroAuthy SSO + Servidora ITSM + Gidora + Sophidora KB', apps: ['zeroauthy', 'servidora', 'gidora', 'sophidora'] },
      { id: 'identity-core', name: 'Identity Core', description: 'ZeroAuthy OIDC/SAML/MFA foundation for WorkOS', apps: ['zeroauthy'] },
    ],
    engines: [
      { id: 'aitherzero', label: 'AitherZero (.psd1 + pwsh)', summary: 'Declarative 3069_Deploy-OccupySaaSSuite.ps1 playbook & Quadlets' },
      { id: 'awrun', label: 'awrun Priority Queue', summary: 'Audited job queue (`awrun submit --kind aitherzero|comet-deploy`)' },
      { id: 'aithercomet', label: 'AitherComet Fleet', summary: 'Multi-node Podman Quadlet orchestration over AitherMesh' },
      { id: 'quadlet', label: 'Local Podman Quadlet', summary: 'Rootless systemd user quadlets directly on this UprizeOS workstation' },
    ],
  }
}
