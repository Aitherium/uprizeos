'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS SERVER FIRST-BOOT OOBE — 4-Step Sovereign Server Setup Modal

     Step 1: Organization & Domain  (Org name, slug, internal & optional public domain)
     Step 2: Local Server Admin     (Admin handle, passkey/MFA posture, recovery confirm)
     Step 3: Company Blueprint      (4 1-Click Blueprints or Custom + live Dry-Run Plan)
     Step 4: Optional Cloud / Cluster Link (100% Sovereign Offline [default] | Aitherium | FAIRIES GPU Cluster)

   Runs seamlessly on Desktop Experience (:47940) and in Static Preview mode
   (showing honest offline preview banners without faking live server writes).
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudOff,
  Cpu,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  Rocket,
  Server,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import {
  applyServerOobe,
  getServerOobe,
  isPlatformBridgeAvailable,
  type ServerOobeState,
  type ServerUplinkMode,
} from './platform-bridge'
import {
  computeServerPlanPreview,
  getServerManagerStaticCatalog,
  normalizeOrgSlug,
  SERVER_STATIC_PREVIEW_BANNER,
} from './static-client-fallback'
import {
  getFirstUnansweredStepIndex,
  hydrateOnboardingStateFromBridge,
  recordServerOobeConfigured,
  syncOnboardingStateToBridge,
} from '../../lib/onboarding-sync'

export type ServerOobeStep = 1 | 2 | 3 | 4

const SERVER_OOBE_STEP_IDS = [
  'server_org_domain',
  'server_local_admin',
  'server_blueprint',
  'server_uplink',
] as const

export interface ServerOobeModalProps {
  open: boolean
  initialStep?: ServerOobeStep
  accentHex?: string
  onClose: () => void
  onCompleted?: (oobe: ServerOobeState) => void
  onOpenServerManager?: (blueprintId?: string) => void
}

const STEP_META: readonly { step: ServerOobeStep; title: string; short: string; icon: typeof Building2 }[] = [
  { step: 1, title: 'Organization & Domain', short: 'Org & Domain', icon: Building2 },
  { step: 2, title: 'Local Server Admin', short: 'Local Admin', icon: KeyRound },
  { step: 3, title: 'Company Blueprint', short: 'Blueprint & Plan', icon: Rocket },
  { step: 4, title: 'Optional Cluster Link', short: 'Sovereign / FAIRIES', icon: Link2 },
]

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

function isValidDomainHost(val: string): boolean {
  const clean = val.trim().toLowerCase()
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(clean)
}

export function ServerOobeModal({
  open,
  initialStep = 1,
  accentHex = '#38BDF8',
  onClose,
  onCompleted,
  onOpenServerManager,
}: ServerOobeModalProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const [step, setStep] = useState<ServerOobeStep>(initialStep)
  const [bridgeOffline, setBridgeOffline] = useState(!bridgeAvailable)
  const [saving, setSaving] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)

  // Step 1: Org & Domain
  const [orgName, setOrgName] = useState('Acme Corporation')
  const [orgSlug, setOrgSlug] = useState('acme')
  const [internalDomain, setInternalDomain] = useState('acme.internal')
  const [publicDomain, setPublicDomain] = useState('')

  // Step 2: Local Server Admin
  const [adminHandle, setAdminHandle] = useState('admin')
  const [mfaPolicy, setMfaPolicy] = useState<'passkey_preferred' | 'passkey_required' | 'totp_required'>('passkey_preferred')
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false)

  // Step 3: Company Blueprint (or Custom)
  const [selectedBlueprint, setSelectedBlueprint] = useState<string>('smb-in-a-box')
  const [customItems, setCustomItems] = useState<string[]>([
    'zeroauthy-dc',
    'ingress-caddy',
    'workstation-fleet',
    'crm-salescompel',
  ])
  const [deployOnFinish, setDeployOnFinish] = useState(true)

  // Step 4: Optional Aitherium / FAIRIES Cluster Link (default: 100% sovereign offline)
  const [uplinkMode, setUplinkMode] = useState<ServerUplinkMode>('sovereign-offline')
  const [fairiesEndpoint, setFairiesEndpoint] = useState('')

  useEffect(() => {
    setStep(initialStep)
  }, [initialStep, open])

  useEffect(() => {
    if (!open) return
    let alive = true
    void hydrateOnboardingStateFromBridge('uprizeos').then((synced) => {
      if (!alive) return
      if (synced.server_configured) {
        setCompleted(true)
      }
      if (synced.server_domain) {
        const hydratedDomain = synced.server_domain
        setInternalDomain((cur) => (!cur || cur === 'acme.internal' ? hydratedDomain : cur))
      }
      if (initialStep === 1 && !synced.server_configured && synced.completed_steps.length > 0) {
        const idx = getFirstUnansweredStepIndex(SERVER_OOBE_STEP_IDS, synced)
        if (idx > 0 && idx < SERVER_OOBE_STEP_IDS.length) {
          setStep((idx + 1) as ServerOobeStep)
        }
      }
    })
    return () => {
      alive = false
    }
  }, [initialStep, open])

  useEffect(() => {
    if (!open || !bridgeAvailable) {
      setBridgeOffline(!bridgeAvailable)
      return
    }
    void getServerOobe().then((res) => {
      if (res.ok && res.data?.oobe) {
        const o = res.data.oobe
        setBridgeOffline(false)
        if (o.completed) {
          setCompleted(true)
          void recordServerOobeConfigured({
            internalDomain: o.internal_domain,
            completedSteps: SERVER_OOBE_STEP_IDS,
            preferredTier: 'uprizeos',
          })
        }
        if (o.org_name) setOrgName(o.org_name)
        if (o.org_slug) setOrgSlug(normalizeOrgSlug(o.org_slug))
        if (o.internal_domain) setInternalDomain(o.internal_domain)
        if (typeof o.public_domain === 'string') setPublicDomain(o.public_domain)
        if (o.admin_handle) setAdminHandle(o.admin_handle)
        const pol = o.admin_mfa_policy || o.mfa_policy
        if (pol === 'passkey_preferred' || pol === 'passkey_required' || pol === 'totp_required') {
          setMfaPolicy(pol)
        }
        setRecoveryConfirmed(Boolean(o.recovery_confirmed))
        if (o.selected_blueprint) setSelectedBlueprint(o.selected_blueprint)
        if (o.uplink_mode) {
          const normUp = String(o.uplink_mode).replace(/_/g, '-') as ServerUplinkMode
          if (normUp === 'sovereign-offline' || normUp === 'aitherium-account' || normUp === 'fairies-cluster') {
            setUplinkMode(normUp)
          }
        }
        if (o.fairies_cluster_url || o.fairies_endpoint) {
          setFairiesEndpoint(o.fairies_cluster_url || o.fairies_endpoint || '')
        }
      } else {
        setBridgeOffline(true)
      }
    })
  }, [bridgeAvailable, open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, open])

  const step1Error = useMemo(() => {
    if (!orgName.trim()) return 'Enter an organization name.'
    if (!orgSlug.trim()) return 'Enter a short organization slug.'
    if (!isValidDomainHost(internalDomain)) return 'Internal domain must be a valid hostname (e.g. acme.internal).'
    if (publicDomain.trim() && !isValidDomainHost(publicDomain)) {
      return 'Optional public domain must be a valid hostname (e.g. acme.com).'
    }
    return null
  }, [internalDomain, orgName, orgSlug, publicDomain])

  const step2Error = useMemo(() => {
    if (!adminHandle.trim()) return 'Enter a local administrator handle.'
    return null
  }, [adminHandle])

  const step4Error = useMemo(() => {
    if (uplinkMode === 'fairies-cluster' && fairiesEndpoint.trim() && !/^https?:\/\/\S+$/i.test(fairiesEndpoint.trim())) {
      return 'FAIRIES cluster endpoint must start with https:// or http://.'
    }
    return null
  }, [fairiesEndpoint, uplinkMode])

  const currentStepError = step === 1 ? step1Error : step === 2 ? step2Error : step === 4 ? step4Error : null

  const catalog = useMemo(
    () => getServerManagerStaticCatalog(orgSlug, internalDomain, publicDomain),
    [internalDomain, orgSlug, publicDomain],
  )

  const liveDryRunPlan = useMemo(() => {
    if (selectedBlueprint === 'custom') {
      return computeServerPlanPreview(
        {
          org: orgSlug,
          internal_domain: internalDomain,
          public_domain: publicDomain,
          blueprint_id: null,
          items: customItems,
          engine: 'auto',
        },
        catalog,
      )
    }
    return computeServerPlanPreview(
      {
        org: orgSlug,
        internal_domain: internalDomain,
        public_domain: publicDomain,
        blueprint_id: selectedBlueprint,
        items: [],
        engine: 'auto',
      },
      catalog,
    )
  }, [catalog, customItems, internalDomain, orgSlug, publicDomain, selectedBlueprint])

  if (!open) return null

  const toggleCustomItem = (id: string) => {
    setCustomItems((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleFinish = async () => {
    const payload: ServerOobeState = {
      completed: true,
      step: 4,
      org_name: orgName.trim() || 'Acme Corporation',
      org_slug: normalizeOrgSlug(orgSlug),
      internal_domain: internalDomain.trim().toLowerCase() || `${normalizeOrgSlug(orgSlug)}.internal`,
      public_domain: publicDomain.trim().toLowerCase(),
      admin_handle: adminHandle.trim() || 'admin',
      admin_mfa_policy: mfaPolicy,
      mfa_policy: mfaPolicy,
      recovery_confirmed: recoveryConfirmed,
      selected_blueprint: selectedBlueprint,
      uplink_mode: uplinkMode,
      ...(uplinkMode === 'fairies-cluster' && fairiesEndpoint.trim()
        ? { fairies_cluster_url: fairiesEndpoint.trim(), fairies_endpoint: fairiesEndpoint.trim() }
        : {}),
    }

    if (bridgeOffline) {
      setFeedback({ kind: 'info', text: SERVER_STATIC_PREVIEW_BANNER })
      return
    }

    setSaving(true)
    setFeedback(null)
    const shouldDeploy = deployOnFinish && selectedBlueprint !== 'custom'
    const res = await applyServerOobe({
      ...payload,
      deploy_now: shouldDeploy,
      deploy_blueprint: shouldDeploy,
      dry_run: false,
    })
    setSaving(false)
    if (res.ok && res.data?.ok) {
      setCompleted(true)
      void recordServerOobeConfigured({
        internalDomain: payload.internal_domain,
        completedSteps: SERVER_OOBE_STEP_IDS,
        preferredTier: 'uprizeos',
      })
      setFeedback({
        kind: 'ok',
        text: `UprizeOS Business Server configured for ${payload.internal_domain}${
          res.data.audit_event_id ? ` (awdit ${res.data.audit_event_id})` : ''
        }.`,
      })
      onCompleted?.(res.data.oobe || payload)
    } else {
      setFeedback({
        kind: 'err',
        text: res.error || res.data?.error || 'Could not apply Server OOBE configuration.',
      })
    }
  }

  const handleStepFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (currentStepError) {
      setFeedback({ kind: 'err', text: currentStepError })
      return
    }
    if (step < 4) {
      const doneId = SERVER_OOBE_STEP_IDS[step - 1]
      if (doneId) {
        void syncOnboardingStateToBridge(
          {
            completed_steps: [doneId],
            preferred_tier: 'uprizeos',
            ...(step === 1 && internalDomain ? { server_domain: internalDomain } : {}),
            source: 'server-oobe',
          },
          'uprizeos',
        )
      }
      setFeedback(null)
      setStep((s) => Math.min(4, s + 1) as ServerOobeStep)
    } else if (!bridgeOffline && !saving) {
      void handleFinish()
    }
  }

  const pct = Math.round((step / 4) * 100)

  return (
    <div
      data-server-oobe-modal="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-oobe-title"
      className="pointer-events-auto fixed inset-0 z-[75] flex items-center justify-center bg-[#020409]/80 p-3 backdrop-blur-md sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <style>{`
        @keyframes uprizeOobeModalIn {
          from { opacity: 0; transform: translateY(8px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        [data-server-oobe-card="true"] {
          animation: uprizeOobeModalIn 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          [data-server-oobe-card="true"] {
            animation: none !important;
          }
        }
        [data-reduce-motion="true"] [data-server-oobe-card="true"] {
          animation: none !important;
        }
      `}</style>
      <form
        data-server-oobe-card="true"
        onSubmit={handleStepFormSubmit}
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 96%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 32px 96px rgba(0,0,0,0.82)',
          color: 'var(--dg-fg, #f1f5f9)',
        }}
        className="flex max-h-[92vh] w-full max-w-[860px] flex-col overflow-hidden rounded-2xl border font-sans"
      >
        {/* Header */}
        <div
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 88%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{ borderColor: `${accentHex}55`, backgroundColor: `${accentHex}16`, color: accentHex }}
            >
              <Server className="h-4 w-4" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="server-oobe-title" className="truncate text-[14.5px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                  UprizeOS Business Server OS — First-Boot OOBE
                </h2>
                <span className="rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums text-sky-200">
                  Step {step} of 4 · {pct}%
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                    bridgeOffline
                      ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                      : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${bridgeOffline ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                  <span>{bridgeOffline ? 'Preview' : 'Live Bridge'}</span>
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                Desktop Experience &amp; Server Core · ZeroAuthy DC · Split-Horizon Caddy TLS
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close server setup"
            title="Close (Esc)"
            onClick={onClose}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:bg-white/[0.08] hover:text-white ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Visual Progress Rail */}
        <div
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-base, #090b10) 92%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="shrink-0 border-b px-5 py-3"
        >
          <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{ width: `${pct}%`, backgroundColor: accentHex }}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4" role="tablist" aria-label="Server setup steps">
            {STEP_META.map((s) => {
              const Icon = s.icon
              const active = step === s.step
              const done = step > s.step || completed
              return (
                <button
                  key={s.step}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-server-oobe-step-btn={s.step}
                  onClick={() => {
                    setFeedback(null)
                    setStep(s.step)
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors duration-150 ${FOCUS_RING} ${
                    active
                      ? 'border-[var(--dg-accent,#38bdf8)]/55 bg-[var(--dg-accent,#38bdf8)]/14 font-semibold text-[var(--dg-fg,#f1f5f9)]'
                      : done
                        ? 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-200'
                        : 'border-white/[0.07] bg-white/[0.02] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" strokeWidth={1.8} />
                  ) : (
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: active ? accentHex : undefined }} />
                  )}
                  <span className="truncate">
                    {s.step}. {s.short}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Honest Static Preview Banner */}
        {bridgeOffline && (
          <div
            data-server-oobe-static-banner="true"
            className="flex shrink-0 items-center gap-2 border-b border-amber-400/25 bg-amber-500/10 px-5 py-2 font-mono text-[10.5px] text-amber-200"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" strokeWidth={1.6} />
            <span>{SERVER_STATIC_PREVIEW_BANNER}</span>
          </div>
        )}

        {/* Feedback */}
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`flex shrink-0 items-center justify-between gap-2 border-b px-5 py-2 font-mono text-[10.5px] ${
              feedback.kind === 'ok'
                ? 'border-emerald-400/25 bg-emerald-500/12 text-emerald-200'
                : feedback.kind === 'err'
                  ? 'border-rose-400/30 bg-rose-500/12 text-rose-200'
                  : 'border-sky-400/25 bg-sky-500/12 text-sky-200'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              {feedback.kind === 'ok' ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.7} />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              )}
              <span className="truncate">{feedback.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="shrink-0 opacity-75 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </div>
        )}

        {/* Step Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {/* STEP 1: ORGANIZATION & DOMAIN */}
          {step === 1 && (
            <div className="space-y-4" data-server-oobe-step="1">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--dg-fg,#f1f5f9)]">1. Organization &amp; Split-Horizon Domain</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  Every business solution automatically receives a clean TLS route under your internal domain (e.g.{' '}
                  <span className="font-mono text-sky-300">auth.{internalDomain}</span>,{' '}
                  <span className="font-mono text-sky-300">crm.{internalDomain}</span>) signed by your Org Internal CA.
                </p>
              </div>
              <div className="grid gap-3.5 font-mono text-xs sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Organization Name</span>
                  <input
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Acme Corporation"
                    className={`w-full rounded-lg border bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING} ${
                      !orgName.trim() ? 'border-rose-400/50' : 'border-white/[0.10]'
                    }`}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Organization Slug</span>
                  <input
                    value={orgSlug}
                    onChange={(e) => {
                      const slug = normalizeOrgSlug(e.target.value)
                      setOrgSlug(slug)
                      setInternalDomain(`${slug}.internal`)
                    }}
                    placeholder="acme"
                    className={`w-full rounded-lg border bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 text-sky-200 placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING} ${
                      !orgSlug.trim() ? 'border-rose-400/50' : 'border-white/[0.10]'
                    }`}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Internal Domain (Private LAN / AitherMesh)</span>
                  <input
                    value={internalDomain}
                    onChange={(e) => setInternalDomain(e.target.value.trim().toLowerCase())}
                    placeholder="acme.internal"
                    className={`w-full rounded-lg border bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 text-sky-200 placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING} ${
                      !isValidDomainHost(internalDomain) ? 'border-rose-400/50' : 'border-white/[0.10]'
                    }`}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Optional Public Domain (Opt-In ACME / Tunnel)</span>
                  <input
                    value={publicDomain}
                    onChange={(e) => setPublicDomain(e.target.value.trim().toLowerCase())}
                    placeholder="acme.com (leave blank to stay 100% private)"
                    className={`w-full rounded-lg border bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 text-sky-200 placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING} ${
                      publicDomain.trim() && !isValidDomainHost(publicDomain) ? 'border-rose-400/50' : 'border-white/[0.10]'
                    }`}
                  />
                </label>
              </div>
              {step1Error && (
                <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 font-mono text-[10.5px] text-rose-200">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" strokeWidth={1.7} />
                  <span>{step1Error}</span>
                </div>
              )}
              <div className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5">
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">
                  <span>Auto-Provisioned Private TLS Routes</span>
                  <span className="text-emerald-300">Org Internal CA</span>
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                  {['auth', 'crm', 'issues', 'sign'].map((sub) => (
                    <span key={sub} className="rounded-md border border-sky-400/25 bg-sky-500/10 px-2 py-0.5 text-sky-200">
                      https://{sub}.{internalDomain || 'org.internal'}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: LOCAL SERVER ADMIN */}
          {step === 2 && (
            <div className="space-y-4" data-server-oobe-step="2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--dg-fg,#f1f5f9)]">2. Local Server Administrator &amp; ZeroAuthy DC Posture</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  Pure Apache-2.0 ZeroAuthy acts as your sovereign Domain Controller. Admin credentials and recovery bundles remain strictly on this server.
                </p>
              </div>

              <div className="grid gap-3.5 font-mono text-xs sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Local Admin Handle</span>
                  <input
                    value={adminHandle}
                    onChange={(e) => setAdminHandle(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))}
                    placeholder="admin"
                    className={`w-full rounded-lg border bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING} ${
                      !adminHandle.trim() ? 'border-rose-400/50' : 'border-white/[0.10]'
                    }`}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Passkey &amp; MFA Posture</span>
                  <select
                    value={mfaPolicy}
                    onChange={(e) =>
                      setMfaPolicy(e.target.value as 'passkey_preferred' | 'passkey_required' | 'totp_required')
                    }
                    className={`w-full rounded-lg border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 text-sky-200 ${FOCUS_RING}`}
                  >
                    <option value="passkey_preferred">Passkey Preferred + TOTP Fallback (Recommended)</option>
                    <option value="passkey_required">Hardware Passkey / WebAuthn Required</option>
                    <option value="totp_required">TOTP Authenticator Required</option>
                  </select>
                </label>
              </div>

              {step2Error && (
                <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 font-mono text-[10.5px] text-rose-200">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" strokeWidth={1.7} />
                  <span>{step2Error}</span>
                </div>
              )}

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-xs transition-colors duration-150 ${
                  recoveryConfirmed
                    ? 'border-emerald-400/35 bg-emerald-500/[0.08] text-slate-100'
                    : 'border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] text-slate-200 hover:border-white/[0.18]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={recoveryConfirmed}
                  onChange={(e) => setRecoveryConfirmed(e.target.checked)}
                  className="mt-1 accent-emerald-400"
                />
                <span className="flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <strong className="text-[var(--dg-fg,#f1f5f9)]">Recovery Key Confirmation</strong>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                        recoveryConfirmed
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                      }`}
                    >
                      {recoveryConfirmed ? 'Confirmed' : 'Recommended'}
                    </span>
                  </span>
                  <span className="mt-1 block leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                    I understand this server issues its own Org Internal CA and ZeroAuthy recovery keys locally (sealed via{' '}
                    <span className="font-mono text-sky-300">awseal</span>) and should be backed up via{' '}
                    <span className="font-mono text-sky-300">backup-recover</span>.
                  </span>
                </span>
              </label>
            </div>
          )}

          {/* STEP 3: COMPANY BLUEPRINT + LIVE DRY-RUN PLAN */}
          {step === 3 && (
            <div className="space-y-4" data-server-oobe-step="3">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--dg-fg,#f1f5f9)]">3. Choose Company Blueprint &amp; Inspect Dry-Run Plan</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  Pick one of 4 turnkey blueprints or customize individual roles and business solutions. Review the exact dry-run footprint before deploying.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {catalog.blueprints.map((bp) => {
                  const active = selectedBlueprint === bp.id
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      data-server-oobe-blueprint={bp.id}
                      onClick={() => setSelectedBlueprint(bp.id)}
                      className={`rounded-xl border p-3.5 text-left transition-colors duration-150 ${FOCUS_RING} ${
                        active
                          ? 'border-[var(--dg-accent,#38bdf8)]/60 bg-[var(--dg-accent,#38bdf8)]/12'
                          : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{bp.label}</span>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold ${
                            bp.free_core_only
                              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                              : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                          }`}
                        >
                          {bp.free_core_only ? 'FREE CORE' : 'CORE + ADD-ON'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{bp.description}</p>
                      <div className="mt-2 font-mono text-[9.5px] text-sky-300">{bp.footprint}</div>
                    </button>
                  )
                })}
                <button
                  type="button"
                  data-server-oobe-blueprint="custom"
                  onClick={() => setSelectedBlueprint('custom')}
                  className={`rounded-xl border p-3.5 text-left transition-colors duration-150 sm:col-span-2 ${FOCUS_RING} ${
                    selectedBlueprint === 'custom'
                      ? 'border-[var(--dg-accent,#38bdf8)]/60 bg-[var(--dg-accent,#38bdf8)]/12'
                      : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] hover:border-white/[0.18]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Custom Role &amp; Solution Selection</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Hand-pick any combination of Core Roles &amp; Business Solutions (dependencies auto-resolved).
                  </div>
                </button>
              </div>

              {selectedBlueprint === 'custom' && (
                <div className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 font-mono text-[10px]">
                  <div className="mb-2 uppercase tracking-[0.06em] text-[var(--dg-fg-dim,#94a3b8)]">Select Roles &amp; Solutions</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[...catalog.core_roles, ...catalog.solutions].map((item) => {
                      const picked = customItems.includes(item.id)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCustomItem(item.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 transition-colors duration-150 ${FOCUS_RING} ${
                            picked
                              ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-100'
                              : 'border-white/[0.08] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                          }`}
                        >
                          {picked ? <Check className="h-3 w-3 text-emerald-300" strokeWidth={1.8} /> : <Plus className="h-3 w-3" strokeWidth={1.6} />}
                          <span>{item.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Live Dry-Run Summary Box */}
              <div
                data-server-oobe-dry-run="true"
                className="space-y-2.5 rounded-xl border border-sky-400/25 bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 font-mono text-[10.5px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-sky-300">
                    <Cpu className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Live Dry-Run Plan Summary</span>
                  </span>
                  <span className="tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                    {(liveDryRunPlan.total_ram_mb / 1024).toFixed(1)} GiB RAM · {liveDryRunPlan.total_disk_gb} GiB Disk ·{' '}
                    {liveDryRunPlan.resolved_roles.length} roles · {liveDryRunPlan.resolved_solutions.length} apps
                  </span>
                </div>

                {liveDryRunPlan.blocked_addons.length > 0 && (
                  <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                    Skipped unlicensed add-ons ({liveDryRunPlan.blocked_addons.map((b) => b.license).join(', ')}) — Free Core roles &amp; apps still deploy cleanly.
                  </div>
                )}

                <details
                  data-server-oobe-details="true"
                  className="group rounded-lg border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/70 px-3 py-2"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10px] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white">
                    <span className="inline-flex items-center gap-1.5">
                      <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-open:rotate-90" strokeWidth={1.6} />
                      <span>Technical Footprint &amp; Resolved Modules ({liveDryRunPlan.ports.length} ports)</span>
                    </span>
                    <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">Details</span>
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-1 border-t border-white/[0.06] pt-2">
                    {liveDryRunPlan.resolved_roles.map((r) => (
                      <span key={r} className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[9.5px] text-sky-200">
                        role:{r}
                      </span>
                    ))}
                    {liveDryRunPlan.resolved_solutions.map((s) => (
                      <span key={s} className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[9.5px] text-emerald-200">
                        app:{s}
                      </span>
                    ))}
                  </div>
                </details>

                <label className="flex cursor-pointer items-center gap-2 text-[10.5px] text-slate-200">
                  <input
                    type="checkbox"
                    checked={deployOnFinish}
                    onChange={(e) => setDeployOnFinish(e.target.checked)}
                    className="accent-sky-400"
                  />
                  <span>Deploy resolved blueprint immediately upon completing Step 4</span>
                </label>
              </div>
            </div>
          )}

          {/* STEP 4: OPTIONAL AITHERIUM / FAIRIES CLUSTER LINK */}
          {step === 4 && (
            <div className="space-y-4" data-server-oobe-step="4">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--dg-fg,#f1f5f9)]">4. Optional Aitherium Account or FAIRIES GPU Cluster Link</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  UprizeOS Business Server runs 100% sovereign offline by default. Optionally link an Aitherium account or register an uplink to a Tier-4 FAIRIES AI Supercomputer &amp; GPU Cluster.
                </p>
              </div>

              <div className="grid gap-3">
                <button
                  type="button"
                  data-server-oobe-uplink="sovereign-offline"
                  onClick={() => setUplinkMode('sovereign-offline')}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${FOCUS_RING} ${
                    uplinkMode === 'sovereign-offline'
                      ? 'border-emerald-400/55 bg-emerald-500/12'
                      : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] hover:border-white/[0.18]'
                  }`}
                >
                  <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={1.6} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Stay 100% Sovereign Offline</span>
                      <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-200">
                        DEFAULT
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                      Zero external cloud dependency. Local ZeroAuthy DC, Caddy Internal CA, local Bonsai/awzeal AI, and LAN/Tailnet Workstation Domain Join operate autonomously forever.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-server-oobe-uplink="aitherium-account"
                  onClick={() => setUplinkMode('aitherium-account')}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${FOCUS_RING} ${
                    uplinkMode === 'aitherium-account'
                      ? 'border-sky-400/55 bg-sky-500/12'
                      : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] hover:border-white/[0.18]'
                  }`}
                >
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" strokeWidth={1.6} />
                  <div>
                    <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Optional Aitherium Account Link</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                      Sync signed flat per-server pack entitlements, verified awpack updates, and encrypted backup relays via RFC 8628 device flow.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-server-oobe-uplink="fairies-cluster"
                  onClick={() => setUplinkMode('fairies-cluster')}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${FOCUS_RING} ${
                    uplinkMode === 'fairies-cluster'
                      ? 'border-amber-400/55 bg-amber-500/12'
                      : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] hover:border-white/[0.18]'
                  }`}
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" strokeWidth={1.6} />
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Optional Tier-4 FAIRIES GPU Cluster Uplink</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                      Federate ZeroAuthy OIDC/SCIM upward and burst heavy AI training/inference to a Tier-4 FAIRIES AI Supercomputer &amp; GPU Cluster.
                    </p>
                  </div>
                </button>

                {uplinkMode === 'fairies-cluster' && (
                  <label className="block space-y-1.5 rounded-xl border border-amber-400/25 bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 font-mono text-xs">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-amber-300">FAIRIES Cluster Endpoint URL</span>
                    <input
                      value={fairiesEndpoint}
                      onChange={(e) => setFairiesEndpoint(e.target.value)}
                      placeholder="https://cluster.acme.internal:8001"
                      className={`w-full rounded-lg border bg-[var(--dg-bg-deep,#07080b)] px-3 py-1.5 text-white placeholder:text-[var(--dg-muted,#7b8ba1)] ${FOCUS_RING} ${
                        step4Error ? 'border-rose-400/50' : 'border-white/[0.12]'
                      }`}
                    />
                    {step4Error && (
                      <div role="alert" className="text-[10px] text-rose-300">
                        {step4Error}
                      </div>
                    )}
                  </label>
                )}
              </div>

              {completed && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/12 p-3.5 font-mono text-xs text-emerald-100">
                  <span className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" strokeWidth={1.7} />
                    <span>UprizeOS Server Setup Complete for {internalDomain}</span>
                  </span>
                  {onOpenServerManager && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onOpenServerManager(selectedBlueprint !== 'custom' ? selectedBlueprint : undefined)
                      }}
                      className={`rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-[#07080b] transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                    >
                      Open Server Manager →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 88%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
          }}
          className="flex shrink-0 items-center justify-between gap-2 border-t px-5 py-3 font-mono text-xs"
        >
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setFeedback(null)
              setStep((s) => Math.max(1, s - 1) as ServerOobeStep)
            }}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3.5 py-2 text-slate-200 transition-colors duration-150 hover:bg-white/[0.09] disabled:opacity-40 ${FOCUS_RING}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <button
                type="submit"
                data-server-oobe-next="true"
                disabled={Boolean(currentStepError)}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
                style={{ backgroundColor: accentHex }}
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            ) : (
              <button
                type="submit"
                data-server-oobe-finish="true"
                disabled={saving || bridgeOffline || Boolean(step4Error)}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
                style={{ backgroundColor: accentHex }}
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.7} />}
                <span>{bridgeOffline ? 'Connect Local Bridge to Apply' : 'Finish & Apply Server Setup'}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}

export default ServerOobeModal
