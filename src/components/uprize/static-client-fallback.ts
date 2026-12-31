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
import type {
  A2aAgentCard,
  A2aAgentsResponse,
  A2aDelegateResponse,
  A2aHotbarAction,
  A2aTaskEventResponse,
  A2aTrustTier,
  DataWellEvent,
  DataWellMonitor,
  GreetwellConversation,
  HydraOpsBriefResponse,
  HydraOpsPlaybookDef,
  HydraOpsPlaybookResult,
  McpUiCatalogResponse,
  McpUiInvokeRequest,
  McpUiInvokeResponse,
  McpUiToolDef,
  OccupySaasAppId,
  SereneHrEmployee,
  SereneHrOnboardingItem,
  SereneHrPtoRequest,
  ServerBlockedAddon,
  ServerBlueprint,
  ServerBricksResponse,
  ServerBrickStatusEntry,
  ServerBusinessSolution,
  ServerCatalogResponse,
  ServerCoreRole,
  ServerExposureEntry,
  ServerExposureMode,
  ServerGpoPolicy,
  ServerOobeState,
  ServerPatchStatusResponse,
  ServerPlanRequest,
  ServerPlanResponse,
  SovereignFoundationRole,
  WhisperwellMessage,
  WhisperwellStream,
} from './platform-bridge'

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
  shop: '#38BDF8',
  create: '#F472B6',
  research: '#38BDF8',
  news: '#F97316',
  watch: '#38BDF8',
  listen: '#A78BFA',
  read: '#38BDF8',
  fix: '#F59E0B',
  locate: '#F97316',
  social: '#EC4899',
  finance: '#38BDF8',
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
html,body{margin:0;padding:0;background:#07080b;color:#f1f5f9;font-family:"Inter",system-ui,-apple-system,Segoe UI,Roboto,sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased}
body{padding:18px;display:flex;flex-direction:column;gap:12px;background-image:radial-gradient(640px 220px at 50% -40px,${accent}14,transparent 72%)}
.hdr{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(255,255,255,.08);padding-bottom:12px}
.badge{flex-shrink:0;font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:${accent};background:${accent}18;border:1px solid ${accent}44;padding:5px 9px;border-radius:999px}
h1{margin:0;font-size:15px;font-weight:600;letter-spacing:-.02em;color:#f1f5f9}
.sub{font:11.5px/1.45 "Inter",system-ui,sans-serif;color:#94a3b8;margin-top:3px}
.toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#0c0e13;border:1px solid rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.07);border-radius:12px;padding:10px 12px}
.stats{font:500 11px/1 "JetBrains Mono",ui-monospace,monospace;font-variant-numeric:tabular-nums;color:#94a3b8;display:flex;align-items:center;gap:10px}
.saved{color:#34d399;opacity:0;transition:opacity 180ms cubic-bezier(.22,1,.36,1)}
.saved.on{opacity:1}
.bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
input[type="text"],input:not([type]){background:#0c0e13;border:1px solid rgba(255,255,255,.10);color:#f1f5f9;border-radius:8px;padding:8px 11px;font-size:12.5px;outline:none;transition:border-color 140ms cubic-bezier(.22,1,.36,1),box-shadow 140ms cubic-bezier(.22,1,.36,1)}
input::placeholder{color:#7b8ba1}
input:focus-visible{border-color:${accent};box-shadow:0 0 0 2px ${accent}44}
button{background:#0c0e13;border:1px solid rgba(255,255,255,.10);color:#f1f5f9;border-radius:8px;padding:7px 11px;font:600 11.5px/1 "Inter",system-ui,sans-serif;cursor:pointer;transition:background-color 140ms cubic-bezier(.22,1,.36,1),border-color 140ms cubic-bezier(.22,1,.36,1),transform 140ms cubic-bezier(.22,1,.36,1)}
button:hover{background:#141824;border-color:rgba(255,255,255,.18)}
button:active{transform:scale(.98)}
button:focus-visible{outline:2px solid ${accent};outline-offset:2px}
button.pri{background:${accent};border-color:${accent};color:#07080b}
button.pri:hover{filter:brightness(1.06)}
button.ghost{background:transparent;border-color:transparent;color:#94a3b8;padding:4px 7px;font-size:11px}
button.ghost:hover{background:rgba(255,255,255,.06);color:#f87171}
.list{display:flex;flex-direction:column;gap:6px}
.empty{padding:24px 16px;text-align:center;font:12px/1.5 "Inter",system-ui,sans-serif;color:#94a3b8;background:#0c0e13;border:1px dashed rgba(255,255,255,.12);border-radius:12px}
.empty strong{display:block;color:#f1f5f9;font-size:12.5px;margin-bottom:4px}
.row{display:flex;align-items:center;gap:10px;background:#0c0e13;border:1px solid rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.05);border-radius:10px;padding:9px 12px;font-size:12.5px;transition:border-color 140ms cubic-bezier(.22,1,.36,1),background-color 140ms cubic-bezier(.22,1,.36,1)}
.row:hover{border-color:rgba(255,255,255,.16);background:#0f121a}
.row.done{opacity:.62}
.row.done .txt{text-decoration:line-through;color:#94a3b8}
.txt{flex:1;line-height:1.45;word-break:break-word}
.meta{font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;color:#7b8ba1;letter-spacing:.04em}
input[type="checkbox"]{accent-color:${accent};width:15px;height:15px;cursor:pointer}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:.01ms!important;animation-duration:.01ms!important}}
</style>
</head>
<body>
<div class="hdr">
  <div><h1>${safeTitle}</h1><div class="sub">${safePrompt}</div></div>
  <span class="badge">${safeCtx}</span>
</div>
<div class="toolbar">
  <div class="stats"><span id="counts">0 open · 0 done</span><span class="saved" id="saved">Saved</span></div>
  <input id="search" type="text" style="width:180px;padding:5px 9px;font-size:11.5px" placeholder="Filter items…" aria-label="Filter items" />
</div>
<div class="bar">
  <input id="inp" type="text" style="flex:1;min-width:160px" placeholder="Capture a note, idea, or task — press Enter to save…" aria-label="New note or task item" />
  <button class="pri" data-uprize-action="add_item" id="btn_add">+ Add</button>
  <button data-uprize-action="filter_open" id="btn_open">Open Only</button>
  <button data-uprize-action="clear_done" id="btn_clear" style="display:none">Clear Done</button>
  <button data-uprize-action="export_json" id="btn_exp">Copy JSON</button>
</div>
<div class="list" id="list"></div>
<script>
var storeKey = 'uprizeos:scratch:' + ${JSON.stringify(title)}.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48);
var items = [];
try { var raw = localStorage.getItem(storeKey); if (raw) { var parsed = JSON.parse(raw); if (Array.isArray(parsed)) items = parsed; } } catch(e){}
var onlyOpen = false;
var query = '';
var saveTimer = null;
function flashSaved(){
  try { localStorage.setItem(storeKey, JSON.stringify(items)); } catch(e){}
  var s = document.getElementById('saved');
  if(!s) return;
  s.classList.add('on');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ s.classList.remove('on'); }, 1500);
}
function render(){
  var el = document.getElementById('list');
  var openN = items.filter(function(x){return !x.done}).length;
  var doneN = items.length - openN;
  document.getElementById('counts').textContent = openN + ' open · ' + doneN + ' done';
  document.getElementById('btn_clear').style.display = doneN > 0 ? 'inline-flex' : 'none';
  el.innerHTML = '';
  var q = query.trim().toLowerCase();
  var vis = items.filter(function(x){
    if(onlyOpen && x.done) return false;
    if(q && String(x.text || '').toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
  if(!vis.length){
    var emp = document.createElement('div');
    emp.className = 'empty';
    var st = document.createElement('strong');
    st.textContent = q ? 'No matching items' : items.length ? 'Everything is checked off' : 'Ready for your first note';
    var sub = document.createElement('div');
    sub.textContent = q ? 'Try clearing your filter above.' : items.length ? 'Switch to Show All to review completed items.' : 'Type above and press Enter — items save automatically.';
    emp.appendChild(st); emp.appendChild(sub);
    el.appendChild(emp);
    return;
  }
  vis.forEach(function(it){
    var r = document.createElement('div');
    r.className = 'row' + (it.done ? ' done' : '');
    var cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = !!it.done; cb.setAttribute('aria-label', 'Mark complete');
    cb.onchange = function(){ it.done = cb.checked; flashSaved(); render(); };
    var sp = document.createElement('span'); sp.className = 'txt'; sp.textContent = it.text;
    var mt = document.createElement('span'); mt.className = 'meta'; mt.textContent = it.done ? 'DONE' : 'OPEN';
    var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'ghost'; rm.textContent = '×'; rm.setAttribute('aria-label', 'Remove item');
    rm.onclick = function(){ items = items.filter(function(x){ return x.id !== it.id; }); flashSaved(); render(); };
    r.appendChild(cb); r.appendChild(sp); r.appendChild(mt); r.appendChild(rm);
    el.appendChild(r);
  });
}
document.getElementById('btn_add').onclick = function(){
  var inp = document.getElementById('inp');
  var t = (inp.value || '').trim();
  if(!t) return;
  items.unshift({ id: Date.now() + Math.random(), text: t, done: false });
  inp.value = ''; flashSaved(); render();
};
document.getElementById('inp').onkeydown = function(e){ if(e.key==='Enter') document.getElementById('btn_add').click(); };
document.getElementById('search').oninput = function(e){ query = e.target.value || ''; render(); };
document.getElementById('btn_open').onclick = function(){
  onlyOpen = !onlyOpen;
  document.getElementById('btn_open').textContent = onlyOpen ? 'Show All' : 'Open Only';
  render();
};
document.getElementById('btn_clear').onclick = function(){
  items = items.filter(function(x){ return !x.done; });
  flashSaved(); render();
};
document.getElementById('btn_exp').onclick = function(){
  try { navigator.clipboard.writeText(JSON.stringify({ title: ${JSON.stringify(title)}, items: items }, null, 2)); } catch(e){}
  document.getElementById('btn_exp').textContent = 'Copied';
  setTimeout(function(){ document.getElementById('btn_exp').textContent = 'Copy JSON'; }, 1200);
};
render();
</script>
</body>
</html>`
  return sanitizeClientHtml(rawDoc, title, accent) || rawDoc
}


interface LiveAiSource {
  title: string
  url: string
  snippet?: string
}

interface LiveAiItem {
  id?: string
  title: string
  detail?: string
  tag?: string
  done?: boolean
}

function buildLiveSynthesizedHtml(opts: {
  title: string
  prompt: string
  verb: string
  accent: string
  summary: string
  sources: LiveAiSource[]
  items: LiveAiItem[]
  sourceLabel: string
}): string {
  const esc = (s: string) =>
    String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const safeTitle = esc(opts.title)
  const safePrompt = esc(opts.prompt)
  const safeSummary = esc(opts.summary)
  const safeBadge = esc(opts.sourceLabel)
  const initialItems = (
    opts.items.length > 0
      ? opts.items
      : opts.sources.map((s, i) => ({
          id: `src_${i}`,
          title: s.title || s.url,
          detail: s.snippet || s.url,
          tag: 'SOURCE',
          done: false,
        }))
  ).slice(0, 24)
  const safeSourcesHtml = opts.sources
    .slice(0, 10)
    .map(
      (s) =>
        `<div class="src"><div class="src-t">${esc(s.title || s.url)}</div>${
          s.url ? `<div class="src-u">${esc(s.url)}</div>` : ''
        }${s.snippet ? `<div class="src-s">${esc(s.snippet)}</div>` : ''}</div>`,
    )
    .join('')

  const rawDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#07080b;color:#f1f5f9;font-family:"Inter",system-ui,-apple-system,Segoe UI,Roboto,sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased}
body{padding:18px;display:flex;flex-direction:column;gap:12px;background-image:radial-gradient(640px 220px at 50% -40px,${opts.accent}14,transparent 72%)}
.hdr{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(255,255,255,.08);padding-bottom:12px}
.badge{flex-shrink:0;font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:${opts.accent};background:${opts.accent}18;border:1px solid ${opts.accent}44;padding:5px 9px;border-radius:999px}
h1{margin:0;font-size:15px;font-weight:600;letter-spacing:-.02em;color:#f1f5f9}
.sub{font:11.5px/1.45 "Inter",system-ui,sans-serif;color:#94a3b8;margin-top:3px}
.summary{background:#0c0e13;border:1px solid rgba(255,255,255,.09);box-shadow:inset 0 1px 0 rgba(255,255,255,.07);border-radius:12px;padding:13px 15px;font-size:12.5px;color:#f1f5f9;line-height:1.6;white-space:pre-wrap}
.sec-h{font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:#94a3b8;margin-top:4px}
.srcs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}
.src{background:#0c0e13;border:1px solid rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.05);border-radius:12px;padding:10px 12px;transition:border-color 140ms cubic-bezier(.22,1,.36,1)}
.src:hover{border-color:rgba(255,255,255,.18)}
.src-t{font-size:12px;font-weight:600;color:#f1f5f9}
.src-u{font:10.5px/1.35 "JetBrains Mono",ui-monospace,monospace;color:${opts.accent};margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.src-s{font-size:11.5px;color:#94a3b8;margin-top:4px;line-height:1.45}
.bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
input[type="text"],input:not([type]){background:#0c0e13;border:1px solid rgba(255,255,255,.10);color:#f1f5f9;border-radius:8px;padding:8px 11px;font-size:12px;outline:none;transition:border-color 140ms cubic-bezier(.22,1,.36,1),box-shadow 140ms cubic-bezier(.22,1,.36,1)}
input::placeholder{color:#7b8ba1}
input:focus-visible{border-color:${opts.accent};box-shadow:0 0 0 2px ${opts.accent}44}
button{background:#0c0e13;border:1px solid rgba(255,255,255,.10);color:#f1f5f9;border-radius:8px;padding:7px 11px;font:600 11px/1 "Inter",system-ui,sans-serif;cursor:pointer;transition:background-color 140ms cubic-bezier(.22,1,.36,1),border-color 140ms cubic-bezier(.22,1,.36,1)}
button:hover{background:#141824;border-color:rgba(255,255,255,.18)}
button:focus-visible{outline:2px solid ${opts.accent};outline-offset:2px}
button.pri{background:${opts.accent};border-color:${opts.accent};color:#07080b}
.list{display:flex;flex-direction:column;gap:6px}
.row{display:flex;align-items:flex-start;gap:10px;background:#0c0e13;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px 12px;font-size:12.5px}
.row.done{opacity:.6;text-decoration:line-through}
.row-d{font-size:11.5px;color:#94a3b8;margin-top:2px}
.meta{font:600 10px/1 "JetBrains Mono",ui-monospace,monospace;color:${opts.accent};margin-left:auto;flex-shrink:0}
input[type="checkbox"]{accent-color:${opts.accent};width:15px;height:15px;cursor:pointer;margin-top:2px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:.01ms!important;animation-duration:.01ms!important}}
</style>
</head>
<body>
<div class="hdr">
  <div><h1>${safeTitle}</h1><div class="sub">${safePrompt}</div></div>
  <span class="badge">${safeBadge}</span>
</div>
${safeSummary ? `<div class="summary">${safeSummary}</div>` : ''}
${safeSourcesHtml ? `<div class="sec-h">Live Web Citations (${opts.sources.length})</div><div class="srcs">${safeSourcesHtml}</div>` : ''}
<div class="sec-h">Interactive Action Items</div>
<div class="bar">
  <input id="inp" style="flex:1;min-width:160px" placeholder="Add follow-up action or note..." />
  <button class="pri" data-uprize-action="add_item" id="btn_add">+ Add</button>
  <button data-uprize-action="filter_open" id="btn_open">Open Only</button>
  <button data-uprize-action="export_json" id="btn_exp">Copy JSON</button>
</div>
<div class="list" id="list"></div>
<script>
var items = ${JSON.stringify(initialItems)};
var onlyOpen = false;
function render(){
  var el = document.getElementById('list');
  el.innerHTML = '';
  var vis = items.filter(function(it){ return !onlyOpen || !it.done; });
  vis.forEach(function(it){
    var row = document.createElement('div');
    row.className = 'row' + (it.done ? ' done' : '');
    var cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = !!it.done;
    cb.onchange = function(){ it.done = cb.checked; render(); };
    var box = document.createElement('div');
    box.style.flex = '1';
    var t = document.createElement('div'); t.textContent = it.title || '';
    box.appendChild(t);
    if (it.detail) {
      var d = document.createElement('div'); d.className = 'row-d'; d.textContent = it.detail;
      box.appendChild(d);
    }
    var m = document.createElement('span'); m.className = 'meta'; m.textContent = it.tag || (it.done ? 'DONE' : 'LIVE');
    row.appendChild(cb); row.appendChild(box); row.appendChild(m);
    el.appendChild(row);
  });
}
document.getElementById('btn_add').onclick = function(){
  var inp = document.getElementById('inp');
  var t = (inp.value || '').trim();
  if(!t) return;
  items.unshift({ id: 'u_' + Date.now(), title: t, tag: 'USER', done: false });
  inp.value = ''; render();
};
document.getElementById('inp').onkeydown = function(e){ if(e.key==='Enter') document.getElementById('btn_add').click(); };
document.getElementById('btn_open').onclick = function(){
  onlyOpen = !onlyOpen;
  document.getElementById('btn_open').textContent = onlyOpen ? 'Show All' : 'Open Only';
  render();
};
document.getElementById('btn_exp').onclick = function(){
  try { navigator.clipboard.writeText(JSON.stringify({ title: ${JSON.stringify(opts.title)}, summary: ${JSON.stringify(opts.summary)}, items: items }, null, 2)); } catch(e){}
  document.getElementById('btn_exp').textContent = 'Copied!';
  setTimeout(function(){ document.getElementById('btn_exp').textContent = 'Copy JSON'; }, 1200);
};
render();
</script>
</body>
</html>`
  return sanitizeClientHtml(rawDoc, opts.title, opts.accent) || rawDoc
}

async function tryParentPostMessageAiGenerate(opts: {
  prompt: string
  verb: string
  title: string
  accent: string
  currentSpec?: string
}): Promise<{ htmlSource?: string; a2uiSource?: string; title?: string; subtitle?: string } | null> {
  if (typeof window === 'undefined' || window.self === window.top || typeof window.parent?.postMessage !== 'function') {
    return null
  }
  const requestId = `oaw_ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  return new Promise((resolve) => {
    let settled = false
    const finish = (val: { htmlSource?: string; a2uiSource?: string; title?: string; subtitle?: string } | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      window.removeEventListener('message', onMsg)
      resolve(val)
    }
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data as {
        type?: string
        requestId?: string
        ok?: boolean
        text?: string
        summary?: string
        sources?: Array<{ title?: string; url?: string; snippet?: string }>
        items?: Array<{ id?: string; title?: string; name?: string; detail?: string; summary?: string; tag?: string }>
        spec?: unknown
        htmlSource?: string
        a2uiSource?: string
        title?: string
        subtitle?: string
      } | null
      if (!d || typeof d !== 'object' || d.type !== 'openaw:ai_result' || d.requestId !== requestId) return
      if (d.ok === false) {
        finish(null)
        return
      }
      if (d.htmlSource || d.a2uiSource) {
        finish({
          htmlSource: d.htmlSource,
          a2uiSource: d.a2uiSource,
          title: d.title || opts.title,
          subtitle: d.subtitle || 'OpenAW Live AI',
        })
        return
      }
      const summary = String(d.text || d.summary || '').trim()
      const sources: LiveAiSource[] = Array.isArray(d.sources)
        ? d.sources.map((s) => ({ title: String(s.title || s.url || 'Source'), url: String(s.url || ''), snippet: s.snippet }))
        : []
      const items: LiveAiItem[] = Array.isArray(d.items)
        ? d.items.map((it) => ({
            id: it.id,
            title: String(it.title || it.name || 'Item'),
            detail: it.detail || it.summary,
            tag: it.tag || 'LIVE',
          }))
        : []
      const specA2ui = typeof d.spec === 'string' && d.spec.trim() ? d.spec.trim() : undefined
      if (!summary && sources.length === 0 && items.length === 0 && !specA2ui) {
        finish(null)
        return
      }
      const htmlSource = buildLiveSynthesizedHtml({
        title: d.title || opts.title,
        prompt: opts.prompt,
        verb: opts.verb,
        accent: opts.accent,
        summary: summary || `Live synthesis for "${opts.prompt}"`,
        sources,
        items,
        sourceLabel: 'OPENAW · LIVE AI',
      })
      finish({
        htmlSource,
        a2uiSource: specA2ui,
        title: d.title || opts.title,
        subtitle: d.subtitle || 'OpenAW Parent AI + Web Search',
      })
    }
    const timer = window.setTimeout(() => finish(null), 25000)
    window.addEventListener('message', onMsg)
    try {
      window.parent.postMessage(
        {
          type: 'openaw:ai_generate',
          requestId,
          prompt: opts.prompt,
          verb: opts.verb,
          title: opts.title,
          currentSpec: opts.currentSpec,
          needWebSearch: true,
        },
        '*',
      )
    } catch {
      finish(null)
    }
  })
}

async function tryOpenawCloudSynthesize(opts: {
  prompt: string
  verb: string
  title: string
  accent: string
  currentSpec?: string
}): Promise<{ htmlSource: string; title: string; subtitle: string } | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function' || typeof window.location?.protocol !== 'string') {
    return null
  }
  const proto = window.location.protocol
  if (proto !== 'https:' && !isStaticOnlyHost()) {
    return null
  }
  let apiBase = 'https://www.openaw.org'
  try {
    const qApi = new URLSearchParams(window.location.search).get('openaw_api')?.trim()
    if (qApi) apiBase = qApi.replace(/\/+$/, '')
  } catch { /* ignore */ }

  const [searchRes, askRes] = await Promise.allSettled([
    fetch(`${apiBase}/api/search`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: opts.prompt, mode: 'quick', max_results: 6, synthesize: true }),
      signal: AbortSignal.timeout(18000),
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(`${apiBase}/api/ask`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: opts.prompt,
        prompt: opts.prompt,
        currentSpec: opts.currentSpec,
        needWebSearch: true,
      }),
      signal: AbortSignal.timeout(22000),
    }).then((r) => (r.ok ? r.json() : null)),
  ])

  const sDoc = (searchRes.status === 'fulfilled' ? searchRes.value : null) as Record<string, unknown> | null
  const aDoc = (askRes.status === 'fulfilled' ? askRes.value : null) as Record<string, unknown> | null

  const summary = String(
    aDoc?.answer || aDoc?.text || aDoc?.summary || sDoc?.answer || sDoc?.summary || '',
  ).trim()
  const rawSources = (
    (Array.isArray(aDoc?.sources) ? aDoc.sources : null) ||
    (Array.isArray(sDoc?.results) ? sDoc.results : null) ||
    (Array.isArray(sDoc?.items) ? sDoc.items : null) ||
    []
  ) as Array<Record<string, unknown>>
  const rawItems = (Array.isArray(aDoc?.items) ? aDoc.items : []) as Array<Record<string, unknown>>

  const sources: LiveAiSource[] = rawSources.map((s) => ({
    title: String(s.title || s.name || s.url || 'Source'),
    url: String(s.url || s.href || ''),
    snippet: s.snippet ? String(s.snippet) : s.description ? String(s.description) : undefined,
  }))
  const items: LiveAiItem[] = rawItems.map((it) => ({
    id: it.id ? String(it.id) : undefined,
    title: String(it.title || it.name || it.text || 'Item'),
    detail: it.detail ? String(it.detail) : it.summary ? String(it.summary) : undefined,
    tag: it.tag ? String(it.tag) : 'LIVE',
  }))

  if (!summary && sources.length === 0 && items.length === 0) {
    return null
  }
  const htmlSource = buildLiveSynthesizedHtml({
    title: opts.title,
    prompt: opts.prompt,
    verb: opts.verb,
    accent: opts.accent,
    summary: summary || `Live web search results for "${opts.prompt}"`,
    sources,
    items,
    sourceLabel: 'OPENAW CLOUD · LIVE',
  })
  return {
    htmlSource,
    title: opts.title,
    subtitle: sources.length > 0 ? `Live Web Search (${sources.length} sources) · OpenAW` : 'OpenAW Cloud AI',
  }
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
  currentSpec?: string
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
  const accent = VERB_ACCENT[verb] || '#38BDF8'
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

  // 2.5 Live Web / Embedded Parent Iframe Bridge (openaw:ai_generate -> openaw.org /api/search + /api/ask)
  const parentLive = await tryParentPostMessageAiGenerate({
    prompt,
    verb,
    title,
    accent,
    currentSpec: params.currentSpec || previousHtml,
  })
  if (parentLive && (parentLive.htmlSource || parentLive.a2uiSource)) {
    const htmlOut = parentLive.htmlSource || ''
    recordLocalModelUsage({
      tokensEst: Math.ceil((prompt.length + (htmlOut.length || parentLive.a2uiSource?.length || 0)) / 4),
      latencyMs: 120,
      costUsd: 0,
      sovereign: true,
    })
    return {
      ok: true,
      engine: parentLive.a2uiSource && !htmlOut ? 'a2ui-compiler' : 'local-html',
      title: parentLive.title || title,
      subtitle: parentLive.subtitle || 'OpenAW Live AI',
      verb,
      accent,
      surfaceId,
      htmlSource: htmlOut,
      a2uiSource: parentLive.a2uiSource,
      actions: extractActionsFromHtml(htmlOut),
      modelRoute: selectModelRoute({
        taskClass,
        osTier,
        allowLocalLoopback: false,
        allowCloudByok: false,
      }),
    }
  }

  const cloudLive = await tryOpenawCloudSynthesize({
    prompt,
    verb,
    title,
    accent,
    currentSpec: params.currentSpec || previousHtml,
  })
  if (cloudLive) {
    recordLocalModelUsage({
      tokensEst: Math.ceil((prompt.length + cloudLive.htmlSource.length) / 4),
      latencyMs: 240,
      costUsd: 0,
      sovereign: true,
    })
    return {
      ok: true,
      engine: 'local-html',
      title: cloudLive.title,
      subtitle: cloudLive.subtitle,
      verb,
      accent,
      surfaceId,
      htmlSource: cloudLive.htmlSource,
      actions: extractActionsFromHtml(cloudLive.htmlSource),
      modelRoute: selectModelRoute({
        taskClass,
        osTier,
        allowLocalLoopback: false,
        allowCloudByok: false,
      }),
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
  a2ui_messages: Array<Record<string, unknown>>
  hotbar_actions: Array<{ key: string; id: string; label: string; actionName: string }>
  tool_meta?: McpUiToolDef
}

/**
 * Deterministic client-side A2UI v0.9 MCP-to-UI projector fallback so clicking
 * "Project UI" in static-export or Next.js mode always renders an interactive
 * A2UI form & F1-F10 hotbar preview instead of failing with HTTP 404.
 */
export function buildClientMcpUiProjection(
  packRaw: string,
  toolRaw: string,
  schema?: {
    properties?: Record<
      string,
      {
        type?: string
        title?: string
        description?: string
        default?: unknown
        enum?: string[]
        minimum?: number
        maximum?: number
      }
    >
  },
  opts?: { org?: string; trustTier?: A2aTrustTier },
): ClientMcpUiProjection {
  const pack = (packRaw || 'mcp-tool').trim().slice(0, 80) || 'mcp-tool'
  const tool = (toolRaw || `${pack}.run`).trim().slice(0, 80) || `${pack}.run`
  const catalogMatch = getStaticMcpUiCatalog(opts?.org || 'acme').tools?.find(
    (t) => t.pack === pack && t.tool === tool,
  )
  const trustTier: A2aTrustTier = opts?.trustTier || catalogMatch?.trust_tier || 'T1'
  const slug = `${pack}_${tool}`.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'tool'
  const surfaceId = `mcp_${slug}`
  const props =
    schema?.properties && Object.keys(schema.properties).length > 0
      ? schema.properties
      : catalogMatch?.schema?.properties && Object.keys(catalogMatch.schema.properties).length > 0
        ? catalogMatch.schema.properties
        : {
            query: { type: 'string', title: 'Query / Input', description: `Input for ${tool}` },
            dry_run: { type: 'boolean', title: 'Dry run (preview first)', default: true },
          }

  const components: Array<Record<string, unknown>> = [
    {
      id: 'title',
      component: 'Text',
      variant: 'h2',
      text: catalogMatch ? `${catalogMatch.title} (${pack}.${tool})` : `MCP Tool · ${tool}`,
    },
    {
      id: 'sub',
      component: 'Text',
      variant: 'caption',
      text: `${catalogMatch?.description || `Projected from ${pack}`} · Trust ${trustTier} · A2UI v0.9 (client preview)`,
    },
  ]
  const dataModel: Record<string, unknown> = { pack, tool, org: opts?.org || 'acme', trust_tier: trustTier }
  const childIds = ['title', 'sub']

  if (trustTier === 'T2') {
    components.push({
      id: 't2_warn',
      component: 'Text',
      variant: 'caption',
      text: '⚠ T2 FAIL-CLOSED GATE: Live mutation requires explicit confirm_t2 + Decision Card ID approval.',
    })
    childIds.push('t2_warn')
  }

  let idx = 0
  for (const [fname, fmeta] of Object.entries(props).slice(0, 8)) {
    const cid = `f_${idx++}`
    const lbl = String(fmeta?.title || fname).slice(0, 64)
    const ftype = String(fmeta?.type || 'string').toLowerCase()
    if (ftype === 'boolean') {
      dataModel[fname] = Boolean(fmeta?.default ?? false)
      components.push({ id: cid, component: 'CheckBox', label: lbl, value: { path: `/${fname}` } })
    } else if (Array.isArray(fmeta?.enum) && fmeta.enum.length > 0) {
      const optsList = fmeta.enum.slice(0, 12).map((v) => ({ label: String(v), value: String(v) }))
      dataModel[fname] = String(fmeta.default ?? optsList[0].value)
      components.push({ id: cid, component: 'ChoicePicker', label: lbl, value: { path: `/${fname}` }, options: optsList })
    } else if ((ftype === 'number' || ftype === 'integer') && (fmeta?.minimum !== undefined || fmeta?.maximum !== undefined)) {
      const min = Number(fmeta.minimum ?? 0)
      const max = Number(fmeta.maximum ?? 100)
      dataModel[fname] = Number(fmeta.default ?? min)
      components.push({ id: cid, component: 'Slider', label: lbl, min, max, value: { path: `/${fname}` } })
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
  for (const k of Object.keys(dataModel).slice(0, 12)) {
    ctxMap[k] = { path: `/${k}` }
  }
  components.push({
    id: 'btn_run',
    component: 'Button',
    text: trustTier === 'T2' ? `Preview / Gate ${tool} (T2)` : `Invoke ${tool}`,
    action: { event: { name: 'mcp_invoke', context: ctxMap } },
  })
  components.push({
    id: 'btn_reset',
    component: 'Button',
    variant: 'secondary',
    text: 'Dry-Run Inspect',
    action: { event: { name: 'mcp_dry_run', context: ctxMap } },
  })
  components.push({
    id: 'action_row',
    component: 'Row',
    children: ['btn_run', 'btn_reset'],
  })
  childIds.push('action_row')
  components.unshift({ id: 'root', component: 'Column', children: childIds })

  const messages: Array<Record<string, unknown>> = [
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
    a2ui_messages: messages,
    hotbar_actions: [
      { key: 'F1', id: 'btn_run', label: `Run ${tool}`, actionName: 'mcp_invoke' },
      { key: 'F2', id: 'btn_reset', label: 'Dry-Run', actionName: 'mcp_dry_run' },
    ],
    tool_meta: catalogMatch,
  }
}

export interface OccupySaasStaticPreviewApp {
  id: OccupySaasAppId
  name: string
  replaces: string
  category: string
  port: number
  accent: string
  summary: string
  repo: string
  agentId: string
  defaultMcpTool: { pack: string; tool: string }
}

export interface OccupySaasStaticPreviewState {
  mode: 'static_preview'
  apps: readonly OccupySaasStaticPreviewApp[]
  bundles: ReadonlyArray<{ id: string; name: string; description: string; apps: OccupySaasAppId[] }>
  engines: ReadonlyArray<{ id: string; label: string; summary: string }>
}

export function getOccupySaasStaticPreview(): OccupySaasStaticPreviewState {
  return {
    mode: 'static_preview',
    apps: [
      { id: 'zeroauthy', name: 'ZeroAuthy', replaces: 'Auth0 / Okta', category: 'Identity & SSO', port: 8443, accent: '#38BDF8', summary: 'OpenID Certified OIDC, SAML 2.0, Passkeys, MFA & SCIM', repo: 'https://github.com/occupysaas/zeroauthy', agentId: 'zeroauthy-agent', defaultMcpTool: { pack: 'zeroauthy', tool: 'session.inspect' } },
      { id: 'salescompel', name: 'SalesCompel', replaces: 'Salesforce CRM', category: 'Revenue & CRM', port: 8080, accent: '#38BDF8', summary: 'Salesforce API-compatible accounts, deals & pipeline', repo: 'https://github.com/occupysaas/salescompel', agentId: 'salescompel-agent', defaultMcpTool: { pack: 'salescompel', tool: 'deals.list' } },
      { id: 'gidora', name: 'Gidora', replaces: 'Jira Cloud', category: 'Engineering & Issues', port: 8084, accent: '#60A5FA', summary: 'Jira Cloud REST API projects, sprints, boards & automation', repo: 'https://github.com/occupysaas/gidora', agentId: 'gidora-agent', defaultMcpTool: { pack: 'gidora', tool: 'issues.list' } },
      { id: 'signxline', name: 'SignXLine', replaces: 'DocuSign eSignature', category: 'Legal & eSignature', port: 8444, accent: '#F59E0B', summary: 'DocuSign REST v2.1 wire-compatible signing & PDF seals', repo: 'https://github.com/occupysaas/signxline', agentId: 'signxline-agent', defaultMcpTool: { pack: 'signxline', tool: 'envelopes.list' } },
      { id: 'sophidora', name: 'Sophidora', replaces: 'Confluence Wiki', category: 'Knowledge & Docs', port: 8086, accent: '#A78BFA', summary: 'Confluence-compatible versioned team wiki & XML import', repo: 'https://github.com/occupysaas/sophidora', agentId: 'sophidora-agent', defaultMcpTool: { pack: 'sophidora', tool: 'pages.list' } },
      { id: 'servidora', name: 'Servidora', replaces: 'ServiceNow ITSM', category: 'IT Service Desk', port: 8088, accent: '#38BDF8', summary: 'ServiceNow Table API IT service desk, incidents & CMDB', repo: 'https://github.com/occupysaas/servidora', agentId: 'servidora-agent', defaultMcpTool: { pack: 'servidora', tool: 'incidents.list' } },
      { id: 'serenehr', name: 'SereneHR', replaces: 'BambooHR', category: 'HR & People Ops', port: 8089, accent: '#EC4899', summary: 'BambooHR-compatible employee directory, PTO, reviews, onboarding & segregated ADA medical vault', repo: 'https://github.com/occupysaas/serenehr', agentId: 'serenehr-agent', defaultMcpTool: { pack: 'serenehr', tool: 'employees.list' } },
      { id: 'whisperwell', name: 'Whisperwell', replaces: 'Slack / Zulip', category: 'Team Messaging', port: 8091, accent: '#38BDF8', summary: 'Zulip /api/v1/* team & agent rooms over hosted AitherRelay + AitherMesh wire', repo: 'https://github.com/Aitherium/whisperwell-mobile', agentId: 'whisperwell-agent', defaultMcpTool: { pack: 'whisperwell', tool: 'streams.list' } },
      { id: 'greetwell', name: 'Greetwell', replaces: 'Intercom / Fin', category: 'Customer Support', port: 8093, accent: '#38BDF8', summary: 'Intercom-compatible shared inbox, website chat widget, help center & $0.00/resolution local AI (SalesCompel + Gidora + Sophidora linked)', repo: 'https://github.com/occupysaas/greetwell', agentId: 'greetwell-agent', defaultMcpTool: { pack: 'greetwell', tool: 'conversations.list' } },
      { id: 'datawell', name: 'DataWell', replaces: 'Datadog', category: 'Observability & Data', port: 8095, accent: '#8B5CF6', summary: 'Datadog-compatible metrics, logs, OTLP traces, SLO monitors & Chronicle .anb replay receipts across all 10 Hydra heads', repo: 'https://github.com/occupysaas/datawell', agentId: 'datawell-agent', defaultMcpTool: { pack: 'datawell', tool: 'monitors.list' } },
    ],
    bundles: [
      { id: 'occupy-hydra-10', name: 'Full 10-Headed Occupy Hydra Suite', description: 'All 10 Heads: ZeroAuthy, SalesCompel, Gidora, SignXLine, Sophidora, Servidora, SereneHR, Whisperwell, Greetwell & DataWell', apps: ['zeroauthy', 'salescompel', 'gidora', 'signxline', 'sophidora', 'servidora', 'serenehr', 'whisperwell', 'greetwell', 'datawell'] },
      { id: 'occupy-hydra-8', name: 'Occupy Hydra 8-Head Core', description: 'ZeroAuthy, SalesCompel, Gidora, SignXLine, Sophidora, Servidora, SereneHR & Whisperwell', apps: ['zeroauthy', 'salescompel', 'gidora', 'signxline', 'sophidora', 'servidora', 'serenehr', 'whisperwell'] },
      { id: 'full-suite', name: 'Full OccupySaaS Business Suite (Core 6)', description: 'Identity, CRM, Jira Issues, DocuSign eSign, Wiki & ITSM', apps: ['zeroauthy', 'salescompel', 'gidora', 'signxline', 'sophidora', 'servidora'] },
      { id: 'people-comms', name: 'People Ops & Team Comms Stack', description: 'ZeroAuthy SSO + SereneHR + Whisperwell + SignXLine Offer Signing', apps: ['zeroauthy', 'serenehr', 'whisperwell', 'signxline'] },
      { id: 'revenue-ops', name: 'Revenue & Contracts Stack', description: 'ZeroAuthy SSO + SalesCompel CRM + SignXLine eSignature', apps: ['zeroauthy', 'salescompel', 'signxline'] },
      { id: 'engineering-ops', name: 'Engineering & Knowledge Stack', description: 'ZeroAuthy SSO + Gidora Issues + Sophidora Team Wiki', apps: ['zeroauthy', 'gidora', 'sophidora'] },
      { id: 'it-ops', name: 'IT Service & Operations Stack', description: 'ZeroAuthy SSO + Servidora ITSM + Gidora + Sophidora KB', apps: ['zeroauthy', 'servidora', 'gidora', 'sophidora'] },
      { id: 'identity-core', name: 'Identity Core', description: 'ZeroAuthy OIDC/SAML/MFA foundation for AitherIdentity', apps: ['zeroauthy'] },
    ],
    engines: [
      { id: 'aitherzero', label: 'AitherZero (.psd1 + pwsh)', summary: 'Declarative 3069_Deploy-OccupySaaSSuite.ps1 playbook & Quadlets' },
      { id: 'awrun', label: 'awrun Priority Queue', summary: 'Audited job queue (`awrun submit --kind aitherzero|comet-deploy`)' },
      { id: 'aithercomet', label: 'AitherComet Fleet', summary: 'Multi-node Podman Quadlet orchestration over AitherMesh' },
      { id: 'quadlet', label: 'Local Podman Quadlet', summary: 'Rootless systemd user quadlets directly on this UprizeOS workstation' },
    ],
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// UPRIZEOS BUSINESS SERVER OS — Static Preview Catalog, Dry-Run Planner & Caddyfile
// ═══════════════════════════════════════════════════════════════════════════

export const SERVER_STATIC_PREVIEW_BANNER =
  'Static Preview — Connect UprizeOS Server Bridge (:47940) to apply'

export function normalizeOrgSlug(raw?: string): string {
  const clean = String(raw || 'acme')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
  return clean || 'acme'
}

export function getServerManagerStaticCatalog(
  orgInput = 'acme',
  internalDomainInput?: string,
  publicDomainInput = '',
  entitledPacks: readonly string[] = [],
): ServerCatalogResponse {
  const org = normalizeOrgSlug(orgInput)
  const internalDomain = (internalDomainInput || `${org}.internal`).trim().toLowerCase() || `${org}.internal`
  const publicDomain = publicDomainInput.trim().toLowerCase()
  const entitledSet = new Set(entitledPacks)

  const coreRoles: ServerCoreRole[] = [
    {
      id: 'zeroauthy-dc',
      name: 'Domain & Identity Controller',
      summary: 'Pure Apache-2.0 ZeroAuthy (:8443) — OIDC, SAML 2.0, Passkeys, MFA, SCIM & org directory. Zero AitherIdentity monolith dependency.',
      license: 'core',
      entitled: true,
      port: 8443,
      subdomain: 'auth',
      scheme: 'https',
      ram_mb: 384,
      disk_gb: 2,
      aw_bricks: ['awiam', 'awbac', 'awdit', 'awseal', 'awnboard', 'awscope'],
      requires_roles: [],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Identity & Directory',
    },
    {
      id: 'ingress-caddy',
      name: 'Ingress, DNS & Internal CA',
      summary: `Built-in Caddy split-horizon reverse proxy (*.${internalDomain} internal CA TLS + optional public ACME or AitherTunnel HTTPS).`,
      license: 'core',
      entitled: true,
      port: 443,
      subdomain: 'server',
      scheme: 'https',
      ram_mb: 256,
      disk_gb: 1,
      aw_bricks: ['awwall', 'awtunnel', 'awport', 'awdit'],
      requires_roles: [],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Networking & TLS',
    },
    {
      id: 'storage-strata',
      name: 'Object & File Storage',
      summary: 'S3-compatible AitherStrata buckets for attachments, signed PDFs, wiki media, and encrypted snapshots.',
      license: 'core',
      entitled: true,
      port: 8119,
      subdomain: 'files',
      scheme: 'http',
      ram_mb: 512,
      disk_gb: 20,
      aw_bricks: ['awstorage', 'awclassify', 'awshare', 'awrecover'],
      requires_roles: ['ingress-caddy'],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Storage',
    },
    {
      id: 'mail-smtp',
      name: 'Transactional Mail & Relay',
      summary: 'Sovereign SMTP / AitherMail relay for invites, SignXLine e-signature links, alerts, and ITSM ticket mail.',
      license: 'core',
      entitled: true,
      port: 1025,
      subdomain: 'mail',
      scheme: 'http',
      ram_mb: 256,
      disk_gb: 4,
      aw_bricks: ['awmail', 'awdit', 'awlert'],
      requires_roles: ['zeroauthy-dc'],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Messaging',
    },
    {
      id: 'ai-local-engine',
      name: 'Local AI Engine',
      summary: 'Local Bonsai / awzeal $0 inference lane for private company copilots, doc search, and voice server control.',
      license: 'core',
      entitled: true,
      port: 10000,
      subdomain: 'ai',
      scheme: 'http',
      ram_mb: 2048,
      disk_gb: 8,
      aw_bricks: ['awrouter', 'awnode', 'awdk', 'awgov', 'awpermit', 'awtoll'],
      requires_roles: [],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Local AI',
    },
    {
      id: 'backup-recover',
      name: 'Backup & Recovery',
      summary: 'Scheduled awrise-driven snapshots, encrypted volume exports, and automated restore verification.',
      license: 'core',
      entitled: true,
      port: null,
      subdomain: 'backup',
      scheme: 'https',
      ram_mb: 256,
      disk_gb: 15,
      aw_bricks: ['awrecover', 'awstorage', 'awrise', 'awseal', 'awlert'],
      requires_roles: [],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Resilience',
    },
    {
      id: 'workstation-fleet',
      name: 'Workstation Domain & GPO',
      summary: '1-Code Workstation Join issuer (UPRIZE-ORG-XXXX-XXXX), awsettings Group Policy server, pinned awpatch signer key, and enrolled PC inventory.',
      license: 'core',
      entitled: true,
      port: 47940,
      subdomain: 'join',
      scheme: 'https',
      ram_mb: 256,
      disk_gb: 2,
      aw_bricks: ['awsettings', 'awnboard', 'awseal', 'awdesk', 'awpatch', 'awdit'],
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Fleet & Policy',
    },
    {
      id: 'soc-microsec',
      name: 'Autonomous SOC (AitherMicroSec)',
      summary: 'Continuous threat telemetry, behavioral guardrails, compliance posture & response; feeds verified RED->PATCH->GREEN bundles into patch-awpatch (flat per-server commercial pack).',
      license: 'addon:microsec',
      entitled: entitledSet.has('addon:microsec'),
      port: 8215,
      subdomain: 'soc',
      scheme: 'https',
      ram_mb: 1024,
      disk_gb: 10,
      aw_bricks: ['awpatch', 'awlert', 'awwall', 'awdit', 'awgov', 'awrise'],
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Security & SOC',
    },
    {
      id: 'patch-awpatch',
      name: 'Patch & Update Server (awpatch / WSUS)',
      summary: 'Cryptographically verified security-patch delivery (awseal Ed25519 + RED->PATCH->GREEN receipts), approval-gated rollout, 1-click atomic rollback snapshots, and signed .awpack workstation feeds.',
      license: 'core',
      entitled: true,
      port: 8240,
      subdomain: 'patches',
      scheme: 'http',
      ram_mb: 128,
      disk_gb: 2,
      aw_bricks: ['awpatch', 'awseal', 'awdit', 'awpack', 'awshare', 'awlert', 'awdecide', 'awrise'],
      requires_roles: ['zeroauthy-dc'],
      status: 'preview',
      deployed: false,
      healthy: false,
      category: 'Security & Patching',
    },
  ]

  const solutions: ServerBusinessSolution[] = [
    {
      id: 'crm-salescompel',
      name: 'SalesCompel',
      replaces: 'Salesforce CRM',
      category: 'Revenue & CRM',
      subdomain: 'crm',
      port: 8080,
      scheme: 'http',
      health_path: '/',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 512,
      disk_gb: 4,
      aw_bricks: ['awgov', 'awpermit', 'awdit', 'awrelay', 'awrun', 'awdk'],
      occupysaas_id: 'salescompel',
      summary: 'Apache-2.0 Salesforce API-compatible accounts, deals, forecasts & pipeline.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://crm.${internalDomain}`,
    },
    {
      id: 'issues-gidora',
      name: 'Gidora',
      replaces: 'Jira Cloud',
      category: 'Engineering & Issues',
      subdomain: 'issues',
      port: 8084,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 512,
      disk_gb: 4,
      aw_bricks: ['awgov', 'awpermit', 'awdit', 'awrelay', 'awrun'],
      occupysaas_id: 'gidora',
      summary: 'Apache-2.0 Jira Cloud REST API projects, sprints, boards & issue workflows.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://issues.${internalDomain}`,
    },
    {
      id: 'esign-signxline',
      name: 'SignXLine',
      replaces: 'DocuSign eSign',
      category: 'Legal & eSignature',
      subdomain: 'sign',
      port: 8444,
      scheme: 'https',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 384,
      disk_gb: 6,
      aw_bricks: ['awseal', 'awdit', 'awrun', 'awdecide'],
      occupysaas_id: 'signxline',
      summary: 'Apache-2.0 DocuSign REST v2.1 eSignature envelopes with SHA-256 & awseal audit seals.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://sign.${internalDomain}`,
    },
    {
      id: 'wiki-sophidora',
      name: 'Sophidora',
      replaces: 'Confluence Wiki',
      category: 'Knowledge & Docs',
      subdomain: 'wiki',
      port: 8086,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 384,
      disk_gb: 5,
      aw_bricks: ['awbrain', 'awclassify', 'awdit', 'awshare'],
      occupysaas_id: 'sophidora',
      summary: 'Apache-2.0 Confluence-compatible versioned team wiki, spaces & runbooks.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://wiki.${internalDomain}`,
    },
    {
      id: 'itsm-servidora',
      name: 'Servidora',
      replaces: 'ServiceNow ITSM',
      category: 'IT Service Desk',
      subdomain: 'desk',
      port: 8088,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 512,
      disk_gb: 4,
      aw_bricks: ['awgov', 'awpermit', 'awdit', 'awrelay', 'awdecide'],
      occupysaas_id: 'servidora',
      summary: 'Apache-2.0 ServiceNow Table API IT service desk, incidents, CMDB & Gidora escalation.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://desk.${internalDomain}`,
    },
    {
      id: 'hr-serenehr',
      name: 'SereneHR',
      replaces: 'BambooHR',
      category: 'HR & People Ops',
      subdomain: 'hr',
      port: 8089,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 384,
      disk_gb: 4,
      aw_bricks: ['awiam', 'awbac', 'awdit', 'awseal', 'awclassify'],
      occupysaas_id: 'serenehr',
      summary: 'Apache-2.0 BambooHR-compatible employee directory, PTO, onboarding & segregated ADA medical vault.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://hr.${internalDomain}`,
    },
    {
      id: 'chat-whisperwell',
      name: 'Whisperwell',
      replaces: 'Slack / Zulip',
      category: 'Team Messaging',
      subdomain: 'chat',
      port: 8091,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 384,
      disk_gb: 4,
      aw_bricks: ['awrelay', 'awdit', 'awlert', 'awdesk'],
      occupysaas_id: 'whisperwell',
      summary: 'Apache-2.0 Zulip /api/v1/* team & agent messaging rooms over AitherRelay + AitherMesh wire.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://chat.${internalDomain}`,
    },
    {
      id: 'support-greetwell',
      name: 'Greetwell',
      replaces: 'Intercom / Fin',
      category: 'Customer Support',
      subdomain: 'support',
      port: 8093,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 384,
      disk_gb: 4,
      aw_bricks: ['awrouter', 'awmail', 'awrelay', 'awbrain', 'awdit'],
      occupysaas_id: 'greetwell',
      summary: 'Apache-2.0 Intercom-compatible shared inbox, website chat widget, help center & $0.00/resolution local AI.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://support.${internalDomain}`,
    },
    {
      id: 'obs-datawell',
      name: 'DataWell',
      replaces: 'Datadog',
      category: 'Observability & Data',
      subdomain: 'data',
      port: 8095,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 512,
      disk_gb: 10,
      aw_bricks: ['awdit', 'awseal', 'awlert', 'awtoll', 'awstorage', 'awrecover'],
      occupysaas_id: 'datawell',
      summary: 'Apache-2.0 Datadog-compatible metrics, logs, OTLP traces, SLO monitors & Chronicle .anb replay receipts.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://data.${internalDomain}`,
    },
    {
      id: 'community-discourse',
      name: 'Discourse',
      replaces: 'Community / Forum',
      category: 'Community',
      subdomain: 'community',
      port: 8090,
      scheme: 'http',
      health_path: '/srv/status',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'core',
      entitled: true,
      ram_mb: 1024,
      disk_gb: 8,
      aw_bricks: ['awdiscourse', 'awdit', 'awrun', 'awrise', 'awshare'],
      occupysaas_id: null,
      summary: 'Open-source GPLv2 team & customer discussion forum wired to ZeroAuthy OIDC SSO.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://community.${internalDomain}`,
    },
    {
      id: 'office-aitherone',
      name: 'AitherOne Office',
      replaces: 'Google Docs / O365',
      category: 'Docs & Productivity',
      subdomain: 'office',
      port: 8092,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy', 'storage-strata'],
      license: 'addon:office',
      entitled: entitledSet.has('addon:office'),
      ram_mb: 1024,
      disk_gb: 10,
      aw_bricks: ['awstorage', 'awclassify', 'awseal', 'awdit', 'awshare', 'awdk'],
      occupysaas_id: null,
      summary: 'Collaborative sovereign Docs, Sheets, Slides & publishing backed by AitherStrata S3.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://office.${internalDomain}`,
    },
    {
      id: 'forms-formbridge',
      name: 'FormBridge',
      replaces: 'Typeform / Jotform',
      category: 'Forms & Intake',
      subdomain: 'forms',
      port: 8094,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy'],
      license: 'addon:office',
      entitled: entitledSet.has('addon:office'),
      ram_mb: 256,
      disk_gb: 3,
      aw_bricks: ['awflow', 'awrelay', 'awdit', 'awrun', 'awdecide'],
      occupysaas_id: null,
      summary: 'Sovereign intake forms, approvals & webhook routing into CRM and ITSM.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://forms.${internalDomain}`,
    },
    {
      id: 'company-brain',
      name: 'AitherNexus Brain',
      replaces: 'Glean / Enterprise Search',
      category: 'Knowledge AI',
      subdomain: 'brain',
      port: 8190,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy', 'ai-local-engine'],
      license: 'addon:company-brain',
      entitled: entitledSet.has('addon:company-brain'),
      ram_mb: 1536,
      disk_gb: 12,
      aw_bricks: ['awbrain', 'awm', 'awclassify', 'awresearch', 'awdk', 'awdit', 'awdecide'],
      occupysaas_id: null,
      summary: 'Permission-aware company RAG & semantic search across Deals, Issues, Wiki & Docs.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://brain.${internalDomain}`,
    },
    {
      id: 'smb-field-kit',
      name: 'SMB Field Kit (5 Packs)',
      replaces: 'Multi-tool SaaS Ops',
      category: 'SMB Operations',
      subdomain: 'ops',
      port: 8096,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy', 'ai-local-engine'],
      license: 'addon:smb-field-kit',
      entitled: entitledSet.has('addon:smb-field-kit'),
      ram_mb: 768,
      disk_gb: 6,
      aw_bricks: ['awflow', 'awrun', 'awrelay', 'awgov', 'awpermit', 'awrise', 'awdit'],
      occupysaas_id: null,
      summary: '5 turnkey vertical operations packs (dispatch, invoicing, scheduling, SOPs & client portal).',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://ops.${internalDomain}`,
    },
    {
      id: 'taxdesk',
      name: 'TaxDesk',
      replaces: 'Tax & Bookkeeping Prep',
      category: 'Finance & Tax',
      subdomain: 'tax',
      port: 8097,
      scheme: 'http',
      health_path: '/healthz',
      requires_roles: ['zeroauthy-dc', 'ingress-caddy', 'storage-strata'],
      license: 'addon:taxdesk',
      entitled: entitledSet.has('addon:taxdesk'),
      ram_mb: 512,
      disk_gb: 6,
      aw_bricks: ['awtax', 'awseal', 'awdit', 'awstorage', 'awshare', 'awdecide'],
      occupysaas_id: null,
      summary: 'Local-first receipt vault, ledger categorization & CPA export packs with zero cloud leakage.',
      exposure: 'private',
      status: 'preview',
      deployed: false,
      healthy: false,
      url: `https://tax.${internalDomain}`,
    },
  ]

  const blueprints: ServerBlueprint[] = [
    {
      id: 'smb-in-a-box',
      label: 'Small Business in a Box',
      description: 'Complete sovereign company server: ZeroAuthy DC, Caddy TLS, Backups, Workstation Join/GPO, awpatch verified WSUS updates, SalesCompel CRM, Gidora Issues & SignXLine eSign.',
      audience: 'SMBs & Teams (5–250 seats)',
      roles: ['zeroauthy-dc', 'ingress-caddy', 'backup-recover', 'workstation-fleet', 'patch-awpatch'],
      solutions: ['crm-salescompel', 'issues-gidora', 'esign-signxline'],
      min_vcpu: 4,
      min_ram_gb: 8,
      footprint: '4 vCPU / 8 GiB RAM · 100% Free Core',
      free_core_only: true,
      required_addons: [],
    },
    {
      id: 'engineering-agency',
      label: 'Engineering & Agency',
      description: 'ZeroAuthy SSO, Caddy Ingress, Strata S3, Backups, Local AI Engine, Gidora Issues, Sophidora Wiki & Servidora ITSM.',
      audience: 'Software Teams & Consultancies',
      roles: ['zeroauthy-dc', 'ingress-caddy', 'storage-strata', 'backup-recover', 'ai-local-engine'],
      solutions: ['issues-gidora', 'wiki-sophidora', 'itsm-servidora'],
      min_vcpu: 8,
      min_ram_gb: 16,
      footprint: '8 vCPU / 16 GiB RAM · 100% Free Core',
      free_core_only: true,
      required_addons: [],
    },
    {
      id: 'creative-studio',
      label: 'Creative Studio',
      description: 'Identity, Strata storage, Local AI, SalesCompel CRM, SignXLine client contracts & AitherOne collaborative Office.',
      audience: 'Design, Media & Client Studios',
      roles: ['zeroauthy-dc', 'ingress-caddy', 'storage-strata', 'backup-recover', 'ai-local-engine'],
      solutions: ['crm-salescompel', 'esign-signxline', 'office-aitherone'],
      min_vcpu: 8,
      min_ram_gb: 16,
      footprint: '8 vCPU / 16 GiB RAM · Core + addon:office',
      free_core_only: false,
      required_addons: ['addon:office'],
    },
    {
      id: 'it-compliance-core',
      label: 'IT & Compliance Core',
      description: 'ZeroAuthy DC, Caddy TLS, Backups, Workstation GPO Fleet, awpatch verified WSUS patch delivery, Servidora ITSM, Sophidora Runbooks & AitherMicroSec Autonomous SOC.',
      audience: 'IT Ops, MSPs & Regulated Orgs',
      roles: ['zeroauthy-dc', 'ingress-caddy', 'backup-recover', 'workstation-fleet', 'patch-awpatch', 'soc-microsec'],
      solutions: ['itsm-servidora', 'wiki-sophidora'],
      min_vcpu: 8,
      min_ram_gb: 16,
      footprint: '8 vCPU / 16 GiB RAM · Core + addon:microsec',
      free_core_only: false,
      required_addons: ['addon:microsec'],
    },
  ]

  const oobe: ServerOobeState = {
    completed: false,
    step: 1,
    org_name: org === 'acme' ? 'Acme Corporation' : org.toUpperCase(),
    org_slug: org,
    internal_domain: internalDomain,
    public_domain: publicDomain,
    admin_handle: 'admin',
    admin_mfa_policy: 'passkey_preferred',
    mfa_policy: 'passkey_preferred',
    recovery_confirmed: false,
    selected_blueprint: 'smb-in-a-box',
    uplink_mode: 'sovereign-offline',
  }

  return {
    ok: true,
    mode: 'static_preview',
    edition: 'UprizeOS Business Server OS',
    form_factor: 'Desktop Experience / Server Core',
    org,
    internal_domain: internalDomain,
    public_domain: publicDomain,
    license: {
      tier: 'Free Core · Unlimited Seats',
      seat_limit: 'Unlimited Users ($0 / seat)',
      model: 'Flat Per-Server Commercial Packs (/etc/aither/appliance.lic)',
      license_path: '/etc/aither/appliance.lic',
      entitled_packs: [...entitledPacks],
      core_always_free: true,
      summary: 'Core roles, ZeroAuthy DC, Caddy Ingress, Workstation Join/GPO & all 6 OccupySaaS apps are fail-open Free Forever.',
    },
    core_roles: coreRoles,
    solutions,
    blueprints,
    sovereign_foundation_roles: getStaticSovereignFoundationRoles(),
    oobe,
  }
}

export function getServerDefaultGpo(org = 'acme'): ServerGpoPolicy {
  return {
    org: normalizeOrgSlug(org),
    profile: 'default-workstation',
    trust_org_ca: true,
    require_awdit: true,
    allow_cloud_byok: false,
    ai_routing_mode: 'local_first',
    pinned_apps: [
      'crm-salescompel',
      'issues-gidora',
      'esign-signxline',
      'wiki-sophidora',
      'itsm-servidora',
    ],
    default_shell_tier: 'aitheros',
    awpatch_mode: 'enforce',
    awpatch_signer_pubkey: '',
  }
}

export function getServerStaticPatchStatus(org = 'acme'): ServerPatchStatusResponse {
  const cleanOrg = normalizeOrgSlug(org)
  return {
    ok: true,
    available: false,
    mode: 'audit',
    threat_feed_url: 'http://127.0.0.1:8240',
    signed_patches_endpoint: { available: false, http: 0 },
    deployments_endpoint: { available: false, http: 0 },
    signer_public_key_hex: '',
    local_policy: {
      exists: false,
      awseal_present: false,
      awseal_verified: false,
      bundle_id: `preview-${cleanOrg}-unverified`,
      mode: 'audit',
      policy_dir: '/etc/aither/microsec-rules',
      rules_count: 0,
      signer_public_key_hex: '',
      tree_digest: '',
      updated_utc: '',
      snapshots: [],
    },
    snapshots: [],
    hosts: [],
    deployments: [],
    detail: SERVER_STATIC_PREVIEW_BANNER,
  }
}

const SERVER_BRICK_DESCRIPTIONS: Record<string, string> = {
  awpatch: 'Cryptographic WSUS patch verification, rollout & atomic rollback',
  awrecover: 'Labelled all-or-nothing snapshots & restore verification',
  awwall: 'Fail-closed ingress/egress firewall guardrails',
  awtunnel: 'Zero-port-forward authenticated public HTTPS tunnel',
  awport: 'Leased AitherMesh port forwarding',
  awrouter: 'Fleet model routing & failover',
  awnode: 'Local sovereign inference node management',
  awgov: 'Tool-call & autonomous agent governance',
  awpermit: 'Scoped capability & spend-cap permits',
  awtoll: 'Context & token metering',
  awbac: 'Fail-closed RBAC / FGA access explanations',
  awiam: 'Org identity & credential policy plumbing',
  awsettings: 'Workstation Group Policy (GPO) config sync',
  awnboard: '1-Code Workstation Domain Join onboarding gate',
  awscope: 'Work / Home data scope consent enforcement',
  awdesk: 'Human-in-the-loop Decision Cards for prod gates',
  awdecide: 'Approval-gated escalation & policy sign-off',
  awseal: 'Ed25519 cryptographic signatures & integrity seals',
  awdit: 'Tamper-evident hash-chained audit trail',
  awlert: 'Ed25519 + AES-256-GCM encrypted ops alerts',
  awstorage: 'Cross-node S3 / drive indexing & sync',
  awclassify: 'Document sensitivity & PII classification',
  awmail: 'Sovereign SMTP & agent transactional email',
  awflow: 'Deterministic multi-step business workflow engine',
  awrun: 'Priority job & deployment execution queue',
  awrise: 'Scheduled wake/cron automation & backup drills',
  awshare: 'Verified encrypted artifact sharing',
  awpack: 'Signed .awpack supply-chain workstation feeds',
  awdk: 'Sovereign agent SDK & tool harness',
  awbrain: 'Permission-aware company knowledge graph',
  awm: 'Structured agent memory persistence',
  awresearch: 'Deep multi-source local research synthesis',
  awrelay: 'Cross-app event & webhook relay',
  awdiscourse: 'Native Discourse community bridge',
  awtax: 'Local-first TaxDesk ledger & CPA pack engine',
}

export const FEATURED_SERVER_BRICKS: readonly string[] = [
  'awpatch',
  'awrecover',
  'awwall',
  'awtunnel',
  'awrouter',
  'awgov',
  'awbac',
  'awiam',
  'awsettings',
  'awseal',
  'awdit',
  'awlert',
  'awstorage',
  'awmail',
  'awflow',
  'awrun',
  'awrise',
]

export function getServerStaticBricks(catalogOverride?: ServerCatalogResponse): ServerBricksResponse {
  const catalog = catalogOverride || getServerManagerStaticCatalog()
  const byName = new Map<string, { roles: Set<string>; solutions: Set<string> }>()
  for (const role of catalog.core_roles) {
    for (const b of role.aw_bricks || []) {
      const slot = byName.get(b) || { roles: new Set<string>(), solutions: new Set<string>() }
      slot.roles.add(role.id)
      byName.set(b, slot)
    }
  }
  for (const sol of catalog.solutions) {
    for (const b of sol.aw_bricks || []) {
      const slot = byName.get(b) || { roles: new Set<string>(), solutions: new Set<string>() }
      slot.solutions.add(sol.id)
      byName.set(b, slot)
    }
  }
  const featuredRank = new Map(FEATURED_SERVER_BRICKS.map((name, idx) => [name, idx]))
  const bricks: ServerBrickStatusEntry[] = [...byName.entries()]
    .sort(([a], [b]) => {
      const ra = featuredRank.has(a) ? featuredRank.get(a)! : 999
      const rb = featuredRank.has(b) ? featuredRank.get(b)! : 999
      if (ra !== rb) return ra - rb
      return a.localeCompare(b)
    })
    .map(([name, ref]) => ({
      name,
      id: name,
      installed: false,
      available: false,
      path: null,
      binary_path: null,
      roles: [...ref.roles],
      solutions: [...ref.solutions],
      description: SERVER_BRICK_DESCRIPTIONS[name] || `Portable ${name} sovereign substrate brick`,
    }))
  return {
    ok: true,
    mode: 'static_preview',
    bricks,
    total: bricks.length,
    installed_count: 0,
    missing_count: bricks.length,
  }
}

export function normalizeServerBricksResponse(
  raw?: ServerBricksResponse | null,
  catalogOverride?: ServerCatalogResponse,
): { entries: ServerBrickStatusEntry[]; isLive: boolean } {
  const staticFallback = getServerStaticBricks(catalogOverride)
  const staticList = Array.isArray(staticFallback.bricks) ? staticFallback.bricks : []
  const staticMap = new Map(staticList.map((b) => [b.name, b]))
  if (!raw || raw.mode === 'static_preview') {
    return { entries: staticList, isLive: false }
  }
  const rawList: ServerBrickStatusEntry[] = []
  if (Array.isArray(raw.bricks)) {
    for (const item of raw.bricks) {
      const name = String(item.name || item.id || '').trim()
      if (!name) continue
      const base = staticMap.get(name)
      const binPath = item.binary || item.binary_path || item.path || null
      rawList.push({
        name,
        id: name,
        installed: Boolean(item.installed ?? item.available ?? binPath),
        available: Boolean(item.available ?? item.installed ?? binPath),
        binary: binPath,
        path: binPath,
        binary_path: binPath,
        category: item.category,
        roles: Array.isArray(item.roles) && item.roles.length > 0 ? item.roles : base?.roles || [],
        solutions:
          Array.isArray(item.solutions) && item.solutions.length > 0
            ? item.solutions
            : base?.solutions || [],
        description: item.description || base?.description || SERVER_BRICK_DESCRIPTIONS[name] || '',
      })
    }
  } else if (raw.bricks && typeof raw.bricks === 'object') {
    for (const [k, item] of Object.entries(raw.bricks)) {
      const name = String(item?.name || item?.id || k).trim()
      if (!name) continue
      const base = staticMap.get(name)
      const binPath = item?.binary || item?.binary_path || item?.path || null
      rawList.push({
        name,
        id: name,
        installed: Boolean(item?.installed ?? item?.available ?? binPath),
        available: Boolean(item?.available ?? item?.installed ?? binPath),
        binary: binPath,
        path: binPath,
        binary_path: binPath,
        category: item?.category,
        roles: Array.isArray(item?.roles) && item.roles.length > 0 ? item.roles : base?.roles || [],
        solutions:
          Array.isArray(item?.solutions) && item.solutions.length > 0
            ? item.solutions
            : base?.solutions || [],
        description: item?.description || base?.description || SERVER_BRICK_DESCRIPTIONS[name] || '',
      })
    }
  } else if (Array.isArray(raw.items)) {
    for (const item of raw.items) {
      const name = String(item.name || item.id || '').trim()
      if (!name) continue
      const base = staticMap.get(name)
      const binPath = item.binary || item.binary_path || item.path || null
      rawList.push({
        name,
        id: name,
        installed: Boolean(item.installed ?? item.available ?? binPath),
        available: Boolean(item.available ?? item.installed ?? binPath),
        binary: binPath,
        path: binPath,
        binary_path: binPath,
        category: item.category,
        roles: Array.isArray(item.roles) && item.roles.length > 0 ? item.roles : base?.roles || [],
        solutions:
          Array.isArray(item.solutions) && item.solutions.length > 0
            ? item.solutions
            : base?.solutions || [],
        description: item.description || base?.description || SERVER_BRICK_DESCRIPTIONS[name] || '',
      })
    }
  }
  if (rawList.length === 0) {
    return { entries: staticList, isLive: false }
  }
  const featuredRank = new Map(FEATURED_SERVER_BRICKS.map((name, idx) => [name, idx]))
  rawList.sort((a, b) => {
    const ra = featuredRank.has(a.name) ? featuredRank.get(a.name)! : 999
    const rb = featuredRank.has(b.name) ? featuredRank.get(b.name)! : 999
    if (ra !== rb) return ra - rb
    return a.name.localeCompare(b.name)
  })
  return { entries: rawList, isLive: true }
}

export function buildSplitHorizonCaddyfilePreview(opts: {
  org: string
  internalDomain: string
  publicDomain?: string
  entries: ReadonlyArray<{
    item_id: string
    subdomain: string
    port: number
    scheme?: 'http' | 'https' | string
    mode: ServerExposureMode
  }>
}): string {
  const internalDom = opts.internalDomain.trim().toLowerCase() || `${normalizeOrgSlug(opts.org)}.internal`
  const publicDom = (opts.publicDomain || '').trim().toLowerCase()
  const lines: string[] = [
    `# UprizeOS Server OS — Split-Horizon Caddyfile (org=${normalizeOrgSlug(opts.org)})`,
    `# Default private routes use Org Internal CA (tls internal) — auto-trusted on domain-joined workstations.`,
    '',
  ]
  for (const e of opts.entries) {
    const sub = e.subdomain.replace(/\.$/, '')
    const upstream = `${e.scheme === 'https' ? 'https' : 'http'}://127.0.0.1:${e.port}`
    const internalHost = `${sub}.${internalDom}`
    lines.push(`${internalHost} {`)
    lines.push('  tls internal')
    lines.push(`  reverse_proxy ${upstream}`)
    lines.push('}')
    if (e.mode === 'public-acme') {
      const pubHost = `${sub}.${publicDom || `${normalizeOrgSlug(opts.org)}.example.com`}`
      lines.push(`# PUBLIC ACME (Let's Encrypt) — opt-in exposure for ${e.item_id}`)
      lines.push(`${pubHost} {`)
      lines.push(`  reverse_proxy ${upstream}`)
      lines.push('}')
    } else if (e.mode === 'public-tunnel') {
      const pubHost = `${sub}.${publicDom || `${normalizeOrgSlug(opts.org)}.example.com`}`
      lines.push(`# PUBLIC TUNNEL (AitherTunnel / Cloudflare zero-port-forward) — opt-in exposure for ${e.item_id}`)
      lines.push(`http://${pubHost}:8089 {`)
      lines.push(`  header X-Uprize-Origin "aithertunnel"`)
      lines.push(`  reverse_proxy ${upstream}`)
      lines.push('}')
    }
    lines.push('')
  }
  return lines.join('\n').trim()
}

export function buildServerStaticExposureEntries(
  catalog: ServerCatalogResponse,
  overrides: Readonly<Record<string, ServerExposureMode>> = {},
): ServerExposureEntry[] {
  const internalDom = catalog.internal_domain || `${catalog.org}.internal`
  const publicDom = catalog.public_domain || ''
  const authMode: ServerExposureMode = overrides['zeroauthy-dc'] || 'private'
  const patchMode: ServerExposureMode = overrides['patch-awpatch'] || 'private'
  const entries: ServerExposureEntry[] = [
    {
      item_id: 'zeroauthy-dc',
      name: 'ZeroAuthy DC',
      subdomain: 'auth',
      port: 8443,
      scheme: 'https',
      mode: authMode,
      internal_url: `https://auth.${internalDom}`,
      public_url: authMode === 'private' ? null : `https://auth.${publicDom || `${catalog.org}.example.com`}`,
      tls_label:
        authMode === 'private'
          ? 'Org Internal CA (tls internal)'
          : authMode === 'public-acme'
            ? "ACME Let's Encrypt"
            : 'AitherTunnel Edge TLS',
    },
    {
      item_id: 'patch-awpatch',
      name: 'Patch Server (awpatch)',
      subdomain: 'patches',
      port: 8240,
      scheme: 'http',
      mode: patchMode,
      internal_url: `https://patches.${internalDom}`,
      public_url: patchMode === 'private' ? null : `https://patches.${publicDom || `${catalog.org}.example.com`}`,
      tls_label:
        patchMode === 'private'
          ? 'Org Internal CA (tls internal)'
          : patchMode === 'public-acme'
            ? "ACME Let's Encrypt"
            : 'AitherTunnel Edge TLS',
    },
  ]
  for (const sol of catalog.solutions) {
    const mode: ServerExposureMode = overrides[sol.id] || sol.exposure || 'private'
    entries.push({
      item_id: sol.id,
      name: sol.name,
      subdomain: sol.subdomain,
      port: sol.port,
      scheme: sol.scheme || 'http',
      mode,
      internal_url: `https://${sol.subdomain}.${internalDom}`,
      public_url: mode === 'private' ? null : `https://${sol.subdomain}.${publicDom || `${catalog.org}.example.com`}`,
      tls_label:
        mode === 'private'
          ? 'Org Internal CA (tls internal)'
          : mode === 'public-acme'
            ? "ACME Let's Encrypt"
            : 'AitherTunnel Edge TLS',
    })
  }
  return entries
}

/**
 * Deterministic client-side Dry-Run Plan calculator matching the exact contract
 * of `POST /api/server/plan`. Resolves transitive `requires_roles`, flags
 * unentitled commercial `addon:*` packs without ever blocking `core` items,
 * totals RAM/disk/ports, and renders the split-horizon Caddyfile preview.
 */
export function computeServerPlanPreview(
  req: ServerPlanRequest,
  catalogOverride?: ServerCatalogResponse,
  exposureOverrides: Readonly<Record<string, ServerExposureMode>> = {},
): ServerPlanResponse {
  const catalog =
    catalogOverride ||
    getServerManagerStaticCatalog(req.org, req.internal_domain, req.public_domain || '')
  const internalDom = (req.internal_domain || catalog.internal_domain || `${catalog.org}.internal`).trim().toLowerCase()
  const publicDom = (req.public_domain ?? catalog.public_domain ?? '').trim().toLowerCase()

  const roleMap = new Map(catalog.core_roles.map((r) => [r.id, r]))
  const solMap = new Map(catalog.solutions.map((s) => [s.id, s]))

  const requestedIds = new Set<string>(req.items || [])
  if (req.blueprint_id) {
    const bp = catalog.blueprints.find((b) => b.id === req.blueprint_id)
    if (bp) {
      for (const r of bp.roles) requestedIds.add(r)
      for (const s of bp.solutions) requestedIds.add(s)
    }
  }

  const resolvedRolesSet = new Set<string>()
  const resolvedSolutionsSet = new Set<string>()
  const blockedAddons: ServerBlockedAddon[] = []
  const blockedSeen = new Set<string>()

  const addRoleWithDeps = (roleId: string) => {
    const role = roleMap.get(roleId)
    if (!role) return
    if (role.license !== 'core' && !role.entitled) {
      if (!blockedSeen.has(role.id)) {
        blockedSeen.add(role.id)
        blockedAddons.push({
          id: role.id,
          name: role.name,
          license: role.license,
          reason: `Requires flat per-server pack ${role.license} in /etc/aither/appliance.lic — Core roles stay 100% Free & online.`,
        })
      }
      return
    }
    if (resolvedRolesSet.has(role.id)) return
    for (const dep of role.requires_roles || []) {
      addRoleWithDeps(dep)
    }
    resolvedRolesSet.add(role.id)
  }

  for (const id of requestedIds) {
    if (roleMap.has(id)) {
      addRoleWithDeps(id)
    } else if (solMap.has(id)) {
      const sol = solMap.get(id)!
      if (sol.license !== 'core' && !sol.entitled) {
        if (!blockedSeen.has(sol.id)) {
          blockedSeen.add(sol.id)
          blockedAddons.push({
            id: sol.id,
            name: sol.name,
            license: sol.license,
            reason: `Requires flat per-server pack ${sol.license} in /etc/aither/appliance.lic — Core roles & 6 OccupySaaS apps remain Free Forever.`,
          })
        }
        continue
      }
      for (const dep of sol.requires_roles) {
        addRoleWithDeps(dep)
      }
      resolvedSolutionsSet.add(sol.id)
    }
  }

  const resolved_roles = [...resolvedRolesSet]
  const resolved_solutions = [...resolvedSolutionsSet]

  let total_ram_mb = 0
  let total_disk_gb = 0
  const portSet = new Set<number>()
  const brickSet = new Set<string>(['awdit'])
  const subdomains: ServerPlanResponse['subdomains'] = []
  const caddyEntries: Array<{
    item_id: string
    subdomain: string
    port: number
    scheme?: 'http' | 'https' | string
    mode: ServerExposureMode
  }> = []

  for (const rid of resolved_roles) {
    const r = roleMap.get(rid)
    if (!r) continue
    total_ram_mb += r.ram_mb
    total_disk_gb += r.disk_gb
    if (typeof r.port === 'number') portSet.add(r.port)
    for (const b of r.aw_bricks) brickSet.add(b)
    if ((r.id === 'zeroauthy-dc' || r.id === 'patch-awpatch') && r.subdomain && typeof r.port === 'number') {
      const mode = exposureOverrides[r.id] || 'private'
      const fqdn = `${r.subdomain}.${internalDom}`
      subdomains.push({
        item_id: r.id,
        name: r.name,
        subdomain: r.subdomain,
        fqdn,
        url: `https://${fqdn}`,
        exposure: mode,
        port: r.port,
      })
      caddyEntries.push({ item_id: r.id, subdomain: r.subdomain, port: r.port, scheme: r.scheme, mode })
    }
  }

  for (const sid of resolved_solutions) {
    const s = solMap.get(sid)
    if (!s) continue
    total_ram_mb += s.ram_mb
    total_disk_gb += s.disk_gb
    portSet.add(s.port)
    for (const b of s.aw_bricks) brickSet.add(b)
    const mode = exposureOverrides[s.id] || s.exposure || 'private'
    const fqdn = `${s.subdomain}.${internalDom}`
    subdomains.push({
      item_id: s.id,
      name: s.name,
      subdomain: s.subdomain,
      fqdn,
      url: `https://${fqdn}`,
      exposure: mode,
      port: s.port,
    })
    caddyEntries.push({ item_id: s.id, subdomain: s.subdomain, port: s.port, scheme: s.scheme, mode })
  }

  const caddyfile_preview = buildSplitHorizonCaddyfilePreview({
    org: catalog.org,
    internalDomain: internalDom,
    publicDomain: publicDom,
    entries: caddyEntries,
  })

  const would_actions: string[] = [
    ...resolved_roles.map((id) => `Enable Core Server Role: ${id}`),
    ...resolved_solutions.map((id) => `Deploy Business Solution: ${id} (OIDC → auth.${internalDom})`),
    ...(caddyEntries.length > 0
      ? [`Render split-horizon Caddyfile (${caddyEntries.length} route${caddyEntries.length === 1 ? '' : 's'}, tls internal default)`]
      : []),
    `Record immutable awdit deployment receipt for org=${catalog.org}`,
  ]

  return {
    ok: true,
    mode: catalog.mode || 'static_preview',
    org: catalog.org,
    internal_domain: internalDom,
    public_domain: publicDom,
    blueprint_id: req.blueprint_id || null,
    engine: req.engine || 'auto',
    resolved_roles,
    resolved_solutions,
    blocked_addons: blockedAddons,
    total_ram_mb,
    total_disk_gb,
    ports: [...portSet].sort((a, b) => a - b),
    subdomains,
    aw_bricks_activated: [...brickSet],
    caddyfile_preview,
    would_actions,
  }
}


// ═══════════════════════════════════════════════════════════════════════════
// A2A/1.0 · MCP-TO-UI (31 TOOLS) · HYDRA OPS MORNING BRIEF · SERENEHR · WHISPERWELL
// Honest Static Preview & Deterministic A2UI v0.9 Synthesis (Zero Faked Live Execution)
// ═══════════════════════════════════════════════════════════════════════════

export const A2UI_BASIC_CATALOG_URL =
  'https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json'

export function getStaticSovereignFoundationRoles(): SovereignFoundationRole[] {
  return [
    {
      id: 'ai-governance',
      name: 'AI Governance',
      summary: 'Trust-tier policy floors (T0/T1/T2), spend permits, context metering & immutable awdit decision receipts.',
      plane2_isolated: false,
      aw_bricks: ['awgov', 'awpermit', 'awtoll', 'awdecide', 'awdit'],
      status: 'preview',
    },
    {
      id: 'secure-networking',
      name: 'Secure Networking',
      summary: 'Fail-closed egress firewall, split-horizon Caddy TLS, AitherMesh WireGuard & zero-port-forward AitherTunnel.',
      plane2_isolated: false,
      aw_bricks: ['awwall', 'awtunnel', 'awport', 'awrelay'],
      status: 'preview',
    },
    {
      id: 'secure-storage',
      name: 'Secure Storage',
      summary: 'S3-compatible AitherStrata buckets, PII/ADA classification gates, encrypted artifact sharing & atomic snapshots.',
      plane2_isolated: false,
      aw_bricks: ['awstorage', 'awclassify', 'awshare', 'awrecover'],
      status: 'preview',
    },
    {
      id: 'secure-secrets',
      name: 'Secure Secrets (Plane-2 Isolated)',
      summary: 'Hardware-backed Plane-2 vault isolation, Ed25519 awseal signing keys, zero-plaintext secret brokering & OIDC minting.',
      plane2_isolated: true,
      aw_bricks: ['awseal', 'awiam', 'awbac', 'awdit'],
      status: 'preview',
    },
  ]
}

export function getStaticA2aAgents(orgInput = 'acme'): A2aAgentsResponse {
  const org = normalizeOrgSlug(orgInput)
  const agents: A2aAgentCard[] = [
    // 5 Core Spirits
    {
      id: 'atlas',
      handle: '@atlas',
      name: 'Atlas · Sovereign Coordinator',
      role: 'Multi-Agent Orchestrator & Blueprint Planner',
      category: 'spirit',
      hydra_head: null,
      accent: '#38BDF8',
      description: 'Coordinates multi-agent task DAGs, cross-head handoffs, and UprizeOS Server Manager blueprints.',
      capabilities: ['a2a-routing', 'a2ui-v0.9', 'blueprint-planning', 'handoff-orchestration'],
      mcp_tools: ['uprize-server.blueprint.plan', 'uprize-server.bricks.status', 'hydra-ops.brief.get'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Build an executive control tower across all 10 Occupy Hydra heads',
        'Plan a Small Business in a Box deployment for our org',
      ],
      handoff_targets: ['hydra', 'hydra-ops-agent', 'salescompel-agent', 'serenehr-agent'],
      status: 'ready',
    },
    {
      id: 'demi',
      handle: '@demi',
      name: 'Demi · Builder & UI Synthesizer',
      role: 'Dynamic A2UI v0.9 App & Patch Builder',
      category: 'spirit',
      hydra_head: null,
      accent: '#F472B6',
      description: 'Compiles on-demand interactive A2UI v0.9 surfaces, MCP tool panels, and verified awpatch bundles.',
      capabilities: ['a2ui-v0.9', 'mcp-projection', 'awpatch-verify', 'workspace-synthesis'],
      mcp_tools: ['uprize-server.awpatch.status', 'uprize-server.awpatch.verify', 'gidora.issues.create'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Synthesize a live patch verification & rollback cockpit',
        'Create a sprint engineering triage surface linked to Gidora',
      ],
      handoff_targets: ['gidora-agent', 'servidora-agent', 'sophidora-agent', 'atlas'],
      status: 'ready',
    },
    {
      id: 'lyra',
      handle: '@lyra',
      name: 'Lyra · Research & Knowledge Spirit',
      role: 'Company Brain & Cited Synthesis',
      category: 'spirit',
      hydra_head: null,
      accent: '#A78BFA',
      description: 'Synthesizes cited dossiers, post-incident KB runbooks, and cross-app Company Brain intelligence.',
      capabilities: ['deep-research', 'kb-synthesis', 'a2ui-v0.9', 'citation-audit'],
      mcp_tools: ['sophidora.pages.list', 'sophidora.pages.create', 'whisperwell.messages.list'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T0',
      suggested_prompts: [
        'Draft a Sophidora postmortem runbook with action checklist',
        'Summarize recent engineering updates across Wiki & Whisperwell',
      ],
      handoff_targets: ['sophidora-agent', 'whisperwell-agent', 'atlas'],
      status: 'ready',
    },
    {
      id: 'iris',
      handle: '@iris',
      name: 'Iris · Visual & Experience Spirit',
      role: 'Spatial HUD & Media Surface Designer',
      category: 'spirit',
      hydra_head: null,
      accent: '#F59E0B',
      description: 'Designs executive dashboards, customer portals, and visual review workspaces with live telemetry.',
      capabilities: ['visual-a2ui', 'dashboard-layout', 'brand-polish', 'a2ui-v0.9'],
      mcp_tools: ['salescompel.deals.list', 'signxline.envelopes.list', 'whisperwell.streams.list'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T0',
      suggested_prompts: [
        'Design an executive quarterly revenue & signing readiness dashboard',
        'Build a customer onboarding portal view',
      ],
      handoff_targets: ['salescompel-agent', 'signxline-agent', 'demi'],
      status: 'ready',
    },
    {
      id: 'hydra',
      handle: '@hydra',
      name: 'Hydra · 10-Headed Suite Coordinator',
      role: 'Occupy Hydra Cross-App Fabric Spirit',
      category: 'spirit',
      hydra_head: 'all',
      accent: '#38BDF8',
      description: 'Spans all 10 Apache-2.0 Occupy Hydra heads to coordinate Hire→Onboard, Deal→Delivery, Ticket→Resolution, and Incident→KB chains.',
      capabilities: ['10-head-orchestration', 'cross-app-handoff', 'a2ui-v0.9', 'playbook-dispatch'],
      mcp_tools: ['hydra-ops.brief.get', 'hydra-ops.playbook.run', 'zeroauthy.oidc.wire'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Open a live 10-headed Occupy Hydra health & workflow command deck',
        'Preview the Hire-to-Onboard cross-app playbook',
      ],
      handoff_targets: ['hydra-ops-agent', 'serenehr-agent', 'salescompel-agent', 'servidora-agent', 'greetwell-agent', 'datawell-agent'],
      status: 'ready',
    },
    // 8 Occupy Hydra Head Agents
    {
      id: 'zeroauthy-agent',
      handle: '@zeroauthy-agent',
      name: 'ZeroAuthy Identity Agent',
      role: 'OIDC · SAML · MFA · Workstation Join',
      category: 'hydra_head',
      hydra_head: 'zeroauthy',
      accent: '#38BDF8',
      description: 'Manages ZeroAuthy SSO sessions, OIDC client wiring, passkey policy, and 1-Code Workstation Join.',
      capabilities: ['oidc-wire', 'session-inspect', 'scim-sync', 'a2ui-v0.9'],
      mcp_tools: ['zeroauthy.session.inspect', 'zeroauthy.oidc.wire', 'uprize-server.join_code.create'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T2',
      suggested_prompts: [
        'Inspect active ZeroAuthy OIDC sessions and issuer posture',
        'Wire OIDC SSO across all 10 Occupy Hydra heads',
      ],
      handoff_targets: ['serenehr-agent', 'servidora-agent', 'hydra-ops-agent'],
      status: 'ready',
    },
    {
      id: 'salescompel-agent',
      handle: '@salescompel-agent',
      name: 'SalesCompel Revenue Agent',
      role: 'CRM Pipeline · Deals · Deal→Sign Handoff',
      category: 'hydra_head',
      hydra_head: 'salescompel',
      accent: '#38BDF8',
      description: 'Operates SalesCompel deals, forecasts, and hands off closed-won opportunities straight to SignXLine.',
      capabilities: ['crm-pipeline', 'deal-to-sign', 'forecast-ui', 'a2ui-v0.9'],
      mcp_tools: ['salescompel.deals.list', 'salescompel.deals.create', 'salescompel.deal.to_sign'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Show live Q4 pipeline and convert top deal to SignXLine MSA',
        'Create a new enterprise deal intake surface',
      ],
      handoff_targets: ['signxline-agent', 'gidora-agent', 'whisperwell-agent'],
      status: 'ready',
    },
    {
      id: 'gidora-agent',
      handle: '@gidora-agent',
      name: 'Gidora Engineering Agent',
      role: 'Jira-Compatible Issues · Sprints · Delivery',
      category: 'hydra_head',
      hydra_head: 'gidora',
      accent: '#60A5FA',
      description: 'Creates sprint issues, kickoff boards, and tracks escalated P1 incidents from Servidora.',
      capabilities: ['sprint-boards', 'issue-triage', 'delivery-kickoff', 'a2ui-v0.9'],
      mcp_tools: ['gidora.issues.list', 'gidora.issues.create'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Open an interactive Gidora sprint issue creator & board view',
        'Spin up customer delivery kickoff tickets',
      ],
      handoff_targets: ['sophidora-agent', 'whisperwell-agent', 'demi'],
      status: 'ready',
    },
    {
      id: 'signxline-agent',
      handle: '@signxline-agent',
      name: 'SignXLine eSignature Agent',
      role: 'Envelopes · Cryptographic PDF Seals · awdit',
      category: 'hydra_head',
      hydra_head: 'signxline',
      accent: '#F59E0B',
      description: 'Drafts, sends, and cryptographically seals MSAs, offer letters, and NDAs with SHA-256 awdit receipts.',
      capabilities: ['envelope-dispatch', 'awseal-signing', 'offer-letters', 'a2ui-v0.9'],
      mcp_tools: ['signxline.envelopes.list', 'signxline.envelopes.create', 'signxline.envelopes.sign'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Review pending eSignature envelopes and seal ready agreements',
        'Send an executive MSA envelope linked to SalesCompel',
      ],
      handoff_targets: ['gidora-agent', 'serenehr-agent', 'whisperwell-agent'],
      status: 'ready',
    },
    {
      id: 'sophidora-agent',
      handle: '@sophidora-agent',
      name: 'Sophidora Knowledge Agent',
      role: 'Confluence-Compatible Wiki · Runbooks · KB',
      category: 'hydra_head',
      hydra_head: 'sophidora',
      accent: '#A78BFA',
      description: 'Publishes versioned engineering runbooks, onboarding guides, and post-incident KB articles.',
      capabilities: ['wiki-publish', 'runbook-authoring', 'nexus-indexing', 'a2ui-v0.9'],
      mcp_tools: ['sophidora.pages.list', 'sophidora.pages.create'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T0',
      suggested_prompts: [
        'Open a Sophidora runbook composer for incident remediation',
        'List all ENG & OPS wiki documentation spaces',
      ],
      handoff_targets: ['lyra', 'whisperwell-agent', 'servidora-agent'],
      status: 'ready',
    },
    {
      id: 'servidora-agent',
      handle: '@servidora-agent',
      name: 'Servidora ITSM Agent',
      role: 'IT Service Desk · Incidents · Laptop Provisioning',
      category: 'hydra_head',
      hydra_head: 'servidora',
      accent: '#38BDF8',
      description: 'Triages P1–P4 incidents, provisions employee hardware tickets, and escalates root causes to Gidora.',
      capabilities: ['incident-triage', 'gidora-escalation', 'hardware-requests', 'a2ui-v0.9'],
      mcp_tools: ['servidora.incidents.list', 'servidora.incidents.create', 'servidora.incidents.escalate_gidora'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Open an interactive P1 incident triage & Gidora escalation console',
        'Provision IT onboarding equipment ticket for new hire',
      ],
      handoff_targets: ['gidora-agent', 'sophidora-agent', 'hydra-ops-agent'],
      status: 'ready',
    },
    {
      id: 'serenehr-agent',
      handle: '@serenehr-agent',
      name: 'SereneHR People Ops Agent',
      role: 'Directory · PTO · Onboarding · ADA Vault Guard',
      category: 'hydra_head',
      hydra_head: 'serenehr',
      accent: '#EC4899',
      description: 'Manages BambooHR-compatible directory, PTO approvals, onboarding checklists, and strict ADA vault isolation.',
      capabilities: ['employee-onboarding', 'pto-workflow', 'ada-vault-isolation', 'a2ui-v0.9'],
      mcp_tools: ['serenehr.employees.list', 'serenehr.employees.create', 'serenehr.pto.request', 'serenehr.onboarding.list'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Launch a new-hire onboarding surface with ADA vault isolation check',
        'Review pending PTO requests and team onboarding checklist',
      ],
      handoff_targets: ['zeroauthy-agent', 'servidora-agent', 'whisperwell-agent', 'signxline-agent'],
      status: 'ready',
    },
    {
      id: 'whisperwell-agent',
      handle: '@whisperwell-agent',
      name: 'Whisperwell Comms Agent',
      role: 'Zulip /api/v1/* Streams · Agent Rooms · Briefs',
      category: 'hydra_head',
      hydra_head: 'whisperwell',
      accent: '#38BDF8',
      description: 'Broadcasts cross-app updates, Morning Brief digests, and incident alerts into Whisperwell rooms.',
      capabilities: ['stream-broadcast', 'zulip-api-v1', 'morning-brief-post', 'a2ui-v0.9'],
      mcp_tools: ['whisperwell.streams.list', 'whisperwell.messages.list', 'whisperwell.messages.post'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T0',
      suggested_prompts: [
        'Compose and broadcast a status digest to #ops-events',
        'Inspect active Whisperwell streams and agent room threads',
      ],
      handoff_targets: ['hydra-ops-agent', 'sophidora-agent', 'atlas'],
      status: 'ready',
    },
    {
      id: 'greetwell-agent',
      handle: '@greetwell-agent',
      name: 'Greetwell Support Agent',
      role: 'Shared Inbox · $0.00 Local AI · Gidora Escalation',
      category: 'hydra_head',
      hydra_head: 'greetwell',
      accent: '#38BDF8',
      description: 'Resolves Intercom-compatible customer conversations at $0.00/resolution using local AI + SalesCompel/Sophidora context, or escalates bugs to Gidora.',
      capabilities: ['shared-inbox', 'zero-dollar-ai-reply', 'gidora-bug-escalation', 'a2ui-v0.9'],
      mcp_tools: [
        'greetwell.conversations.list',
        'greetwell.conversations.create',
        'greetwell.conversations.ai_resolve',
        'greetwell.escalate_gidora',
      ],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T1',
      suggested_prompts: [
        'Triage open Greetwell customer inbox with $0.00 local AI drafts',
        'Escalate billing webhook bug to Gidora and log Chronicle .anb receipt',
      ],
      handoff_targets: ['sophidora-agent', 'gidora-agent', 'salescompel-agent', 'datawell-agent'],
      status: 'ready',
    },
    {
      id: 'datawell-agent',
      handle: '@datawell-agent',
      name: 'DataWell Observability Agent',
      role: 'Metrics · OTLP Traces · SLO Monitors · Chronicle .anb',
      category: 'hydra_head',
      hydra_head: 'datawell',
      accent: '#8B5CF6',
      description: 'Monitors SLO burn rates, logs, OTLP traces, and Chronicle .anb cryptographically sealed replay receipts across all 10 Hydra heads.',
      capabilities: ['slo-monitors', 'otlp-telemetry', 'chronicle-anb-receipts', 'a2ui-v0.9'],
      mcp_tools: ['datawell.monitors.list', 'datawell.monitors.create', 'datawell.events.ingest'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T0',
      suggested_prompts: [
        'Open a 10-head SLO monitor & Chronicle .anb replay receipt cockpit',
        'Create a P99 latency SLO monitor for Greetwell & SalesCompel',
      ],
      handoff_targets: ['servidora-agent', 'hydra-ops-agent', 'whisperwell-agent'],
      status: 'ready',
    },
    // 1 Autopilot Agent
    {
      id: 'hydra-ops-agent',
      handle: '@hydra-ops-agent',
      name: 'Hydra Ops Autopilot',
      role: '60s Morning Brief · T0/T1/T2 Gates · Earned Autonomy',
      category: 'autopilot',
      hydra_head: 'hydra-ops',
      accent: '#38BDF8',
      description: 'Executes autonomous T0 tasks with rollback receipts, queues T1 Morning Brief batches, and enforces fail-closed T2 Decision Cards.',
      capabilities: ['morning-brief', 't1-batch-approve', 't2-fail-closed', 'earned-autonomy', 'receipt-rollback'],
      mcp_tools: ['hydra-ops.brief.get', 'hydra-ops.t1.approve_all', 'hydra-ops.playbook.run', 'hydra-ops.receipt.rollback'],
      a2ui_catalogs: [A2UI_BASIC_CATALOG_URL],
      trust_tier_floor: 'T2',
      suggested_prompts: [
        'Render the 60-Second Morning Brief with 1-click T1 Approve All',
        'Preview CVE-to-Patch (Hard T2) with awpatch verification gate',
      ],
      handoff_targets: ['hydra', 'zeroauthy-agent', 'serenehr-agent', 'servidora-agent'],
      status: 'ready',
    },
  ]

  return {
    ok: true,
    protocol: 'a2a/1.0',
    a2ui_version: 'v0.9',
    catalog_id: A2UI_BASIC_CATALOG_URL,
    org,
    agents,
  }
}

export function getStaticMcpUiCatalog(orgInput = 'acme'): McpUiCatalogResponse {
  const org = normalizeOrgSlug(orgInput)
  const tools: McpUiToolDef[] = [
    // zeroauthy (2)
    {
      pack: 'zeroauthy',
      tool: 'session.inspect',
      title: 'Inspect ZeroAuthy Session',
      description: 'Inspect current OIDC issuer, PKCE state, passkey posture & active session claims.',
      hydra_head: 'zeroauthy',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'zeroauthy-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
          include_jwks: { type: 'boolean', title: 'Include JWKS fingerprint', default: true },
        },
      },
    },
    {
      pack: 'zeroauthy',
      tool: 'oidc.wire',
      title: 'Wire OIDC Across Occupy Hydra',
      description: 'Generate OIDC client registrations & ZeroAuthy SSO bindings for all selected Hydra heads.',
      hydra_head: 'zeroauthy',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'zeroauthy-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
          issuer: { type: 'string', title: 'OIDC Issuer URL', default: 'https://127.0.0.1:8443' },
          dry_run: { type: 'boolean', title: 'Dry-run preview', default: true },
        },
        required: ['org'],
      },
    },
    // salescompel (3)
    {
      pack: 'salescompel',
      tool: 'deals.list',
      title: 'List CRM Deals Pipeline',
      description: 'List active SalesCompel deals filtered by pipeline stage.',
      hydra_head: 'salescompel',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'salescompel-agent',
      schema: {
        type: 'object',
        properties: {
          stage: {
            type: 'string',
            title: 'Stage Filter',
            enum: ['all', 'prospecting', 'qualification', 'proposal', 'negotiation', 'closed_won'],
            default: 'all',
          },
          limit: { type: 'integer', title: 'Max Deals', minimum: 1, maximum: 50, default: 15 },
        },
      },
    },
    {
      pack: 'salescompel',
      tool: 'deals.create',
      title: 'Create CRM Deal',
      description: 'Record a new opportunity in SalesCompel CRM with audit trail.',
      hydra_head: 'salescompel',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'salescompel-agent',
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Deal Name', description: 'e.g. Acme Enterprise Annual License' },
          account_name: { type: 'string', title: 'Account Name', default: 'Acme Corp' },
          amount: { type: 'number', title: 'Deal Amount (USD)', default: 48000 },
          stage: {
            type: 'string',
            title: 'Stage',
            enum: ['prospecting', 'qualification', 'proposal', 'negotiation', 'closed_won'],
            default: 'proposal',
          },
        },
        required: ['name'],
      },
    },
    {
      pack: 'salescompel',
      tool: 'deal.to_sign',
      title: 'Convert Deal → SignXLine MSA',
      description: 'Generate a linked SignXLine eSignature MSA envelope from a SalesCompel deal.',
      hydra_head: 'salescompel',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'salescompel-agent',
      schema: {
        type: 'object',
        properties: {
          deal_id: { type: 'string', title: 'Deal ID', default: 'deal_acme_ent' },
          recipient_name: { type: 'string', title: 'Signer Name', default: 'Dana Chen' },
          recipient_email: { type: 'string', title: 'Signer Email', default: 'dana@acme.internal' },
        },
        required: ['deal_id'],
      },
    },
    // gidora (2)
    {
      pack: 'gidora',
      tool: 'issues.list',
      title: 'List Gidora Sprint Issues',
      description: 'Query Jira-compatible Gidora issues by project and workflow status.',
      hydra_head: 'gidora',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'gidora-agent',
      schema: {
        type: 'object',
        properties: {
          project: { type: 'string', title: 'Project Key', default: 'HYDRA' },
          status: { type: 'string', title: 'Status', enum: ['all', 'todo', 'in_progress', 'in_review', 'done'], default: 'all' },
        },
      },
    },
    {
      pack: 'gidora',
      tool: 'issues.create',
      title: 'Create Gidora Issue',
      description: 'Create a tracked engineering task, bug, or kickoff item in Gidora.',
      hydra_head: 'gidora',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'gidora-agent',
      schema: {
        type: 'object',
        properties: {
          project: { type: 'string', title: 'Project Key', default: 'HYDRA' },
          title: { type: 'string', title: 'Issue Summary', description: 'Short actionable engineering summary' },
          priority: { type: 'string', title: 'Priority', enum: ['critical', 'high', 'medium', 'low'], default: 'high' },
          issue_type: { type: 'string', title: 'Type', enum: ['task', 'bug', 'story', 'incident'], default: 'task' },
        },
        required: ['title'],
      },
    },
    // signxline (3)
    {
      pack: 'signxline',
      tool: 'envelopes.list',
      title: 'List eSignature Envelopes',
      description: 'List SignXLine contracts, offers, and SHA-256 seal statuses.',
      hydra_head: 'signxline',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'signxline-agent',
      schema: {
        type: 'object',
        properties: {
          status: { type: 'string', title: 'Status Filter', enum: ['all', 'draft', 'sent', 'viewed', 'signed'], default: 'all' },
        },
      },
    },
    {
      pack: 'signxline',
      tool: 'envelopes.create',
      title: 'Send eSignature Envelope',
      description: 'Create and dispatch a SignXLine agreement envelope logged to awdit.',
      hydra_head: 'signxline',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'signxline-agent',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', title: 'Agreement Title', default: 'Master Services Agreement' },
          recipient_name: { type: 'string', title: 'Recipient Name', default: 'Jordan Patel' },
          recipient_email: { type: 'string', title: 'Recipient Email', default: 'jordan@acme.internal' },
        },
        required: ['title', 'recipient_email'],
      },
    },
    {
      pack: 'signxline',
      tool: 'envelopes.sign',
      title: 'Sign & Cryptographically Seal Envelope',
      description: 'Mark an envelope signed and emit an immutable SHA-256 + awseal audit receipt.',
      hydra_head: 'signxline',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'signxline-agent',
      schema: {
        type: 'object',
        properties: {
          envelope_id: { type: 'string', title: 'Envelope ID', default: 'env_1001' },
          signer_note: { type: 'string', title: 'Verification Note', default: 'Verified via ZeroAuthy OIDC' },
        },
        required: ['envelope_id'],
      },
    },
    // sophidora (2)
    {
      pack: 'sophidora',
      tool: 'pages.list',
      title: 'List Sophidora Wiki Pages',
      description: 'Browse versioned Confluence-compatible runbooks and docs by space.',
      hydra_head: 'sophidora',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'sophidora-agent',
      schema: {
        type: 'object',
        properties: {
          space_key: { type: 'string', title: 'Space Key', default: 'ENG' },
        },
      },
    },
    {
      pack: 'sophidora',
      tool: 'pages.create',
      title: 'Publish Wiki Page / Runbook',
      description: 'Publish a Markdown page in Sophidora and optionally index into Company Brain.',
      hydra_head: 'sophidora',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'sophidora-agent',
      schema: {
        type: 'object',
        properties: {
          space_key: { type: 'string', title: 'Space Key', default: 'OPS' },
          title: { type: 'string', title: 'Page Title', default: 'Post-Incident Runbook' },
          body_markdown: { type: 'string', title: 'Markdown Body', default: '# Summary\n\nVerified mitigation steps.' },
        },
        required: ['title'],
      },
    },
    // servidora (3)
    {
      pack: 'servidora',
      tool: 'incidents.list',
      title: 'List ITSM Incidents',
      description: 'Inspect active ServiceNow-compatible incidents in Servidora.',
      hydra_head: 'servidora',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'servidora-agent',
      schema: {
        type: 'object',
        properties: {
          state: { type: 'string', title: 'State', enum: ['all', 'new', 'in_progress', 'resolved'], default: 'all' },
        },
      },
    },
    {
      pack: 'servidora',
      tool: 'incidents.create',
      title: 'File ITSM Incident',
      description: 'Create a tracked IT Service Desk incident in Servidora.',
      hydra_head: 'servidora',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'servidora-agent',
      schema: {
        type: 'object',
        properties: {
          short_description: { type: 'string', title: 'Short Description', description: 'Describe the outage or IT request' },
          priority: { type: 'string', title: 'Priority', enum: ['P1', 'P2', 'P3', 'P4'], default: 'P2' },
          category: { type: 'string', title: 'Category', default: 'infrastructure' },
        },
        required: ['short_description'],
      },
    },
    {
      pack: 'servidora',
      tool: 'incidents.escalate_gidora',
      title: 'Escalate Incident → Gidora',
      description: 'Create a linked engineering bug in Gidora from an active Servidora incident.',
      hydra_head: 'servidora',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'servidora-agent',
      schema: {
        type: 'object',
        properties: {
          incident_id: { type: 'string', title: 'Incident ID', default: 'inc_1001' },
          project: { type: 'string', title: 'Gidora Project', default: 'ITSM' },
        },
        required: ['incident_id'],
      },
    },
    // serenehr (4)
    {
      pack: 'serenehr',
      tool: 'employees.list',
      title: 'List SereneHR Directory',
      description: 'List employees with ADA medical vault isolation indicators (no PHI/medical fields exposed).',
      hydra_head: 'serenehr',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'serenehr-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
          department: { type: 'string', title: 'Department Filter', default: '' },
        },
      },
    },
    {
      pack: 'serenehr',
      tool: 'employees.create',
      title: 'Add Employee (SereneHR)',
      description: 'Enroll a new team member in SereneHR with segregated ADA vault isolation enabled.',
      hydra_head: 'serenehr',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'serenehr-agent',
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Full Name', default: 'Avery Lin' },
          email: { type: 'string', title: 'Work Email', default: `avery@${org}.internal` },
          role: { type: 'string', title: 'Job Title', default: 'Staff Platform Engineer' },
          department: { type: 'string', title: 'Department', default: 'Engineering' },
          start_date: { type: 'string', title: 'Start Date', default: '2027-01-12' },
          ada_vault_isolated: { type: 'boolean', title: 'Segregated ADA Medical Vault', default: true },
        },
        required: ['name', 'email', 'role'],
      },
    },
    {
      pack: 'serenehr',
      tool: 'pto.request',
      title: 'Submit PTO Request',
      description: 'File an employee PTO request in SereneHR for manager approval.',
      hydra_head: 'serenehr',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'serenehr-agent',
      schema: {
        type: 'object',
        properties: {
          employee_id: { type: 'string', title: 'Employee ID', default: 'EMP-1001' },
          start_date: { type: 'string', title: 'Start Date', default: '2027-01-18' },
          end_date: { type: 'string', title: 'End Date', default: '2027-01-20' },
          reason: { type: 'string', title: 'Reason / Type', default: 'Annual Leave' },
        },
        required: ['employee_id', 'start_date', 'end_date'],
      },
    },
    {
      pack: 'serenehr',
      tool: 'onboarding.list',
      title: 'Inspect Onboarding Checklist',
      description: 'Review cross-head onboarding tasks across SereneHR, ZeroAuthy, Servidora & Whisperwell.',
      hydra_head: 'serenehr',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'serenehr-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
        },
      },
    },
    // whisperwell (3)
    {
      pack: 'whisperwell',
      tool: 'streams.list',
      title: 'List Whisperwell Streams',
      description: 'Inspect active Zulip /api/v1/* team and agent channels.',
      hydra_head: 'whisperwell',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'whisperwell-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
        },
      },
    },
    {
      pack: 'whisperwell',
      tool: 'messages.list',
      title: 'Read Whisperwell Stream Messages',
      description: 'Fetch recent messages from a Whisperwell stream.',
      hydra_head: 'whisperwell',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'whisperwell-agent',
      schema: {
        type: 'object',
        properties: {
          stream: { type: 'string', title: 'Stream Name', enum: ['#ops-events', '#morning-brief', '#engineering'], default: '#ops-events' },
        },
      },
    },
    {
      pack: 'whisperwell',
      tool: 'messages.post',
      title: 'Post Whisperwell Message',
      description: 'Broadcast a message to a Whisperwell team/agent stream over AitherRelay.',
      hydra_head: 'whisperwell',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'whisperwell-agent',
      schema: {
        type: 'object',
        properties: {
          stream: { type: 'string', title: 'Stream', enum: ['#ops-events', '#morning-brief', '#engineering'], default: '#ops-events' },
          topic: { type: 'string', title: 'Topic', default: 'hydra-update' },
          content: { type: 'string', title: 'Message Content', default: 'All 8 Occupy Hydra heads checked green.' },
        },
        required: ['stream', 'content'],
      },
    },
    // greetwell (4)
    {
      pack: 'greetwell',
      tool: 'conversations.list',
      title: 'List Greetwell Shared Inbox',
      description: 'Inspect customer conversations, channel sources & $0.00 local AI resolution posture.',
      hydra_head: 'greetwell',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'greetwell-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
          status: { type: 'string', title: 'Status Filter', enum: ['all', 'open', 'ai_resolved', 'escalated'], default: 'all' },
        },
      },
    },
    {
      pack: 'greetwell',
      tool: 'conversations.create',
      title: 'Open Customer Support Thread',
      description: 'Create an Intercom-compatible inbound conversation from website widget or email.',
      hydra_head: 'greetwell',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'greetwell-agent',
      schema: {
        type: 'object',
        properties: {
          customer_name: { type: 'string', title: 'Customer Name', default: 'Taylor Kim' },
          customer_email: { type: 'string', title: 'Customer Email', default: 'taylor@customer.example' },
          subject: { type: 'string', title: 'Subject', default: 'SAML SSO login redirect question' },
          channel: { type: 'string', title: 'Channel', enum: ['widget', 'email', 'in_app'], default: 'widget' },
          priority: { type: 'string', title: 'Priority', enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
          message: { type: 'string', title: 'Initial Message', default: 'How do we configure ZeroAuthy SAML metadata?' },
        },
        required: ['customer_name', 'customer_email', 'subject'],
      },
    },
    {
      pack: 'greetwell',
      tool: 'conversations.ai_resolve',
      title: '$0.00 Local AI Resolution Reply',
      description: 'Draft and send a $0.00/resolution local AI answer grounded in SalesCompel & Sophidora KB.',
      hydra_head: 'greetwell',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'greetwell-agent',
      schema: {
        type: 'object',
        properties: {
          conversation_id: { type: 'string', title: 'Conversation ID', default: 'gw_conv_1001' },
          use_sophidora_kb: { type: 'boolean', title: 'Ground in Sophidora KB + SalesCompel', default: true },
        },
        required: ['conversation_id'],
      },
    },
    {
      pack: 'greetwell',
      tool: 'escalate_gidora',
      title: 'Escalate Customer Bug → Gidora',
      description: 'Create a linked engineering bug in Gidora from a Greetwell conversation and record DataWell receipt.',
      hydra_head: 'greetwell',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'greetwell-agent',
      schema: {
        type: 'object',
        properties: {
          conversation_id: { type: 'string', title: 'Conversation ID', default: 'gw_conv_1002' },
          project: { type: 'string', title: 'Gidora Project', default: 'SUPP' },
          summary: { type: 'string', title: 'Bug Summary', default: 'Customer-reported webhook retry timeout' },
        },
        required: ['conversation_id'],
      },
    },
    // datawell (3)
    {
      pack: 'datawell',
      tool: 'monitors.list',
      title: 'List DataWell SLO Monitors',
      description: 'Inspect Datadog-compatible SLO monitors, burn rates & head health across all 10 Hydra heads.',
      hydra_head: 'datawell',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'datawell-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
          target_head: { type: 'string', title: 'Target Head', default: 'all' },
        },
      },
    },
    {
      pack: 'datawell',
      tool: 'monitors.create',
      title: 'Create DataWell SLO Monitor',
      description: 'Define a new OTLP latency, error-rate or receipt SLO monitor with awlert routing.',
      hydra_head: 'datawell',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'datawell-agent',
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Monitor Name', default: 'Greetwell Local AI Latency < 250ms' },
          query: { type: 'string', title: 'Metric Query', default: 'p99(greetwell.ai_resolve.ms)' },
          threshold: { type: 'number', title: 'Alert Threshold', default: 250 },
          severity: { type: 'string', title: 'Severity', enum: ['info', 'warning', 'critical'], default: 'warning' },
          target_head: { type: 'string', title: 'Target Head', default: 'greetwell' },
        },
        required: ['name', 'query', 'threshold'],
      },
    },
    {
      pack: 'datawell',
      tool: 'events.ingest',
      title: 'Ingest DataWell Event + .anb Receipt',
      description: 'Emit an OTLP metric/event and bind a Chronicle .anb cryptographic replay receipt.',
      hydra_head: 'datawell',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'datawell-agent',
      schema: {
        type: 'object',
        properties: {
          source_head: { type: 'string', title: 'Source Head', default: 'greetwell' },
          metric_or_event: { type: 'string', title: 'Metric or Event Name', default: 'ticket.ai_resolved' },
          value: { type: 'number', title: 'Numeric Value', default: 1 },
          severity: { type: 'string', title: 'Severity', enum: ['info', 'warning', 'critical'], default: 'info' },
          receipt_id: { type: 'string', title: 'Chronicle Receipt ID', default: 'anb_rcpt_1001' },
        },
        required: ['source_head', 'metric_or_event'],
      },
    },
    // hydra-ops (4)
    {
      pack: 'hydra-ops',
      tool: 'brief.get',
      title: 'Fetch 60s Morning Brief',
      description: 'Read pending T1 batch items, T2 Decision Cards, T0 receipts & Earned Autonomy meters.',
      hydra_head: 'hydra-ops',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'hydra-ops-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
        },
      },
    },
    {
      pack: 'hydra-ops',
      tool: 't1.approve_all',
      title: 'Approve All Pending T1 Brief Cards',
      description: 'Approve all queued T1 autonomous recommendations and update Earned Autonomy scores.',
      hydra_head: 'hydra-ops',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'hydra-ops-agent',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
        },
      },
    },
    {
      pack: 'hydra-ops',
      tool: 'playbook.run',
      title: 'Execute Cross-App Hydra Playbook',
      description: 'Run any of the 5 cross-app playbooks (Hard T2 playbooks enforce fail-closed Decision Card gate).',
      hydra_head: 'hydra-ops',
      trust_tier: 'T2',
      requires_approval: true,
      agent_id: 'hydra-ops-agent',
      schema: {
        type: 'object',
        properties: {
          playbook_id: {
            type: 'string',
            title: 'Playbook',
            enum: [
          'hire_to_onboard',
          'terminate_kill_switch',
          'deal_to_delivery',
          'incident_to_kb',
          'cve_to_patch',
          'ticket_to_resolution',
        ],
            default: 'hire_to_onboard',
          },
          subject: { type: 'string', title: 'Subject / Target', default: 'New Hire / Incident / Deal' },
          dry_run: { type: 'boolean', title: 'Dry-run preview first', default: true },
        },
        required: ['playbook_id'],
      },
    },
    {
      pack: 'hydra-ops',
      tool: 'receipt.rollback',
      title: '1-Click Rollback Receipt',
      description: 'Revert a reversible T0/T1 receipt and emit an immutable awdit rollback record.',
      hydra_head: 'hydra-ops',
      trust_tier: 'T1',
      requires_approval: false,
      agent_id: 'hydra-ops-agent',
      schema: {
        type: 'object',
        properties: {
          receipt_id: { type: 'string', title: 'Receipt ID', default: 'rcpt_t0_1001' },
        },
        required: ['receipt_id'],
      },
    },
    // uprize-server (5)
    {
      pack: 'uprize-server',
      tool: 'awpatch.status',
      title: 'Inspect awpatch WSUS Status',
      description: 'Check local Ed25519 awseal verification, active rule bundle & rollback snapshots.',
      hydra_head: 'uprize-server',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'demi',
      schema: {
        type: 'object',
        properties: {
          org: { type: 'string', title: 'Organization', default: org },
        },
      },
    },
    {
      pack: 'uprize-server',
      tool: 'awpatch.verify',
      title: 'Verify Cryptographic Patch Bundle',
      description: 'Verify Ed25519 awseal signature and RED->PATCH->GREEN proof receipts before rollout.',
      hydra_head: 'uprize-server',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'demi',
      schema: {
        type: 'object',
        properties: {
          require_red_patch_green: { type: 'boolean', title: 'Require RED->PATCH->GREEN proof', default: true },
        },
      },
    },
    {
      pack: 'uprize-server',
      tool: 'bricks.status',
      title: 'Inspect Sovereign aw* Bricks',
      description: 'Check installed status of portable aw* security, storage & governance bricks.',
      hydra_head: 'uprize-server',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'atlas',
      schema: {
        type: 'object',
        properties: {
          filter: { type: 'string', title: 'Brick Prefix Filter', default: 'aw' },
        },
      },
    },
    {
      pack: 'uprize-server',
      tool: 'join_code.create',
      title: 'Mint 1-Code Workstation Join Token',
      description: 'Issue a time-bound UPRIZE-ORG-XXXX-XXXX workstation domain join code.',
      hydra_head: 'uprize-server',
      trust_tier: 'T2',
      requires_approval: true,
      agent_id: 'zeroauthy-agent',
      schema: {
        type: 'object',
        properties: {
          label: { type: 'string', title: 'Workstation Label', default: 'Engineering Laptop Batch' },
          ttl_minutes: { type: 'integer', title: 'TTL (Minutes)', minimum: 10, maximum: 1440, default: 60 },
          max_uses: { type: 'integer', title: 'Max Uses', minimum: 1, maximum: 50, default: 5 },
          include_mesh: { type: 'boolean', title: 'Enroll in AitherMesh', default: true },
        },
        required: ['label'],
      },
    },
    {
      pack: 'uprize-server',
      tool: 'blueprint.plan',
      title: 'Dry-Run Server Blueprint Plan',
      description: 'Resolve core roles, Occupy Hydra solutions, RAM/Disk footprint & split-horizon Caddyfile.',
      hydra_head: 'uprize-server',
      trust_tier: 'T0',
      requires_approval: false,
      agent_id: 'atlas',
      schema: {
        type: 'object',
        properties: {
          blueprint_id: {
            type: 'string',
            title: 'Blueprint',
            enum: ['smb-in-a-box', 'engineering-agency', 'creative-studio', 'it-compliance-core'],
            default: 'smb-in-a-box',
          },
          internal_domain: { type: 'string', title: 'Internal Domain', default: `${org}.internal` },
        },
        required: ['blueprint_id'],
      },
    },
  ]

  const packs = Array.from(new Set(tools.map((t) => t.pack)))
  return {
    ok: true,
    org,
    tools,
    packs,
    live_servers: {
      gobbonet: { reachable: false, url: 'http://127.0.0.1:4196', status: 'preview', detail: 'Requires local :47940 loopback bridge' },
      artcraft: { reachable: false, url: 'http://127.0.0.1:12345', status: 'preview', detail: 'Requires local :47940 loopback bridge' },
      aitherone: { reachable: false, url: 'http://127.0.0.1:8224', status: 'preview', detail: 'Requires local :47940 loopback bridge' },
      gateway: { reachable: false, url: 'http://127.0.0.1:8182', status: 'preview', detail: 'Requires local :47940 loopback bridge' },
    },
  }
}

export interface McpInvokeGateDecision {
  allowed: boolean
  org: string
  trustTier: A2aTrustTier
  requiresApproval: boolean
  suggestedCardId?: string
  reason?: string
}

/**
 * Shared fail-closed client authorization & T2 approval gate enforced identically
 * before BOTH live `:47940` invocation AND offline static-preview fallback.
 * Normalizes tenant `org` slug and blocks unapproved non-dry-run T2 actions.
 */
export function evaluateMcpInvokeGate(
  pack: string,
  tool: string,
  args: Record<string, unknown> = {},
  opts: { org?: string; dryRun?: boolean; confirmT2?: boolean; approvalCardId?: string } = {},
): McpInvokeGateDecision {
  const org = normalizeOrgSlug(opts.org || (typeof args.org === 'string' ? args.org : 'acme'))
  const catalog = getStaticMcpUiCatalog(org)
  const meta = catalog.tools?.find((t) => t.pack === pack && t.tool === tool)
  const trustTier: A2aTrustTier = meta?.trust_tier || 'T1'
  const isDry = opts.dryRun === true || args?.dry_run === true
  const isHardT2Playbook =
    pack === 'hydra-ops' &&
    tool === 'playbook.run' &&
    ['terminate_kill_switch', 'cve_to_patch'].includes(String(args?.playbook_id || ''))
  const requiresApproval =
    !isDry &&
    (isHardT2Playbook ||
      (trustTier === 'T2' && !(pack === 'hydra-ops' && tool === 'playbook.run')))

  if (requiresApproval && !(opts.confirmT2 === true && String(opts.approvalCardId || '').trim())) {
    const suggestedCardId = `DC-${pack.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6)}-${Date.now().toString(36).slice(-4).toUpperCase()}`
    return {
      allowed: false,
      org,
      trustTier: 'T2',
      requiresApproval: true,
      suggestedCardId,
      reason: `Fail-closed T2 safety gate (org=${org}): ${pack}.${tool} requires confirm_t2=true and an explicit Decision Card ID (${suggestedCardId}).`,
    }
  }
  return {
    allowed: true,
    org,
    trustTier,
    requiresApproval: false,
  }
}

export type HydraSceneResolution =
  | { kind: 'a2a_studio'; tab: 'a2a' | 'mcp' | 'hydra'; org: string; scope: 'hydra-control-plane' }
  | {
      kind: 'occupysaas'
      tab: 'serenehr' | 'whisperwell' | 'greetwell' | 'datawell' | 'gidora' | 'signxline' | 'sophidora' | 'servidora'
      org: string
      scope: 'occupy-hydra-head'
    }
  | { kind: 'hydra_desk'; org: string; scope: 'hydra-desk-shell' }

/**
 * Deterministic, tenant-scoped Hydra & Hydra Desk scene router.
 *  - `hydra-desk` / `hydra_desk` / `workos-mode` (alias)        -> enters pure-business Hydra Desk mode (`shellMode: 'hydra'`)
 *  - `a2a` / `mcp-ui` / `hydra` / `hydra-ops` / `morning-brief` -> opens `a2a_studio` (Control Plane & 60s Brief)
 *  - `serenehr` / `whisperwell` / `greetwell` / `datawell`      -> opens `occupysaas` focused to that Hydra head
 * All routes sanitize and bind an explicit tenant `org` slug before dispatch.
 */
export function resolveHydraSceneRoute(rawScene: string, rawOrg?: string | null): HydraSceneResolution | null {
  const k = String(rawScene || '').trim().toLowerCase()
  const org = normalizeOrgSlug(rawOrg || 'acme')
  if (k === 'hydra-desk' || k === 'hydra_desk' || k === 'workos-mode' || k === 'workos_mode' || k === 'hydra-workos') {
    return { kind: 'hydra_desk', org, scope: 'hydra-desk-shell' }
  }
  if (k === 'a2a' || k === 'a2a-studio' || k === 'a2a_studio') {
    return { kind: 'a2a_studio', tab: 'a2a', org, scope: 'hydra-control-plane' }
  }
  if (k === 'mcp-ui' || k === 'mcp' || k === 'mcp-studio') {
    return { kind: 'a2a_studio', tab: 'mcp', org, scope: 'hydra-control-plane' }
  }
  if (k === 'hydra' || k === 'hydra-ops' || k === 'morning-brief') {
    return { kind: 'a2a_studio', tab: 'hydra', org, scope: 'hydra-control-plane' }
  }
  if (
    k === 'serenehr' ||
    k === 'whisperwell' ||
    k === 'greetwell' ||
    k === 'datawell' ||
    k === 'gidora' ||
    k === 'signxline' ||
    k === 'sophidora' ||
    k === 'servidora'
  ) {
    return { kind: 'occupysaas', tab: k, org, scope: 'occupy-hydra-head' }
  }
  return null
}

export function buildClientMcpUiInvokePreview(req: McpUiInvokeRequest): McpUiInvokeResponse {
  const gate = evaluateMcpInvokeGate(req.pack, req.tool, req.arguments || {}, {
    org: req.org,
    dryRun: req.dry_run,
    confirmT2: req.confirm_t2,
    approvalCardId: req.approval_card_id,
  })
  const org = gate.org
  const trustTier: A2aTrustTier = gate.trustTier

  if (!gate.allowed) {
    const cardId = gate.suggestedCardId || `DC-${req.pack.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6)}-001`
    return {
      ok: false,
      pack: req.pack,
      tool: req.tool,
      trust_tier: 'T2',
      approval_required: true,
      approval_card_id: cardId,
      error: 'approval_required',
      detail: gate.reason || `Fail-closed T2 safety gate: ${req.pack}.${req.tool} requires confirm_t2=true and an explicit Decision Card ID (${cardId}).`,
    }
  }

  const receiptId = `rcpt_preview_${Date.now().toString(36)}`
  const auditEventId = `awdit_preview_${Date.now().toString(36)}`
  const resultSurfaceId = `mcp_res_${req.pack}_${req.tool}`.replace(/[^a-z0-9_]/gi, '_')
  const argLines = Object.entries(req.arguments || {})
    .slice(0, 6)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
  const summaryText =
    `Static Preview (no live server write — connect :47940 for real SQLite/awdit mutation). ` +
    `Executed preview for ${req.pack}.${req.tool} (${trustTier}).`

  const components: Array<Record<string, unknown>> = [
    { id: 'root', component: 'Column', children: ['hdr', 'sub', 'card_args', 'btn_row'] },
    { id: 'hdr', component: 'Text', variant: 'h2', text: `Preview Result · ${req.pack}.${req.tool}` },
    { id: 'sub', component: 'Text', variant: 'caption', text: `${summaryText} · Receipt ${receiptId}` },
    { id: 'card_args', component: 'Card', child: 'args_col' },
    {
      id: 'args_col',
      component: 'Column',
      children: ['args_title', ...argLines.map((_, i) => `arg_${i}`)],
    },
    { id: 'args_title', component: 'Text', variant: 'caption', text: 'Arguments & Preview Output' },
    ...argLines.map((line, i) => ({ id: `arg_${i}`, component: 'Text', variant: 'body', text: line })),
    {
      id: 'btn_row',
      component: 'Row',
      children: ['btn_reproject', 'btn_handoff'],
    },
    {
      id: 'btn_reproject',
      component: 'Button',
      text: 'Refresh Preview',
      action: { event: { name: 'mcp_invoke', context: { pack: req.pack, tool: req.tool, dry_run: true } } },
    },
    {
      id: 'btn_handoff',
      component: 'Button',
      variant: 'secondary',
      text: 'Hand Off → @hydra-ops-agent',
      action: {
        event: {
          name: 'a2a_handoff',
          context: { to_agent: 'hydra-ops-agent', prompt: `Follow up on ${req.pack}.${req.tool} (${receiptId})` },
        },
      },
    },
  ]

  const msgs: Array<Record<string, unknown>> = [
    { version: 'v0.9', createSurface: { surfaceId: resultSurfaceId, catalogId: A2UI_BASIC_CATALOG_URL } },
    { version: 'v0.9', updateComponents: { surfaceId: resultSurfaceId, components } },
    { version: 'v0.9', updateDataModel: { surfaceId: resultSurfaceId, value: { receipt_id: receiptId, org } } },
  ]

  return {
    ok: true,
    pack: req.pack,
    tool: req.tool,
    trust_tier: trustTier,
    receipt_id: receiptId,
    audit_event_id: auditEventId,
    result: {
      mode: 'static_preview',
      org,
      pack: req.pack,
      tool: req.tool,
      dry_run: Boolean(req.dry_run),
      approved_card_id: req.approval_card_id || null,
      arguments: req.arguments,
      note: 'Connect local :47940 desktop bridge to write to live SQLite ledgers and awdit hash chain.',
    },
    result_a2uiSource: msgs.map((m) => JSON.stringify(m)).join('\n'),
    result_a2ui_messages: msgs,
    result_surface_id: resultSurfaceId,
    hotbar_actions: [
      { key: 'F1', id: 'btn_reproject', label: 'Refresh Preview', actionName: 'mcp_invoke' },
      { key: 'F2', id: 'btn_handoff', label: 'Hand Off → Hydra Ops', actionName: 'a2a_handoff' },
    ],
    suggested_handoffs: [
      { agent: 'hydra-ops-agent', label: 'Hydra Ops Review', prompt: `Review output from ${req.pack}.${req.tool}` },
      { agent: 'whisperwell-agent', label: 'Post to #ops-events', prompt: `Broadcast ${req.pack}.${req.tool} receipt to #ops-events` },
    ],
  }
}

export function buildClientA2aDelegatePreview(
  agentId: string,
  prompt: string,
  opts?: { org?: string; parent_task_id?: string; handoff_from?: string },
): A2aDelegateResponse {
  const org = normalizeOrgSlug(opts?.org || 'acme')
  const agentsRes = getStaticA2aAgents(org)
  const card =
    agentsRes.agents?.find((a) => a.id === agentId) ||
    agentsRes.agents?.[0]
  const cleanAgent = card?.id || agentId || 'hydra'
  const taskId = `task_${cleanAgent.replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`
  const surfaceId = `a2a_${cleanAgent.replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36)}`
  const primaryToolFull = card?.mcp_tools?.[0] || 'hydra-ops.brief.get'
  const dotIdx = primaryToolFull.indexOf('.')
  const mcpPack = dotIdx > 0 ? primaryToolFull.slice(0, dotIdx) : 'hydra-ops'
  const mcpTool = dotIdx > 0 ? primaryToolFull.slice(dotIdx + 1) : primaryToolFull
  const handoffTarget = card?.handoff_targets?.[0] || 'hydra-ops-agent'
  const trustTier: A2aTrustTier = card?.trust_tier_floor || 'T1'

  const components: Array<Record<string, unknown>> = [
    {
      id: 'root',
      component: 'Column',
      children: ['hdr', 'sub', 'card_brief', 'inp_note', 'choice_tier', 'btn_row'],
    },
    {
      id: 'hdr',
      component: 'Text',
      variant: 'h2',
      text: `${card?.name || cleanAgent} · Live Agent Workspace`,
    },
    {
      id: 'sub',
      component: 'Text',
      variant: 'caption',
      text: `${card?.handle || `@${cleanAgent}`} · Trust Floor ${trustTier} · ${opts?.handoff_from ? `Handoff from @${opts.handoff_from} · ` : ''}Static Preview (connect :47940 for live bridge)`,
    },
    { id: 'card_brief', component: 'Card', child: 'brief_col' },
    {
      id: 'brief_col',
      component: 'Column',
      children: ['brief_prompt', 'brief_tools'],
    },
    {
      id: 'brief_prompt',
      component: 'Text',
      variant: 'body',
      text: `Mission: ${prompt.trim() || card?.suggested_prompts?.[0] || 'Inspect workspace'}`,
    },
    {
      id: 'brief_tools',
      component: 'Text',
      variant: 'caption',
      text: `Bound MCP tools: ${(card?.mcp_tools || [primaryToolFull]).join(' · ')}`,
    },
    {
      id: 'inp_note',
      component: 'TextField',
      label: 'Operator Directive / Parameter',
      placeholder: `Refine ${card?.handle || cleanAgent} execution or add context…`,
      value: { path: '/directive' },
    },
    {
      id: 'choice_tier',
      component: 'ChoicePicker',
      label: 'Execution Mode',
      value: { path: '/mode' },
      options: [
        { label: 'Dry-Run Preview (Safe)', value: 'dry_run' },
        { label: 'T1 Morning Brief Queue', value: 't1_queue' },
        { label: 'Refine A2UI Surface', value: 'refine' },
      ],
    },
    {
      id: 'btn_row',
      component: 'Row',
      children: ['btn_mcp', 'btn_handoff', 'btn_refine'],
    },
    {
      id: 'btn_mcp',
      component: 'Button',
      text: `Run ${mcpPack}.${mcpTool}`,
      action: {
        event: {
          name: 'mcp_invoke',
          context: {
            pack: mcpPack,
            tool: mcpTool,
            directive: { path: '/directive' },
            mode: { path: '/mode' },
          },
        },
      },
    },
    {
      id: 'btn_handoff',
      component: 'Button',
      variant: 'secondary',
      text: `Hand Off → @${handoffTarget}`,
      action: {
        event: {
          name: 'a2a_handoff',
          context: {
            from_agent: cleanAgent,
            to_agent: handoffTarget,
            directive: { path: '/directive' },
          },
        },
      },
    },
    {
      id: 'btn_refine',
      component: 'Button',
      variant: 'secondary',
      text: 'Refine Surface',
      action: {
        event: {
          name: 'refine_surface',
          context: { directive: { path: '/directive' }, mode: { path: '/mode' } },
        },
      },
    },
  ]

  const a2ui_messages: Array<Record<string, unknown>> = [
    { version: 'v0.9', createSurface: { surfaceId, catalogId: A2UI_BASIC_CATALOG_URL } },
    { version: 'v0.9', updateComponents: { surfaceId, components } },
    {
      version: 'v0.9',
      updateDataModel: {
        surfaceId,
        value: { directive: prompt.trim().slice(0, 120), mode: 'dry_run', org },
      },
    },
  ]

  const hotbar_actions: A2aHotbarAction[] = [
    { key: 'F1', id: 'btn_mcp', label: `Run ${mcpTool}`, actionName: 'mcp_invoke' },
    { key: 'F2', id: 'btn_handoff', label: `Hand Off @${handoffTarget}`, actionName: 'a2a_handoff' },
    { key: 'F3', id: 'btn_refine', label: 'Refine Surface', actionName: 'refine_surface' },
  ]

  const nowIso = new Date().toISOString()
  return {
    ok: true,
    task_id: taskId,
    agent: cleanAgent,
    title: `${card?.name || cleanAgent}`,
    subtitle: `${card?.role || 'A2A Specialist'} · Static Preview`,
    accent: card?.accent || '#38BDF8',
    surfaceId,
    a2uiSource: a2ui_messages.map((m) => JSON.stringify(m)).join('\n'),
    a2ui_messages,
    hotbar_actions,
    mcp_binding: { pack: mcpPack, tool: mcpTool },
    handoff_targets: card?.handoff_targets || [handoffTarget],
    trust_tier: trustTier,
    audit_event_id: `awdit_a2a_${Date.now().toString(36)}`,
    receipt_id: `rcpt_a2a_${Date.now().toString(36)}`,
    task: {
      id: taskId,
      task_id: taskId,
      agent: cleanAgent,
      agent_name: card?.name || cleanAgent,
      prompt,
      org,
      status: 'completed',
      parent_task_id: opts?.parent_task_id || null,
      handoff_from: opts?.handoff_from || null,
      surface_id: surfaceId,
      title: card?.name || cleanAgent,
      subtitle: card?.role || 'A2A Specialist',
      accent: card?.accent || '#38BDF8',
      trust_tier: trustTier,
      summary: `Preview surface synthesized by @${cleanAgent}`,
      created_at: nowIso,
      updated_at: nowIso,
    },
    agui_events: [
      { id: `ev_1_${taskId}`, type: 'RUN_STARTED', task_id: taskId, agent_id: cleanAgent, label: `@${cleanAgent} started` },
      ...(opts?.handoff_from
        ? [{ id: `ev_ho_${taskId}`, type: 'A2A_HANDOFF', task_id: taskId, agent_id: cleanAgent, label: `@${opts.handoff_from} → @${cleanAgent}` }]
        : []),
      { id: `ev_2_${taskId}`, type: 'A2UI_SURFACE', task_id: taskId, agent_id: cleanAgent, surface_id: surfaceId, label: `Rendered ${surfaceId}` },
      { id: `ev_3_${taskId}`, type: 'RUN_FINISHED', task_id: taskId, agent_id: cleanAgent, label: `@${cleanAgent} ready` },
    ],
  }
}

export function buildClientA2aTaskEventPreview(
  taskId: string,
  actionName: string,
  context: Record<string, unknown> = {},
  agentId = 'hydra',
): A2aTaskEventResponse {
  if (actionName === 'a2a_handoff') {
    const toAgent = String(context.to_agent || 'hydra-ops-agent')
    const directive = String(context.directive || context.prompt || `Follow-up handoff from @${agentId}`)
    const child = buildClientA2aDelegatePreview(toAgent, directive, {
      parent_task_id: taskId,
      handoff_from: agentId,
    })
    return {
      ok: true,
      task_id: taskId,
      action_name: actionName,
      result: { handed_off_to: toAgent, child_task_id: child.task_id, mode: 'static_preview' },
      surfaceId: child.surfaceId,
      a2uiSource: child.a2uiSource,
      a2ui_messages: child.a2ui_messages,
      hotbar_actions: child.hotbar_actions,
      spawn_window: {
        title: child.title || `@${toAgent}`,
        subtitle: child.subtitle,
        prompt: directive,
        accent: child.accent,
        agentId: toAgent,
        agentName: child.title,
        a2aTaskId: child.task_id,
        surfaceId: child.surfaceId,
        a2uiSource: child.a2uiSource,
        hotbar_actions: child.hotbar_actions,
        mcpBinding: child.mcp_binding || undefined,
        trustTier: child.trust_tier,
        handoffTargets: child.handoff_targets,
        receiptId: child.receipt_id,
      },
      audit_event_id: child.audit_event_id,
      receipt_id: child.receipt_id,
    }
  }

  if (actionName === 'mcp_invoke' || actionName === 'mcp_dry_run') {
    const pack = String(context.pack || 'hydra-ops')
    const tool = String(context.tool || 'brief.get')
    const inv = buildClientMcpUiInvokePreview({
      pack,
      tool,
      arguments: context,
      dry_run: actionName === 'mcp_dry_run' || context.mode === 'dry_run',
    })
    return {
      ok: inv.ok,
      task_id: taskId,
      action_name: actionName,
      result: inv.result,
      surfaceId: inv.result_surface_id,
      a2uiSource: inv.result_a2uiSource,
      a2ui_messages: inv.result_a2ui_messages,
      hotbar_actions: inv.hotbar_actions,
      audit_event_id: inv.audit_event_id,
      receipt_id: inv.receipt_id,
      approval_required: inv.approval_required,
      trust_tier: inv.trust_tier,
      error: inv.error,
      detail: inv.detail,
    }
  }

  const nextDirective = String(context.directive || `Refined via ${actionName}`)
  const updated = buildClientA2aDelegatePreview(agentId, nextDirective, { parent_task_id: taskId })
  return {
    ok: true,
    task_id: taskId,
    action_name: actionName,
    result: { refined: true, mode: 'static_preview', action: actionName },
    surfaceId: updated.surfaceId,
    a2uiSource: updated.a2uiSource,
    a2ui_messages: updated.a2ui_messages,
    hotbar_actions: updated.hotbar_actions,
    audit_event_id: updated.audit_event_id,
    receipt_id: updated.receipt_id,
  }
}

export function getStaticHydraPlaybooks(): HydraOpsPlaybookDef[] {
  return [
    {
      id: 'hire_to_onboard',
      name: 'Hire → Onboard',
      description: 'Enroll employee in SereneHR (ADA vault isolated), wire ZeroAuthy SSO, send SignXLine offer, file Servidora laptop ticket & welcome in Whisperwell.',
      trust_tier: 'T1',
      hard_t2: false,
      heads: ['serenehr', 'zeroauthy', 'signxline', 'servidora', 'whisperwell'],
      steps: [
        'SereneHR: create employee record with segregated ADA vault isolation',
        'ZeroAuthy: stage OIDC principal + MFA passkey enrollment invite',
        'SignXLine: dispatch offer & NDA envelope with SHA-256 seal',
        'Servidora: open IT workstation & access provisioning ticket',
        'Whisperwell: announce welcome in #engineering & #ops-events',
      ],
    },
    {
      id: 'terminate_kill_switch',
      name: 'Terminate Kill-Switch',
      description: 'Revoke ZeroAuthy SSO/sessions, freeze workstation access, archive SereneHR status, and log immutable awdit revocation receipt.',
      trust_tier: 'T2',
      hard_t2: true,
      heads: ['zeroauthy', 'serenehr', 'servidora', 'whisperwell'],
      steps: [
        'Fail-Closed T2 Gate: verify confirm_t2 + explicit Decision Card ID',
        'ZeroAuthy: revoke active OIDC tokens & passkey sessions',
        'SereneHR: transition employee record to offboarding & preserve ADA vault lock',
        'Servidora: open P1 hardware recovery & credential audit ticket',
        'awdit: seal tamper-evident revocation receipt',
      ],
    },
    {
      id: 'deal_to_delivery',
      name: 'Deal → Sign → Delivery Kickoff',
      description: 'Convert SalesCompel closed-won deal into a SignXLine MSA, create Gidora kickoff epics, seed Sophidora client wiki & notify Whisperwell.',
      trust_tier: 'T1',
      hard_t2: false,
      heads: ['salescompel', 'signxline', 'gidora', 'sophidora', 'whisperwell'],
      steps: [
        'SalesCompel: lock won opportunity metadata',
        'SignXLine: generate & seal MSA envelope',
        'Gidora: spin up customer delivery kickoff issues',
        'Sophidora: publish customer architecture & onboarding page',
        'Whisperwell: post kickoff summary to #ops-events',
      ],
    },
    {
      id: 'incident_to_kb',
      name: 'Incident → Gidora → KB Runbook',
      description: 'Escalate active Servidora incident into a Gidora engineering bug, draft a Sophidora postmortem runbook & alert Whisperwell.',
      trust_tier: 'T1',
      hard_t2: false,
      heads: ['servidora', 'gidora', 'sophidora', 'whisperwell'],
      steps: [
        'Servidora: capture incident telemetry & SLA clock',
        'Gidora: create linked engineering root-cause issue',
        'Sophidora: draft remediation & postmortem runbook',
        'Whisperwell: notify on-call room in #ops-events',
      ],
    },
    {
      id: 'cve_to_patch',
      name: 'CVE → P1 → Verified awpatch Rollout',
      description: 'Open P1 Servidora + Gidora CVE tracker, verify Ed25519 awseal + RED->PATCH->GREEN bundle & gate production rollout behind Hard T2 Decision Card.',
      trust_tier: 'T2',
      hard_t2: true,
      heads: ['servidora', 'gidora', 'uprize-server', 'whisperwell'],
      steps: [
        'Fail-Closed T2 Gate: verify confirm_t2 + Decision Card ID before prod apply',
        'Servidora + Gidora: file linked P1 CVE tracking ticket',
        'awpatch: verify Ed25519 signature & RED->PATCH->GREEN proof',
        'awpatch: capture atomic pre-apply rollback snapshot',
        'Whisperwell: publish verified patch receipt to #ops-events',
      ],
    },
    {
      id: 'ticket_to_resolution',
      name: 'Ticket → $0.00 AI Resolution / Gidora → DataWell',
      description: 'Greetwell inbound customer ticket reads SalesCompel + Sophidora KB, drafts $0.00/resolution local AI reply or escalates bug to Gidora & logs Chronicle .anb receipt in DataWell.',
      trust_tier: 'T1',
      hard_t2: false,
      heads: ['greetwell', 'salescompel', 'sophidora', 'gidora', 'datawell'],
      steps: [
        'Greetwell: inspect inbound customer conversation & account context',
        'SalesCompel + Sophidora: pull customer tier & verified KB solution',
        'Greetwell: draft $0.00/resolution local AI reply (or escalate product bug to Gidora)',
        'DataWell: ingest ticket resolution event & seal Chronicle .anb replay receipt',
      ],
    },
  ]
}

export function getStaticHydraOpsBrief(orgInput = 'acme'): HydraOpsBriefResponse {
  const org = normalizeOrgSlug(orgInput)
  const now = new Date().toISOString()
  return {
    ok: true,
    org,
    mode: 'static_preview',
    t0_receipts: [
      {
        id: 'rcpt_t0_1001',
        receipt_id: 'rcpt_t0_1001',
        action: 'sophidora.index_nexus',
        hydra_head: 'sophidora',
        summary: 'Auto-indexed 3 updated OPS runbooks into Company Brain (T0 silent)',
        sha256: 'a94f3c8e7b12d04e9a1f2c5b6d7e8f901234abcd5678ef901234abcd5678ef90',
        reversible: true,
        rolled_back: false,
        created_at: now,
      },
      {
        id: 'rcpt_t0_1002',
        receipt_id: 'rcpt_t0_1002',
        action: 'whisperwell.digest_post',
        hydra_head: 'whisperwell',
        summary: 'Posted overnight 10-head health check to #morning-brief (0 outages)',
        sha256: '7c2e1b9a4d5f8e0123456789abcdef0123456789abcdef0123456789abcdef01',
        reversible: true,
        rolled_back: false,
        created_at: now,
      },
    ],
    t1_brief_cards: [
      {
        id: 't1_deal_sign_01',
        title: 'Draft SignXLine MSA for Acme Renewal ($64,000)',
        summary: 'SalesCompel deal moved to Closed-Won — ready to dispatch eSignature MSA + Gidora kickoff.',
        hydra_head: 'salescompel',
        agent: 'salescompel-agent',
        action_type: 'deal_to_delivery',
        confidence: 97,
        status: 'pending',
        created_at: now,
      },
      {
        id: 't1_hr_pto_02',
        title: 'Approve 2-day PTO for Maya Ortiz (EMP-1002)',
        summary: 'Zero sprint conflicts detected in Gidora; SereneHR balance verified (14 days remaining).',
        hydra_head: 'serenehr',
        agent: 'serenehr-agent',
        action_type: 'pto_approve',
        confidence: 95,
        status: 'pending',
        created_at: now,
      },
      {
        id: 't1_itsm_kb_03',
        title: 'Publish Sophidora KB for INC-2041 Caddy TLS Renewal',
        summary: 'Incident resolved in 11m — synthesized reusable runbook ready for OPS space.',
        hydra_head: 'servidora',
        agent: 'sophidora-agent',
        action_type: 'incident_to_kb',
        confidence: 94,
        status: 'pending',
        created_at: now,
      },
    ],
    t2_decision_cards: [
      {
        id: 't2_cve_patch_01',
        approval_card_id: 'DC-2026-CVE-041',
        title: 'Apply Verified awpatch Security Bundle to Production Fleet',
        summary: 'Ed25519 awseal + RED->PATCH->GREEN verified; requires explicit T2 Decision Card sign-off before prod apply.',
        hydra_head: 'uprize-server',
        agent: 'hydra-ops-agent',
        risk_reason: 'Hard T2 Safety Floor: Production security patch enforcement',
        playbook_id: 'cve_to_patch',
        status: 'pending',
        created_at: now,
      },
      {
        id: 't2_offboard_02',
        approval_card_id: 'DC-2026-TERM-009',
        title: 'Execute Terminate Kill-Switch for Contractor Account',
        summary: 'Revokes ZeroAuthy OIDC sessions, locks workstation token, and archives SereneHR profile.',
        hydra_head: 'zeroauthy',
        agent: 'zeroauthy-agent',
        risk_reason: 'Hard T2 Safety Floor: Irreversible identity & session revocation',
        playbook_id: 'terminate_kill_switch',
        status: 'pending',
        created_at: now,
      },
    ],
    earned_autonomy: [
      { workflow: 'incident_to_kb', label: 'Incident → Sophidora KB', hydra_head: 'servidora', runs: 28, target_runs: 30, approval_pct: 96, current_tier: 'T1', eligible_for_t0: false },
      { workflow: 'deal_to_delivery', label: 'Deal → SignXLine → Gidora', hydra_head: 'salescompel', runs: 22, target_runs: 30, approval_pct: 95, current_tier: 'T1', eligible_for_t0: false },
      { workflow: 'hire_to_onboard', label: 'Hire → SSO → IT → Chat', hydra_head: 'serenehr', runs: 19, target_runs: 30, approval_pct: 100, current_tier: 'T1', eligible_for_t0: false },
      { workflow: 'cve_to_patch', label: 'CVE → awpatch Prod (Hard T2 Floor)', hydra_head: 'uprize-server', runs: 12, target_runs: 30, approval_pct: 100, current_tier: 'T2', eligible_for_t0: false },
    ],
    playbooks: getStaticHydraPlaybooks(),
    sovereign_roles: getStaticSovereignFoundationRoles(),
    remote_sync: { checked: false, reachable: false, detail: 'Static preview — connect :47940 loopback bridge for live SQLite state' },
  }
}

export function buildStaticPlaybookPreview(
  playbookId: string,
  opts: { org?: string; dry_run?: boolean; confirm_t2?: boolean; approval_card_id?: string } = {},
): HydraOpsPlaybookResult {
  const org = normalizeOrgSlug(opts.org || 'acme')
  const pb = getStaticHydraPlaybooks().find((p) => p.id === playbookId)
  const hardT2 = Boolean(pb?.hard_t2)
  const dryRun = opts.dry_run !== false
  if (!dryRun && hardT2 && !(opts.confirm_t2 && String(opts.approval_card_id || '').trim())) {
    return {
      ok: false,
      org,
      playbook_id: playbookId,
      dry_run: false,
      applied: false,
      trust_tier: 'T2',
      approval_required: true,
      approval_card_id: `DC-${playbookId.toUpperCase().slice(0, 8)}-001`,
      error: 'approval_required',
      detail: `Fail-closed Hard T2 floor: ${playbookId} requires confirm_t2=true and a non-empty Decision Card ID.`,
    }
  }
  return {
    ok: true,
    org,
    playbook_id: playbookId,
    dry_run: dryRun,
    applied: false,
    trust_tier: pb?.trust_tier || 'T1',
    receipt_id: `rcpt_pb_preview_${Date.now().toString(36)}`,
    steps: (pb?.steps || [`Preview ${playbookId}`]).map((s, idx) => ({
      head: pb?.heads?.[idx % (pb.heads.length || 1)] || 'hydra-ops',
      action: s,
      status: dryRun ? 'dry_run_ready' : 'preview_only',
      detail: dryRun ? 'Validated dry-run step' : 'Static preview — connect :47940 to apply to live SQLite ledger',
    })),
    summary: dryRun
      ? `Dry-run preview ready for ${pb?.name || playbookId} (${pb?.steps.length || 1} cross-head steps).`
      : `Preview validated for ${pb?.name || playbookId} — connect :47940 bridge to commit live records.`,
  }
}

export function getStaticSereneHrPreview(orgInput = 'acme'): {
  employees: SereneHrEmployee[]
  pto: SereneHrPtoRequest[]
  onboarding: SereneHrOnboardingItem[]
} {
  const org = normalizeOrgSlug(orgInput)
  return {
    employees: [
      { id: 'EMP-1001', org, employee_code: 'EMP-1001', name: 'Elena Vance', email: `elena@${org}.internal`, role: 'VP Engineering', department: 'Engineering', start_date: '2025-03-10', status: 'active', ada_vault_isolated: true },
      { id: 'EMP-1002', org, employee_code: 'EMP-1002', name: 'Maya Ortiz', email: `maya@${org}.internal`, role: 'Principal SRE', department: 'Platform', start_date: '2025-09-01', status: 'active', ada_vault_isolated: true },
      { id: 'EMP-1003', org, employee_code: 'EMP-1003', name: 'Devon Brooks', email: `devon@${org}.internal`, role: 'Security Architect', department: 'Security', start_date: '2026-12-15', status: 'onboarding', ada_vault_isolated: true },
    ],
    pto: [
      { id: 'pto_1001', org, employee_id: 'EMP-1002', employee_name: 'Maya Ortiz', start_date: '2027-01-18', end_date: '2027-01-20', reason: 'Annual Leave', status: 'pending' },
      { id: 'pto_1002', org, employee_id: 'EMP-1001', employee_name: 'Elena Vance', start_date: '2027-02-04', end_date: '2027-02-05', reason: 'Conference Travel', status: 'approved' },
    ],
    onboarding: [
      { id: 'onb_1', employee_id: 'EMP-1003', employee_name: 'Devon Brooks', step: 'ZeroAuthy OIDC + Passkey enrollment', owner_head: 'zeroauthy', status: 'done', ada_vault_isolated: true },
      { id: 'onb_2', employee_id: 'EMP-1003', employee_name: 'Devon Brooks', step: 'SignXLine Offer + PII/ADA Consent sealed', owner_head: 'signxline', status: 'done', ada_vault_isolated: true },
      { id: 'onb_3', employee_id: 'EMP-1003', employee_name: 'Devon Brooks', step: 'Servidora Workstation Join & Laptop Kit', owner_head: 'servidora', status: 'in_progress', ada_vault_isolated: true },
      { id: 'onb_4', employee_id: 'EMP-1003', employee_name: 'Devon Brooks', step: 'Whisperwell #engineering & #ops-events invite', owner_head: 'whisperwell', status: 'pending', ada_vault_isolated: true },
    ],
  }
}

export function getStaticWhisperwellPreview(orgInput = 'acme'): {
  streams: WhisperwellStream[]
  messages: WhisperwellMessage[]
} {
  const org = normalizeOrgSlug(orgInput)
  const now = new Date().toISOString()
  return {
    streams: [
      { id: 'str_ops', org, name: '#ops-events', description: 'Live cross-head Hydra Ops events, awdit seals & incident escalations', is_private: false, member_count: 14, message_count: 3 },
      { id: 'str_brief', org, name: '#morning-brief', description: '60-Second Morning Brief T0/T1/T2 digests & Earned Autonomy reports', is_private: false, member_count: 9, message_count: 2 },
      { id: 'str_eng', org, name: '#engineering', description: 'Gidora sprint alerts, Sophidora runbook updates & awpatch verification', is_private: false, member_count: 18, message_count: 2 },
    ],
    messages: [
      { id: 'msg_1', org, stream: '#ops-events', topic: 'hydra-status', sender: '@hydra-ops-agent', content: 'All 8 Occupy Hydra heads checked. 3 T1 brief cards and 2 Hard-T2 Decision Cards queued.', relayed: false, created_at: now },
      { id: 'msg_2', org, stream: '#morning-brief', topic: 'daily-digest', sender: '@hydra', content: '60s Morning Brief ready: Deal→Delivery, Maya PTO, and INC-2041 KB article ready for 1-click T1 approval.', relayed: false, created_at: now },
      { id: 'msg_3', org, stream: '#engineering', topic: 'awpatch', sender: '@demi', content: 'Ed25519 awseal verification GREEN on latest patch bundle; awaiting DC-2026-CVE-041 T2 sign-off.', relayed: false, created_at: now },
    ],
  }
}

export function getStaticGreetwellPreview(orgInput = 'acme'): {
  conversations: GreetwellConversation[]
} {
  const org = normalizeOrgSlug(orgInput)
  const now = new Date().toISOString()
  return {
    conversations: [
      {
        id: 'gw_conv_1001',
        org,
        customer_name: 'Taylor Kim',
        customer_email: 'taylor@northstar.example',
        subject: 'ZeroAuthy SAML 2.0 metadata & passkey rollout',
        channel: 'widget',
        priority: 'normal',
        status: 'ai_resolved',
        message: 'Where do we download our org SAML XML and enable passkeys for employees?',
        ai_resolved: true,
        resolution_cost_usd: 0,
        linked_deal_id: 'deal_northstar_01',
        linked_kb_page: 'ENG: ZeroAuthy SAML & Passkey Guide',
        replies: [
          {
            id: 'rep_1',
            sender: '@greetwell-agent (Local AI · $0.00)',
            body: 'Download SAML metadata at https://auth.acme.internal/saml/metadata and enable Passkeys under AitherIdentity → AuthKit. Linked Sophidora KB guide attached.',
            ai_resolved: true,
            cost_usd: 0,
            created_at: now,
          },
        ],
        created_at: now,
      },
      {
        id: 'gw_conv_1002',
        org,
        customer_name: 'Samir Rao',
        customer_email: 'srao@meridian.example',
        subject: 'Webhook retry returns 502 on custom CRM field',
        channel: 'in_app',
        priority: 'high',
        status: 'open',
        message: 'Our SalesCompel deal webhook hits 502 when custom_region is null.',
        ai_resolved: false,
        resolution_cost_usd: 0,
        linked_deal_id: 'deal_meridian_ent',
        replies: [],
        created_at: now,
      },
    ],
  }
}

export function getStaticDataWellPreview(orgInput = 'acme'): {
  monitors: DataWellMonitor[]
  events: DataWellEvent[]
} {
  const org = normalizeOrgSlug(orgInput)
  const now = new Date().toISOString()
  return {
    monitors: [
      {
        id: 'dw_mon_1',
        org,
        name: 'All 10 Hydra Heads Availability SLO',
        query: 'avg(hydra.head.healthz_ok) >= 0.999',
        threshold: '99.9%',
        severity: 'critical',
        target_head: 'all',
        status: 'ok',
        slo_pct: 99.98,
        created_at: now,
      },
      {
        id: 'dw_mon_2',
        org,
        name: 'Greetwell $0.00 Local AI Latency P99',
        query: 'p99(greetwell.ai_resolve.latency_ms) < 250',
        threshold: 250,
        severity: 'warning',
        target_head: 'greetwell',
        status: 'ok',
        slo_pct: 99.92,
        created_at: now,
      },
      {
        id: 'dw_mon_3',
        org,
        name: 'ZeroAuthy OIDC Token Mint Error Rate',
        query: 'rate(zeroauthy.token.errors) < 0.005',
        threshold: '0.5%',
        severity: 'critical',
        target_head: 'zeroauthy',
        status: 'ok',
        slo_pct: 100,
        created_at: now,
      },
    ],
    events: [
      {
        id: 'dw_ev_1001',
        org,
        source_head: 'greetwell',
        metric_or_event: 'ticket.ai_resolved.cost_usd',
        value: 0,
        severity: 'info',
        receipt_id: 'rcpt_gw_1001',
        chronicle_anb: 'chronicle://acme/2026-12-29/gw_conv_1001.anb',
        created_at: now,
      },
      {
        id: 'dw_ev_1002',
        org,
        source_head: 'hydra-ops',
        metric_or_event: 'morning_brief.t0_auto_index.latency_ms',
        value: 42,
        severity: 'info',
        receipt_id: 'rcpt_t0_1001',
        chronicle_anb: 'chronicle://acme/2026-12-29/t0_1001.anb',
        created_at: now,
      },
      {
        id: 'dw_ev_1003',
        org,
        source_head: 'uprize-server',
        metric_or_event: 'awpatch.awseal_verify.green',
        value: 1,
        severity: 'info',
        receipt_id: 'rcpt_awp_041',
        chronicle_anb: 'chronicle://acme/2026-12-29/awpatch_041.anb',
        created_at: now,
      },
    ],
  }
}
