/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS QUOTA & USAGE TELEMETRY (F8.1) — Unified Local + Header + Remote

   Browser- and Node-safe usage/rate/cost/microswarm accumulator:
     • Tracks local UI-gen / LLM requests, token estimates, latency EMA, cost USD
     • Ingests `X-RateLimit-*` and `X-Quota-*` response headers
     • Persists cleanly in `localStorage` (`uprizeos:quota-telemetry:v1`)
     • Merges seamlessly with remote `AitherQuota :8139`, `Fusion :8150`, and
       `:47940/api/backends` usage snapshots
   ═══════════════════════════════════════════════════════════════════════════ */

export interface UnifiedQuotaSnapshot {
  ok: boolean
  schema: 'aither.quota.v1'
  source: 'aither_quota' | 'fusion' | 'gateway_headers' | 'local_tracker'
  tier: string
  sovereign_only: boolean
  sovereign_pct: number
  local: {
    requests: number
    tokens_est: number
    avg_ms: number
    rate_limit: number
    rate_remaining: number
    rate_reset_epoch_s: number
  }
  cloud: {
    used_usd: number
    limit_usd: number | null
    quota_used: number | null
    quota_limit: number | 'unlimited' | null
    blocked_by_policy: boolean
  }
  swarms: {
    microswarm_runs: number
    worker_offloads: number
    last_receipt_sha256?: string
    last_colo?: string
  }
  updated_at: string
}

import {
  scheduleVisibilityAwareInterval,
  type VisibilityIntervalHandle,
  type VisibilityIntervalOptions,
} from './perf-budget'

const QUOTA_STORAGE_KEY = 'uprizeos:quota-telemetry:v1'

function createEmptySnapshot(): UnifiedQuotaSnapshot {
  return {
    ok: true,
    schema: 'aither.quota.v1',
    source: 'local_tracker',
    tier: 'uprizeos',
    sovereign_only: true,
    sovereign_pct: 100,
    local: {
      requests: 0,
      tokens_est: 0,
      avg_ms: 0,
      rate_limit: 40,
      rate_remaining: 40,
      rate_reset_epoch_s: 0,
    },
    cloud: {
      used_usd: 0,
      limit_usd: null,
      quota_used: null,
      quota_limit: null,
      blocked_by_policy: false,
    },
    swarms: {
      microswarm_runs: 0,
      worker_offloads: 0,
    },
    updated_at: new Date().toISOString(),
  }
}

let memorySnapshot: UnifiedQuotaSnapshot = createEmptySnapshot()
let lastHydratedRaw: string | null = null
const quotaListeners = new Set<(snap: UnifiedQuotaSnapshot) => void>()

function emitQuotaUpdate(snap: UnifiedQuotaSnapshot): void {
  for (const fn of quotaListeners) {
    try {
      fn(snap)
    } catch {
      /* isolate subscriber errors */
    }
  }
}

export function subscribeQuotaTelemetry(listener: (snap: UnifiedQuotaSnapshot) => void): () => void {
  quotaListeners.add(listener)
  return () => {
    quotaListeners.delete(listener)
  }
}

/** Visibility-aware quota polling helper that suspends automatically when the tab is hidden. */
export function startQuotaTelemetryPoller(
  refresh: () => Promise<UnifiedQuotaSnapshot | null | undefined>,
  opts: Partial<VisibilityIntervalOptions> & { intervalMs?: number } = {},
): VisibilityIntervalHandle {
  return scheduleVisibilityAwareInterval(
    async () => {
      const next = await refresh()
      if (!next) return false
      emitQuotaUpdate(next)
      return true
    },
    {
      intervalMs: opts.intervalMs ?? 15_000,
      hiddenMode: opts.hiddenMode ?? 'pause',
      immediate: opts.immediate ?? false,
      backoffOnError: opts.backoffOnError ?? true,
      ...opts,
    },
  )
}

function readPersistedSnapshot(): UnifiedQuotaSnapshot {
  if (typeof window === 'undefined' || !window.localStorage) return memorySnapshot
  try {
    const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY)
    if (!raw) {
      lastHydratedRaw = null
      return memorySnapshot
    }
    // Fast-path: avoid JSON.parse & object churn when persisted payload hasn't changed
    if (raw === lastHydratedRaw) return memorySnapshot
    const parsed = JSON.parse(raw) as Partial<UnifiedQuotaSnapshot>
    if (parsed && parsed.schema === 'aither.quota.v1' && parsed.local && parsed.cloud && parsed.swarms) {
      const base = createEmptySnapshot()
      memorySnapshot = {
        ...base,
        ...parsed,
        local: { ...base.local, ...parsed.local },
        cloud: { ...base.cloud, ...parsed.cloud },
        swarms: { ...base.swarms, ...parsed.swarms },
      }
      lastHydratedRaw = raw
      return memorySnapshot
    }
  } catch {
    /* ignore storage errors */
  }
  return memorySnapshot
}

function persistSnapshot(next: UnifiedQuotaSnapshot): UnifiedQuotaSnapshot {
  memorySnapshot = next
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const serialized = JSON.stringify(next)
      if (serialized !== lastHydratedRaw) {
        window.localStorage.setItem(QUOTA_STORAGE_KEY, serialized)
        lastHydratedRaw = serialized
      }
    } catch {
      /* ignore storage errors */
    }
  }
  emitQuotaUpdate(next)
  return next
}

export function getUnifiedQuotaSnapshot(): UnifiedQuotaSnapshot {
  return readPersistedSnapshot()
}

export function resetQuotaTelemetry(): void {
  memorySnapshot = createEmptySnapshot()
  lastHydratedRaw = null
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(QUOTA_STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }
  emitQuotaUpdate(memorySnapshot)
}

export function ingestRateLimitHeaders(
  headers: Pick<Headers, 'get'> | Record<string, string | undefined>,
): UnifiedQuotaSnapshot {
  const getHeader = (name: string): string | null => {
    if (typeof (headers as Headers).get === 'function') {
      return (headers as Headers).get(name)
    }
    const rec = headers as Record<string, string | undefined>
    const key = Object.keys(rec).find((k) => k.toLowerCase() === name.toLowerCase())
    return key ? (rec[key] ?? null) : null
  }

  const cur = readPersistedSnapshot()
  const rawLimit = getHeader('x-ratelimit-limit')
  const rawRem = getHeader('x-ratelimit-remaining')
  const rawReset = getHeader('x-ratelimit-reset')
  const rlLimit = rawLimit !== null && rawLimit.trim() !== '' ? Number(rawLimit) : Number.NaN
  const rlRem = rawRem !== null && rawRem.trim() !== '' ? Number(rawRem) : Number.NaN
  const rlReset = rawReset !== null && rawReset.trim() !== '' ? Number(rawReset) : Number.NaN
  const qUsed = getHeader('x-quota-used')
  const qLimit = getHeader('x-quota-limit')

  const hasQuotaHeaders = qUsed !== null || qLimit !== null
  const parsedQuotaUsed =
    qUsed !== null && qUsed.trim() !== '' && Number.isFinite(Number(qUsed)) ? Number(qUsed) : cur.cloud.quota_used
  const parsedQuotaLimit: number | 'unlimited' | null =
    qLimit === 'unlimited'
      ? 'unlimited'
      : qLimit !== null && qLimit.trim() !== '' && Number.isFinite(Number(qLimit))
        ? Number(qLimit)
        : cur.cloud.quota_limit

  const nextRateLimit = Number.isFinite(rlLimit) && rlLimit > 0 ? rlLimit : cur.local.rate_limit
  const nextRateRem = Number.isFinite(rlRem) && rlRem >= 0 ? rlRem : cur.local.rate_remaining
  const nextRateReset = Number.isFinite(rlReset) && rlReset > 0 ? rlReset : cur.local.rate_reset_epoch_s
  const nextSource = hasQuotaHeaders ? 'gateway_headers' : cur.source

  // Skip synchronous JSON.stringify + localStorage write when headers carry no delta
  if (
    nextSource === cur.source &&
    nextRateLimit === cur.local.rate_limit &&
    nextRateRem === cur.local.rate_remaining &&
    nextRateReset === cur.local.rate_reset_epoch_s &&
    parsedQuotaUsed === cur.cloud.quota_used &&
    parsedQuotaLimit === cur.cloud.quota_limit
  ) {
    return cur
  }

  return persistSnapshot({
    ...cur,
    source: nextSource,
    local: {
      ...cur.local,
      rate_limit: nextRateLimit,
      rate_remaining: nextRateRem,
      rate_reset_epoch_s: nextRateReset,
    },
    cloud: {
      ...cur.cloud,
      quota_used: parsedQuotaUsed,
      quota_limit: parsedQuotaLimit,
    },
    updated_at: new Date().toISOString(),
  })
}

export function recordLocalModelUsage(entry: {
  tokensEst: number
  latencyMs: number
  costUsd?: number
  sovereign?: boolean
}): UnifiedQuotaSnapshot {
  const cur = readPersistedSnapshot()
  const isSov = entry.sovereign !== false && (entry.costUsd ?? 0) === 0
  const prevReq = cur.local.requests
  const prevSov = Math.round((cur.sovereign_pct / 100) * prevReq)
  const nextReq = prevReq + 1
  const nextSov = prevSov + (isSov ? 1 : 0)
  const avgMs =
    prevReq === 0
      ? Math.max(1, Math.round(entry.latencyMs))
      : Math.round((cur.local.avg_ms * prevReq + Math.max(1, entry.latencyMs)) / nextReq)
  const sovPct = nextReq > 0 ? Math.round((nextSov / nextReq) * 100) : 100
  const nextCost = Number((cur.cloud.used_usd + Math.max(0, entry.costUsd ?? 0)).toFixed(4))

  return persistSnapshot({
    ...cur,
    sovereign_only: nextCost === 0 && cur.sovereign_only,
    sovereign_pct: sovPct,
    local: {
      ...cur.local,
      requests: nextReq,
      tokens_est: cur.local.tokens_est + Math.max(0, Math.round(entry.tokensEst)),
      avg_ms: avgMs,
    },
    cloud: {
      ...cur.cloud,
      used_usd: nextCost,
    },
    updated_at: new Date().toISOString(),
  })
}

export function recordSwarmTelemetry(entry: {
  kind: 'microswarm' | 'edge_worker'
  receiptSha256?: string
  cfColo?: string
}): UnifiedQuotaSnapshot {
  const cur = readPersistedSnapshot()
  return persistSnapshot({
    ...cur,
    swarms: {
      microswarm_runs: cur.swarms.microswarm_runs + (entry.kind === 'microswarm' ? 1 : 0),
      worker_offloads: cur.swarms.worker_offloads + (entry.kind === 'edge_worker' ? 1 : 0),
      last_receipt_sha256: entry.receiptSha256 || cur.swarms.last_receipt_sha256,
      last_colo: entry.cfColo || cur.swarms.last_colo,
    },
    updated_at: new Date().toISOString(),
  })
}

export function formatQuotaPillLabel(snap: UnifiedQuotaSnapshot): string {
  const rate = `${snap.local.rate_remaining}/${snap.local.rate_limit}`
  if (snap.cloud.used_usd > 0) {
    const cap = snap.cloud.limit_usd !== null ? `/$${snap.cloud.limit_usd.toFixed(2)}` : ''
    return `$${snap.cloud.used_usd.toFixed(2)}${cap} · ${rate}`
  }
  return `$0 · ${rate}`
}
