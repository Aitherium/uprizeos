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

/** True when the page is served by the sovereign local desktop host (same-origin loopback). */
export function isPlatformBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && isLoopbackHostname()
}

export async function platformFetch<T = Record<string, unknown>>(
  path: string,
  opts: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; timeoutMs?: number } = {},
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

// ── M5: A2A Workforce Delegation · Dynamic MCP-to-UI · SkyDive ──
export const delegateA2aTask = (agent: string, prompt: string, workspace = 'default') =>
  platformFetch<{ ok?: boolean; task_id?: string; agent?: string; bead?: Record<string, unknown> }>('/api/a2a/delegate', {
    body: { agent, prompt, workspace },
    timeoutMs: 10000,
  })

export interface McpUiProjection {
  ok?: boolean
  via?: string
  pack?: string
  tool?: string
  surfaceId?: string
  a2uiSource?: string
  a2ui_messages?: Array<Record<string, unknown>>
  hotbar_actions?: Array<{ key?: string; id?: string; label?: string; actionName?: string }>
}

export const projectMcpUi = (payload: { pack?: string; tool_name?: string; schema?: Record<string, unknown>; skin?: string }) =>
  platformFetch<McpUiProjection>('/api/mcp-ui/project', { body: { skin: 'uprizeos', ...payload }, timeoutMs: 12000 })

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

export interface BackendsSnapshot {
  ok?: boolean
  active_backend_id?: string
  active_model?: string
  fallback_backend_id?: string | null
  routing_mode?: RoutingMode | string
  fusion_preset?: FusionPreset | string
  billing_badge?: string
  local_only_enforced?: boolean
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
