/* ═══════════════════════════════════════════════════════════════════════════
   AITHER MODEL ROUTER (aither.model_route.v1) — Task/Latency-Optimized Selection

   Browser- and Node-safe TypeScript router implementing `aither.model_route.v1`:
     • Task-class latency budgets & model rankings:
         quick_control | voice_turn | ui_synthesis | deep_reasoning | vision_grounding
     • Permanent Anthropic/Claude blocklist & non-chat model filtering
     • EMA latency tracking (alpha = 0.35) & 90s cooldown demotion on errors/0-token
     • Deterministic multi-tier fallback chain -> static compiler (never crashes)
   ═══════════════════════════════════════════════════════════════════════════ */

import type { OsTierId } from './context-envelope'
import { CoalescedAsyncCache } from './perf-budget'

export type TaskClass =
  | 'quick_control'
  | 'ui_synthesis'
  | 'deep_reasoning'
  | 'vision_grounding'
  | 'voice_turn'

export interface RouteCandidate {
  backend_id: string
  endpoint: string
  model: string
  tier: number
  tier_name: string
  cost_badge: '$0 Local' | '$0 Mesh' | 'BYOK' | 'Static'
  cloud_egress: boolean
}

export interface ModelRouteDecision {
  schema: 'aither.model_route.v1'
  task_class: TaskClass
  os_tier: OsTierId
  latency_budget_ms: number
  selected_model: string
  selected_endpoint: string
  selected_backend_id: string
  fallback_chain: Array<{
    backend_id: string
    endpoint: string
    model: string
    cost_badge?: string
    cloud_egress?: boolean
  }>
  reason: string
  fallback_used: boolean
  ema_ms?: number
  cost_badge: string
  cloud_egress: boolean
}

export const MODEL_ROUTE_SCHEMA_V1 = 'aither.model_route.v1' as const
export const EMA_ALPHA = 0.35
export const LANE_COOLDOWN_MS = 90_000

const BLOCKED_PROVIDER_RE = /(?:^|[:/_.\-\s])(?:anthropic|claude(?:v?\d|$|[:/_.\-\s]))|api\.anthropic\.com/i
const NON_CHAT_MODEL_RE = /(?:embed|whisper|tts|chatterbox|kokoro|sana|flux|dall-e|image-gen)/i

export const TASK_LATENCY_BUDGET_MS: Record<TaskClass, number> = {
  quick_control: 300,
  voice_turn: 450,
  ui_synthesis: 2500,
  vision_grounding: 2500,
  deep_reasoning: 4000,
}

const laneEmaMs = new Map<string, number>()
const laneCooldownUntil = new Map<string, number>()

interface DiscoveryOutcome {
  ok: boolean
  models: string[]
}

let discoveryEpoch = 0
const discoveryCacheByFetch = new WeakMap<
  typeof fetch,
  { epoch: number; cache: CoalescedAsyncCache<DiscoveryOutcome> }
>()

function getDiscoveryCache(fx: typeof fetch): CoalescedAsyncCache<DiscoveryOutcome> {
  const existing = discoveryCacheByFetch.get(fx)
  if (existing && existing.epoch === discoveryEpoch) {
    return existing.cache
  }
  const cache = new CoalescedAsyncCache<DiscoveryOutcome>({
    maxEntries: 32,
    defaultTtlMs: 15_000,
    offlineBaseCooldownMs: 10_000,
    offlineMaxCooldownMs: 60_000,
  })
  discoveryCacheByFetch.set(fx, { epoch: discoveryEpoch, cache })
  return cache
}

export function isBlockedProvider(value: string | undefined | null): boolean {
  return BLOCKED_PROVIDER_RE.test(String(value || ''))
}

export function isNonChatModel(modelId: string | undefined | null): boolean {
  return NON_CHAT_MODEL_RE.test(String(modelId || ''))
}

export function normalizeOpenAiRoot(raw: string): string {
  return String(raw || '').trim().replace(/\/v1\/?$/i, '').replace(/\/+$/, '')
}

export function normalizeTaskClass(raw?: string | null): TaskClass {
  const s = String(raw || '').trim().toLowerCase()
  if (s === 'quick_control' || s === 'control' || s === 'os_control') return 'quick_control'
  if (s === 'voice_turn' || s === 'voice' || s === 'stt_intent') return 'voice_turn'
  if (s === 'deep_reasoning' || s === 'reasoning' || s === 'enterprise_reasoning') return 'deep_reasoning'
  if (s === 'vision_grounding' || s === 'vision' || s === 'grounding') return 'vision_grounding'
  if (s === 'ui_synthesis' || s === 'actionbar_intent' || s === 'a2ui_compact') return 'ui_synthesis'
  return 'ui_synthesis'
}

export function classifyPromptTask(
  prompt: string,
  opts?: { explicitTaskClass?: string; hasAction?: boolean; requireVision?: boolean; isVoice?: boolean },
): TaskClass {
  if (opts?.explicitTaskClass) return normalizeTaskClass(opts.explicitTaskClass)
  if (opts?.requireVision) return 'vision_grounding'
  if (opts?.isVoice) return 'voice_turn'
  const p = String(prompt || '').toLowerCase()
  if (/(screenshot|screen\s*capture|vision|image|ocr|grounding|what(?:'s| is)\s+on\s+screen)/.test(p)) {
    return 'vision_grounding'
  }
  if (
    /(architect|analyze|audit|compliance|threat|security|forecast|multi-step|refactor|strategy|contract|rfc|compare\s+all)/.test(
      p,
    ) ||
    p.length > 260
  ) {
    return 'deep_reasoning'
  }
  if (!opts?.hasAction && p.length < 48 && /^(?:open|toggle|set|mute|volume|brightness|switch|pin|status)\b/.test(p)) {
    return 'quick_control'
  }
  return 'ui_synthesis'
}

function laneKey(endpoint: string, model: string): string {
  return `${normalizeOpenAiRoot(endpoint)}::${model.trim()}`
}

export function isLaneCooled(endpoint: string, model: string, now = Date.now()): boolean {
  const until = laneCooldownUntil.get(laneKey(endpoint, model)) || 0
  if (until <= now) {
    if (until > 0) laneCooldownUntil.delete(laneKey(endpoint, model))
    return false
  }
  return true
}

export function getLaneEmaMs(endpoint: string, model: string): number | undefined {
  return laneEmaMs.get(laneKey(endpoint, model))
}

export function recordLaneResult(
  endpoint: string,
  model: string,
  result: { ok: boolean; latencyMs: number; emptyOutput?: boolean; now?: number },
): void {
  const key = laneKey(endpoint, model)
  const now = result.now ?? Date.now()
  if (!result.ok || result.emptyOutput) {
    laneCooldownUntil.set(key, now + LANE_COOLDOWN_MS)
    return
  }
  laneCooldownUntil.delete(key)
  const prev = laneEmaMs.get(key)
  const clampedLatency = Math.max(1, Math.round(result.latencyMs))
  const next = prev === undefined ? clampedLatency : Math.round(EMA_ALPHA * clampedLatency + (1 - EMA_ALPHA) * prev)
  laneEmaMs.set(key, next)
}

export function resetRouterState(): void {
  laneEmaMs.clear()
  laneCooldownUntil.clear()
  discoveryEpoch++
}

export function rankModelsForTask(models: readonly string[], taskClass: TaskClass): string[] {
  const seen = new Set<string>()
  const scored: Array<[string, number]> = []

  const score = (id: string): number => {
    const low = id.toLowerCase()
    if (low === 'default') return 90
    if (taskClass === 'quick_control' || taskClass === 'voice_turn') {
      if (/bonsai2?-4b|bonsai/.test(low)) return 0
      if (/aitherbits-4b/.test(low)) return 1
      if (/aithercore-14b/.test(low)) return 2
      if (/4b|7b|8b|flash|mini|fast/.test(low)) return 3
      if (/14b/.test(low)) return 4
      if (/35b|70b|284b/.test(low)) return 20
      return 10
    }
    if (taskClass === 'vision_grounding') {
      if (/aitherbits-4b|omni|vision|vl/.test(low)) return 0
      if (/aithercore-14b/.test(low)) return 1
      if (/aitherzeal-35b/.test(low)) return 2
      return 12
    }
    if (taskClass === 'deep_reasoning') {
      if (/aitherzeal-35b|engineer|pool-284b|aitherapex/.test(low)) return 0
      if (/deepseek-v4|aither-fusion|35b|70b/.test(low)) return 1
      if (/aithercore-14b/.test(low)) return 3
      if (/bonsai/.test(low)) return 8
      return 5
    }
    // ui_synthesis
    if (/aithercore-14b|aitherzeal-35b/.test(low)) return 0
    if (/aither-fusion|aitherbits-4b/.test(low)) return 1
    if (/bonsai2|bonsai/.test(low)) return 2
    return 6
  }

  for (let i = 0; i < models.length; i++) {
    const m = String(models[i] || '').trim()
    if (
      m.length === 0 ||
      seen.has(m) ||
      /^byok[:/]/i.test(m) ||
      isBlockedProvider(m) ||
      isNonChatModel(m)
    ) {
      continue
    }
    seen.add(m)
    scored.push([m, score(m)])
  }

  scored.sort((a, b) => a[1] - b[1])
  return scored.map(([id]) => id)
}

export interface SelectRouteParams {
  taskClass: TaskClass
  osTier?: OsTierId
  configuredBaseUrl?: string
  configuredModel?: string
  discoveredByEndpoint?: Record<string, string[]>
  allowLocalLoopback?: boolean
  allowCloudByok?: boolean
  now?: number
}

function buildCandidatePool(params: SelectRouteParams): RouteCandidate[] {
  const {
    taskClass,
    configuredBaseUrl,
    configuredModel,
    discoveredByEndpoint = {},
    allowLocalLoopback = true,
    allowCloudByok = true,
  } = params

  const pool: RouteCandidate[] = []
  const seenKeys = new Set<string>()
  const push = (c: RouteCandidate) => {
    if (isBlockedProvider(c.endpoint) || isBlockedProvider(c.model) || isNonChatModel(c.model)) return
    if (c.cloud_egress && !allowCloudByok) return
    const key = laneKey(c.endpoint, c.model)
    if (!seenKeys.has(key)) {
      seenKeys.add(key)
      pool.push(c)
    }
  }

  const pickModelsFor = (endpoint: string, defaults: string[]) => {
    const discovered = discoveredByEndpoint[normalizeOpenAiRoot(endpoint)] || []
    const merged = discovered.length > 0 ? rankModelsForTask(discovered, taskClass) : defaults
    return merged.filter((m) => !isBlockedProvider(m) && !isNonChatModel(m))
  }

  const fastLocalEndpoint = 'http://127.0.0.1:10000'
  const meshRouterEndpoint = 'http://127.0.0.1:8150'
  const bonsaiLocalEndpoint = 'http://127.0.0.1:8090'

  const fastDefaults = ['aithercore-14b-omni', 'aitherbits-4b-v3-omni', 'bonsai2-4b']
  const meshDefaults =
    taskClass === 'deep_reasoning'
      ? ['aitherzeal-35b-engineer-mixed', 'aitherzeal-35b', 'aither-fusion-balanced', 'deepseek-v4-flash-pool']
      : ['aithercore-14b-omni', 'aitherzeal-35b', 'aither-fusion-balanced']

  // 1. Explicit configured endpoint (non-blocked)
  if (configuredBaseUrl && !isBlockedProvider(configuredBaseUrl)) {
    const root = normalizeOpenAiRoot(configuredBaseUrl)
    const isLocal = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(root)
    const models =
      configuredModel && !isBlockedProvider(configuredModel) && !isNonChatModel(configuredModel)
        ? [configuredModel]
        : pickModelsFor(root, isLocal ? fastDefaults : ['aither-fusion-balanced'])
    for (const m of models.slice(0, 2)) {
      push({
        backend_id: isLocal ? 'configured-local' : 'configured-remote',
        endpoint: root,
        model: m,
        tier: isLocal ? 1 : 2,
        tier_name: isLocal ? 'Configured Local' : 'Configured Endpoint',
        cost_badge: isLocal ? '$0 Local' : 'BYOK',
        cloud_egress: !isLocal,
      })
    }
  }

  // 2. Task-optimized loopback lanes
  if (allowLocalLoopback) {
    if (taskClass === 'quick_control' || taskClass === 'voice_turn') {
      for (const m of pickModelsFor(fastLocalEndpoint, fastDefaults).slice(0, 2)) {
        push({
          backend_id: 'awzeal-local',
          endpoint: fastLocalEndpoint,
          model: m,
          tier: 1,
          tier_name: 'Fast Local GPU',
          cost_badge: '$0 Local',
          cloud_egress: false,
        })
      }
      for (const m of pickModelsFor(bonsaiLocalEndpoint, ['bonsai2-4b']).slice(0, 1)) {
        push({
          backend_id: 'bonsai-local',
          endpoint: bonsaiLocalEndpoint,
          model: m,
          tier: 1,
          tier_name: 'Bonsai CPU Edge',
          cost_badge: '$0 Local',
          cloud_egress: false,
        })
      }
      for (const m of pickModelsFor(meshRouterEndpoint, meshDefaults).slice(0, 2)) {
        push({
          backend_id: 'mesh-router',
          endpoint: meshRouterEndpoint,
          model: m,
          tier: 2,
          tier_name: 'Mesh MicroScheduler',
          cost_badge: '$0 Mesh',
          cloud_egress: false,
        })
      }
    } else if (taskClass === 'deep_reasoning') {
      for (const m of pickModelsFor(meshRouterEndpoint, meshDefaults).slice(0, 2)) {
        push({
          backend_id: 'mesh-router',
          endpoint: meshRouterEndpoint,
          model: m,
          tier: 2,
          tier_name: 'Mesh MicroScheduler',
          cost_badge: '$0 Mesh',
          cloud_egress: false,
        })
      }
      for (const m of pickModelsFor(fastLocalEndpoint, fastDefaults).slice(0, 2)) {
        push({
          backend_id: 'awzeal-local',
          endpoint: fastLocalEndpoint,
          model: m,
          tier: 1,
          tier_name: 'Local GPU',
          cost_badge: '$0 Local',
          cloud_egress: false,
        })
      }
    } else {
      // ui_synthesis / vision_grounding
      for (const m of pickModelsFor(fastLocalEndpoint, fastDefaults).slice(0, 2)) {
        push({
          backend_id: 'awzeal-local',
          endpoint: fastLocalEndpoint,
          model: m,
          tier: 1,
          tier_name: 'Local GPU',
          cost_badge: '$0 Local',
          cloud_egress: false,
        })
      }
      for (const m of pickModelsFor(meshRouterEndpoint, meshDefaults).slice(0, 2)) {
        push({
          backend_id: 'mesh-router',
          endpoint: meshRouterEndpoint,
          model: m,
          tier: 2,
          tier_name: 'Mesh MicroScheduler',
          cost_badge: '$0 Mesh',
          cloud_egress: false,
        })
      }
    }
  }

  // 3. Deterministic terminal fallback (always available, zero crash)
  push({
    backend_id: 'a2ui-compiler',
    endpoint: 'deterministic://a2ui-compiler',
    model: 'deterministic-a2ui',
    tier: 0,
    tier_name: 'Deterministic Fallback',
    cost_badge: 'Static',
    cloud_egress: false,
  })

  return pool
}

export function selectModelRoute(params: SelectRouteParams): ModelRouteDecision {
  const osTier: OsTierId = params.osTier || 'uprizeos'
  const now = params.now ?? Date.now()
  const pool = buildCandidatePool(params)

  const healthy = pool.filter((c) => c.tier === 0 || !isLaneCooled(c.endpoint, c.model, now))
  const cooled = pool.filter((c) => c.tier !== 0 && isLaneCooled(c.endpoint, c.model, now))

  const budget = TASK_LATENCY_BUDGET_MS[params.taskClass]
  const poolIndex = new Map(pool.map((c, idx) => [c, idx]))
  const healthyNonDet = healthy.filter((c) => c.tier !== 0)
  const healthyDet = healthy.filter((c) => c.tier === 0)
  const emaBucketKey = (c: RouteCandidate): [number, number, number] => {
    const emaVal = getLaneEmaMs(c.endpoint, c.model)
    const idx = poolIndex.get(c) ?? 0
    if (emaVal === undefined) return [1, 0, idx]
    if (emaVal > budget) return [2, emaVal, idx]
    return [0, emaVal, idx]
  }
  healthyNonDet.sort((a, b) => {
    const [bA, eA, iA] = emaBucketKey(a)
    const [bB, eB, iB] = emaBucketKey(b)
    if (bA !== bB) return bA - bB
    if (eA !== eB) return eA - eB
    return iA - iB
  })
  const ordered = [...healthyNonDet, ...healthyDet, ...cooled]
  const primary = ordered[0]
  const fallbacks = ordered.slice(1).map((c) => ({
    backend_id: c.backend_id,
    endpoint: c.endpoint,
    model: c.model,
    cost_badge: c.cost_badge,
    cloud_egress: c.cloud_egress,
  }))

  const defaultPrimary = pool[0]
  const primarySkipped = Boolean(defaultPrimary && defaultPrimary !== primary)
  const primaryCooled = Boolean(
    primarySkipped &&
      defaultPrimary.tier !== 0 &&
      isLaneCooled(defaultPrimary.endpoint, defaultPrimary.model, now),
  )
  const primaryEmaDemoted = primarySkipped && !primaryCooled
  const defaultEma = defaultPrimary ? getLaneEmaMs(defaultPrimary.endpoint, defaultPrimary.model) : undefined
  const ema = getLaneEmaMs(primary.endpoint, primary.model)

  const reason = primaryCooled
    ? `Primary lane in 90s cooldown; routed to ${primary.backend_id}`
    : primary.tier === 0
      ? 'No remote/local inference lane configured; using deterministic fallback'
      : primaryEmaDemoted
        ? `Primary lane EMA demoted (${defaultEma !== undefined ? `${defaultEma}ms vs ${budget}ms budget` : 'latency preference'}); routed to ${primary.backend_id}`
        : `Optimized for ${params.taskClass} (${budget}ms budget)`

  return {
    schema: MODEL_ROUTE_SCHEMA_V1,
    task_class: params.taskClass,
    os_tier: osTier,
    latency_budget_ms: budget,
    selected_model: primary.model,
    selected_endpoint: primary.endpoint,
    selected_backend_id: primary.backend_id,
    fallback_chain: fallbacks,
    reason,
    fallback_used: primarySkipped || primary.tier === 0,
    ...(ema !== undefined ? { ema_ms: ema } : {}),
    cost_badge: primary.cost_badge,
    cloud_egress: primary.cloud_egress,
  }
}

export async function discoverModelsForEndpoint(
  endpoint: string,
  opts?: {
    headers?: Record<string, string>
    timeoutMs?: number
    fetchImpl?: typeof fetch
    force?: boolean
    ttlMs?: number
  },
): Promise<string[]> {
  const root = normalizeOpenAiRoot(endpoint)
  if (!root || isBlockedProvider(root)) return []
  const fx = opts?.fetchImpl || fetch
  const cache = getDiscoveryCache(fx)
  const headerKeys = opts?.headers ? Object.keys(opts.headers).sort().join(',') : ''
  const cacheKey = `${root}::${headerKeys}`

  const outcome = await cache.run(
    cacheKey,
    async (): Promise<DiscoveryOutcome> => {
      try {
        const res = await fx(`${root}/v1/models`, {
          method: 'GET',
          headers: opts?.headers,
          signal: AbortSignal.timeout(opts?.timeoutMs ?? 650),
        })
        if (!res.ok) return { ok: false, models: [] }
        const doc = (await res.json()) as {
          data?: Array<{ id?: string; aither?: { available?: boolean } }>
        }
        const models = (doc.data || [])
          .filter((m) => m && typeof m.id === 'string' && m.aither?.available !== false)
          .map((m) => String(m.id).trim())
          .filter((id) => id.length > 0 && !/^byok[:/]/i.test(id) && !isBlockedProvider(id) && !isNonChatModel(id))
        return { ok: true, models }
      } catch {
        return { ok: false, models: [] }
      }
    },
    {
      ttlMs: opts?.ttlMs ?? 15_000,
      force: opts?.force,
      isOffline: (r) => !r.ok,
    },
  )
  return outcome.models
}

export async function executeWithModelFallback<T>(params: {
  decision: ModelRouteDecision
  invoke: (candidate: { backend_id: string; endpoint: string; model: string }) => Promise<{
    ok: boolean
    value?: T
    emptyOutput?: boolean
    error?: string
  }>
}): Promise<{
  ok: boolean
  value?: T
  route: ModelRouteDecision
  attempts: number
}> {
  const candidates: Array<{
    backend_id: string
    endpoint: string
    model: string
    cost_badge?: string
    cloud_egress?: boolean
  }> = [
    {
      backend_id: params.decision.selected_backend_id,
      endpoint: params.decision.selected_endpoint,
      model: params.decision.selected_model,
      cost_badge: params.decision.cost_badge,
      cloud_egress: params.decision.cloud_egress,
    },
    ...params.decision.fallback_chain,
  ]

  let attempts = 0
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i]
    if (cand.endpoint.startsWith('deterministic://')) {
      return {
        ok: false,
        attempts,
        route: {
          ...params.decision,
          selected_model: cand.model,
          selected_endpoint: cand.endpoint,
          selected_backend_id: cand.backend_id,
          cost_badge: cand.cost_badge ?? 'Static',
          cloud_egress: false,
          fallback_used: i > 0 || params.decision.fallback_used,
          reason: i > 0 ? `Fell back to ${cand.backend_id} after ${attempts} failed attempt(s)` : params.decision.reason,
        },
      }
    }
    attempts++
    const t0 = Date.now()
    try {
      const res = await params.invoke(cand)
      const latencyMs = Math.max(1, Date.now() - t0)
      if (res.ok && res.value !== undefined && !res.emptyOutput) {
        recordLaneResult(cand.endpoint, cand.model, { ok: true, latencyMs })
        const isLoopback = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i.test(cand.endpoint)
        const candEgress = cand.cloud_egress !== undefined ? cand.cloud_egress : !isLoopback
        const candBadge = cand.cost_badge ?? (candEgress ? 'BYOK' : '$0 Local')
        return {
          ok: true,
          value: res.value,
          attempts,
          route: {
            ...params.decision,
            selected_model: cand.model,
            selected_endpoint: cand.endpoint,
            selected_backend_id: cand.backend_id,
            cost_badge: candBadge,
            cloud_egress: candEgress,
            fallback_used: i > 0 || params.decision.fallback_used,
            ema_ms: getLaneEmaMs(cand.endpoint, cand.model),
            reason:
              i > 0
                ? `Fallback succeeded on ${cand.backend_id} (${cand.model}) after ${i} failure(s)`
                : params.decision.reason,
          },
        }
      }
      recordLaneResult(cand.endpoint, cand.model, {
        ok: false,
        latencyMs,
        emptyOutput: Boolean(res.emptyOutput),
      })
    } catch {
      recordLaneResult(cand.endpoint, cand.model, {
        ok: false,
        latencyMs: Math.max(1, Date.now() - t0),
      })
    }
  }

  return {
    ok: false,
    attempts,
    route: {
      ...params.decision,
      selected_model: 'deterministic-a2ui',
      selected_endpoint: 'deterministic://a2ui-compiler',
      selected_backend_id: 'a2ui-compiler',
      cost_badge: 'Static',
      cloud_egress: false,
      fallback_used: true,
      reason: `All ${attempts} inference lane(s) failed or cooled down; fell back to deterministic output`,
    },
  }
}
