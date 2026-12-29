import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyPromptTask,
  executeWithModelFallback,
  isBlockedProvider,
  isLaneCooled,
  rankModelsForTask,
  recordLaneResult,
  resetRouterState,
  selectModelRoute,
} from '@/lib/model-router'
import { handleGenerateUiPayload, resetGenerateUiRateLimit } from '@/lib/generate-ui-core'
import { createInitialContextEnvelope } from '@/lib/context-envelope'

test('isBlockedProvider rejects anthropic/claude and rankModelsForTask filters non-chat models', () => {
  assert.equal(isBlockedProvider('claude-3-5-sonnet'), true)
  assert.equal(isBlockedProvider('https://api.anthropic.com/v1'), true)
  assert.equal(isBlockedProvider('aitherzeal-35b'), false)

  const rankedQuick = rankModelsForTask(
    ['aitherzeal-35b', 'bonsai2-4b', 'whisper-large', 'claude-3-opus', 'nomic-embed-text', 'aithercore-14b-omni'],
    'quick_control',
  )
  assert.deepEqual(rankedQuick, ['bonsai2-4b', 'aithercore-14b-omni', 'aitherzeal-35b'])

  const rankedDeep = rankModelsForTask(['bonsai2-4b', 'aitherzeal-35b-engineer-mixed', 'aithercore-14b-omni'], 'deep_reasoning')
  assert.equal(rankedDeep[0], 'aitherzeal-35b-engineer-mixed')
})

test('classifyPromptTask maps control, vision, deep reasoning, and ui synthesis', () => {
  assert.equal(classifyPromptTask('set volume 50'), 'quick_control')
  assert.equal(classifyPromptTask('take screenshot and run vision grounding on CRM'), 'vision_grounding')
  assert.equal(
    classifyPromptTask('Analyze and audit multi-step compliance threat forecast across all WorkOS tenants'),
    'deep_reasoning',
  )
  assert.equal(classifyPromptTask('Build an interactive sprint board'), 'ui_synthesis')
})

test('EMA latency tracking & 90s cooldown demotion fallback cleanly', async () => {
  resetRouterState()
  const now = 1_000_000
  recordLaneResult('http://127.0.0.1:10000', 'aithercore-14b-omni', {
    ok: false,
    latencyMs: 500,
    now,
  })
  assert.equal(isLaneCooled('http://127.0.0.1:10000', 'aithercore-14b-omni', now + 10_000), true)

  const route = selectModelRoute({
    taskClass: 'ui_synthesis',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['aithercore-14b-omni'],
      'http://127.0.0.1:8150': ['aitherzeal-35b'],
    },
    allowLocalLoopback: true,
    now: now + 1000,
  })
  assert.equal(route.schema, 'aither.model_route.v1')
  assert.equal(route.selected_endpoint, 'http://127.0.0.1:8150')
  assert.equal(route.fallback_used, true)
  assert.equal(isLaneCooled('http://127.0.0.1:10000', 'aithercore-14b-omni', now + 95_000), false)

  resetRouterState()
  const freshRoute = selectModelRoute({
    taskClass: 'ui_synthesis',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['aithercore-14b-omni'],
      'http://127.0.0.1:8150': ['aitherzeal-35b'],
    },
    allowLocalLoopback: true,
  })
  const exec = await executeWithModelFallback({
    decision: freshRoute,
    invoke: async (cand) => {
      if (cand.endpoint === 'http://127.0.0.1:10000') return { ok: false, error: '503' }
      return { ok: true, value: 'ok-from-8150' }
    },
  })
  assert.equal(exec.ok, true)
  assert.equal(exec.value, 'ok-from-8150')
  assert.equal(exec.route.fallback_used, true)
  assert.equal(exec.route.selected_endpoint, 'http://127.0.0.1:8150')
})

test('handleGenerateUiPayload validates 400, emits X-RateLimit-* + modelRoute + context_id, and 429 on limit', async () => {
  resetRouterState()
  resetGenerateUiRateLimit()

  const bad = await handleGenerateUiPayload({
    body: { prompt: '   ' },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.1' }),
    env: {},
  })
  assert.equal(bad.status, 400)

  const ctx = createInitialContextEnvelope({ os_tier: 'uprizeos', workspace_id: 4 })
  const okRes = await handleGenerateUiPayload({
    body: {
      prompt: 'Build an enterprise budget tracker',
      contextEnvelope: ctx,
    },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.2' }),
    env: {},
  })
  assert.equal(okRes.status, 200)
  assert.equal(okRes.headers['X-RateLimit-Limit'], '40')
  assert.equal(okRes.headers['X-RateLimit-Remaining'], '39')
  assert.equal(okRes.json.ok, true)
  assert.equal(okRes.json.context_id, ctx.envelope_id)
  assert.equal(okRes.json.scrubbed, true)
  assert.ok(okRes.json.modelRoute)
  assert.ok(okRes.json.usage)

  for (let i = 0; i < 39; i++) {
    const r = await handleGenerateUiPayload({
      body: { prompt: `Request ${i}` },
      headers: new Headers({ 'x-forwarded-for': '10.0.0.2' }),
      env: {},
    })
    assert.equal(r.status, 200)
  }
  const limited = await handleGenerateUiPayload({
    body: { prompt: 'Request 41' },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.2' }),
    env: {},
  })
  assert.equal(limited.status, 429)
  assert.equal(limited.headers['X-RateLimit-Remaining'], '0')
})

test('R3 hardening: claude3.5 blocklist, non-chat configuredModel fallback, EMA latency sorting, and fallback billing + action scrubbing', async () => {
  resetRouterState()
  resetGenerateUiRateLimit()

  assert.equal(isBlockedProvider('claude3.5-sonnet'), true)
  assert.equal(isBlockedProvider('claude3-sonnet'), true)

  // Non-chat configuredModel falls back to discovered chat model on configuredBaseUrl
  const nonChatRoute = selectModelRoute({
    taskClass: 'ui_synthesis',
    configuredBaseUrl: 'http://127.0.0.1:10000',
    configuredModel: 'whisper-large-v3',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['whisper-large-v3', 'aithercore-14b-omni'],
    },
    allowLocalLoopback: false,
  })
  assert.equal(nonChatRoute.selected_model, 'aithercore-14b-omni')

  // EMA latency sorting demotes 15000ms primary in favor of 60ms secondary
  recordLaneResult('http://127.0.0.1:10000', 'aithercore-14b-omni', { ok: true, latencyMs: 15000 })
  recordLaneResult('http://127.0.0.1:8150', 'aitherzeal-35b', { ok: true, latencyMs: 60 })
  const emaRoute = selectModelRoute({
    taskClass: 'ui_synthesis',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['aithercore-14b-omni'],
      'http://127.0.0.1:8150': ['aitherzeal-35b'],
    },
    allowLocalLoopback: true,
  })
  assert.equal(emaRoute.selected_endpoint, 'http://127.0.0.1:8150')
  assert.equal(emaRoute.selected_model, 'aitherzeal-35b')

  // Falling back from failing remote BYOK endpoint to deterministic-a2ui reports $0 sovereign usage & scrubs action payloads
  resetRouterState()
  let capturedUserMsg = ''
  const res = await handleGenerateUiPayload({
    body: {
      prompt: 'Update budget card',
      action: {
        name: 'submit_ghp_1234567890abcdef123456',
        context: { token: 'xoxb-1234567890-secret' },
      },
      dataModel: { password: 'mysecretpassword123' },
    },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.9' }),
    env: { OPENAI_BASE_URL: 'https://api.example-byok.test/v1', UPRIZE_MODEL: 'custom-byok-model' },
    fetchImpl: async (_url, init) => {
      const bodyStr = String(init?.body || '')
      if (bodyStr.includes('chat/completions') || bodyStr.includes('"messages"')) {
        capturedUserMsg = bodyStr
      }
      return new Response(JSON.stringify({ error: 'upstream down' }), { status: 502 })
    },
  })
  assert.equal(res.status, 200)
  const route = res.json.modelRoute as { cloud_egress: boolean; cost_badge: string; selected_model: string }
  const usage = res.json.usage as { cost_usd: number; sovereign: boolean }
  assert.equal(route.selected_model, 'deterministic-a2ui')
  assert.equal(route.cloud_egress, false)
  assert.equal(route.cost_badge, 'Static')
  assert.equal(usage.cost_usd, 0)
  assert.equal(usage.sovereign, true)
  assert.equal(capturedUserMsg.includes('ghp_1234567890abcdef123456'), false)
  assert.equal(capturedUserMsg.includes('xoxb-1234567890-secret'), false)
  assert.equal(capturedUserMsg.includes('mysecretpassword123'), false)
})

test('R3/R2-5 remediation: claudev2 block, 3-bucket EMA transitivity & reason, and nested/fallback a2uiSource scrubbing', async () => {
  resetRouterState()
  resetGenerateUiRateLimit()

  assert.equal(isBlockedProvider('claudev2'), true)
  assert.equal(isBlockedProvider('claudev2.1'), true)
  assert.equal(isBlockedProvider('anthropic/claudev2'), true)
  assert.equal(isBlockedProvider('claudette'), false)

  // [15000ms primary, 60ms secondary] (no cooldown) -> EMA demoted reason (never '90s cooldown')
  recordLaneResult('http://127.0.0.1:10000', 'aithercore-14b-omni', { ok: true, latencyMs: 15000 })
  recordLaneResult('http://127.0.0.1:8150', 'aitherzeal-35b', { ok: true, latencyMs: 60 })
  const demotedRoute = selectModelRoute({
    taskClass: 'ui_synthesis',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['aithercore-14b-omni'],
      'http://127.0.0.1:8150': ['aitherzeal-35b'],
    },
    allowLocalLoopback: true,
  })
  assert.equal(demotedRoute.selected_model, 'aitherzeal-35b')
  assert.ok(demotedRoute.reason.includes('Primary lane EMA demoted'))
  assert.equal(demotedRoute.reason.includes('90s cooldown'), false)

  // Transitivity: [500ms, undefined, 60ms] must select 60ms lane
  resetRouterState()
  recordLaneResult('http://127.0.0.1:10000', 'aithercore-14b-omni', { ok: true, latencyMs: 500 })
  recordLaneResult('http://127.0.0.1:8150', 'aitherzeal-35b', { ok: true, latencyMs: 60 })
  const transitiveRoute = selectModelRoute({
    taskClass: 'ui_synthesis',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['aithercore-14b-omni', 'aitherbits-4b-v3-omni'],
      'http://127.0.0.1:8150': ['aitherzeal-35b'],
    },
    allowLocalLoopback: true,
  })
  assert.equal(transitiveRoute.selected_model, 'aitherzeal-35b')

  // [60ms primary, undefined secondary] must keep 60ms primary
  resetRouterState()
  recordLaneResult('http://127.0.0.1:10000', 'aithercore-14b-omni', { ok: true, latencyMs: 60 })
  const keepMeasured = selectModelRoute({
    taskClass: 'ui_synthesis',
    discoveredByEndpoint: {
      'http://127.0.0.1:10000': ['aithercore-14b-omni'],
      'http://127.0.0.1:8150': ['aitherzeal-35b'],
    },
    allowLocalLoopback: true,
  })
  assert.equal(keepMeasured.selected_model, 'aithercore-14b-omni')
  assert.equal(keepMeasured.reason.includes('90s cooldown'), false)

  // R2-5a + R2-5b: nested JSON strings + fallback a2uiSource (with and without action.name) leak zero secrets
  resetRouterState()
  let capturedLlmBody = ''
  const nestedRes = await handleGenerateUiPayload({
    body: {
      prompt: 'Update dashboard',
      action: {
        name: 'submit_action',
        context: {
          brief: 'ghp_1234567890abcdefghij1234567890',
          nested: JSON.stringify({ password: 'nested_hunter2_secret', api_key: 'nested_api_secret_99' }),
        },
      },
      dataModel: {
        brief: 'sk-proj-secretdata12345678901234',
        nestedData: JSON.stringify({ secret: 'deep_json_secret_1234' }),
      },
    },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.21' }),
    env: { OPENAI_BASE_URL: 'https://api.example-byok.test/v1', UPRIZE_MODEL: 'custom-byok-model' },
    fetchImpl: async (_url, init) => {
      const b = String(init?.body || '')
      if (b.includes('"messages"')) capturedLlmBody = b
      return new Response(JSON.stringify({ error: 'down' }), { status: 502 })
    },
  })
  assert.equal(nestedRes.status, 200)
  const fallbackA2ui = String(nestedRes.json.a2uiSource || '')
  for (const secret of [
    'nested_hunter2_secret',
    'nested_api_secret_99',
    'deep_json_secret_1234',
    'ghp_1234567890abcdefghij1234567890',
    'sk-proj-secretdata12345678901234',
  ]) {
    assert.equal(capturedLlmBody.includes(secret), false, `Leaked ${secret} in LLM userMsg`)
    assert.equal(fallbackA2ui.includes(secret), false, `Leaked ${secret} in fallback a2uiSource`)
  }

  // Without action.name, dataModel.brief still must not leak into fallback a2uiSource
  const noActionNameRes = await handleGenerateUiPayload({
    body: {
      prompt: 'Build monitor view',
      verb: 'shop',
      action: { context: { query: 'xoxb-1234567890-action-leak' } },
      dataModel: { query: 'AKIAIOSFODNN7EXAMPLE' },
    },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.22' }),
    env: {},
  })
  const noNameA2ui = String(noActionNameRes.json.a2uiSource || '')
  assert.equal(noNameA2ui.includes('xoxb-1234567890-action-leak'), false)
  assert.equal(noNameA2ui.includes('AKIAIOSFODNN7EXAMPLE'), false)

  // Revenue/forecast prompts infer finance verb without false-matching non-finance words like "array"
  const revRes = await handleGenerateUiPayload({
    body: { prompt: 'build an interactive Q4 revenue forecast' },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.23' }),
    env: {},
  })
  assert.equal(revRes.status, 200)
  assert.equal(revRes.json.verb, 'finance')

  const arrWordRes = await handleGenerateUiPayload({
    body: { prompt: 'build an interactive array visualizer' },
    headers: new Headers({ 'x-forwarded-for': '10.0.0.24' }),
    env: {},
  })
  assert.equal(arrWordRes.status, 200)
  assert.equal(arrWordRes.json.verb, 'create')
})
