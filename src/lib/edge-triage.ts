/* ═══════════════════════════════════════════════════════════════════════════
   CLOUDFLARE EDGE WORKERS & MICROAGENT SWARM BRIDGE (F8.1 – F8.3)

   Shared pure-TS client/server orchestration for:
     • Cloudflare Edge Workers (`fairies-space`, `awzeal-swarm100k`, `awzeal-swarm10k`, `gateway`)
     • Local microagent swarms (`awzeal-microsec :8240`, `Fusion :8150`, `awdive /swarm :9452`)
     • Local quota aggregation (`AitherQuota :8139`, `Fusion :8150/v1/fusion/usage`)

   Zero `node:*` or `next/server` imports so Next.js routes, client components,
   static exports, and Node unit tests can share the exact same logic.
   ═══════════════════════════════════════════════════════════════════════════ */

import {
  reScrubContextEnvelope,
  scrubSensitiveText,
  scrubStructuredValue,
  type AitherContextEnvelopeV1,
} from './context-envelope'
import { recordSwarmTelemetry } from './quota-telemetry'
import { CoalescedAsyncCache } from './perf-budget'

function scrubPayloadField(val: unknown, maxChars: number): string {
  if (val === undefined || val === null) return ''
  const scrubbed = scrubStructuredValue(val, 0, { maxDepth: 6, maxStringChars: maxChars })
  return typeof scrubbed === 'string' ? scrubbed : JSON.stringify(scrubbed).slice(0, maxChars)
}

export type SwarmEngineTarget =
  | 'swarm100k'
  | 'swarm10k'
  | 'microsec'
  | 'awdive_swarm'
  | 'fusion'

export interface EdgeWorkerStatus {
  id: 'fairies-space' | 'awzeal-swarm100k' | 'awzeal-swarm10k' | 'gateway'
  label: string
  url: string
  online: boolean
  status_code: number
  latency_ms: number | null
  cf_colo?: string
  wasm_bytes?: number
  detail: string
  error?: string
}

export interface MicroswarmStatus {
  id: 'awzeal-microsec' | 'fusion' | 'awdive-swarm'
  label: string
  online: boolean
  detail: string
  error?: string
}

export interface TelemetrySummaryResponse {
  ok: boolean
  checked_at: string
  edge_workers: EdgeWorkerStatus[]
  microswarms: MicroswarmStatus[]
  quota: {
    source: string
    available: boolean
    used_usd?: number
    limit_usd?: number | null
    requests?: number
    error?: string
  }
}

export interface TriageItemInput {
  agent_id?: string
  prev_mem?: string
  payload: string
}

export interface EdgeTriageRequest {
  target: SwarmEngineTarget
  items: TriageItemInput[]
  prompt?: string
  contextEnvelope?: Partial<AitherContextEnvelopeV1>
}

export interface EdgeTriageResult {
  ok: boolean
  status: number
  target: SwarmEngineTarget
  scrubbed: true
  run_id: string
  cf_colo?: string
  cf_ray?: string
  wasm_bytes?: number
  wasm_sha256?: string
  batch_merkle_sha256?: string
  results: Array<{
    agent_id: string
    verdict: string
    score?: number
    detail?: string
  }>
  error?: string
}

export interface EdgeTelemetryEnv {
  FAIRIES_SPACE_URL?: string
  SWARM100K_URL?: string
  SWARM10K_URL?: string
  AITHER_GATEWAY_URL?: string
  AITHER_QUOTA_URL?: string
  AITHER_FUSION_URL?: string
  AITHER_MICROSEC_URL?: string
  AWDIVE_URL?: string
  UPRIZE_LOCAL_DESKTOP?: string
}

const DEFAULT_WORKERS = {
  fairies: 'https://fairies.space',
  swarm100k: 'https://swarm100k.agentvs.ai',
  swarm10k: 'https://swarm10k.agentvs.ai',
  gateway: 'https://gateway.aitherium.com',
} as const

interface EndpointProbeResult {
  ok: boolean
  status: number
  latencyMs: number
  json?: Record<string, unknown>
  cfColo?: string
  error?: string
}

let edgeProbeEpoch = 0
const edgeProbeCacheByFetch = new WeakMap<
  typeof fetch,
  { epoch: number; cache: CoalescedAsyncCache<EndpointProbeResult> }
>()

function getEdgeProbeCache(fx: typeof fetch): CoalescedAsyncCache<EndpointProbeResult> {
  const existing = edgeProbeCacheByFetch.get(fx)
  if (existing && existing.epoch === edgeProbeEpoch) {
    return existing.cache
  }
  const cache = new CoalescedAsyncCache<EndpointProbeResult>({
    maxEntries: 48,
    defaultTtlMs: 8_000,
    offlineBaseCooldownMs: 8_000,
    offlineMaxCooldownMs: 60_000,
  })
  edgeProbeCacheByFetch.set(fx, { epoch: edgeProbeEpoch, cache })
  return cache
}

export function resetEdgeTelemetryCache(): void {
  edgeProbeEpoch++
}

async function probeEndpoint(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = 2000,
  opts?: { force?: boolean; ttlMs?: number },
): Promise<EndpointProbeResult> {
  const cache = getEdgeProbeCache(fetchImpl)
  return cache.run(
    url,
    async () => {
      const t0 = Date.now()
      try {
        const res = await fetchImpl(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        })
        const latencyMs = Math.max(1, Date.now() - t0)
        const cfRay = res.headers.get('cf-ray') || ''
        const cfColo = cfRay.includes('-') ? cfRay.split('-').pop() : undefined
        const json = (await res.json().catch(() => undefined)) as Record<string, unknown> | undefined
        return {
          ok: res.ok,
          status: res.status,
          latencyMs,
          json,
          cfColo: (json?.cf_colo as string | undefined) || cfColo,
          error: res.ok ? undefined : `HTTP ${res.status}`,
        }
      } catch (err) {
        return {
          ok: false,
          status: 0,
          latencyMs: Math.max(1, Date.now() - t0),
          error: err instanceof Error ? err.message : 'Unreachable',
        }
      }
    },
    {
      force: opts?.force,
      ttlMs: opts?.ttlMs ?? 8_000,
      isOffline: (r) => !r.ok && (r.status === 0 || r.status >= 500),
    },
  )
}

export async function collectEdgeTelemetry(opts?: {
  env?: EdgeTelemetryEnv
  fetchImpl?: typeof fetch
  force?: boolean
  ttlMs?: number
}): Promise<TelemetrySummaryResponse> {
  const env = opts?.env || (typeof process !== 'undefined' ? (process.env as EdgeTelemetryEnv) : {})
  const fx = opts?.fetchImpl || fetch
  const localEnabled = env.UPRIZE_LOCAL_DESKTOP === '1'
  const probeOpts = { force: opts?.force, ttlMs: opts?.ttlMs }

  const fairiesUrl = (env.FAIRIES_SPACE_URL || DEFAULT_WORKERS.fairies).replace(/\/$/, '')
  const s100kUrl = (env.SWARM100K_URL || DEFAULT_WORKERS.swarm100k).replace(/\/$/, '')
  const s10kUrl = (env.SWARM10K_URL || DEFAULT_WORKERS.swarm10k).replace(/\/$/, '')
  const gwUrl = (env.AITHER_GATEWAY_URL || DEFAULT_WORKERS.gateway).replace(/\/$/, '')

  const [pFairies, p100k, p10k, pGw] = await Promise.all([
    probeEndpoint(`${fairiesUrl}/api/health`, fx, 2000, probeOpts),
    probeEndpoint(`${s100kUrl}/health`, fx, 2000, probeOpts),
    probeEndpoint(`${s10kUrl}/health`, fx, 2000, probeOpts),
    probeEndpoint(`${gwUrl}/health`, fx, 2000, probeOpts),
  ])

  const edge_workers: EdgeWorkerStatus[] = [
    {
      id: 'fairies-space',
      label: 'fairies.space',
      url: fairiesUrl,
      online: pFairies.ok,
      status_code: pFairies.status,
      latency_ms: pFairies.latencyMs,
      cf_colo: pFairies.cfColo,
      detail: pFairies.ok ? `HTTP ${pFairies.status} (${pFairies.latencyMs}ms)` : pFairies.error || 'Offline',
      ...(pFairies.ok ? {} : { error: pFairies.error }),
    },
    {
      id: 'awzeal-swarm100k',
      label: 'Swarm100K',
      url: s100kUrl,
      online: p100k.ok,
      status_code: p100k.status,
      latency_ms: p100k.latencyMs,
      cf_colo: p100k.cfColo,
      wasm_bytes: typeof p100k.json?.wasm_bytes === 'number' ? p100k.json.wasm_bytes : undefined,
      detail: p100k.ok ? `CF WASM${p100k.cfColo ? ` · ${p100k.cfColo}` : ''}` : p100k.error || 'Offline',
      ...(p100k.ok ? {} : { error: p100k.error }),
    },
    {
      id: 'awzeal-swarm10k',
      label: 'Swarm10K',
      url: s10kUrl,
      online: p10k.ok,
      status_code: p10k.status,
      latency_ms: p10k.latencyMs,
      cf_colo: p10k.cfColo,
      wasm_bytes: typeof p10k.json?.wasm_bytes === 'number' ? p10k.json.wasm_bytes : 13466,
      detail: p10k.ok ? `Zero-libc WASM${p10k.cfColo ? ` · ${p10k.cfColo}` : ''}` : p10k.error || 'Offline',
      ...(p10k.ok ? {} : { error: p10k.error }),
    },
    {
      id: 'gateway',
      label: 'Gateway',
      url: gwUrl,
      online: pGw.ok,
      status_code: pGw.status,
      latency_ms: pGw.latencyMs,
      cf_colo: pGw.cfColo,
      detail: pGw.ok ? `HTTP ${pGw.status} (${pGw.latencyMs}ms)` : pGw.error || 'Offline',
      ...(pGw.ok ? {} : { error: pGw.error }),
    },
  ]

  const microswarms: MicroswarmStatus[] = []
  let quota: TelemetrySummaryResponse['quota'] = {
    source: 'edge_telemetry',
    available: false,
    error: localEnabled ? 'Local AitherQuota/Fusion not probed yet' : 'Local quota daemon disabled in non-desktop mode',
  }

  if (localEnabled || env.AITHER_QUOTA_URL || env.AITHER_FUSION_URL || env.AITHER_MICROSEC_URL) {
    const quotaUrl = (env.AITHER_QUOTA_URL || 'http://127.0.0.1:8139').replace(/\/$/, '')
    const fusionUrl = (env.AITHER_FUSION_URL || 'http://127.0.0.1:8150').replace(/\/$/, '')
    const microsecUrl = (env.AITHER_MICROSEC_URL || 'http://127.0.0.1:8240').replace(/\/$/, '')
    const awdiveUrl = (env.AWDIVE_URL || 'http://127.0.0.1:9452').replace(/\/$/, '')

    const [pQ, pF, pMs, pAw] = await Promise.all([
      probeEndpoint(`${quotaUrl}/quota/usage`, fx, 1500, probeOpts),
      probeEndpoint(`${fusionUrl}/v1/fusion/usage`, fx, 1500, probeOpts),
      probeEndpoint(`${microsecUrl}/health`, fx, 1500, probeOpts),
      probeEndpoint(`${awdiveUrl}/status`, fx, 1500, probeOpts),
    ])

    microswarms.push(
      {
        id: 'awzeal-microsec',
        label: 'awzeal-microsec (:8240)',
        online: pMs.ok,
        detail: pMs.ok ? `Online (${pMs.latencyMs}ms)` : pMs.error || 'Offline',
        ...(pMs.ok ? {} : { error: pMs.error }),
      },
      {
        id: 'fusion',
        label: 'Fusion (:8150)',
        online: pF.ok,
        detail: pF.ok ? `Online (${pF.latencyMs}ms)` : pF.error || 'Offline',
        ...(pF.ok ? {} : { error: pF.error }),
      },
      {
        id: 'awdive-swarm',
        label: 'awdive /swarm (:9452)',
        online: pAw.ok,
        detail: pAw.ok ? `Online (${pAw.latencyMs}ms)` : pAw.error || 'Offline',
        ...(pAw.ok ? {} : { error: pAw.error }),
      },
    )

    if (pQ.ok && pQ.json) {
      quota = {
        source: 'aither_quota',
        available: true,
        used_usd: Number(pQ.json.used_usd ?? 0),
        limit_usd: typeof pQ.json.limit_usd === 'number' ? pQ.json.limit_usd : null,
        requests: Number(pQ.json.requests ?? 0),
      }
    } else if (pF.ok && pF.json) {
      quota = {
        source: 'fusion',
        available: true,
        used_usd: Number(pF.json.cost_usd ?? 0),
        limit_usd: null,
        requests: Number(pF.json.requests ?? 0),
      }
    }
  }

  return {
    ok: true,
    checked_at: new Date().toISOString(),
    edge_workers,
    microswarms,
    quota,
  }
}

export async function runEdgeTriage(
  req: EdgeTriageRequest,
  opts?: { env?: EdgeTelemetryEnv; fetchImpl?: typeof fetch },
): Promise<EdgeTriageResult> {
  const env = opts?.env || (typeof process !== 'undefined' ? (process.env as EdgeTelemetryEnv) : {})
  const fx = opts?.fetchImpl || fetch
  const target = req.target
  const runId = `triage_${Date.now().toString(36)}`

  if (!['swarm100k', 'swarm10k', 'microsec', 'awdive_swarm', 'fusion'].includes(target)) {
    return {
      ok: false,
      status: 400,
      target,
      scrubbed: true,
      run_id: runId,
      results: [],
      error: `Unsupported triage target: ${String(target)}`,
    }
  }

  if (
    !Array.isArray(req.items) ||
    req.items.length < 1 ||
    req.items.length > 200 ||
    req.items.some((it) => !it || typeof it !== 'object' || Array.isArray(it))
  ) {
    return {
      ok: false,
      status: 400,
      target,
      scrubbed: true,
      run_id: runId,
      results: [],
      error: 'items must contain between 1 and 200 valid item objects',
    }
  }

  const scrubbedItems = req.items.map((it, idx) => ({
    agent_id: scrubSensitiveText(String(it.agent_id || `micro_${idx + 1}`), 48).text || `micro_${idx + 1}`,
    prev_mem: scrubPayloadField(it.prev_mem ?? '', 240),
    payload: scrubPayloadField(it.payload ?? '', 1200),
  }))
  const scrubbedCtx = reScrubContextEnvelope(req.contextEnvelope)

  const localAllowed = env.UPRIZE_LOCAL_DESKTOP === '1'
  let url = ''
  let body: Record<string, unknown> = {}

  if (target === 'swarm100k') {
    const base = (env.SWARM100K_URL || DEFAULT_WORKERS.swarm100k).replace(/\/$/, '')
    url = `${base}/api/swarm100k/triage`
    body = {
      run_id: runId,
      batch_id: `batch_${Date.now().toString(36)}`,
      items: scrubbedItems,
      ...(scrubbedCtx ? { context_summary: scrubbedCtx.context_summary } : {}),
    }
  } else if (target === 'swarm10k') {
    const base = (env.SWARM10K_URL || DEFAULT_WORKERS.swarm10k).replace(/\/$/, '')
    url = `${base}/api/triage`
    body = {
      run_id: runId,
      batch_id: `batch_${Date.now().toString(36)}`,
      items: scrubbedItems,
    }
  } else if (target === 'microsec') {
    if (!localAllowed && !env.AITHER_MICROSEC_URL && !env.AITHER_FUSION_URL) {
      return {
        ok: false,
        status: 503,
        target,
        scrubbed: true,
        run_id: runId,
        results: [],
        error: 'awzeal-microsec (:8240) requires local desktop mode or AITHER_MICROSEC_URL',
      }
    }
    if (env.AITHER_FUSION_URL) {
      url = `${env.AITHER_FUSION_URL.replace(/\/$/, '')}/v1/fusion/microsec/triage`
    } else {
      url = `${(env.AITHER_MICROSEC_URL || 'http://127.0.0.1:8240').replace(/\/$/, '')}/triage`
    }
    body = { run_id: runId, items: scrubbedItems, ...(scrubbedCtx ? { context_envelope: scrubbedCtx } : {}) }
  } else if (target === 'awdive_swarm') {
    if (!localAllowed && !env.AWDIVE_URL) {
      return {
        ok: false,
        status: 503,
        target,
        scrubbed: true,
        run_id: runId,
        results: [],
        error: 'awdive /swarm (:9452) requires local desktop mode',
      }
    }
    url = `${(env.AWDIVE_URL || 'http://127.0.0.1:9452').replace(/\/$/, '')}/swarm`
    body = {
      run_id: runId,
      prompt: scrubPayloadField(req.prompt || scrubbedItems.map((i) => i.payload).join('; '), 600),
      items: scrubbedItems,
      ...(scrubbedCtx ? { context_envelope: scrubbedCtx } : {}),
    }
  } else {
    if (!localAllowed && !env.AITHER_FUSION_URL) {
      return {
        ok: false,
        status: 503,
        target,
        scrubbed: true,
        run_id: runId,
        results: [],
        error: 'Fusion swarm (:8150) requires local desktop mode or AITHER_FUSION_URL',
      }
    }
    url = `${(env.AITHER_FUSION_URL || 'http://127.0.0.1:8150').replace(/\/$/, '')}/v1/fusion/microsec/triage`
    body = { run_id: runId, items: scrubbedItems, ...(scrubbedCtx ? { context_envelope: scrubbedCtx } : {}) }
  }

  try {
    const res = await fx(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
    const ctype = (res.headers?.get('content-type') || '').toLowerCase()
    const rawText = await res.text().catch(() => '')
    let doc: Record<string, unknown> | null = null
    if (rawText.trim()) {
      try {
        const parsed = JSON.parse(rawText) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          doc = parsed as Record<string, unknown>
        }
      } catch {
        doc = null
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status || 502,
        target,
        scrubbed: true,
        run_id: runId,
        results: [],
        error: String(doc?.error || doc?.detail || `Upstream HTTP ${res.status}`),
      }
    }
    if (!doc || (ctype && !ctype.includes('json') && rawText.trim().startsWith('<'))) {
      return {
        ok: false,
        status: 502,
        target,
        scrubbed: true,
        run_id: runId,
        results: [],
        error: 'Upstream returned non-JSON response',
      }
    }
    if (doc.ok === false) {
      return {
        ok: false,
        status: 502,
        target,
        scrubbed: true,
        run_id: runId,
        results: [],
        error: String(doc.error || doc.detail || 'Upstream rejected triage'),
      }
    }

    const rawResults = Array.isArray(doc.results) ? doc.results : []
    const parsedResults = rawResults.map((r, idx) => {
      const rec = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
      return {
        agent_id: String(rec.agent_id || scrubbedItems[idx]?.agent_id || `micro_${idx + 1}`),
        verdict: String(rec.verdict || rec.status || doc.verdict || 'ok'),
        score: typeof rec.score === 'number' ? rec.score : undefined,
        detail: typeof rec.detail === 'string' ? rec.detail : typeof rec.summary === 'string' ? rec.summary : undefined,
      }
    })

    const cfRay = res.headers.get('cf-ray') || (typeof doc.cf_ray === 'string' ? doc.cf_ray : undefined)
    const cfColo =
      (typeof doc.cf_colo === 'string' && doc.cf_colo) ||
      (cfRay && cfRay.includes('-') ? cfRay.split('-').pop() : undefined)
    const merkle =
      typeof doc.batch_merkle_sha256 === 'string'
        ? doc.batch_merkle_sha256
        : typeof doc.wasm_sha256 === 'string'
          ? doc.wasm_sha256
          : undefined

    recordSwarmTelemetry({
      kind: target === 'swarm100k' || target === 'swarm10k' ? 'edge_worker' : 'microswarm',
      receiptSha256: merkle,
      cfColo,
    })

    return {
      ok: true,
      status: 200,
      target,
      scrubbed: true,
      run_id: String(doc.run_id || runId),
      cf_colo: cfColo,
      cf_ray: cfRay,
      wasm_bytes: typeof doc.wasm_bytes === 'number' ? doc.wasm_bytes : undefined,
      wasm_sha256: typeof doc.wasm_sha256 === 'string' ? doc.wasm_sha256 : undefined,
      batch_merkle_sha256: typeof doc.batch_merkle_sha256 === 'string' ? doc.batch_merkle_sha256 : undefined,
      results:
        parsedResults.length > 0
          ? parsedResults
          : scrubbedItems.map((it) => ({
              agent_id: it.agent_id,
              verdict: 'dispatched',
              detail: `${target} accepted`,
            })),
    }
  } catch (err) {
    return {
      ok: false,
      status: 502,
      target,
      scrubbed: true,
      run_id: runId,
      results: [],
      error: err instanceof Error ? err.message : `${target} unreachable`,
    }
  }
}
