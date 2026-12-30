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

import { isLoopbackHostname } from '@/lib/local-node-optin'
import {
  getUnifiedQuotaSnapshot,
  recordSwarmTelemetry,
  type UnifiedQuotaSnapshot,
} from '@/lib/quota-telemetry'
import {
  collectEdgeTelemetry,
  runEdgeTriage,
  type EdgeTriageRequest,
  type EdgeTriageResult,
  type SwarmEngineTarget,
  type TelemetrySummaryResponse,
} from '@/lib/edge-triage'
import type { AitherContextEnvelopeV1, OsTierId } from '@/lib/context-envelope'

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
  { id: 'qualification', label: 'Qualified', color: '#22D3EE' },
  { id: 'proposal', label: 'Proposal', color: '#A78BFA' },
  { id: 'negotiation', label: 'Negotiation', color: '#FACC15' },
  { id: 'closed_won', label: 'Won', color: '#10B981' },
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

export async function platformFetch<T = Record<string, unknown>>(
  path: string,
  opts: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; timeoutMs?: number } = {},
): Promise<PlatformResult<T>> {
  if (!isPlatformBridgeAvailable()) {
    return { ok: false, status: 0, offline: true, data: {} as T, error: LOCAL_HOST_REQUIRED }
  }
  const method = opts.method || (opts.body !== undefined ? 'POST' : 'GET')
  try {
    const res = await fetch(path, {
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

export function formatMoney(amount: number | undefined, currency = 'USD'): string {
  const n = Number(amount || 0)
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)
  } catch {
    return `$${Math.round(n).toLocaleString()}`
  }
}

export function hitText(hit: BrainHit): string {
  return String(hit.snippet || hit.text || hit.content || '').trim()
}

// ── M9: Enterprise Identity & Trust (WorkOS Parity + Sovereign aw* Bricks ↔ FAIRIES Server OS) ──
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

export async function getQuotaUsage(): Promise<UnifiedQuotaSnapshot> {
  const local = getUnifiedQuotaSnapshot()
  if (isPlatformBridgeAvailable()) {
    const r = await platformFetch<BackendsSnapshot>('/api/backends', { timeoutMs: 3000 })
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

export async function getEdgeWorkerTelemetry(): Promise<TelemetrySummaryResponse> {
  if (!isStaticExportBuild()) {
    try {
      const res = await fetch('/api/uprize/telemetry', {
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
  return collectEdgeTelemetry()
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
