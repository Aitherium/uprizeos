'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   OS EDITIONS & COMMERCIAL LICENSING MODAL — Aitherium Obsidian DarkGlass

   Presents the canonical 4-tier OS licensing ladder across fairies.space and
   local desktop hosts:
     - HearthOS ($0 Free Forever · Pure HearthOS ISO 2027.01.01 + openaw.org)
     - AitherOS ($29/mo · $249 outright · Developers & Builders)
     - UprizeOS ($99/mo · $999 outright · unlimited seats/node · Businesses)
     - FAIRIES  ($499/mo · $799/mo fleet · $2,999 outright/node · Enterprise)

   Gracefully surfaces desktop HTTP 402 `entitlement_required` notices with
   AitherShop checkout CTAs, Sign in with Aitherium (`adk login`), 100%
   step-up credit, and the zero-bricking fallback to Free HearthOS.
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useEffect, useId, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react'
import {
  AITHERSHOP_BASE_URL,
  CANONICAL_OS_EDITIONS,
  DEFAULT_SIGNIN_CMD,
  HOMEOS_ISO_RELEASE_URL,
  HOMEOS_ISO_VERSION,
  OPENAW_SIGNUP_URL,
  getEditionCheckoutUrl,
  getOsEditionSpec,
  type BillingCadence,
  type OsEditionId,
  type TierEntitlementNotice,
} from '../../lib/os-editions'
import { registerGestureDismissHandler } from '../../lib/uprize-gestures'

export const OS_EDITION_UPGRADE_MODAL_MARKER = 'uprize-os-edition-upgrade-modal-v1'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75 focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

export interface OsEditionUpgradeModalProps {
  open: boolean
  activeOsTier: OsEditionId
  focusTier?: OsEditionId | null
  entitlementError?: TierEntitlementNotice | null
  isDesktopHost?: boolean
  initialCadence?: BillingCadence
  onClose: () => void
  onSelectEdition?: (tier: OsEditionId) => void
}

function OsEditionUpgradeModalImpl({
  open,
  activeOsTier,
  focusTier = null,
  entitlementError = null,
  isDesktopHost = false,
  initialCadence = 'monthly',
  onClose,
  onSelectEdition,
}: OsEditionUpgradeModalProps) {
  const titleId = useId()
  const [cadence, setCadence] = useState<BillingCadence>(initialCadence)
  const [copiedSignin, setCopiedSignin] = useState(false)

  useEffect(() => {
    setCadence(initialCadence)
  }, [initialCadence, open])

  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    const unregisterGesture = registerGestureDismissHandler('os-edition-upgrade-modal', 82, () => {
      onClose()
      return true
    })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      unregisterGesture()
    }
  }, [open, onClose])

  if (!open) return null

  const highlightedTier: OsEditionId | null = entitlementError?.targetTier ?? focusTier ?? null
  const blockedSpec = entitlementError ? getOsEditionSpec(entitlementError.targetTier) : null
  const signinCmd = entitlementError?.signinCmd || DEFAULT_SIGNIN_CMD

  const copySigninCmd = () => {
    try {
      void navigator.clipboard.writeText(signinCmd)
    } catch {
      /* ignore clipboard errors */
    }
    setCopiedSignin(true)
    setTimeout(() => setCopiedSignin(false), 1800)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-os-edition-upgrade-modal="true"
      data-edition-modal-marker={OS_EDITION_UPGRADE_MODAL_MARKER}
      data-edition-cadence={cadence}
      className="dg-modal-backdrop pointer-events-auto fixed inset-0 z-[72] flex items-center justify-center bg-[#020409]/84 p-2.5 backdrop-blur-md sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 97%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.10))',
          boxShadow: 'var(--dg-shadow-lg, inset 0 1px 0 rgba(255,255,255,0.09), 0 32px 96px rgba(0,0,0,0.82))',
          borderRadius: 'var(--dg-radius-lg, 16px)',
        }}
        className="dg-modal-surface relative flex max-h-[94vh] w-full max-w-[1160px] flex-col overflow-hidden border font-sans"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
          style={{
            background:
              'radial-gradient(55% 100% at 50% 0%, color-mix(in srgb, var(--dg-accent, #38bdf8) 58%, transparent), transparent 100%)',
          }}
        />

        {/* Header */}
        <div
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2.5 sm:px-5"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={titleId}
                className="text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]"
              >
                OS Editions &amp; Commercial Licensing
              </h2>
              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[9.5px] font-medium text-emerald-300">
                100% Step-Up Credit
              </span>
              {!isDesktopHost && (
                <span className="rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-medium text-sky-300">
                  Interactive Web Preview
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
              HearthOS is free forever. Upgrade to AitherOS, UprizeOS, or FAIRIES monthly or outright — zero bricking, ever.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Monthly vs Outright Segmented Toggle */}
            <div
              role="group"
              aria-label="Billing cadence"
              data-edition-cadence-toggle="true"
              className="inline-flex items-center rounded-[10px] border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)] p-0.5"
            >
              <button
                type="button"
                data-cadence-btn="monthly"
                aria-pressed={cadence === 'monthly'}
                onClick={() => setCadence('monthly')}
                className={`rounded-[8px] px-2.5 py-1 text-[11px] font-medium transition-colors duration-[140ms] ${FOCUS_RING} ${
                  cadence === 'monthly'
                    ? 'bg-white/[0.11] text-[var(--dg-fg,#f1f5f9)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                    : 'text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                data-cadence-btn="outright"
                aria-pressed={cadence === 'outright'}
                onClick={() => setCadence('outright')}
                className={`rounded-[8px] px-2.5 py-1 text-[11px] font-medium transition-colors duration-[140ms] ${FOCUS_RING} ${
                  cadence === 'outright'
                    ? 'bg-white/[0.11] text-[var(--dg-fg,#f1f5f9)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                    : 'text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                Outright (Perpetual)
              </button>
            </div>

            <button
              type="button"
              data-edition-modal-close="true"
              onClick={onClose}
              aria-label="Close OS Editions modal"
              title="Close (Esc)"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
          {/* Desktop HTTP 402 Entitlement Required Banner */}
          {entitlementError && blockedSpec && (
            <div
              role="alert"
              data-entitlement-402-banner="true"
              data-entitlement-target={entitlementError.targetTier}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/[0.09] px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="text-[13px] font-semibold text-amber-100">
                    {blockedSpec.label} requires a verified {entitlementError.requiredTier} license
                  </span>
                  <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-200">
                    License: {entitlementError.licenseState}
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-amber-100/85">
                  {entitlementError.message}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={
                    cadence === 'outright' && entitlementError.outrightCheckoutUrl
                      ? entitlementError.outrightCheckoutUrl
                      : entitlementError.checkoutUrl
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  data-entitlement-checkout-cta="true"
                  className={`inline-flex items-center gap-1.5 rounded-lg bg-[#f5a642] px-3 py-1.5 text-[11.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-92 ${FOCUS_RING}`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Upgrade on AitherShop</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={copySigninCmd}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-white/[0.05] px-2.5 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.10] ${FOCUS_RING}`}
                >
                  {copiedSignin ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <KeyRound className="h-3.5 w-3.5 text-sky-300" />}
                  <span>{copiedSignin ? `Copied "${signinCmd}"` : `Sign in: ${signinCmd}`}</span>
                </button>
                {onSelectEdition && activeOsTier !== 'hearth' && (
                  <button
                    type="button"
                    data-entitlement-return-homeos="true"
                    onClick={() => {
                      onClose()
                      onSelectEdition('hearth')
                    }}
                    className={`rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1.5 text-[11.5px] font-medium text-emerald-200 hover:bg-emerald-500/20 ${FOCUS_RING}`}
                  >
                    Return to Free HearthOS
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 4-Tier OS Editions Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {CANONICAL_OS_EDITIONS.map((ed) => {
              const isCurrent = ed.id === activeOsTier
              const isHighlighted = ed.id === highlightedTier
              const isFree = ed.pricing.free_forever
              const checkoutUrl = getEditionCheckoutUrl(ed.id, cadence)
              const primaryPrice = isFree
                ? '$0'
                : cadence === 'monthly'
                  ? `$${ed.pricing.monthly_usd.toLocaleString('en-US')}`
                  : `$${ed.pricing.outright_usd.toLocaleString('en-US')}`
              const priceSuffix = isFree
                ? 'Free Forever'
                : cadence === 'monthly'
                  ? '/mo'
                  : 'outright'
              const secondaryLine = isFree
                ? 'Zero account required · Always unlocked'
                : cadence === 'monthly'
                  ? ed.id === 'fairies'
                    ? `or $${ed.pricing.outright_usd.toLocaleString('en-US')}/node outright · up to 4 GPU nodes`
                    : `or $${ed.pricing.outright_usd.toLocaleString('en-US')} outright · ${ed.pricing.unit}`
                  : ed.id === 'fairies'
                    ? `or $${ed.pricing.monthly_usd.toLocaleString('en-US')}/mo (4 GPU nodes) · $${ed.pricing.renewal_yr_usd}/yr renewal`
                    : `or $${ed.pricing.monthly_usd.toLocaleString('en-US')}/mo · $${ed.pricing.renewal_yr_usd}/yr opt. renewal`
              const priceFootnote = isFree
                ? `Pure HearthOS ISO (${HOMEOS_ISO_VERSION}) + openaw.org`
                : ed.pricing.fleet_monthly_usd
                  ? `Fleet plan: $${ed.pricing.fleet_monthly_usd}/mo · Enterprise Custom PO`
                  : ed.id === 'uprizeos'
                    ? 'Unlimited team seats / node'
                    : `Optional $${ed.pricing.renewal_yr_usd}/yr signed updates`

              return (
                <article
                  key={ed.id}
                  data-edition-card={ed.id}
                  data-edition-classification={isFree ? 'free-forever' : 'premium-commercial'}
                  style={{
                    background: isHighlighted
                      ? `linear-gradient(180deg, color-mix(in srgb, ${ed.accent} 10%, var(--dg-bg-surface, #0c0e13)), var(--dg-bg-surface, #0c0e13))`
                      : 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
                    borderColor: isHighlighted
                      ? `${ed.accent}88`
                      : isCurrent
                        ? `${ed.accent}55`
                        : 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
                    borderRadius: 'var(--dg-radius-md, 12px)',
                  }}
                  className="flex flex-col justify-between border p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                >
                  <div>
                    {/* Single-Line Classification Badge Row (identical horizontal baseline across all 4 cards) */}
                    <div className="flex min-h-[22px] flex-nowrap items-center justify-between gap-1.5">
                      <span
                        className={`whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.05em] ${
                          isFree
                            ? 'border-emerald-400/40 bg-emerald-500/14 text-emerald-300'
                            : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                        }`}
                      >
                        {ed.classificationLabel}
                      </span>
                    </div>

                    {/* Title, Active Pill & Audience */}
                    <div className="mt-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: ed.accent }}
                            aria-hidden="true"
                          />
                          <h3 className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                            {ed.label}
                          </h3>
                        </div>
                        {isCurrent && (
                          <span className="shrink-0 whitespace-nowrap rounded-full border border-white/[0.16] bg-white/[0.08] px-2 py-0.5 font-mono text-[9px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                        {ed.audience}
                      </div>
                    </div>

                    {/* Pricing Hero (uniform 3-line height across all 4 cards) */}
                    <div className="mt-2.5 rounded-xl border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/75 px-3 py-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-[20px] font-semibold leading-tight tracking-tight text-[var(--dg-fg,#f1f5f9)] tabular-nums">
                          {primaryPrice}
                        </span>
                        <span className="font-mono text-[10.5px] font-medium text-[var(--dg-fg-dim,#94a3b8)]">
                          {priceSuffix}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] leading-snug text-[var(--dg-muted,#7b8ba1)]">
                        {secondaryLine}
                      </div>
                      <div
                        className={`mt-1 truncate font-mono text-[9.5px] ${
                          ed.id === 'uprizeos'
                            ? 'text-emerald-300/90'
                            : ed.id === 'fairies'
                              ? 'text-amber-200/90'
                              : isFree
                                ? 'text-[#f5a642]/90'
                                : 'text-sky-300/85'
                        }`}
                      >
                        {priceFootnote}
                      </div>
                    </div>

                    {/* Tagline + Highlights */}
                    <p className="mt-2.5 text-[11.5px] leading-snug text-[var(--dg-fg-dim,#94a3b8)]">
                      {ed.tagline}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {ed.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-1.5 text-[11px] leading-snug text-[var(--dg-fg,#f1f5f9)]/90"
                        >
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0"
                            style={{ color: ed.accent }}
                            strokeWidth={2}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Card Actions */}
                  <div className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-2.5">
                    {isFree ? (
                      <>
                        <a
                          href={HOMEOS_ISO_RELEASE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-homeos-iso-cta="true"
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-92 ${FOCUS_RING}`}
                          style={{ backgroundColor: ed.accent }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download HearthOS ISO ({HOMEOS_ISO_VERSION})</span>
                        </a>
                        <a
                          href={OPENAW_SIGNUP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-homeos-openaw-cta="true"
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:border-white/[0.20] hover:bg-white/[0.08] ${FOCUS_RING}`}
                        >
                          <span>Free openaw.org Account</span>
                          <ExternalLink className="h-3 w-3 text-[#f5a642]" />
                        </a>
                        {onSelectEdition && !isCurrent && (
                          <button
                            type="button"
                            data-edition-switch-btn="hearth"
                            onClick={() => {
                              onClose()
                              onSelectEdition('hearth')
                            }}
                            className={`w-full rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20 ${FOCUS_RING}`}
                          >
                            Switch to HearthOS (Free)
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <a
                          href={checkoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-edition-checkout-btn={ed.id}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-92 ${FOCUS_RING}`}
                          style={{ backgroundColor: ed.accent }}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>Upgrade on AitherShop</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {onSelectEdition && (
                          <button
                            type="button"
                            data-edition-switch-btn={ed.id}
                            onClick={() => {
                              onClose()
                              onSelectEdition(ed.id)
                            }}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:border-white/[0.20] hover:bg-white/[0.08] ${FOCUS_RING}`}
                          >
                            <Sparkles className="h-3 w-3" style={{ color: ed.accent }} />
                            <span>
                              {isCurrent
                                ? `Currently viewing ${ed.label}`
                                : isDesktopHost
                                  ? `Unlock & Switch to ${ed.label}`
                                  : `Preview ${ed.label} in Web`}
                            </span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </div>

        {/* Guarantee & Sign-In Footer */}
        <footer
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t px-4 py-2.5 sm:px-5"
        >
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>
              <strong className="font-medium text-[var(--dg-fg,#f1f5f9)]">Zero-bricking guarantee:</strong>{' '}
              Lapsed monthly plans step back to Free HearthOS after a 30-day grace period with zero deleted files. Outright owners run offline forever.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={OPENAW_SIGNUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-edition-signin-cta="true"
              className={`inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1.5 text-[11.5px] font-medium text-sky-200 transition-colors hover:bg-sky-500/20 ${FOCUS_RING}`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Sign in with Aitherium</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              data-edition-copy-signin-cmd="true"
              onClick={copySigninCmd}
              className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
            >
              {copiedSignin ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              <span>{copiedSignin ? 'Copied' : signinCmd}</span>
            </button>
            <a
              href={AITHERSHOP_BASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] ${FOCUS_RING}`}
            >
              <span>AitherShop</span>
              <ExternalLink className="h-3 w-3 text-[#7b8ba1]" />
            </a>
          </div>
        </footer>
      </div>
    </div>
  )
}

export const OsEditionUpgradeModal = memo(OsEditionUpgradeModalImpl)
export default OsEditionUpgradeModal
