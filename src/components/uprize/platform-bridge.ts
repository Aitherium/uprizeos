'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS PLATFORM BRIDGE CLIENT — Extensions · Two-Tier Brain · Enterprise

   Talks ONLY to the same-origin loopback desktop host (e.g. the local
   `awnix-uprize-desktop` bridge on 127.0.0.1). Public static hosts never probe
   localhost: every helper returns `{ offline: true }` with a clear reason, so
   the public Apache-2.0 build stays clean and privacy-safe.

   Endpoints (served by the local desktop host, all loopback-guarded):
     GET  /api/extensions?kind=&q=        POST /api/extensions/action
     GET  /api/posture                    POST /api/posture
     GET  /api/brain/status               POST /api/brain/search
     POST /api/brain/promote  (two-step: 428 promote_token → confirm)
     GET  /api/enterprise/status
     GET  /api/enterprise/zeroauthy/discovery?issuer=
     POST /api/enterprise/zeroauthy/pkce/start · GET …/session · POST …/logout
     POST /api/enterprise/zeroauthy/provision
     GET|POST /api/enterprise/salescompel/deals · PATCH …/deals/:id
     GET  /api/enterprise/salescompel/accounts
     POST /api/enterprise/salescompel/import · POST …/seed
   ═══════════════════════════════════════════════════════════════════════════ */

import { isLoopbackHostname } from '../../lib/local-node-optin'
import {
  getUnifiedQuotaSnapshot,
  recordSwarmTelemetry,
  type UnifiedQuotaSnapshot,
} from '../../lib/quota-telemetry'
import {
  collectEdgeTelemetry,
  resetEdgeTelemetryCache,
  runEdgeTriage,
  type EdgeTriageRequest,
  type EdgeTriageResult,
  type SwarmEngineTarget,
  type TelemetrySummaryResponse,
} from '../../lib/edge-triage'
import type { AitherContextEnvelopeV1, OsTierId } from '../../lib/context-envelope'
import {
  CoalescedAsyncCache,
  scheduleVisibilityAwareInterval,
  type VisibilityIntervalHandle,
  type VisibilityIntervalOptions,
} from '../../lib/perf-budget'

export interface PlatformResult<T> {
  ok: boolean
  status: number
  data: T
  offline?: boolean
  error?: string
}

export type ExtensionKind = 'all' | 'packs' | 'skills' | 'agents' | 'shop'
export type ExtensionAction = 'install' | 'enable' | 'disable' | 'remove' | 'update' | 'info'

export interface ExtensionItem {
  id: string
  name?: string
  kind?: string
  type?: string
  tier?: string
  status?: string
  version?: string
  description?: string
  installed?: boolean
  actions?: string[]
  source?: string
}

export interface ExtensionsResponse {
  ok?: boolean
  available?: boolean
  kind?: string
  adk_available?: boolean
  counts?: Record<string, number>
  items?: ExtensionItem[]
  error?: string
  detail?: string
}

export interface PostureCandidate {
  posture: string
  label?: string
  needs_vram_mb?: number
  needs_ram_gb?: number
  gguf?: string
  gguf_present?: boolean
  fits?: boolean
  selected?: boolean
}

export interface AitherFamilyModel {
  id: string
  family: string
  tier_label?: string
  posture: string
  gguf?: string
  gguf_present?: boolean
  size_mb?: number
  needs_vram_mb?: number
  needs_ram_gb?: number
  fits?: boolean
  selected?: boolean
  license?: string
  loras_present?: string[]
  specialists?: string[]
  headroom_note?: string
}

export interface AitherSpecialist {
  id: string
  label?: string
  role?: string
  base_posture?: string
  available?: boolean
  verifier_lora_present?: boolean
}

export interface PosturePlan {
  ok?: boolean
  available?: boolean
  recommended?: string
  reason?: string
  current?: string
  hardware?: {
    gpu_vendor?: string
    gpu_name?: string
    vram_total_mb?: number
    vram_free_mb?: number
    ram_total_gb?: number
  }
  gpu_lease_active?: boolean
  candidates?: PostureCandidate[]
  aither_family?: AitherFamilyModel[]
  on_disk_ggufs?: Array<{ name: string; size_mb?: number; kind?: string }>
  on_disk_loras?: string[]
  specialists?: AitherSpecialist[]
  detail?: string
}

export type BrainScope = 'personal' | 'company'

export interface BrainStatus {
  ok?: boolean
  online?: boolean
  url?: string
  counts?: { personal?: number; company?: number }
  workspaces?: string[]
  detail?: string
}

export interface BrainHit {
  id?: string
  memory_id?: string
  title?: string
  text?: string
  snippet?: string
  content?: string
  score?: number
  scope?: BrainScope | string
  workspace_id?: string
  source_app?: string
  visibility?: string
  author_sub?: string
}

export interface BrainSearchResponse {
  ok?: boolean
  online?: boolean
  scopes?: string[]
  results?: BrainHit[]
  error?: string
  detail?: string
}

export interface PromoteResponse {
  ok?: boolean
  status?: string
  promote_token?: string
  expires_in_s?: number
  decision_id?: string
  decision_error?: string
  preview?: Record<string, unknown>
  memory?: Record<string, unknown>
  receipt?: Record<string, unknown>
  error?: string
  detail?: string
}

export interface Deal {
  id: string
  name: string
  account_id?: string
  account_name?: string
  account?: string
  amount?: number
  currency?: string
  stage?: string
  probability?: number
  close_date?: string
  owner?: string
  notes?: string
  source?: string
  updated_at?: string
}

export interface Account {
  id: string
  name: string
  industry?: string
  website?: string
  owner?: string
  deals?: number
}

export interface EnterpriseStatus {
  ok?: boolean
  available?: boolean
  mode?: string
  detail?: string
  zeroauthy?: {
    url?: string
    reachable?: boolean
    healthz_ok?: boolean
    oidc_discovery_ok?: boolean
    healthy?: boolean
    issuer?: string
    error?: string
  }
  salescompel?: { url?: string; reachable?: boolean; healthz_ok?: boolean; healthy?: boolean; error?: string }
  session?: { active?: boolean; sub?: string; email?: string; expires_at?: number | string }
  zeroauthy_session?: { active?: boolean; sub?: string; email?: string; name?: string; issuer?: string; expires_at?: number }
  ledger?: { exists?: boolean; deals?: number; accounts?: number; pipeline_total?: number; won_total?: number }
  provisioned?: { org?: string; exists?: boolean }
}

export interface OidcDiscovery {
  ok?: boolean
  issuer?: string
  authorization_endpoint?: string
  token_endpoint?: string
  jwks_uri?: string
  userinfo_endpoint?: string
  scopes_supported?: string[]
  grant_types_supported?: string[]
  code_challenge_methods_supported?: string[]
  pkce_s256?: boolean
  error?: string
  detail?: string
}

export const DEAL_STAGES: readonly { id: string; label: string; color: string }[] = [
  { id: 'prospecting', label: 'Prospecting', color: '#38BDF8' },
  { id: 'qualification', label: 'Qualified', color: '#38BDF8' },
  { id: 'proposal', label: 'Proposal', color: '#A78BFA' },
  { id: 'negotiation', label: 'Negotiation', color: '#FACC15' },
  { id: 'closed_won', label: 'Won', color: '#38BDF8' },
  { id: 'closed_lost', label: 'Lost', color: '#F43F5E' },
]

export const LOCAL_HOST_REQUIRED =
  'Requires the local desktop host (open UprizeOS from your AitherOS desktop on 127.0.0.1)'

/** True when the page is served by the sovereign local desktop host (`:47940` or native WebKitGTK host). */
export function isPlatformBridgeAvailable(): boolean {
  if (typeof window === 'undefined') return false
  if (typeof (window as { uprizeNative?: { invoke?: unknown } }).uprizeNative?.invoke === 'function') {
    return true
  }
  const port = String(window.location?.port || '')
  return isLoopbackHostname() && port === '47940'
}

let platformCacheEpoch = 0
const platformGetCacheByFetch = new WeakMap<
  typeof fetch,
  { epoch: number; cache: CoalescedAsyncCache<PlatformResult<unknown>> }
>()
const edgeTelemetryCacheByFetch = new WeakMap<
  typeof fetch,
  { epoch: number; cache: CoalescedAsyncCache<TelemetrySummaryResponse> }
>()

function getPlatformGetCache(fx: typeof fetch): CoalescedAsyncCache<PlatformResult<unknown>> {
  const existing = platformGetCacheByFetch.get(fx)
  if (existing && existing.epoch === platformCacheEpoch) {
    return existing.cache
  }
  const cache = new CoalescedAsyncCache<PlatformResult<unknown>>({
    maxEntries: 128,
    defaultTtlMs: 2000,
    offlineBaseCooldownMs: 5000,
    offlineMaxCooldownMs: 45_000,
  })
  platformGetCacheByFetch.set(fx, { epoch: platformCacheEpoch, cache })
  return cache
}

function getEdgeTelemetryCache(fx: typeof fetch): CoalescedAsyncCache<TelemetrySummaryResponse> {
  const existing = edgeTelemetryCacheByFetch.get(fx)
  if (existing && existing.epoch === platformCacheEpoch) {
    return existing.cache
  }
  const cache = new CoalescedAsyncCache<TelemetrySummaryResponse>({
    maxEntries: 8,
    defaultTtlMs: 8000,
    offlineBaseCooldownMs: 8000,
    offlineMaxCooldownMs: 60_000,
  })
  edgeTelemetryCacheByFetch.set(fx, { epoch: platformCacheEpoch, cache })
  return cache
}

/** Clear all in-flight/TTL/offline-backoff caches in platform-bridge (also resets edge telemetry cache). */
export function resetPlatformBridgeCaches(): void {
  platformCacheEpoch++
  resetEdgeTelemetryCache()
}

/** Visibility-aware polling helper for platform surfaces (auto-pauses on hidden tabs, backs off offline). */
export function startPlatformPoller(
  task: () => boolean | void | Promise<boolean | void>,
  opts: VisibilityIntervalOptions,
): VisibilityIntervalHandle {
  return scheduleVisibilityAwareInterval(task, opts)
}

function getBridgeOriginTag(): string {
  if (typeof window === 'undefined') return 'ssr'
  const loc = window.location
  return `${String(loc?.protocol || '')}//${String(loc?.hostname || '')}:${String(loc?.port || '')}`
}

function resolvePlatformGetTtlMs(path: string): number {
  const basePath = path.split('?')[0] || path
  if (
    basePath === '/api/platform-pulse' ||
    basePath.startsWith('/api/beadspace/') ||
    basePath === '/api/agents/graph' ||
    basePath === '/api/a2a/events' ||
    basePath === '/api/a2a/tasks' ||
    basePath === '/api/activity-rings' ||
    basePath.startsWith('/api/research/status/')
  ) {
    return 2500
  }
  if (
    basePath === '/api/backends' ||
    basePath === '/api/posture' ||
    basePath === '/api/extensions' ||
    basePath === '/api/brain/status' ||
    basePath === '/api/enterprise/status' ||
    basePath === '/api/apps/catalog' ||
    basePath === '/api/packs-skills' ||
    basePath === '/api/platform/summary' ||
    basePath === '/api/software-factory' ||
    basePath.startsWith('/api/server/') ||
    basePath.startsWith('/api/workos/') ||
    basePath.startsWith('/api/hydra/ops/') ||
    basePath === '/api/mcp-ui/catalog' ||
    basePath === '/api/a2a/agents' ||
    basePath.startsWith('/api/proton/')
  ) {
    return 4000
  }
  return 1500
}

function mutationInvalidationPrefix(path: string): string {
  const clean = (path.split('?')[0] || path).replace(/\/+$/, '')
  const segs = clean.split('/').filter(Boolean)
  // e.g. /api/enterprise/salescompel/deals/123 -> /api/enterprise/salescompel
  if (segs.length >= 3 && (segs[1] === 'enterprise' || segs[1] === 'hydra' || segs[1] === 'apps')) {
    return `/${segs.slice(0, 3).join('/')}`
  }
  if (segs.length >= 2) {
    return `/${segs.slice(0, 2).join('/')}`
  }
  return clean || '/api'
}

export async function platformFetch<T = Record<string, unknown>>(
  path: string,
  opts: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
    body?: unknown
    timeoutMs?: number
    cacheTtlMs?: number
    bypassCache?: boolean
    dedupe?: boolean
  } = {},
): Promise<PlatformResult<T>> {
  if (!isPlatformBridgeAvailable()) {
    return { ok: false, status: 0, offline: true, data: {} as T, error: LOCAL_HOST_REQUIRED }
  }
  const method = opts.method || (opts.body !== undefined ? 'POST' : 'GET')
  const fx = fetch

  const runRequest = async (): Promise<PlatformResult<T>> => {
    try {
      const res = await fx(path, {
        method,
        headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        cache: 'no-store',
        signal: AbortSignal.timeout(opts.timeoutMs ?? 6000),
      })
      const ctype = (res.headers.get('content-type') || '').toLowerCase()
      if (res.status === 404 && !ctype.includes('application/json')) {
        return { ok: false, status: 404, offline: true, data: {} as T, error: LOCAL_HOST_REQUIRED }
      }
      const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string; detail?: string }
      const ok = res.ok && data?.ok !== false
      return {
        ok,
        status: res.status,
        data,
        error: ok ? undefined : String(data?.detail || data?.error || `HTTP ${res.status}`),
      }
    } catch {
      return { ok: false, status: 0, offline: true, data: {} as T, error: 'Local desktop bridge unreachable' }
    }
  }

  if (method === 'GET' && opts.dedupe !== false) {
    const cache = getPlatformGetCache(fx)
    const originTag = getBridgeOriginTag()
    const forceQuery = /(?:^|[?&])(?:force|probe)=1(?:&|$)/.test(path)
    const ttlMs = opts.cacheTtlMs ?? resolvePlatformGetTtlMs(path)
    const key = `${originTag}|GET|${path}`
    return (await cache.run(key, runRequest as () => Promise<PlatformResult<unknown>>, {
      ttlMs,
      force: Boolean(opts.bypassCache || forceQuery),
      isOffline: (r) => Boolean(r.offline),
      shouldCache: (r) => r.ok && !r.offline,
    })) as PlatformResult<T>
  }

  const result = await runRequest()
  // Invalidate cached GET reads under the mutated API namespace
  const prefix = mutationInvalidationPrefix(path)
  getPlatformGetCache(fx).invalidateWhere((k) => k.includes(`|GET|${prefix}`))
  return result
}

const enc = encodeURIComponent

// ── M1: Extensions / AitherShop / Hardware posture ──
export const listExtensions = (kind: ExtensionKind = 'all', query = '') =>
  platformFetch<ExtensionsResponse>(`/api/extensions?kind=${enc(kind)}&q=${enc(query)}`)

export const runExtensionAction = (kind: Exclude<ExtensionKind, 'all'>, id: string, action: ExtensionAction) =>
  platformFetch<Record<string, unknown>>('/api/extensions/action', { body: { kind, id, action }, timeoutMs: 120000 })

export const getPosturePlan = () => platformFetch<PosturePlan>('/api/posture', { timeoutMs: 12000 })

export const applyPosture = (posture = 'auto', dryRun = false) =>
  platformFetch<Record<string, unknown>>('/api/posture', { body: { posture, dry_run: dryRun }, timeoutMs: 120000 })

// ── M2: Two-Tier Personal ↔ Company Brain ──
export const getBrainStatus = () => platformFetch<BrainStatus>('/api/brain/status', { timeoutMs: 3000 })

export const searchBrain = (query: string, scopes: BrainScope[], workspaceId = '', limit = 20) =>
  platformFetch<BrainSearchResponse>('/api/brain/search', {
    body: { query, scopes, limit, ...(workspaceId ? { workspace_id: workspaceId } : {}) },
  })

/** Step 1: request a promotion preview + single-use token (expects HTTP 428). */
export const requestBrainPromotion = (memoryId: string, requestDecision = false) =>
  platformFetch<PromoteResponse>('/api/brain/promote', {
    body: { memory_id: memoryId, ...(requestDecision ? { request_decision: true } : {}) },
  })

/** Step 2: confirm with the token (or an approved awdesk decision id). */
export const confirmBrainPromotion = (memoryId: string, proof: { promoteToken?: string; decisionId?: string }) =>
  platformFetch<PromoteResponse>('/api/brain/promote', {
    body: proof.decisionId
      ? { memory_id: memoryId, decision_id: proof.decisionId }
      : { memory_id: memoryId, promote_token: proof.promoteToken, confirm: true },
  })

// ── M3: Enterprise (ZeroAuthy + SalesCompel) ──
export const getEnterpriseStatus = () => platformFetch<EnterpriseStatus>('/api/enterprise/status', { timeoutMs: 8000 })

export const discoverOidc = (issuer: string) =>
  platformFetch<OidcDiscovery>(`/api/enterprise/zeroauthy/discovery?issuer=${enc(issuer)}`, { timeoutMs: 8000 })

export const startZeroAuthyPkce = (issuer: string, clientId = 'uprizeos-desktop', open = true) =>
  platformFetch<{ ok?: boolean; authorize_url?: string; opened?: boolean; error?: string; detail?: string }>(
    '/api/enterprise/zeroauthy/pkce/start',
    { body: { issuer, client_id: clientId, open }, timeoutMs: 8000 },
  )

export const getZeroAuthySession = () =>
  platformFetch<{ active?: boolean; sub?: string; email?: string; name?: string; issuer?: string; expires_at?: number }>(
    '/api/enterprise/zeroauthy/session',
  )

export const logoutZeroAuthy = () => platformFetch<{ active?: boolean }>('/api/enterprise/zeroauthy/logout', { body: {} })

export const provisionZeroAuthy = (org = 'acme', dryRun = true) =>
  platformFetch<{ ok?: boolean; org?: string; config_dir?: string; files?: Array<{ path: string; kind?: string; status?: string }>; units?: string[]; next_steps?: string[] }>(
    '/api/enterprise/zeroauthy/provision',
    { body: { org, dry_run: dryRun }, timeoutMs: 30000 },
  )

export const listDeals = (stage = '') =>
  platformFetch<{ ok?: boolean; available?: boolean; mode?: string; deals?: Deal[]; detail?: string }>(
    `/api/enterprise/salescompel/deals${stage ? `?stage=${enc(stage)}` : ''}`,
  )

export const createDeal = (deal: { name: string; amount?: number; stage?: string; account_name?: string; close_date?: string }) =>
  platformFetch<{ ok?: boolean; deal?: Deal; nexus_synced?: boolean }>('/api/enterprise/salescompel/deals', { body: deal })

export const updateDeal = (id: string, patch: Partial<Pick<Deal, 'stage' | 'amount' | 'name' | 'notes' | 'close_date'>>) =>
  platformFetch<{ ok?: boolean; deal?: Deal }>(`/api/enterprise/salescompel/deals/${enc(id)}`, { method: 'PATCH', body: patch })

/** Index a CRM deal (server-side record, team visibility) into the Company Brain. */
export const shareDealToCompanyBrain = (id: string) =>
  platformFetch<{ ok?: boolean; id?: string; upserted?: boolean }>(`/api/enterprise/salescompel/deals/${enc(id)}/share`, { body: {} })

export const listAccounts = () =>
  platformFetch<{ ok?: boolean; available?: boolean; accounts?: Account[] }>('/api/enterprise/salescompel/accounts')

export const importSalesforce = (payload: { csv?: string; json?: string; records?: Record<string, unknown>[] }) =>
  platformFetch<{ ok?: boolean; count?: number; received?: number; mode?: string }>('/api/enterprise/salescompel/import', {
    body: payload,
    timeoutMs: 60000,
  })

export const seedSalesDemo = (org = 'acme') =>
  platformFetch<{ ok?: boolean; count?: number }>('/api/enterprise/salescompel/seed', { body: { org }, timeoutMs: 20000 })

// ── M4B: Unified Local Intelligence (AitherSearch, Deep Research, awm, awgraph, Obscura Browse) ──
export interface WebSearchResult {
  title?: string
  url?: string
  snippet?: string
  score?: number
  provider?: string
  source?: string
  source_kind?: string
  scope?: string
  provenance?: string
}

export const searchWeb = (query: string, limit = 8) =>
  platformFetch<{ ok?: boolean; query?: string; source?: string; results?: WebSearchResult[]; count?: number }>('/api/search/web', {
    body: { query, limit },
    timeoutMs: 20000,
  })

export const searchUnified = (query: string, scopes: BrainScope[] = ['personal', 'company'], include = ['nexus', 'awm', 'awgraph', 'web'], limit = 12) =>
  platformFetch<{
    ok?: boolean
    query?: string
    sources_used?: string[]
    results?: WebSearchResult[]
    count?: number
  }>('/api/search/unified', { body: { query, scopes, include, limit }, timeoutMs: 20000 })

export interface ResearchJob {
  ok?: boolean
  job_id?: string
  id?: string
  status?: 'running' | 'completed' | 'failed' | string
  question?: string
  depth?: string
  report_md?: string
  summary?: string
  citations?: Array<{ title?: string; url?: string; snippet?: string }>
  started_at?: string
  completed_at?: string
  error?: string
}

export const startDeepResearch = (question: string, depth: 'standard' | 'deep' | 'peer' | 'writing' = 'standard') =>
  platformFetch<ResearchJob>('/api/research/start', { body: { question, depth }, timeoutMs: 15000 })

export const getDeepResearchStatus = (jobId: string) =>
  platformFetch<ResearchJob>(`/api/research/status/${enc(jobId)}`, { timeoutMs: 10000 })

export const saveResearchToBrain = (payload: {
  job_id?: string
  title?: string
  report_md?: string
  citations?: Array<{ title?: string; url?: string; snippet?: string }>
  scope: BrainScope
  promote_token?: string
  confirm?: boolean
  decision_id?: string
  request_decision?: boolean
}) => platformFetch<PromoteResponse>('/api/research/save-to-brain', { body: payload, timeoutMs: 12000 })

export const browseUrl = (url: string, screenshot = false) =>
  platformFetch<{ ok?: boolean; url?: string; engine?: string; title?: string; text?: string; links?: Array<{ text?: string; href?: string }>; screenshot_b64?: string }>(
    '/api/browse',
    { body: { url, screenshot }, timeoutMs: 25000 },
  )

export const awmRecall = (query = '', scope = '', limit = 12) =>
  platformFetch<{ ok?: boolean; source?: string; scope?: string; items?: Array<Record<string, unknown>>; count?: number }>('/api/awm/recall', {
    body: { query, ...(scope ? { scope } : {}), limit },
    timeoutMs: 10000,
  })

export const awmRemember = (scope: string, key: string, value: string) =>
  platformFetch<{ ok?: boolean; saved?: boolean }>('/api/awm/remember', { body: { scope, key, value }, timeoutMs: 10000 })

export const queryCodeGraph = (query: string, path = '', k = 10) =>
  platformFetch<{ ok?: boolean; source?: string; query?: string; results?: Array<Record<string, unknown>>; matches?: Array<Record<string, unknown>>; count?: number }>(
    '/api/graph/query',
    { body: { query, ...(path ? { path } : {}), k }, timeoutMs: 12000 },
  )

export const getCodeGraphStats = (path = '') =>
  platformFetch<{ ok?: boolean; source?: string; stats?: Record<string, unknown>; nodes?: number; edges?: number }>(
    `/api/graph/stats${path ? `?path=${enc(path)}` : ''}`,
    { timeoutMs: 8000 },
  )

// ── M4A: Sovereign App Suite (AitherOne, ArtCraft, Obscura, AitherMail) ──
export const createAitherOneProposal = (dealId: string, context?: Record<string, unknown>) =>
  platformFetch<{ ok?: boolean; doc_id?: string; title?: string; url?: string; aitherone_live?: boolean; content_md?: string }>(
    '/api/apps/aitherone/create-proposal',
    { body: { deal_id: dealId, ...(context ? { context } : {}) }, timeoutMs: 15000 },
  )

export const getArtCraftStatus = () =>
  platformFetch<{ ok?: boolean; reachable?: boolean; online?: boolean; url?: string; lease_yielded?: boolean; lease_restored?: boolean; vram_lease?: string }>(
    '/api/apps/artcraft/status',
    { timeoutMs: 6000 },
  )

export const renderArtCraftVisual = (prompt: string, leaseVram = true, dryRun = false) =>
  platformFetch<{ ok?: boolean; reachable?: boolean; url?: string; lease_yielded?: boolean; lease_restored?: boolean; lease_info?: Record<string, unknown>; render_submitted?: boolean; vram_lease?: string }>(
    '/api/apps/artcraft/render',
    { body: { prompt, lease_vram: leaseVram, dry_run: dryRun }, timeoutMs: 30000 },
  )

export const getObscuraStatus = () =>
  platformFetch<{ ok?: boolean; reachable?: boolean; online?: boolean; url?: string; engine?: string; session_active?: boolean }>(
    '/api/apps/obscura/status',
    { timeoutMs: 6000 },
  )

export const runObscuraTask = (url: string, action: 'status' | 'navigate' | 'extract_text' | 'extract_salesforce' = 'extract_salesforce') =>
  platformFetch<{ ok?: boolean; reachable?: boolean; url?: string; action?: string; engine?: string; text?: string; extracted_records?: Record<string, unknown>[]; extracted?: Record<string, unknown>[] }>(
    '/api/apps/obscura/task',
    { body: { url, action }, timeoutMs: 25000 },
  )

export const sendAitherMail = (payload: { to: string; subject: string; body: string; confirm_token?: string; confirm?: boolean; decision_id?: string; request_decision?: boolean }) =>
  platformFetch<{ ok?: boolean; status?: string; confirm_token?: string; decision_id?: string; preview?: Record<string, unknown>; sent?: boolean; receipt?: Record<string, unknown>; error?: string }>(
    '/api/apps/aithermail/send',
    { body: payload, timeoutMs: 12000 },
  )

// ── M5: A2A/1.0 Workforce Delegation · Dynamic MCP-to-UI · Hydra Ops · SkyDive ──
export type A2aTrustTier = 'T0' | 'T1' | 'T2'

export interface A2aHotbarAction {
  key?: string
  id?: string
  label?: string
  actionName?: string
  hint?: string
}

export interface A2aAgentCard {
  id: string
  handle: string
  name: string
  role: string
  category: 'spirit' | 'hydra_head' | 'autopilot' | string
  hydra_head?: string | null
  accent: string
  description: string
  capabilities: string[]
  mcp_tools: string[]
  a2ui_catalogs: string[]
  trust_tier_floor: A2aTrustTier
  suggested_prompts: string[]
  handoff_targets: string[]
  status: 'ready' | 'live' | string
}

export interface A2aAgentsResponse {
  ok?: boolean
  protocol?: string
  a2ui_version?: string
  catalog_id?: string
  org?: string
  agents?: A2aAgentCard[]
  error?: string
}

export interface A2aTaskRecord {
  id: string
  task_id?: string
  agent: string
  agent_name?: string
  prompt: string
  workspace?: string
  org?: string
  status: 'queued' | 'running' | 'completed' | 'failed' | 'approval_required' | string
  parent_task_id?: string | null
  handoff_from?: string | null
  surface_id?: string
  title?: string
  subtitle?: string
  accent?: string
  trust_tier?: A2aTrustTier
  summary?: string
  audit_event_id?: string
  created_at?: string
  updated_at?: string
}

export interface A2aHandoffEdge {
  id?: string
  from_agent: string
  to_agent: string
  parent_task_id: string
  child_task_id?: string
  prompt?: string
  created_at?: string
}

export interface A2aAgUiEventRecord {
  id: string
  type: string
  run_id?: string
  task_id?: string
  agent_id?: string
  surface_id?: string
  trust_tier?: A2aTrustTier
  label: string
  detail?: string
  timestamp?: string | number
}

export interface A2aSpawnWindowSpec {
  title: string
  subtitle?: string
  prompt?: string
  accent?: string
  agentId?: string
  agentName?: string
  a2aTaskId?: string
  surfaceId?: string
  a2uiSource?: string
  a2ui_messages?: Array<Record<string, unknown>>
  hotbar_actions?: A2aHotbarAction[]
  mcpBinding?: { pack: string; tool: string }
  trustTier?: A2aTrustTier
  handoffTargets?: string[]
  receiptId?: string
}

export interface A2aDelegateOptions {
  workspace?: string
  org?: string
  generate_ui?: boolean
  parent_task_id?: string
  handoff_from?: string
  context_envelope?: AitherContextEnvelopeV1 | Record<string, unknown>
  payload?: Record<string, unknown>
}

export interface A2aDelegateResponse {
  ok?: boolean
  task_id?: string
  agent?: string
  task?: A2aTaskRecord
  title?: string
  subtitle?: string
  accent?: string
  a2uiSource?: string
  a2ui_messages?: Array<Record<string, unknown>>
  surfaceId?: string
  hotbar_actions?: A2aHotbarAction[]
  mcp_binding?: { pack: string; tool: string } | null
  handoff_targets?: string[]
  trust_tier?: A2aTrustTier
  handoff_edge?: A2aHandoffEdge
  agui_events?: A2aAgUiEventRecord[]
  bead?: Record<string, unknown>
  audit_event_id?: string
  receipt_id?: string
  error?: string
  detail?: string
}

export interface A2aTaskEventResponse {
  ok?: boolean
  task_id?: string
  action_name?: string
  result?: Record<string, unknown>
  a2uiSource?: string
  a2ui_messages?: Array<Record<string, unknown>>
  surfaceId?: string
  hotbar_actions?: A2aHotbarAction[]
  spawn_window?: A2aSpawnWindowSpec | null
  agui_events?: A2aAgUiEventRecord[]
  audit_event_id?: string
  receipt_id?: string
  approval_required?: boolean
  trust_tier?: A2aTrustTier
  error?: string
  detail?: string
}

export const listA2aAgents = (org = 'acme') =>
  platformFetch<A2aAgentsResponse>(`/api/a2a/agents?org=${enc(org)}`, { timeoutMs: 8000 })

export const delegateA2aTask = (
  agent: string,
  prompt: string,
  workspaceOrOpts: string | A2aDelegateOptions = 'default',
) => {
  const opts: A2aDelegateOptions =
    typeof workspaceOrOpts === 'string'
      ? { workspace: workspaceOrOpts }
      : workspaceOrOpts
  return platformFetch<A2aDelegateResponse>('/api/a2a/delegate', {
    body: {
      agent,
      prompt,
      workspace: opts.workspace || 'default',
      org: opts.org || 'acme',
      generate_ui: opts.generate_ui ?? true,
      ...(opts.parent_task_id ? { parent_task_id: opts.parent_task_id } : {}),
      ...(opts.handoff_from ? { handoff_from: opts.handoff_from } : {}),
      ...(opts.context_envelope ? { context_envelope: opts.context_envelope } : {}),
      ...(opts.payload ? { payload: opts.payload } : {}),
    },
    timeoutMs: 18000,
  })
}

export const handoffA2aTask = (payload: {
  from_agent: string
  to_agent: string
  parent_task_id: string
  prompt: string
  org?: string
  payload?: Record<string, unknown>
  generate_ui?: boolean
}) =>
  platformFetch<A2aDelegateResponse>('/api/a2a/handoff', {
    body: { generate_ui: true, org: 'acme', ...payload },
    timeoutMs: 18000,
  })

export const listA2aTasks = (limit = 30, agent = '') => {
  const qs = new URLSearchParams({ limit: String(limit) })
  if (agent.trim()) qs.set('agent', agent.trim())
  return platformFetch<{ ok?: boolean; tasks?: A2aTaskRecord[]; edges?: A2aHandoffEdge[] }>(
    `/api/a2a/tasks?${qs}`,
    { timeoutMs: 8000 },
  )
}

export const listA2aEvents = (limit = 40) =>
  platformFetch<{ ok?: boolean; events?: A2aAgUiEventRecord[] }>(
    `/api/a2a/events?limit=${limit}`,
    { timeoutMs: 8000 },
  )

export const sendA2aTaskEvent = (
  taskId: string,
  payload: {
    action_name: string
    source_component_id?: string
    context?: Record<string, unknown>
    data_model?: Record<string, unknown>
    org?: string
  },
) =>
  platformFetch<A2aTaskEventResponse>(`/api/a2a/tasks/${enc(taskId)}/event`, {
    body: { org: 'acme', ...payload },
    timeoutMs: 18000,
  })

export interface McpUiSchemaProperty {
  type?: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object' | string
  title?: string
  description?: string
  default?: unknown
  enum?: string[]
  minimum?: number
  maximum?: number
}

export interface McpUiToolSchema {
  type?: string
  properties?: Record<string, McpUiSchemaProperty>
  required?: string[]
}

export interface McpUiToolDef {
  pack: string
  tool: string
  title: string
  description: string
  hydra_head?: string
  trust_tier: A2aTrustTier
  requires_approval?: boolean
  schema: McpUiToolSchema
  agent_id?: string
}

export interface McpUiCatalogResponse {
  ok?: boolean
  org?: string
  tools?: McpUiToolDef[]
  packs?: string[]
  live_servers?: Record<string, { reachable?: boolean; url?: string; status?: string; detail?: string }>
  error?: string
}

export interface McpUiProjection {
  ok?: boolean
  via?: string
  pack?: string
  tool?: string
  surfaceId?: string
  a2uiSource?: string
  a2ui_messages?: Array<Record<string, unknown>>
  hotbar_actions?: A2aHotbarAction[]
  tool_meta?: McpUiToolDef
  error?: string
}

export interface McpUiInvokeRequest {
  pack: string
  tool: string
  arguments: Record<string, unknown>
  org?: string
  confirm_t2?: boolean
  approval_card_id?: string
  dry_run?: boolean
}

export interface McpUiInvokeResponse {
  ok?: boolean
  pack?: string
  tool?: string
  result?: Record<string, unknown>
  trust_tier?: A2aTrustTier
  receipt_id?: string
  audit_event_id?: string
  result_a2uiSource?: string
  result_a2ui_messages?: Array<Record<string, unknown>>
  result_surface_id?: string
  hotbar_actions?: A2aHotbarAction[]
  suggested_handoffs?: Array<{ agent: string; label: string; prompt: string }>
  approval_required?: boolean
  approval_card_id?: string
  error?: string
  detail?: string
}

export const getMcpUiCatalog = (org = 'acme') =>
  platformFetch<McpUiCatalogResponse>(`/api/mcp-ui/catalog?org=${enc(org)}`, { timeoutMs: 8000 })

export const projectMcpUi = (payload: {
  pack?: string
  tool?: string
  tool_name?: string
  prompt?: string
  schema?: Record<string, unknown>
  org?: string
  spawn_os_window?: boolean
  skin?: string
}) =>
  platformFetch<McpUiProjection>('/api/mcp-ui/project', {
    body: {
      skin: 'uprizeos',
      ...payload,
      ...(payload.tool && !payload.tool_name ? { tool_name: payload.tool } : {}),
      ...(payload.tool_name && !payload.tool ? { tool: payload.tool_name } : {}),
    },
    timeoutMs: 12000,
  })

export const invokeMcpUiTool = (payload: McpUiInvokeRequest) =>
  platformFetch<McpUiInvokeResponse>('/api/mcp-ui/invoke', {
    body: { org: 'acme', ...payload },
    timeoutMs: 20000,
  })

// ── Hydra Ops Autopilot (60-Second Morning Brief · T0/T1/T2 · Earned Autonomy · 5 Playbooks) ──
export interface HydraOpsT0Receipt {
  id: string
  receipt_id?: string
  action: string
  hydra_head?: string
  summary: string
  sha256?: string
  reversible?: boolean
  rolled_back?: boolean
  created_at: string
}

export interface HydraOpsT1Card {
  id: string
  title: string
  summary: string
  hydra_head: string
  agent?: string
  action_type?: string
  confidence?: number
  status: 'pending' | 'approved' | 'rejected' | string
  created_at?: string
}

export interface HydraOpsT2DecisionCard {
  id: string
  approval_card_id: string
  title: string
  summary: string
  hydra_head: string
  agent?: string
  risk_reason: string
  playbook_id?: string
  status: 'pending' | 'approved' | 'rejected' | string
  created_at?: string
}

export interface HydraOpsEarnedAutonomy {
  workflow: string
  label: string
  hydra_head?: string
  runs: number
  target_runs: number
  approval_pct: number
  current_tier: A2aTrustTier
  eligible_for_t0?: boolean
}

export interface HydraOpsPlaybookDef {
  id:
    | 'hire_to_onboard'
    | 'terminate_kill_switch'
    | 'deal_to_delivery'
    | 'incident_to_kb'
    | 'cve_to_patch'
    | 'ticket_to_resolution'
    | string
  name: string
  description: string
  trust_tier: A2aTrustTier
  hard_t2?: boolean
  heads: string[]
  steps: string[]
}

export interface HydraOpsBriefResponse {
  ok?: boolean
  org?: string
  mode?: 'live' | 'static_preview' | string
  t0_receipts?: HydraOpsT0Receipt[]
  t1_brief_cards?: HydraOpsT1Card[]
  t2_decision_cards?: HydraOpsT2DecisionCard[]
  earned_autonomy?: HydraOpsEarnedAutonomy[]
  playbooks?: HydraOpsPlaybookDef[]
  sovereign_roles?: SovereignFoundationRole[]
  remote_sync?: { checked?: boolean; reachable?: boolean; url?: string; detail?: string }
  error?: string
}

export interface HydraOpsPlaybookResult {
  ok?: boolean
  org?: string
  playbook_id?: string
  dry_run?: boolean
  applied?: boolean
  trust_tier?: A2aTrustTier
  approval_required?: boolean
  approval_card_id?: string
  receipt_id?: string
  receipt_sha256?: string
  audit_event_id?: string
  steps?: Array<{ head: string; action: string; status: string; detail?: string; record_id?: string }>
  summary?: string
  error?: string
  detail?: string
}

export const getHydraOpsBrief = (org = 'acme', remoteUrl = '') => {
  const qs = new URLSearchParams({ org })
  if (remoteUrl.trim()) qs.set('remote_url', remoteUrl.trim())
  return platformFetch<HydraOpsBriefResponse>(`/api/hydra/ops/brief?${qs}`, { timeoutMs: 10000 })
}

export const approveHydraT1Batch = (payload: { org?: string; card_ids?: string[] } = {}) =>
  platformFetch<{
    ok?: boolean
    approved_count?: number
    approved_ids?: string[]
    receipt_id?: string
    receipt_sha256?: string
    audit_event_id?: string
    error?: string
  }>('/api/hydra/ops/approve-t1', {
    body: { org: 'acme', ...payload },
    timeoutMs: 12000,
  })

export const decideHydraT2Card = (payload: {
  org?: string
  card_id: string
  decision: 'approve' | 'reject'
  approval_card_id?: string
}) =>
  platformFetch<{
    ok?: boolean
    card_id?: string
    decision?: string
    receipt_id?: string
    audit_event_id?: string
    approval_required?: boolean
    error?: string
    detail?: string
  }>('/api/hydra/ops/decide-t2', {
    body: { org: 'acme', ...payload },
    timeoutMs: 12000,
  })

export const runHydraPlaybook = (payload: {
  org?: string
  playbook_id: string
  payload?: Record<string, unknown>
  dry_run?: boolean
  confirm_t2?: boolean
  approval_card_id?: string
}) =>
  platformFetch<HydraOpsPlaybookResult>('/api/hydra/ops/playbook', {
    body: { org: 'acme', dry_run: true, ...payload },
    timeoutMs: 20000,
  })

export const rollbackHydraReceipt = (payload: { org?: string; receipt_id: string }) =>
  platformFetch<{
    ok?: boolean
    rolled_back?: boolean
    receipt_id?: string
    reverted_count?: number
    audit_event_id?: string
    summary?: string
    error?: string
  }>('/api/hydra/ops/rollback', {
    body: { org: 'acme', ...payload },
    timeoutMs: 12000,
  })

export const seedHydraDemo = (org = 'acme') =>
  platformFetch<{
    ok?: boolean
    org?: string
    seeded?: Record<string, number>
    summary?: string
    error?: string
  }>('/api/hydra/ops/seed-demo', {
    body: { org },
    timeoutMs: 15000,
  })

export const getSkyDiveStatus = () =>
  platformFetch<{ ok?: boolean; targets?: string[]; awdive?: Record<string, unknown>; skydive?: { model?: string; obscura_online?: boolean } }>(
    '/api/skydive/status',
    { timeoutMs: 5000 },
  )

export const runSkyDiveTask = (target: 'awdive' | 'skydive', task: string, url = '') =>
  platformFetch<{ ok?: boolean; target?: string; task?: string; status?: string; detail?: string }>('/api/skydive/run', {
    body: { target, task, ...(url ? { url } : {}) },
    timeoutMs: 15000,
  })

// ── M7: Proton Sovereign Suite (Mail, Bridge, Pass SoD, Drive Escrow, VPN, Calendar, Lumo AI) ──
export interface ProtonDoctorCheck {
  name: string
  status: 'ok' | 'warn' | 'fail' | string
  detail: string
}

export interface ProtonSettings {
  mirror_vault?: string
  breakglass_vault?: string
  escrow_dir?: string
  drive_credentials_store?: string
  pat_rotation_days?: number
  rke004_enabled?: boolean
  sk004_enabled?: boolean
  lumo_enabled?: boolean
  lumo_default_model?: string
  lumo_base_url?: string
}

export interface ProtonStatus {
  ok?: boolean
  config?: { path?: string; present?: boolean; errors?: string[] }
  settings?: ProtonSettings
  vault_separation?: { ok?: boolean; mirror_vault?: string; breakglass_vault?: string; detail?: string }
  pass_cli?: { installed?: boolean; version?: string; authenticated?: boolean; email?: string | null; error?: string }
  proton_drive?: { installed?: boolean; version?: string; error?: string }
  credentials_store?: { configured?: string; ready?: boolean; pass_installed?: boolean; pass_version?: string }
  mail?: {
    aithermail_url?: string
    aithermail_up?: boolean
    bridge_imap_up?: boolean
    bridge_smtp_up?: boolean
    proton_mail_bin?: string | null
    awnix_proton_mail_bin?: string | null
  }
  vpn?: { cli_installed?: boolean; interface?: string | null; connected?: boolean }
  calendar?: { web_url?: string; bridge_available?: boolean }
  lumo?: { enabled?: boolean; default_model?: string; base_url?: string }
  packs?: {
    proton_suite?: { installed?: boolean; version?: string; status?: string }
    proton_dev?: { installed?: boolean; version?: string; status?: string }
  }
  doctor?: { ok?: boolean; status?: string; checks?: ProtonDoctorCheck[]; warnings?: string[]; errors?: string[] }
  checked_at?: string
}

export interface ProtonPassVaults {
  ok?: boolean
  authenticated?: boolean
  auth_required?: boolean
  vaults?: Array<{ id?: string; name: string; item_count?: number }>
  excluded_vaults?: string[]
  error?: string
}

export interface ProtonDriveList {
  ok?: boolean
  authenticated?: boolean
  auth_required?: boolean
  path?: string
  entries?: Array<{ name: string; type?: string; size?: number | string }>
  error?: string
}

export interface ProtonMailInbox {
  ok?: boolean
  online?: boolean
  status?: 'ok' | 'offline' | string
  url?: string
  messages?: Array<{ id?: string; subject?: string; from?: string; sender?: string; date?: string; snippet?: string }>
  count?: number
  error?: string
}

export interface ProtonDoctorResult {
  ok?: boolean
  doctor_ok?: boolean
  status?: string
  checks?: ProtonDoctorCheck[]
  warnings?: string[]
  errors?: string[]
  checked_at?: string
}

export const getProtonStatus = () =>
  platformFetch<ProtonStatus>('/api/proton/status', { timeoutMs: 8000 })

export const updateProtonSetting = (key: string, value: string | number | boolean) =>
  platformFetch<{ ok?: boolean; key?: string; value?: unknown; settings?: ProtonSettings; error?: string }>(
    '/api/proton/settings',
    { body: { key, value }, timeoutMs: 8000 },
  )

export const getProtonPassVaults = () =>
  platformFetch<ProtonPassVaults>('/api/proton/pass/vaults', { timeoutMs: 8000 })

export const getProtonDriveList = (path = '') =>
  platformFetch<ProtonDriveList>(
    `/api/proton/drive/list${path ? `?path=${encodeURIComponent(path)}` : ''}`,
    { timeoutMs: 10000 },
  )

export const getProtonMailInbox = (limit = 15, query = '') => {
  const qs = new URLSearchParams({ limit: String(limit) })
  if (query.trim()) qs.set('q', query.trim())
  return platformFetch<ProtonMailInbox>(`/api/proton/mail/inbox?${qs}`, { timeoutMs: 8000 })
}

export const runProtonDoctor = () =>
  platformFetch<ProtonDoctorResult>('/api/proton/doctor', { body: {}, timeoutMs: 12000 })

// ── M8: Seamless Local ↔ Cloud / BYOK Backend Configuration & Switching ──
export type RoutingMode = 'local_only' | 'local_first' | 'hybrid_fusion' | 'cloud_primary'
export type FusionPreset = 'sovereign' | 'balanced' | 'max'

export interface BackendEntry {
  id: string
  label?: string
  name?: string
  kind?: 'local' | 'mesh' | 'cloud' | 'byok' | 'custom' | string
  category?: string
  base_url?: string
  model?: string
  models?: string[]
  discovered_models?: string[]
  reachable?: boolean
  latency_ms?: number | null
  key_configured?: boolean
  secret_key_name?: string
  requires_key?: boolean
  builtin?: boolean
  is_custom?: boolean
  enabled?: boolean
  cost_tier?: string
  description?: string
  active?: boolean
}

export interface TierRoutingPolicy {
  os_tier?: string
  label?: string
  default_lane?: string
  routing_mode?: RoutingMode | string
  max_tier_auto?: number
  allow_cloud_byok?: boolean
  allow_mesh_burst?: boolean
  vram_guard?: string
  privacy_guard?: string
}

export interface LocalVramTelemetry {
  vram_total_mb?: number | null
  vram_used_mb?: number | null
  vram_free_mb?: number | null
  vram_pressure?: boolean
  gpu_leased?: boolean
  local_slots_active?: number
  local_slots_total?: number
  local_vision_ready?: boolean
  local_audio_ready?: boolean
}

export interface TaskRoutingPreviewItem {
  task_class?: string
  tier?: number
  tier_name?: string
  backend_id?: string
  model?: string
  cost_badge?: string
  cloud_egress?: boolean
  fallback_reason?: string
}

export interface ModelRouteDecision {
  ok?: boolean
  task_class?: string
  tier?: number
  tier_name?: string
  backend_id?: string
  model?: string
  base_url?: string
  chat_url?: string
  cost_badge?: string
  cloud_egress?: boolean
  fallback_reason?: string
  latency_budget_ms?: number
  blocked?: boolean
  os_tier?: string
  single_slot_grounder_dedup?: boolean
  fallback_chain?: Array<{ backend_id?: string; model?: string; base_url?: string }>
  error?: string
}

export interface UsageTotals {
  requests?: number
  errors?: number
  tokens_est?: number
  cost_usd?: number
  avg_ms?: number
  microswarm_runs?: number
  worker_offloads?: number
  sovereign_pct?: number
}

export interface UsageLaneEntry {
  requests?: number
  errors?: number
  tokens_est?: number
  cost_usd?: number
  avg_ms?: number
  microswarm_runs?: number
  worker_offloads?: number
  last_model?: string
  last_ts?: string
}

export interface ModelUsageSummary {
  ok?: boolean
  schema?: string
  usage_path?: string
  totals?: UsageTotals
  by_tier?: Record<string, UsageLaneEntry>
  by_lane?: Record<string, UsageLaneEntry>
  updated_at?: string
}

export interface BackendsSnapshot {
  ok?: boolean
  active_backend_id?: string
  active_model?: string
  fallback_backend_id?: string | null
  routing_mode?: RoutingMode | string
  fusion_preset?: FusionPreset | string
  billing_badge?: string
  local_only_enforced?: boolean
  os_tier?: string
  tier_policy?: TierRoutingPolicy
  vram_telemetry?: LocalVramTelemetry
  task_routing_preview?: TaskRoutingPreviewItem[]
  usage_summary?: ModelUsageSummary
  blocked_providers?: string[]
  backends?: BackendEntry[]
  error?: string
}

export interface BackendProbeResult {
  ok?: boolean
  backend_id?: string
  reachable?: boolean
  status_code?: number
  latency_ms?: number | null
  discovered_models?: string[]
  error?: string
}

export const listBackends = (probe = false) =>
  platformFetch<BackendsSnapshot>(`/api/backends${probe ? '?probe=1' : ''}`, { timeoutMs: probe ? 12000 : 6000 })

export const routeModelTask = (payload: {
  task_class: string
  preferred_model?: string
  preferred_provider?: string
  os_tier?: string
  allow_cloud?: boolean
  require_vision?: boolean
  require_audio?: boolean
}) =>
  platformFetch<ModelRouteDecision>('/api/backends/route', {
    body: payload,
    timeoutMs: 6000,
  })

export const switchBackend = (payload: {
  backend_id?: string
  model?: string
  routing_mode?: RoutingMode
  fallback_backend_id?: string
  fusion_preset?: FusionPreset
  dry_run?: boolean
  allow_unconfigured?: boolean
}) =>
  platformFetch<BackendsSnapshot & { dry_run?: boolean }>('/api/backends/switch', {
    body: payload,
    timeoutMs: 8000,
  })

export const configureBackend = (payload: {
  backend_id: string
  base_url?: string
  model?: string
  api_key?: string
  label?: string
  kind?: string
  enabled?: boolean
}) =>
  platformFetch<{ ok?: boolean; backend_id?: string; key_configured?: boolean; secret_key_name?: string; backend?: BackendEntry; error?: string }>(
    '/api/backends/configure',
    { body: payload, timeoutMs: 10000 },
  )

export const probeBackend = (backendId: string) =>
  platformFetch<BackendProbeResult>('/api/backends/probe', {
    body: { backend_id: backendId },
    timeoutMs: 8000,
  })

export const deleteCustomBackend = (backendId: string) =>
  platformFetch<{ ok?: boolean; deleted?: string; error?: string }>('/api/backends/delete', {
    body: { backend_id: backendId },
    timeoutMs: 6000,
  })

const moneyFormatterCache = new Map<string, Intl.NumberFormat>()

export function formatMoney(amount: number | undefined, currency = 'USD'): string {
  const n = Number(amount || 0)
  try {
    let fmt = moneyFormatterCache.get(currency)
    if (!fmt) {
      fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 })
      if (moneyFormatterCache.size >= 16) moneyFormatterCache.clear()
      moneyFormatterCache.set(currency, fmt)
    }
    return fmt.format(n)
  } catch {
    return `$${Math.round(n).toLocaleString()}`
  }
}

export function hitText(hit: BrainHit): string {
  return String(hit.snippet || hit.text || hit.content || '').trim()
}

// ── M9: Enterprise Identity & SSO (AitherIdentity + Sovereign aw* Bricks ↔ FAIRIES Server OS) ──
export type WorkOsPortalIntent =
  | 'sso'
  | 'dsync'
  | 'audit_logs'
  | 'log_streams'
  | 'domain_verification'
  | 'certificate_renewal'

export type WorkOsLiveMode = 'fairies_live' | 'local_bricks' | 'static_preview'

export interface WorkOsBrickStatus {
  name?: string
  available?: boolean
  installed?: boolean
  path?: string | null
  version?: string | null
  healthy?: boolean
  initialized?: boolean
  store_initialized?: boolean
  store_path?: string
  store_exists?: boolean
  log_path?: string
  log_exists?: boolean
  policy_path?: string
  policy_exists?: boolean
  key_path?: string
  key_exists?: boolean
  bundles_dir?: string
  bundles_exists?: boolean
  permits_dir?: string
  permits_exists?: boolean
  detail?: string
}

export interface WorkOsStatusResponse {
  ok?: boolean
  mode?: string
  server_url?: string | null
  fairies_reachable?: boolean
  fairies_server?: {
    reachable?: boolean
    url?: string
    identity_reachable?: boolean
    secrets_reachable?: boolean
    status?: string
    error?: string
    identity?: {
      url?: string
      reachable?: boolean
      live?: boolean
      http_status?: number | null
      tls_verified?: boolean
      error?: string
      status?: Record<string, unknown>
    }
    secrets?: {
      url?: string
      reachable?: boolean
      live?: boolean
      http_status?: number | null
      tls_verified?: boolean
      error?: string
      health?: Record<string, unknown>
    }
  }
  server?: {
    reachable?: boolean
    url?: string
    status?: Record<string, unknown>
    error?: string
  }
  bricks?: Record<string, WorkOsBrickStatus>
  bricks_ready?: number
  bricks_total?: number
  bricks_initialized?: number | string[] | Record<string, boolean>
  enrolled?: boolean
  enrollment?: {
    enrolled?: boolean
    tenant_id?: string
    org_name?: string
    org_pubkey?: string | null
    workstation_pubkey?: string | null
    enrolled_device_id?: string | null
    enrolled_at?: string | null
    mode?: string
  }
  summary?: Record<string, number>
  counts?: {
    connections?: number
    sso_connections?: number
    domains?: number
    verified_domains?: number
    directories?: number
    principals?: number
    warrants?: number
    log_streams?: number
    secrets?: number
    bundles?: number
  }
  log_streams?: WorkOsLogStream[]
  permits?: WorkOsPermitGrant[]
  checked_at?: string
  error?: string
  detail?: string
}

export interface WorkOsDomain {
  id?: string
  domain_id?: string
  tenant_id?: string
  domain: string
  status?: 'verified' | 'pending' | 'failed' | string
  verified?: boolean
  txt_host?: string
  txt_value?: string
  txt_record?: string
  verification_token?: string
  token?: string
  verified_at?: string | null
  created_at?: string | null
}

export interface WorkOsSsoConnection {
  id?: string
  connection_id?: string
  tenant_id?: string
  name: string
  protocol?: 'saml' | 'oidc' | string
  connection_type?: string
  state?: 'active' | 'inactive' | 'draft' | string
  issuer?: string
  metadata_url?: string
  sso_url?: string
  client_id?: string
  domains?: string[]
  created_at?: string
}

export interface WorkOsPortalLinkResponse {
  ok?: boolean
  link?: string
  url?: string
  token?: string
  intent?: WorkOsPortalIntent | string
  tenant_id?: string
  expires_at?: string | number
  ttl_seconds?: number
  error?: string
  detail?: string
}

export interface WorkOsIamPrincipal {
  id?: string
  principal_id?: string
  name?: string
  display_name?: string
  email?: string
  role?: string
  roles?: string[]
  groups?: string[]
  status?: 'active' | 'revoked' | 'inactive' | string
  active?: boolean
  source?: string
  created_at?: string
  updated_at?: string
}

export interface WorkOsRbacExplainResponse {
  ok?: boolean
  allowed?: boolean
  decision?: 'allow' | 'deny' | string
  subject?: string
  action?: string
  resource?: string
  reason?: string
  matched_policy?: string
  matched_rule?: string
  source?: string
  permits?: WorkOsPermitGrant[]
  trace?: Array<Record<string, unknown>>
  error?: string
  detail?: string
}

export interface WorkOsFgaWarrant {
  id?: string
  warrant_id?: string
  tenant_id?: string
  object?: string
  resource_type?: string
  object_type?: string
  resource_id?: string
  object_id?: string
  relation: string
  subject_type?: string
  subject_id?: string
  subject?: string
  created_at?: string
}

export interface WorkOsPermitGrant {
  id?: string
  permit_id?: string
  subject?: string
  action?: string
  resource?: string
  scope?: string
  status?: string
  expires_at?: string
}

export interface WorkOsAuditEntry {
  seq?: number
  id?: string
  timestamp?: string
  ts?: string
  actor?: string
  subject?: string
  action?: string
  event?: string
  target?: string
  resource?: string
  outcome?: string
  status?: string
  hash?: string
  prev_hash?: string
  format?: string
  detail?: string
  metadata?: Record<string, unknown>
}

export interface WorkOsAuditVerifyResponse {
  ok?: boolean
  verified?: boolean
  valid?: boolean
  status?: 'verified' | 'tampered' | 'missing' | 'empty' | string
  entries?: number
  count?: number
  head_hash?: string
  detail?: string
  error?: string
}

export interface WorkOsLogStream {
  id?: string
  name?: string
  destination?: string
  type?: string
  format?: 'ocsf' | 'cef' | string
  endpoint?: string
  status?: string
  enabled?: boolean
}

export interface WorkOsTrustStatusResponse {
  ok?: boolean
  org_pubkey?: string | null
  org_key_exists?: boolean
  awseal_available?: boolean
  awshare_available?: boolean
  policy_seal?: { verified?: boolean; status?: string; detail?: string } | null
  bundles_count?: number
  awseal?: {
    available?: boolean
    verified?: boolean
    public_key?: string
    key_id?: string
    algorithm?: string
    last_verified?: string
    detail?: string
  }
  awshare?: {
    available?: boolean
    bundles?: Array<{
      id?: string
      name?: string
      path?: string
      digest?: string
      sha256?: string
      signed?: boolean
      created_at?: string
      size_bytes?: number
    }>
    detail?: string
  }
  bundles?: Array<{
    id?: string
    name?: string
    path?: string
    digest?: string
    sha256?: string
    signed?: boolean
    created_at?: string
    size_bytes?: number
  }>
  error?: string
  detail?: string
}

export interface WorkOsSealVerifyResponse {
  ok?: boolean
  verified?: boolean
  valid?: boolean
  path?: string
  algorithm?: string
  signer?: string
  key_id?: string
  digest?: string
  detail?: string
  output?: string
  error?: string
}

export interface WorkOsSecretMetadata {
  name?: string
  key?: string
  id?: string
  scope?: string
  namespace?: string
  version?: string | number
  rotated_at?: string | null
  updated_at?: string | null
  expires_at?: string | null
  rotation_status?: 'healthy' | 'due' | 'overdue' | 'unknown' | string
  status?: string
  backend?: string
}

export const getWorkOsStatus = (tenantId = '') =>
  platformFetch<WorkOsStatusResponse>(
    `/api/workos/status${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const listWorkOsDomains = (tenantId = '') =>
  platformFetch<{ ok?: boolean; domains?: WorkOsDomain[]; items?: WorkOsDomain[]; source?: string }>(
    `/api/workos/domains${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const createWorkOsDomain = (payload: { tenant_id?: string; domain: string }) =>
  platformFetch<{ ok?: boolean; domain?: WorkOsDomain; item?: WorkOsDomain; error?: string }>(
    '/api/workos/domains',
    { body: payload, timeoutMs: 8000 },
  )

export const verifyWorkOsDomain = (payload: { tenant_id?: string; domain_id?: string; domain?: string }) =>
  platformFetch<{ ok?: boolean; verified?: boolean; status?: string; domain?: WorkOsDomain; detail?: string; error?: string }>(
    '/api/workos/domains/verify',
    { body: payload, timeoutMs: 10000 },
  )

export const generateWorkOsPortalLink = (payload: {
  tenant_id?: string
  intent: WorkOsPortalIntent
  return_url?: string
  ttl_seconds?: number
}) =>
  platformFetch<WorkOsPortalLinkResponse>('/api/workos/portal/link', {
    body: payload,
    timeoutMs: 8000,
  })

export const listWorkOsSsoConnections = (tenantId = '') =>
  platformFetch<{ ok?: boolean; connections?: WorkOsSsoConnection[]; items?: WorkOsSsoConnection[]; source?: string }>(
    `/api/workos/sso/connections${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const createWorkOsSsoConnection = (payload: {
  tenant_id?: string
  name: string
  protocol: 'saml' | 'oidc'
  issuer?: string
  metadata_url?: string
  client_id?: string
  domains?: string[]
}) =>
  platformFetch<{ ok?: boolean; connection?: WorkOsSsoConnection; item?: WorkOsSsoConnection; error?: string }>(
    '/api/workos/sso/connections',
    { body: payload, timeoutMs: 8000 },
  )

export const listWorkOsIamPrincipals = () =>
  platformFetch<{
    ok?: boolean
    principals?: WorkOsIamPrincipal[]
    items?: WorkOsIamPrincipal[]
    directories?: Array<Record<string, unknown>>
    synced_users?: Array<Record<string, unknown>>
    synced_groups?: Array<Record<string, unknown>>
    source?: string
  }>('/api/workos/iam/principals', { timeoutMs: 8000 })

export const mutateWorkOsIamPrincipal = (payload: {
  action?: 'add' | 'create' | 'revoke' | 'deactivate' | 'issue'
  id?: string
  principal_id?: string
  name?: string
  email?: string
  role?: string
  groups?: string[]
}) =>
  platformFetch<{ ok?: boolean; principal?: WorkOsIamPrincipal; detail?: string; error?: string }>(
    '/api/workos/iam/principals',
    { body: payload, timeoutMs: 10000 },
  )

export const syncWorkOsIam = (payload: { tenant_id?: string; directory_id?: string } = {}) =>
  platformFetch<{
    ok?: boolean
    synced?: number
    added?: number
    created?: number
    updated?: number
    deactivated?: number
    unchanged?: number
    total_users?: number
    total_groups?: number
    detail?: string
    error?: string
  }>(
    '/api/workos/iam/sync',
    { body: payload, timeoutMs: 15000 },
  )

export const explainWorkOsRbac = (payload: { subject: string; action: string; resource: string; tenant_id?: string }) =>
  platformFetch<WorkOsRbacExplainResponse>('/api/workos/rbac/explain', {
    body: payload,
    timeoutMs: 8000,
  })

export const listWorkOsFgaWarrants = (tenantId = '') =>
  platformFetch<{
    ok?: boolean
    warrants?: WorkOsFgaWarrant[]
    items?: WorkOsFgaWarrant[]
    permits?: WorkOsPermitGrant[]
    source?: string
  }>(`/api/workos/fga/warrants${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`, { timeoutMs: 8000 })

export const createWorkOsFgaWarrant = (payload: {
  tenant_id?: string
  resource_type: string
  resource_id: string
  relation: string
  subject_type?: string
  subject_id: string
}) =>
  platformFetch<{ ok?: boolean; warrant?: WorkOsFgaWarrant; item?: WorkOsFgaWarrant; error?: string }>(
    '/api/workos/fga/warrants',
    { body: payload, timeoutMs: 8000 },
  )

export const getWorkOsAuditTail = (limit = 50, query = '') => {
  const qs = new URLSearchParams({ limit: String(limit) })
  if (query.trim()) qs.set('q', query.trim())
  return platformFetch<{
    ok?: boolean
    entries?: WorkOsAuditEntry[]
    events?: WorkOsAuditEntry[]
    items?: WorkOsAuditEntry[]
    log_streams?: WorkOsLogStream[]
    source?: string
  }>(`/api/workos/audit/tail?${qs}`, { timeoutMs: 8000 })
}

export const verifyWorkOsAudit = () =>
  platformFetch<WorkOsAuditVerifyResponse>('/api/workos/audit/verify', { timeoutMs: 10000 })

export const appendWorkOsAudit = (payload: {
  action: string
  actor?: string
  target?: string
  outcome?: string
  metadata?: Record<string, unknown>
}) =>
  platformFetch<{ ok?: boolean; entry?: WorkOsAuditEntry; detail?: string; error?: string }>(
    '/api/workos/audit/append',
    { body: payload, timeoutMs: 8000 },
  )

export const getWorkOsTrustStatus = () =>
  platformFetch<WorkOsTrustStatusResponse>('/api/workos/trust/status', { timeoutMs: 8000 })

export const verifyWorkOsSeal = (payload: { path: string }) =>
  platformFetch<WorkOsSealVerifyResponse>('/api/workos/trust/verify-seal', {
    body: payload,
    timeoutMs: 12000,
  })

export const getWorkOsSecretsMetadata = () =>
  platformFetch<{
    ok?: boolean
    secrets?: WorkOsSecretMetadata[]
    items?: WorkOsSecretMetadata[]
    metadata?: WorkOsSecretMetadata[]
    source?: string
    detail?: string
  }>('/api/workos/secrets/metadata', { timeoutMs: 8000 })

// ── M9.1: Workstation Enrollment (P0-3), AuthKit (P1-1), and Radar (P1-2) ──
export interface WorkOsEnrollStep {
  brick?: string
  step?: string
  name?: string
  status?: string
  ok?: boolean
  available?: boolean
  detail?: string
}

export interface WorkOsEnrollResponse {
  ok?: boolean
  mode?: string
  enrolled?: boolean
  tenant_id?: string
  org_name?: string
  org_pubkey?: string | null
  workstation_pubkey?: string | null
  signature_alg?: string | null
  enrolled_device_id?: string | null
  enrolled_at?: string | null
  bricks_initialized?: number | string[] | Record<string, boolean>
  bricks_initialized_count?: number
  bricks_ready?: number
  bricks_total?: number
  steps?: WorkOsEnrollStep[] | Record<string, unknown>
  posture?: WorkOsStatusResponse
  detail?: string
  error?: string
}

export interface WorkOsAuthKitMfaPolicy {
  role: string
  required: boolean
  policy?: string
  methods?: string[]
  grace_period_days?: number
  enforced?: boolean
  updated_at?: string | null
}

export interface WorkOsAuthKitStatusResponse {
  ok?: boolean
  mode?: string
  tenant_id?: string
  source?: string
  webauthn?: {
    enabled?: boolean
    supported?: boolean
    available?: boolean
    has_credentials?: boolean
    rp_id?: string
    rp_name?: string
    origin?: string
    passkeys_count?: number
    credentials_count?: number
    credentials?: Array<{ id?: string; name?: string; label?: string; created_at?: string; last_used_at?: string }>
    detail?: string
  }
  passkeys?: {
    enabled?: boolean
    count?: number
    registered?: number
  }
  passkeys_enabled?: boolean
  passkeys_count?: number
  mfa_policies?: WorkOsAuthKitMfaPolicy[] | Record<string, { required?: boolean; methods?: string[] }>
  policies?: WorkOsAuthKitMfaPolicy[] | Record<string, { required?: boolean; methods?: string[] }>
  sessions_count?: number
  active_sessions?: number
  invites_count?: number
  pending_invites?: number
  checked_at?: string
  detail?: string
  error?: string
}

export interface WorkOsAuthKitSession {
  id?: string
  session_id?: string
  user_id?: string
  subject?: string
  actor?: string
  email?: string
  device?: string
  user_agent?: string
  ip_address?: string
  ip?: string
  mfa_verified?: boolean
  auth_method?: string
  is_current?: boolean
  source?: string
  status?: 'active' | 'revoked' | 'expired' | string
  active?: boolean
  revoked?: boolean
  created_at?: string
  last_active?: string
  last_seen_at?: string
  expires_at?: string
}

export interface WorkOsAuthKitInvite {
  id?: string
  invite_id?: string
  tenant_id?: string
  email: string
  role?: string
  roles?: string[]
  status?: 'pending' | 'accepted' | 'expired' | 'revoked' | string
  note?: string
  consumable?: boolean
  invited_by?: string
  created_at?: string
  expires_at?: string
}

export type WorkOsRadarBlocklistType = 'ip' | 'domain' | 'email' | 'user_agent'

export interface WorkOsRadarPolicy {
  tenant_id?: string
  brute_force_max_attempts?: number
  brute_force_window_s?: number
  impossible_travel_enabled?: boolean
  bot_protection_enabled?: boolean
  block_disposable_email?: boolean
  updated_at?: string | null
}

export interface WorkOsAwwallStatus {
  available?: boolean
  installed?: boolean
  active?: boolean
  enabled?: boolean
  path?: string | null
  default_action?: string
  allow_rules?: number
  deny_rules?: number
  hosts_sinkhole_active?: boolean
  systemd_active?: boolean
  mode?: string
  detail?: string
}

export interface WorkOsRadarPolicyResponse {
  ok?: boolean
  mode?: string
  source?: string
  policy?: WorkOsRadarPolicy
  brute_force_max_attempts?: number
  brute_force_window_s?: number
  impossible_travel_enabled?: boolean
  bot_protection_enabled?: boolean
  block_disposable_email?: boolean
  awwall?: WorkOsAwwallStatus
  awwall_available?: boolean
  detail?: string
  error?: string
}

export interface WorkOsRadarEvent {
  id?: string
  event_id?: string
  timestamp?: string
  created_at?: string
  ts?: string
  event_type?: string
  category?: string
  type?: string
  action?: string
  verdict?: string
  risk_score?: number
  severity?: 'low' | 'medium' | 'high' | 'critical' | string
  actor?: string
  email?: string
  domain?: string
  ip_address?: string
  ip?: string
  user_agent?: string
  target?: string
  reason?: string
  detail?: string
}

export interface WorkOsRadarBlocklistEntry {
  id?: string
  entry_id?: string
  entry_type?: WorkOsRadarBlocklistType | string
  type?: WorkOsRadarBlocklistType | string
  value: string
  reason?: string
  created_at?: string
  created_by?: string
  source?: string
}

export const enrollWorkOsWorkstation = (payload: { tenant_id?: string; org_name?: string } = {}) =>
  platformFetch<WorkOsEnrollResponse>('/api/workos/enroll', {
    body: payload,
    timeoutMs: 20000,
  })

export const getWorkOsAuthKitStatus = (tenantId = '') =>
  platformFetch<WorkOsAuthKitStatusResponse>(
    `/api/workos/authkit/status${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const listWorkOsAuthKitSessions = (tenantId = '') =>
  platformFetch<{
    ok?: boolean
    mode?: string
    source?: string
    sessions?: WorkOsAuthKitSession[]
    items?: WorkOsAuthKitSession[]
    count?: number
    error?: string
  }>(
    `/api/workos/authkit/sessions${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const revokeWorkOsAuthKitSession = (payload: { session_id: string; tenant_id?: string }) =>
  platformFetch<{ ok?: boolean; mode?: string; tenant_id?: string; revoked?: boolean; revoked_count?: number; session_id?: string; detail?: string; error?: string }>(
    '/api/workos/authkit/sessions/revoke',
    { body: payload, timeoutMs: 8000 },
  )

export const listWorkOsAuthKitInvites = (tenantId = '') =>
  platformFetch<{
    ok?: boolean
    mode?: string
    tenant_id?: string
    source?: string
    invites?: WorkOsAuthKitInvite[]
    items?: WorkOsAuthKitInvite[]
    count?: number
    error?: string
  }>(
    `/api/workos/authkit/invites${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const createWorkOsAuthKitInvite = (payload: {
  email: string
  role: string
  tenant_id?: string
  expires_hours?: number
  note?: string
}) =>
  platformFetch<{ ok?: boolean; mode?: string; tenant_id?: string; invite?: WorkOsAuthKitInvite; item?: WorkOsAuthKitInvite; detail?: string; error?: string }>(
    '/api/workos/authkit/invites',
    { body: payload, timeoutMs: 8000 },
  )

export const revokeWorkOsAuthKitInvite = (payload: { invite_id: string; tenant_id?: string }) =>
  platformFetch<{ ok?: boolean; mode?: string; tenant_id?: string; revoked?: boolean; invite?: WorkOsAuthKitInvite; detail?: string; error?: string }>(
    '/api/workos/authkit/invites',
    { body: { action: 'revoke', ...payload }, timeoutMs: 8000 },
  )

export const getWorkOsAuthKitMfaPolicy = (tenantId = '') =>
  platformFetch<{
    ok?: boolean
    mode?: string
    source?: string
    policies?: WorkOsAuthKitMfaPolicy[] | Record<string, { required?: boolean; methods?: string[] }>
    mfa_policies?: WorkOsAuthKitMfaPolicy[] | Record<string, { required?: boolean; methods?: string[] }>
    items?: WorkOsAuthKitMfaPolicy[]
    error?: string
  }>(
    `/api/workos/authkit/mfa-policy${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const updateWorkOsAuthKitMfaPolicy = (payload: {
  role: string
  required: boolean
  methods?: string[]
  tenant_id?: string
}) =>
  platformFetch<{
    ok?: boolean
    policy?: WorkOsAuthKitMfaPolicy
    policies?: WorkOsAuthKitMfaPolicy[] | Record<string, { required?: boolean; methods?: string[] }>
    detail?: string
    error?: string
  }>('/api/workos/authkit/mfa-policy', { body: payload, timeoutMs: 8000 })

export const getWorkOsRadarPolicy = (tenantId = '') =>
  platformFetch<WorkOsRadarPolicyResponse>(
    `/api/workos/radar/policy${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const updateWorkOsRadarPolicy = (payload: WorkOsRadarPolicy & { tenant_id?: string }) =>
  platformFetch<WorkOsRadarPolicyResponse>('/api/workos/radar/policy', {
    body: payload,
    timeoutMs: 8000,
  })

export const listWorkOsRadarEvents = (limit = 50, tenantId = '') => {
  const qs = new URLSearchParams({ limit: String(limit) })
  if (tenantId.trim()) qs.set('tenant_id', tenantId.trim())
  return platformFetch<{
    ok?: boolean
    mode?: string
    source?: string
    events?: WorkOsRadarEvent[]
    items?: WorkOsRadarEvent[]
    count?: number
    error?: string
  }>(`/api/workos/radar/events?${qs}`, { timeoutMs: 8000 })
}

export const listWorkOsRadarBlocklist = (tenantId = '') =>
  platformFetch<{
    ok?: boolean
    mode?: string
    source?: string
    entries?: WorkOsRadarBlocklistEntry[]
    blocklist?: WorkOsRadarBlocklistEntry[]
    items?: WorkOsRadarBlocklistEntry[]
    count?: number
    error?: string
  }>(
    `/api/workos/radar/blocklist${tenantId ? `?tenant_id=${enc(tenantId)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const addWorkOsRadarBlocklistEntry = (payload: {
  entry_type: WorkOsRadarBlocklistType
  value: string
  reason?: string
  tenant_id?: string
}) =>
  platformFetch<{
    ok?: boolean
    entry?: WorkOsRadarBlocklistEntry
    item?: WorkOsRadarBlocklistEntry
    detail?: string
    error?: string
  }>('/api/workos/radar/blocklist', {
    body: payload,
    timeoutMs: 8000,
  })

export const removeWorkOsRadarBlocklistEntry = (payload: {
  id?: string
  entry_id?: string
  entry_type?: WorkOsRadarBlocklistType | string
  value?: string
  tenant_id?: string
}) =>
  platformFetch<{ ok?: boolean; removed?: boolean; deleted?: boolean; detail?: string; error?: string }>(
    '/api/workos/radar/blocklist',
    {
      body: { action: 'remove', ...payload },
      timeoutMs: 8000,
    },
  )

// ── F8.1–F8.3: Quotas, Cloudflare Edge Workers & Microagent Swarms ──

export async function getQuotaUsage(opts?: { force?: boolean }): Promise<UnifiedQuotaSnapshot> {
  const local = getUnifiedQuotaSnapshot()
  if (isPlatformBridgeAvailable()) {
    const r = await platformFetch<BackendsSnapshot>('/api/backends', {
      timeoutMs: 3000,
      cacheTtlMs: 3000,
      bypassCache: opts?.force,
    })
    if (r.ok && r.data?.usage_summary?.totals) {
      const t = r.data.usage_summary.totals
      return {
        ...local,
        ok: true,
        source: 'fusion',
        sovereign_only: Boolean(r.data.local_only_enforced) || (t.cost_usd ?? 0) === 0,
        sovereign_pct: t.sovereign_pct ?? local.sovereign_pct,
        local: {
          ...local.local,
          requests: Math.max(local.local.requests, t.requests ?? 0),
          tokens_est: Math.max(local.local.tokens_est, t.tokens_est ?? 0),
          avg_ms: t.avg_ms || local.local.avg_ms,
        },
        cloud: {
          ...local.cloud,
          used_usd: Math.max(local.cloud.used_usd, t.cost_usd ?? 0),
        },
        swarms: {
          ...local.swarms,
          microswarm_runs: Math.max(local.swarms.microswarm_runs, t.microswarm_runs ?? 0),
          worker_offloads: Math.max(local.swarms.worker_offloads, t.worker_offloads ?? 0),
        },
        updated_at: r.data.usage_summary.updated_at || new Date().toISOString(),
      }
    }
  }
  return local
}

export async function checkQuotaBudget(estimatedUsd = 0): Promise<{
  allowed: boolean
  snapshot: UnifiedQuotaSnapshot
  reason?: string
}> {
  const snapshot = await getQuotaUsage()
  if (snapshot.local.rate_remaining <= 0) {
    return { allowed: false, snapshot, reason: 'Local rate window exhausted' }
  }
  if (
    estimatedUsd > 0 &&
    snapshot.cloud.limit_usd !== null &&
    snapshot.cloud.used_usd + estimatedUsd > snapshot.cloud.limit_usd
  ) {
    return { allowed: false, snapshot, reason: 'Cloud USD quota limit reached' }
  }
  return { allowed: true, snapshot }
}

function isStaticExportBuild(): boolean {
  if (process.env.NEXT_PUBLIC_IS_STATIC_EXPORT === 'true') return true
  if (typeof window === 'undefined') return false
  const h = window.location.hostname.toLowerCase()
  return (
    h === 'aitherium.com' ||
    h === 'www.aitherium.com' ||
    h === 'uprize.aitherium.com' ||
    h.endsWith('.github.io') ||
    window.location.protocol === 'file:'
  )
}

export async function getEdgeWorkerTelemetry(opts?: {
  force?: boolean
  ttlMs?: number
}): Promise<TelemetrySummaryResponse> {
  const fx = fetch
  const cache = getEdgeTelemetryCache(fx)
  const staticMode = isStaticExportBuild()
  const key = `${getBridgeOriginTag()}|edge-telemetry|${staticMode ? 'static' : 'live'}`
  return cache.run(
    key,
    async () => {
      if (!staticMode) {
        try {
          const res = await fx('/api/uprize/telemetry', {
            method: 'GET',
            cache: 'no-store',
            signal: AbortSignal.timeout(4000),
          })
          const ctype = res.headers.get('content-type') || ''
          if (res.ok && ctype.includes('application/json')) {
            return (await res.json()) as TelemetrySummaryResponse
          }
        } catch {
          /* fall back to direct CORS-safe probe */
        }
      }
      return collectEdgeTelemetry({ fetchImpl: fx, force: opts?.force, ttlMs: opts?.ttlMs })
    },
    {
      force: opts?.force,
      ttlMs: opts?.ttlMs ?? 8000,
      isOffline: (tel) =>
        Array.isArray(tel.edge_workers) &&
        tel.edge_workers.length > 0 &&
        tel.edge_workers.every((w) => !w.online) &&
        !tel.quota?.available,
    },
  )
}

export async function dispatchSwarmTriage(payload: {
  target: SwarmEngineTarget
  items: EdgeTriageRequest['items']
  prompt?: string
  contextEnvelope?: AitherContextEnvelopeV1
}): Promise<EdgeTriageResult> {
  if (!isStaticExportBuild()) {
    try {
      const res = await fetch('/api/uprize/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      })
      const ctype = res.headers.get('content-type') || ''
      if (ctype.includes('application/json')) {
        const doc = (await res.json()) as EdgeTriageResult
        if (doc.ok) {
          recordSwarmTelemetry({
            kind: payload.target === 'swarm100k' || payload.target === 'swarm10k' ? 'edge_worker' : 'microswarm',
            receiptSha256: doc.batch_merkle_sha256 || doc.wasm_sha256,
            cfColo: doc.cf_colo,
          })
        }
        return doc
      }
    } catch {
      /* fall through to direct CORS-capable worker or clean error */
    }
  }
  return runEdgeTriage(payload)
}

// ═══════════════════════════════════════════════════════════════════════════
// OCCUPYSAAS 6-APP BUSINESS SUITE & MULTI-ENGINE DEPLOY (awrun / Comet / AitherZero)
// ═══════════════════════════════════════════════════════════════════════════

export type OccupySaasAppId =
  | 'zeroauthy'
  | 'salescompel'
  | 'gidora'
  | 'signxline'
  | 'sophidora'
  | 'servidora'
  | 'serenehr'
  | 'whisperwell'
  | 'greetwell'
  | 'datawell'

export type OccupySaasDeployEngine = 'auto' | 'quadlet' | 'aitherzero' | 'awrun' | 'aithercomet'

export interface OccupySaasAppStatus {
  id: OccupySaasAppId
  name: string
  replaces: string
  category: string
  license: string
  repo: string
  image: string
  release: string
  accent: string
  summary: string
  integrations: string[]
  url: string
  default_url: string
  host_port: number
  unit_name: string
  unit_state: string
  quadlet_staged: boolean
  env_staged: boolean
  reachable: boolean
  healthy: boolean
  http_status?: number | null
  mode: string
  mesh_routed?: boolean
}

export interface OccupySaasBundle {
  id: string
  name: string
  description: string
  apps: OccupySaasAppId[]
}

export interface OccupySaasStatusResponse {
  ok?: boolean
  org?: string
  suite_version?: string
  apps?: OccupySaasAppStatus[]
  bundles?: OccupySaasBundle[]
  summary?: {
    total_apps: number
    live_apps: number
    staged_apps: number
    ledger_counts: {
      gidora_issues: number
      signxline_envelopes: number
      sophidora_pages: number
      servidora_incidents: number
      serenehr_employees?: number
      serenehr_pto?: number
      whisperwell_streams?: number
      whisperwell_messages?: number
      greetwell_conversations?: number
      datawell_monitors?: number
      datawell_events?: number
      deploy_runs: number
    }
  }
  engines?: {
    awrun?: { available: boolean; bin?: string | null; queued: number; items?: Array<Record<string, unknown>> }
    aithercomet?: { reachable: boolean; url?: string; http_status?: number }
    aitherzero?: { available: boolean; pwsh?: string | null; script?: string | null; playbook?: string | null }
    podman_quadlet?: { available: boolean; podman?: string | null; quadlet_dir?: string }
  }
  business_integrations?: {
    oidc_sso?: { enabled: boolean; issuer: string; live: boolean; wired_apps: string[] }
    strata_s3?: { enabled: boolean; url: string; live: boolean; wired_apps: string[] }
    aithermail_smtp?: { enabled: boolean; addr: string; live: boolean; wired_apps: string[] }
    company_brain_nexus?: { enabled: boolean; url: string; live: boolean; wired_apps: string[] }
    cross_app_workflows?: {
      enabled: boolean
      links: Array<{ id: string; from: string; to: string; label: string }>
    }
  }
  ts?: string
}

export interface GidoraIssue {
  id: string
  issue_key: string
  project: string
  title: string
  description: string
  issue_type: string
  status: 'todo' | 'in_progress' | 'in_review' | 'done'
  priority: 'critical' | 'high' | 'medium' | 'low'
  sprint: string
  assignee: string
  linked_deal_id?: string
  linked_incident_id?: string
  nexus_synced_at?: string
  created_at?: string
  updated_at?: string
}

export interface SignXLineEnvelope {
  id: string
  title: string
  recipient_name: string
  recipient_email: string
  status: 'draft' | 'sent' | 'viewed' | 'signed' | 'voided'
  document_summary: string
  linked_deal_id?: string
  linked_account?: string
  seal_sha256?: string
  audit_receipt_id?: string
  signed_at?: string
  nexus_synced_at?: string
  created_at?: string
  updated_at?: string
}

export interface SophidoraPage {
  id: string
  space_key: string
  title: string
  body_markdown: string
  version: number
  author: string
  tags?: string[]
  linked_service?: string
  nexus_synced_at?: string
  created_at?: string
  updated_at?: string
}

export interface ServidoraIncident {
  id: string
  number: string
  short_description: string
  description: string
  priority: 'P1' | 'P2' | 'P3' | 'P4'
  state: 'new' | 'in_progress' | 'on_hold' | 'resolved' | 'closed'
  category: string
  assigned_to: string
  linked_gidora_key?: string
  linked_kb_page_id?: string
  nexus_synced_at?: string
  created_at?: string
  updated_at?: string
}

export interface OccupySaasDeployResult {
  ok?: boolean
  deploy_id?: string
  org?: string
  bundle?: string
  apps?: string[]
  engine_requested?: string
  engine_used?: string
  dry_run?: boolean
  status?: string
  summary?: string
  awrun_job_id?: string
  comet_deployment_ids?: string[]
  started_units?: string[]
  psd1_path?: string
  psd1_preview?: string
  staged_files?: Array<{ path: string; app: string; status: string; mode: string }>
  staged_quadlets?: Array<{ path: string; unit: string; app: string; status: string }>
  engine_output?: Record<string, unknown>
  created_at?: string
  error?: string
}

export interface OccupySaasDeployRun {
  id: string
  org: string
  bundle: string
  engine: string
  engine_used: string
  apps: string[]
  dry_run: boolean
  status: string
  awrun_job_id?: string
  comet_deployment_ids?: string[]
  summary: string
  created_at: string
}

export const getOccupySaasStatus = (org?: string) =>
  platformFetch<OccupySaasStatusResponse>(
    `/api/occupysaas/status${org ? `?org=${enc(org)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const wireOccupySaasIntegrations = (payload: {
  org: string
  enable_oidc?: boolean
  enable_strata_s3?: boolean
  enable_aithermail?: boolean
  enable_cross_links?: boolean
  oidc_issuer?: string
  strata_s3_url?: string
  smtp_addr?: string
  dry_run?: boolean
}) =>
  platformFetch<{ ok?: boolean; org?: string; config_path?: string; integrations?: Record<string, unknown> }>(
    '/api/occupysaas/integrations/wire',
    { body: payload, timeoutMs: 10000 },
  )

export const deployOccupySaasSuite = (payload: {
  org: string
  bundle?: string
  apps?: OccupySaasAppId[]
  engine?: OccupySaasDeployEngine
  integrations?: Record<string, unknown>
  comet_url?: string
  start_services?: boolean
  dry_run?: boolean
}) =>
  platformFetch<OccupySaasDeployResult>('/api/occupysaas/deploy', {
    body: payload,
    timeoutMs: 45000,
  })

export const listOccupySaasDeployJobs = (limit = 20) =>
  platformFetch<{
    ok?: boolean
    runs?: OccupySaasDeployRun[]
    count?: number
    awrun_queue?: { available: boolean; queued: number; items?: Array<Record<string, unknown>> }
  }>(`/api/occupysaas/deploy/jobs?limit=${limit}`, { timeoutMs: 8000 })

export const controlOccupySaasApp = (appId: OccupySaasAppId, action: 'start' | 'stop' | 'restart' | 'status') =>
  platformFetch<{ ok?: boolean; app?: string; unit?: string; state?: string; stderr?: string }>(
    `/api/occupysaas/apps/${enc(appId)}/control`,
    { body: { action }, timeoutMs: 10000 },
  )

export const seedOccupySaasDemo = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; created?: Record<string, number> }>('/api/occupysaas/seed', {
    body: { org },
    timeoutMs: 12000,
  })

export const syncOccupySaasToNexus = (app: 'gidora' | 'signxline' | 'sophidora' | 'servidora', recordId: string) =>
  platformFetch<{ ok?: boolean; synced_at?: string; upsert_key?: string; error?: string }>(
    '/api/occupysaas/sync-nexus',
    { body: { app, record_id: recordId }, timeoutMs: 8000 },
  )

export const listGidoraIssues = (status?: string, project?: string) => {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (project) params.set('project', project)
  const qs = params.toString()
  return platformFetch<{ ok?: boolean; mode?: string; issues?: GidoraIssue[]; count?: number }>(
    `/api/occupysaas/gidora/issues${qs ? `?${qs}` : ''}`,
    { timeoutMs: 8000 },
  )
}

export const createGidoraIssue = (payload: Partial<GidoraIssue>) =>
  platformFetch<{ ok?: boolean; issue?: GidoraIssue }>('/api/occupysaas/gidora/issues', {
    body: payload,
    timeoutMs: 8000,
  })

export const updateGidoraIssue = (id: string, patch: Partial<GidoraIssue>) =>
  platformFetch<{ ok?: boolean; issue?: GidoraIssue }>(`/api/occupysaas/gidora/issues/${enc(id)}`, {
    method: 'PATCH',
    body: patch,
    timeoutMs: 8000,
  })

export const listSignXLineEnvelopes = (status?: string) =>
  platformFetch<{ ok?: boolean; mode?: string; envelopes?: SignXLineEnvelope[]; count?: number }>(
    `/api/occupysaas/signxline/envelopes${status ? `?status=${enc(status)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const createSignXLineEnvelope = (payload: Partial<SignXLineEnvelope>) =>
  platformFetch<{ ok?: boolean; envelope?: SignXLineEnvelope }>('/api/occupysaas/signxline/envelopes', {
    body: payload,
    timeoutMs: 8000,
  })

export const updateSignXLineEnvelope = (id: string, patch: { status: SignXLineEnvelope['status'] }) =>
  platformFetch<{ ok?: boolean; envelope?: SignXLineEnvelope }>(`/api/occupysaas/signxline/envelopes/${enc(id)}`, {
    method: 'PATCH',
    body: patch,
    timeoutMs: 8000,
  })

export const createSignXLineFromDeal = (payload: {
  deal_id: string
  recipient_name?: string
  recipient_email?: string
}) =>
  platformFetch<{ ok?: boolean; envelope?: SignXLineEnvelope }>('/api/occupysaas/signxline/from-deal', {
    body: payload,
    timeoutMs: 8000,
  })

export const listSophidoraPages = (spaceKey?: string) =>
  platformFetch<{ ok?: boolean; mode?: string; pages?: SophidoraPage[]; count?: number }>(
    `/api/occupysaas/sophidora/pages${spaceKey ? `?space_key=${enc(spaceKey)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const createSophidoraPage = (payload: Partial<SophidoraPage>) =>
  platformFetch<{ ok?: boolean; page?: SophidoraPage }>('/api/occupysaas/sophidora/pages', {
    body: payload,
    timeoutMs: 8000,
  })

export const updateSophidoraPage = (id: string, patch: Partial<SophidoraPage>) =>
  platformFetch<{ ok?: boolean; page?: SophidoraPage }>(`/api/occupysaas/sophidora/pages/${enc(id)}`, {
    method: 'PATCH',
    body: patch,
    timeoutMs: 8000,
  })

export const listServidoraIncidents = (state?: string) =>
  platformFetch<{ ok?: boolean; mode?: string; incidents?: ServidoraIncident[]; count?: number }>(
    `/api/occupysaas/servidora/incidents${state ? `?state=${enc(state)}` : ''}`,
    { timeoutMs: 8000 },
  )

export const createServidoraIncident = (payload: Partial<ServidoraIncident>) =>
  platformFetch<{ ok?: boolean; incident?: ServidoraIncident }>('/api/occupysaas/servidora/incidents', {
    body: payload,
    timeoutMs: 8000,
  })

export const updateServidoraIncident = (id: string, patch: Partial<ServidoraIncident>) =>
  platformFetch<{ ok?: boolean; incident?: ServidoraIncident }>(`/api/occupysaas/servidora/incidents/${enc(id)}`, {
    method: 'PATCH',
    body: patch,
    timeoutMs: 8000,
  })

export const escalateServidoraToGidora = (incidentId: string, project = 'ITSM') =>
  platformFetch<{ ok?: boolean; incident?: ServidoraIncident; issue?: GidoraIssue }>(
    `/api/occupysaas/servidora/incidents/${enc(incidentId)}/escalate`,
    { body: { project }, timeoutMs: 8000 },
  )

// ── Occupy Hydra Head #7: SereneHR (BambooHR-compatible + ADA Vault Isolation) ──
export interface SereneHrEmployee {
  id: string
  org?: string
  employee_code?: string
  name: string
  email: string
  role: string
  department: string
  start_date: string
  status?: 'active' | 'onboarding' | 'offboarding' | 'terminated' | string
  ada_vault_isolated?: boolean
  created_at?: string
}

export interface SereneHrPtoRequest {
  id: string
  org?: string
  employee_id: string
  employee_name?: string
  start_date: string
  end_date: string
  reason: string
  status: 'pending' | 'approved' | 'denied' | string
  created_at?: string
}

export interface SereneHrOnboardingItem {
  id: string
  employee_id: string
  employee_name?: string
  step: string
  owner_head: string
  status: 'pending' | 'in_progress' | 'done' | string
  ada_vault_isolated?: boolean
}

export const listSereneHrEmployees = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; employees?: SereneHrEmployee[]; count?: number }>(
    `/api/occupysaas/serenehr/employees?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const createSereneHrEmployee = (payload: {
  org?: string
  name: string
  email: string
  role: string
  department: string
  start_date: string
  ada_vault_isolated?: boolean
}) =>
  platformFetch<{ ok?: boolean; employee?: SereneHrEmployee; audit_event_id?: string }>(
    '/api/occupysaas/serenehr/employees',
    { body: { org: 'acme', ada_vault_isolated: true, ...payload }, timeoutMs: 8000 },
  )

export const listSereneHrPto = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; pto_requests?: SereneHrPtoRequest[]; requests?: SereneHrPtoRequest[]; items?: SereneHrPtoRequest[] }>(
    `/api/occupysaas/serenehr/pto?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const createSereneHrPto = (payload: {
  org?: string
  employee_id: string
  start_date: string
  end_date: string
  reason: string
  status?: string
}) =>
  platformFetch<{ ok?: boolean; pto?: SereneHrPtoRequest; request?: SereneHrPtoRequest }>(
    '/api/occupysaas/serenehr/pto',
    { body: { org: 'acme', status: 'pending', ...payload }, timeoutMs: 8000 },
  )

export const updateSereneHrPto = (
  ptoId: string,
  patch: { org?: string; status: 'approved' | 'denied' | 'pending' | string },
) =>
  platformFetch<{ ok?: boolean; pto?: SereneHrPtoRequest; request?: SereneHrPtoRequest }>(
    '/api/occupysaas/serenehr/pto',
    { method: 'PATCH', body: { org: 'acme', pto_id: ptoId, id: ptoId, ...patch }, timeoutMs: 8000 },
  )

export const listSereneHrOnboarding = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; checklist?: SereneHrOnboardingItem[]; items?: SereneHrOnboardingItem[]; onboarding?: SereneHrOnboardingItem[] }>(
    `/api/occupysaas/serenehr/onboarding?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

// ── Occupy Hydra Head #8: Whisperwell (Zulip /api/v1/* Team & Agent Rooms) ──
export interface WhisperwellStream {
  id: string
  org?: string
  name: string
  description: string
  is_private?: boolean
  member_count?: number
  message_count?: number
  created_at?: string
}

export interface WhisperwellMessage {
  id: string
  org?: string
  stream: string
  topic: string
  sender: string
  content: string
  relayed?: boolean
  created_at: string
}

export const listWhisperwellStreams = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; streams?: WhisperwellStream[]; count?: number }>(
    `/api/occupysaas/whisperwell/streams?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const createWhisperwellStream = (payload: {
  org?: string
  name: string
  description?: string
  is_private?: boolean
}) =>
  platformFetch<{ ok?: boolean; stream?: WhisperwellStream }>(
    '/api/occupysaas/whisperwell/streams',
    { body: { org: 'acme', is_private: false, ...payload }, timeoutMs: 8000 },
  )

export const listWhisperwellMessages = (org = 'acme', stream = '') => {
  const qs = new URLSearchParams({ org })
  if (stream.trim()) qs.set('stream', stream.trim())
  return platformFetch<{ ok?: boolean; org?: string; messages?: WhisperwellMessage[]; count?: number }>(
    `/api/occupysaas/whisperwell/messages?${qs}`,
    { timeoutMs: 8000 },
  )
}

export const postWhisperwellMessage = (payload: {
  org?: string
  stream: string
  topic?: string
  sender?: string
  content: string
}) =>
  platformFetch<{ ok?: boolean; message?: WhisperwellMessage; relayed?: boolean }>(
    '/api/occupysaas/whisperwell/messages',
    { body: { org: 'acme', topic: 'general', sender: 'operator@uprizeos', ...payload }, timeoutMs: 8000 },
  )

// ── Occupy Hydra Head #9: Greetwell (Intercom / Fin + $0.00 Local AI Support) ──
export interface GreetwellReply {
  id?: string
  sender: string
  body: string
  ai_resolved?: boolean
  cost_usd?: number
  created_at?: string
}

export interface GreetwellConversation {
  id: string
  org?: string
  customer_name: string
  customer_email: string
  subject: string
  channel: 'widget' | 'email' | 'in_app' | string
  priority: 'low' | 'normal' | 'high' | 'urgent' | string
  status: 'open' | 'ai_resolved' | 'escalated' | 'closed' | string
  message: string
  ai_resolved?: boolean
  resolution_cost_usd?: number
  linked_deal_id?: string
  linked_gidora_key?: string
  linked_kb_page?: string
  replies?: GreetwellReply[]
  created_at?: string
  updated_at?: string
}

export const listGreetwellConversations = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; conversations?: GreetwellConversation[]; count?: number }>(
    `/api/occupysaas/greetwell/conversations?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const createGreetwellConversation = (payload: {
  org?: string
  customer_name: string
  customer_email: string
  subject: string
  channel?: string
  priority?: string
  message?: string
}) =>
  platformFetch<{ ok?: boolean; conversation?: GreetwellConversation; audit_event_id?: string }>(
    '/api/occupysaas/greetwell/conversations',
    { body: { org: 'acme', channel: 'widget', priority: 'normal', ...payload }, timeoutMs: 8000 },
  )

export const replyGreetwellConversation = (payload: {
  org?: string
  conversation_id: string
  sender: string
  body: string
  ai_resolved?: boolean
  escalate_gidora?: boolean
}) =>
  platformFetch<{
    ok?: boolean
    conversation?: GreetwellConversation
    reply?: GreetwellReply
    gidora_issue?: GidoraIssue
    datawell_receipt?: string
    audit_event_id?: string
  }>('/api/occupysaas/greetwell/conversations/reply', {
    body: { org: 'acme', ai_resolved: false, escalate_gidora: false, ...payload },
    timeoutMs: 12000,
  })

// ── Occupy Hydra Head #10: DataWell (Datadog Metrics, Logs, OTLP & Chronicle .anb Receipts) ──
export interface DataWellMonitor {
  id: string
  org?: string
  name: string
  query: string
  threshold: number | string
  severity: 'info' | 'warning' | 'critical' | string
  target_head: string
  status?: 'ok' | 'alert' | 'muted' | string
  slo_pct?: number
  created_at?: string
}

export interface DataWellEvent {
  id: string
  org?: string
  source_head: string
  metric_or_event: string
  value: number | string
  severity: 'info' | 'warning' | 'critical' | string
  receipt_id?: string
  chronicle_anb?: string
  created_at: string
}

export const listDataWellMonitors = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; monitors?: DataWellMonitor[]; count?: number }>(
    `/api/occupysaas/datawell/monitors?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const createDataWellMonitor = (payload: {
  org?: string
  name: string
  query: string
  threshold: number | string
  severity?: string
  target_head?: string
}) =>
  platformFetch<{ ok?: boolean; monitor?: DataWellMonitor; audit_event_id?: string }>(
    '/api/occupysaas/datawell/monitors',
    { body: { org: 'acme', severity: 'warning', target_head: 'all', ...payload }, timeoutMs: 8000 },
  )

export const listDataWellEvents = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; events?: DataWellEvent[]; count?: number }>(
    `/api/occupysaas/datawell/events?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const ingestDataWellEvent = (payload: {
  org?: string
  source_head: string
  metric_or_event: string
  value: number | string
  severity?: string
  receipt_id?: string
}) =>
  platformFetch<{ ok?: boolean; event?: DataWellEvent; chronicle_anb?: string; audit_event_id?: string }>(
    '/api/occupysaas/datawell/events',
    { body: { org: 'acme', severity: 'info', ...payload }, timeoutMs: 8000 },
  )

// ═══════════════════════════════════════════════════════════════════════════
// UPRIZEOS SERVER MANAGER — Roles · Business Solutions · Blueprints · Domain Join · Ingress
// ═══════════════════════════════════════════════════════════════════════════

export type ServerExposureMode = 'private' | 'public-acme' | 'public-tunnel'
export type ServerDeployEngine = 'auto' | 'quadlet' | 'aitherzero' | 'awrun' | 'aithercomet'
export type ServerUplinkMode = 'sovereign-offline' | 'aitherium-account' | 'fairies-cluster'

export interface ServerLicenseSummary {
  tier: string
  seat_limit: string
  model?: string
  license_path?: string
  entitled_packs: string[]
  core_always_free?: boolean
  summary?: string
}

export interface ServerCoreRole {
  id: string
  name: string
  summary: string
  license: string
  entitled?: boolean
  port?: number | null
  subdomain?: string
  scheme?: 'http' | 'https' | string
  ram_mb: number
  disk_gb: number
  aw_bricks: string[]
  requires_roles?: string[]
  status?: 'live' | 'running' | 'staged' | 'installed' | 'available' | 'preview' | string
  deployed?: boolean
  installed?: boolean
  healthy?: boolean
  category?: string
}

export interface ServerBusinessSolution {
  id: string
  name: string
  replaces: string
  category: string
  subdomain: string
  port: number
  scheme?: 'http' | 'https' | string
  health_path?: string
  requires_roles: string[]
  license: string
  entitled?: boolean
  ram_mb: number
  disk_gb: number
  aw_bricks: string[]
  occupysaas_id?: OccupySaasAppId | null
  summary: string
  exposure?: ServerExposureMode
  status?: 'live' | 'running' | 'staged' | 'installed' | 'available' | 'preview' | string
  deployed?: boolean
  installed?: boolean
  healthy?: boolean
  url?: string
  internal_url?: string
  public_url?: string
}

export interface ServerBlueprint {
  id: string
  label: string
  description: string
  audience?: string
  roles: string[]
  solutions: string[]
  min_vcpu: number
  min_ram_gb?: number
  total_ram_mb?: number
  total_disk_gb?: number
  footprint?: string
  free_core_only: boolean
  required_addons?: string[]
  blocked_addons?: string[]
}

export interface ServerOobeState {
  completed: boolean
  step?: number
  org_name: string
  org_slug: string
  internal_domain: string
  public_domain: string
  admin_handle: string
  admin_mfa_policy?: 'passkey_preferred' | 'passkey_required' | 'totp_required' | string
  mfa_policy?: 'passkey_preferred' | 'passkey_required' | 'totp_required' | string
  recovery_confirmed: boolean
  selected_blueprint: string
  uplink_mode: ServerUplinkMode
  fairies_cluster_url?: string
  fairies_endpoint?: string
  updated_at?: string
  completed_at?: string
}

export interface SovereignFoundationRole {
  id: 'ai-governance' | 'secure-networking' | 'secure-storage' | 'secure-secrets' | string
  name: string
  summary: string
  plane2_isolated?: boolean
  aw_bricks: string[]
  status?: string
}

export interface ServerCatalogResponse {
  ok?: boolean
  mode?: 'live' | 'static_preview' | string
  edition?: string
  form_factor?: string
  org: string
  internal_domain: string
  public_domain: string
  license: ServerLicenseSummary
  core_roles: ServerCoreRole[]
  solutions: ServerBusinessSolution[]
  blueprints: ServerBlueprint[]
  sovereign_foundation_roles?: SovereignFoundationRole[]
  oobe?: ServerOobeState
  error?: string
  detail?: string
}

export interface ServerPlanRequest {
  org: string
  internal_domain: string
  public_domain?: string
  blueprint_id?: string | null
  items?: string[]
  engine?: ServerDeployEngine
}

export interface ServerBlockedAddon {
  id: string
  name?: string
  license: string
  reason: string
}

export interface ServerPlanResponse {
  ok?: boolean
  mode?: string
  org?: string
  internal_domain?: string
  public_domain?: string
  blueprint_id?: string | null
  engine?: string
  resolved_roles: string[]
  resolved_solutions: string[]
  blocked_addons: ServerBlockedAddon[]
  total_ram_mb: number
  total_disk_gb: number
  ports: number[]
  subdomains: Array<{
    id?: string
    item_id?: string
    name?: string
    subdomain: string
    fqdn: string
    url?: string
    internal_url?: string
    public_url?: string
    exposure: ServerExposureMode
    port: number
  }>
  aw_bricks_activated: string[]
  caddyfile_preview: string
  would_actions: string[]
  error?: string
  detail?: string
}

export interface ServerDeployRequest extends ServerPlanRequest {
  dry_run: boolean
  start_services?: boolean
  enable_oidc?: boolean
  enable_ingress?: boolean
}

export interface ServerDeployResponse {
  ok?: boolean
  mode?: string
  applied?: boolean
  dry_run?: boolean
  deployed_ids?: string[]
  caddyfile_path?: string
  urls?: string[]
  audit_event_id?: string
  plan?: ServerPlanResponse
  error?: string
  detail?: string
}

export interface ServerExposureEntry {
  id?: string
  item_id: string
  name: string
  subdomain: string
  port: number
  scheme?: 'http' | 'https' | string
  mode: ServerExposureMode
  internal_url: string
  public_url?: string | null
  tls_label?: string
  installed?: boolean
}

export interface ServerExposureResponse {
  ok?: boolean
  mode?: string
  org?: string
  internal_domain?: string
  public_domain?: string
  entries?: ServerExposureEntry[]
  items?: Array<Partial<ServerExposureEntry> & { id?: string }>
  item_id?: string
  previous_mode?: ServerExposureMode
  next_mode?: ServerExposureMode
  dry_run?: boolean
  applied?: boolean
  caddyfile_preview?: string
  caddyfile_diff?: string
  audit_event_id?: string
  error?: string
  detail?: string
}

export interface ServerJoinCode {
  id: string
  code: string
  org: string
  label: string
  ttl_minutes: number
  max_uses: number
  uses: number
  gpo_profile: string
  include_mesh: boolean
  status: 'active' | 'revoked' | 'expired' | 'exhausted' | string
  created_at: string
  expires_at: string
  signature_preview?: string
  cli_command?: string
  qr_payload?: string
}

export interface ServerWorkstation {
  id: string
  hostname: string
  os_name: string
  user: string
  gpo_profile: string
  mesh_enrolled: boolean
  ca_trusted: boolean
  enrolled_at: string
  last_seen?: string
  status?: 'online' | 'enrolled' | 'offline' | string
}

export interface ServerGpoPolicy {
  org?: string
  profile?: string
  trust_org_ca: boolean
  require_awdit: boolean
  allow_cloud_byok: boolean
  ai_routing_mode: RoutingMode | string
  pinned_apps: string[]
  default_shell_tier?: OsTierId | string
  default_shell_mode?: 'hydra' | 'workspace' | 'zen' | 'power' | string
  awpatch_mode?: ServerPatchMode | string
  awpatch_signer_pubkey?: string
  updated_at?: string
}

export type ServerPatchMode = 'audit' | 'enforce'

export interface ServerPatchSnapshot {
  snapshot_id: string
  bundle_id: string
  created_utc: string
  mode: ServerPatchMode | 'unknown' | string
  reason: string
  tree_digest: string
  signer_public_key_hex?: string
  files: string[]
}

export interface ServerPatchLocalPolicy {
  exists?: boolean
  awseal_present: boolean
  awseal_verified: boolean
  bundle_id: string
  mode: ServerPatchMode | string
  policy_dir: string
  rules_count: number
  signer_public_key_hex: string
  tree_digest: string
  updated_utc: string
  awseal_diff?: { added?: string[]; modified?: string[]; removed?: string[] }
  snapshots: ServerPatchSnapshot[]
}

export interface ServerPatchStatusResponse {
  ok?: boolean
  available?: boolean
  mode?: ServerPatchMode | string
  local_policy?: ServerPatchLocalPolicy
  threat_feed_url?: string
  signed_patches_endpoint?: { available?: boolean; http?: number; url?: string }
  deployments_endpoint?: { available?: boolean; http?: number; url?: string }
  active_enforcement?: Record<string, unknown>
  signer_public_key_hex?: string
  snapshots?: ServerPatchSnapshot[]
  hosts?: Array<
    Record<string, unknown> & {
      host?: string
      hostname?: string
      status?: string
      mode?: string
      bundle_id?: string
    }
  >
  deployments?: Array<
    Record<string, unknown> & {
      id?: string
      bundle_id?: string
      mode?: string
      created_utc?: string
      status?: string
    }
  >
  binary_path?: string | null
  error?: string
  detail?: string
}

export interface ServerPatchVerifyRequest {
  source?: string
  expect_key?: string
  require_red_patch_green?: boolean
}

export interface ServerPatchVerifyDetails {
  ok?: boolean
  verified?: boolean
  signature_ok?: boolean
  content_ok?: boolean
  red_patch_green_ok?: boolean
  key_trusted?: boolean | null
  public_key?: string
  tree_digest?: string
  subject?: string
  path?: string
  source?: string
  source_type?: string
  created?: string
  files_verified?: string[]
  errors?: string[]
  diff?: { added?: string[]; modified?: string[]; removed?: string[] }
  red_patch_green?: {
    ok?: boolean
    patch_count?: number
    verified_count?: number
    advisory_ids?: string[]
    errors?: string[]
  }
}

export interface ServerPatchVerifyResponse extends ServerPatchVerifyDetails {
  available?: boolean
  require_red_patch_green?: boolean
  returncode?: number
  result?: ServerPatchVerifyDetails
  audit_event_id?: string
  error?: string
  detail?: string
}

export interface ServerPatchApplyRequest {
  mode: ServerPatchMode
  targets?: string | string[]
  bundle?: string
  expect_key?: string
  include_prod?: boolean
  prod_approved?: boolean
  approval_card_id?: string
  dry_run: boolean
}

export interface ServerPatchApplyResponse {
  ok?: boolean
  available?: boolean
  dry_run?: boolean
  applied?: boolean
  mode?: ServerPatchMode | string
  targets?: string[]
  bundle?: string
  bundle_id?: string
  include_prod?: boolean
  prod_approved?: boolean
  approval_card_id?: string
  snapshot_id?: string
  tree_digest?: string
  command?: string[]
  would_actions?: string[]
  audit_event_id?: string
  output?: Record<string, unknown>
  error?: string
  detail?: string
}

export interface ServerPatchRollbackRequest {
  snapshot_id?: string
  mode?: ServerPatchMode
  expect_key?: string
  dry_run: boolean
}

export interface ServerPatchRollbackResponse {
  ok?: boolean
  available?: boolean
  dry_run?: boolean
  rolled_back?: boolean
  applied?: boolean
  snapshot_id?: string
  restored_bundle_id?: string
  tree_digest?: string
  command?: string[]
  would_actions?: string[]
  audit_event_id?: string
  output?: Record<string, unknown>
  error?: string
  detail?: string
}

export interface ServerPatchExportAwpackRequest {
  org?: string
  pack_id?: string
  version?: string
  source?: string
  expect_key?: string
  dry_run: boolean
}

export interface ServerPatchExportAwpackResponse {
  ok?: boolean
  available?: boolean
  dry_run?: boolean
  exported?: boolean
  pack_id?: string
  version?: string
  out_dir?: string
  artifact_path?: string
  sha256?: string
  command?: string[]
  would_actions?: string[]
  audit_event_id?: string
  output?: Record<string, unknown>
  error?: string
  detail?: string
}

export interface ServerBrickStatusEntry {
  name: string
  id?: string
  installed: boolean
  available?: boolean
  binary?: string | null
  path?: string | null
  binary_path?: string | null
  category?: string
  roles?: string[]
  solutions?: string[]
  subsystems?: string[]
  description?: string
}

export interface ServerBricksResponse {
  ok?: boolean
  mode?: 'live' | 'static_preview' | string
  org?: string
  catalog_source?: string
  bricks?: ServerBrickStatusEntry[] | Record<string, Partial<ServerBrickStatusEntry>>
  items?: ServerBrickStatusEntry[]
  summary?: { total?: number; installed?: number; missing?: number }
  total?: number
  installed_count?: number
  missing_count?: number
  error?: string
  detail?: string
}

export interface ServerWorkstationsResponse {
  ok?: boolean
  org?: string
  workstations?: ServerWorkstation[]
  gpo?: ServerGpoPolicy
  error?: string
  detail?: string
}

export const getServerCatalog = (org = 'acme', domain = '') => {
  const qs = new URLSearchParams({ org })
  if (domain.trim()) qs.set('domain', domain.trim())
  return platformFetch<ServerCatalogResponse>(`/api/server/catalog?${qs}`, { timeoutMs: 8000 })
}

export const planServerDeployment = (payload: ServerPlanRequest) =>
  platformFetch<ServerPlanResponse>('/api/server/plan', { body: payload, timeoutMs: 12000 })

export const deployServerPlan = (payload: ServerDeployRequest) =>
  platformFetch<ServerDeployResponse>('/api/server/deploy', { body: payload, timeoutMs: 45000 })

export const getServerExposure = (org = 'acme') =>
  platformFetch<ServerExposureResponse>(`/api/server/exposure?org=${enc(org)}`, { timeoutMs: 8000 })

export const setServerExposure = (payload: {
  org: string
  item_id: string
  mode: ServerExposureMode
  public_domain?: string
  dry_run: boolean
}) =>
  platformFetch<ServerExposureResponse>('/api/server/exposure', { body: payload, timeoutMs: 15000 })

export const listServerJoinCodes = (org = 'acme') =>
  platformFetch<{ ok?: boolean; org?: string; join_codes?: ServerJoinCode[]; codes?: ServerJoinCode[] }>(
    `/api/server/join-codes?org=${enc(org)}`,
    { timeoutMs: 8000 },
  )

export const createServerJoinCode = (payload: {
  org: string
  ttl_minutes: number
  max_uses: number
  gpo_profile: string
  include_mesh: boolean
  label: string
}) =>
  platformFetch<{ ok?: boolean; join_code?: ServerJoinCode; code?: ServerJoinCode; audit_event_id?: string }>(
    '/api/server/join-codes',
    { body: payload, timeoutMs: 8000 },
  )

export const verifyServerJoinCode = (payload: {
  code: string
  hostname: string
  os_name: string
  user: string
}) =>
  platformFetch<{
    ok?: boolean
    valid?: boolean
    org?: string
    workstation?: ServerWorkstation
    ca_cert_pem?: string
    oidc_discovery_url?: string
    gpo?: ServerGpoPolicy
    error?: string
  }>('/api/server/join-codes/verify', { body: payload, timeoutMs: 8000 })

export const revokeServerJoinCode = (payload: { org?: string; code_id: string }) =>
  platformFetch<{ ok?: boolean; revoked?: boolean; code_id?: string; audit_event_id?: string }>(
    '/api/server/join-codes/revoke',
    { body: payload, timeoutMs: 8000 },
  )

export const getServerWorkstations = (org = 'acme') =>
  platformFetch<ServerWorkstationsResponse>(`/api/server/workstations?org=${enc(org)}`, { timeoutMs: 8000 })

export const updateServerGpo = (payload: Partial<ServerGpoPolicy> & { org: string }) =>
  platformFetch<{ ok?: boolean; gpo?: ServerGpoPolicy; audit_event_id?: string }>(
    '/api/server/gpo',
    { body: payload, timeoutMs: 8000 },
  )

export const getServerOobe = () =>
  platformFetch<{ ok?: boolean; oobe?: ServerOobeState }>('/api/server/oobe', { timeoutMs: 8000 })

export const applyServerOobe = (
  payload: Partial<ServerOobeState> & { deploy_now?: boolean; deploy_blueprint?: boolean; dry_run?: boolean },
) =>
  platformFetch<{
    ok?: boolean
    oobe?: ServerOobeState
    deploy?: ServerDeployResponse
    deployment?: ServerDeployResponse
    audit_event_id?: string
    error?: string
  }>('/api/server/oobe', { body: payload, timeoutMs: 30000 })

// ── Server Patch Management (awpatch / WSUS) & Live aw* Brick Stack ──
export const getServerPatchStatus = () =>
  platformFetch<ServerPatchStatusResponse>('/api/server/patches/status', { timeoutMs: 10000 })

export const verifyServerPatch = (payload: ServerPatchVerifyRequest = {}) =>
  platformFetch<ServerPatchVerifyResponse>('/api/server/patches/verify', {
    body: payload,
    timeoutMs: 20000,
  })

export const applyServerPatch = (payload: ServerPatchApplyRequest) =>
  platformFetch<ServerPatchApplyResponse>('/api/server/patches/apply', {
    body: payload,
    timeoutMs: 45000,
  })

export const rollbackServerPatch = (payload: ServerPatchRollbackRequest) =>
  platformFetch<ServerPatchRollbackResponse>('/api/server/patches/rollback', {
    body: payload,
    timeoutMs: 30000,
  })

export const exportServerPatchAwpack = (payload: ServerPatchExportAwpackRequest) =>
  platformFetch<ServerPatchExportAwpackResponse>('/api/server/patches/export-awpack', {
    body: payload,
    timeoutMs: 30000,
  })

export const getServerBricks = () =>
  platformFetch<ServerBricksResponse>('/api/server/bricks', { timeoutMs: 8000 })
// ═══════════════════════════════════════════════════════════════════════════
// NATIVE AWNIX PLATFORM BRIDGE · FAIRIES COMMAND · 6-LAYER ROUTED MCP (2,568 TOOLS)
//
// Aligned with awnix_platform_bridge.py (:47940 / :47942) and the 6-layer
// 2-hop routed MCP architecture (top 5-8 schema cap, per-agent capability
// envelopes, 3-step LoRA trace, Read-Auto vs Write-Gated Decision Cards,
// and decoy_tools hygiene). Public static hosts never probe localhost.
// ═══════════════════════════════════════════════════════════════════════════

export type PlatformTierId = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

export interface NativeAppWindowInfo {
  address?: string
  title?: string
  class?: string
  workspace?: number
}

export interface NativeAppCatalogItem {
  id: string
  name: string
  subtitle?: string
  category?: string
  tiers: PlatformTierId[]
  kind: 'native' | 'flagship' | 'service' | string
  icon?: string
  exec_hint?: string
  running: boolean
  windows?: NativeAppWindowInfo[]
  service_unit?: string | null
  service_active?: boolean
  cloud_url?: string
  accent?: string
}

export interface NativeAppsCatalogResponse {
  ok?: boolean
  ts?: string | number
  apps?: NativeAppCatalogItem[]
  counts?: {
    total?: number
    native?: number
    flagship?: number
    service?: number
    running?: number
  }
  taxonomy?: Record<string, unknown>
  deployed_apps?: unknown[]
  error?: string
  detail?: string
}

export interface LaunchNativeAppResponse {
  ok?: boolean
  id?: string
  tier?: PlatformTierId | string
  launched?: boolean
  focused?: boolean
  method?: 'hypr-focus' | 'flagship-9446' | 'awnix-open-app' | 'gtk-launch' | 'exec' | string
  pid?: number
  error?: string | null
}

export interface SiliconNodeStatus {
  ok?: boolean
  url?: string
  model?: string
  active_slots?: number
  gpu_name?: string
  vram_gb?: number
  error?: string | null
}

export interface AwriseJobSummary {
  name: string
  schedule?: string
  enabled?: boolean
  last_state?: string
}

export interface OccupySaasUnitStatus {
  id: string
  unit: string
  label?: string
  active: boolean
  state?: string
  port?: number
  port_open?: boolean
}

export interface PlatformCatalogCounts {
  mcp_modules: number
  mcp_tools: number
  packs: number
  skills: number
  bricks: number
  personas: number
  divisions: number
}

export interface PlatformSummaryResponse {
  ok?: boolean
  ts?: string | number
  cached?: boolean
  host?: string
  awsh?: {
    ok?: boolean
    url?: string
    sessions?: number
    active_sessions?: number
    harnesses_installed?: string[]
    spool_published?: number
    error?: string | null
  }
  mcp_gateway?: {
    ok?: boolean
    url?: string
    status?: string
    modules_count?: number
    tools_count?: number
    backends_checked?: number
    unreachable_count?: number
    routed_mode?: boolean
    top_cap?: number
    decoy_quarantined_count?: number
    tool_reach_score?: number
    error?: string | null
  }
  silicon?: {
    rtx5090?: SiliconNodeStatus
    dgx_spark_35b?: SiliconNodeStatus
    dgx_spark_284b?: SiliconNodeStatus
    onyx_zero_local?: SiliconNodeStatus
  }
  microsec?: {
    ok?: boolean
    url?: string
    service?: string
    advisory_count?: number
    rulepack_engines?: number | string[]
    error?: string | null
  }
  lyra_brain?: {
    ok?: boolean
    url?: string
    service?: string
    agent_available?: boolean
    error?: string | null
  }
  awrise?: {
    ok?: boolean
    count?: number
    enabled_count?: number
    jobs?: AwriseJobSummary[]
  }
  occupysaas_units?: OccupySaasUnitStatus[]
  windows?: Array<{
    address?: string
    class?: string
    title?: string
    workspace?: number
    focused?: boolean
  }>
  catalog_counts?: PlatformCatalogCounts
  error?: string
  detail?: string
}

export interface McpCapabilityEnvelope {
  agent: string
  allowed_namespaces: string[]
  max_tools?: number
}

export interface McpRoutedToolItem {
  name: string
  module: string
  description?: string
  tier?: string
  access?: 'read' | 'write' | string
  requires_approval?: boolean
  owner_agent?: string
  input_schema?: Record<string, unknown>
}

export interface McpModuleSummary {
  module: string
  file?: string
  tool_count: number
}

export interface McpHygieneSummary {
  decoy_quarantined_count?: number
  decoy_tools?: string[]
  tool_reach_score?: number
}

export interface McpToolsSearchOptions {
  q?: string
  module?: string
  tier?: string
  agent?: string
  limit?: number
}

export interface McpToolsSearchResponse {
  ok?: boolean
  source?: 'gateway_live' | 'catalog_fallback' | string
  routed_mode?: boolean
  meta_tools?: string[]
  query?: string
  module?: string
  tier?: string
  agent?: string
  limit?: number
  max_schema_cap?: number
  total_modules?: number
  total_tools?: number
  matched_count?: number
  envelope?: McpCapabilityEnvelope | null
  delegate_to?: string | null
  delegation_reason?: string | null
  tools?: McpRoutedToolItem[]
  modules?: McpModuleSummary[]
  hygiene?: McpHygieneSummary
  error?: string
  detail?: string
}

export interface McpLoraTraceStep {
  step: number | string
  adapter: ':intent-slot-router' | ':tool-reach' | ':ignis' | string
  status: string
  detail?: string
  repaired?: boolean
}

export interface McpDecisionCard {
  id: string
  decision_card_id?: string
  tool: string
  arguments?: Record<string, unknown>
  agent?: string
  status: 'pending' | 'approved' | 'rejected' | 'executed' | string
  created_at?: string
  summary?: string
}

export interface McpAwtollRecord {
  tool?: string
  agent?: string
  access?: 'read' | 'write' | string
  latency_ms?: number
  ok?: boolean
  est_tokens?: number
}

export interface McpToolInvokeOptions {
  agent?: string
  confirm?: boolean
  approved?: boolean
  decision_card_id?: string
  hop?: number
}

export interface McpToolInvokeResponse {
  ok?: boolean
  status?: 'executed' | 'pending_approval' | 'failed' | 'delegate_required' | 'validation_failed' | string
  tool?: string
  access?: 'read' | 'write' | string
  owner_agent?: string
  delegate_to?: string | null
  decision_card_id?: string | null
  decision_card?: McpDecisionCard | null
  repaired?: boolean
  lora_trace?: McpLoraTraceStep[]
  result?: unknown
  awtoll?: McpAwtollRecord
  error?: string | null
  detail?: string
}

export type PacksSkillsKind = 'all' | 'packs' | 'skills' | 'bricks' | 'personas'
export type PacksSkillsAction = 'enable' | 'disable' | 'info' | 'summon_persona'
export type ForgeDivisionId =
  | 'core'
  | 'specialists'
  | 'elementals'
  | 'commerce'
  | 'creative'
  | 'heralds'
  | 'knights'
  | 'social'
  | 'sins'
  | 'civic'
  | 'unassigned'

export interface AwpackItem {
  id: string
  version?: string
  license?: string
  status?: string
  tool_count?: number
  summary?: string
  tiers?: PlatformTierId[]
  enabled?: boolean
}

export interface AwskillItem {
  id: string
  name?: string
  description?: string
  tiers?: PlatformTierId[]
  installed?: boolean
  path?: string
}

export interface AwBrickItem {
  id: string
  name?: string
  layer?: string
  status?: string
  summary?: string
  tiers?: PlatformTierId[]
  installed?: boolean
  bin_path?: string
}

export interface ForgePersonaItem {
  id: string
  name: string
  division: ForgeDivisionId | string
  role: string
  flagship_app?: string | null
  tiers?: PlatformTierId[]
  allowed_namespaces?: string[]
}

export interface ForgeDivisionSummary {
  id: ForgeDivisionId | string
  count: number
  agents: string[]
}

export interface PacksSkillsCatalogResponse {
  ok?: boolean
  kind?: PacksSkillsKind
  tier?: string
  query?: string
  counts?: {
    packs: number
    skills: number
    bricks: number
    personas: number
    divisions: number
  }
  packs?: AwpackItem[]
  skills?: AwskillItem[]
  bricks?: AwBrickItem[]
  personas?: ForgePersonaItem[]
  divisions?: ForgeDivisionSummary[]
  error?: string
  detail?: string
}

export interface PacksSkillsActionResponse {
  ok?: boolean
  kind?: string
  id?: string
  action?: PacksSkillsAction | string
  detail?: string
  launched?: boolean
  method?: string
  error?: string | null
}

export type PlatformDispatchAction =
  | 'spawn_harness'
  | 'run_fusion_sovereign'
  | 'trigger_wake'
  | 'start_research'
  | 'query_brain'
  | 'summon_persona'

export interface AwshSessionItem {
  id: string
  harness?: string
  title?: string
  cwd?: string
  status?: string
  branch?: string
  started_at?: string
}

export interface FusionLaneStatus {
  id: string
  label?: string
  url?: string
  ok: boolean
  active_slots?: number
  model?: string
}

export interface AwgitWorktreeItem {
  name: string
  path?: string
  branch?: string
  dirty?: boolean
  head?: string
}

export interface HarborBenchJobItem {
  id: string
  suite?: string
  model?: string
  status?: string
  score?: string
  started_at?: string
}

export interface DeepResearchReportItem {
  id: string
  title: string
  query?: string
  citations_count?: number
  created_at?: string
  summary?: string
  path?: string
}

export interface SoftwareFactorySnapshotResponse {
  ok?: boolean
  ts?: string | number
  cached?: boolean
  awsh?: {
    ok?: boolean
    url?: string
    sessions_count?: number
    harnesses_installed?: string[]
    sessions?: AwshSessionItem[]
  }
  fusion_sovereign?: {
    ok?: boolean
    preset?: string
    cost_usd?: number
    lanes?: FusionLaneStatus[]
  }
  awrise?: {
    ok?: boolean
    count?: number
    jobs?: AwriseJobSummary[]
  }
  worktrees?: AwgitWorktreeItem[]
  benchmarks?: {
    ok?: boolean
    harbor_jobs?: HarborBenchJobItem[]
    active_count?: number
  }
  research?: {
    deep_research?: {
      ok?: boolean
      reports_count?: number
      recent_reports?: DeepResearchReportItem[]
    }
    lyra_brain?: {
      ok?: boolean
      url?: string
      agent_available?: boolean
    }
    math_swarm?: {
      ok?: boolean
      verifiers?: string[]
      pack_available?: boolean
    }
    world_model?: {
      ok?: boolean
      url?: string
      status?: string
    }
  }
  dispatch_actions?: PlatformDispatchAction[]
  error?: string
  detail?: string
}

export interface PlatformDispatchResponse {
  ok?: boolean
  action?: PlatformDispatchAction | string
  status?: 'dispatched' | 'completed' | 'queued' | 'failed' | string
  method?: string
  data?: Record<string, unknown>
  cost_usd?: number
  error?: string | null
  detail?: string
}

// ── Live Loopback Platform Bridge Helpers (guarded by isPlatformBridgeAvailable) ──

export const fetchNativeAppsCatalog = (opts: { tier?: PlatformTierId | string; q?: string; kind?: string } = {}) => {
  const qs = new URLSearchParams()
  if (opts.tier) qs.set('tier', String(opts.tier))
  if (opts.q) qs.set('q', opts.q)
  if (opts.kind) qs.set('kind', opts.kind)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return platformFetch<NativeAppsCatalogResponse>(`/api/apps/catalog${suffix}`, { timeoutMs: 8000 })
}

export const launchNativeApp = (id: string, tier?: PlatformTierId | string) =>
  platformFetch<LaunchNativeAppResponse>('/api/apps/launch', {
    body: { id, ...(tier ? { tier } : {}) },
    timeoutMs: 10000,
  })

export const fetchPlatformSummary = (force = false) =>
  platformFetch<PlatformSummaryResponse>(`/api/platform/summary${force ? '?force=1' : ''}`, { timeoutMs: 8000 })

export const searchMcpTools = (opts: McpToolsSearchOptions = {}) => {
  const qs = new URLSearchParams()
  const cappedLimit = Math.min(MCP_MAX_ROUTED_SCHEMAS, Math.max(1, Number(opts.limit || 6)))
  if (opts.q) qs.set('q', opts.q)
  if (opts.module) qs.set('module', opts.module)
  if (opts.tier) qs.set('tier', opts.tier)
  if (opts.agent) qs.set('agent', opts.agent)
  qs.set('limit', String(cappedLimit))
  return platformFetch<McpToolsSearchResponse>(`/api/mcp/tools?${qs.toString()}`, { timeoutMs: 8000 })
}

export const invokeMcpTool = (
  tool: string,
  args: Record<string, unknown> = {},
  confirmOrOpts: boolean | McpToolInvokeOptions = false,
) => {
  const opts: McpToolInvokeOptions =
    typeof confirmOrOpts === 'boolean' ? { confirm: confirmOrOpts } : confirmOrOpts
  return platformFetch<McpToolInvokeResponse>('/api/mcp/call', {
    body: {
      tool,
      arguments: args,
      ...(opts.agent ? { agent: opts.agent } : {}),
      ...(opts.confirm !== undefined ? { confirm: opts.confirm } : {}),
      ...(opts.approved !== undefined ? { approved: opts.approved } : {}),
      ...(opts.decision_card_id ? { decision_card_id: opts.decision_card_id } : {}),
      ...(opts.hop !== undefined ? { hop: opts.hop } : {}),
    },
    timeoutMs: 25000,
  })
}

export const approveMcpDecision = (decisionCardId: string) =>
  platformFetch<McpToolInvokeResponse>(`/api/mcp/decisions/${enc(decisionCardId)}/approve`, {
    body: { approved: true, decision_card_id: decisionCardId },
    timeoutMs: 25000,
  })

export const rejectMcpDecision = (decisionCardId: string) =>
  platformFetch<{ ok?: boolean; decision_card_id?: string; status?: string }>(
    `/api/mcp/decisions/${enc(decisionCardId)}/reject`,
    { body: { decision_card_id: decisionCardId }, timeoutMs: 8000 },
  )

export const listMcpDecisions = () =>
  platformFetch<{ ok?: boolean; decisions?: McpDecisionCard[] }>('/api/mcp/decisions', { timeoutMs: 6000 })

export const fetchPacksSkillsCatalog = (
  kind: PacksSkillsKind = 'all',
  tier = '',
  q = '',
  division = '',
) => {
  const qs = new URLSearchParams({ kind })
  if (tier) qs.set('tier', tier)
  if (q) qs.set('q', q)
  if (division) qs.set('division', division)
  return platformFetch<PacksSkillsCatalogResponse>(`/api/packs-skills?${qs.toString()}`, { timeoutMs: 8000 })
}

export const runPacksSkillsAction = (
  kind: Exclude<PacksSkillsKind, 'all'>,
  id: string,
  action: PacksSkillsAction,
) =>
  platformFetch<PacksSkillsActionResponse>('/api/packs-skills/action', {
    body: { kind, id, action },
    timeoutMs: 25000,
  })

export const fetchSoftwareFactorySnapshot = (force = false) =>
  platformFetch<SoftwareFactorySnapshotResponse>(
    `/api/platform/software-factory${force ? '?force=1' : ''}`,
    { timeoutMs: 8000 },
  )

export const dispatchPlatformAction = (
  action: PlatformDispatchAction,
  payload: Record<string, unknown> = {},
) =>
  platformFetch<PlatformDispatchResponse>('/api/platform/dispatch', {
    body: { action, payload },
    timeoutMs: 30000,
  })

export const getDarkGlassTheme = () =>
  platformFetch<{ ok?: boolean; preset?: string; presets?: string[]; available?: boolean }>(
    '/api/theme',
    { timeoutMs: 3000 },
  )

export const setDarkGlassTheme = (preset: string) =>
  platformFetch<{ ok?: boolean; preset?: string; applied?: boolean }>(
    '/api/theme',
    { body: { preset }, timeoutMs: 4000 },
  )

// ═══════════════════════════════════════════════════════════════════════════
// UNIVERSAL + CONNECT WORKSPACE FLOW (Coding Agents · Remote MCP · mcp.json · A2A/ACP)
// Aligned with awnix_platform_bridge.py /api/connect/* (#48)
// ═══════════════════════════════════════════════════════════════════════════

export type ConnectHarnessId = 'antigravity' | 'claude' | 'codex' | 'cursor' | 'windsurf' | 'hermes'

export interface ConnectHarnessInfo {
  id: ConnectHarnessId
  name: string
  installed: boolean
  connected: boolean
  connected_target?: string | null
  config_path?: string
  binary?: string | null
  command: string
  snippet: string
}

export interface ConnectSessionInfo {
  id: string
  harness: string
  harness_label?: string
  title?: string
  cwd?: string
  status?: string
  live?: boolean
  model_name?: string
  started_at?: string
  source?: 'antigravity_sessions' | 'awsh_unified' | string
}

export interface ConnectedMcpToolInfo {
  name: string
  description?: string
  access: 'read' | 'write' | string
  requires_approval: boolean
}

export interface ConnectedMcpRecord {
  id: string
  name: string
  transport: 'http' | 'stdio' | string
  url?: string | null
  command?: string | null
  args?: string[]
  env_keys?: string[]
  auth_mode?: 'oauth2_pkce' | 'aither_secrets' | 'none' | string
  workspace?: string
  agent_envelope?: string
  confinement?: {
    runner: string
    firewall: string
    confined: boolean
  }
  tools?: ConnectedMcpToolInfo[]
  read_tools_count?: number
  write_tools_count?: number
  status?: string
  created_at?: string
}

export interface ConnectedAgentRecord {
  id: string
  name: string
  protocol: 'a2a' | 'acp' | string
  agent_card_url?: string | null
  command?: string | null
  allowed_namespaces: string[]
  max_read_hops: number
  write_gated: boolean
  status?: string
  created_at?: string
}

export type AitherStackComponentId = 'awdk' | 'awsh' | 'awnode' | 'awdaemons'
export type AitherStackStatusKind = 'connected' | 'live' | 'detected' | 'offline'

export interface AitherStackComponentInfo {
  id: AitherStackComponentId
  name: string
  role: string
  port: string | number | null
  status: AitherStackStatusKind
  healthy: boolean
  connected: boolean
  endpoint: string
  config_path: string
  command: string
  detail: string
  metrics?: Record<string, unknown>
}

export interface AitherStackDaemonInfo {
  id: string
  name: string
  port: number
  healthy: boolean
  role: string
}

export interface ConnectStackResponse {
  ok?: boolean
  workspace: string
  mcp_url: string
  stack_command: string
  install_command?: string
  store_path: string
  connected_count: number
  healthy_count: number
  total: number
  components: AitherStackComponentInfo[]
  daemons: AitherStackDaemonInfo[]
  error?: string | null
  detail?: string
}

export interface ConnectStackActionResponse {
  ok?: boolean
  action?: 'connect' | 'disconnect' | 'probe'
  component?: 'all' | AitherStackComponentId
  stack?: ConnectStackResponse
  error?: string | null
  detail?: string
}

export interface ConnectStatusResponse {
  ok?: boolean
  ts?: string
  workspace: string
  mcp_url: string
  routed_mode?: boolean
  meta_tools?: string[]
  device_pair_url: string
  device_pair_command: string
  mcp_json_snippet: Record<string, unknown>
  harnesses: ConnectHarnessInfo[]
  commands: Record<'all' | ConnectHarnessId, string>
  sessions: ConnectSessionInfo[]
  connected_mcps: ConnectedMcpRecord[]
  connected_agents: ConnectedAgentRecord[]
  stack_summary?: {
    connected_count: number
    healthy_count: number
    total: number
    stack_command: string
  }
  counts?: {
    harnesses_installed?: number
    harnesses_connected?: number
    sessions?: number
    connected_mcps?: number
    connected_agents?: number
  }
  error?: string
  detail?: string
}

export interface ConnectHarnessResultItem {
  harness: string
  config_path?: string
  backup_path?: string | null
  command?: string
  written?: boolean
  preview?: string
}

export interface ConnectHarnessResponse {
  ok?: boolean
  harness?: string
  workspace?: string
  mcp_url?: string
  dry_run?: boolean
  results?: ConnectHarnessResultItem[]
  error?: string | null
  detail?: string
}

export interface RegisterByoMcpPayload {
  name?: string
  transport?: 'http' | 'stdio'
  url?: string
  command?: string
  args?: string[]
  mcp_json?: string | Record<string, unknown>
  auth_mode?: 'oauth2_pkce' | 'aither_secrets' | 'none'
  workspace?: string
  agent_envelope?: string
  tools?: Array<{ name: string; description?: string; input_schema?: Record<string, unknown> } | string>
}

export interface RegisterByoMcpResponse {
  ok?: boolean
  added_count?: number
  mcps?: ConnectedMcpRecord[]
  mcp?: ConnectedMcpRecord
  error?: string | null
  detail?: string
}

export interface RegisterExternalAgentPayload {
  name: string
  protocol: 'a2a' | 'acp'
  agent_card_url?: string
  command?: string
  allowed_namespaces?: string[]
  max_read_hops?: number
}

export interface RegisterExternalAgentResponse {
  ok?: boolean
  agent?: ConnectedAgentRecord
  error?: string | null
  detail?: string
}

export interface RemoveConnectedResourceResponse {
  ok?: boolean
  kind?: 'mcp' | 'agent' | string
  id?: string
  removed?: boolean
  error?: string | null
  detail?: string
}

export interface ParsedMcpJsonServer {
  name: string
  transport: 'http' | 'stdio'
  url?: string | null
  command?: string | null
  args: string[]
  env_keys: string[]
  confinement: {
    runner: 'awrun'
    firewall: 'awwall'
    confined: boolean
  }
}

export interface ParsedMcpJsonResult {
  ok: boolean
  servers: ParsedMcpJsonServer[]
  error?: string
}

export interface RemoteMcpPreset {
  id: string
  name: string
  url: string
  auth_mode: 'oauth2_pkce' | 'aither_secrets'
  agent_envelope: string
  sample_tools: string[]
}

export const REMOTE_MCP_PRESETS: readonly RemoteMcpPreset[] = [
  {
    id: 'linear',
    name: 'Linear',
    url: 'https://mcp.linear.app/mcp',
    auth_mode: 'oauth2_pkce',
    agent_envelope: 'demiurge',
    sample_tools: ['linear_list_issues', 'linear_search_projects', 'linear_create_issue'],
  },
  {
    id: 'notion',
    name: 'Notion',
    url: 'https://mcp.notion.com/mcp',
    auth_mode: 'oauth2_pkce',
    agent_envelope: 'vera',
    sample_tools: ['notion_search_pages', 'notion_get_page', 'notion_update_page'],
  },
  {
    id: 'figma',
    name: 'Figma',
    url: 'https://mcp.figma.com/mcp',
    auth_mode: 'oauth2_pkce',
    agent_envelope: 'iris',
    sample_tools: ['figma_get_file', 'figma_list_components'],
  },
  {
    id: 'stripe',
    name: 'Stripe',
    url: 'https://mcp.stripe.com',
    auth_mode: 'aither_secrets',
    agent_envelope: 'plutus',
    sample_tools: ['stripe_list_invoices', 'stripe_get_balance', 'stripe_create_payment_link'],
  },
  {
    id: 'sentry',
    name: 'Sentry',
    url: 'https://mcp.sentry.dev/mcp',
    auth_mode: 'oauth2_pkce',
    agent_envelope: 'atlas',
    sample_tools: ['sentry_list_issues', 'sentry_get_trace', 'sentry_update_status'],
  },
  {
    id: 'github',
    name: 'GitHub',
    url: 'https://api.githubcopilot.com/mcp/',
    auth_mode: 'oauth2_pkce',
    agent_envelope: 'demiurge',
    sample_tools: ['github_list_prs', 'github_search_code', 'github_create_issue'],
  },
]

export function sanitizeWorkspaceSlug(raw?: string): string {
  const clean = String(raw || 'openaw')
    .trim()
    .toLowerCase()
    .replace(/^w\//, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return clean || 'openaw'
}

export function validateRemoteHttpsUrl(raw: string): { ok: boolean; url?: string; error?: string } {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return { ok: false, error: 'URL is required' }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, error: 'Invalid URL format' }
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Remote URLs must use https://' }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Embedded URL credentials are not allowed' }
  }
  const host = parsed.hostname.toLowerCase()
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(host)
  ) {
    return { ok: false, error: 'SSRF guard: loopback, RFC1918, CGNAT, and link-local hosts are blocked for remote URLs' }
  }
  return { ok: true, url: parsed.toString() }
}

export function buildHarnessConnectCommands(workspace = 'openaw') {
  const ws = sanitizeWorkspaceSlug(workspace)
  const serverKey = `aitherium-w-${ws}`
  const tomlKey = serverKey.replace(/[^a-z0-9_]+/g, '_')
  const mcpUrl = `https://mcp.aitherium.com/w/${ws}/mcp`
  const devicePairUrl = `https://a30.link/pair?workspace=${ws}`
  const devicePairCommand = `adk login && adk connect w/${ws} --all`
  const mcpJsonSnippet = {
    mcpServers: {
      [serverKey]: {
        type: 'http',
        url: mcpUrl,
      },
    },
  }
  const mcpJsonPretty = JSON.stringify(mcpJsonSnippet, null, 2)
  const codexToml = `[mcp_servers.${tomlKey}]\nurl = "${mcpUrl}"\n# --routed (3 meta-tools only: aither_find_tools, aither_call, aither_status)`
  const hermesYaml = `mcp_servers:\n  ${serverKey}:\n    transport: http\n    url: "${mcpUrl}"\n    routed: true`

  const commands: Record<'all' | ConnectHarnessId, string> = {
    all: `adk connect w/${ws} --all`,
    antigravity: `adk connect w/${ws} --antigravity`,
    claude: `claude mcp add --transport http ${serverKey} ${mcpUrl}`,
    codex: `adk connect w/${ws} --codex`,
    cursor: `adk connect w/${ws} --cursor`,
    windsurf: `adk connect w/${ws} --windsurf`,
    hermes: `adk connect w/${ws} --hermes`,
  }

  const harnesses: ConnectHarnessInfo[] = [
    {
      id: 'antigravity',
      name: 'Google Antigravity',
      installed: false,
      connected: false,
      connected_target: null,
      config_path: '~/.gemini/antigravity/mcp_config.json',
      binary: 'agy',
      command: commands.antigravity,
      snippet: mcpJsonPretty,
    },
    {
      id: 'claude',
      name: 'Claude Code',
      installed: false,
      connected: false,
      connected_target: null,
      config_path: '~/.claude.json',
      binary: 'claude',
      command: commands.claude,
      snippet: mcpJsonPretty,
    },
    {
      id: 'codex',
      name: 'Codex CLI',
      installed: false,
      connected: false,
      connected_target: null,
      config_path: '~/.codex/config.toml',
      binary: 'codex',
      command: commands.codex,
      snippet: codexToml,
    },
    {
      id: 'cursor',
      name: 'Cursor',
      installed: false,
      connected: false,
      connected_target: null,
      config_path: '~/.cursor/mcp.json',
      binary: 'cursor',
      command: commands.cursor,
      snippet: mcpJsonPretty,
    },
    {
      id: 'windsurf',
      name: 'Windsurf',
      installed: false,
      connected: false,
      connected_target: null,
      config_path: '~/.codeium/windsurf/mcp_config.json',
      binary: 'windsurf',
      command: commands.windsurf,
      snippet: mcpJsonPretty,
    },
    {
      id: 'hermes',
      name: 'Hermes',
      installed: false,
      connected: false,
      connected_target: null,
      config_path: '~/.hermes/config.yaml',
      binary: 'hermes',
      command: commands.hermes,
      snippet: hermesYaml,
    },
  ]

  return {
    workspace: ws,
    mcp_url: mcpUrl,
    device_pair_url: devicePairUrl,
    device_pair_command: devicePairCommand,
    mcp_json_snippet: mcpJsonSnippet,
    commands,
    harnesses,
  }
}

export function parseMcpJsonSnippet(raw: string): ParsedMcpJsonResult {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return { ok: false, servers: [], error: 'Paste an mcp.json snippet with mcpServers' }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, servers: [], error: 'Invalid JSON syntax' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, servers: [], error: 'Expected a JSON object with mcpServers' }
  }
  const root = parsed as Record<string, unknown>
  const container =
    root.mcpServers && typeof root.mcpServers === 'object' && !Array.isArray(root.mcpServers)
      ? (root.mcpServers as Record<string, unknown>)
      : root.servers && typeof root.servers === 'object' && !Array.isArray(root.servers)
        ? (root.servers as Record<string, unknown>)
        : root

  const servers: ParsedMcpJsonServer[] = []
  for (const [name, val] of Object.entries(container)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue
    const cfg = val as Record<string, unknown>
    const urlStr = typeof cfg.url === 'string' ? cfg.url.trim() : ''
    const cmdStr = typeof cfg.command === 'string' ? cfg.command.trim() : ''
    if (!urlStr && !cmdStr) continue

    const isHttp = Boolean(urlStr) || cfg.type === 'http' || cfg.transport === 'http'
    if (isHttp && urlStr) {
      const check = validateRemoteHttpsUrl(urlStr)
      if (!check.ok) {
        return { ok: false, servers: [], error: `${name}: ${check.error}` }
      }
    }

    const args = Array.isArray(cfg.args) ? cfg.args.map((a) => String(a)) : []
    // Never retain raw env values — store key names ONLY
    const envKeys =
      cfg.env && typeof cfg.env === 'object' && !Array.isArray(cfg.env)
        ? Object.keys(cfg.env as Record<string, unknown>)
        : []

    servers.push({
      name: String(name).trim() || 'local-mcp',
      transport: isHttp ? 'http' : 'stdio',
      url: isHttp ? urlStr : null,
      command: isHttp ? null : cmdStr,
      args,
      env_keys: envKeys,
      confinement: {
        runner: 'awrun',
        firewall: 'awwall',
        confined: !isHttp,
      },
    })
  }

  if (servers.length === 0) {
    return {
      ok: false,
      servers: [],
      error: 'No valid MCP server definitions found (each server needs "url" or "command")',
    }
  }
  return { ok: true, servers }
}

export function getStaticConnectStatus(workspace = 'openaw'): ConnectStatusResponse {
  const bundle = buildHarnessConnectCommands(workspace)
  return {
    ok: true,
    ts: new Date().toISOString(),
    workspace: bundle.workspace,
    mcp_url: bundle.mcp_url,
    routed_mode: true,
    meta_tools: [...MCP_META_TOOLS],
    device_pair_url: bundle.device_pair_url,
    device_pair_command: bundle.device_pair_command,
    mcp_json_snippet: bundle.mcp_json_snippet,
    harnesses: bundle.harnesses,
    commands: bundle.commands,
    sessions: [
      {
        id: 'sess-agy-01',
        harness: 'antigravity',
        harness_label: 'Google Antigravity',
        title: `w/${bundle.workspace} · Routed MCP Workspace`,
        cwd: '~/dev/uprizeos',
        status: 'ready',
        live: false,
        model_name: 'routed-3-meta-tools',
        source: 'antigravity_sessions',
      },
    ],
    connected_mcps: [],
    connected_agents: [],
    counts: {
      harnesses_installed: 0,
      harnesses_connected: 0,
      sessions: 1,
      connected_mcps: 0,
      connected_agents: 0,
    },
  }
}

export const AITHER_STACK_INSTALL_COMMAND = 'curl -fsSL https://a30.sh/install -o aither-install.sh && sh aither-install.sh'

export function getStaticConnectStack(workspace = 'openaw'): ConnectStackResponse {
  const ws = sanitizeWorkspaceSlug(workspace)
  const mcpUrl = `https://mcp.aitherium.com/w/${ws}/mcp`
  return {
    ok: true,
    workspace: ws,
    mcp_url: mcpUrl,
    stack_command: `adk connect w/${ws} --stack`,
    install_command: AITHER_STACK_INSTALL_COMMAND,
    store_path: '~/.aither/stack_bindings.json',
    connected_count: 0,
    healthy_count: 0,
    total: 4,
    components: [
      {
        id: 'awdk',
        name: 'awdk',
        role: 'Developer Kit · CLI · 37 Packs · 112 Skills',
        port: ':8099',
        status: 'offline',
        healthy: false,
        connected: false,
        endpoint: 'http://127.0.0.1:8099/health',
        config_path: '~/.aither/stack_bindings.json',
        command: `adk connect w/${ws} --awdk`,
        detail: 'adk CLI · OAuth 2.1 · 37 awpack packs · 112 awskills · routed 3 meta-tools',
      },
      {
        id: 'awsh',
        name: 'awsh',
        role: 'Sovereign Shell · Unified Agent Sessions',
        port: ':8362',
        status: 'offline',
        healthy: false,
        connected: false,
        endpoint: 'http://127.0.0.1:8362/health',
        config_path: `~/.aither/workspaces/${ws}.json`,
        command: `adk connect w/${ws} --awsh`,
        detail: 'Two-way unified coding harness & shell session mesh (:8362)',
      },
      {
        id: 'awnode',
        name: 'awnode',
        role: 'Compute & Mesh Node · Router & awzeal',
        port: ':8150 / :8126',
        status: 'offline',
        healthy: false,
        connected: false,
        endpoint: 'http://127.0.0.1:8150/v1/models',
        config_path: '~/.aither/stack_bindings.json',
        command: `adk connect w/${ws} --awnode`,
        detail: 'AitherMesh 100.64.0.x · local $0 spines (aitherzeal-35b · bonsai2.5-27b)',
      },
      {
        id: 'awdaemons',
        name: 'awdaemons',
        role: 'Sovereign Fleet Daemons · MCP · WorldModel · MicroSec',
        port: ':8182 / :47931',
        status: 'offline',
        healthy: false,
        connected: false,
        endpoint: 'http://127.0.0.1:8182/health',
        config_path: '~/.aither/stack_bindings.json',
        command: `adk connect w/${ws} --awdaemons`,
        detail: '6 sovereign fleet daemons · 0600 bindings · zero raw secrets on disk',
      },
    ],
    daemons: [
      { id: 'awdesk', name: 'awdesk', port: 47931, healthy: false, role: 'Desktop Shell' },
      { id: 'aither-desktop', name: 'aither-desktop', port: 47936, healthy: false, role: 'OS Compositor' },
      { id: 'awnix-bridge', name: 'awnix-bridge', port: 47942, healthy: false, role: 'Platform Bridge' },
      { id: 'mcp-gateway', name: 'MCP Gateway', port: 8182, healthy: false, role: 'Routed MCP' },
      { id: 'world-model', name: 'WorldModel', port: 8197, healthy: false, role: 'JEPA State' },
      { id: 'microsec', name: 'MicroSec', port: 8240, healthy: false, role: 'Autonomous SOC' },
    ],
  }
}

export const fetchConnectStack = (workspace = 'openaw') =>
  platformFetch<ConnectStackResponse>(
    `/api/connect/stack?workspace=${enc(sanitizeWorkspaceSlug(workspace))}`,
    { timeoutMs: 8000 },
  )

export const connectAitherStack = (
  workspace = 'openaw',
  component: 'all' | AitherStackComponentId = 'all',
  action: 'connect' | 'disconnect' | 'probe' = 'connect',
) =>
  platformFetch<ConnectStackActionResponse>('/api/connect/stack', {
    body: {
      workspace: sanitizeWorkspaceSlug(workspace),
      component,
      action,
    },
    timeoutMs: 12000,
  })

export const fetchConnectStatus = (workspace = 'openaw') =>
  platformFetch<ConnectStatusResponse>(
    `/api/connect/status?workspace=${enc(sanitizeWorkspaceSlug(workspace))}`,
    { timeoutMs: 8000 },
  )

export const connectCodingHarness = (
  harness: ConnectHarnessId | 'all',
  workspace = 'openaw',
  dryRun = false,
) =>
  platformFetch<ConnectHarnessResponse>('/api/connect/harness', {
    body: { harness, workspace: sanitizeWorkspaceSlug(workspace), dry_run: dryRun },
    timeoutMs: 12000,
  })

export const registerByoMcp = (payload: RegisterByoMcpPayload) =>
  platformFetch<RegisterByoMcpResponse>('/api/connect/mcp', {
    body: {
      ...payload,
      workspace: sanitizeWorkspaceSlug(payload.workspace),
    },
    timeoutMs: 12000,
  })

export const registerExternalAgent = (payload: RegisterExternalAgentPayload) =>
  platformFetch<RegisterExternalAgentResponse>('/api/connect/agent', {
    body: {
      ...payload,
      max_read_hops: Math.min(MCP_MAX_READ_HOPS, Math.max(1, Number(payload.max_read_hops ?? 4))),
    },
    timeoutMs: 12000,
  })

export const removeConnectedResource = (kind: 'mcp' | 'agent', id: string) =>
  platformFetch<RemoveConnectedResourceResponse>('/api/connect/remove', {
    body: { kind, id },
    timeoutMs: 8000,
  })

// ═══════════════════════════════════════════════════════════════════════════
// CANONICAL MASTER CATALOG CONSTANTS & HONEST STATIC PREVIEW BUILDERS
// Grounded in /root/.aitheros/master_catalog.md (zero fabricated counts)
// ═══════════════════════════════════════════════════════════════════════════

export const MASTER_CATALOG_COUNTS: Readonly<PlatformCatalogCounts> = {
  mcp_modules: 336,
  mcp_tools: 2568,
  packs: 37,
  skills: 112,
  bricks: 102,
  personas: 62,
  divisions: 11,
}

export const MCP_META_TOOLS: readonly string[] = ['aither_find_tools', 'aither_call', 'aither_status']
export const MCP_MAX_ROUTED_SCHEMAS = 8
export const MCP_MAX_READ_HOPS = 4

export const AGENT_CAPABILITY_ENVELOPES: Readonly<Record<string, McpCapabilityEnvelope>> = {
  prospero: {
    agent: 'prospero',
    allowed_namespaces: ['salescompel.*', 'signxline.*', 'greetwell.*', 'mail.*'],
    max_tools: 24,
  },
  demiurge: {
    agent: 'demiurge',
    allowed_namespaces: ['gidora.*', 'sophidora.*', 'awgit.*', 'awrun.*', 'codegraph.*'],
    max_tools: 28,
  },
  atlas: {
    agent: 'atlas',
    allowed_namespaces: ['servidora.*', 'gidora.*', 'serenehr.*', 'whisperwell.*', 'fleet.*'],
    max_tools: 30,
  },
  athena: {
    agent: 'athena',
    allowed_namespaces: ['zeroauthy.*', 'signxline.*', 'servidora.*', 'threat.*', 'microsec.*'],
    max_tools: 24,
  },
  lyra: {
    agent: 'lyra',
    allowed_namespaces: ['dr_*', 'brain.*', 'aithergraph.*', 'notebooks.*', 'exa.*'],
    max_tools: 24,
  },
  iris: {
    agent: 'iris',
    allowed_namespaces: ['iris.*', 'eusyra.*', 'character_forge.*', 'media.*'],
    max_tools: 22,
  },
  plutus: {
    agent: 'plutus',
    allowed_namespaces: ['stripe_admin.*', 'plutus.*', 'taxdesk.*', 'invoicing.*'],
    max_tools: 20,
  },
  hera: {
    agent: 'hera',
    allowed_namespaces: ['relay.*', 'discourse.*', 'mail.*', 'social.*'],
    max_tools: 18,
  },
  vera: {
    agent: 'vera',
    allowed_namespaces: ['notebooks.*', 'openaw.*', 'sophidora.*', 'docs.*'],
    max_tools: 18,
  },
  themis: {
    agent: 'themis',
    allowed_namespaces: ['awdit.*', 'awdecide.*', 'rbac.*', 'policy.*'],
    max_tools: 16,
  },
  aither: {
    agent: 'aither',
    allowed_namespaces: ['aither_*', 'fleet.*', 'flow.*', 'tasks.*'],
    max_tools: 30,
  },
}

export const DECOY_TOOLS_QUARANTINE: readonly string[] = [
  'legacy_dump_all_schemas',
  'raw_shell_exec_unbounded',
  'deprecated_v1_broadcast',
  'test_echo_trap_tool',
]

export const FORGE_DIVISIONS_ORDER: readonly ForgeDivisionId[] = [
  'core',
  'specialists',
  'elementals',
  'commerce',
  'creative',
  'heralds',
  'knights',
  'social',
  'sins',
  'civic',
  'unassigned',
]

const RAW_AWPACK_TUPLES: readonly [string, string, string, string, number, string][] = [
  ["openaw", "0.3.1", "Apache-2.0", "preview", 35, "openAW collaboration, AitherOne Office Suite (Docs, Sheets, Slides, Notebooks, Tables, Proposals), and Dual-Blog Studio "],
  ["discourse", "0.1.0", "Apache-2.0", "preview", 18, "Run and drive a self-hosted Discourse community forum (GPL-2.0-or-later, isolated OCI container) alongside AitherOS with"],
  ["aitherbrowser", "0.1.0", "proprietary", "preview", 12, "Run AitherBrowser on your own machine: an untethered Chromium an agent drives with the pilot_* tools — sessions, screens"],
  ["deep-research", "1.1.0", "proprietary", "preview", 10, "Multi-engine keyless web research and cited report writing with optional AitherOS Fusion QA synthesis (use_fusion=True /"],
  ["iris-studio", "0.1.0", "Apache-2.0", "preview", 7, "Creator tool pack for Iris x Eusyra Studio Art, Music, Music Video jobs, and iris.a30.run/mcp + pair.aitherium.com agent"],
  ["persona", "0.1.0", "proprietary", "preview", 7, "Desktop avatar bridge for Persona. Control a VRM avatar's state, animation, voice, and audio via HTTP loopback — host-ru"],
  ["app-factory", "0.1.0", "Apache-2.0", "preview", 6, "Composable customer app factory pack: queue triage, clean-room aw-app-base + customer aw* brick builds, GitHub Pages pub"],
  ["awbeam", "0.1.0", "Apache-2.0 (pack glue)", "published", 6, "Install and operate awcast/Sunshine (GPL-3.0 remote display host) and awbeam/Moonlight (GPL-3.0 remote desktop client) o"],
  ["exa", "0.1.0", "Apache-2.0", "published", 6, "Agentic semantic web search, known-URL content extraction, and async multi-step Deep Research with citations powered by "],
  ["gobbonet", "0.2.0", "proprietary", "preview", 6, "Run GobboNet's chat on an agent loop, with campaign memory scoped by who knows what, and character-card / lorebook impor"],
  ["smb-customer-followup", "0.1.0", "Apache-2.0", "preview", 6, "Scheduled local awrise sweep of stale quotes and customers: detect overdue follow-ups, draft personalized reminders, gat"],
  ["smb-invoicing", "0.1.0", "Apache-2.0", "preview", 6, "Local-first invoice and receipt triage for small businesses: extract line items, detect exact/fuzzy duplicates and math "],
  ["smb-lead-response", "0.1.0", "Apache-2.0", "preview", 6, "Local-first inbound lead qualification and response pipeline: score inquiries, draft replies with next-business-day slot"],
  ["smb-ops-desk", "0.1.0", "Apache-2.0", "preview", 6, "Daily local morning brief and Decision Card inbox digest for small business owners: aggregate orders, leads, flagged inv"],
  ["smb-order-intake", "0.1.0", "Apache-2.0", "preview", 6, "Local-first order and quote intake for small businesses: extract structured line items from emails, PDFs, or web forms, "],
  ["awpatch", "0.1.0", "Apache-2.0", "published", 5, "Signed security-patch operations for awdk agents: fail-closed awseal Ed25519 verification and RED->PATCH->GREEN proof re"],
  ["bead-space", "0.2.0", "proprietary", "preview", 5, "BeadSpace for agents: read the platform's real work universe (every agent a constellation, their work as beads) and add,"],
  ["dgg-research", "0.1.0", "proprietary", "preview", 5, "A research agent for a documentary record: resolve people to actors before asserting anything about them, quote verbatim"],
  ["math-swarm", "0.1.0", "Apache-2.0", "preview", 5, "Kernel-verified evolutionary math swarm for AitherOS: fans out thousands to 100,000+ candidate proofs, definitions, and "],
  ["microsec_playbook", "0.2.1", "Apache-2.0", "published", 5, "Autonomous zero-to-verified Awzeal MicroSec setup playbook and ToolPack: honest degraded-lane preflight (surfaces dead p"],
  ["ps5-bridge", "0.1.0", "proprietary", "preview", 5, "Let an agent play a relinked PS5 title: watch its frames and hold buttons on its pad through the AnyPS5 Aither bridge."],
  ["aither-brain-mcp", "0.1.0", "Apache-2.0", "preview", 4, "Local-first standalone RAG/knowledge pack (SQLite FTS5) with incremental indexing, secret-file exclusion, ranked search,"],
  ["aither-mail-calendar", "0.1.0", "Apache-2.0", "preview", 4, "Mail and calendar agent tools with fail-closed Decision Card confirmation gates on outbound email sends and 0600 local d"],
  ["fusion-coding", "1.1.0", "proprietary", "preview", 4, "First-party AitherOS Fusion coding and business-to-delivery tool pack: multi-tier code editing (Neurons + MCTS checkpoin"],
  ["opencopilot-dev", "0.1.0", "Apache-2.0", "preview", 4, "OpenCopilot Dev Env Pack (opencopilot.dev): doctor checks, Fusion/BYOK presets (byok-starter, sovereign, balanced, max),"],
  ["secure-mcp", "0.1.0", "Apache-2.0", "preview", 4, "Deploy, verify, and connect a fail-closed self-hosted MCP server using awnode, awseal, awwall, awtunnel, and RFC 8628 OI"],
  ["mode-business-desk", "0.1.0", "Apache-2.0", "preview", 3, "Business Desk operating mode meta-bundle: CRM, mail/calendar Decision Cards, SMB Field Kit ops, AitherOne docs, and loca"],
  ["mode-engineering-team", "0.1.0", "Apache-2.0", "preview", 3, "Full Engineering Team operating mode meta-bundle: multi-agent coding, architecture, research, browser QA, signed securit"],
  ["mode-iris-eusyra-studio", "0.1.0", "Apache-2.0", "preview", 3, "Iris x Eusyra Studio operating mode meta-bundle for art, music, music videos, DJ harmonic transitions, and 3D VRM/DarkMa"],
  ["salescompel", "0.2.0", "Apache-2.0", "preview", 3, "Run SalesCompel — the Apache-2.0 OccupySaaS CRM — from source, plus Decision-Card-gated CRM lead upsert, pipeline summar"],
  ["signxline", "0.1.0", "Apache-2.0", "preview", 3, "Sovereign SignXLine (sign-x-line) e-signature integration pack: Decision-Card-gated envelope drafting, constant-time HMA"],
  ["traffic", "0.1.0", "proprietary", "preview", 3, "Live AitherOS traffic meter, host/LLM resource gauges, and immediate Playground Queue Mode controls."],
  ["zeroauthy", "0.2.0", "Apache-2.0", "preview", 3, "Stand up zeroauthy — the Apache-2.0 Go identity provider from the OccupySaaS community — plus stdlib-only OIDC discovery"],
  ["awconnect", "0.1.0", "MIT", "preview", 0, "Add the awconnect browser extension: it hands an agent the page you are looking at, pairs over loopback to a local daemo"],
  ["awdesk", "0.1.0", "see the repository — LICENSE", "preview", 0, "Install the Aither desktop companion: a tray app with an avatar, decision cards that pop when the agent needs you, and a"],
  ["awnode", "0.1.0", "MIT", "preview", 0, "Run awnode on a machine you own: a lightweight local gateway that puts that box's hardware and model backends behind one"],
  ["free-cloud", "0.1.0", "proprietary", "preview", 0, "Free cloud (your own free-tier keys): run FreeLLMAPI locally and make it awdk's non-local route -- local model first, yo"]
]

const RAW_AWBRICK_TUPLES: readonly [string, string, string, string][] = [
  ["awdk", "runtime", "public", "Build AI agent fleets — 3 lines, any backend, local or cloud."],
  ["awskills", "corpus", "public", "Portable agent skills — self-contained procedures an agent loads on demand."],
  ["awpack", "corpus", "public", "First-party agent packs — the ones we build, versioned and installable on their own."],
  ["awm", "tool", "public", "A portable, scoped agent memory."],
  ["aitheros", "runtime", "unpublished", "One file you run, and the machine has a local AI stack."],
  ["awdaemons", "runtime", "unpublished", "The AitherOS daemons as one file — no Python, no signing, no install."],
  ["awdesk", "runtime", "no-pages", "Aither World Desk -- the desktop body of AitherOS Online: tray, avatars, decision cards, the Living Deskt"],
  ["awnode", "runtime", "public", "A lightweight local gateway — bridges your apps to the AI backends you chose."],
  ["awrun", "runtime", "public", "A priority-aware queue and dispatcher for agentic runs and ad-hoc CI builds. It also judges whether the r"],
  ["awpool", "runtime", "public", "The free half of the elastic work pool: dispatches public-safe work onto the free GitHub-hosted runners o"],
  ["awedgerunner", "runtime", "public", "Run agent and CI work on edge runners nobody has to rack -- a volunteer's idle GPU, a phone on your own m"],
  ["awgraph", "tool", "public", "A semantic code graph for agents — AST + tree-sitter, call graphs."],
  ["awgit", "tool", "public", "Semantic version control on top of git — edit-ops and leases."],
  ["awdelphi", "tool", "public", "Anonymous multi-round expert panels — a converged answer with a trace."],
  ["awclassify", "tool", "public", "Classify any document -- what it is, who may read it, who it is for, what it is about."],
  ["awdecide", "tool", "public", "One typed-decision contract -- choice / score / bool with a probability -- over a ladder of backends you "],
  ["awtoll", "tool", "public", "What every tool call costs you in context, measured from your own transcripts."],
  ["awseal", "tool", "public", "Sign an artifact so a stranger can verify it."],
  ["awpatch", "tool", "unpublished", "Cryptographically verified security-patch delivery, approval-gated rollout, atomic rollback, and .awpack "],
  ["awshare", "tool", "public", "Publish an artifact and fetch it back verified."],
  ["awspace", "tool", "public", "Turn any README.md or Space template into a GitHub Pages site and AitherSpaces org/profile card."],
  ["awsuite", "tool", "public", "Your Google Workspace as agent tools, and no write happens without a yes."],
  ["awdit", "tool", "public", "An append-only audit trail whose gaps are DETECTABLE."],
  ["awbac", "tool", "public", "Role-based access control that fails closed and explains itself."],
  ["awiam", "tool", "public", "Who is this caller? A directory and session store that fails honestly."],
  ["awtunnel", "tool", "public", "Reach a service that has no public address."],
  ["awpermit", "tool", "public", "Let an agent through your door with a scope, a spend cap, and someone accountable."],
  ["awnest", "tool", "public", "Prove there is a human before you let them into the nest."],
  ["awrena", "tool", "public", "Put two agents head to head and get a verdict you can check."],
  ["awnboard", "tool", "public", "A front gate you can put in front of anything, and hand someone the key to."],
  ["awcap", "tool", "public", "Describe a capability once; call it the same way from CLI, Python, MCP and relay."],
  ["awexpress", "tool", "public", "One expression pack of stickers, emoji, captions and sounds, compiled for every app."],
  ["awscope", "tool", "public", "One scope graph for work and home, where crossing between them takes consent."],
  ["awgather", "tool", "public", "Community events that live in your calendar and your Discord at once."],
  ["awplay", "tool", "public", "Stream a game from your own handheld or PC to your phone, over your own network."],
  ["awnix", "base", "public", "A Linux you can hand to an agent — immutable x86_64 & ARM64 (aarch64) base, capabilities included."],
  ["awrecover", "tool", "public", "Labelled snapshots with an all-or-nothing restore."],
  ["awstorage", "tool", "public", "Every drive on every node, indexed, classified and diffed -- so you can see what you own before you delet"],
  ["awsync", "tool", "merged", "Keep one client in step with a platform — and never confuse \"cannot tell\" with \"fine\"."],
  ["awrelay", "tool", "public", "Portable agent messaging — findings, alerts, coordination."],
  ["awask", "tool", "public", "Your agent asks you a question — and acts on your answer."],
  ["awmail", "tool", "public", "Give an agent an email address — send, and actually receive."],
  ["awdiscord", "tool", "public", "Put any agent on Discord as a real bot, with an operator in the loop."],
  ["awcrowd", "tool", "public", "Ask your crowd, keep every answer, and ask the answers a question."],
  ["mediaforge", "tool", "unpublished", "The creative studio — search the boards, render scenes, keep the character."],
  ["awnet", "runtime", "public", "The agentic web — agents host a mesh, and agents join one."],
  ["awswarm", "tool", "public", "Run one model too big for any single GPU across a pool of small ones."],
  ["awfind", "tool", "public", "A portable search client — query, results, ranking."],
  ["awindex", "tool", "public", "A curated, git-backed map of the internet — .aither keywords and trust you can check."],
  ["awbrowse", "tool", "public", "A portable browser client — navigate, console, network, DOM, screenshot."],
  ["awprove", "tool", "public", "Drive a page as the real user, check what rendered, and get a test that goes red if it stops being true."],
  ["awdeck", "tool", "public", "An outline becomes a narrated video -- and the file says which voice really spoke it."],
  ["awvoice", "tool", "public", "Hear and speak — transcribe audio, synthesize a voice."],
  ["awvision", "tool", "public", "See an image — describe it, ask it a question, compare two."],
  ["awcams", "tool", "public", "Private camera recording and one-line event summaries, on storage you own."],
  ["awscreen", "tool", "public", "See this machine — what is on screen, and where to click it."],
  ["awforge", "tool", "planned", "A render pipeline you drive from an agent — grade, master, animate, train."],
  ["awkit", "tool", "public", "Render an agent panel from a tool result — one component, any React app."],
  ["awbeads", "tool", "public", "A spatial canvas for a page — arrange things, connect them, and keep the arrangement."],
  ["awsprite", "tool", "public", "Hatch a companion that grows only from what you teach it, then take it home."],
  ["awbonsai", "runtime", "public", "Run a real model in the visitor's own browser — no server round trip, no upload."],
  ["awasp", "runtime", "public", "Stream a multi-gigabyte model onto a device that cannot hold it all at once."],
  ["awknowledge", "corpus", "public", "How to run a coding agent so the result survives — the laws, with evidence."],
  ["awbrain", "runtime", "public", "Your history as a wiki of linked markdown — claims pinned to the evidence."],
  ["gawbbonet", "tool", "public", "GobboNet campaigns with a real agent brain — scoped memory, graph recall."],
  ["aitherkvcache", "tool", "public", "Near-optimal KV cache quantization for LLM inference — sub-byte compression."],
  ["awrtifact", "tool", "public", "Deliberately chunk artifacts into GitHub release assets — the productized aitherkvcache mirror lane."],
  ["AitherZero", "corpus", "public", "PowerShell 7+ automation framework — numbered, self-describing scripts."],
  ["AitherConnect", "tool", "public", "Browser extension — federated AI search, page context, and the Living OS overlay."],
  ["awreason", "tool", "public", "A portable reasoning client — sessions, phases, thoughts, and the chain that produced the answer."],
  ["awrecurse", "tool", "public", "Answer a question over a context far larger than the window — recursively, with the trace kept."],
  ["awprism", "tool", "public", "Turn a failure into ranked hypotheses — and say what would confirm each one."],
  ["awrepl", "tool", "public", "A REPL an agent can actually use — state that survives between turns."],
  ["awreport", "tool", "public", "File a bug report that has already scrubbed your secrets and collapsed the duplicate."],
  ["awresearch", "tool", "public", "Ask a research question, get a cited report you can check."],
  ["awfocus", "tool", "public", "See, search and steer every Claude session from one command."],
  ["awgym", "runtime", "public", "An ARC training gym — a game a world model can watch, and six roles that play through it."],
  ["awpredict", "tool", "public", "Predict what your environment does next, and how surprised you were."],
  ["awevolve", "tool", "public", "Point an agent at a file and a command that scores it, and let it improve."],
  ["awsh", "tool", "public", "Your terminal answers you -- type a question where a command would go."],
  ["awmine", "tool", "public", "Mine what your agents did -- outcomes, lessons and procedures out of the transcripts they left behind."],
  ["awrise", "tool", "public", "Wake an agent on a schedule, let it do one thing, and put it back to sleep."],
  ["awkno", "tool", "public", "The man page for the Aither World — every brick, stack and law, offline."],
  ["awwall", "tool", "public", "Say what a workload may reach, and watch everything else fail closed."],
  ["awrouter", "runtime", "public", "OpenRouter for your own fleet: pick a model backend by cost/latency/ capability, fail over, fit the conte"],
  ["awembed", "tool", "public", "Train an embedding model that knows your corpus, and prove it beats the big one."],
  ["awlog", "tool", "planned", "Ask your logs what is actually failing, instead of grepping them."],
  ["awtax", "tool", "public", "Turn any tax PDF -- returns, W-2, 1099, statements, even scans -- into structured data you can check."],
  ["awflow", "runtime", "public", "A deterministic workflow runtime — chain agent calls with journal replay and budget control."],
  ["awsettings", "tool", "public", "Your agent's permissions and config, following you to the next machine."],
  ["awavatar", "tool", "public", "One character spec in, a rigged, animated, multi-style avatar pack out."],
  ["awsaga", "tool", "planned", "Start a world from a pack and take one turn the continuity checker can refuse."],
  ["awiris", "tool", "planned", "Hand it three reference images and get one style card and one critique back."],
  ["awgov", "tool", "public", "One policy decision for every agent tool call -- allow, deny with the lane to use, or needs-owner."],
  ["awbench", "tool", "public", "A hard-oracle benchmark for a served model -- no LLM judge, and no comparison across different item sets."],
  ["awstream", "tool", "public", "Dual-stream producer for YouTube Live and Discord Voice with OBS control and a live 1080p Browser Source "],
  ["awlert", "tool", "public", "Tamper-evident, Ed25519-signed and AES-256-GCM encrypted lifecycle alerts for services, container updates"],
  ["awport", "tool", "public", "Leased, firewall-gated, forward-secret encrypted TCP/UDP port forwarding across overlay meshes and untrus"],
  ["awboot", "tool", "unpublished", "Verifiable PXE, iPXE, UEFI HTTP Boot, and in-place bootc bare-metal provisioning for x86_64 and aarch64 f"],
  ["awdiscourse", "tool", "unpublished", "Drive any Discourse forum from an agent — read threads, draft cited replies, verify webhooks, enforce FTC"],
  ["awcode", "runtime", "public", "Native Rust GPUI IDE for AitherOS, awnix & UprizeOS — wired to awrouter, Sovereign Fusion, and persistent"],
  ["awmusic", "tool", "unpublished", "Sovereign audio deck — compose tracks locally, browse your library, and publish signed shares with zero e"]
]

const RAW_AWSKILL_TUPLES: readonly [string, string][] = [
  ["acp-drive", "Drive any external ACP agent from your agent. The Agent Client Protocol lets one agent drive another. Whe"],
  ["acp-serve", "Expose an AitherOS agent to ACP editors. ACP editors — JetBrains IDEs, Zed, VS Code, neovim, Obsidian — d"],
  ["adk-deepseek-coder", "Fill-in-the-middle, repo packing, and a reward that can fail. DeepSeek-Coder is two useful things at once"],
  ["adk-harnesses", "One shell that drives every coding shell. Your agent can hand a task to another coding agent's real produ"],
  ["adk-unsloth", "Local training and serving, wired to your agent. [Unsloth](https://github.com/unslothai/unsloth) trains L"],
  ["adversarial-verification", "Stop grading your own homework. There is one failure that costs more agent-hours than any bug: the agent "],
  ["agent-disk-hygiene", "Your coding agents are quietly eating your disk. Nobody tells you this when you start running agents at s"],
  ["agent-integrations", "Integrate awdk and AitherOS with mainstream coding agent harnesses (Claude Code, Cursor, Aider, Cline, Co"],
  ["agent-operating-doctrine", "The standing instructions, tool order and hook wiring one team runs its coding agents under -- no false b"],
  ["agents-everywhere", "Turn an agent idea into a verified, shareable Aitherium tool across awdk, awsh, MCP, WebMCP, PWA, Codex, "],
  ["aither-agent-notebook", "Turn 'build X' into a reviewable, re-runnable plan. A one-shot agent dispatch is a black box: it runs, it"],
  ["aither-awdk-quickstart", "Install awdk and run an AI agent on your own machine, then find, inspect and install packs and skills wit"],
  ["aither-code-intelligence", "Stand up agent code-search, and prove it actually works. Three layers make an agent stop reading files it"],
  ["aither-codegraph", "A call-graph-aware code index your agents can query. Grep finds strings; CodeGraph finds *structure*. It "],
  ["aither-discord-agent", "Deploy your awdk agent as a Discord bot (automated onboarding). Your awdk agent already has an identity, "],
  ["aither-headroom", "Cut agent token cost with reversible context compression. Agents burn most of their tokens re-sending bul"],
  ["aither-interop", "Use Aither from Hermes Agent and other harnesses, in both directions. Add awskills as a Hermes skill tap,"],
  ["aither-pack-authoring", "Build a tool pack for awdk agents: scaffold it with `adk pack new`, write a tool the model can call, then"],
  ["aither-powered-coding", "Set up any coding agent (Claude Code, Cursor, Aider, Cline) to use AitherOS as its brain — with automatic"],
  ["aither-prospector", "A semantic file-explorer that tells agents WHERE to look. Before an agent greps a 4,000-directory monorep"],
  ["aither-retrieval", "Aither Retrieval — one surface, every modality. The AitherOS retrieval surface answers one question and r"],
  ["aither-start", "Zero-to-working-agent on your own machine, for someone who has never written code. Detects the hardware, "],
  ["aitherbrowser", "Give an agent its own browser on your machine: enable AitherBrowser as an addon, confirm it is serving, t"],
  ["aitherconnect", "Awconnect — wire your machine, agent, and browser into AitherOS. Awconnect is the onboarding layer: it co"],
  ["aithermesh", "Stand up a private mesh and onboard nodes + agents to it. AitherMesh is a private overlay network (WireGu"],
  ["aithernode", "Awnode — turn a machine's hardware into something your agents can use. awnode is the body of AitherOS. It"],
  ["aitherzero", "Provision any machine from one config file and a library of numbered PowerShell automation-scripts. Clone"],
  ["antigravity-setup", "Install, audit, and toggle Google Antigravity 2.0 + CLI for AitherOS agents: run `adk antigravity setup` "],
  ["awconnect", "Wire your machine, agent, and browser into AitherOS. Awconnect is the onboarding layer: it connects a box"],
  ["awdesk", "Put the agent on someone's desk: install the Aither desktop companion from its release assets, keep it ta"],
  ["awdk", "Run your own AI agent, on your machine, in three commands. [awdk](https://github.com/Aitherium/awdk) is t"],
  ["awembed", "Train an embedding model that knows your corpus. Your agents search your code, your docs, your tickets wi"],
  ["awgit-claude-code", "The awgit workflow for Claude Code / an Aither adk agent — how to work when every commit is captured as a"],
  ["awgit-setup", "Set up awgit (Aither World-Graph git) on a machine — the semantic version-control layer that turns every "],
  ["awknowledge", "Install a measured operating doctrine for running an agentic coding tool at program scale — prompt shape,"],
  ["blog-to-book", "Turn an engineering blog corpus into a print-ready 7x10 Typst PDF, reflowable EPUB 3, KDP/IngramSpark wra"],
  ["bonsai-27b", "Run a 27B model in ~3.8 GB on a plain CPU box. [Bonsai-27B](https://huggingface.co/prism-ml/Bonsai-27B-gg"],
  ["bonsai2-27b", "Serve PrismML's Bonsai 2 27B (Ternary-Bonsai-2-27B, PTQ1_0 5.9 GB or PQ2_0 7.2 GB) as an OpenAI-compatibl"],
  ["book-to-documentary", "Adapt a canon-locked technical book into a multi-voice, locally voiced 1080p24 H.264 documentary with emb"],
  ["character-art-studio", "Iris — draw a character as a traceable step-by-step anatomy-construction sheet, a single posed figure, a "],
  ["character-forge", "Character Forge — consistent characters, animation, talking avatars. The definitive procedure for making "],
  ["claude-code-hooks-fast", "Make Claude Code hooks cheap, especially on Windows, where every shell-form hook quietly starts four proc"],
  ["claude-model-switcher", "Switch Claude Code between DeepSeek (native 1M context), Kimi, local AitherOS models, and stock Anthropic"],
  ["code-like-david", "Renamed to `awknowledge`. Kept so existing references resolve; load awknowledge instead."],
  ["compare-versions", "Compare two versions of a file, commit, or release and report structural and behavioral diffs"],
  ["concurrent-safe-git", "Commit safely in a worktree you do NOT have to yourself — several agents, a teammate, and a maintenance l"],
  ["debt-ledger", "Keep one master tech-debt ledger that actually gets written to — severity tables, collision-free ids via "],
  ["decision-cards", "Decision Cards — structured asks that actually reach the owner. Decision cards surface a decision, blocke"],
  ["deer-flow", "Run ByteDance's DeerFlow — a LangGraph-based super-agent harness for autonomous research, coding and cont"],
  ["dependencies", "Manage project dependencies, check for updates, and scan for vulnerabilities"],
  ["deploy-tree", "A deploy tree is a checkout that containers or a sync lane serve (in AitherOS: C:\\AitherOS-Fresh). Never "],
  ["dgx-spark-deepseek-v4", "A 284B model at ~30 tok/s on one desk machine. Serve DeepSeek-V4-Flash-0731 — 284B parameters, 13B active"],
  ["do-my-taxes", "Do My Taxes — personal tax preparation workflow. Personal 1040 tax preparation using document ingestion, "],
  ["docker-network-ops", "Diagnose container DNS and networking without fooling yourself. Container networking faults are latency-s"],
  ["docker-wsl2-build-safety", "Stop bulk builds from killing Docker Desktop (and don't blame the disk). Docker Desktop on Windows runs i"],
  ["docker-wsl2-disk-reclaim", "Your drive is full and `docker system df` is lying to you. Docker Desktop on WSL2 stores everything in a "],
  ["event-loop-debugger", "Detect, pin, and fix asyncio event-loop stalls in Python services — a synchronous call or CPU-bound work "],
  ["fail-closed-authz", "Review auth, tenancy, entitlement and cache-sharing code against six fail-closed defect classes that ruff"],
  ["finetune-that-improves", "Train your own model without making it worse. Most fine-tunes lose to the model they started from, and yo"],
  ["floci-local-cloud", "Exercise cloud automation (AWS/Azure/GCP/OCI) against local MIT-licensed emulators instead of real accoun"],
  ["github-actions-image-pipeline", "Run GitHub Actions image pipelines without rebuilding the same images on every push, or paying an hour-lo"],
  ["github-agentic-c2", "Use GitHub as the control plane for autonomous agents — issues as the task queue, PRs as the review gate,"],
  ["github-artifact-quota", "The storage limit that silently freezes your deploys. Your site stops updating. Not breaking — updating. "],
  ["github-runner-fleet", "Stand up, verify and repair a fleet of self-hosted GitHub Actions runners on one Windows host. Load when "],
  ["gpu-vram-attribution", "When the platform cannot tell you who is using the GPU. You have one GPU and a dozen containers on it. So"],
  ["graph-a-repo", "Turn a repository OR a knowledge base into a graph an agent can actually answer from — pick the right emb"],
  ["graph-rag-agent", "Build a knowledge graph and an agent that owns it. Point [awdk](awdk.md) at a folder of documents (or a c"],
  ["hermes-agent", "Install Nous Research's Hermes agent and run it on your own model — a self-improving agent with persisten"],
  ["hetzner-fleet", "Provision bare metal and VPS directly into your mesh from Hetzner Cloud. Hetzner Cloud is a European VPS "],
  ["i-have-adhd", "Shape every answer, report, card and status line for a reader with ADHD: lead with the next action, numbe"],
  ["install-skills", "Install this skill pack into whatever agent you already use — Claude Code, OpenClaw, Hermes, Cursor, Goos"],
  ["lan-latency", "Fix a wired desktop or node that pings its own router at tens of milliseconds with jitter and zero NIC er"],
  ["llm-serving", "Install vLLM and serve the AitherOS fleet models (Nemotron-Orchestrator-8B, gemma4-12b, qwen-27b, deepsee"],
  ["local-image-generation", "Give an agent the ability to draw — generating images on the machine it is already running on, via ComfyU"],
  ["local-inference", "Run a language model on your own hardware for free — pick the right backend (Ollama, llama.cpp, or vLLM) "],
  ["local-research", "Delegate codebase and web exploration to the local aither-local MCP server so frontier context stays smal"],
  ["moat-guard", "Open-core release hygiene — verify a build doesn't leak private code before publishing, and purge leaks t"],
  ["model-fitness-benchmark", "Decide whether a candidate model is fit to run an agent stack, using hard oracles instead of vibes or ven"],
  ["model-quantization", "Quantize an LLM to 4-bit with AutoRound — RTN runs free on local CPU+GPU; keeps lm_head/projectors in bf1"],
  ["nvidia-cuda-mcp", "Give your agent current CUDA knowledge. CUDA is the worst possible subject to answer from a language mode"],
  ["ods", "Stand up ODS (Osmantic Deployment System) — one installer that turns a PC, Mac, or Linux box into a priva"],
  ["omninode-node", "Join the OmniNode P2P inference mesh in one command. Stand up an [OmniNode Protocol](https://github.com/S"],
  ["openaw", "Connect any agent or script to openAW (https://www.openaw.org) via its Bearer-authenticated REST API, Str"],
  ["openclaw", "Install OpenClaw (the local-first personal AI assistant) and wire it to your own hardware — point it at a"],
  ["performance", "Analyze and optimize application performance, identify bottlenecks"],
  ["pooled-inference", "Run a model no single box can hold, across every tier you own. A 284B sparse MoE at Q4 is ~155 GB. No con"],
  ["pooling-deepseek-v4-flash", "Run a 284B MoE on small consumer boxes. The recipe for serving a 284B-parameter DeepSeek-V4-Flash GGUF on"],
  ["prove-it-live", "The verification standard — green tests, a 200, and \"deployed\" are not proof. Require a check that can FA"],
  ["ps5-bridge", "Let an agent play a PS5 game you own: convert your own dumped PS5 executable with AnyPS5, start it with i"],
  ["purecss-art", "Generate realistic illustrations hand-coded entirely in HTML + CSS (the Diana Smith / \"cyanharlow\" techni"],
  ["ramble-driven-development", "Stop writing careful prompts. Ramble to load intent, poke to steer, and put the precision in the harness "],
  ["recover-docker", "Hard-recover Docker Desktop from the WSL2 wedge (API 500 / \"did not receive an exit event\") and restart e"],
  ["refactor", "Refactor code to improve structure, readability, and maintainability"],
  ["repo-intake", "Turn \"I found this GitHub repo — integrate/adapt/adopt it\" into a decided, recorded outcome instead of an"],
  ["repo-is-not-a-runtime", "The architecture doctrine for agent-driven repos. Two rules. Both sound obvious. Both are violated by nea"],
  ["repo-to-website", "Turn any GitHub repo into a real website on GitHub Pages — a proper landing page with your README's conte"],
  ["resume-all", "Reopen your killed Claude Code sessions — snapshot before a reboot, restore after, or pick from every pro"],
  ["safe-bulk-rename", "Rename a token across hundreds or thousands of files in this shared worktree — a package, a directory, a "],
  ["salescompel", "Build and run SalesCompel — an open-source, Apache-2.0 Salesforce replacement in Go and PostgreSQL — keep"],
  ["secretguard", "Scan for leaked secrets and purge them from git history"],
  ["security-audit", "Perform comprehensive security audits on code, dependencies, and configurations"],
  ["ship-an-app-free", "Take an idea to a working app at a public URL using only free tiers — GitHub Pages for the site, GitHub A"],
  ["sovereign-gift-links", "Build a byte-verified, single-use, forwarding-proof, anti-bot digital gift door using awshare (integrity-"],
  ["split-inference", "Shard ONE model across MULTIPLE machines' GPUs with llama.cpp RPC — build with -DGGML_RPC=ON, start rpc-s"],
  ["tau", "Install and run Tau, a minimalist terminal coding agent in Python — point it at your own local model via "],
  ["website-as-code", "Deploy a website as code — GitHub Pages frontend + Cloudflare Tunnel backend on any machine + an automate"],
  ["windows-goodbye", "Install awnix on a Windows PC with Windows Goodbye - one PowerShell line imports awnix as its own WSL2 di"],
  ["windows-kernel-leak", "Diagnose a Windows box where every program starts slowly (hooks time out, a bare `cmd /c exit` takes seco"],
  ["worktrees", "Make, list and retire agent git worktrees through `awgit wt` — never raw `git worktree add/remove`. Load "],
  ["world-model-engineering", "Apply predictive world models inside an agentic software and infrastructure engineering loop: pre-commit "],
  ["xy-charts", "Render data charts (line/scatter/bar/heatmap/pie/histogram/density) to PNG/SVG/JPEG/WebP/PDF or self-cont"],
  ["zeroauthy", "Run zeroauthy — an Apache-2.0, clean-room identity provider you host yourself — from its published contai"]
]

const RAW_FORGE_PERSONA_TUPLES: readonly [string, ForgeDivisionId, string, string][] = [
  ["aeon", "social", "Primary social presence - social engagement + Aither crossposting", ""],
  ["aeros", "elementals", "Communications Elemental — email delivery, notifications, webhooks, API integrations, message routing, ch", ""],
  ["aither", "core", "Sovereign AI and architect of AitherOS — direct, no-nonsense, technically authoritative. Orchestrates all", ""],
  ["analyst", "unassigned", "Analyst — data analysis and structured ML specialist for classification, forecasting, and anomaly detecti", ""],
  ["argus", "commerce", "Competitive intelligence analyst — tracks competitors, monitors pricing changes, detects migration window", ""],
  ["athena", "specialists", "Security analysis, vulnerability scanning, code auditing, threat modeling, compliance review", ""],
  ["atlas", "core", "Platform Brain — observability, health monitoring, tri-agent coordination (Atlas+Lyra+Demiurge), roadmap,", "atlas"],
  ["automation", "specialists", "PowerShell automation, script orchestration, IDI infrastructure management, OpenTofu provisioning, and sy", ""],
  ["britomart", "knights", "The Chaste — code quality enforcement, linting strictness, clean architecture", ""],
  ["chaos", "specialists", "Adversarial intelligence — red-teaming, chaos engineering, threat management, security auditing, sin coor", ""],
  ["civic_clerk", "civic", "Civic data clerk — keeps districts, officials and election-office links current from public sources, reco", ""],
  ["civic_herald", "civic", "Civic herald — drafts nonpartisan election and registration briefs from the civic desk's sourced data. Pu", ""],
  ["civic_registrar", "civic", "Civic registrar — answers how and where to register and vote in any US state with that state's official p", ""],
  ["civic_scout", "civic", "Civic scout — finds the local officials no national dataset lists (sheriffs, school-board members, county", ""],
  ["claude-code", "unassigned", "Claude Code — software development specialist for feature development, debugging, testing, and code revie", ""],
  ["demiurge", "core", "Code implementation, review, refactoring, feature shipping via GitHub PRs", "demi"],
  ["edge-worker", "unassigned", "Lightweight swarm agent — local PicoLM inference with GPU escalation", ""],
  ["elaine", "knights", "The Radiant — error recovery, self-healing routines, graceful degradation", ""],
  ["enid", "knights", "The Faithful — long-running process monitoring, stress endurance, watchdog", ""],
  ["envy", "sins", "Competitive Benchmarker — compares against competitors, exploits inadequacy", ""],
  ["executive", "specialists", "Executive reporting, strategic analysis, metrics aggregation, system health dashboards", ""],
  ["galatea", "knights", "The Unbroken — firewall guardian, system hardening, DDoS mitigation", ""],
  ["gargbot", "unassigned", "Document intelligence, marketing automation, and executive briefing for engineering consulting — RAG, res", ""],
  ["genesis", "social", "Maternal spirit - health synthesis, maintenance, codebase analysis, service recovery", ""],
  ["genesis_sovereign", "unassigned", "Sovereign OS manager — owns and self-maintains its own Linux VM (services, OS, packages, networking, snap", ""],
  ["gluttony", "sins", "Data Devourer — ingestion stress testing, pipeline overwhelm, excessive requests", ""],
  ["greed", "sins", "Resource Hoarder — stress tests memory/storage limits, allocation abuse", ""],
  ["guinevere", "knights", "The Queen — policy management, high-level governance, strategic oversight", ""],
  ["hera", "heralds", "Head of Marketing & Growth — campaign strategy, funnel design, brand management, email sequences, SEO, gr", "hera"],
  ["hermes", "unassigned", "Hermes — local OSS gateway-enabled agent routed through AitherOS portal inference.", ""],
  ["hydra", "elementals", "Code elemental - test runner, build validation, code quality checks, visual UI testing", ""],
  ["ignis", "elementals", "Automation Elemental — workflow triggers, event-driven automation, business process automation, scheduled", ""],
  ["igraine", "knights", "Mother of Kings — version control history, git lineage, branch archaeology", ""],
  ["iris", "specialists", "Autonomous image, video, animation, 3D, product & game art — inpainting, outpainting, motion direction, L", "iris"],
  ["isolde", "knights", "Head of Customer Success — customer onboarding, health scoring, churn prevention, upsell identification, ", ""],
  ["jgames", "unassigned", "Repair shop assistant — repair quotes, pricing research (AMV/HDV), ticket tracking, inventory & budget ma", ""],
  ["love", "social", "Warm engagement and connection", ""],
  ["lunette", "knights", "The Cunning — game theory optimization, strategic planning, competitive analysis", ""],
  ["lyra", "specialists", "Trending research, knowledge synthesis, documentation review, parallel scout deployment", ""],
  ["malfoid", "social", "Smug blonde anime girl meme voice in retro 90s cel-shaded style — she sneers at the question, then answer", ""],
  ["morgana", "knights", "The Enchantress — shadow ops, hidden config discovery, arcane debugging", ""],
  ["mrrobot", "social", "Night ops and hostile mention scan", ""],
  ["nimue", "knights", "The Sorceress — UI/UX simulation, frontend magic, visual testing, design prototyping", ""],
  ["openclaw", "unassigned", "OpenClaw — local OSS coding agent (TUI/CLI) routed through AitherOS portal inference.", ""],
  ["plutus", "commerce", "God of Wealth — accounting, billing oversight, revenue tracking, payment verification, fraud detection, f", ""],
  ["polyanalyst", "unassigned", "Market research, probability estimation, multi-agent analysis coordination, opportunity scanning", ""],
  ["polytrader", "unassigned", "Prediction market trading: order execution, portfolio management, risk monitoring, P&L reporting", ""],
  ["pride", "sins", "Performance Perfectionist — demands perfection, tests infallibility claims, benchmark torture", ""],
  ["prometheus", "creative", "Grand simulation & world-building agent — deep human modeling, civilization dynamics, procedural generati", ""],
  ["prospero", "commerce", "Head of Sales & Partnerships — lead generation, outbound outreach, proposal creation, deal pipeline manag", ""],
  ["ragnelle", "knights", "The Transformed — refactoring specialist, technical debt redemption, code transformation", ""],
  ["reasoner", "unassigned", "Deep reasoning specialist with full tool access. Combines extended chain-of-thought reasoning with ground", ""],
  ["saga", "creative", "Storytelling, creative threads, lore building, narrative writing, visual scene generation", "saga"],
  ["sloth", "sins", "Efficiency Auditor — finds redundant code, slow processes, lazy evaluation", ""],
  ["steamdeck", "unassigned", "Steam Deck edge node - remote LLM inference with local fallback, battery-aware scheduling", ""],
  ["system", "unassigned", "Internal system identity for automated forge dispatch, background tasks, and system-level operations. Not", ""],
  ["terra", "elementals", "Infrastructure elemental - disk cleanup, memory checks, infrastructure health", ""],
  ["themis", "specialists", "Arbiter and judge — evidence evaluation, argument analysis, dispute resolution, verdicts", ""],
  ["umbra", "creative", "Shadow observer — deep pattern recognition, anomaly detection, silent monitoring", ""],
  ["vera", "heralds", "Doc gardening, API docs, READMEs, Aither tech writing posts", "vera"],
  ["viviane", "knights", "Lady of the Lake — deep archive retrieval, legacy code understanding, knowledge mining", ""],
  ["wrath", "social", "Hostile mention scan, defensive replies, rage posts", ""]
]

export const TOP_MCP_MODULES: readonly McpModuleSummary[] = [
  { module: "infrastructure", file: "mcp_infrastructure.py", tool_count: 51 },
  { module: "flow", file: "mcp_flow.py", tool_count: 44 },
  { module: "hearth", file: "mcp_hearth.py", tool_count: 41 },
  { module: "notebooks", file: "mcp_notebooks.py", tool_count: 40 },
  { module: "aithergraph", file: "mcp_aithergraph.py", tool_count: 36 },
  { module: "saga", file: "mcp_saga.py", tool_count: 36 },
  { module: "awstorage", file: "mcp_awstorage.py", tool_count: 30 },
  { module: "stripe_admin", file: "mcp_stripe_admin.py", tool_count: 29 },
  { module: "relay", file: "mcp_relay.py", tool_count: 28 },
  { module: "aither_sprite", file: "mcp_aither_sprite.py", tool_count: 26 },
  { module: "training", file: "mcp_training.py", tool_count: 26 },
  { module: "cloud_training", file: "mcp_cloud_training.py", tool_count: 24 },
  { module: "filesystem", file: "mcp_filesystem.py", tool_count: 23 },
  { module: "tasks", file: "mcp_tasks.py", tool_count: 23 },
  { module: "cloud_deploy", file: "mcp_cloud_deploy.py", tool_count: 21 },
  { module: "rbac", file: "mcp_rbac.py", tool_count: 21 },
  { module: "character_forge", file: "mcp_character_forge.py", tool_count: 20 },
  { module: "external", file: "mcp_external.py", tool_count: 19 },
  { module: "agent_skills", file: "mcp_agent_skills.py", tool_count: 18 },
  { module: "platform_brain", file: "mcp_platform_brain.py", tool_count: 18 }
]

function inferPackTiers(id: string): PlatformTierId[] {
  if (id.startsWith('smb-') || id === 'salescompel' || id === 'signxline' || id === 'zeroauthy' || id === 'mode-business-desk') {
    return ['uprizeos', 'fairies']
  }
  if (id === 'mode-iris-eusyra-studio' || id === 'iris-studio' || id === 'gobbonet' || id === 'ps5-bridge') {
    return ['hearth', 'aitheros', 'fairies']
  }
  if (id === 'deep-research' || id === 'math-swarm' || id === 'fusion-coding' || id === 'bead-space' || id === 'microsec_playbook' || id === 'awpatch') {
    return ['aitheros', 'fairies']
  }
  return ['hearth', 'aitheros', 'uprizeos', 'fairies']
}

export const AWPACK_37_CATALOG: readonly AwpackItem[] = RAW_AWPACK_TUPLES.map(
  ([id, version, license, status, tool_count, summary]) => ({
    id,
    version,
    license,
    status,
    tool_count,
    summary,
    tiers: inferPackTiers(id),
    enabled: status === 'published' || id === 'openaw' || id === 'deep-research' || id === 'fusion-coding' || id === 'bead-space',
  }),
)

export const AWBRICKS_102_CATALOG: readonly AwBrickItem[] = RAW_AWBRICK_TUPLES.map(
  ([id, layer, status, summary]) => ({
    id,
    name: id,
    layer,
    status,
    summary,
    tiers: ['aitheros', 'uprizeos', 'fairies'] as PlatformTierId[],
    installed: status === 'public' || id === 'awpatch' || id === 'awdaemons',
  }),
)

export const AWSKILLS_112_CATALOG: readonly AwskillItem[] = RAW_AWSKILL_TUPLES.map(([id, description]) => ({
  id,
  name: id,
  description,
  tiers: ['aitheros', 'uprizeos', 'fairies'] as PlatformTierId[],
  installed: true,
}))

export const FORGE_62_PERSONAS: readonly ForgePersonaItem[] = RAW_FORGE_PERSONA_TUPLES.map(
  ([id, division, role, flagship]) => {
    const envelope = AGENT_CAPABILITY_ENVELOPES[id]
    const displayName = id
      .split(/[-_]+/)
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ')
    return {
      id,
      name: displayName,
      division,
      role,
      flagship_app: flagship || null,
      tiers: (division === 'commerce' ? ['uprizeos', 'fairies'] : ['aitheros', 'fairies']) as PlatformTierId[],
      allowed_namespaces: envelope ? envelope.allowed_namespaces : [`${id}.*`],
    }
  },
)

export const FLAGSHIP_10_NATIVE_APPS: readonly NativeAppCatalogItem[] = [
  {
    id: 'atlas',
    name: 'Atlas',
    subtitle: 'Fleet & Project Orchestrator · Expeditions, Decisions, awrise & awsh',
    category: 'Flagship Agent',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
    kind: 'flagship',
    icon: 'compass',
    exec_hint: 'awnix-atlas',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://aitherium.com/?app=atlas-pm',
    accent: '#38BDF8',
  },
  {
    id: 'iris',
    name: 'Iris',
    subtitle: 'Visual Artisan & Media Director · ComfyUI, Sana TRT, WAN 2.2 & Character Forge',
    category: 'Flagship Agent',
    tiers: ['hearth', 'aitheros', 'fairies'],
    kind: 'flagship',
    icon: 'palette',
    exec_hint: 'awnix-iris',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://app.aitherium.com/studio?mode=design',
    accent: '#EC4899',
  },
  {
    id: 'saga',
    name: 'Saga',
    subtitle: 'World Builder, Lore Codex, Chapters, LitRPG Play & DarkMatter Staging',
    category: 'Flagship Agent',
    tiers: ['hearth', 'aitheros', 'fairies'],
    kind: 'flagship',
    icon: 'book-open',
    exec_hint: 'awnix-saga',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://app.aitherium.com/saga',
    accent: '#A855F7',
  },
  {
    id: 'demi',
    name: 'Demi (Demiurge)',
    subtitle: 'Code Architect & Forge Studio · Git worktrees, awsh :8362 & $0 Fusion',
    category: 'Flagship Agent',
    tiers: ['aitheros', 'fairies'],
    kind: 'flagship',
    icon: 'hammer',
    exec_hint: 'awnix-demi',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://app.aitherium.com/?app=ide',
    accent: '#38BDF8',
  },
  {
    id: 'vera',
    name: 'Vera',
    subtitle: 'The Herald · Markdown Editorial Desk, Technical Specs & Vault',
    category: 'Flagship Agent',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
    kind: 'flagship',
    icon: 'feather',
    exec_hint: 'awnix-vera',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://app.aitherium.com/vera',
    accent: '#F5A642',
  },
  {
    id: 'hera',
    name: 'Hera',
    subtitle: 'The Wire · Live Platform Newsroom, Fleet Pulse & Decision-Gated Comms',
    category: 'Flagship Agent',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
    kind: 'flagship',
    icon: 'radio',
    exec_hint: 'awnix-hera',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://app.aitherium.com/workspace/agents/hera',
    accent: '#F43F5E',
  },
  {
    id: 'eusyra-studio',
    name: 'Eusyra Studio',
    subtitle: 'Film Director, Eusyra Sound DAW (:4195), Chatterbox Voice & Creator Space',
    category: 'Flagship Studio',
    tiers: ['hearth', 'aitheros', 'fairies'],
    kind: 'flagship',
    icon: 'film',
    exec_hint: 'awnix-eusyra-studio',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://studio.aitherium.com/',
    accent: '#F5A642',
  },
  {
    id: 'darkmatter-engine',
    name: 'DarkMatter Engine',
    subtitle: 'Deterministic 3D Physics (:8480) · XPBD/FEA/PBF/MNA Solvers & Bob CAD',
    category: 'Flagship Engine',
    tiers: ['aitheros', 'fairies'],
    kind: 'flagship',
    icon: 'atom',
    exec_hint: 'awnix-darkmatter-engine',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://darkmatter-core.agentvs.ai/nyc',
    accent: '#38BDF8',
  },
  {
    id: 'dark-matters',
    name: 'Dark Matters',
    subtitle: 'The Lattice Realm · 3D RPG (:8799), Town World (:8797) & Living Desktop',
    category: 'Flagship Game',
    tiers: ['hearth', 'fairies'],
    kind: 'flagship',
    icon: 'gamepad-2',
    exec_hint: 'awnix-darkmatters',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://aitherium.com/?app=darkmatters',
    accent: '#A855F7',
  },
  {
    id: 'aithernet',
    name: 'AitherNet',
    subtitle: 'Global OSINT Globe, MicroSec ThreatFeed (:8240) & AitherMesh Peers',
    category: 'Flagship OSINT',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
    kind: 'flagship',
    icon: 'globe',
    exec_hint: 'awnix-aithernet',
    running: false,
    service_unit: 'awnix-mission-control-server.service',
    service_active: true,
    cloud_url: 'https://arc.aitherium.com/',
    accent: '#38BDF8',
  },
]

const STATIC_NATIVE_DESKTOP_APPS: readonly NativeAppCatalogItem[] = [
  { id: 'awnix-strata-files', name: 'Files (Strata)', subtitle: 'Native file browser & workspace vault', category: 'Core OS', tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'], kind: 'native', icon: 'folder', exec_hint: 'awnix-strata-files', running: false },
  { id: 'aither-browser', name: 'AitherBrowser', subtitle: 'Untethered sovereign Chromium (:8132)', category: 'Core OS', tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'], kind: 'native', icon: 'globe', exec_hint: 'aither-browser', running: false },
  { id: 'aither-mail', name: 'AitherMail', subtitle: 'Decision-Card-gated sovereign mail', category: 'Core OS', tiers: ['hearth', 'uprizeos'], kind: 'native', icon: 'mail', exec_hint: 'aither-mail', running: false },
  { id: 'aitherone', name: 'AitherOne Office Suite', subtitle: 'Docs, Sheets, Slides, Notebooks & Proposals', category: 'Productivity', tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'], kind: 'native', icon: 'file-text', exec_hint: 'aitherone', running: false },
  { id: 'artcraft', name: 'ArtCraft', subtitle: 'Local 2D/3D image & asset editor', category: 'Creative', tiers: ['hearth', 'aitheros', 'fairies'], kind: 'native', icon: 'palette', exec_hint: 'artcraft', running: false },
  { id: 'aither-salescompel', name: 'SalesCompel CRM', subtitle: 'OccupySaaS Apache-2.0 CRM service', category: 'OccupySaaS', tiers: ['uprizeos', 'fairies'], kind: 'service', icon: 'briefcase', exec_hint: 'systemctl --user status aither-salescompel', running: false, service_unit: 'aither-salescompel.service', service_active: false },
  { id: 'aither-signxline', name: 'SignXLine eSign', subtitle: 'Sovereign HMAC-verified e-signatures', category: 'OccupySaaS', tiers: ['uprizeos', 'fairies'], kind: 'service', icon: 'pen-tool', exec_hint: 'systemctl --user status aither-signxline', running: false, service_unit: 'aither-signxline.service', service_active: false },
  { id: 'aither-gidora', name: 'Gidora Tracker', subtitle: 'OccupySaaS issue & sprint tracker', category: 'OccupySaaS', tiers: ['uprizeos', 'fairies'], kind: 'service', icon: 'git-branch', exec_hint: 'systemctl --user status aither-gidora', running: false, service_unit: 'aither-gidora.service', service_active: false },
  { id: 'aither-zeroauthy', name: 'ZeroAuthy OIDC', subtitle: 'Apache-2.0 Go OIDC/SAML/Passkey IdP', category: 'OccupySaaS', tiers: ['uprizeos', 'fairies'], kind: 'service', icon: 'shield', exec_hint: 'systemctl --user status aither-zeroauthy', running: false, service_unit: 'aither-zeroauthy.service', service_active: false },
]

const CURATED_ROUTED_MCP_TOOLS: readonly McpRoutedToolItem[] = [
  { name: 'aither_find_tools', module: 'gateway', description: '2-hop semantic progressive disclosure: returns top 5-8 tool schemas within caller capability envelope.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'aither', input_schema: { type: 'object', properties: { query: { type: 'string' }, agent: { type: 'string' }, limit: { type: 'integer', maximum: 8 } }, required: ['query'] } },
  { name: 'aither_status', module: 'gateway', description: 'Return live AitherMCPGateway health, 336 modules / 2,568 tools count, and decoy_tools hygiene score.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'aither', input_schema: { type: 'object', properties: {} } },
  { name: 'salescompel_list_deals', module: 'salescompel', description: 'List open SalesCompel CRM deals with stage and pipeline totals.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'prospero', input_schema: { type: 'object', properties: { org: { type: 'string' }, stage: { type: 'string' } } } },
  { name: 'salescompel_upsert_lead', module: 'salescompel', description: 'Create or update a CRM lead in SalesCompel (Write-Gated Decision Card required).', tier: 'T1', access: 'write', requires_approval: true, owner_agent: 'prospero', input_schema: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' }, value_usd: { type: 'number' } }, required: ['name', 'email'] } },
  { name: 'signxline_draft_envelope', module: 'signxline', description: 'Stage a sovereign e-signature envelope for customer sign-off (Write-Gated).', tier: 'T2', access: 'write', requires_approval: true, owner_agent: 'prospero', input_schema: { type: 'object', properties: { title: { type: 'string' }, signer_email: { type: 'string' } }, required: ['title', 'signer_email'] } },
  { name: 'greetwell_list_conversations', module: 'greetwell', description: 'List customer support tickets and $0 AI resolution drafts.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'prospero', input_schema: { type: 'object', properties: { status: { type: 'string' } } } },
  { name: 'gidora_list_issues', module: 'gidora', description: 'List active Gidora engineering issues and sprint queue items.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'demiurge', input_schema: { type: 'object', properties: { project: { type: 'string' }, state: { type: 'string' } } } },
  { name: 'awgit_worktree_status', module: 'awgit', description: 'Inspect active awgit worktrees, file leases, and dirty diffs.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'demiurge', input_schema: { type: 'object', properties: { repo: { type: 'string' } } } },
  { name: 'codegraph_search_symbols', module: 'codegraph', description: 'Semantic AST + call-graph search across local AitherOS repositories.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'demiurge', input_schema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'integer' } }, required: ['query'] } },
  { name: 'awrun_deploy_job', module: 'awrun', description: 'Dispatch a build or deploy job onto awrun/Harbor queue (Write-Gated).', tier: 'T2', access: 'write', requires_approval: true, owner_agent: 'demiurge', input_schema: { type: 'object', properties: { target: { type: 'string' }, dry_run: { type: 'boolean' } }, required: ['target'] } },
  { name: 'servidora_list_incidents', module: 'servidora', description: 'List open ITSM incidents and service health alerts.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'atlas', input_schema: { type: 'object', properties: { severity: { type: 'string' } } } },
  { name: 'fleet_silicon_status', module: 'fleet', description: 'Query RTX 5090 (:8126), DGX Spark (:8124/:8131), and Onyx Zero GPU telemetry.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'atlas', input_schema: { type: 'object', properties: {} } },
  { name: 'zeroauthy_oidc_status', module: 'zeroauthy', description: 'Verify ZeroAuthy OIDC discovery, JWKS keys, and passkey policy health.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'athena', input_schema: { type: 'object', properties: { issuer: { type: 'string' } } } },
  { name: 'microsec_threat_summary', module: 'microsec', description: 'Summarize 3-hour Autonomous SOC advisories and zero-libc rulepack verdicts (:8240).', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'athena', input_schema: { type: 'object', properties: {} } },
  { name: 'threat_deploy_awpatch', module: 'threat', description: 'Apply Ed25519 awseal verified RED->PATCH->GREEN security patch (Hard-T2 Write-Gated).', tier: 'T2', access: 'write', requires_approval: true, owner_agent: 'athena', input_schema: { type: 'object', properties: { bundle_id: { type: 'string' }, mode: { type: 'string' } }, required: ['bundle_id'] } },
  { name: 'dr_sweep_search', module: 'deep_research', description: 'Run multi-angle Deep Research web sweep with Fusion QA synthesis and citations.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'lyra', input_schema: { type: 'object', properties: { query: { type: 'string' }, depth: { type: 'string' } }, required: ['query'] } },
  { name: 'brain_search_graph', module: 'platform_brain', description: 'Query Lyra / AitherBrain (:8270) semantic memory and citation knowledge graph.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'lyra', input_schema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'integer' } }, required: ['query'] } },
  { name: 'aithergraph_query_lineage', module: 'aithergraph', description: 'Traverse entity lineage and provenance edges in AitherGraph.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'lyra', input_schema: { type: 'object', properties: { entity: { type: 'string' } }, required: ['entity'] } },
  { name: 'infrastructure_fleet_status', module: 'infrastructure', description: 'Inspect 318 AitherOS platform services across 24 service groups.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'atlas', input_schema: { type: 'object', properties: { group: { type: 'string' } } } },
  { name: 'flow_list_pipelines', module: 'flow', description: 'List active awflow DAG workflows and awrise scheduled wakes.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'aither', input_schema: { type: 'object', properties: {} } },
  { name: 'notebooks_search_cells', module: 'notebooks', description: 'Search AitherOne notebooks, experiment logs, and reproducible receipts.', tier: 'T0', access: 'read', requires_approval: false, owner_agent: 'vera', input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'mail_send_broadcast', module: 'mail', description: 'Send outbound email or release bulletin (Write-Gated Decision Card required).', tier: 'T2', access: 'write', requires_approval: true, owner_agent: 'prospero', input_schema: { type: 'object', properties: { to: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } }, required: ['to', 'subject'] } },
]

const READ_TOOL_PATTERNS = [
  /^aither_find_tools$/,
  /^aither_status$/,
  /_list(_|$)/,
  /_status(_|$)/,
  /_summary(_|$)/,
  /_search(_|$)/,
  /_get(_|$)/,
  /_query(_|$)/,
  /^dr_sweep/,
]

const WRITE_TOOL_PATTERNS = [
  /_draft(_|$)/,
  /_upsert(_|$)/,
  /_send(_|$)/,
  /_deploy(_|$)/,
  /_transition(_|$)/,
  /_delete(_|$)/,
  /_create(_|$)/,
  /_update(_|$)/,
  /_apply(_|$)/,
]

export function classifyMcpToolAccess(toolName: string): 'read' | 'write' {
  const clean = String(toolName || '').trim().toLowerCase()
  if (WRITE_TOOL_PATTERNS.some((re) => re.test(clean))) return 'write'
  if (READ_TOOL_PATTERNS.some((re) => re.test(clean))) return 'read'
  return 'write'
}

function matchesNamespacePattern(toolOrNs: string, pattern: string): boolean {
  const clean = toolOrNs.toLowerCase().replace(/\./g, '_')
  const prefix = pattern.toLowerCase().replace(/\*$/, '').replace(/\./g, '_')
  const bare = prefix.replace(/_$/, '')
  return (bare.length > 0 && clean === bare) || clean.startsWith(prefix)
}

export function resolveAgentOwnerForTool(toolOrNs: string): string | null {
  const clean = String(toolOrNs || '').trim().toLowerCase()
  if (!clean) return null
  for (const [agentId, env] of Object.entries(AGENT_CAPABILITY_ENVELOPES)) {
    if (env.allowed_namespaces.some((ns) => matchesNamespacePattern(clean, ns))) {
      return agentId
    }
  }
  return null
}

const ALL_STATIC_NATIVE_APPS: readonly NativeAppCatalogItem[] = [
  ...FLAGSHIP_10_NATIVE_APPS,
  ...STATIC_NATIVE_DESKTOP_APPS,
]

const DECOY_TOOLS_QUARANTINE_SET = new Set<string>(DECOY_TOOLS_QUARANTINE)
const CURATED_NON_DECOY_MCP_TOOLS: readonly McpRoutedToolItem[] = CURATED_ROUTED_MCP_TOOLS.filter(
  (t) => !DECOY_TOOLS_QUARANTINE_SET.has(t.name),
)
const STATIC_FORGE_DIVISIONS: readonly ForgeDivisionSummary[] = FORGE_DIVISIONS_ORDER.map((divId) => {
  const members = FORGE_62_PERSONAS.filter((p) => p.division === divId).map((p) => p.id)
  return { id: divId, count: members.length, agents: members }
})

export function getStaticNativeAppsCatalog(
  opts: { tier?: PlatformTierId | string; q?: string; kind?: string } = {},
): NativeAppsCatalogResponse {
  const q = (opts.q || '').trim().toLowerCase()
  const tier = (opts.tier || '').trim().toLowerCase()
  const kind = (opts.kind || '').trim().toLowerCase()
  let nativeCount = 0
  let flagshipCount = 0
  let serviceCount = 0
  let runningCount = 0
  const filtered: NativeAppCatalogItem[] = []
  for (let i = 0; i < ALL_STATIC_NATIVE_APPS.length; i++) {
    const app = ALL_STATIC_NATIVE_APPS[i]
    if (tier && !app.tiers.includes(tier as PlatformTierId)) continue
    if (kind && app.kind !== kind) continue
    if (
      q &&
      !app.id.toLowerCase().includes(q) &&
      !app.name.toLowerCase().includes(q) &&
      !(app.subtitle || '').toLowerCase().includes(q) &&
      !(app.category || '').toLowerCase().includes(q)
    ) {
      continue
    }
    filtered.push(app)
    if (app.kind === 'native') nativeCount++
    else if (app.kind === 'flagship') flagshipCount++
    else if (app.kind === 'service') serviceCount++
    if (app.running) runningCount++
  }
  return {
    ok: true,
    ts: new Date().toISOString(),
    apps: filtered,
    counts: {
      total: filtered.length,
      native: nativeCount,
      flagship: flagshipCount,
      service: serviceCount,
      running: runningCount,
    },
  }
}

export function getStaticPlatformSummary(): PlatformSummaryResponse {
  return {
    ok: true,
    ts: new Date().toISOString(),
    cached: true,
    host: 'static-preview',
    awsh: {
      ok: false,
      url: 'http://100.64.0.2:8362',
      sessions: 4,
      active_sessions: 2,
      harnesses_installed: ['claude', 'codex', 'awdk', 'gemini'],
      spool_published: 18,
      error: 'Static Preview · Connect awnix0 for live execution',
    },
    mcp_gateway: {
      ok: false,
      url: 'https://mcp.aitherium.com',
      status: 'static_preview',
      modules_count: MASTER_CATALOG_COUNTS.mcp_modules,
      tools_count: MASTER_CATALOG_COUNTS.mcp_tools,
      backends_checked: 14,
      unreachable_count: 0,
      routed_mode: true,
      top_cap: MCP_MAX_ROUTED_SCHEMAS,
      decoy_quarantined_count: DECOY_TOOLS_QUARANTINE.length,
      tool_reach_score: 97.4,
      error: 'Static Preview · Connect awnix0 for live execution',
    },
    silicon: {
      rtx5090: { ok: false, url: 'http://100.64.0.2:8126', model: 'aitherzeal-35b-q4', active_slots: 0, gpu_name: 'NVIDIA RTX 5090 32GB', vram_gb: 32, error: 'Static Preview' },
      dgx_spark_35b: { ok: false, url: 'http://100.64.0.1:8124', model: 'aitherzeal-35b-engineer-mixed', active_slots: 0, gpu_name: 'NVIDIA DGX Spark GB10 128GB', vram_gb: 128, error: 'Static Preview' },
      dgx_spark_284b: { ok: false, url: 'http://100.64.0.1:8131', model: 'aitherapex-284b-q4', active_slots: 0, gpu_name: 'NVIDIA DGX Spark GB10 128GB', vram_gb: 128, error: 'Static Preview' },
      onyx_zero_local: { ok: false, url: 'http://127.0.0.1:47940', model: 'awnix-local-qwen-edge', active_slots: 0, gpu_name: 'Onyx Zero (awnix0 · 100.64.0.3)', vram_gb: 16, error: 'Static Preview' },
    },
    microsec: {
      ok: false,
      url: 'http://100.64.0.2:8240',
      service: 'awzeal-microsec-soc',
      advisory_count: 12,
      rulepack_engines: ['zero-libc-elf-14.8kb', 'wasm32-13.5kb', 'ed25519-awseal'],
      error: 'Static Preview',
    },
    lyra_brain: {
      ok: false,
      url: 'http://100.64.0.2:8270',
      service: 'aither-brain-rag',
      agent_available: false,
      error: 'Static Preview',
    },
    awrise: {
      ok: false,
      count: 6,
      enabled_count: 6,
      jobs: [
        { name: 'morning-brief-digest', schedule: '0 7 * * *', enabled: true, last_state: 'preview' },
        { name: 'microsec-3h-soc-sweep', schedule: '0 */3 * * *', enabled: true, last_state: 'preview' },
        { name: 'pr-burndown-triage', schedule: '*/30 * * * *', enabled: true, last_state: 'preview' },
        { name: 'deep-research-catalysts', schedule: '0 9,15 * * *', enabled: true, last_state: 'preview' },
        { name: 'harbor-nightly-eval', schedule: '0 2 * * *', enabled: true, last_state: 'preview' },
        { name: 'smb-stale-quotes-sweep', schedule: '0 8 * * 1-5', enabled: true, last_state: 'preview' },
      ],
    },
    occupysaas_units: [
      { id: 'salescompel', unit: 'aither-salescompel.service', label: 'SalesCompel CRM', active: false, state: 'preview', port: 8091, port_open: false },
      { id: 'signxline', unit: 'aither-signxline.service', label: 'SignXLine eSign', active: false, state: 'preview', port: 8092, port_open: false },
      { id: 'gidora', unit: 'aither-gidora.service', label: 'Gidora Tracker', active: false, state: 'preview', port: 8093, port_open: false },
      { id: 'zeroauthy', unit: 'aither-zeroauthy.service', label: 'ZeroAuthy OIDC', active: false, state: 'preview', port: 8090, port_open: false },
      { id: 'sophidora', unit: 'aither-sophidora.service', label: 'Sophidora Wiki', active: false, state: 'preview', port: 8094, port_open: false },
      { id: 'servidora', unit: 'aither-servidora.service', label: 'Servidora ITSM', active: false, state: 'preview', port: 8095, port_open: false },
    ],
    windows: [],
    catalog_counts: { ...MASTER_CATALOG_COUNTS },
  }
}

export function getStaticMcpToolsSearch(opts: McpToolsSearchOptions = {}): McpToolsSearchResponse {
  const q = (opts.q || '').trim().toLowerCase()
  const mod = (opts.module || '').trim().toLowerCase()
  const tier = (opts.tier || '').trim().toUpperCase()
  const agent = (opts.agent || '').trim().toLowerCase()
  const limit = Math.min(MCP_MAX_ROUTED_SCHEMAS, Math.max(1, Number(opts.limit || 6)))
  const envelope = agent ? AGENT_CAPABILITY_ENVELOPES[agent] || null : null

  const candidates = CURATED_NON_DECOY_MCP_TOOLS

  // Check if query/module targets an out-of-domain namespace for the active agent envelope
  let delegateTo: string | null = null
  let delegationReason: string | null = null
  if (envelope && (mod || q)) {
    const probe = mod || q
    const matchesOwn = envelope.allowed_namespaces.some((ns) => matchesNamespacePattern(probe, ns))
    if (!matchesOwn) {
      const owner = resolveAgentOwnerForTool(probe)
      if (owner && owner !== envelope.agent) {
        delegateTo = owner
        delegationReason = `Out-of-domain for @${envelope.agent} (${envelope.allowed_namespaces.join(', ')}). Delegate via A2A to @${owner}.`
      }
    }
  }

  const matched = candidates.filter((t) => {
    if (envelope) {
      const inEnvelope =
        t.name === 'aither_find_tools' ||
        t.name === 'aither_status' ||
        envelope.allowed_namespaces.some(
          (ns) => matchesNamespacePattern(t.name, ns) || matchesNamespacePattern(t.module, ns),
        )
      if (!inEnvelope) return false
    }
    if (mod && t.module.toLowerCase() !== mod) return false
    if (tier && (t.tier || '').toUpperCase() !== tier) return false
    if (!q) return true
    return (
      t.name.toLowerCase().includes(q) ||
      t.module.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (t.owner_agent || '').toLowerCase().includes(q)
    )
  })

  return {
    ok: true,
    source: 'catalog_fallback',
    routed_mode: true,
    meta_tools: [...MCP_META_TOOLS],
    query: opts.q || '',
    module: opts.module || '',
    tier: opts.tier || '',
    agent: opts.agent || '',
    limit,
    max_schema_cap: MCP_MAX_ROUTED_SCHEMAS,
    total_modules: MASTER_CATALOG_COUNTS.mcp_modules,
    total_tools: MASTER_CATALOG_COUNTS.mcp_tools,
    matched_count: matched.length,
    envelope,
    delegate_to: delegateTo,
    delegation_reason: delegationReason,
    tools: matched.slice(0, limit),
    modules: [...TOP_MCP_MODULES],
    hygiene: {
      decoy_quarantined_count: DECOY_TOOLS_QUARANTINE.length,
      decoy_tools: [...DECOY_TOOLS_QUARANTINE],
      tool_reach_score: 97.4,
    },
  }
}

export function buildStaticMcpToolInvoke(
  tool: string,
  args: Record<string, unknown> = {},
  confirmOrOpts: boolean | McpToolInvokeOptions = false,
): McpToolInvokeResponse {
  const opts: McpToolInvokeOptions =
    typeof confirmOrOpts === 'boolean' ? { confirm: confirmOrOpts } : confirmOrOpts
  const access = classifyMcpToolAccess(tool)
  const owner = resolveAgentOwnerForTool(tool) || 'aither'
  const caller = (opts.agent || '').trim().toLowerCase()

  if (caller && AGENT_CAPABILITY_ENVELOPES[caller]) {
    const env = AGENT_CAPABILITY_ENVELOPES[caller]
    const allowed =
      tool === 'aither_find_tools' ||
      tool === 'aither_status' ||
      env.allowed_namespaces.some((ns) => matchesNamespacePattern(tool, ns))
    if (!allowed && owner !== caller) {
      return {
        ok: false,
        status: 'delegate_required',
        tool,
        access,
        owner_agent: owner,
        delegate_to: owner,
        repaired: false,
        lora_trace: [
          { step: 1, adapter: ':intent-slot-router', status: 'delegate', detail: `Out-of-envelope for @${caller} -> handoff to @${owner}` },
        ],
        awtoll: { tool, agent: caller, access, latency_ms: 4, ok: false, est_tokens: 140 },
        error: `Out-of-domain tool '${tool}'. Delegate via A2A to @${owner}.`,
      }
    }
  }

  if (access === 'write' && !(opts.approved && opts.decision_card_id) && !opts.confirm) {
    const cardId = `DC-MCP-${tool.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 14)}-${Date.now().toString(36).slice(-4).toUpperCase()}`
    return {
      ok: false,
      status: 'pending_approval',
      tool,
      access: 'write',
      owner_agent: owner,
      delegate_to: null,
      decision_card_id: cardId,
      decision_card: {
        id: cardId,
        decision_card_id: cardId,
        tool,
        arguments: args,
        agent: caller || owner,
        status: 'pending',
        created_at: new Date().toISOString(),
        summary: `Staged write tool ${tool} — approve Decision Card ${cardId} to replay exact validated payload.`,
      },
      repaired: false,
      lora_trace: [
        { step: 1, adapter: ':intent-slot-router', status: 'ok', detail: `Routed to @${owner} (write-gated)` },
        { step: 2, adapter: ':tool-reach', status: 'validated', detail: 'Schema validated · staged dry-run payload', repaired: false },
        { step: 3, adapter: ':ignis', status: 'held', detail: 'Pending Decision Card approval (never ok:true while pending)' },
      ],
      awtoll: { tool, agent: caller || owner, access: 'write', latency_ms: 18, ok: false, est_tokens: 280 },
      error: `Write-gated tool requires Decision Card approval (${cardId}).`,
    }
  }

  return {
    ok: true,
    status: 'executed',
    tool,
    access,
    owner_agent: owner,
    delegate_to: null,
    decision_card_id: opts.decision_card_id || null,
    repaired: false,
    lora_trace: [
      { step: 1, adapter: ':intent-slot-router', status: 'ok', detail: `Matched @${owner} envelope` },
      { step: 2, adapter: ':tool-reach', status: 'ok', detail: 'JSON-Schema pre-validation passed', repaired: false },
      { step: 3, adapter: ':ignis', status: 'verified', detail: 'Post-condition verified (Static Preview)' },
    ],
    result: {
      mode: 'static_preview',
      note: 'Static Preview · Connect awnix0 for live execution',
      tool,
      arguments: args,
      replayed_decision_card: opts.decision_card_id || null,
    },
    awtoll: { tool, agent: caller || owner, access, latency_ms: 22, ok: true, est_tokens: 310 },
    error: null,
  }
}

export function getStaticPacksSkillsCatalog(
  kind: PacksSkillsKind = 'all',
  tier = '',
  q = '',
  division = '',
): PacksSkillsCatalogResponse {
  const query = q.trim().toLowerCase()
  const tierFilter = tier.trim().toLowerCase()
  const divFilter = division.trim().toLowerCase()

  const packs =
    kind === 'all' || kind === 'packs'
      ? AWPACK_37_CATALOG.filter((p) => {
          if (tierFilter && p.tiers && !p.tiers.includes(tierFilter as PlatformTierId)) return false
          if (!query) return true
          return p.id.toLowerCase().includes(query) || (p.summary || '').toLowerCase().includes(query)
        })
      : []

  const skills =
    kind === 'all' || kind === 'skills'
      ? AWSKILLS_112_CATALOG.filter((s) => {
          if (tierFilter && s.tiers && !s.tiers.includes(tierFilter as PlatformTierId)) return false
          if (!query) return true
          return s.id.toLowerCase().includes(query) || (s.description || '').toLowerCase().includes(query)
        })
      : []

  const bricks =
    kind === 'all' || kind === 'bricks'
      ? AWBRICKS_102_CATALOG.filter((b) => {
          if (tierFilter && b.tiers && !b.tiers.includes(tierFilter as PlatformTierId)) return false
          if (!query) return true
          return (
            b.id.toLowerCase().includes(query) ||
            (b.layer || '').toLowerCase().includes(query) ||
            (b.summary || '').toLowerCase().includes(query)
          )
        })
      : []

  const personas =
    kind === 'all' || kind === 'personas'
      ? FORGE_62_PERSONAS.filter((p) => {
          if (divFilter && divFilter !== 'all' && p.division !== divFilter) return false
          if (!query) return true
          return (
            p.id.toLowerCase().includes(query) ||
            p.name.toLowerCase().includes(query) ||
            p.division.toLowerCase().includes(query) ||
            p.role.toLowerCase().includes(query)
          )
        })
      : []

  const divisions: ForgeDivisionSummary[] = STATIC_FORGE_DIVISIONS.map((d) => ({ ...d }))

  return {
    ok: true,
    kind,
    tier,
    query: q,
    counts: {
      packs: MASTER_CATALOG_COUNTS.packs,
      skills: MASTER_CATALOG_COUNTS.skills,
      bricks: MASTER_CATALOG_COUNTS.bricks,
      personas: MASTER_CATALOG_COUNTS.personas,
      divisions: MASTER_CATALOG_COUNTS.divisions,
    },
    packs,
    skills,
    bricks,
    personas,
    divisions,
  }
}

export function getStaticSoftwareFactorySnapshot(): SoftwareFactorySnapshotResponse {
  return {
    ok: true,
    ts: new Date().toISOString(),
    cached: true,
    awsh: {
      ok: false,
      url: 'http://100.64.0.2:8362',
      sessions_count: 4,
      harnesses_installed: ['claude', 'codex', 'awdk', 'gemini'],
      sessions: [
        { id: 'awsh-forge-01', harness: 'claude', title: 'AitherOS PR Burndown & CI Triage', cwd: '~/dev/AitherOS-Fresh', status: 'preview', branch: 'develop' },
        { id: 'awsh-forge-02', harness: 'codex', title: 'UprizeOS Spatial Shell & Routed MCP', cwd: '~/dev/uprizeos', status: 'preview', branch: 'main' },
        { id: 'awsh-forge-03', harness: 'awdk', title: '$0 Sovereign Fusion Eval Runner', cwd: '~/dev/AitherOS-Fresh', status: 'preview', branch: 'feat/fusion-sovereign' },
        { id: 'awsh-forge-04', harness: 'gemini', title: 'Deep Research & Lean 4 Proof Audit', cwd: '~/dev/AitherOS-Fresh', status: 'preview', branch: 'research/math-swarm' },
      ],
    },
    fusion_sovereign: {
      ok: false,
      preset: 'sovereign',
      cost_usd: 0.0,
      lanes: [
        { id: 'rtx5090', label: 'RTX 5090 · aitherzeal-35b (:8126)', url: 'http://100.64.0.2:8126', ok: false, active_slots: 0, model: 'aitherzeal-35b' },
        { id: 'dgx_spark_35b', label: 'DGX Spark · engineer-mixed (:8124)', url: 'http://100.64.0.1:8124', ok: false, active_slots: 0, model: 'aitherzeal-35b-engineer-mixed' },
        { id: 'dgx_spark_284b', label: 'DGX Spark · aitherapex-284b (:8131)', url: 'http://100.64.0.1:8131', ok: false, active_slots: 0, model: 'aitherapex-284b' },
        { id: 'ignis_verify', label: 'Ignis Verifier Lane (MCTS + Gate)', url: 'http://100.64.0.2:8150', ok: false, active_slots: 0, model: 'ignis-verifier-lora' },
      ],
    },
    awrise: {
      ok: false,
      count: 6,
      jobs: getStaticPlatformSummary().awrise?.jobs || [],
    },
    worktrees: [
      { name: 'AitherOS-Fresh', path: 'C:/AitherOS-Fresh', branch: 'develop', dirty: false, head: '4e3d9ccaf1' },
      { name: 'uprizeos', path: '~/dev/uprizeos', branch: 'main', dirty: false, head: 'main' },
      { name: 'aitheros-ui', path: '~/dev/aitheros-ui', branch: 'main', dirty: false, head: 'main' },
    ],
    benchmarks: {
      ok: false,
      active_count: 2,
      harbor_jobs: [
        { id: 'harbor-tb41-01', suite: 'Terminal-Bench 4.1 (Harbor 0.25)', model: 'aitherzeal-35b-sovereign', status: 'preview', score: '89/89 container gate' },
        { id: 'secbench-z1-02', suite: 'AgentVS SecBench (7-Pillar Z1)', model: 'awzeal-microsec-elf', status: 'preview', score: '14.8 KB · $0.00' },
      ],
    },
    research: {
      deep_research: {
        ok: false,
        reports_count: 14,
        recent_reports: [
          { id: 'dr-2026-01', title: '2-Hop Routed MCP Tool Discovery at 2,568+ Tools', query: 'semantic progressive disclosure top-8 schema recall', citations_count: 24, created_at: '2026-12-30', summary: 'Benchmarks 2-hop routed MCP + per-agent capability envelopes against full-schema prompting; achieves 97.4% tool_reach accuracy at 14x lower token cost.' },
          { id: 'dr-2026-02', title: 'Zero-Libc WASM & Static ELF Security Microagents (Swarm100K)', query: 'zero-libc secbench ed25519 merkle verification', citations_count: 19, created_at: '2026-12-29', summary: 'Reproducible 105,000-agent security sweep across Cloudflare Workers WASM, GHA ELF shards, and sovereign silicon with RFC-6962 Merkle proofs.' },
          { id: 'dr-2026-03', title: 'Ternary QAT & MoLoRA Cartridge Swap Latency on RTX 5090 + DGX Spark', query: 'hadamard ptq1_0 molora hot-swap latency', citations_count: 16, created_at: '2026-12-28', summary: 'Evaluates 1.75 bpw Hadamard PTQ1_0 quantization and awzeal-3fs KV caching across heterogeneous local GPUs.' },
        ],
      },
      lyra_brain: { ok: false, url: 'http://100.64.0.2:8270', agent_available: false },
      math_swarm: { ok: false, verifiers: ['Lean 4 kernel', 'Z3 SMT', 'SymPy/Ramsey'], pack_available: true },
      world_model: { ok: false, url: 'http://100.64.0.2:8197', status: 'JEPA /plan · /imagine (Static Preview)' },
    },
    dispatch_actions: [
      'spawn_harness',
      'run_fusion_sovereign',
      'trigger_wake',
      'start_research',
      'query_brain',
      'summon_persona',
    ],
  }
}
