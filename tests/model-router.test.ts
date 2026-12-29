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
