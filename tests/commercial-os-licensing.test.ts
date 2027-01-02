import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  AITHERSHOP_BASE_URL,
  CANONICAL_OS_EDITIONS,
  DEFAULT_SIGNIN_CMD,
  HOMEOS_ISO_RELEASE_URL,
  OPENAW_SIGNUP_URL,
  getEditionCheckoutUrl,
  getOsEditionSpec,
  isEntitlementRequiredResponse,
  normalizeOsEditionId,
  parseTierEntitlementNotice,
} from '../src/lib/os-editions'
import {
  isDesktopHostOrigin,
  requestDesktopTierUpgrade,
  switchNativeStage,
} from '../src/components/uprize/native-bridge'
import { OsEditionUpgradeModal } from '../src/components/uprize/os-edition-upgrade-modal'
import { WAYBAR_OS_TIERS } from '../src/components/uprize/waybar-top-bar'
import { UprizeOnboardingModal } from '../src/components/uprize/uprize-onboarding'
import { ExtensionStoreDrawer } from '../src/components/uprize/extension-store-drawer'
import { ConnectWorkspaceWindow } from '../src/components/uprize/connect-workspace-window'

const ROOT = path.resolve(__dirname, '..', '..')

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
}

test('CANONICAL_OS_EDITIONS matches exact owner-approved monthly + outright pricing, SKUs, and URLs', () => {
  assert.equal(CANONICAL_OS_EDITIONS.length, 4)

  const homeos = getOsEditionSpec('homeos')
  assert.equal(homeos.id, 'hearth')
  assert.equal(homeos.classificationLabel, 'Free Forever')
  assert.equal(homeos.pricing.free_forever, true)
  assert.equal(homeos.pricing.monthly_usd, 0)
  assert.equal(homeos.pricing.outright_usd, 0)
  assert.equal(homeos.pricing.checkout_url, HOMEOS_ISO_RELEASE_URL)
  assert.equal(getEditionCheckoutUrl('hearth', 'monthly'), HOMEOS_ISO_RELEASE_URL)
  assert.equal(getEditionCheckoutUrl('hearth', 'outright'), HOMEOS_ISO_RELEASE_URL)

  const aitheros = getOsEditionSpec('aitheros')
  assert.equal(aitheros.classificationLabel, 'Premium Commercial Upgrade')
  assert.equal(aitheros.requiredLicenseTier, 'standard')
  assert.equal(aitheros.pricing.monthly_usd, 29)
  assert.equal(aitheros.pricing.outright_usd, 249)
  assert.equal(aitheros.pricing.renewal_yr_usd, 79)
  assert.equal(aitheros.pricing.monthly_sku, 'os_aitheros_monthly')
  assert.equal(aitheros.pricing.outright_sku, 'os_aitheros_outright')
  assert.equal(getEditionCheckoutUrl('aitheros', 'monthly'), `${AITHERSHOP_BASE_URL}?sku=os_aitheros_monthly`)
  assert.equal(getEditionCheckoutUrl('aitheros', 'outright'), `${AITHERSHOP_BASE_URL}?sku=os_aitheros_outright`)

  const uprizeos = getOsEditionSpec('uprizeos')
  assert.equal(uprizeos.classificationLabel, 'Premium Commercial Upgrade')
  assert.equal(uprizeos.requiredLicenseTier, 'professional')
  assert.equal(uprizeos.pricing.monthly_usd, 99)
  assert.equal(uprizeos.pricing.outright_usd, 999)
  assert.equal(uprizeos.pricing.renewal_yr_usd, 299)
  assert.equal(uprizeos.pricing.unit, 'per node · unlimited seats')
  assert.equal(uprizeos.pricing.monthly_sku, 'os_uprizeos_monthly')
  assert.equal(uprizeos.pricing.outright_sku, 'os_uprizeos_outright')
  assert.equal(getEditionCheckoutUrl('uprizeos', 'monthly'), `${AITHERSHOP_BASE_URL}?sku=os_uprizeos_monthly`)
  assert.equal(getEditionCheckoutUrl('uprizeos', 'outright'), `${AITHERSHOP_BASE_URL}?sku=os_uprizeos_outright`)

  const fairies = getOsEditionSpec('fairies')
  assert.equal(fairies.classificationLabel, 'Premium Commercial Upgrade')
  assert.equal(fairies.requiredLicenseTier, 'sovereign')
  assert.equal(fairies.pricing.monthly_usd, 499)
  assert.equal(fairies.pricing.fleet_monthly_usd, 799)
  assert.equal(fairies.pricing.outright_usd, 2999)
  assert.equal(fairies.pricing.renewal_yr_usd, 799)
  assert.equal(fairies.pricing.monthly_sku, 'os_fairies_monthly')
  assert.equal(fairies.pricing.outright_sku, 'os_fairies_outright')
  assert.equal(getEditionCheckoutUrl('fairies', 'monthly'), `${AITHERSHOP_BASE_URL}?sku=os_fairies_monthly`)
  assert.equal(getEditionCheckoutUrl('fairies', 'outright'), `${AITHERSHOP_BASE_URL}?sku=os_fairies_outright`)

  assert.equal(normalizeOsEditionId('free'), 'hearth')
  assert.equal(normalizeOsEditionId('standard'), 'aitheros')
  assert.equal(normalizeOsEditionId('professional'), 'uprizeos')
  assert.equal(normalizeOsEditionId('sovereign'), 'fairies')
})

test('HTTP 402 entitlement_required payloads parse cleanly and never bypass via native fallback', async () => {
  assert.equal(isEntitlementRequiredResponse(402, {}), true)
  assert.equal(isEntitlementRequiredResponse(200, { entitlement_required: true }), true)
  assert.equal(isEntitlementRequiredResponse(403, { error: 'entitlement_required' }), true)
  assert.equal(isEntitlementRequiredResponse(200, { ok: true }), false)

  const parsed = parseTierEntitlementNotice('uprizeos', {
    ok: false,
    error: 'entitlement_required',
    entitlement_required: true,
    entitled: false,
    target_tier: 'uprizeos',
    target_os_tier: 'uprizeos',
    required_tier: 'professional',
    license_state: 'missing',
    license_source: 'none',
    active_license_tier: 'free',
    pricing: {
      monthly_usd: 99,
      outright_usd: 999,
      renewal_yr_usd: 299,
      checkout_url: 'https://aitherium.com/shop?sku=os_uprizeos_monthly',
      outright_checkout_url: 'https://aitherium.com/shop?sku=os_uprizeos_outright',
    },
    checkout_url: 'https://aitherium.com/shop?sku=os_uprizeos_monthly',
    signin_cmd: 'adk login',
    message: 'UprizeOS requires a verified professional license.',
  })
  assert.equal(parsed.targetTier, 'uprizeos')
  assert.equal(parsed.requiredTier, 'professional')
  assert.equal(parsed.licenseState, 'missing')
  assert.equal(parsed.signinCmd, 'adk login')
  assert.equal(parsed.pricing.monthly_usd, 99)
  assert.equal(parsed.pricing.outright_usd, 999)

  // Verify switchNativeStage on :47940 checks :47942/api/tier/upgrade FIRST; HTTP 402 blocks BOTH /api/stage AND shell.switch
  const prevWin = (globalThis as Record<string, unknown>).window
  const prevFetch = globalThis.fetch
  let nativeInvoked = false
  const requestedUrls: string[] = []
  ;(globalThis as Record<string, unknown>).window = {
    location: { hostname: '127.0.0.1', port: '47940', protocol: 'http:' },
    uprizeNative: {
      invoke: () => {
        nativeInvoked = true
        return true
      },
    },
  }
  assert.equal(isDesktopHostOrigin(), true, '127.0.0.1:47940 must be recognized as desktop host')

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input)
    requestedUrls.push(url)
    return {
      ok: false,
      status: 402,
      json: async () => ({
        ok: false,
        error: 'entitlement_required',
        entitlement_required: true,
        target_os_tier: 'fairies',
        required_tier: 'sovereign',
        license_state: 'missing',
        checkout_url: 'https://aitherium.com/shop?sku=os_fairies_monthly',
        signin_cmd: 'adk login',
      }),
    } as unknown as Response
  }) as typeof fetch

  try {
    const res = await switchNativeStage('fairies')
    assert.equal(res.ok, false)
    assert.equal(res.status, 402)
    assert.equal(res.entitlementRequired, true)
    assert.equal(res.entitlement?.targetTier, 'fairies')
    assert.equal(res.entitlement?.requiredTier, 'sovereign')
    assert.deepEqual(requestedUrls, ['http://127.0.0.1:47942/api/tier/upgrade'])
    assert.equal(nativeInvoked, false, 'HTTP 402 must NEVER fall through to native shell.switch')

    // When :47942 returns 200 OK on :47940 host, switchNativeStage proceeds cleanly to /api/stage
    requestedUrls.length = 0
    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrls.push(String(input))
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as unknown as Response
    }) as typeof fetch
    const okRes = await switchNativeStage('uprizeos')
    assert.equal(okRes.ok, true)
    assert.deepEqual(requestedUrls, ['http://127.0.0.1:47942/api/tier/upgrade', '/api/stage'])

    // On :47942 host directly, isDesktopHostOrigin() is true and requestDesktopTierUpgrade uses relative '/api/tier/upgrade'
    requestedUrls.length = 0
    ;(globalThis as Record<string, unknown>).window = {
      location: { hostname: '127.0.0.1', port: '47942', protocol: 'http:' },
    }
    assert.equal(isDesktopHostOrigin(), true, '127.0.0.1:47942 must be recognized as desktop host')
    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrls.push(String(input))
      return {
        ok: false,
        status: 402,
        json: async () => ({
          ok: false,
          error: 'entitlement_required',
          entitlement_required: true,
          target_os_tier: 'aitheros',
          required_tier: 'standard',
          license_state: 'missing',
        }),
      } as unknown as Response
    }) as typeof fetch
    const upgradeRes = await requestDesktopTierUpgrade('aitheros')
    assert.equal(upgradeRes.ok, false)
    assert.equal(upgradeRes.status, 402)
    assert.equal(upgradeRes.entitlementRequired, true)
    assert.deepEqual(requestedUrls, ['/api/tier/upgrade'])

    // Public fairies.space host must never probe localhost /api/tier/upgrade
    let fetchCalledOnPublic = false
    ;(globalThis as Record<string, unknown>).window = {
      location: { hostname: 'fairies.space', port: '', protocol: 'https:' },
    }
    assert.equal(isDesktopHostOrigin(), false)
    globalThis.fetch = (async () => {
      fetchCalledOnPublic = true
      return new Response('{}')
    }) as typeof fetch
    const publicUpgradeRes = await requestDesktopTierUpgrade('uprizeos')
    assert.equal(publicUpgradeRes.ok, false)
    assert.equal(fetchCalledOnPublic, false, 'Public static host must never probe localhost upgrade endpoint')
  } finally {
    if (prevWin === undefined) delete (globalThis as Record<string, unknown>).window
    else (globalThis as Record<string, unknown>).window = prevWin
    globalThis.fetch = prevFetch
  }
})

test('OsEditionUpgradeModal SSR renders Monthly/Outright pricing, Free HomeOS ISO + openaw.org, and HTTP 402 banner cleanly', () => {
  const monthlyHtml = renderToStaticMarkup(
    React.createElement(OsEditionUpgradeModal, {
      open: true,
      activeOsTier: 'uprizeos',
      isDesktopHost: false,
      onClose: () => {},
      onSelectEdition: () => {},
    }),
  )
  assert.ok(monthlyHtml.includes('data-os-edition-upgrade-modal="true"'))
  assert.ok(monthlyHtml.includes('Free Forever'))
  assert.ok(monthlyHtml.includes('Premium Commercial Upgrade'))
  assert.ok(monthlyHtml.includes('Interactive Web Preview'))
  assert.ok(monthlyHtml.includes('100% Step-Up Credit'))
  assert.ok(monthlyHtml.includes('Zero-bricking guarantee'))
  assert.ok(monthlyHtml.includes(HOMEOS_ISO_RELEASE_URL))
  assert.ok(monthlyHtml.includes(OPENAW_SIGNUP_URL))
  assert.ok(monthlyHtml.includes('https://aitherium.com/shop?sku=os_aitheros_monthly'))
  assert.ok(monthlyHtml.includes('https://aitherium.com/shop?sku=os_uprizeos_monthly'))
  assert.ok(monthlyHtml.includes('https://aitherium.com/shop?sku=os_fairies_monthly'))
  assert.ok(monthlyHtml.includes('$29'))
  assert.ok(monthlyHtml.includes('$99'))
  assert.ok(monthlyHtml.includes('$499'))
  assert.ok(monthlyHtml.includes('or $2,999/node outright · up to 4 GPU nodes'))
  assert.equal(
    monthlyHtml.includes('or $2,999 outright · up to 4 GPU nodes · $2,999/node outright'),
    false,
    'FAIRIES monthly secondary line must not duplicate $2,999',
  )
  assert.ok(monthlyHtml.includes('Unlimited team seats / node'))
  assert.ok(monthlyHtml.includes('Sign in with Aitherium'))
  assert.ok(monthlyHtml.includes(DEFAULT_SIGNIN_CMD))

  const outrightHtml = renderToStaticMarkup(
    React.createElement(OsEditionUpgradeModal, {
      open: true,
      activeOsTier: 'fairies',
      initialCadence: 'outright',
      isDesktopHost: true,
      entitlementError: parseTierEntitlementNotice('fairies', {
        error: 'entitlement_required',
        required_tier: 'sovereign',
        license_state: 'expired',
      }),
      onClose: () => {},
      onSelectEdition: () => {},
    }),
  )
  assert.ok(outrightHtml.includes('data-edition-cadence="outright"'))
  assert.ok(outrightHtml.includes('$249'))
  assert.ok(outrightHtml.includes('$999'))
  assert.ok(outrightHtml.includes('$2,999'))
  assert.ok(outrightHtml.includes('https://aitherium.com/shop?sku=os_aitheros_outright'))
  assert.ok(outrightHtml.includes('https://aitherium.com/shop?sku=os_uprizeos_outright'))
  assert.ok(outrightHtml.includes('https://aitherium.com/shop?sku=os_fairies_outright'))
  assert.ok(outrightHtml.includes('data-entitlement-402-banner="true"'))
  assert.ok(outrightHtml.includes('License: expired'))
  assert.ok(outrightHtml.includes('Return to Free HearthOS'))
})

test('Waybar, Onboarding, Extension Store, and Connect Workspace expose canonical Free Forever vs Commercial Upgrade ladder', () => {
  // 1. Waybar 4-tier spec
  assert.equal(WAYBAR_OS_TIERS.length, 4)
  assert.equal(WAYBAR_OS_TIERS.find((t) => t.id === 'hearth')?.isFreeForever, true)
  assert.equal(WAYBAR_OS_TIERS.find((t) => t.id === 'hearth')?.priceBadge, 'Free Forever')
  assert.equal(WAYBAR_OS_TIERS.find((t) => t.id === 'aitheros')?.priceBadge, '$29/mo · $249')
  assert.equal(WAYBAR_OS_TIERS.find((t) => t.id === 'uprizeos')?.priceBadge, '$99/mo · $999')
  assert.equal(WAYBAR_OS_TIERS.find((t) => t.id === 'fairies')?.priceBadge, '$499/mo · $2,999')

  // 2. Onboarding Download tab across HomeOS (Free Forever) & UprizeOS (Commercial Upgrade)
  const homeOnbHtml = renderToStaticMarkup(
    React.createElement(UprizeOnboardingModal, {
      open: true,
      activeOsTier: 'hearth',
      initialTab: 'download',
      accentHex: '#f5a642',
      onClose: () => {},
      onTryGenerateApp: () => {},
      onTryOpenTerminal: () => {},
      onTryOpenEarth: () => {},
      onTryOpenAgents: () => {},
      onTryVoice: () => {},
      onTryOpenRadial: () => {},
    }),
  )
  assert.ok(homeOnbHtml.includes('Free Forever'))
  assert.ok(homeOnbHtml.includes(HOMEOS_ISO_RELEASE_URL))
  assert.ok(homeOnbHtml.includes(OPENAW_SIGNUP_URL))

  const uprizeOnbHtml = renderToStaticMarkup(
    React.createElement(UprizeOnboardingModal, {
      open: true,
      activeOsTier: 'uprizeos',
      initialTab: 'download',
      accentHex: '#38bdf8',
      onClose: () => {},
      onTryGenerateApp: () => {},
      onTryOpenTerminal: () => {},
      onTryOpenEarth: () => {},
      onTryOpenAgents: () => {},
      onTryVoice: () => {},
      onTryOpenRadial: () => {},
    }),
  )
  assert.ok(uprizeOnbHtml.includes('Premium Commercial Upgrade'))
  assert.ok(uprizeOnbHtml.includes('$99/mo · $999 outright'))
  assert.ok(uprizeOnbHtml.includes('Upgrade on AitherShop'))

  // 3. Extension Store Shop/Apps tab
  const storeHtml = renderToStaticMarkup(
    React.createElement(ExtensionStoreDrawer, {
      open: true,
      accentHex: '#38bdf8',
      activeOsTier: 'uprizeos',
      initialTab: 'shop',
      onOpenChange: () => {},
      onOpenEditions: () => {},
    }),
  )
  assert.ok(storeHtml.includes('data-store-os-editions-banner="true"'))
  assert.ok(storeHtml.includes('HearthOS Free Forever'))
  assert.ok(storeHtml.includes('$29/mo · $249'))
  assert.ok(storeHtml.includes('$99/mo · $999'))
  assert.ok(storeHtml.includes('$499/mo · $2,999'))
  assert.ok(storeHtml.includes(AITHERSHOP_BASE_URL))

  // 4. Connect Workspace Tab 1 (Free HomeOS & Commercial UprizeOS)
  const connectHomeHtml = renderToStaticMarkup(
    React.createElement(ConnectWorkspaceWindow, {
      workspace: 'openaw',
      osTier: 'hearth',
      initialTab: 'aither_stack',
    }),
  )
  assert.ok(connectHomeHtml.includes('data-connect-edition-card="hearth"'))
  assert.ok(connectHomeHtml.includes('Free Forever'))
  assert.ok(connectHomeHtml.includes(HOMEOS_ISO_RELEASE_URL))

  const connectBizHtml = renderToStaticMarkup(
    React.createElement(ConnectWorkspaceWindow, {
      workspace: 'openaw',
      osTier: 'uprizeos',
      initialTab: 'aither_stack',
    }),
  )
  assert.ok(connectBizHtml.includes('data-connect-edition-card="uprizeos"'))
  assert.ok(connectBizHtml.includes('Premium Commercial Upgrade'))
  assert.ok(connectBizHtml.includes('Upgrade on AitherShop'))
  assert.ok(connectBizHtml.includes(DEFAULT_SIGNIN_CMD))
})

test('source contracts & brand hygiene: uprize-os-app handles 402 gracefully and new licensing files stay clean', () => {
  const osApp = readRepoFile('src/components/os/apps/uprize-os-app.tsx')
  assert.match(osApp, /OsEditionUpgradeModal/)
  assert.match(osApp, /res\.entitlementRequired/)
  assert.match(osApp, /data-uprize-editions-btn="true"/)
  assert.match(osApp, /sp\.get\('editions'\)/)
  assert.match(osApp, /sp\.get\('upgrade'\)/)

  for (const rel of [
    'src/lib/os-editions.ts',
    'src/components/uprize/os-edition-upgrade-modal.tsx',
  ]) {
    const src = readRepoFile(rel)
    assert.doesNotMatch(src, /\bAether\b/i, `${rel} must spell Aither, never Aether`)
    assert.doesNotMatch(src, /#(?:06b6d4|22d3ee|14b8a6|2dd4bf|00ffff)/i, `${rel} must avoid banned teal/cyan hexes`)
    assert.equal(src.includes('\r\n'), false, `${rel} must use LF line endings`)
    assert.doesNotMatch(src, /\btouch-none\b/, `${rel} must not contain touch-none gesture traps`)
  }
})
