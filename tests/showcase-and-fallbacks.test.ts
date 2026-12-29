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
