/* ═══════════════════════════════════════════════════════════════════════════
   AITHERIUM CANONICAL OS EDITIONS, PRICING & ENTITLEMENT CONTRACT

   Single source of truth for UprizeOS / fairies.space / desktop web shell
   aligned 1:1 with `AitherOS` / `awnix` (`awnix-edition-upgrade.py`) and
   `aitheros-ui` (`awnix_tier_profiles.py` & `:47942` `/api/tier/upgrade`).

   Pricing & Licensing Ladder:
     - Tier 1 · HearthOS ($0 Free Forever · zero account required · always unlocked)
     - Tier 2 · AitherOS ($29/mo · $249 outright · optional $79/yr renewal)
     - Tier 3 · UprizeOS ($99/mo · $999 outright · unlimited seats/node · $299/yr renewal)
     - Tier 4 · FAIRIES  ($499/mo up to 4 GPU nodes · $799/mo fleet · $2,999 outright/node · $799/yr renewal)

   Guarantees:
     - 100% step-up credit toward higher editions.
     - Zero-bricking guarantee: lapsed monthly plans (after 30-day grace) step
       cleanly back to free HearthOS with zero deleted files; outright owners run
       their entitled version offline forever.
   ═══════════════════════════════════════════════════════════════════════════ */

export type OsEditionId = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
export type BillingCadence = 'monthly' | 'outright'
export type RequiredLicenseTier = 'free' | 'standard' | 'professional' | 'sovereign'

export const HOMEOS_ISO_RELEASE_URL =
  'https://github.com/Aitherium/awnix/releases/tag/awnix-iso-homeos-2027.01.01'
export const HOMEOS_ISO_VERSION = '2027.01.01'
export const OPENAW_SIGNUP_URL = 'https://www.openaw.org/'
export const AITHERSHOP_BASE_URL = 'https://aitherium.com/shop'
export const DEFAULT_SIGNIN_CMD = 'adk login'

export interface OsEditionPricing {
  monthly_usd: number
  fleet_monthly_usd?: number
  outright_usd: number
  renewal_yr_usd: number
  unit: string
  free_forever: boolean
  step_up_credit: true
  monthly_sku?: string
  outright_sku?: string
  checkout_url: string
  outright_checkout_url?: string
}

export interface OsEditionSpec {
  id: OsEditionId
  canonicalTier: 'homeos' | 'aitheros' | 'uprizeos' | 'fairies'
  requiredLicenseTier: RequiredLicenseTier
  rank: 0 | 1 | 2 | 3
  label: string
  shortLabel: string
  audience: string
  tagline: string
  classificationLabel: 'Free Forever' | 'Premium Commercial Upgrade'
  accent: string
  priceBadge: string
  monthlyDisplay: string
  outrightDisplay: string
  renewalNote: string
  pricing: OsEditionPricing
  highlights: readonly string[]
  enterpriseCustomPo?: boolean
}

export const CANONICAL_OS_EDITIONS: readonly OsEditionSpec[] = [
  {
    id: 'hearth',
    canonicalTier: 'homeos',
    requiredLicenseTier: 'free',
    rank: 0,
    label: 'HearthOS',
    shortLabel: 'Hearth',
    audience: 'Everyone · Personal Desktop',
    tagline: 'Calm Hearth desktop, private local AitherSearch, and CPU-ready local AI.',
    classificationLabel: 'Free Forever',
    accent: '#f5a642',
    priceBadge: 'Free Forever',
    monthlyDisplay: '$0',
    outrightDisplay: '$0 Forever',
    renewalNote: 'Zero account required · Always unlocked',
    pricing: {
      monthly_usd: 0,
      outright_usd: 0,
      renewal_yr_usd: 0,
      unit: 'forever',
      free_forever: true,
      step_up_credit: true,
      checkout_url: HOMEOS_ISO_RELEASE_URL,
    },
    highlights: [
      'Pure HearthOS ISO (2027.01.01) — offline-ready calm desktop',
      'Private local AitherSearch, notes, files, and CPU-ready local AI',
      'Free openaw.org account for cloud research & Describe-to-Build',
      'Always unlocked — returning to HearthOS never requires a license',
    ],
  },
  {
    id: 'aitheros',
    canonicalTier: 'aitheros',
    requiredLicenseTier: 'standard',
    rank: 1,
    label: 'AitherOS',
    shortLabel: 'Aither',
    audience: 'Developers & Builders',
    tagline: 'Sovereign dev OS with awcode + awcopilot, AitherShell, and MCP Portal.',
    classificationLabel: 'Premium Commercial Upgrade',
    accent: '#38bdf8',
    priceBadge: '$29/mo · $249',
    monthlyDisplay: '$29/mo',
    outrightDisplay: '$249 outright',
    renewalNote: 'Perpetual + 1 yr signed updates · optional $79/yr renewal',
    pricing: {
      monthly_usd: 29,
      outright_usd: 249,
      renewal_yr_usd: 79,
      unit: 'per node',
      free_forever: false,
      step_up_credit: true,
      monthly_sku: 'os_aitheros_monthly',
      outright_sku: 'os_aitheros_outright',
      checkout_url: `${AITHERSHOP_BASE_URL}?sku=os_aitheros_monthly`,
      outright_checkout_url: `${AITHERSHOP_BASE_URL}?sku=os_aitheros_outright`,
    },
    highlights: [
      'awcode + awcopilot Native IDE, and AitherShell ($0 local routing)',
      'MCP Portal + signed Ed25519 awpack developer toolchains',
      '100% step-up credit toward UprizeOS or FAIRIES anytime',
      'Perpetual outright option runs offline forever on your hardware',
    ],
  },
  {
    id: 'uprizeos',
    canonicalTier: 'uprizeos',
    requiredLicenseTier: 'professional',
    rank: 2,
    label: 'UprizeOS',
    shortLabel: 'Uprize',
    audience: 'Businesses & SMBs',
    tagline: '10-Headed Occupy Hydra Suite, ZeroAuthy DC, Caddy Ingress, Server Manager & A2A Studio.',
    classificationLabel: 'Premium Commercial Upgrade',
    accent: '#34d399',
    priceBadge: '$99/mo · $999',
    monthlyDisplay: '$99/mo',
    outrightDisplay: '$999 outright',
    renewalNote: 'Per node · unlimited team seats · optional $299/yr renewal',
    pricing: {
      monthly_usd: 99,
      outright_usd: 999,
      renewal_yr_usd: 299,
      unit: 'per node · unlimited seats',
      free_forever: false,
      step_up_credit: true,
      monthly_sku: 'os_uprizeos_monthly',
      outright_sku: 'os_uprizeos_outright',
      checkout_url: `${AITHERSHOP_BASE_URL}?sku=os_uprizeos_monthly`,
      outright_checkout_url: `${AITHERSHOP_BASE_URL}?sku=os_uprizeos_outright`,
    },
    highlights: [
      'Unlimited team seats per node — no per-seat SaaS tax',
      '10-Headed Occupy Hydra Suite (CRM, HR, Docs, Repos, Support)',
      'ZeroAuthy DC, split-horizon Caddy TLS, Server Manager & awpatch',
      'A2A Studio + Fail-Closed Hard T2 Decision Cards & audit receipts',
    ],
  },
  {
    id: 'fairies',
    canonicalTier: 'fairies',
    requiredLicenseTier: 'sovereign',
    rank: 3,
    label: 'FAIRIES',
    shortLabel: 'Fairies',
    audience: 'Large Orgs, Research Labs & AI Clusters',
    tagline: 'Spatial cluster OS with NeuralNet Universe, Planet Earth OSINT, and multi-GPU fabric.',
    classificationLabel: 'Premium Commercial Upgrade',
    accent: '#e8b04a',
    priceBadge: '$499/mo · $2,999',
    monthlyDisplay: '$499/mo',
    outrightDisplay: '$2,999 outright',
    renewalNote: 'Up to 4 GPU nodes ($799/mo fleet) · $2,999/node outright · $799/yr renewal',
    pricing: {
      monthly_usd: 499,
      fleet_monthly_usd: 799,
      outright_usd: 2999,
      renewal_yr_usd: 799,
      unit: 'up to 4 GPU nodes · $2,999/node outright',
      free_forever: false,
      step_up_credit: true,
      monthly_sku: 'os_fairies_monthly',
      outright_sku: 'os_fairies_outright',
      checkout_url: `${AITHERSHOP_BASE_URL}?sku=os_fairies_monthly`,
      outright_checkout_url: `${AITHERSHOP_BASE_URL}?sku=os_fairies_outright`,
    },
    highlights: [
      'Up to 4 GPU nodes included ($799/mo fleet · Enterprise Custom PO)',
      'Full-Platform NeuralNet Universe + AitherPulse live observability',
      'Automated Research Engine, 62 Forge Personas & Planet Earth OSINT',
      'Multi-node Silicon Fabric orchestration & air-gapped Ed25519 licensing',
    ],
    enterpriseCustomPo: true,
  },
]

export function normalizeOsEditionId(raw: string | null | undefined): OsEditionId {
  const s = String(raw || '').trim().toLowerCase()
  if (s === 'hearth' || s === 'homeos' || s === 'home' || s === 'free' || s === 'awnix-homeos') {
    return 'hearth'
  }
  if (s === 'aitheros' || s === 'standard' || s === 'developer' || s === 'dev') {
    return 'aitheros'
  }
  if (s === 'fairies' || s === 'sovereign' || s === 'enterprise' || s === 'awnix-ai') {
    return 'fairies'
  }
  return 'uprizeos'
}

export function getOsEditionSpec(id: string | null | undefined): OsEditionSpec {
  const norm = normalizeOsEditionId(id)
  return CANONICAL_OS_EDITIONS.find((e) => e.id === norm) ?? CANONICAL_OS_EDITIONS[2]
}

export function getEditionCheckoutUrl(
  id: OsEditionId | string,
  cadence: BillingCadence = 'monthly',
): string {
  const spec = getOsEditionSpec(id)
  if (spec.pricing.free_forever) return spec.pricing.checkout_url
  if (cadence === 'outright' && spec.pricing.outright_checkout_url) {
    return spec.pricing.outright_checkout_url
  }
  return spec.pricing.checkout_url
}

export interface TierEntitlementNotice {
  targetTier: OsEditionId
  requiredTier: RequiredLicenseTier
  licenseState: string
  licenseSource: string
  activeLicenseTier: string
  checkoutUrl: string
  outrightCheckoutUrl?: string
  signinCmd: string
  message: string
  pricing: OsEditionPricing
}

/**
 * Parse an HTTP 402 Payment Required (`entitlement_required`) payload from
 * `:47940` (`/api/stage`) or `:47942` (`/api/tier/upgrade`) into a normalized
 * UI-ready notice with canonical fallback pricing and checkout URLs.
 */
export function parseTierEntitlementNotice(
  requestedStage: string,
  raw: Record<string, unknown> | null | undefined,
): TierEntitlementNotice {
  const data = raw && typeof raw === 'object' ? raw : {}
  const targetTier = normalizeOsEditionId(
    String(data.target_os_tier || data.target_tier || requestedStage || 'uprizeos'),
  )
  const spec = getOsEditionSpec(targetTier)
  const rawPricing =
    data.pricing && typeof data.pricing === 'object'
      ? (data.pricing as Record<string, unknown>)
      : {}

  const monthlyUsd =
    typeof rawPricing.monthly_usd === 'number' && Number.isFinite(rawPricing.monthly_usd)
      ? rawPricing.monthly_usd
      : spec.pricing.monthly_usd
  const outrightUsd =
    typeof rawPricing.outright_usd === 'number' && Number.isFinite(rawPricing.outright_usd)
      ? rawPricing.outright_usd
      : spec.pricing.outright_usd
  const renewalYrUsd =
    typeof rawPricing.renewal_yr_usd === 'number' && Number.isFinite(rawPricing.renewal_yr_usd)
      ? rawPricing.renewal_yr_usd
      : spec.pricing.renewal_yr_usd

  const rawCheckout =
    typeof data.checkout_url === 'string' && data.checkout_url.trim().startsWith('https://')
      ? data.checkout_url.trim()
      : typeof rawPricing.checkout_url === 'string' && rawPricing.checkout_url.trim().startsWith('https://')
        ? rawPricing.checkout_url.trim()
        : spec.pricing.checkout_url
  const rawOutrightCheckout =
    typeof rawPricing.outright_checkout_url === 'string' &&
    rawPricing.outright_checkout_url.trim().startsWith('https://')
      ? rawPricing.outright_checkout_url.trim()
      : spec.pricing.outright_checkout_url

  const rawReqTier = String(data.required_tier || spec.requiredLicenseTier).trim().toLowerCase()
  const requiredTier: RequiredLicenseTier =
    rawReqTier === 'free' ||
    rawReqTier === 'standard' ||
    rawReqTier === 'professional' ||
    rawReqTier === 'sovereign'
      ? rawReqTier
      : spec.requiredLicenseTier

  const licenseState = String(data.license_state || 'missing').trim() || 'missing'
  const licenseSource = String(data.license_source || 'none').trim() || 'none'
  const activeLicenseTier = String(data.active_license_tier || 'free').trim() || 'free'
  const signinCmd =
    typeof data.signin_cmd === 'string' && data.signin_cmd.trim().length > 0
      ? data.signin_cmd.trim()
      : DEFAULT_SIGNIN_CMD

  const defaultMsg =
    spec.pricing.free_forever
      ? 'HearthOS is free forever and always unlocked.'
      : `${spec.label} is a Premium Commercial Upgrade (${spec.monthlyDisplay} or ${spec.outrightDisplay}). Upgrade on AitherShop or sign in with your licensed Aitherium account (${signinCmd}). HearthOS stays free forever with zero deleted files.`

  const message =
    typeof data.message === 'string' && data.message.trim().length > 0
      ? data.message.trim()
      : defaultMsg

  return {
    targetTier,
    requiredTier,
    licenseState,
    licenseSource,
    activeLicenseTier,
    checkoutUrl: rawCheckout,
    outrightCheckoutUrl: rawOutrightCheckout,
    signinCmd,
    message,
    pricing: {
      ...spec.pricing,
      monthly_usd: monthlyUsd,
      outright_usd: outrightUsd,
      renewal_yr_usd: renewalYrUsd,
      checkout_url: rawCheckout,
      ...(rawOutrightCheckout ? { outright_checkout_url: rawOutrightCheckout } : {}),
    },
  }
}

export function isEntitlementRequiredResponse(
  status: number,
  data: Record<string, unknown> | null | undefined,
): boolean {
  if (status === 402) return true
  if (!data || typeof data !== 'object') return false
  if (data.entitlement_required === true) return true
  if (String(data.error || '').trim().toLowerCase() === 'entitlement_required') return true
  return false
}
