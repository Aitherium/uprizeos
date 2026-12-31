import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  clampExistingWindowRect,
  computeBoundedWindowRect,
  computeWorkspaceChromeInsets,
  shouldDefaultWindowMaximized,
} from '../src/lib/window-geometry'

const ROOT = path.resolve(__dirname, '../..')

test('computeWorkspaceChromeInsets kills the 38px ghost top offset when Adaptive Bar owns window tray', () => {
  const embWork = computeWorkspaceChromeInsets({
    isEmbedded: true,
    activeOsTier: 'uprizeos',
    shellMode: 'workspace',
    adaptiveBarEnabled: true,
    openWindowCount: 2,
  })
  assert.equal(embWork.showWindowStrip, false)
  assert.equal(embWork.showAdaptiveBar, true)
  assert.equal(embWork.topChromePx, 0)
  assert.equal(embWork.bottomChromePx, 48)
  assert.equal(embWork.layer1Class, 'top-0 bottom-[48px]')

  const embFairies = computeWorkspaceChromeInsets({
    isEmbedded: true,
    activeOsTier: 'fairies',
    shellMode: 'workspace',
    adaptiveBarEnabled: true,
    openWindowCount: 1,
  })
  assert.equal(embFairies.showWindowStrip, false)
  assert.equal(embFairies.layer1Class, 'top-0 bottom-[48px]')

  // Standalone Work with Adaptive Bar ON: no +38px ghost strip above Layer 1
  const soloWork = computeWorkspaceChromeInsets({
    isEmbedded: false,
    activeOsTier: 'uprizeos',
    shellMode: 'workspace',
    adaptiveBarEnabled: true,
    openWindowCount: 1,
  })
  assert.equal(soloWork.showWindowStrip, false)
  assert.equal(soloWork.topChromePx, 34)
  assert.equal(soloWork.layer1Class, 'top-[var(--awnix-top-inset,34px)] bottom-[var(--awnix-bottom-inset,60px)]')

  // When Adaptive Bar is OFF and windows exist, top strip renders and reserves 38px
  const embNoBar = computeWorkspaceChromeInsets({
    isEmbedded: true,
    activeOsTier: 'uprizeos',
    shellMode: 'workspace',
    adaptiveBarEnabled: false,
    openWindowCount: 1,
  })
  assert.equal(embNoBar.showWindowStrip, true)
  assert.equal(embNoBar.showAdaptiveBar, false)
  assert.equal(embNoBar.topChromePx, 38)
  assert.equal(embNoBar.bottomChromePx, 0)
  assert.equal(embNoBar.layer1Class, 'top-[38px] bottom-0')
})

test('computeBoundedWindowRect removes 860x540 cap, stops double-subtracting height, and anchors near top edge', () => {
  const rect = computeBoundedWindowRect(920, 560, 0, true, {
    vw: 1440,
    vh: 900,
    showWindowStrip: false,
    showAdaptiveBar: true,
  })
  assert.equal(rect.y, 8)
  assert.ok(rect.w > 1200, `expected uncapped embedded width > 1200, got ${rect.w}`)
  assert.ok(rect.h > 700, `expected uncapped embedded height > 700, got ${rect.h}`)

  // Narrow embedded pane still fits cleanly with 8px margins and zero overflow
  const narrow = computeBoundedWindowRect(920, 560, 0, true, {
    vw: 520,
    vh: 720,
    showWindowStrip: false,
    showAdaptiveBar: true,
  })
  assert.equal(narrow.x, 8)
  assert.equal(narrow.y, 8)
  assert.equal(narrow.w, 504)
  assert.ok(narrow.h <= 656)

  // Clamping respects exact stage bounds without double-subtracting chrome
  const clamped = clampExistingWindowRect(
    { x: 400, y: 500, w: 900, h: 700 },
    true,
    { vw: 1000, vh: 800, showWindowStrip: false, showAdaptiveBar: true },
  )
  assert.ok(clamped.x + clamped.w <= 992)
  assert.ok(clamped.y + clamped.h <= 744)
  assert.equal(shouldDefaultWindowMaximized(true), true)
  assert.equal(shouldDefaultWindowMaximized(false), true)
})

test('All 4 OS tiers source contracts: zero ghost 38px band, zero 212px Hearth bottom void, zero 960x640/860x540 caps', () => {
  const uprizeSrc = fs.readFileSync(path.join(ROOT, 'src/components/os/apps/uprize-os-app.tsx'), 'utf8')
  assert.match(uprizeSrc, /workspaceChrome\.showWindowStrip/)
  assert.match(uprizeSrc, /workspaceChrome\.layer1Class/)
  assert.doesNotMatch(uprizeSrc, /Math\.min\(860,\s*availW\)/)
  assert.doesNotMatch(uprizeSrc, /Math\.min\(540,\s*availH\)/)

  const hearthJs = fs.readFileSync(path.join(ROOT, 'public/hearth/hearth.js'), 'utf8')
  assert.match(hearthJs, /inOsWmState\.maximized\[winId\] === undefined/)
  assert.match(hearthJs, /openaw:embed_config/)
  assert.doesNotMatch(hearthJs, /Math\.min\(960,/)
  assert.doesNotMatch(hearthJs, /Math\.min\(640,/)
  assert.doesNotMatch(hearthJs, /\(stageH - h\) \* 0\.35/)

  const hearthCss = fs.readFileSync(path.join(ROOT, 'public/hearth/hearth.css'), 'utf8')
  assert.doesNotMatch(hearthCss, /--wm-bottom,\s*212px/)
  assert.match(hearthCss, /body\.is-embedded\.hide-prompt \.in-os-wm/)
  assert.match(hearthCss, /body\.is-embedded \.in-os-topbar/)
  // CRITICAL REGRESSION GUARD: hide-prompt must NEVER hide .hearth-footer (which hosts HomeOS & AitherOS Glass App Docks!)
  assert.doesNotMatch(hearthCss, /body\.is-embedded\.hide-prompt \.hearth-footer\s*,/)
  assert.match(hearthCss, /body\.is-embedded\.hide-prompt \.hearth-footer\s*\{\s*display:\s*flex !important;/)
  assert.match(hearthCss, /body\.is-embedded\.hide-prompt \.hearth-footer-row/)

  // Unified Ecosystem Apps & Store must be reachable across HomeOS, AitherOS, UprizeOS & FAIRIES
  const hearthHtml = fs.readFileSync(path.join(ROOT, 'public/hearth/index.html'), 'utf8')
  assert.match(hearthHtml, /data-open-apps-store="1"/)
  assert.match(hearthHtml, /id="homeos-dock-pinned"/)
  assert.match(hearthHtml, /id="aitheros-dock-pinned"/)
  assert.match(hearthJs, /OPENAW_ECOSYSTEM_APPS/)
  assert.match(hearthJs, /"apps-store":/)
  assert.match(hearthJs, /renderPinnedDockApps/)
  const extDrawer = fs.readFileSync(path.join(ROOT, 'src/components/uprize/extension-store-drawer.tsx'), 'utf8')
  assert.match(extDrawer, /data-uprize-apps-store="true"/)
  assert.match(extDrawer, /fetchEcosystemAppsCatalog/)
  assert.match(uprizeSrc, /data-uprize-store-pill="true"/)
  assert.match(uprizeSrc, /data-fairies-store-pill="true"/)

  // Hearth AI bridge must relay real openAW answers + sources + Agent Mode and NEVER return subtitle stubs
  const hweSrc = fs.readFileSync(path.join(ROOT, 'src/components/uprize/hearth-web-embed.tsx'), 'utf8')
  assert.match(hweSrc, /relayParentOpenawAi/)
  assert.match(hweSrc, /fetchDirectOpenawAi/)
  assert.match(hweSrc, /credentials:\s*'include'/)
  assert.match(hweSrc, /isRealtimeRefusalText/)
  assert.match(hweSrc, /agentSteps/)
  assert.match(hweSrc, /\/api\/research/)
  assert.doesNotMatch(hweSrc, /answer:\s*res\.subtitle \|\| res\.title/)
  assert.match(hearthJs, /isStaticPlaceholderText/)
  assert.match(hearthJs, /credentials:\s*"include"/)
  assert.match(hearthJs, /hearth\.agent_mode_v1/)
  assert.match(hearthJs, /data-hearth-agent-toggle/)
  assert.match(hearthJs, /renderAgentStepsHtml/)
  assert.match(hearthJs, /isRealtimeRefusal/)
})
