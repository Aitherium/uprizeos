import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildClientFallbackHtml,
  extractActionsFromHtml,
  requestUprizeGenerateUi,
} from '@/components/uprize/static-client-fallback'
import { UPRIZE_DEFAULT_ROLODEX } from '@/components/uprize/uprize-basics'
import { createInitialContextEnvelope } from '@/lib/context-envelope'
import { getUnifiedQuotaSnapshot, resetQuotaTelemetry } from '@/lib/quota-telemetry'

test('buildClientFallbackHtml escapes XSS and emits extractable data-uprize-action triggers', () => {
  const html = buildClientFallbackHtml(
    '<script>alert(1)</script> Q4 Pipeline',
    'finance',
    '<img src=x onerror=alert(1)>',
    '#10B981',
  )
  assert.equal(html.includes('<script>alert(1)</script>'), false)
  assert.equal(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true)
  const actions = extractActionsFromHtml(html)
  assert.ok(actions.length >= 3)
  assert.ok(actions.some((a) => a.actionName === 'add_item'))
})

test('requestUprizeGenerateUi succeeds in static/offline mode with modelRoute and updates quota telemetry', async () => {
  resetQuotaTelemetry()
  const ctx = createInitialContextEnvelope({ os_tier: 'uprizeos', workspace_id: 4 })
  const res = await requestUprizeGenerateUi({
    prompt: 'Create a sovereign WorkOS audit checklist',
    contextEnvelope: ctx,
  })
  assert.equal(res.ok, true)
  assert.equal(res.engine, 'a2ui-compiler')
  assert.ok(res.htmlSource.includes('<!DOCTYPE html>'))
  assert.ok(res.modelRoute)
  assert.equal(res.modelRoute.schema, 'aither.model_route.v1')
  assert.equal(getUnifiedQuotaSnapshot().local.requests, 1)
})

test('UPRIZE_DEFAULT_ROLODEX has unique order indices and includes proton', () => {
  const orders = UPRIZE_DEFAULT_ROLODEX.map((it) => it.order)
  assert.equal(new Set(orders).size, orders.length)
  assert.ok(UPRIZE_DEFAULT_ROLODEX.some((it) => it.target === 'proton'))
})

test('requestUprizeGenerateUi accepts SSR a2uiSource-only responses (htmlSource empty)', async () => {
  resetQuotaTelemetry()
  const origFetch = globalThis.fetch
  const origWin = (globalThis as { window?: unknown }).window
  ;(globalThis as { window?: unknown }).window = {
    location: { hostname: 'localhost', port: '3000', origin: 'http://localhost:3000' },
  }
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        ok: true,
        engine: 'a2ui-compiler',
        title: 'SSR A2UI Card',
        subtitle: 'Interactive A2UI v0.9',
        verb: 'finance',
        accent: '#10B981',
        surfaceId: 'up_fin_test',
        a2uiSource: '[{"version":"v0.9","createSurface":{"surfaceId":"up_fin_test","catalogId":"basic"}}]',
        actions: [{ id: 'btn_1', label: 'Refresh', actionName: 'refresh', hint: 'Refresh' }],
        usage: { prompt_tokens_est: 20, completion_tokens_est: 40, cost_usd: 0, latency_ms: 12, sovereign: true },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )) as typeof fetch
  try {
    const res = await requestUprizeGenerateUi({ prompt: 'Build WorkOS KPI card' })
    assert.equal(res.ok, true)
    assert.equal(res.htmlSource, '')
    assert.ok(res.a2uiSource && res.a2uiSource.includes('up_fin_test'))
    assert.equal(res.actions.length, 1)
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
  }
})

test('requestUprizeGenerateUi defaults omitted engine to a2ui-compiler on a2uiSource-only SSR and scrubs fallback prompt', async () => {
  resetQuotaTelemetry()
  const origFetch = globalThis.fetch
  const origWin = (globalThis as { window?: unknown }).window
  ;(globalThis as { window?: unknown }).window = {
    location: { hostname: 'localhost', port: '3000', origin: 'http://localhost:3000' },
  }
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        ok: true,
        title: 'SSR A2UI No Engine',
        a2uiSource: '[{"version":"v0.9","createSurface":{"surfaceId":"up_no_eng","catalogId":"basic"}}]',
        htmlSource: '',
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )) as typeof fetch
  try {
    const res = await requestUprizeGenerateUi({ prompt: 'Build KPI board' })
    assert.equal(res.ok, true)
    assert.equal(res.engine, 'a2ui-compiler')
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
  }

  const staticScrubbed = await requestUprizeGenerateUi({
    prompt: 'Create tracker ghp_1234567890abcdefghij1234567890',
  })
  assert.equal(staticScrubbed.htmlSource.includes('ghp_1234567890abcdefghij1234567890'), false)
})

test('requestUprizeGenerateUi scrubs appContext, previousHtml, and action secrets in fallback and SSR payloads', async () => {
  resetQuotaTelemetry()
  const fallbackRes = await requestUprizeGenerateUi({
    prompt: 'Build app',
    appContext: 'ws:ghp_1234567890abcdefghij1234567890',
  })
  assert.equal(fallbackRes.ok, true)
  assert.equal(fallbackRes.htmlSource.includes('ghp_1234567890abcdefghij1234567890'), false)
  assert.equal(fallbackRes.subtitle.includes('ghp_1234567890abcdefghij1234567890'), false)
  assert.ok(fallbackRes.htmlSource.includes('[REDACTED:GITHUB_TOKEN]'))

  let capturedBody = ''
  const origFetch = globalThis.fetch
  const origWin = (globalThis as { window?: unknown }).window
  ;(globalThis as { window?: unknown }).window = {
    location: { hostname: 'localhost', port: '3000', origin: 'http://localhost:3000' },
  }
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    capturedBody = String(init?.body || '')
    return new Response(
      JSON.stringify({
        ok: true,
        engine: 'a2ui-compiler',
        title: 'Scrubbed SSR',
        a2uiSource: '[{"version":"v0.9","createSurface":{"surfaceId":"up_scrub","catalogId":"basic"}}]',
        htmlSource: '',
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  }) as typeof fetch
  try {
    await requestUprizeGenerateUi({
      prompt: 'Build board',
      appContext: 'ctx:sk-proj-secret12345678901234',
      previousHtml: '<div>password="my secret pass"</div>',
      action: { name: 'save', context: { nested: '{"password":"abc"}' } },
    })
    assert.equal(capturedBody.includes('sk-proj-secret'), false)
    assert.equal(capturedBody.includes('my secret pass'), false)
    assert.equal(capturedBody.includes('"abc"'), false)
  } finally {
    globalThis.fetch = origFetch
    ;(globalThis as { window?: unknown }).window = origWin
  }
})
