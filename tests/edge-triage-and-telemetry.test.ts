import test from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { ACTION_BAR_LANES } from '@/components/uprize/adaptive-action-bar'
import { collectEdgeTelemetry, runEdgeTriage } from '@/lib/edge-triage'
import {
  formatQuotaPillLabel,
  getUnifiedQuotaSnapshot,
  ingestRateLimitHeaders,
  recordLocalModelUsage,
  resetQuotaTelemetry,
} from '@/lib/quota-telemetry'
import { resetGenerateUiRateLimit } from '@/lib/generate-ui-core'

test('ACTION_BAR_LANES includes enterprise, xr, and context lanes alongside core lanes', () => {
  const ids = ACTION_BAR_LANES.map((l) => l.id)
  assert.deepEqual(ids, ['ring', 'window', 'agents', 'enterprise', 'xr', 'context', 'rolodex', 'copilot'])
})

test('quota-telemetry ingests X-RateLimit and X-Quota headers and tracks sovereign percentage', () => {
  resetQuotaTelemetry()
  ingestRateLimitHeaders({
    'x-ratelimit-limit': '40',
    'x-ratelimit-remaining': '37',
    'x-quota-used': '12',
    'x-quota-limit': '500',
  })
  recordLocalModelUsage({ tokensEst: 320, latencyMs: 120, costUsd: 0, sovereign: true })
  const snap = getUnifiedQuotaSnapshot()
  assert.equal(snap.local.rate_limit, 40)
  assert.equal(snap.local.rate_remaining, 37)
  assert.equal(snap.cloud.quota_used, 12)
  assert.equal(snap.cloud.quota_limit, 500)
  assert.equal(snap.sovereign_pct, 100)
  assert.equal(formatQuotaPillLabel(snap), '$0 · 37/40')
})

test('collectEdgeTelemetry reports honest online/offline worker states without standby stubs', async () => {
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input)
    if (url.includes('swarm100k')) {
      return new Response(JSON.stringify({ ok: true, wasm_bytes: 28672 }), {
        status: 200,
        headers: { 'cf-ray': 'abc123-SJC' },
      })
    }
    return new Response(JSON.stringify({ ok: false }), { status: 503 })
  }
  const tel = await collectEdgeTelemetry({ fetchImpl: mockFetch, env: {} })
  assert.equal(tel.edge_workers.length, 4)
  const s100k = tel.edge_workers.find((w) => w.id === 'awzeal-swarm100k')
  const fairies = tel.edge_workers.find((w) => w.id === 'fairies-space')
  assert.equal(s100k?.online, true)
  assert.equal(s100k?.cf_colo, 'SJC')
  assert.equal(fairies?.online, false)
  assert.equal(fairies?.detail.toLowerCase().includes('standby'), false)
})

test('runEdgeTriage validates 1..200 items, scrubs secrets before egress, and parses Cloudflare receipts', async () => {
  resetQuotaTelemetry()
  const badCount = await runEdgeTriage({ target: 'swarm100k', items: [] })
  assert.equal(badCount.ok, false)
  assert.equal(badCount.status, 400)

  let sentBody = ''
  const mockFetch: typeof fetch = async (_input, init) => {
    sentBody = String(init?.body || '')
    return new Response(
      JSON.stringify({
        ok: true,
        cf_colo: 'DFW',
        wasm_bytes: 28672,
        wasm_sha256: 'deadbeef1234567890',
        batch_merkle_sha256: 'cafebabe9876543210',
        results: [{ agent_id: 'micro_1', verdict: 'clean', score: 0.99 }],
      }),
      { status: 200, headers: { 'cf-ray': 'ray999-DFW' } },
    )
  }

  const okRes = await runEdgeTriage(
    {
      target: 'swarm100k',
      items: [{ agent_id: 'micro_1', payload: 'Audit token sk-proj-supersecret1234567890' }],
    },
    { fetchImpl: mockFetch },
  )
  assert.equal(okRes.ok, true)
  assert.equal(okRes.scrubbed, true)
  assert.equal(sentBody.includes('sk-proj-supersecret'), false)
  assert.equal(okRes.cf_colo, 'DFW')
  assert.equal(okRes.batch_merkle_sha256, 'cafebabe9876543210')
  assert.equal(getUnifiedQuotaSnapshot().swarms.worker_offloads, 1)
})

test('Next.js route handlers generate-ui and triage validate JSON and return structured responses', async () => {
  // Loaded via runtime require so `npm run export:static` (which temporarily moves src/app/api) never hits TS2307
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { POST: generateUiPost } = require('@/app/api/uprize/generate-ui/route') as {
    POST: (req: NextRequest) => Promise<Response>
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { POST: triagePost } = require('@/app/api/uprize/triage/route') as {
    POST: (req: NextRequest) => Promise<Response>
  }

  resetGenerateUiRateLimit()
  const req = new NextRequest('http://127.0.0.1:3000/api/uprize/generate-ui', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '127.0.0.9' },
    body: JSON.stringify({ prompt: 'Build WorkOS audit board' }),
  })
  const res = await generateUiPost(req)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('x-ratelimit-limit'), '40')
  const doc = (await res.json()) as { ok: boolean; modelRoute?: { schema: string }; usage?: { sovereign: boolean } }
  assert.equal(doc.ok, true)
  assert.equal(doc.modelRoute?.schema, 'aither.model_route.v1')
  assert.equal(doc.usage?.sovereign, true)

  const badTriage = new NextRequest('http://127.0.0.1:3000/api/uprize/triage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ target: 'swarm100k', items: [] }),
  })
  const triageRes = await triagePost(badTriage)
  assert.equal(triageRes.status, 400)
})

test('quota-telemetry preserves rate_remaining on empty headers and edge-triage rejects null items & HTML 200', async () => {
  resetQuotaTelemetry()
  ingestRateLimitHeaders({ 'x-ratelimit-limit': '40', 'x-ratelimit-remaining': '29' })
  const afterEmpty = ingestRateLimitHeaders({})
  assert.equal(afterEmpty.local.rate_remaining, 29)

  // Simulated reload: sovereign_pct is derived from persisted snapshot, not lost module counters
  recordLocalModelUsage({ tokensEst: 100, latencyMs: 50, costUsd: 0.01, sovereign: false })
  const snapAfterCloud = recordLocalModelUsage({ tokensEst: 100, latencyMs: 50, costUsd: 0, sovereign: true })
  assert.equal(snapAfterCloud.local.requests, 2)
  assert.equal(snapAfterCloud.sovereign_pct, 50)

  const nullItemRes = await runEdgeTriage({
    target: 'swarm100k',
    items: [null as unknown as { payload: string }],
  })
  assert.equal(nullItemRes.ok, false)
  assert.equal(nullItemRes.status, 400)

  const htmlUpstreamRes = await runEdgeTriage(
    { target: 'swarm10k', items: [{ payload: 'health check' }] },
    {
      fetchImpl: async () =>
        new Response('<html><body>502 Bad Gateway</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        }),
    },
  )
  assert.equal(htmlUpstreamRes.ok, false)
  assert.equal(htmlUpstreamRes.status, 502)

  let nestedBody = ''
  const nestedRes = await runEdgeTriage(
    {
      target: 'awdive_swarm',
      prompt: JSON.stringify({ password: 'prompt_nested_secret_99' }),
      items: [
        {
          agent_id: 'micro_1',
          prev_mem: JSON.stringify({ api_key: 'prev_nested_secret_88' }),
          payload: JSON.stringify({ secret: 'payload_nested_secret_77', note: 'safe' }),
        },
      ],
    },
    {
      env: { UPRIZE_LOCAL_DESKTOP: '1' },
      fetchImpl: async (_url, init) => {
        nestedBody = String(init?.body || '')
        return new Response(JSON.stringify({ ok: true, results: [{ agent_id: 'micro_1', verdict: 'clean' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      },
    },
  )
  assert.equal(nestedRes.ok, true)
  assert.equal(nestedBody.includes('prompt_nested_secret_99'), false)
  assert.equal(nestedBody.includes('prev_nested_secret_88'), false)
  assert.equal(nestedBody.includes('payload_nested_secret_77'), false)
})
