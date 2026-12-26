'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS ENTERPRISE IDENTITY & TRUST — WorkOS Parity Console

   First-class Enterprise Workstation OS console enrolled in FAIRIES Server OS,
   delivering full WorkOS parity backed by:
     • FAIRIES Server OS (`AitherIdentity` / `AitherSecrets` / `RBAC`)
     • Local Sovereign Bricks (`awiam`, `awbac`, `awpermit`, `awseal`,
       `awshare`, `awdit`) via the loopback bridge `:47940` (`/api/workos/*`)
     • Honest Static Preview mode (zero fabricated live telemetry)
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Scale,
  ScrollText,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import {
  appendWorkOsAudit,
  createWorkOsDomain,
  createWorkOsFgaWarrant,
  createWorkOsSsoConnection,
  explainWorkOsRbac,
  generateWorkOsPortalLink,
  getWorkOsAuditTail,
  getWorkOsSecretsMetadata,
  getWorkOsStatus,
  getWorkOsTrustStatus,
  isPlatformBridgeAvailable,
  listWorkOsDomains,
  listWorkOsFgaWarrants,
  listWorkOsIamPrincipals,
  listWorkOsSsoConnections,
  mutateWorkOsIamPrincipal,
  syncWorkOsIam,
  verifyWorkOsAudit,
  verifyWorkOsDomain,
  verifyWorkOsSeal,
  type WorkOsAuditEntry,
  type WorkOsAuditVerifyResponse,
  type WorkOsDomain,
  type WorkOsFgaWarrant,
  type WorkOsIamPrincipal,
  type WorkOsLiveMode,
  type WorkOsLogStream,
  type WorkOsPermitGrant,
  type WorkOsPortalIntent,
  type WorkOsPortalLinkResponse,
  type WorkOsRbacExplainResponse,
  type WorkOsSealVerifyResponse,
  type WorkOsSecretMetadata,
  type WorkOsSsoConnection,
  type WorkOsStatusResponse,
  type WorkOsTrustStatusResponse,
} from './platform-bridge'
import { getWorkOsStaticPreviewState } from './static-client-fallback'

type WorkOsTab = 'sso' | 'iam' | 'rbac' | 'vault' | 'audit'

const PORTAL_INTENTS: ReadonlyArray<{ id: WorkOsPortalIntent; label: string; hint: string }> = [
  { id: 'sso', label: 'Single Sign-On', hint: 'Configure SAML 2.0 / OIDC IdP' },
  { id: 'dsync', label: 'Directory Sync', hint: 'SCIM 2.0 provisioning & groups' },
  { id: 'domain_verification', label: 'Domain Verification', hint: 'DNS TXT ownership proof' },
  { id: 'audit_logs', label: 'Audit Logs', hint: 'Export & retention policies' },
  { id: 'log_streams', label: 'Log Streams (SIEM)', hint: 'OCSF / CEF webhook, S3, Datadog, Splunk' },
  { id: 'certificate_renewal', label: 'Certificate Renewal', hint: 'Rotate SAML signing X.509 cert' },
]

const SOVEREIGN_BRICKS = ['awiam', 'awbac', 'awpermit', 'awseal', 'awshare', 'awdit'] as const

export interface EnterpriseWorkOsWindowProps {
  accentHex?: string
  onGenerateFromText?: (prompt: string) => void
}

function resolveLiveMode(bridgeAvailable: boolean, status: WorkOsStatusResponse | null, statusOffline: boolean): WorkOsLiveMode {
  if (!bridgeAvailable || statusOffline || !status) return 'static_preview'
  const rawMode = String(status.mode || '').toLowerCase()
  const fairiesUp = Boolean(
    status.fairies_reachable ||
      status.fairies_server?.reachable ||
      status.server?.reachable ||
      rawMode.includes('fairies') ||
      rawMode === 'server_live',
  )
  if (fairiesUp) return 'fairies_live'
  return 'local_bricks'
}

export function EnterpriseWorkOsWindow({
  accentHex = '#10B981',
  onGenerateFromText,
}: EnterpriseWorkOsWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const staticPreview = useMemo(() => getWorkOsStaticPreviewState(), [])

  const [tab, setTab] = useState<WorkOsTab>('sso')
  const [tenantId, setTenantId] = useState('default')
  const [loading, setLoading] = useState(false)
  const [statusOffline, setStatusOffline] = useState(!bridgeAvailable)
  const [status, setStatus] = useState<WorkOsStatusResponse | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Tab 1: SSO & Portal
  const [connections, setConnections] = useState<WorkOsSsoConnection[]>([])
  const [domains, setDomains] = useState<WorkOsDomain[]>([])
  const [newConnName, setNewConnName] = useState('')
  const [newConnProto, setNewConnProto] = useState<'saml' | 'oidc'>('saml')
  const [newConnIssuer, setNewConnIssuer] = useState('')
  const [newConnDomains, setNewConnDomains] = useState('')
  const [newDomain, setNewDomain] = useState('')
  const [portalIntent, setPortalIntent] = useState<WorkOsPortalIntent>('sso')
  const [portalReturnUrl, setPortalReturnUrl] = useState('')
  const [portalResult, setPortalResult] = useState<WorkOsPortalLinkResponse | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)

  // Tab 2: Directory & IAM (SCIM + awiam)
  const [principals, setPrincipals] = useState<WorkOsIamPrincipal[]>([])
  const [syncedUsersCount, setSyncedUsersCount] = useState<number | null>(null)
  const [syncedGroupsCount, setSyncedGroupsCount] = useState<number | null>(null)
  const [newPrincipalName, setNewPrincipalName] = useState('')
  const [newPrincipalEmail, setNewPrincipalEmail] = useState('')
  const [newPrincipalRole, setNewPrincipalRole] = useState('member')

  // Tab 3: RBAC & FGA (awbac + awpermit)
  const [rbacSubject, setRbacSubject] = useState('user:alice')
  const [rbacAction, setRbacAction] = useState('read')
  const [rbacResource, setRbacResource] = useState('secret:prod/api-key')
  const [rbacResult, setRbacResult] = useState<WorkOsRbacExplainResponse | null>(null)
  const [warrants, setWarrants] = useState<WorkOsFgaWarrant[]>([])
  const [permits, setPermits] = useState<WorkOsPermitGrant[]>([])
  const [wResourceType, setWResourceType] = useState('document')
  const [wResourceId, setWResourceId] = useState('')
  const [wRelation, setWRelation] = useState('viewer')
  const [wSubjectId, setWSubjectId] = useState('')

  // Tab 4: Vault & Trust (AitherSecrets + awseal + awshare)
  const [secrets, setSecrets] = useState<WorkOsSecretMetadata[]>([])
  const [trustStatus, setTrustStatus] = useState<WorkOsTrustStatusResponse | null>(null)
  const [sealPath, setSealPath] = useState('')
  const [sealVerifyResult, setSealVerifyResult] = useState<WorkOsSealVerifyResponse | null>(null)

  // Tab 5: Audit & SIEM (awdit + OCSF/CEF)
  const [auditEntries, setAuditEntries] = useState<WorkOsAuditEntry[]>([])
  const [auditVerify, setAuditVerify] = useState<WorkOsAuditVerifyResponse | null>(null)
  const [auditQuery, setAuditQuery] = useState('')
  const [logStreams, setLogStreams] = useState<WorkOsLogStream[]>([])

  const liveMode = resolveLiveMode(bridgeAvailable, status, statusOffline)

  const flash = useCallback((kind: 'ok' | 'err' | 'info', text: string) => {
    setBanner({ kind, text })
  }, [])

  const copyText = useCallback(async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedId(id)
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }, [])

  const refreshAll = useCallback(async () => {
    if (!bridgeAvailable) {
      setStatusOffline(true)
      setStatus(null)
      return
    }
    setLoading(true)
    const tid = tenantId.trim() || 'default'
    const st = await getWorkOsStatus(tid)
    if (st.offline) {
      setStatusOffline(true)
      setStatus(null)
      setLoading(false)
      return
    }
    setStatusOffline(false)
    setStatus(st.data || null)
    if (Array.isArray(st.data?.log_streams)) setLogStreams(st.data.log_streams)
    if (Array.isArray(st.data?.permits)) setPermits(st.data.permits)

    const [connsR, domsR, iamR, warR, secR, trustR, tailR, verR] = await Promise.all([
      listWorkOsSsoConnections(tid),
      listWorkOsDomains(tid),
      listWorkOsIamPrincipals(),
      listWorkOsFgaWarrants(tid),
      getWorkOsSecretsMetadata(),
      getWorkOsTrustStatus(),
      getWorkOsAuditTail(50),
      verifyWorkOsAudit(),
    ])

    if (connsR.ok) setConnections(connsR.data.connections || connsR.data.items || [])
    if (domsR.ok) setDomains(domsR.data.domains || domsR.data.items || [])
    if (iamR.ok) {
      setPrincipals(iamR.data.principals || iamR.data.items || [])
      if (Array.isArray(iamR.data.synced_users)) setSyncedUsersCount(iamR.data.synced_users.length)
      if (Array.isArray(iamR.data.synced_groups)) setSyncedGroupsCount(iamR.data.synced_groups.length)
    }
    if (warR.ok) {
      setWarrants(warR.data.warrants || warR.data.items || [])
      if (Array.isArray(warR.data.permits)) setPermits(warR.data.permits)
    }
    if (secR.ok) setSecrets(secR.data.secrets || secR.data.items || secR.data.metadata || [])
    if (trustR.ok) setTrustStatus(trustR.data)
    if (tailR.ok) {
      setAuditEntries(tailR.data.entries || tailR.data.events || tailR.data.items || [])
      if (Array.isArray(tailR.data.log_streams)) setLogStreams(tailR.data.log_streams)
    }
    if (verR.ok || verR.status > 0) setAuditVerify(verR.data)

    setLoading(false)
  }, [bridgeAvailable, tenantId])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  // ── Actions ──
  const handleCreateConnection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newConnName.trim()) return
    setBusyAction('create_conn')
    const domainList = newConnDomains
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const r = await createWorkOsSsoConnection({
      tenant_id: tenantId.trim() || 'default',
      name: newConnName.trim(),
      protocol: newConnProto,
      issuer: newConnIssuer.trim() || undefined,
      metadata_url: newConnProto === 'saml' ? newConnIssuer.trim() || undefined : undefined,
      domains: domainList.length > 0 ? domainList : undefined,
    })
    setBusyAction(null)
    if (r.ok) {
      setNewConnName('')
      setNewConnIssuer('')
      setNewConnDomains('')
      flash('ok', `Created ${newConnProto.toUpperCase()} connection`)
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to create SSO connection')
    }
  }

  const handleCreateDomain = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newDomain.trim()) return
    setBusyAction('create_domain')
    const r = await createWorkOsDomain({
      tenant_id: tenantId.trim() || 'default',
      domain: newDomain.trim().toLowerCase(),
    })
    setBusyAction(null)
    if (r.ok) {
      setNewDomain('')
      flash('ok', 'Domain registered — publish the DNS TXT record and click Verify')
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to register domain')
    }
  }

  const handleVerifyDomain = async (d: WorkOsDomain) => {
    const key = d.id || d.domain_id || d.domain
    setBusyAction(`verify_domain:${key}`)
    const r = await verifyWorkOsDomain({
      tenant_id: tenantId.trim() || 'default',
      domain_id: d.id || d.domain_id,
      domain: d.domain,
    })
    setBusyAction(null)
    if (r.ok && (r.data.verified || r.data.status === 'verified')) {
      flash('ok', `Verified DNS TXT for ${d.domain}`)
      void refreshAll()
    } else {
      flash('err', r.data.detail || r.error || `DNS TXT verification failed for ${d.domain}`)
    }
  }

  const handleGeneratePortalLink = async (intentOverride?: WorkOsPortalIntent) => {
    const intent = intentOverride || portalIntent
    setBusyAction('portal_link')
    const r = await generateWorkOsPortalLink({
      tenant_id: tenantId.trim() || 'default',
      intent,
      return_url: portalReturnUrl.trim() || undefined,
    })
    setBusyAction(null)
    if (r.ok && (r.data.link || r.data.url)) {
      setPortalResult(r.data)
      flash('ok', `Generated single-use IT Admin Portal link (${intent})`)
    } else {
      flash('err', r.error || 'Failed to generate Admin Portal link')
    }
  }

  const handleIamSync = async () => {
    setBusyAction('iam_sync')
    const r = await syncWorkOsIam({ tenant_id: tenantId.trim() || 'default' })
    setBusyAction(null)
    if (r.ok) {
      if (typeof r.data.total_users === 'number') setSyncedUsersCount(r.data.total_users)
      if (typeof r.data.total_groups === 'number') setSyncedGroupsCount(r.data.total_groups)
      const count = r.data.added ?? r.data.synced ?? r.data.total_users ?? 0
      flash('ok', r.data.detail || `Synced directory snapshot into local awiam (${count} principals)`)
      void refreshAll()
    } else {
      flash('err', r.error || 'Directory sync failed')
    }
  }

  const handleAddPrincipal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPrincipalName.trim() && !newPrincipalEmail.trim()) return
    setBusyAction('iam_add')
    const r = await mutateWorkOsIamPrincipal({
      action: 'add',
      name: newPrincipalName.trim() || newPrincipalEmail.trim(),
      email: newPrincipalEmail.trim() || undefined,
      role: newPrincipalRole.trim() || 'member',
    })
    setBusyAction(null)
    if (r.ok) {
      setNewPrincipalName('')
      setNewPrincipalEmail('')
      flash('ok', 'Added local awiam principal')
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to add principal')
    }
  }

  const handleRevokePrincipal = async (p: WorkOsIamPrincipal) => {
    const pid = p.id || p.principal_id || p.email || p.name || ''
    if (!pid) return
    setBusyAction(`iam_revoke:${pid}`)
    const r = await mutateWorkOsIamPrincipal({
      action: 'revoke',
      id: pid,
      principal_id: pid,
      name: p.name,
    })
    setBusyAction(null)
    if (r.ok) {
      flash('ok', `Revoked principal ${pid}`)
      void refreshAll()
    } else {
      flash('err', r.error || `Failed to revoke ${pid}`)
    }
  }

  const handleExplainRbac = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rbacSubject.trim() || !rbacAction.trim() || !rbacResource.trim()) return
    setBusyAction('rbac_explain')
    const r = await explainWorkOsRbac({
      subject: rbacSubject.trim(),
      action: rbacAction.trim(),
      resource: rbacResource.trim(),
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok || r.status > 0) {
      setRbacResult(r.data)
      if (!r.ok && r.error) flash('err', r.error)
    } else {
      flash('err', r.error || 'awbac explain unavailable')
    }
  }

  const handleAddWarrant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!wResourceId.trim() || !wSubjectId.trim()) return
    setBusyAction('fga_add')
    const r = await createWorkOsFgaWarrant({
      tenant_id: tenantId.trim() || 'default',
      resource_type: wResourceType.trim() || 'document',
      resource_id: wResourceId.trim(),
      relation: wRelation.trim() || 'viewer',
      subject_type: 'user',
      subject_id: wSubjectId.trim(),
    })
    setBusyAction(null)
    if (r.ok) {
      setWResourceId('')
      setWSubjectId('')
      flash('ok', 'Created FGA relationship warrant')
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to create warrant')
    }
  }

  const handleVerifySeal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sealPath.trim()) return
    setBusyAction('verify_seal')
    const r = await verifyWorkOsSeal({ path: sealPath.trim() })
    setBusyAction(null)
    if (r.ok || r.status > 0) {
      setSealVerifyResult(r.data)
      if (r.data.verified || r.data.valid) {
        flash('ok', `awseal Ed25519 signature verified for ${sealPath.trim()}`)
      } else {
        flash('err', r.data.detail || r.error || 'awseal verification failed')
      }
    } else {
      flash('err', r.error || 'awseal verify unavailable')
    }
  }

  const handleVerifyAudit = async () => {
    setBusyAction('audit_verify')
    const r = await verifyWorkOsAudit()
    setBusyAction(null)
    if (r.ok || r.status > 0) {
      setAuditVerify(r.data)
      flash(
        r.data.verified || r.data.valid ? 'ok' : 'err',
        r.data.detail || (r.data.verified || r.data.valid ? 'awdit hash chain verified' : 'awdit verification reported issues'),
      )
    } else {
      flash('err', r.error || 'awdit verify unavailable')
    }
  }

  const handleAppendAudit = async () => {
    setBusyAction('audit_append')
    const r = await appendWorkOsAudit({
      action: 'workstation.audit.check',
      actor: 'uprizeos-console',
      target: `tenant:${tenantId.trim() || 'default'}`,
      outcome: 'success',
    })
    setBusyAction(null)
    if (r.ok) {
      flash('ok', 'Appended signed audit event to awdit chain')
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to append audit event')
    }
  }

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase()
    if (!q) return auditEntries
    return auditEntries.filter((e) =>
      JSON.stringify(e).toLowerCase().includes(q),
    )
  }, [auditEntries, auditQuery])

  const auditChainState: 'verified' | 'tampered' | 'missing' = useMemo(() => {
    if (!auditVerify) return 'missing'
    const st = String(auditVerify.status || '').toLowerCase()
    if (st === 'tampered' || st === 'invalid' || st === 'corrupted') return 'tampered'
    if (auditVerify.verified === true || auditVerify.valid === true || st === 'verified' || st === 'ok') {
      return 'verified'
    }
    if (auditVerify.verified === false && (auditVerify.entries || auditVerify.count || 0) > 0) {
      return 'tampered'
    }
    return 'missing'
  }, [auditVerify])

  const modeBadge =
    liveMode === 'fairies_live'
      ? {
          label: 'FAIRIES Server Live',
          cls: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
          dot: 'bg-emerald-400',
        }
      : liveMode === 'local_bricks'
        ? {
            label: 'Local Sovereign Bricks',
            cls: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
            dot: 'bg-sky-400',
          }
        : {
            label: 'Static Preview',
            cls: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
            dot: 'bg-amber-400',
          }

  const bundles = trustStatus?.awshare?.bundles || trustStatus?.bundles || []

  return (
    <div
      className="flex h-full flex-col bg-[#050810] text-xs text-slate-100"
      data-uprize-enterprise-workos="true"
      data-workos-mode={liveMode}
    >
      {/* ── Top Header & Live Mode Strip ── */}
      <div className="shrink-0 border-b border-white/[0.08] bg-[#080D18] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl border"
              style={{
                borderColor: `${accentHex}55`,
                backgroundColor: `${accentHex}1A`,
                color: accentHex,
              }}
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">
                  Enterprise Identity &amp; Trust
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${modeBadge.cls}`}
                  data-workos-live-badge="true"
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${modeBadge.dot}`} />
                  {modeBadge.label}
                </span>
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                UprizeOS Enterprise Workstation OS ↔ FAIRIES Server OS · WorkOS Parity Console
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 rounded-lg border border-white/[0.10] bg-black/40 px-2 py-1 font-mono text-[10px] text-slate-400">
              <span>tenant:</span>
              <input
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                className="w-24 bg-transparent text-white focus:outline-none"
                placeholder="default"
              />
            </label>
            <button
              type="button"
              disabled={loading}
              onClick={() => void refreshAll()}
              className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:bg-white/[0.10] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {onGenerateFromText && (
              <button
                type="button"
                onClick={() =>
                  onGenerateFromText(
                    `Generate an executive compliance & identity posture report for tenant ${tenantId} on UprizeOS Enterprise Workstation`,
                  )
                }
                className="hidden items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2 py-1 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/20 sm:flex"
              >
                <Sparkles className="h-3 w-3" />
                <span>AI Brief</span>
              </button>
            )}
          </div>
        </div>

        {/* Sovereign Brick Health Pills */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span className="text-slate-500">Bricks:</span>
          {SOVEREIGN_BRICKS.map((b) => {
            const info = status?.bricks?.[b]
            const ok = Boolean(info?.available ?? info?.installed ?? info?.healthy)
            return (
              <span
                key={b}
                title={info?.path || info?.detail || `${b} status`}
                className={`rounded-md border px-1.5 py-0.5 ${
                  liveMode === 'static_preview'
                    ? 'border-white/[0.08] bg-white/[0.03] text-slate-500'
                    : ok
                      ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                      : 'border-white/[0.09] bg-white/[0.04] text-slate-400'
                }`}
              >
                {liveMode === 'static_preview' ? '○' : ok ? '●' : '○'} {b}
              </span>
            )
          })}
          {status?.server_url && (
            <span className="ml-auto hidden items-center gap-1 text-[10px] text-slate-400 md:inline-flex">
              <Server className="h-3 w-3 text-emerald-400" />
              <span>FAIRIES: {status.server_url}</span>
            </span>
          )}
        </div>
      </div>

      {/* ── Static Preview Notice (Honest, Zero Fabricated Telemetry) ── */}
      {liveMode === 'static_preview' && (
        <div className="shrink-0 border-b border-amber-400/25 bg-amber-500/10 px-4 py-2 font-mono text-[10.5px] text-amber-100">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <div>
              <span className="font-semibold text-amber-200">{staticPreview.label}:</span>{' '}
              {staticPreview.reason} {staticPreview.enrollmentHint}
            </div>
          </div>
        </div>
      )}

      {/* ── Feedback Banner ── */}
      {banner && (
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-4 py-1.5 font-mono text-[10.5px] ${
            banner.kind === 'ok'
              ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
              : banner.kind === 'err'
                ? 'border-rose-400/25 bg-rose-500/10 text-rose-200'
                : 'border-sky-400/25 bg-sky-500/10 text-sky-200'
          }`}
        >
          <span className="truncate">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="shrink-0 text-slate-400 hover:text-white"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── 5-Tab Bar ── */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#070B14] px-3 py-1.5 font-mono text-[11px]">
        {(
          [
            { id: 'sso' as WorkOsTab, label: 'SSO & Portal', icon: Globe },
            { id: 'iam' as WorkOsTab, label: 'Directory & IAM', icon: Users },
            { id: 'rbac' as WorkOsTab, label: 'RBAC & FGA', icon: Scale },
            { id: 'vault' as WorkOsTab, label: 'Vault & Trust', icon: Lock },
            { id: 'audit' as WorkOsTab, label: 'Audit & SIEM', icon: ScrollText },
          ] as const
        ).map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition ${
                active
                  ? 'border-emerald-400/50 bg-emerald-500/15 font-semibold text-white'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: active ? accentHex : undefined }} />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* ── Tab Content ── */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {/* TAB 1: SSO & PORTAL */}
        {tab === 'sso' && (
          <div className="space-y-4">
            {/* Self-Serve IT Admin Portal Link Generator */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Link2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Self-Serve IT Admin Portal</span>
                  </h3>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Issue a short-lived signed portal URL for enterprise IT admins (SAML/OIDC, SCIM, Domains, SIEM).
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <select
                  value={portalIntent}
                  onChange={(e) => setPortalIntent(e.target.value as WorkOsPortalIntent)}
                  className="rounded-lg border border-white/[0.12] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-emerald-400/50 focus:outline-none"
                >
                  {PORTAL_INTENTS.map((it) => (
                    <option key={it.id} value={it.id} className="bg-[#090F1B]">
                      {it.label} ({it.id})
                    </option>
                  ))}
                </select>
                <input
                  value={portalReturnUrl}
                  onChange={(e) => setPortalReturnUrl(e.target.value)}
                  placeholder="Optional return URL (https://...)"
                  className="rounded-lg border border-white/[0.12] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-emerald-400/50 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={liveMode === 'static_preview' || busyAction === 'portal_link'}
                  onClick={() => void handleGeneratePortalLink()}
                  className="flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-45"
                  style={{ backgroundColor: accentHex }}
                >
                  {busyAction === 'portal_link' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                  <span>Generate Admin Portal Link</span>
                </button>
              </div>
              {portalResult && (portalResult.link || portalResult.url) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 font-mono text-[10.5px]">
                  <span className="truncate text-emerald-100">{portalResult.link || portalResult.url}</span>
                  <div className="ml-auto flex items-center gap-1.5">
                    {portalResult.expires_at && (
                      <span className="text-[9.5px] text-slate-400">exp: {String(portalResult.expires_at)}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => void copyText('portal_url', String(portalResult.link || portalResult.url))}
                      className="flex items-center gap-1 rounded-md border border-white/15 bg-black/40 px-2 py-0.5 text-slate-200 hover:text-white"
                    >
                      {copiedId === 'portal_url' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === 'portal_url' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={String(portalResult.link || portalResult.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded-md bg-emerald-400/20 px-2 py-0.5 text-emerald-200 hover:bg-emerald-400/30"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
            </section>

            {/* Two-column: SSO Connections + Domain Verification */}
            <div className="grid gap-4 lg:grid-cols-2">
              {/* SAML 2.0 / OIDC Connections */}
              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <KeyRound className="h-3.5 w-3.5 text-sky-400" />
                    <span>SSO Connections (SAML 2.0 / OIDC)</span>
                  </h3>
                  <span className="font-mono text-[10px] text-slate-400">{connections.length} configured</span>
                </div>

                <form onSubmit={(e) => void handleCreateConnection(e)} className="mb-3 space-y-2 rounded-xl border border-white/[0.07] bg-black/35 p-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      value={newConnName}
                      onChange={(e) => setNewConnName(e.target.value)}
                      placeholder="Connection name (e.g. Okta Prod)"
                      className="col-span-2 rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 text-[11px] text-white placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none"
                    />
                    <select
                      value={newConnProto}
                      onChange={(e) => setNewConnProto(e.target.value as 'saml' | 'oidc')}
                      className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[11px] text-white focus:outline-none"
                    >
                      <option value="saml" className="bg-[#090F1B]">SAML 2.0</option>
                      <option value="oidc" className="bg-[#090F1B]">OIDC</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={newConnIssuer}
                      onChange={(e) => setNewConnIssuer(e.target.value)}
                      placeholder={newConnProto === 'saml' ? 'IdP Metadata URL' : 'OIDC Issuer URL'}
                      className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[10.5px] text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <input
                      value={newConnDomains}
                      onChange={(e) => setNewConnDomains(e.target.value)}
                      placeholder="Domains (acme.com, corp.io)"
                      className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[10.5px] text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'create_conn' || !newConnName.trim()}
                    className="flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add SSO Connection</span>
                  </button>
                </form>

                {connections.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.09] px-3 py-5 text-center font-mono text-[10.5px] text-slate-500">
                    {liveMode === 'static_preview'
                      ? 'Connect to FAIRIES Server OS or local loopback bridge to manage SAML/OIDC connections.'
                      : 'No SSO connections registered for this tenant yet.'}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {connections.map((c, idx) => (
                      <div
                        key={c.id || c.connection_id || `${c.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/40 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-white">{c.name}</span>
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-sky-300">
                              {c.protocol || c.connection_type || 'sso'}
                            </span>
                          </div>
                          <div className="truncate font-mono text-[10px] text-slate-400">
                            {c.issuer || c.metadata_url || c.sso_url || 'Configured via Admin Portal'}
                            {c.domains && c.domains.length > 0 ? ` · ${c.domains.join(', ')}` : ''}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] text-emerald-300">
                          {c.state || 'active'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Organization Domain Verification */}
              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Globe className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Organization Domain Verification</span>
                  </h3>
                  <span className="font-mono text-[10px] text-slate-400">DNS TXT `_aither-verify`</span>
                </div>

                <form onSubmit={(e) => void handleCreateDomain(e)} className="mb-3 flex items-center gap-1.5">
                  <input
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="Add corporate domain (e.g. acme.com)"
                    className="flex-1 rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-emerald-400/50 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'create_domain' || !newDomain.trim()}
                    className="flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add</span>
                  </button>
                </form>

                {domains.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.09] px-3 py-5 text-center font-mono text-[10.5px] text-slate-500">
                    {liveMode === 'static_preview'
                      ? 'Domain verification requires a live FAIRIES Server OS or local bridge session.'
                      : 'No organization domains registered yet.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {domains.map((d, idx) => {
                      const isVerified = Boolean(d.verified || d.status === 'verified')
                      const txtHost = d.txt_host || `_aither-verify.${d.domain}`
                      const txtVal = d.txt_value || d.txt_record || d.verification_token || d.token || ''
                      const domKey = d.id || d.domain_id || `${d.domain}-${idx}`
                      return (
                        <div key={domKey} className="rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-white">{d.domain}</span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                                  isVerified
                                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                    : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                                }`}
                              >
                                {isVerified ? 'Verified' : d.status || 'Pending DNS'}
                              </span>
                              {!isVerified && (
                                <button
                                  type="button"
                                  disabled={busyAction === `verify_domain:${d.id || d.domain_id || d.domain}`}
                                  onClick={() => void handleVerifyDomain(d)}
                                  className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45"
                                >
                                  Verify DNS
                                </button>
                              )}
                            </div>
                          </div>
                          {txtVal && (
                            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/50 px-2 py-1 font-mono text-[10px] text-slate-300">
                              <span className="truncate">
                                TXT <span className="text-sky-300">{txtHost}</span> = {txtVal}
                              </span>
                              <button
                                type="button"
                                onClick={() => void copyText(`txt:${domKey}`, `${txtHost} TXT "${txtVal}"`)}
                                className="shrink-0 text-slate-400 hover:text-white"
                                title="Copy DNS TXT record"
                              >
                                {copiedId === `txt:${domKey}` ? (
                                  <Check className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: DIRECTORY & IAM (SCIM + awiam) */}
        {tab === 'iam' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Directory Sync (SCIM 2.0) &amp; Local `awiam` Principal Store</span>
                </h3>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {syncedUsersCount !== null || syncedGroupsCount !== null
                    ? `FAIRIES Directory Snapshot: ${syncedUsersCount ?? 0} users · ${syncedGroupsCount ?? 0} groups · Local awiam principals: ${principals.length}`
                    : `Local offline-capable awiam principals: ${principals.length}`}
                </p>
              </div>
              <button
                type="button"
                disabled={liveMode === 'static_preview' || busyAction === 'iam_sync'}
                onClick={() => void handleIamSync()}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-45"
                style={{ backgroundColor: accentHex }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'iam_sync' ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleAddPrincipal(e)}
              className="grid gap-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5 sm:grid-cols-4"
            >
              <input
                value={newPrincipalName}
                onChange={(e) => setNewPrincipalName(e.target.value)}
                placeholder="Principal / Display Name"
                className="rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
              />
              <input
                value={newPrincipalEmail}
                onChange={(e) => setNewPrincipalEmail(e.target.value)}
                placeholder="user@acme.com"
                className="rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
              />
              <input
                value={newPrincipalRole}
                onChange={(e) => setNewPrincipalRole(e.target.value)}
                placeholder="Role (admin / member / agent)"
                className="rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={liveMode === 'static_preview' || busyAction === 'iam_add'}
                className="flex items-center justify-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Principal</span>
              </button>
            </form>

            <div className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#090F1B]">
              {principals.length === 0 ? (
                <div className="p-6 text-center font-mono text-[10.5px] text-slate-500">
                  {liveMode === 'static_preview'
                    ? 'No live awiam store connected in Static Preview.'
                    : 'No local awiam principals found. Click Sync Now or Add Principal above.'}
                </div>
              ) : (
                <table className="w-full text-left font-mono text-[10.5px]">
                  <thead className="border-b border-white/[0.07] bg-black/40 text-[9.5px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Principal</th>
                      <th className="px-3 py-2">Role / Groups</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {principals.map((p, idx) => {
                      const pid = p.id || p.principal_id || p.email || p.name || `p-${idx}`
                      const revoked = p.status === 'revoked' || p.status === 'inactive' || p.active === false
                      return (
                        <tr key={pid} className="hover:bg-white/[0.02]">
                          <td className="px-3 py-2">
                            <div className="font-semibold text-white">{p.display_name || p.name || pid}</div>
                            <div className="text-[9.5px] text-slate-400">{p.email || pid}</div>
                          </td>
                          <td className="px-3 py-2 text-slate-300">
                            {p.role || (p.roles && p.roles.join(', ')) || 'member'}
                            {p.groups && p.groups.length > 0 ? ` · ${p.groups.join(', ')}` : ''}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
                                revoked
                                  ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                                  : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                              }`}
                            >
                              {revoked ? 'revoked' : p.status || 'active'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">
                            {!revoked && (
                              <button
                                type="button"
                                disabled={busyAction === `iam_revoke:${pid}`}
                                onClick={() => void handleRevokePrincipal(p)}
                                className="rounded-md border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[9.5px] text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: RBAC & FGA (awbac + awpermit) */}
        {tab === 'rbac' && (
          <div className="space-y-4">
            {/* Interactive awbac explain tester */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Scale className="h-3.5 w-3.5 text-sky-400" />
                <span>Interactive `awbac explain` Policy Evaluator</span>
              </h3>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                Evaluate fail-closed RBAC / FGA decisions locally or against FAIRIES Server OS.
              </p>

              <form onSubmit={(e) => void handleExplainRbac(e)} className="mt-3 grid gap-2 sm:grid-cols-4">
                <input
                  value={rbacSubject}
                  onChange={(e) => setRbacSubject(e.target.value)}
                  placeholder="Subject (user:alice)"
                  className="rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none"
                />
                <input
                  value={rbacAction}
                  onChange={(e) => setRbacAction(e.target.value)}
                  placeholder="Action (read / write / deploy)"
                  className="rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none"
                />
                <input
                  value={rbacResource}
                  onChange={(e) => setRbacResource(e.target.value)}
                  placeholder="Resource (secret:prod/key)"
                  className="rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={liveMode === 'static_preview' || busyAction === 'rbac_explain'}
                  className="flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-45"
                  style={{ backgroundColor: accentHex }}
                >
                  {busyAction === 'rbac_explain' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5" />
                  )}
                  <span>Explain Decision</span>
                </button>
              </form>

              {rbacResult && (
                <div
                  className={`mt-3 rounded-xl border p-3 font-mono text-[11px] ${
                    rbacResult.allowed || String(rbacResult.decision).toLowerCase() === 'allow'
                      ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                      : 'border-rose-400/35 bg-rose-500/10 text-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {rbacResult.allowed || String(rbacResult.decision).toLowerCase() === 'allow' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-400" />
                    )}
                    <span>
                      {rbacResult.allowed || String(rbacResult.decision).toLowerCase() === 'allow'
                        ? 'ALLOW'
                        : 'DENY'}
                    </span>
                    {rbacResult.matched_policy && (
                      <span className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-slate-300">
                        policy: {rbacResult.matched_policy}
                      </span>
                    )}
                    {rbacResult.source && (
                      <span className="ml-auto text-[10px] text-slate-400">via {rbacResult.source}</span>
                    )}
                  </div>
                  <div className="mt-1 text-[10.5px] opacity-90">
                    {rbacResult.reason || rbacResult.detail || 'Evaluated fail-closed policy chain.'}
                  </div>
                </div>
              )}
            </section>

            {/* FGA Warrants + Active awpermit Grants */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">FGA Relationship Warrants (ReBAC)</h3>
                  <span className="font-mono text-[10px] text-slate-400">{warrants.length} warrants</span>
                </div>
                <form onSubmit={(e) => void handleAddWarrant(e)} className="mb-3 grid grid-cols-2 gap-1.5">
                  <input
                    value={wResourceType}
                    onChange={(e) => setWResourceType(e.target.value)}
                    placeholder="resource_type (document)"
                    className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[10.5px] text-white focus:outline-none"
                  />
                  <input
                    value={wResourceId}
                    onChange={(e) => setWResourceId(e.target.value)}
                    placeholder="resource_id (doc_123)"
                    className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[10.5px] text-white focus:outline-none"
                  />
                  <input
                    value={wRelation}
                    onChange={(e) => setWRelation(e.target.value)}
                    placeholder="relation (owner / viewer)"
                    className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[10.5px] text-white focus:outline-none"
                  />
                  <input
                    value={wSubjectId}
                    onChange={(e) => setWSubjectId(e.target.value)}
                    placeholder="subject_id (alice)"
                    className="rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1 font-mono text-[10.5px] text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'fga_add' || !wResourceId.trim() || !wSubjectId.trim()}
                    className="col-span-2 flex items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 py-1 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add FGA Warrant</span>
                  </button>
                </form>

                {warrants.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.09] p-4 text-center font-mono text-[10.5px] text-slate-500">
                    No FGA relationship warrants loaded.
                  </div>
                ) : (
                  <div className="space-y-1.5 font-mono text-[10.5px]">
                    {warrants.map((w, idx) => (
                      <div
                        key={w.id || w.warrant_id || idx}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-1.5"
                      >
                        <span className="truncate text-slate-200">
                          <span className="text-sky-300">{w.subject_id || w.subject}</span>
                          <span className="text-slate-500"> —[</span>
                          <span className="text-emerald-300">{w.relation}</span>
                          <span className="text-slate-500">]→ </span>
                          <span className="text-white">
                            {w.object || `${w.resource_type || w.object_type || 'resource'}:${w.resource_id || w.object_id || ''}`}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">Active `awpermit` Capability Grants</h3>
                  <span className="font-mono text-[10px] text-slate-400">{permits.length} active</span>
                </div>
                {permits.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.09] p-5 text-center font-mono text-[10.5px] text-slate-500">
                    No active time-bound `awpermit` grants reported on this workstation.
                  </div>
                ) : (
                  <div className="space-y-1.5 font-mono text-[10.5px]">
                    {permits.map((g, idx) => (
                      <div
                        key={g.id || g.permit_id || idx}
                        className="rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{g.subject || 'workstation'}</span>
                          <span className="text-[9.5px] text-emerald-300">{g.status || 'active'}</span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {g.action || g.scope} → {g.resource || '*'}
                          {g.expires_at ? ` · exp ${g.expires_at}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 4: VAULT & TRUST (AitherSecrets + awseal + awshare) */}
        {tab === 'vault' && (
          <div className="space-y-4">
            {/* Scoped Secret Metadata (NEVER raw values) */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Lock className="h-3.5 w-3.5 text-violet-400" />
                    <span>AitherSecrets Scoped Vault Metadata</span>
                  </h3>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Values are strictly redacted by policy — rotation &amp; scope metadata only.
                  </p>
                </div>
                <span className="rounded-full border border-violet-400/35 bg-violet-500/12 px-2 py-0.5 font-mono text-[9.5px] text-violet-200">
                  Zero-Secret-Leak UI
                </span>
              </div>

              {secrets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.09] p-5 text-center font-mono text-[10.5px] text-slate-500">
                  {liveMode === 'static_preview'
                    ? 'Vault metadata is unavailable in Static Preview.'
                    : 'No scoped secret metadata returned from AitherSecrets / local vault.'}
                </div>
              ) : (
                <table className="w-full text-left font-mono text-[10.5px]">
                  <thead className="border-b border-white/[0.07] text-[9.5px] uppercase text-slate-400">
                    <tr>
                      <th className="py-1.5 pr-3">Secret Key</th>
                      <th className="py-1.5 pr-3">Scope</th>
                      <th className="py-1.5 pr-3">Version</th>
                      <th className="py-1.5 pr-3">Rotated</th>
                      <th className="py-1.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {secrets.map((s, idx) => (
                      <tr key={s.id || s.name || s.key || idx}>
                        <td className="py-2 pr-3 font-semibold text-white">{s.name || s.key || s.id}</td>
                        <td className="py-2 pr-3 text-slate-300">{s.scope || s.namespace || 'default'}</td>
                        <td className="py-2 pr-3 text-slate-400">{s.version ?? '—'}</td>
                        <td className="py-2 pr-3 text-slate-400">{s.rotated_at || s.updated_at || '—'}</td>
                        <td className="py-2 text-right">
                          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[9.5px] text-emerald-200">
                            {s.rotation_status || s.status || 'metadata-only'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* awseal Ed25519 Verifier + awshare Sealed Bundles */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <FileCheck2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>`awseal` Ed25519 Verification</span>
                  </h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                      trustStatus?.awseal?.verified ||
                      trustStatus?.policy_seal?.verified ||
                      trustStatus?.awseal?.available ||
                      trustStatus?.awseal_available
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {trustStatus?.awseal?.verified || trustStatus?.policy_seal?.verified
                      ? 'Ed25519 Verified'
                      : trustStatus?.awseal?.available || trustStatus?.awseal_available
                        ? 'Ed25519 Ready'
                        : 'Not Probed'}
                  </span>
                </div>
                {(trustStatus?.awseal?.key_id || trustStatus?.org_pubkey) && (
                  <div className="mb-2 truncate font-mono text-[10px] text-slate-400">
                    Org Key: <span className="text-slate-200">{trustStatus?.awseal?.key_id || trustStatus?.org_pubkey}</span>
                  </div>
                )}
                <form onSubmit={(e) => void handleVerifySeal(e)} className="flex items-center gap-1.5">
                  <input
                    value={sealPath}
                    onChange={(e) => setSealPath(e.target.value)}
                    placeholder="Directory or artifact path to verify..."
                    className="flex-1 rounded-lg border border-white/[0.10] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'verify_seal' || !sealPath.trim()}
                    className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    Verify Seal
                  </button>
                </form>
                {sealVerifyResult && (
                  <div
                    className={`mt-2.5 rounded-xl border p-2.5 font-mono text-[10.5px] ${
                      sealVerifyResult.verified || sealVerifyResult.valid
                        ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                    }`}
                  >
                    <div className="font-semibold">
                      {sealVerifyResult.verified || sealVerifyResult.valid ? '✓ SIGNATURE VALID' : '✕ VERIFICATION FAILED'}
                    </div>
                    <div className="mt-0.5 text-[10px] opacity-90">
                      {sealVerifyResult.detail || sealVerifyResult.output || sealVerifyResult.error}
                    </div>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Shield className="h-3.5 w-3.5 text-sky-400" />
                    <span>`awshare` Sealed Bundle Snapshots</span>
                  </h3>
                  <span className="font-mono text-[10px] text-slate-400">{bundles.length} snapshots</span>
                </div>
                {bundles.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.09] p-5 text-center font-mono text-[10.5px] text-slate-500">
                    No `awshare` sealed bundles indexed on this workstation.
                  </div>
                ) : (
                  <div className="space-y-1.5 font-mono text-[10.5px]">
                    {bundles.map((b, idx) => (
                      <div
                        key={b.id || b.name || idx}
                        className="rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-white">{b.name || b.path || b.id}</span>
                          <span className="shrink-0 text-[9.5px] text-emerald-300">
                            {b.signed === false ? 'unsigned' : 'sealed'}
                          </span>
                        </div>
                        {(b.digest || b.sha256) && (
                          <div className="truncate text-[9.5px] text-slate-400">
                            sha256: {b.digest || b.sha256}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 5: AUDIT & SIEM (awdit + OCSF/CEF) */}
        {tab === 'audit' && (
          <div className="space-y-4">
            {/* awdit Chain Integrity Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <div className="flex items-center gap-2.5">
                {auditChainState === 'verified' ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                ) : auditChainState === 'tampered' ? (
                  <ShieldAlert className="h-5 w-5 text-rose-400" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-400" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">`awdit` Hash-Chain Integrity</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        auditChainState === 'verified'
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                          : auditChainState === 'tampered'
                            ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                            : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                      }`}
                    >
                      {auditChainState === 'verified'
                        ? 'Verified'
                        : auditChainState === 'tampered'
                          ? 'Tampered'
                          : 'Missing'}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {auditVerify?.detail ||
                      (auditChainState === 'verified'
                        ? `Verified ${auditVerify?.entries ?? auditVerify?.count ?? auditEntries.length} chained OCSF/CEF audit records`
                        : 'Run Verify Chain on a live workstation to attest local awdit log integrity.')}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={liveMode === 'static_preview' || busyAction === 'audit_verify'}
                  onClick={() => void handleVerifyAudit()}
                  className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  Verify Chain
                </button>
                <button
                  type="button"
                  disabled={liveMode === 'static_preview' || busyAction === 'audit_append'}
                  onClick={() => void handleAppendAudit()}
                  className="rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1.5 font-mono text-[10.5px] text-slate-200 hover:bg-white/[0.10] disabled:opacity-40"
                >
                  Append Check Event
                </button>
              </div>
            </div>

            {/* SIEM Log Streams Status */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">SIEM Log Streams (OCSF / CEF)</h3>
                <button
                  type="button"
                  disabled={liveMode === 'static_preview'}
                  onClick={() => {
                    setPortalIntent('log_streams')
                    setTab('sso')
                    void handleGeneratePortalLink('log_streams')
                  }}
                  className="font-mono text-[10px] text-sky-300 hover:text-sky-200 disabled:opacity-40"
                >
                  Configure via Admin Portal →
                </button>
              </div>
              {logStreams.length === 0 ? (
                <div className="font-mono text-[10.5px] text-slate-500">
                  No active SIEM log streams configured (supports webhook, S3, Datadog, Splunk in OCSF/CEF).
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {logStreams.map((ls, idx) => (
                    <div
                      key={ls.id || ls.name || idx}
                      className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-black/40 px-3 py-2 font-mono text-[10.5px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">{ls.name || ls.destination || ls.type}</div>
                        <div className="truncate text-[9.5px] text-slate-400">
                          {(ls.format || 'ocsf').toUpperCase()} · {ls.endpoint || ls.destination || 'configured'}
                        </div>
                      </div>
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[9.5px] text-emerald-200">
                        {ls.status || (ls.enabled === false ? 'paused' : 'active')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Searchable Audit Log Tail */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">Audit Log Tail ({filteredAudit.length})</h3>
                <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-black/50 px-2 py-1">
                  <Search className="h-3 w-3 text-slate-400" />
                  <input
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                    placeholder="Filter actor, action, target..."
                    className="w-48 bg-transparent font-mono text-[10.5px] text-white placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              </div>
              {filteredAudit.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.09] p-5 text-center font-mono text-[10.5px] text-slate-500">
                  {liveMode === 'static_preview'
                    ? 'Audit log tail is empty in Static Preview.'
                    : 'No matching awdit events found.'}
                </div>
              ) : (
                <div className="max-h-72 space-y-1 overflow-y-auto font-mono text-[10.5px]">
                  {filteredAudit.map((ev, idx) => (
                    <div
                      key={ev.id || ev.seq || idx}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-black/45 px-2.5 py-1.5"
                    >
                      <span className="text-[9.5px] text-slate-500">{ev.timestamp || ev.ts || `#${ev.seq ?? idx + 1}`}</span>
                      <span className="font-semibold text-sky-300">{ev.actor || ev.subject || 'system'}</span>
                      <span className="text-emerald-300">{ev.action || ev.event || 'event'}</span>
                      {(ev.target || ev.resource) && (
                        <span className="text-slate-300">→ {ev.target || ev.resource}</span>
                      )}
                      <span className="ml-auto rounded bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] text-slate-300">
                        {ev.outcome || ev.status || 'ok'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

export default EnterpriseWorkOsWindow
