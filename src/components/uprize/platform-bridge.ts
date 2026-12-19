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
