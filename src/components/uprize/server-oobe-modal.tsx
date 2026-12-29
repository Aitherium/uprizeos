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
  CloudOff,
  Cpu,
  KeyRound,
  Link2,
  Loader2,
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

export type ServerOobeStep = 1 | 2 | 3 | 4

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

export function ServerOobeModal({
  open,
  initialStep = 1,
  accentHex = '#10B981',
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
    if (!open || !bridgeAvailable) {
      setBridgeOffline(!bridgeAvailable)
      return
    }
    void getServerOobe().then((res) => {
      if (res.ok && res.data?.oobe) {
        const o = res.data.oobe
        setBridgeOffline(false)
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
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, open])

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

  const pct = Math.round((step / 4) * 100)

  return (
    <div
      data-server-oobe-modal="true"
      className="pointer-events-auto fixed inset-0 z-[75] flex items-center justify-center bg-[#020409]/85 p-3 backdrop-blur-xl sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-[860px] flex-col overflow-hidden rounded-3xl border border-emerald-400/25 bg-[#070B13]/98 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0A101C] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl border text-emerald-300"
              style={{ borderColor: `${accentHex}55`, backgroundColor: `${accentHex}18` }}
            >
              <Server className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-white">UprizeOS Business Server OS — First-Boot OOBE</h2>
                <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-emerald-200">
                  Step {step} of 4 · {pct}%
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400">
                Desktop Experience &amp; Server Core (:9443) · Pure Apache-2.0 ZeroAuthy DC · Split-Horizon Caddy TLS
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close server setup"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.10] text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Visual Progress Rail */}
        <div className="shrink-0 border-b border-white/[0.07] bg-black/40 px-5 py-2.5">
          <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: accentHex }}
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 font-mono text-[10px]">
            {STEP_META.map((s) => {
              const Icon = s.icon
              const active = step === s.step
              const done = step > s.step || completed
              return (
                <button
                  key={s.step}
                  type="button"
                  data-server-oobe-step-btn={s.step}
                  onClick={() => setStep(s.step)}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition ${
                    active
                      ? 'border-emerald-400/55 bg-emerald-500/15 font-semibold text-white'
                      : done
                        ? 'border-emerald-400/25 bg-emerald-500/[0.07] text-emerald-200'
                        : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: active ? accentHex : undefined }} />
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
            className="flex shrink-0 items-center gap-2 border-b border-amber-400/25 bg-amber-500/10 px-5 py-1.5 font-mono text-[10.5px] text-amber-200"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{SERVER_STATIC_PREVIEW_BANNER}</span>
          </div>
        )}

        {/* Feedback */}
        {feedback && (
          <div
            className={`flex shrink-0 items-center justify-between border-b px-5 py-2 font-mono text-[10.5px] ${
              feedback.kind === 'ok'
                ? 'border-emerald-400/25 bg-emerald-500/12 text-emerald-200'
                : feedback.kind === 'err'
                  ? 'border-rose-400/25 bg-rose-500/12 text-rose-200'
                  : 'border-sky-400/25 bg-sky-500/12 text-sky-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* Step Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {/* STEP 1: ORGANIZATION & DOMAIN */}
          {step === 1 && (
            <div className="space-y-4" data-server-oobe-step="1">
              <div>
                <h3 className="text-sm font-bold text-white">1. Organization &amp; Split-Horizon Domain</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Every business solution automatically receives a clean TLS route under your internal domain (e.g. <span className="font-mono text-emerald-300">auth.{internalDomain}</span>, <span className="font-mono text-emerald-300">crm.{internalDomain}</span>) signed by your Org Internal CA.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 font-mono text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-400">Organization Name</span>
                  <input
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Acme Corporation"
                    className="w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 py-2 text-white outline-none focus:border-emerald-400/55"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-400">Organization Slug</span>
                  <input
                    value={orgSlug}
                    onChange={(e) => {
                      const slug = normalizeOrgSlug(e.target.value)
                      setOrgSlug(slug)
                      setInternalDomain(`${slug}.internal`)
                    }}
                    placeholder="acme"
                    className="w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 py-2 text-emerald-200 outline-none focus:border-emerald-400/55"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-400">Internal Domain (Private LAN / AitherMesh)</span>
                  <input
                    value={internalDomain}
                    onChange={(e) => setInternalDomain(e.target.value.trim().toLowerCase())}
                    placeholder="acme.internal"
                    className="w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 py-2 text-emerald-200 outline-none focus:border-emerald-400/55"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-400">Optional Public Domain (Opt-In ACME / Tunnel)</span>
                  <input
                    value={publicDomain}
                    onChange={(e) => setPublicDomain(e.target.value.trim().toLowerCase())}
                    placeholder="acme.com (leave blank to stay 100% private)"
                    className="w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 py-2 text-sky-200 outline-none focus:border-sky-400/55"
                  />
                </label>
              </div>
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.06] p-3 font-mono text-[10.5px] text-slate-300">
                Preview URLs:{' '}
                <span className="text-emerald-300">https://auth.{internalDomain}</span> ·{' '}
                <span className="text-sky-300">https://crm.{internalDomain}</span> ·{' '}
                <span className="text-sky-300">https://issues.{internalDomain}</span> ·{' '}
                <span className="text-sky-300">https://sign.{internalDomain}</span>
              </div>
            </div>
          )}

          {/* STEP 2: LOCAL SERVER ADMIN */}
          {step === 2 && (
            <div className="space-y-4" data-server-oobe-step="2">
              <div>
                <h3 className="text-sm font-bold text-white">2. Local Server Administrator &amp; ZeroAuthy DC Posture</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Pure Apache-2.0 ZeroAuthy (:8443) acts as your sovereign Domain Controller. Admin credentials and recovery bundles remain strictly on this server.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 font-mono text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-400">Local Admin Handle</span>
                  <input
                    value={adminHandle}
                    onChange={(e) => setAdminHandle(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))}
                    placeholder="admin"
                    className="w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 py-2 text-white outline-none focus:border-emerald-400/55"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-400">Passkey &amp; MFA Posture</span>
                  <select
                    value={mfaPolicy}
                    onChange={(e) =>
                      setMfaPolicy(e.target.value as 'passkey_preferred' | 'passkey_required' | 'totp_required')
                    }
                    className="w-full rounded-xl border border-white/[0.12] bg-black/70 px-3 py-2 text-emerald-200 outline-none focus:border-emerald-400/55"
                  >
                    <option value="passkey_preferred">Passkey Preferred + TOTP Fallback (Recommended)</option>
                    <option value="passkey_required">Hardware Passkey / WebAuthn Required</option>
                    <option value="totp_required">TOTP Authenticator Required</option>
                  </select>
                </label>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-white/[0.10] bg-black/45 p-3.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={recoveryConfirmed}
                  onChange={(e) => setRecoveryConfirmed(e.target.checked)}
                  className="mt-1 accent-emerald-400"
                />
                <span>
                  <strong className="text-white">Recovery Key Confirmation:</strong> I understand this server issues its own Org Internal CA and ZeroAuthy recovery keys locally (sealed via <span className="font-mono text-emerald-300">awseal</span>) and should be backed up via <span className="font-mono text-emerald-300">backup-recover</span>.
                </span>
              </label>
            </div>
          )}

          {/* STEP 3: COMPANY BLUEPRINT + LIVE DRY-RUN PLAN */}
          {step === 3 && (
            <div className="space-y-4" data-server-oobe-step="3">
              <div>
                <h3 className="text-sm font-bold text-white">3. Choose Company Blueprint &amp; Inspect Dry-Run Plan</h3>
                <p className="mt-1 text-xs text-slate-400">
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
                      className={`rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-emerald-400/60 bg-emerald-500/15'
                          : 'border-white/[0.09] bg-black/40 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{bp.label}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold ${
                            bp.free_core_only
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {bp.free_core_only ? 'FREE CORE' : 'CORE + ADD-ON'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">{bp.description}</p>
                      <div className="mt-1.5 font-mono text-[9.5px] text-sky-300">{bp.footprint}</div>
                    </button>
                  )
                })}
                <button
                  type="button"
                  data-server-oobe-blueprint="custom"
                  onClick={() => setSelectedBlueprint('custom')}
                  className={`rounded-2xl border p-3 text-left transition sm:col-span-2 ${
                    selectedBlueprint === 'custom'
                      ? 'border-sky-400/60 bg-sky-500/15'
                      : 'border-white/[0.09] bg-black/40 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold text-white">Custom Role &amp; Solution Selection</div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Hand-pick any combination of the 9 Core Roles &amp; 11 Business Solutions (dependencies auto-resolved).
                  </div>
                </button>
              </div>

              {selectedBlueprint === 'custom' && (
                <div className="rounded-2xl border border-white/[0.08] bg-black/45 p-3 font-mono text-[10px]">
                  <div className="mb-1.5 uppercase text-slate-400">Select Roles &amp; Solutions</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[...catalog.core_roles, ...catalog.solutions].map((item) => {
                      const picked = customItems.includes(item.id)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCustomItem(item.id)}
                          className={`rounded-lg border px-2 py-1 ${
                            picked
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                              : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white'
                          }`}
                        >
                          {picked ? '✓ ' : '+ '}
                          {item.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Live Dry-Run Summary Box */}
              <div
                data-server-oobe-dry-run="true"
                className="rounded-2xl border border-emerald-400/30 bg-[#080F19] p-3.5 font-mono text-[10.5px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <Cpu className="h-3.5 w-3.5" />
                    <span>Live Dry-Run Plan Summary</span>
                  </span>
                  <span className="text-slate-300">
                    {(liveDryRunPlan.total_ram_mb / 1024).toFixed(1)} GiB RAM · {liveDryRunPlan.total_disk_gb} GiB Disk ·{' '}
                    {liveDryRunPlan.ports.length} port(s)
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {liveDryRunPlan.resolved_roles.map((r) => (
                    <span key={r} className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] text-emerald-200">
                      role:{r}
                    </span>
                  ))}
                  {liveDryRunPlan.resolved_solutions.map((s) => (
                    <span key={s} className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9.5px] text-sky-200">
                      app:{s}
                    </span>
                  ))}
                </div>
                {liveDryRunPlan.blocked_addons.length > 0 && (
                  <div className="mt-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                    Skipped unlicensed add-ons ({liveDryRunPlan.blocked_addons.map((b) => b.license).join(', ')}) — Free Core roles &amp; apps still deploy cleanly.
                  </div>
                )}
                <label className="mt-2.5 flex items-center gap-2 text-[10.5px] text-slate-200">
                  <input
                    type="checkbox"
                    checked={deployOnFinish}
                    onChange={(e) => setDeployOnFinish(e.target.checked)}
                    className="accent-emerald-400"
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
                <h3 className="text-sm font-bold text-white">4. Optional Aitherium Account or FAIRIES GPU Cluster Link</h3>
                <p className="mt-1 text-xs text-slate-400">
                  UprizeOS Business Server runs 100% sovereign offline by default. Optionally link an Aitherium account or register an uplink to a Tier-4 FAIRIES AI Supercomputer &amp; GPU Cluster.
                </p>
              </div>

              <div className="grid gap-3">
                <button
                  type="button"
                  data-server-oobe-uplink="sovereign-offline"
                  onClick={() => setUplinkMode('sovereign-offline')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    uplinkMode === 'sovereign-offline'
                      ? 'border-emerald-400/60 bg-emerald-500/15'
                      : 'border-white/[0.09] bg-black/40 hover:border-white/25'
                  }`}
                >
                  <CloudOff className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-400" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">Stay 100% Sovereign Offline</span>
                      <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-200">
                        DEFAULT
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Zero external cloud dependency. Local ZeroAuthy DC, Caddy Internal CA, local Bonsai/awzeal AI, and LAN/Tailnet Workstation Domain Join operate autonomously forever.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-server-oobe-uplink="aitherium-account"
                  onClick={() => setUplinkMode('aitherium-account')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    uplinkMode === 'aitherium-account'
                      ? 'border-sky-400/60 bg-sky-500/15'
                      : 'border-white/[0.09] bg-black/40 hover:border-white/25'
                  }`}
                >
                  <Sparkles className="mt-0.5 h-4.5 w-4.5 shrink-0 text-sky-400" />
                  <div>
                    <div className="text-xs font-bold text-white">Optional Aitherium Account Link</div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Sync signed flat per-server pack entitlements, verified awpack updates, and encrypted backup relays via RFC 8628 device flow.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-server-oobe-uplink="fairies-cluster"
                  onClick={() => setUplinkMode('fairies-cluster')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    uplinkMode === 'fairies-cluster'
                      ? 'border-amber-400/60 bg-amber-500/15'
                      : 'border-white/[0.09] bg-black/40 hover:border-white/25'
                  }`}
                >
                  <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-300" />
                  <div className="flex-1">
                    <div className="text-xs font-bold text-white">Optional Tier-4 FAIRIES GPU Cluster Uplink</div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Federate ZeroAuthy OIDC/SCIM upward and burst heavy AI training/inference to a Tier-4 FAIRIES AI Supercomputer &amp; GPU Cluster (awboot PXE · awzeal-3fs · MoLoRA · Swarm100K).
                    </p>
                  </div>
                </button>

                {uplinkMode === 'fairies-cluster' && (
                  <label className="block space-y-1 rounded-2xl border border-amber-400/25 bg-black/50 p-3 font-mono text-xs">
                    <span className="text-[10px] uppercase text-amber-300">FAIRIES Cluster Endpoint URL</span>
                    <input
                      value={fairiesEndpoint}
                      onChange={(e) => setFairiesEndpoint(e.target.value)}
                      placeholder="https://cluster.acme.internal:8001"
                      className="w-full rounded-lg border border-white/[0.12] bg-black/60 px-3 py-1.5 text-white outline-none focus:border-amber-400/55"
                    />
                  </label>
                )}
              </div>

              {completed && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-3.5 font-mono text-xs text-emerald-100">
                  <span className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                    <span>UprizeOS Server Setup Complete for {internalDomain}</span>
                  </span>
                  {onOpenServerManager && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onOpenServerManager(selectedBlueprint !== 'custom' ? selectedBlueprint : undefined)
                      }}
                      className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-slate-950 hover:brightness-110"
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
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0A101C] px-5 py-3 font-mono text-xs">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1) as ServerOobeStep)}
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-slate-200 transition hover:bg-white/[0.10] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <button
                type="button"
                data-server-oobe-next="true"
                onClick={() => setStep((s) => Math.min(4, s + 1) as ServerOobeStep)}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-slate-950 transition hover:brightness-110"
                style={{ backgroundColor: accentHex }}
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                data-server-oobe-finish="true"
                disabled={saving || bridgeOffline}
                onClick={() => void handleFinish()}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                style={{ backgroundColor: accentHex }}
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>{bridgeOffline ? 'Connect :47940 to Apply' : 'Finish & Apply Server Setup'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ServerOobeModal
