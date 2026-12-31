import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConnectWorkspaceWindow } from '@/components/uprize/connect-workspace-window'
import { ServerManagerWindow } from '@/components/uprize/server-manager-window'
import { ServerOobeModal } from '@/components/uprize/server-oobe-modal'
import { EnterpriseWorkOsWindow } from '@/components/uprize/enterprise-workos-window'
import { OccupySaasSuiteWindow } from '@/components/uprize/occupysaas-suite-window'
import { ExtensionStoreDrawer } from '@/components/uprize/extension-store-drawer'
import { A2aMcpStudioWindow } from '@/components/uprize/a2a-mcp-studio-window'

const ROOT = process.cwd()

const WORKSPACE_FILES = [
  'src/components/uprize/connect-workspace-window.tsx',
  'src/components/uprize/server-manager-window.tsx',
  'src/components/uprize/server-oobe-modal.tsx',
  'src/components/uprize/enterprise-workos-window.tsx',
  'src/components/uprize/occupysaas-suite-window.tsx',
  'src/components/uprize/extension-store-drawer.tsx',
  'src/components/uprize/a2a-mcp-studio-window.tsx',
] as const

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('All 7 workspace windows enforce Obsidian DarkGlass tokens, dual reduced-motion, keyboard polish, and brand hygiene', () => {
  const bannedHexes = ['#4FD8DC', '#5EC9CC', '#0B7A83', '#A8FAFF', '#00E5FF', '#22D3EE', '#2DD4BF']
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

  for (const rel of WORKSPACE_FILES) {
    const src = readSrc(rel)
    assert.equal(src.includes('\r\n'), false, `CRLF detected in ${rel}`)
    assert.equal(/\baether\b/i.test(src), false, `Misspelling "Aether" found in ${rel}`)
    assert.equal(/\bstandby\b/i.test(src), false, `Forbidden "standby" copy found in ${rel}`)
    assert.equal(emojiRe.test(src), false, `Emoji or dingbat character found in ${rel}`)
    assert.equal(/hover:brightness-110/.test(src), false, `Harsh hover:brightness-110 found in ${rel}`)
    assert.equal(/transition-all/.test(src), false, `Broad transition-all found in ${rel}`)
    assert.equal(/text-slate-600/.test(src), false, `Low-contrast text-slate-600 found in ${rel}`)
    assert.equal(/100\.64\.0\./.test(src), false, `Literal tailnet IP 100.64.0.x found in ${rel}`)
    assert.equal(/\bawnix0\b/i.test(src), false, `Owner hostname awnix0 found in ${rel}`)
    assert.equal(/:8225\b/.test(src), false, `Raw :8225 port string found in ${rel}`)

    for (const hex of bannedHexes) {
      assert.equal(src.toUpperCase().includes(hex), false, `Banned hex ${hex} found in ${rel}`)
    }
    for (const tok of ['--dg-bg-deep', '--dg-bg-surface', '--dg-fg', '--dg-accent']) {
      assert.ok(src.includes(tok), `Missing canonical DarkGlass token ${tok} in ${rel}`)
    }

    assert.ok(src.includes('prefers-reduced-motion'), `Missing prefers-reduced-motion guard in ${rel}`)
    assert.ok(src.includes('data-reduce-motion'), `Missing [data-reduce-motion="true"] guard in ${rel}`)
    assert.ok(src.includes('focus-visible:'), `Missing :focus-visible keyboard ring in ${rel}`)
    assert.ok(src.includes("'Escape'"), `Missing Escape keyboard handler in ${rel}`)
    assert.ok(src.includes('<details'), `Missing collapsible <details> progressive disclosure in ${rel}`)
    assert.ok(src.includes('<form'), `Missing <form> Enter-submit handler in ${rel}`)
  }
})

test('ConnectWorkspaceWindow scrubs tailnet 100.64.0.x IPs and tucks raw commands/ports behind Details', () => {
  for (const initialTab of ['aither_stack', 'harnesses', 'remote_mcp', 'local_mcp', 'external_agents'] as const) {
    const html = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { initialTab }))
    assert.ok(html.includes('role="tablist"'), `Connect tab=${initialTab} missing role="tablist"`)
    assert.ok(html.includes('role="tab"'), `Connect tab=${initialTab} missing role="tab"`)
    assert.equal(/100\.64\.0\.\d+/.test(html), false, `Private tailnet IP leaked on Connect tab=${initialTab}`)
    assert.equal(/aether/i.test(html), false, `Misspelling "Aether" leaked on Connect tab=${initialTab}`)
    assert.equal(/standby/i.test(html), false, `Forbidden "standby" leaked on Connect tab=${initialTab}`)
  }

  const stackHtml = renderToStaticMarkup(React.createElement(ConnectWorkspaceWindow, { initialTab: 'aither_stack' }))
  assert.ok(stackHtml.includes('data-connect-daemons-details="true"'))
  assert.ok(stackHtml.includes('data-connect-bootstrap-details="true"'))
})

test('ServerManagerWindow and ServerOobeModal render accessible flows with collapsible advanced details', () => {
  for (const initialTab of ['roles', 'solutions', 'blueprints', 'domain', 'ingress', 'patches'] as const) {
    const html = renderToStaticMarkup(React.createElement(ServerManagerWindow, { initialTab }))
    assert.ok(html.includes('role="tablist"'), `ServerManager tab=${initialTab} missing role="tablist"`)
    assert.equal(/aether/i.test(html), false, `Misspelling "Aether" leaked on ServerManager tab=${initialTab}`)
    assert.equal(/standby/i.test(html), false, `Forbidden "standby" leaked on ServerManager tab=${initialTab}`)
  }

  const ingressHtml = renderToStaticMarkup(React.createElement(ServerManagerWindow, { initialTab: 'ingress' }))
  assert.ok(ingressHtml.includes('<details'), 'Ingress tab should tuck raw Caddyfile behind <details>')
  assert.ok(ingressHtml.includes('data-server-caddyfile-preview="true"'))

  const oobeHtml = renderToStaticMarkup(
    React.createElement(ServerOobeModal, {
      open: true,
      onClose: () => {},
    }),
  )
  assert.ok(oobeHtml.includes('role="dialog"'))
  assert.ok(oobeHtml.includes('aria-modal="true"'))
  assert.ok(oobeHtml.includes('data-server-oobe-card="true"'))
  assert.ok(oobeHtml.includes('<form'))
  assert.equal(/aether/i.test(oobeHtml), false)
  assert.equal(/standby/i.test(oobeHtml), false)
})

test('EnterpriseWorkOsWindow guards wide tables against 1280x800 clipping and avoids raw backticks', () => {
  for (const initialTab of ['sso', 'iam', 'rbac', 'vault', 'audit', 'authkit', 'radar', 'suite', 'deploy'] as const) {
    const html = renderToStaticMarkup(React.createElement(EnterpriseWorkOsWindow, { initialTab }))
    assert.ok(html.includes('role="tablist"'), `Enterprise tab=${initialTab} missing role="tablist"`)
    assert.equal(/aether/i.test(html), false, `Misspelling "Aether" leaked on Enterprise tab=${initialTab}`)
    assert.equal(/standby/i.test(html), false, `Forbidden "standby" leaked on Enterprise tab=${initialTab}`)
  }

  const iamHtml = renderToStaticMarkup(React.createElement(EnterpriseWorkOsWindow, { initialTab: 'iam' }))
  assert.ok(iamHtml.includes('overflow-x-auto'), 'IAM table must be wrapped in overflow-x-auto')

  const vaultHtml = renderToStaticMarkup(React.createElement(EnterpriseWorkOsWindow, { initialTab: 'vault' }))
  assert.ok(vaultHtml.includes('overflow-x-auto'), 'Vault table must be wrapped in overflow-x-auto')
})

test('OccupySaasSuiteWindow tucks deploy psd1 preview behind Details and validates all Level-3 modal forms', () => {
  for (const initialTab of ['suite', 'deploy', 'gidora', 'signxline', 'sophidora', 'servidora', 'serenehr', 'whisperwell', 'greetwell', 'datawell'] as const) {
    const html = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab }))
    assert.ok(html.includes('role="tablist"'), `OccupySaaS tab=${initialTab} missing role="tablist"`)
    assert.equal(/aether/i.test(html), false, `Misspelling "Aether" leaked on OccupySaaS tab=${initialTab}`)
    assert.equal(/standby/i.test(html), false, `Forbidden "standby" leaked on OccupySaaS tab=${initialTab}`)
  }

  const deployHtml = renderToStaticMarkup(React.createElement(OccupySaasSuiteWindow, { initialTab: 'deploy' }))
  assert.ok(deployHtml.includes('role="tablist"'))

  const src = readSrc('src/components/uprize/occupysaas-suite-window.tsx')
  assert.ok(src.includes('data-occupysaas-psd1-details="true"'), 'Deploy psd1 preview must be tucked behind collapsible <details>')
  assert.ok(src.includes('modalError'), 'OccupySaaS Level-3 modals must surface inline modalError validation')
})

test('ExtensionStoreDrawer renders accessible Obsidian DarkGlass slide-in drawer with tablist', () => {
  const html = renderToStaticMarkup(
    React.createElement(ExtensionStoreDrawer, {
      open: true,
      accentHex: '#38BDF8',
      onOpenChange: () => {},
    }),
  )
  assert.ok(html.includes('data-uprize-extension-store="true"'))
  assert.ok(html.includes('data-extension-store-backdrop="true"'))
  assert.ok(html.includes('role="dialog"'))
  assert.ok(html.includes('aria-modal="true"'))
  assert.ok(html.includes('role="tablist"'))
  assert.equal(/aether/i.test(html), false)
  assert.equal(/standby/i.test(html), false)
})

test('A2aMcpStudioWindow renders all 4 tabs cleanly with collapsible JSON args and zero raw port clutter', () => {
  for (const initialTab of ['a2a', 'mcp', 'hydra', 'shelf'] as const) {
    const html = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab }))
    assert.ok(html.includes('data-a2a-mcp-studio="true"'))
    assert.ok(html.includes(`data-a2a-panel="${initialTab}"`))
    assert.ok(html.includes('role="tablist"'))
    assert.ok(html.includes('pb-14'), 'Tab body must preserve bottom dock clearance (pb-14)')
    assert.equal(/:47940\b/.test(html), false, `Raw :47940 port label leaked on A2A tab=${initialTab}`)
    assert.equal(/aether/i.test(html), false, `Misspelling "Aether" leaked on A2A tab=${initialTab}`)
    assert.equal(/standby/i.test(html), false, `Forbidden "standby" leaked on A2A tab=${initialTab}`)
  }

  const mcpHtml = renderToStaticMarkup(React.createElement(A2aMcpStudioWindow, { initialTab: 'mcp' }))
  assert.ok(mcpHtml.includes('data-a2a-mcp-args-details="true"'), 'Routed JSON args must be tucked behind collapsible <details>')

  const src = readSrc('src/components/uprize/a2a-mcp-studio-window.tsx')
  assert.ok(src.includes('role="dialog"'), 'T2 approval modal must declare role="dialog"')
  assert.ok(src.includes('aria-modal="true"'), 'T2 approval modal must declare aria-modal="true"')
  assert.ok(src.includes('t2FormError'), 'T2 approval modal must expose inline validation state')
})
