import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { OccupySaasSuiteWindow } from '@/components/uprize/occupysaas-suite-window'
import { EnterpriseWorkOsWindow } from '@/components/uprize/enterprise-workos-window'
import {
  UprizeBasicWindowHost,
  type BasicOsWindow,
  type BasicWindowHostProps,
} from '@/components/uprize/uprize-basic-windows'
import { UPRIZE_BASIC_APPS, UPRIZE_DEFAULT_ROLODEX } from '@/components/uprize/uprize-basics'
import { parseShellCommand } from '@/components/uprize/voice-command-engine'
import { getOccupySaasStaticPreview } from '@/components/uprize/static-client-fallback'

const ROOT = process.cwd()

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('getOccupySaasStaticPreview lists all 10 Occupy Hydra apps, bundles, and 4 Aitherium deploy engines', () => {
  const preview = getOccupySaasStaticPreview()
  assert.equal(preview.mode, 'static_preview')
  assert.deepEqual(
    preview.apps.map((a) => a.id),
    [
      'zeroauthy',
      'salescompel',
      'gidora',
      'signxline',
      'sophidora',
      'servidora',
      'serenehr',
      'whisperwell',
      'greetwell',
      'datawell',
    ],
  )
  assert.ok(preview.bundles.length >= 7)
  assert.deepEqual(
    preview.engines.map((e) => e.id),
    ['aitherzero', 'awrun', 'aithercomet', 'quadlet'],
  )
})

test('OccupySaasSuiteWindow renders all 6 enterprise apps and Deploy Studio without STANDBY strings', () => {
  const suiteHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'suite' }))
  assert.ok(suiteHtml.includes('data-occupysaas-suite="true"'))
  for (const label of [
    'ZeroAuthy',
    'SalesCompel',
    'Gidora',
    'SignXLine',
    'Sophidora',
    'Servidora',
    'Auth0 / Okta',
    'Salesforce CRM',
    'Jira Cloud',
    'DocuSign eSignature',
    'Confluence Wiki',
    'ServiceNow ITSM',
  ]) {
    assert.ok(suiteHtml.includes(label), `Missing OccupySaaS suite label: ${label}`)
  }
  assert.equal(/standby/i.test(suiteHtml), false, 'OccupySaasSuiteWindow must not emit STANDBY labels')

  const deployHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'deploy' }))
  for (const label of [
    'AitherZero',
    'awrun',
    'AitherComet',
    'Podman Quadlet',
    'Full OccupySaaS Business Suite',
    'Revenue &amp; Contracts Stack',
    'Engineering &amp; Knowledge Stack',
    'IT Service &amp; Operations Stack',
  ]) {
    assert.ok(deployHtml.includes(label), `Missing deploy engine/bundle label: ${label}`)
  }
  assert.equal(/standby/i.test(deployHtml), false)
})

test('EnterpriseWorkOsWindow embeds Business Suite (6) and Deploy tabs cleanly', () => {
  const suiteTabHtml = renderToStaticMarkup(
    React.createElement(EnterpriseWorkOsWindow, { initialTab: 'suite' }),
  )
  assert.ok(suiteTabHtml.includes('Business Suite (6)'))
  assert.ok(suiteTabHtml.includes('data-occupysaas-suite="true"'))
  assert.ok(suiteTabHtml.includes('ZeroAuthy'))
  assert.ok(suiteTabHtml.includes('Servidora'))
  assert.equal(/standby/i.test(suiteTabHtml), false)

  const deployTabHtml = renderToStaticMarkup(
    React.createElement(EnterpriseWorkOsWindow, { initialTab: 'deploy' }),
  )
  assert.ok(deployTabHtml.includes('data-occupysaas-suite="true"'))
  assert.ok(deployTabHtml.includes('AitherZero'))
  assert.ok(deployTabHtml.includes('AitherComet'))
  assert.ok(deployTabHtml.includes('awrun'))
  assert.equal(/standby/i.test(deployTabHtml), false)
})

test('UprizeBasicWindowHost renders standalone occupysaas window cleanly', () => {
  const win: BasicOsWindow = {
    id: 'occupysaas',
    title: 'OccupySaaS Business Suite · WorkOS Deploy',
    minimized: false,
    maximized: false,
    x: 64,
    y: 52,
    w: 960,
    h: 640,
    z: 30,
  }
  const props: BasicWindowHostProps = {
    windows: [win],
    focusedId: 'occupysaas',
    swept: false,
    accentHex: '#10B981',
    shellMode: 'workspace',
    density: 524288,
    sceneId: 0,
    ttsEnabled: true,
    onFocus: () => {},
    onMove: () => {},
    onResize: () => {},
    onToggleMaximize: () => {},
    onMinimize: () => {},
    onClose: () => {},
    onCustomize: () => {},
    onUndoCustom: () => {},
    onToggleNative: () => {},
    onRunCommand: () => {},
    onGenerateFromText: () => {},
    onChangeShellMode: () => {},
    onChangeDensity: () => {},
    onChangeScene: () => {},
    onToggleTts: () => {},
  }
  const html = renderToStaticMarkup(React.createElement(UprizeBasicWindowHost, props))
  assert.ok(html.includes('data-occupysaas-suite="true"'))
  assert.ok(html.includes('ZeroAuthy'))
  assert.ok(html.includes('Sophidora'))
  assert.equal(/standby/i.test(html), false)
})

test('UPRIZE_BASIC_APPS, Rolodex, Voice commands, and OS dock wire the full OccupySaaS suite', () => {
  assert.ok(UPRIZE_BASIC_APPS.some((a) => a.id === 'basic_occupysaas' && a.basicWindowId === 'occupysaas'))
  assert.ok(UPRIZE_BASIC_APPS.some((a) => a.id === 'basic_workos' && a.basicWindowId === 'workos'))
  assert.ok(UPRIZE_DEFAULT_ROLODEX.some((r) => r.target === 'occupysaas'))
  const orders = UPRIZE_DEFAULT_ROLODEX.map((r) => r.order)
  assert.equal(new Set(orders).size, orders.length)

  for (const phrase of [
    'open occupysaas',
    'open business suite',
    'deploy business suite',
    'open gidora',
    'open jira',
    'open signxline',
    'open docusign',
    'open sophidora',
    'open confluence',
    'open servidora',
    'open servicenow',
  ]) {
    assert.deepEqual(parseShellCommand(phrase), {
      kind: 'open_app',
      appId: 'occupysaas',
      label: 'OccupySaaS Business Suite',
    })
  }

  const appSrc = readSrc('src/components/os/apps/uprize-os-app.tsx')
  assert.ok(appSrc.includes('data-uprize-suite-pill="true"'))
  const suiteSrc = readSrc('src/components/uprize/occupysaas-suite-window.tsx')
  assert.equal(/standby/i.test(suiteSrc), false, 'occupysaas-suite-window.tsx must not contain standby text')
})
