'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS ENTERPRISE IDENTITY & SSO — AitherIdentity Console

   First-class Enterprise Workstation OS console enrolled in FAIRIES Server OS,
   delivering full AitherIdentity enterprise SSO & trust parity backed by:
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
  ChevronDown,
  Copy,
  ExternalLink,
  FileCheck2,
  Fingerprint,
  Globe,
  KeyRound,
  Laptop,
  Layers,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MailPlus,
  Plus,
  Radar,
  RefreshCw,
  Rocket,
  Save,
  Scale,
  ScrollText,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import {
  addWorkOsRadarBlocklistEntry,
  appendWorkOsAudit,
  createWorkOsAuthKitInvite,
  createWorkOsDomain,
  createWorkOsFgaWarrant,
  createWorkOsSsoConnection,
  enrollWorkOsWorkstation,
  explainWorkOsRbac,
  generateWorkOsPortalLink,
  getWorkOsAuditTail,
  getWorkOsAuthKitMfaPolicy,
  getWorkOsAuthKitStatus,
  getWorkOsRadarPolicy,
  getWorkOsSecretsMetadata,
  getWorkOsStatus,
  getWorkOsTrustStatus,
  isPlatformBridgeAvailable,
  listWorkOsAuthKitInvites,
  listWorkOsAuthKitSessions,
  listWorkOsDomains,
  listWorkOsFgaWarrants,
  listWorkOsIamPrincipals,
  listWorkOsRadarBlocklist,
  listWorkOsRadarEvents,
  listWorkOsSsoConnections,
  mutateWorkOsIamPrincipal,
  removeWorkOsRadarBlocklistEntry,
  revokeWorkOsAuthKitInvite,
  revokeWorkOsAuthKitSession,
  syncWorkOsIam,
  updateWorkOsAuthKitMfaPolicy,
  updateWorkOsRadarPolicy,
  verifyWorkOsAudit,
  verifyWorkOsDomain,
  verifyWorkOsSeal,
  type WorkOsAuditEntry,
  type WorkOsAuditVerifyResponse,
  type WorkOsAuthKitInvite,
  type WorkOsAuthKitMfaPolicy,
  type WorkOsAuthKitSession,
  type WorkOsAuthKitStatusResponse,
  type WorkOsAwwallStatus,
  type WorkOsBrickStatus,
  type WorkOsDomain,
  type WorkOsEnrollResponse,
  type WorkOsFgaWarrant,
  type WorkOsIamPrincipal,
  type WorkOsLiveMode,
  type WorkOsLogStream,
  type WorkOsPermitGrant,
  type WorkOsPortalIntent,
  type WorkOsPortalLinkResponse,
  type WorkOsRadarBlocklistEntry,
  type WorkOsRadarBlocklistType,
  type WorkOsRadarEvent,
  type WorkOsRbacExplainResponse,
  type WorkOsSealVerifyResponse,
  type WorkOsSecretMetadata,
  type WorkOsSsoConnection,
  type WorkOsStatusResponse,
  type WorkOsTrustStatusResponse,
} from './platform-bridge'
import { getWorkOsStaticPreviewState } from './static-client-fallback'
import { OccupySaasSuiteWindow } from './occupysaas-suite-window'

type WorkOsTab = 'sso' | 'iam' | 'rbac' | 'vault' | 'audit' | 'authkit' | 'radar' | 'suite' | 'deploy'

const DEFAULT_MFA_ROLES = ['admin', 'operator', 'member'] as const
const DEFAULT_MFA_METHODS = ['webauthn', 'totp'] as const

const BLOCKLIST_TYPES: ReadonlyArray<{ id: WorkOsRadarBlocklistType; label: string; placeholder: string }> = [
  { id: 'ip', label: 'IP Address', placeholder: '203.0.113.42 or 198.51.100.0/24' },
  { id: 'domain', label: 'Domain', placeholder: 'disposable-mail.example' },
  { id: 'email', label: 'Email', placeholder: 'abuser@example.com' },
  { id: 'user_agent', label: 'User Agent', placeholder: 'Scrapy/2.11 or BadBot' },
]

const PORTAL_INTENTS: ReadonlyArray<{ id: WorkOsPortalIntent; label: string; hint: string }> = [
  { id: 'sso', label: 'Single Sign-On', hint: 'Configure SAML 2.0 / OIDC IdP' },
  { id: 'dsync', label: 'Directory Sync', hint: 'SCIM 2.0 provisioning & groups' },
  { id: 'domain_verification', label: 'Domain Verification', hint: 'DNS TXT ownership proof' },
  { id: 'audit_logs', label: 'Audit Logs', hint: 'Export & retention policies' },
  { id: 'log_streams', label: 'Log Streams (SIEM)', hint: 'OCSF / CEF webhook, S3, Datadog, Splunk' },
  { id: 'certificate_renewal', label: 'Certificate Renewal', hint: 'Rotate SAML signing X.509 cert' },
]

const SOVEREIGN_BRICKS = ['awiam', 'awbac', 'awpermit', 'awseal', 'awshare', 'awdit'] as const

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

function isValidHttpsUrl(raw: string): boolean {
  const s = raw.trim()
  if (!s) return true
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && Boolean(u.hostname)
  } catch {
    return false
  }
}

function isValidDomainName(raw: string): boolean {
  const s = raw.trim().toLowerCase()
  if (!s) return true
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)
}

function isValidEmailAddress(raw: string): boolean {
  const s = raw.trim()
  if (!s) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
}

export interface EnterpriseWorkOsWindowProps {
  accentHex?: string
  initialTab?: WorkOsTab
  onOpenWindow?: (id: 'zeroauthy' | 'salescompel' | 'workos' | 'browser' | 'a2a_studio') => void
  onGenerateFromText?: (prompt: string) => void
}

function resolveLiveMode(bridgeAvailable: boolean, status: WorkOsStatusResponse | null, statusOffline: boolean): WorkOsLiveMode {
  if (!bridgeAvailable || statusOffline || !status) return 'static_preview'
  const rawMode = String(status.mode || '').toLowerCase()
  const fairiesUp = Boolean(
    status.fairies_reachable ||
      status.fairies_server?.reachable ||
      status.fairies_server?.identity?.live ||
      status.server?.reachable ||
      rawMode.includes('fairies') ||
      rawMode === 'server_live',
  )
  if (fairiesUp) return 'fairies_live'
  return 'local_bricks'
}

function isBrickStoreInitialized(name: string, info?: WorkOsBrickStatus): boolean {
  if (!info) return false
  if (typeof info.initialized === 'boolean') return info.initialized
  if (typeof info.store_initialized === 'boolean') return info.store_initialized
  if (name === 'awiam') return Boolean(info.store_exists)
  if (name === 'awdit') return Boolean(info.log_exists)
  if (name === 'awbac') return Boolean(info.policy_exists)
  if (name === 'awseal') return Boolean(info.key_exists)
  if (name === 'awshare') return Boolean(info.bundles_exists)
  if (name === 'awpermit') return Boolean(info.permits_exists)
  return Boolean(
    info.store_exists ||
      info.log_exists ||
      info.policy_exists ||
      info.key_exists ||
      info.bundles_exists ||
      info.permits_exists,
  )
}

function normalizeMfaPolicies(
  raw: WorkOsAuthKitMfaPolicy[] | Record<string, { required?: boolean; methods?: string[]; enforced?: boolean; updated_at?: string | null }> | undefined,
): WorkOsAuthKitMfaPolicy[] {
  const byRole = new Map<string, WorkOsAuthKitMfaPolicy>()
  for (const r of DEFAULT_MFA_ROLES) {
    byRole.set(r, { role: r, required: r === 'admin', methods: [...DEFAULT_MFA_METHODS] })
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || !item.role) continue
      const role = String(item.role).trim().toLowerCase()
      if (!role) continue
      byRole.set(role, {
        role,
        required: Boolean(item.required ?? item.enforced),
        methods: Array.isArray(item.methods) && item.methods.length > 0 ? item.methods : [...DEFAULT_MFA_METHODS],
        updated_at: item.updated_at ?? null,
      })
    }
  } else if (raw && typeof raw === 'object') {
    for (const [roleKey, val] of Object.entries(raw)) {
      const role = roleKey.trim().toLowerCase()
      if (!role || !val || typeof val !== 'object') continue
      byRole.set(role, {
        role,
        required: Boolean(val.required ?? val.enforced),
        methods: Array.isArray(val.methods) && val.methods.length > 0 ? val.methods : [...DEFAULT_MFA_METHODS],
        updated_at: val.updated_at ?? null,
      })
    }
  }
  const ordered: WorkOsAuthKitMfaPolicy[] = []
  for (const r of DEFAULT_MFA_ROLES) {
    const found = byRole.get(r)
    if (found) ordered.push(found)
    byRole.delete(r)
  }
  for (const extra of byRole.values()) {
    ordered.push(extra)
  }
  return ordered
}

export function EnterpriseWorkOsWindow({
  accentHex = '#38BDF8',
  initialTab = 'sso',
  onOpenWindow,
  onGenerateFromText,
}: EnterpriseWorkOsWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const staticPreview = useMemo(() => getWorkOsStaticPreviewState(), [])

  const [tab, setTab] = useState<WorkOsTab>(initialTab)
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

  // Workstation Enrollment (P0-3)
  const [enrollOrgName, setEnrollOrgName] = useState('')
  const [enrollResult, setEnrollResult] = useState<WorkOsEnrollResponse | null>(null)

  // Tab 6: AuthKit (Passkeys, MFA, Invites & Sessions) (P1-1)
  const [authKitStatus, setAuthKitStatus] = useState<WorkOsAuthKitStatusResponse | null>(null)
  const [authKitSessions, setAuthKitSessions] = useState<WorkOsAuthKitSession[]>([])
  const [authKitInvites, setAuthKitInvites] = useState<WorkOsAuthKitInvite[]>([])
  const [mfaPolicies, setMfaPolicies] = useState<WorkOsAuthKitMfaPolicy[]>(() => normalizeMfaPolicies(undefined))
  const [mfaPoliciesLoaded, setMfaPoliciesLoaded] = useState(false)
  const [newInviteEmail, setNewInviteEmail] = useState('')
  const [newInviteRole, setNewInviteRole] = useState('member')

  // Tab 7: Radar (Bot, Brute-Force & Egress Defense) (P1-2)
  const [radarMaxAttempts, setRadarMaxAttempts] = useState(5)
  const [radarWindowS, setRadarWindowS] = useState(900)
  const [radarImpossibleTravel, setRadarImpossibleTravel] = useState(true)
  const [radarBotProtection, setRadarBotProtection] = useState(true)
  const [radarBlockDisposable, setRadarBlockDisposable] = useState(true)
  const [radarPolicyLoaded, setRadarPolicyLoaded] = useState(false)
  const [radarSource, setRadarSource] = useState<string | null>(null)
  const [awwallStatus, setAwwallStatus] = useState<WorkOsAwwallStatus | null>(null)
  const [radarEvents, setRadarEvents] = useState<WorkOsRadarEvent[]>([])
  const [radarEventQuery, setRadarEventQuery] = useState('')
  const [radarBlocklist, setRadarBlocklist] = useState<WorkOsRadarBlocklistEntry[]>([])
  const [newBlockType, setNewBlockType] = useState<WorkOsRadarBlocklistType>('ip')
  const [newBlockValue, setNewBlockValue] = useState('')
  const [newBlockReason, setNewBlockReason] = useState('')

  const liveMode = resolveLiveMode(bridgeAvailable, status, statusOffline)

  const flash = useCallback((kind: 'ok' | 'err' | 'info', text: string) => {
    setBanner({ kind, text })
  }, [])

  const copyText = useCallback(async (id: string, value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const ta = document.createElement('textarea')
        ta.value = value
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopiedId(id)
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600)
    } catch {
      flash('err', 'Clipboard unavailable — copy manually.')
    }
  }, [flash])

  const refreshAll = useCallback(async () => {
    if (!bridgeAvailable) {
      setStatusOffline(true)
      setStatus(null)
      return
    }
    setLoading(true)
    const tid = tenantId.trim() || 'default'
    const st = await getWorkOsStatus(tid)
    if (st.offline || st.status === 404) {
      setStatusOffline(true)
      setStatus(null)
      setLoading(false)
      return
    }
    setStatusOffline(false)
    setStatus(st.data || null)
    if (Array.isArray(st.data?.log_streams)) setLogStreams(st.data.log_streams)
    if (Array.isArray(st.data?.permits)) setPermits(st.data.permits)

    const [
      connsR,
      domsR,
      iamR,
      warR,
      secR,
      trustR,
      tailR,
      verR,
      akStatusR,
      akSessR,
      akInvR,
      akMfaR,
      radPolR,
      radEvR,
      radBlkR,
    ] = await Promise.all([
      listWorkOsSsoConnections(tid),
      listWorkOsDomains(tid),
      listWorkOsIamPrincipals(),
      listWorkOsFgaWarrants(tid),
      getWorkOsSecretsMetadata(),
      getWorkOsTrustStatus(),
      getWorkOsAuditTail(50),
      verifyWorkOsAudit(),
      getWorkOsAuthKitStatus(tid),
      listWorkOsAuthKitSessions(tid),
      listWorkOsAuthKitInvites(tid),
      getWorkOsAuthKitMfaPolicy(tid),
      getWorkOsRadarPolicy(tid),
      listWorkOsRadarEvents(50, tid),
      listWorkOsRadarBlocklist(tid),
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

    // AuthKit hydration
    if (akStatusR.ok) {
      setAuthKitStatus(akStatusR.data)
      if (!akMfaR.ok && (akStatusR.data.mfa_policies || akStatusR.data.policies)) {
        setMfaPolicies(normalizeMfaPolicies(akStatusR.data.mfa_policies || akStatusR.data.policies))
        setMfaPoliciesLoaded(true)
      }
    }
    if (akSessR.ok) setAuthKitSessions(akSessR.data.sessions || akSessR.data.items || [])
    if (akInvR.ok) setAuthKitInvites(akInvR.data.invites || akInvR.data.items || [])
    if (akMfaR.ok) {
      setMfaPolicies(normalizeMfaPolicies(akMfaR.data.policies || akMfaR.data.mfa_policies || akMfaR.data.items))
      setMfaPoliciesLoaded(true)
    }

    // Radar hydration
    if (radPolR.ok) {
      const pol = radPolR.data.policy || radPolR.data
      if (typeof pol.brute_force_max_attempts === 'number') setRadarMaxAttempts(pol.brute_force_max_attempts)
      if (typeof pol.brute_force_window_s === 'number') setRadarWindowS(pol.brute_force_window_s)
      if (typeof pol.impossible_travel_enabled === 'boolean') setRadarImpossibleTravel(pol.impossible_travel_enabled)
      if (typeof pol.bot_protection_enabled === 'boolean') setRadarBotProtection(pol.bot_protection_enabled)
      if (typeof pol.block_disposable_email === 'boolean') setRadarBlockDisposable(pol.block_disposable_email)
      setRadarPolicyLoaded(true)
      setRadarSource(radPolR.data.source || radPolR.data.mode || null)
      if (radPolR.data.awwall) {
        setAwwallStatus(radPolR.data.awwall)
      } else if (typeof radPolR.data.awwall_available === 'boolean') {
        setAwwallStatus({ available: radPolR.data.awwall_available })
      }
    }
    if (radEvR.ok) setRadarEvents(radEvR.data.events || radEvR.data.items || [])
    if (radBlkR.ok) setRadarBlocklist(radBlkR.data.entries || radBlkR.data.blocklist || radBlkR.data.items || [])

    setLoading(false)
  }, [bridgeAvailable, tenantId])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  // Escape dismisses toast banner, clears active search filters, or closes enrollment receipt
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (banner) {
        e.stopPropagation()
        setBanner(null)
        return
      }
      if (auditQuery.trim()) {
        e.stopPropagation()
        setAuditQuery('')
        return
      }
      if (radarEventQuery.trim()) {
        e.stopPropagation()
        setRadarEventQuery('')
        return
      }
      if (enrollResult) {
        e.stopPropagation()
        setEnrollResult(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [auditQuery, banner, enrollResult, radarEventQuery])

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

  // ── Workstation Enrollment (P0-3) ──
  const handleEnrollWorkstation = async () => {
    setBusyAction('enroll_workstation')
    const r = await enrollWorkOsWorkstation({
      tenant_id: tenantId.trim() || 'default',
      org_name: enrollOrgName.trim() || undefined,
    })
    setBusyAction(null)
    if (r.ok) {
      setEnrollResult(r.data)
      if (r.data.posture) {
        setStatus(r.data.posture)
      }
      const modeLabel = r.data.mode || (liveMode === 'fairies_live' ? 'fairies-live' : 'local-sovereign')
      flash(
        'ok',
        r.data.detail || `Workstation enrolled (${modeLabel}) — local aw* trust & policy stores bootstrapped`,
      )
      void refreshAll()
    } else {
      flash('err', r.error || r.data.detail || 'Workstation enrollment failed')
    }
  }

  // ── AuthKit Actions (P1-1) ──
  const handleToggleMfaPolicy = async (policy: WorkOsAuthKitMfaPolicy) => {
    const nextRequired = !policy.required
    setBusyAction(`mfa:${policy.role}`)
    const r = await updateWorkOsAuthKitMfaPolicy({
      role: policy.role,
      required: nextRequired,
      methods: policy.methods && policy.methods.length > 0 ? policy.methods : [...DEFAULT_MFA_METHODS],
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok) {
      if (r.data.policies) {
        setMfaPolicies(normalizeMfaPolicies(r.data.policies))
      } else {
        setMfaPolicies((prev) =>
          prev.map((p) => (p.role === policy.role ? { ...p, required: nextRequired } : p)),
        )
      }
      flash('ok', `MFA policy for "${policy.role}" set to ${nextRequired ? 'Required' : 'Optional'}`)
      void refreshAll()
    } else {
      flash('err', r.error || `Failed to update MFA policy for ${policy.role}`)
    }
  }

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    const email = newInviteEmail.trim().toLowerCase()
    if (!email) return
    setBusyAction('authkit_invite')
    const r = await createWorkOsAuthKitInvite({
      email,
      role: newInviteRole.trim() || 'member',
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok) {
      setNewInviteEmail('')
      flash('ok', `Organization invite issued for ${email} (${newInviteRole})`)
      void refreshAll()
    } else {
      flash('err', r.error || `Failed to invite ${email}`)
    }
  }

  const handleRevokeSession = async (s: WorkOsAuthKitSession) => {
    const sid = s.session_id || s.id || ''
    if (!sid) return
    setBusyAction(`revoke_session:${sid}`)
    const r = await revokeWorkOsAuthKitSession({
      session_id: sid,
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok) {
      flash('ok', `Revoked session ${sid}`)
      void refreshAll()
    } else {
      flash('err', r.error || `Failed to revoke session ${sid}`)
    }
  }

  const handleRevokeInvite = async (inv: WorkOsAuthKitInvite) => {
    const iid = inv.id || inv.invite_id || ''
    if (!iid) return
    setBusyAction(`revoke_invite:${iid}`)
    const r = await revokeWorkOsAuthKitInvite({
      invite_id: iid,
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok) {
      flash('ok', `Revoked invite for ${inv.email}`)
      void refreshAll()
    } else {
      flash('err', r.error || `Failed to revoke invite for ${inv.email}`)
    }
  }

  // ── Radar Actions (P1-2) ──
  const handleSaveRadarPolicy = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusyAction('radar_policy')
    const maxAttempts = Math.max(1, Math.min(100, Math.round(Number(radarMaxAttempts) || 5)))
    const windowS = Math.max(30, Math.min(86400, Math.round(Number(radarWindowS) || 900)))
    const r = await updateWorkOsRadarPolicy({
      tenant_id: tenantId.trim() || 'default',
      brute_force_max_attempts: maxAttempts,
      brute_force_window_s: windowS,
      impossible_travel_enabled: radarImpossibleTravel,
      bot_protection_enabled: radarBotProtection,
      block_disposable_email: radarBlockDisposable,
    })
    setBusyAction(null)
    if (r.ok) {
      setRadarMaxAttempts(maxAttempts)
      setRadarWindowS(windowS)
      setRadarPolicyLoaded(true)
      flash('ok', 'Saved Radar security policy')
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to save Radar policy')
    }
  }

  const handleAddBlocklist = async (e: React.FormEvent) => {
    e.preventDefault()
    const val = newBlockValue.trim()
    if (!val) return
    setBusyAction('radar_block_add')
    const r = await addWorkOsRadarBlocklistEntry({
      entry_type: newBlockType,
      value: val,
      reason: newBlockReason.trim() || undefined,
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok) {
      setNewBlockValue('')
      setNewBlockReason('')
      flash('ok', `Added ${newBlockType} "${val}" to Radar blocklist`)
      void refreshAll()
    } else {
      flash('err', r.error || 'Failed to add blocklist entry')
    }
  }

  const handleRemoveBlocklist = async (entry: WorkOsRadarBlocklistEntry) => {
    const key = entry.id || entry.entry_id || `${entry.entry_type || entry.type || 'entry'}:${entry.value}`
    setBusyAction(`radar_block_rm:${key}`)
    const r = await removeWorkOsRadarBlocklistEntry({
      id: entry.id || entry.entry_id,
      entry_id: entry.entry_id || entry.id,
      entry_type: entry.entry_type || entry.type,
      value: entry.value,
      tenant_id: tenantId.trim() || 'default',
    })
    setBusyAction(null)
    if (r.ok) {
      flash('ok', `Removed "${entry.value}" from Radar blocklist`)
      void refreshAll()
    } else {
      flash('err', r.error || `Failed to remove "${entry.value}"`)
    }
  }

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase()
    if (!q) return auditEntries
    return auditEntries.filter((e) =>
      JSON.stringify(e).toLowerCase().includes(q),
    )
  }, [auditEntries, auditQuery])

  const filteredRadarEvents = useMemo(() => {
    const q = radarEventQuery.trim().toLowerCase()
    if (!q) return radarEvents
    return radarEvents.filter((ev) => JSON.stringify(ev).toLowerCase().includes(q))
  }, [radarEvents, radarEventQuery])

  const brickStats = useMemo(() => {
    const total = status?.bricks_total ?? SOVEREIGN_BRICKS.length
    const ready =
      typeof status?.bricks_ready === 'number'
        ? status.bricks_ready
        : SOVEREIGN_BRICKS.filter((b) => {
            const info = status?.bricks?.[b]
            return Boolean(info?.available ?? info?.installed ?? info?.healthy)
          }).length
    let initialized = 0
    if (typeof status?.bricks_initialized === 'number') {
      initialized = status.bricks_initialized
    } else if (Array.isArray(status?.bricks_initialized)) {
      initialized = status.bricks_initialized.length
    } else if (status?.bricks_initialized && typeof status.bricks_initialized === 'object') {
      initialized = Object.values(status.bricks_initialized).filter(Boolean).length
    } else {
      initialized = SOVEREIGN_BRICKS.filter((b) => isBrickStoreInitialized(b, status?.bricks?.[b])).length
    }
    return { total, ready, initialized }
  }, [status])

  const fairiesServerUrl =
    status?.server_url ||
    status?.fairies_server?.identity?.url ||
    status?.fairies_server?.url ||
    status?.server?.url ||
    null

  const isWorkstationEnrolled = Boolean(
    status?.enrolled ||
      status?.enrollment?.enrolled ||
      enrollResult?.enrolled ||
      (liveMode !== 'static_preview' && brickStats.initialized >= brickStats.total && brickStats.total > 0),
  )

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
          cls: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200',
          dot: 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]',
        }
      : liveMode === 'local_bricks'
        ? {
            label: 'Local Sovereign Bricks',
            cls: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200',
            dot: 'bg-emerald-400',
          }
        : {
            label: 'Static Preview',
            cls: 'border-amber-400/35 bg-amber-500/12 text-amber-200',
            dot: 'bg-amber-400',
          }

  const bundles = trustStatus?.awshare?.bundles || trustStatus?.bundles || []

  const activeSessionsCount = useMemo(
    () =>
      authKitSessions.filter(
        (s) => !s.revoked && s.active !== false && String(s.status || 'active').toLowerCase() !== 'revoked',
      ).length,
    [authKitSessions],
  )

  const pendingInvitesCount = useMemo(
    () => authKitInvites.filter((i) => String(i.status || 'pending').toLowerCase() === 'pending').length,
    [authKitInvites],
  )

  const awwallAvailable = Boolean(awwallStatus?.available ?? awwallStatus?.installed ?? awwallStatus?.active)
  const selectedBlocklistMeta = BLOCKLIST_TYPES.find((t) => t.id === newBlockType) || BLOCKLIST_TYPES[0]
  const isBusyOrLoading = loading || busyAction !== null
  const connIssuerInvalid = Boolean(newConnIssuer.trim()) && !isValidHttpsUrl(newConnIssuer)
  const newDomainInvalid = Boolean(newDomain.trim()) && !isValidDomainName(newDomain)
  const portalUrlInvalid = Boolean(portalReturnUrl.trim()) && !isValidHttpsUrl(portalReturnUrl)
  const inviteEmailInvalid = Boolean(newInviteEmail.trim()) && !isValidEmailAddress(newInviteEmail)

  return (
    <div
      style={{
        backgroundColor: 'var(--dg-bg-deep, #07080b)',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
      className="flex h-full min-h-0 flex-col text-xs"
      data-uprize-enterprise-workos="true"
      data-workos-mode={liveMode}
    >
      <style>{`
        @keyframes dgWorkOsProgress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .dg-workos-progress-bar {
          animation: dgWorkOsProgress 1.15s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .dg-workos-details > summary::-webkit-details-marker { display: none; }
        .dg-workos-details[open] .dg-workos-chevron { transform: rotate(180deg); }
        @media (prefers-reduced-motion: reduce) {
          .dg-workos-progress-bar { animation: none; transform: translateX(0); width: 100%; opacity: 0.45; }
        }
        [data-reduce-motion="true"] .dg-workos-progress-bar {
          animation: none;
          transform: translateX(0);
          width: 100%;
          opacity: 0.45;
        }
      `}</style>

      {/* Specular top hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full shrink-0"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.14) 35%, rgba(255,255,255,0.14) 65%, transparent 100%)',
        }}
      />

      {/* ── Top Header & Live Mode Strip ── */}
      <div
        style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 88%, transparent)' }}
        className="shrink-0 border-b border-white/[0.08] px-5 py-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
              style={{
                borderColor: `${accentHex}55`,
                backgroundColor: `${accentHex}1A`,
                color: accentHex,
              }}
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-[14.5px] font-semibold tracking-tight text-white">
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
              <div className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                UprizeOS Enterprise Workstation OS ↔ FAIRIES Server OS · AitherIdentity Console
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex items-center gap-1 rounded-lg border border-white/[0.09] bg-black/35 px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
              <span>tenant:</span>
              <input
                aria-label="Enterprise tenant ID"
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                className={`w-24 rounded bg-transparent text-white outline-none ${FOCUS_RING}`}
                placeholder="default"
              />
            </label>
            <button
              type="button"
              data-workos-enroll-btn="true"
              disabled={liveMode === 'static_preview' || busyAction === 'enroll_workstation'}
              onClick={() => void handleEnrollWorkstation()}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[10.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
              style={{ backgroundColor: accentHex }}
              title="Bootstrap local awiam, awbac, awdit, awseal stores and FAIRIES trust in 1 click"
            >
              {busyAction === 'enroll_workstation' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Rocket className="h-3 w-3" />
              )}
              <span>{isWorkstationEnrolled ? 'Re-Enroll Workstation' : 'Enroll Workstation'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void refreshAll()}
              className={`flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[10.5px] text-slate-200 transition-colors hover:bg-white/[0.09] disabled:opacity-50 ${FOCUS_RING}`}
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
                className={`hidden items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 font-mono text-[10.5px] text-sky-200 transition-colors hover:bg-sky-500/20 sm:flex ${FOCUS_RING}`}
              >
                <Sparkles className="h-3 w-3" />
                <span>AI Brief</span>
              </button>
            )}
          </div>
        </div>

        {/* Sovereign Brick Health & Store Initialization Summary */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${
              liveMode === 'static_preview'
                ? 'border-white/[0.09] bg-white/[0.03] text-[var(--dg-muted,#7b8ba1)]'
                : brickStats.initialized >= brickStats.total
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
            }`}
            data-workos-stores-summary="true"
          >
            <Laptop className="h-3 w-3" />
            <span>
              {liveMode === 'static_preview'
                ? `Stores: —/${SOVEREIGN_BRICKS.length} · Ready: —/${SOVEREIGN_BRICKS.length}`
                : `Stores: ${brickStats.initialized}/${brickStats.total} init · ${brickStats.ready}/${brickStats.total} ready`}
            </span>
          </span>
          {SOVEREIGN_BRICKS.map((b) => {
            const info = status?.bricks?.[b]
            const ok = Boolean(info?.available ?? info?.installed ?? info?.healthy)
            const inited = isBrickStoreInitialized(b, info)
            const tooltip =
              liveMode === 'static_preview'
                ? `${b}: static preview (no local bridge)`
                : `${b}: binary ${ok ? 'ready' : 'missing'}${info?.path ? ` (${info.path})` : ''} · store ${inited ? 'initialized' : 'uninitialized'}`
            return (
              <span
                key={b}
                title={tooltip}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${
                  liveMode === 'static_preview'
                    ? 'border-white/[0.08] bg-white/[0.03] text-[var(--dg-muted,#7b8ba1)]'
                    : ok && inited
                      ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                      : ok
                        ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                        : 'border-white/[0.09] bg-white/[0.04] text-slate-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    liveMode === 'static_preview'
                      ? 'bg-slate-500'
                      : ok && inited
                        ? 'bg-emerald-400'
                        : ok
                          ? 'bg-amber-400'
                          : 'bg-slate-500'
                  }`}
                />
                <span>{b}</span>
              </span>
            )
          })}
          {fairiesServerUrl && (
            <span className="ml-auto hidden items-center gap-1 text-[10px] text-[var(--dg-muted,#7b8ba1)] md:inline-flex">
              <Server className="h-3 w-3 text-emerald-400" />
              <span>FAIRIES: {fairiesServerUrl}</span>
            </span>
          )}
        </div>
      </div>

      {/* Non-jumping 2px loading hairline */}
      <div className="relative h-[2px] w-full shrink-0 overflow-hidden bg-transparent" aria-hidden="true">
        {isBusyOrLoading && (
          <div
            className="dg-workos-progress-bar h-full w-1/3 rounded-full"
            style={{ backgroundColor: accentHex }}
          />
        )}
      </div>

      {/* ── Static Preview Notice (Honest, Zero Fabricated Telemetry) ── */}
      {liveMode === 'static_preview' && (
        <div className="shrink-0 border-b border-amber-400/20 bg-amber-500/10 px-5 py-2 text-[11px] text-amber-100">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <div>
              <span className="font-semibold text-amber-200">{staticPreview.label}:</span>{' '}
              {staticPreview.reason} {staticPreview.enrollmentHint}
            </div>
          </div>
        </div>
      )}

      {/* ── Workstation Enrollment Banner (P0-3) ── */}
      {liveMode !== 'static_preview' && (brickStats.initialized < brickStats.total || Boolean(enrollResult)) && (
        <div
          className={`shrink-0 border-b px-5 py-2 text-[11px] ${
            enrollResult?.enrolled && brickStats.initialized >= brickStats.total
              ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-100'
              : 'border-sky-400/25 bg-sky-500/10 text-sky-100'
          }`}
          data-workos-enroll-banner="true"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {enrollResult?.enrolled && brickStats.initialized >= brickStats.total ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              ) : (
                <Rocket className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              )}
              <div>
                {enrollResult?.enrolled ? (
                  <span>
                    <span className="font-semibold text-emerald-200">Workstation Enrolled</span> ({enrollResult.mode || liveMode}) ·{' '}
                    {brickStats.initialized}/{brickStats.total} local stores initialized
                    {enrollResult.org_pubkey ? ` · org pubkey ${String(enrollResult.org_pubkey).slice(0, 28)}…` : ''}
                  </span>
                ) : (
                  <span>
                    <span className="font-semibold text-sky-200">Workstation Bootstrap Recommended:</span>{' '}
                    {brickStats.initialized}/{brickStats.total} local <code className="font-mono text-[10px]">aw*</code> brick stores initialized ({brickStats.ready}/{brickStats.total} binaries ready). Enroll in 1 click to bootstrap{' '}
                    <code className="font-mono text-[10px]">awiam</code>, <code className="font-mono text-[10px]">awbac</code>,{' '}
                    <code className="font-mono text-[10px]">awdit</code>, <code className="font-mono text-[10px]">awseal</code>, and FAIRIES trust.
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {brickStats.initialized < brickStats.total && (
                <>
                  <input
                    value={enrollOrgName}
                    onChange={(e) => setEnrollOrgName(e.target.value)}
                    placeholder="Org name (optional)"
                    className={`w-36 rounded-md border border-white/[0.12] bg-black/45 px-2 py-0.5 text-[10.5px] text-white placeholder:text-slate-400 focus:border-sky-400/50 focus:outline-none ${FOCUS_RING}`}
                  />
                  <button
                    type="button"
                    disabled={busyAction === 'enroll_workstation'}
                    onClick={() => void handleEnrollWorkstation()}
                    className={`flex items-center gap-1 rounded-md border border-sky-400/45 bg-sky-500/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    {busyAction === 'enroll_workstation' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Rocket className="h-3 w-3" />
                    )}
                    <span>Enroll Now</span>
                  </button>
                </>
              )}
              {enrollResult && (
                <button
                  type="button"
                  onClick={() => setEnrollResult(null)}
                  className={`rounded-md p-1 text-slate-300 hover:text-white ${FOCUS_RING}`}
                  aria-label="Dismiss enrollment receipt"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Feedback Banner ── */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-5 py-2 text-[11.5px] ${
            banner.kind === 'ok'
              ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
              : banner.kind === 'err'
                ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                : 'border-white/[0.08] bg-white/[0.03] text-slate-200'
          }`}
        >
          <span className="truncate">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className={`shrink-0 rounded-md p-1 text-current opacity-75 hover:opacity-100 ${FOCUS_RING}`}
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ── Underline Segmented Tab Bar ── */}
      <div
        role="tablist"
        aria-label="Enterprise Identity & Trust sections"
        style={{ backgroundColor: 'color-mix(in srgb, var(--dg-bg-base, #090b10) 92%, transparent)' }}
        className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.08] px-4 pt-1 font-mono text-[11px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {(
          [
            { id: 'sso' as WorkOsTab, label: 'SSO & Portal', icon: Globe },
            { id: 'iam' as WorkOsTab, label: 'Directory & IAM', icon: Users },
            { id: 'rbac' as WorkOsTab, label: 'RBAC & FGA', icon: Scale },
            { id: 'vault' as WorkOsTab, label: 'Vault & Trust', icon: Lock },
            { id: 'audit' as WorkOsTab, label: 'Audit & SIEM', icon: ScrollText },
            { id: 'authkit' as WorkOsTab, label: 'AuthKit', icon: Fingerprint },
            { id: 'radar' as WorkOsTab, label: 'Radar', icon: Radar },
            { id: 'suite' as WorkOsTab, label: 'Business Suite (6)', icon: Layers },
            { id: 'deploy' as WorkOsTab, label: 'Deploy · awrun/Comet/AZ', icon: Rocket },
          ] as const
        ).map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 transition-colors duration-150 ${FOCUS_RING} ${
                active
                  ? 'border-[var(--dg-accent,#38bdf8)] font-semibold text-white'
                  : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: active ? accentHex : undefined }} />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* ── Tab Content ── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-14">
        {/* TAB 1: SSO & PORTAL */}
        {tab === 'sso' && (
          <div className="space-y-4">
            {/* Self-Serve IT Admin Portal Link Generator */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Link2 className="h-3.5 w-3.5 text-sky-400" />
                    <span>Self-Serve IT Admin Portal</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Issue a short-lived signed portal URL for enterprise IT admins (SAML/OIDC, SCIM, Domains, SIEM).
                  </p>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (portalUrlInvalid) return
                  void handleGeneratePortalLink()
                }}
                className="mt-3 grid gap-2 sm:grid-cols-3"
              >
                <select
                  aria-label="Admin portal intent"
                  value={portalIntent}
                  onChange={(e) => setPortalIntent(e.target.value as WorkOsPortalIntent)}
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-sky-400/50 focus:outline-none ${FOCUS_RING}`}
                >
                  {PORTAL_INTENTS.map((it) => (
                    <option key={it.id} value={it.id} className="bg-[#0c0e13]">
                      {it.label} ({it.id})
                    </option>
                  ))}
                </select>
                <div>
                  <input
                    aria-label="Optional portal return URL"
                    value={portalReturnUrl}
                    onChange={(e) => setPortalReturnUrl(e.target.value)}
                    placeholder="Optional return URL (https://...)"
                    aria-invalid={portalUrlInvalid}
                    className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING} ${
                      portalUrlInvalid ? 'border-rose-400/55' : 'border-white/[0.10] focus:border-sky-400/50'
                    }`}
                  />
                  {portalUrlInvalid && (
                    <span className="mt-1 block font-mono text-[9.5px] text-rose-300">
                      Return URL must start with https://
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={liveMode === 'static_preview' || busyAction === 'portal_link' || portalUrlInvalid}
                  className={`flex items-center justify-center gap-1.5 self-start rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  {busyAction === 'portal_link' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                  <span>Generate Admin Portal Link</span>
                </button>
              </form>
              {portalResult && (portalResult.link || portalResult.url) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 font-mono text-[10.5px]">
                  <span className="truncate text-emerald-100">{portalResult.link || portalResult.url}</span>
                  <div className="ml-auto flex items-center gap-1.5">
                    {portalResult.expires_at && (
                      <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">exp: {String(portalResult.expires_at)}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => void copyText('portal_url', String(portalResult.link || portalResult.url))}
                      className={`flex items-center gap-1 rounded-md border border-white/15 bg-black/40 px-2 py-0.5 text-slate-200 hover:text-white ${FOCUS_RING}`}
                    >
                      {copiedId === 'portal_url' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === 'portal_url' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={String(portalResult.link || portalResult.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center gap-1 rounded-md bg-emerald-400/20 px-2 py-0.5 text-emerald-200 hover:bg-emerald-400/30 ${FOCUS_RING}`}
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
              <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <KeyRound className="h-3.5 w-3.5 text-sky-400" />
                    <span>SSO Connections (SAML 2.0 / OIDC)</span>
                  </h3>
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{connections.length} configured</span>
                </div>

                <form
                  onSubmit={(e) => {
                    if (connIssuerInvalid) {
                      e.preventDefault()
                      return
                    }
                    void handleCreateConnection(e)
                  }}
                  className="mb-3 space-y-2 rounded-xl border border-white/[0.07] bg-black/35 p-3"
                >
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      aria-label="SSO connection name"
                      value={newConnName}
                      onChange={(e) => setNewConnName(e.target.value)}
                      placeholder="Connection name (e.g. Okta Prod)"
                      className={`col-span-2 rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:border-sky-400/50 focus:outline-none ${FOCUS_RING}`}
                    />
                    <select
                      aria-label="SSO protocol"
                      value={newConnProto}
                      onChange={(e) => setNewConnProto(e.target.value as 'saml' | 'oidc')}
                      className={`rounded-lg border border-white/[0.10] bg-black/45 px-2 py-1.5 font-mono text-[11px] text-white focus:outline-none ${FOCUS_RING}`}
                    >
                      <option value="saml" className="bg-[#0c0e13]">SAML 2.0</option>
                      <option value="oidc" className="bg-[#0c0e13]">OIDC</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      aria-label="IdP issuer or metadata URL"
                      value={newConnIssuer}
                      onChange={(e) => setNewConnIssuer(e.target.value)}
                      placeholder={newConnProto === 'saml' ? 'IdP Metadata URL (https://...)' : 'OIDC Issuer URL (https://...)'}
                      aria-invalid={connIssuerInvalid}
                      className={`rounded-lg border bg-black/45 px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING} ${
                        connIssuerInvalid ? 'border-rose-400/55' : 'border-white/[0.10] focus:border-sky-400/50'
                      }`}
                    />
                    <input
                      aria-label="SSO domains"
                      value={newConnDomains}
                      onChange={(e) => setNewConnDomains(e.target.value)}
                      placeholder="Domains (acme.com, corp.io)"
                      className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING}`}
                    />
                  </div>
                  {connIssuerInvalid && (
                    <div className="font-mono text-[9.5px] text-rose-300">
                      Enter a valid HTTPS URL (for example, https://idp.acme.com/metadata).
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'create_conn' || !newConnName.trim() || connIssuerInvalid}
                    className={`flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 ${FOCUS_RING}`}
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add SSO Connection</span>
                  </button>
                </form>

                {connections.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/[0.10] px-3.5 py-4 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    <span>
                      {liveMode === 'static_preview'
                        ? 'Connect to FAIRIES Server OS or local bridge to persist SAML/OIDC connections.'
                        : 'No SSO connections registered for this tenant yet.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNewConnName('Okta Production')
                        setNewConnProto('saml')
                        setNewConnIssuer('https://acme.okta.com/app/aitherium/sso/saml/metadata')
                        setNewConnDomains('acme.com')
                      }}
                      className={`shrink-0 rounded-md border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Prefill Okta Example
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {connections.map((c, idx) => (
                      <div
                        key={c.id || c.connection_id || `${c.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/35 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-white">{c.name}</span>
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-sky-300">
                              {c.protocol || c.connection_type || 'sso'}
                            </span>
                          </div>
                          <div className="truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                            {c.issuer || c.metadata_url || c.sso_url || 'Configured via Admin Portal'}
                            {c.domains && c.domains.length > 0 ? ` · ${c.domains.join(', ')}` : ''}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200">
                          {c.state || 'active'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Organization Domain Verification */}
              <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Globe className="h-3.5 w-3.5 text-sky-400" />
                    <span>Organization Domain Verification</span>
                  </h3>
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    DNS TXT <code className="rounded bg-white/[0.05] px-1 py-0.5 text-sky-200">_aither-verify</code>
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    if (newDomainInvalid) {
                      e.preventDefault()
                      return
                    }
                    void handleCreateDomain(e)
                  }}
                  className="mb-3 space-y-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      aria-label="Corporate domain name"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      placeholder="Add corporate domain (e.g. acme.com)"
                      aria-invalid={newDomainInvalid}
                      className={`flex-1 rounded-lg border bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING} ${
                        newDomainInvalid ? 'border-rose-400/55' : 'border-white/[0.10] focus:border-sky-400/50'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={liveMode === 'static_preview' || busyAction === 'create_domain' || !newDomain.trim() || newDomainInvalid}
                      className={`flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                  </div>
                  {newDomainInvalid && (
                    <div className="font-mono text-[9.5px] text-rose-300">
                      Enter a valid domain without protocol (for example, acme.com).
                    </div>
                  )}
                </form>

                {domains.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/[0.10] px-3.5 py-4 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    <span>
                      {liveMode === 'static_preview'
                        ? 'Domain verification requires a live FAIRIES Server OS or local bridge session.'
                        : 'No organization domains registered yet.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewDomain('acme.com')}
                      className={`shrink-0 rounded-md border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Use acme.com
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {domains.map((d, idx) => {
                      const isVerified = Boolean(d.verified || d.status === 'verified')
                      const txtHost = d.txt_host || `_aither-verify.${d.domain}`
                      const txtVal = d.txt_value || d.txt_record || d.verification_token || d.token || ''
                      const domKey = d.id || d.domain_id || `${d.domain}-${idx}`
                      return (
                        <div key={domKey} className="rounded-xl border border-white/[0.08] bg-black/35 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-white">{d.domain}</span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                                  isVerified
                                    ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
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
                                  className={`rounded-md border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] text-sky-200 hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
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
                                className={`shrink-0 text-slate-400 hover:text-white ${FOCUS_RING} rounded`}
                                title="Copy DNS TXT record"
                              >
                                {copiedId === `txt:${domKey}` ? (
                                  <Check className="h-3 w-3 text-emerald-300" />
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div>
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <Users className="h-3.5 w-3.5 text-sky-400" />
                  <span>
                    Directory Sync (SCIM 2.0) &amp; Local <code className="font-mono text-[12px] text-sky-200">awiam</code> Principal Store
                  </span>
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {syncedUsersCount !== null || syncedGroupsCount !== null
                    ? `FAIRIES Directory Snapshot: ${syncedUsersCount ?? 0} users · ${syncedGroupsCount ?? 0} groups · Local awiam principals: ${principals.length}`
                    : `Local offline-capable awiam principals: ${principals.length}`}
                </p>
              </div>
              <button
                type="button"
                disabled={liveMode === 'static_preview' || busyAction === 'iam_sync'}
                onClick={() => void handleIamSync()}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                style={{ backgroundColor: accentHex }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'iam_sync' ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleAddPrincipal(e)}
              className="grid gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4 sm:grid-cols-4"
            >
              <input
                aria-label="Principal display name"
                value={newPrincipalName}
                onChange={(e) => setNewPrincipalName(e.target.value)}
                placeholder="Principal / Display Name"
                className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING}`}
              />
              <input
                aria-label="Principal email"
                value={newPrincipalEmail}
                onChange={(e) => setNewPrincipalEmail(e.target.value)}
                placeholder="user@acme.com"
                className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING}`}
              />
              <input
                aria-label="Principal role"
                value={newPrincipalRole}
                onChange={(e) => setNewPrincipalRole(e.target.value)}
                placeholder="Role (admin / member / agent)"
                className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING}`}
              />
              <button
                type="submit"
                disabled={liveMode === 'static_preview' || busyAction === 'iam_add'}
                className={`flex items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 ${FOCUS_RING}`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Principal</span>
              </button>
            </form>

            <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)]">
              {principals.length === 0 ? (
                <div className="p-6 text-center text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {liveMode === 'static_preview'
                    ? 'No live awiam store connected in Static Preview.'
                    : 'No local awiam principals found. Click Sync Now or Add Principal above.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-[10.5px]">
                    <thead className="border-b border-white/[0.07] bg-black/40 text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                      <tr>
                        <th className="px-3.5 py-2">Principal</th>
                        <th className="px-3.5 py-2">Role / Groups</th>
                        <th className="px-3.5 py-2">Status</th>
                        <th className="px-3.5 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {principals.map((p, idx) => {
                        const pid = p.id || p.principal_id || p.email || p.name || `p-${idx}`
                        const revoked = p.status === 'revoked' || p.status === 'inactive' || p.active === false
                        return (
                          <tr key={pid} className="hover:bg-white/[0.02]">
                            <td className="px-3.5 py-2.5">
                              <div className="font-semibold text-white">{p.display_name || p.name || pid}</div>
                              <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{p.email || pid}</div>
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-300">
                              {p.role || (p.roles && p.roles.join(', ')) || 'member'}
                              {p.groups && p.groups.length > 0 ? ` · ${p.groups.join(', ')}` : ''}
                            </td>
                            <td className="px-3.5 py-2.5">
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
                            <td className="px-3.5 py-2.5 text-right">
                              {!revoked && (
                                <button
                                  type="button"
                                  disabled={busyAction === `iam_revoke:${pid}`}
                                  onClick={() => void handleRevokePrincipal(p)}
                                  className={`rounded-md border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[9.5px] text-rose-200 hover:bg-rose-500/20 disabled:opacity-40 ${FOCUS_RING}`}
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
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: RBAC & FGA (awbac + awpermit) */}
        {tab === 'rbac' && (
          <div className="space-y-4">
            {/* Interactive awbac explain tester */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                <Scale className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  Interactive <code className="font-mono text-[12px] text-sky-200">awbac explain</code> Policy Evaluator
                </span>
              </h3>
              <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                Evaluate fail-closed RBAC / FGA decisions locally or against FAIRIES Server OS.
              </p>

              <form onSubmit={(e) => void handleExplainRbac(e)} className="mt-3 grid gap-2 sm:grid-cols-4">
                <input
                  aria-label="RBAC subject"
                  value={rbacSubject}
                  onChange={(e) => setRbacSubject(e.target.value)}
                  placeholder="Subject (user:alice)"
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none ${FOCUS_RING}`}
                />
                <input
                  aria-label="RBAC action"
                  value={rbacAction}
                  onChange={(e) => setRbacAction(e.target.value)}
                  placeholder="Action (read / write / deploy)"
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none ${FOCUS_RING}`}
                />
                <input
                  aria-label="RBAC resource"
                  value={rbacResource}
                  onChange={(e) => setRbacResource(e.target.value)}
                  placeholder="Resource (secret:prod/key)"
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none ${FOCUS_RING}`}
                />
                <button
                  type="submit"
                  disabled={
                    liveMode === 'static_preview' ||
                    busyAction === 'rbac_explain' ||
                    !rbacSubject.trim() ||
                    !rbacAction.trim() ||
                    !rbacResource.trim()
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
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
                  <details className="dg-workos-details mt-2 rounded-lg border border-white/[0.08] bg-black/35">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1 text-[9.5px] text-slate-300">
                      <span>Details · Raw policy evaluation JSON</span>
                      <ChevronDown className="dg-workos-chevron h-3 w-3 transition-transform duration-150" />
                    </summary>
                    <pre className="max-h-40 overflow-auto border-t border-white/[0.06] p-2 text-[9.5px] text-slate-300">
                      {JSON.stringify(rbacResult, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </section>

            {/* FGA Warrants + Active awpermit Grants */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-white">FGA Relationship Warrants (ReBAC)</h3>
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{warrants.length} warrants</span>
                </div>
                <form onSubmit={(e) => void handleAddWarrant(e)} className="mb-3 grid grid-cols-2 gap-1.5">
                  <input
                    aria-label="Warrant resource type"
                    value={wResourceType}
                    onChange={(e) => setWResourceType(e.target.value)}
                    placeholder="resource_type (document)"
                    className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[10.5px] text-white focus:outline-none ${FOCUS_RING}`}
                  />
                  <input
                    aria-label="Warrant resource ID"
                    value={wResourceId}
                    onChange={(e) => setWResourceId(e.target.value)}
                    placeholder="resource_id (doc_123)"
                    className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[10.5px] text-white focus:outline-none ${FOCUS_RING}`}
                  />
                  <input
                    aria-label="Warrant relation"
                    value={wRelation}
                    onChange={(e) => setWRelation(e.target.value)}
                    placeholder="relation (owner / viewer)"
                    className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[10.5px] text-white focus:outline-none ${FOCUS_RING}`}
                  />
                  <input
                    aria-label="Warrant subject ID"
                    value={wSubjectId}
                    onChange={(e) => setWSubjectId(e.target.value)}
                    placeholder="subject_id (alice)"
                    className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[10.5px] text-white focus:outline-none ${FOCUS_RING}`}
                  />
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'fga_add' || !wResourceId.trim() || !wSubjectId.trim()}
                    className={`col-span-2 flex items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 ${FOCUS_RING}`}
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add FGA Warrant</span>
                  </button>
                </form>

                {warrants.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/[0.10] p-4 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    <span>No FGA relationship warrants loaded.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWResourceType('document')
                        setWResourceId('doc_q4_plan')
                        setWRelation('editor')
                        setWSubjectId('alice')
                      }}
                      className={`rounded-md border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Prefill Example
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5 font-mono text-[10.5px]">
                    {warrants.map((w, idx) => (
                      <div
                        key={w.id || w.warrant_id || idx}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/35 px-2.5 py-1.5"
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

              <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-white">
                    Active <code className="font-mono text-[12px] text-sky-200">awpermit</code> Capability Grants
                  </h3>
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{permits.length} active</span>
                </div>
                {permits.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.10] p-5 text-center text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    No active time-bound <code className="font-mono text-[10.5px] text-slate-300">awpermit</code> grants reported on this workstation.
                  </div>
                ) : (
                  <div className="space-y-1.5 font-mono text-[10.5px]">
                    {permits.map((g, idx) => (
                      <div
                        key={g.id || g.permit_id || idx}
                        className="rounded-lg border border-white/[0.07] bg-black/35 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{g.subject || 'workstation'}</span>
                          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[9.5px] text-emerald-200">
                            {g.status || 'active'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[var(--dg-muted,#7b8ba1)]">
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
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Lock className="h-3.5 w-3.5 text-violet-400" />
                    <span>AitherSecrets Scoped Vault Metadata</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Values are strictly redacted by policy — rotation &amp; scope metadata only.
                  </p>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[9.5px] text-emerald-200">
                  Zero-Secret-Leak UI
                </span>
              </div>

              {secrets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] p-5 text-center text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {liveMode === 'static_preview'
                    ? 'Vault metadata is unavailable in Static Preview.'
                    : 'No scoped secret metadata returned from AitherSecrets / local vault.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-[10.5px]">
                    <thead className="border-b border-white/[0.07] text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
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
                </div>
              )}
            </section>

            {/* awseal Ed25519 Verifier + awshare Sealed Bundles */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <FileCheck2 className="h-3.5 w-3.5 text-sky-400" />
                    <span>
                      <code className="font-mono text-[12px] text-sky-200">awseal</code> Ed25519 Verification
                    </span>
                  </h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                      trustStatus?.awseal?.verified || trustStatus?.policy_seal?.verified
                        ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                        : trustStatus?.awseal?.available || trustStatus?.awseal_available
                          ? 'border-sky-400/35 bg-sky-500/12 text-sky-200'
                          : 'border-white/10 bg-white/5 text-[var(--dg-muted,#7b8ba1)]'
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
                  <div className="mb-2 truncate font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    Org Key: <span className="text-slate-200">{trustStatus?.awseal?.key_id || trustStatus?.org_pubkey}</span>
                  </div>
                )}
                <form onSubmit={(e) => void handleVerifySeal(e)} className="flex items-center gap-1.5">
                  <input
                    aria-label="Artifact path for awseal verification"
                    value={sealPath}
                    onChange={(e) => setSealPath(e.target.value)}
                    placeholder="Directory or artifact path to verify..."
                    className={`flex-1 rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING}`}
                  />
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'verify_seal' || !sealPath.trim()}
                    className={`rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 ${FOCUS_RING}`}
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
                    <div className="flex items-center gap-1.5 font-semibold">
                      {sealVerifyResult.verified || sealVerifyResult.valid ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-300" />
                      )}
                      <span>
                        {sealVerifyResult.verified || sealVerifyResult.valid ? 'SIGNATURE VALID' : 'VERIFICATION FAILED'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] opacity-90">
                      {sealVerifyResult.detail || sealVerifyResult.output || sealVerifyResult.error}
                    </div>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Shield className="h-3.5 w-3.5 text-sky-400" />
                    <span>
                      <code className="font-mono text-[12px] text-sky-200">awshare</code> Sealed Bundle Snapshots
                    </span>
                  </h3>
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{bundles.length} snapshots</span>
                </div>
                {bundles.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.10] p-5 text-center text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    No <code className="font-mono text-[10.5px] text-slate-300">awshare</code> sealed bundles indexed on this workstation.
                  </div>
                ) : (
                  <div className="space-y-1.5 font-mono text-[10.5px]">
                    {bundles.map((b, idx) => (
                      <div
                        key={b.id || b.name || idx}
                        className="rounded-lg border border-white/[0.07] bg-black/35 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-white">{b.name || b.path || b.id}</span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] ${
                              b.signed === false
                                ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                                : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                            }`}
                          >
                            {b.signed === false ? 'unsigned' : 'sealed'}
                          </span>
                        </div>
                        {(b.digest || b.sha256) && (
                          <div className="truncate text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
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
                    <span className="text-[13px] font-semibold text-white">
                      <code className="font-mono text-[12px] text-sky-200">awdit</code> Hash-Chain Integrity
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        auditChainState === 'verified'
                          ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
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
                  <div className="text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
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
                  className={`rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 ${FOCUS_RING}`}
                >
                  Verify Chain
                </button>
                <button
                  type="button"
                  disabled={liveMode === 'static_preview' || busyAction === 'audit_append'}
                  onClick={() => void handleAppendAudit()}
                  className={`rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1.5 font-mono text-[10.5px] text-slate-200 hover:bg-white/[0.10] disabled:opacity-40 ${FOCUS_RING}`}
                >
                  Append Check Event
                </button>
              </div>
            </div>

            {/* SIEM Log Streams Status */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-white">SIEM Log Streams (OCSF / CEF)</h3>
                <button
                  type="button"
                  disabled={liveMode === 'static_preview'}
                  onClick={() => {
                    setPortalIntent('log_streams')
                    setTab('sso')
                    void handleGeneratePortalLink('log_streams')
                  }}
                  className={`font-mono text-[10.5px] text-sky-300 hover:text-sky-200 disabled:opacity-40 ${FOCUS_RING} rounded`}
                >
                  Configure via Admin Portal →
                </button>
              </div>
              {logStreams.length === 0 ? (
                <div className="text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  No active SIEM log streams configured (supports webhook, S3, Datadog, Splunk in OCSF/CEF).
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {logStreams.map((ls, idx) => (
                    <div
                      key={ls.id || ls.name || idx}
                      className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-black/35 px-3 py-2 font-mono text-[10.5px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">{ls.name || ls.destination || ls.type}</div>
                        <div className="truncate text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                          {(ls.format || 'ocsf').toUpperCase()} · {ls.endpoint || ls.destination || 'configured'}
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
                          ls.enabled === false
                            ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                            : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                        }`}
                      >
                        {ls.status || (ls.enabled === false ? 'paused' : 'active')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Searchable Audit Log Tail */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-white">Audit Log Tail ({filteredAudit.length})</h3>
                <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1">
                  <Search className="h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" />
                  <input
                    aria-label="Filter audit events"
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                    placeholder="Filter actor, action, target..."
                    className={`w-48 bg-transparent font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING} rounded`}
                  />
                  {auditQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setAuditQuery('')}
                      aria-label="Clear audit search"
                      className="text-[var(--dg-muted,#7b8ba1)] hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              {filteredAudit.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/[0.10] p-5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <span>
                    {liveMode === 'static_preview'
                      ? 'Audit log tail is empty in Static Preview.'
                      : auditQuery.trim()
                        ? `No awdit events matched "${auditQuery.trim()}".`
                        : 'No matching awdit events found.'}
                  </span>
                  {auditQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setAuditQuery('')}
                      className={`rounded-md border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-white hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Clear search
                    </button>
                  )}
                </div>
              ) : (
                <div className="max-h-72 space-y-1 overflow-y-auto font-mono text-[10.5px]">
                  {filteredAudit.map((ev, idx) => (
                    <div
                      key={ev.id || ev.seq || idx}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-black/40 px-2.5 py-1.5"
                    >
                      <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{ev.timestamp || ev.ts || `#${ev.seq ?? idx + 1}`}</span>
                      <span className="font-semibold text-sky-300">{ev.actor || ev.subject || 'system'}</span>
                      <span className="text-slate-200">{ev.action || ev.event || 'event'}</span>
                      {(ev.target || ev.resource) && (
                        <span className="text-[var(--dg-fg-dim,#94a3b8)]">→ {ev.target || ev.resource}</span>
                      )}
                      <span className="ml-auto rounded-full bg-emerald-500/12 px-2 py-0.5 text-[9.5px] text-emerald-200">
                        {ev.outcome || ev.status || 'ok'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: AUTHKIT (PASSKEYS, MFA, INVITES & SESSIONS) (P1-1) */}
        {tab === 'authkit' && (
          <div className="space-y-4" data-workos-tab-panel="authkit">
            {/* WebAuthn / Passkey Status Card */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Fingerprint className="h-3.5 w-3.5 text-sky-400" />
                    <span>AuthKit · WebAuthn / Passkeys &amp; Identity Posture</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    {liveMode === 'static_preview'
                      ? staticPreview.authKitNote
                      : authKitStatus?.webauthn?.detail ||
                        'Hardware-backed FIDO2/WebAuthn passkeys, role-scoped MFA enforcement, invites, and session revocation.'}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                    liveMode === 'static_preview'
                      ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                      : authKitStatus?.webauthn?.available ||
                          authKitStatus?.webauthn?.enabled ||
                          authKitStatus?.passkeys_enabled
                        ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-[var(--dg-muted,#7b8ba1)]'
                  }`}
                >
                  {liveMode === 'static_preview'
                    ? 'Static Preview'
                    : authKitStatus?.webauthn?.has_credentials || (authKitStatus?.webauthn?.passkeys_count ?? 0) > 0
                      ? 'Passkeys Enrolled'
                      : authKitStatus?.webauthn?.available ||
                          authKitStatus?.webauthn?.enabled ||
                          authKitStatus?.passkeys_enabled
                        ? 'WebAuthn Ready'
                        : 'WebAuthn Unavailable'}
                </span>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-4 font-mono">
                <div className="rounded-lg border border-white/[0.07] bg-black/35 p-2.5">
                  <div className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Passkeys</div>
                  <div className="mt-1 text-sm font-semibold text-white">
                    {liveMode === 'static_preview'
                      ? '—'
                      : authKitStatus?.webauthn?.passkeys_count ??
                        authKitStatus?.webauthn?.credentials_count ??
                        authKitStatus?.webauthn?.credentials?.length ??
                        authKitStatus?.passkeys_count ??
                        0}
                  </div>
                  <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                    {authKitStatus?.webauthn?.rp_id || (liveMode === 'static_preview' ? 'not probed' : 'FIDO2 / WebAuthn')}
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-black/35 p-2.5">
                  <div className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">MFA Enforced Roles</div>
                  <div className="mt-1 text-sm font-semibold text-emerald-300">
                    {liveMode === 'static_preview'
                      ? '—'
                      : `${mfaPolicies.filter((p) => p.required).length}/${mfaPolicies.length}`}
                  </div>
                  <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">admin / operator / member</div>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-black/35 p-2.5">
                  <div className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Active Sessions</div>
                  <div className="mt-1 text-sm font-semibold text-sky-300">
                    {liveMode === 'static_preview'
                      ? '—'
                      : authKitStatus?.sessions_count ?? authKitStatus?.active_sessions ?? activeSessionsCount}
                  </div>
                  <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">live revocation enabled</div>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-black/35 p-2.5">
                  <div className="text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">Org Invites</div>
                  <div className="mt-1 text-sm font-semibold text-violet-300">
                    {liveMode === 'static_preview'
                      ? '—'
                      : authKitStatus?.invites_count ?? authKitStatus?.pending_invites ?? pendingInvitesCount}
                  </div>
                  <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">tenant: {tenantId || 'default'}</div>
                </div>
              </div>
            </section>

            {/* Role 2FA / MFA Policy Toggles (admin, operator, member) */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                    <span>Role 2FA / MFA Enforcement Policies</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Toggle mandatory multi-factor authentication per organization role (admin, operator, member).
                  </p>
                </div>
                {liveMode === 'static_preview' && (
                  <span className="font-mono text-[9.5px] text-amber-300">Read-only in Static Preview</span>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                {mfaPolicies.map((pol) => {
                  const busy = busyAction === `mfa:${pol.role}`
                  const methods = pol.methods && pol.methods.length > 0 ? pol.methods : [...DEFAULT_MFA_METHODS]
                  return (
                    <div
                      key={pol.role}
                      className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-black/35 p-3 font-mono"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-white">
                          {pol.role}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${
                            liveMode === 'static_preview' || !mfaPoliciesLoaded
                              ? 'border-white/10 bg-white/5 text-[var(--dg-muted,#7b8ba1)]'
                              : pol.required
                                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                          }`}
                        >
                          {liveMode === 'static_preview'
                            ? 'Preview'
                            : pol.required
                              ? 'MFA Required'
                              : 'Optional'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 text-[9.5px] text-slate-400">
                        {methods.map((m) => (
                          <span
                            key={m}
                            className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-slate-300"
                          >
                            {m}
                          </span>
                        ))}
                        {typeof pol.grace_period_days === 'number' && pol.grace_period_days > 0 && (
                          <span className="ml-auto text-[var(--dg-muted,#7b8ba1)]">{pol.grace_period_days}d grace</span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={liveMode === 'static_preview' || busy}
                        onClick={() => void handleToggleMfaPolicy(pol)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition-colors disabled:opacity-40 ${FOCUS_RING} ${
                          pol.required
                            ? 'border-amber-400/35 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                            : 'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                        }`}
                      >
                        {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                        <span>{pol.required ? 'Switch to Optional' : 'Require 2FA / MFA'}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Organization Invites + Inline Send Invite Form */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <MailPlus className="h-3.5 w-3.5 text-violet-400" />
                  <span>Organization Invites</span>
                </h3>
                <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{authKitInvites.length} total</span>
              </div>

              <form
                onSubmit={(e) => {
                  if (inviteEmailInvalid) {
                    e.preventDefault()
                    return
                  }
                  void handleSendInvite(e)
                }}
                className="mb-3 space-y-1.5 rounded-xl border border-white/[0.07] bg-black/35 p-3"
              >
                <div className="grid gap-2 sm:grid-cols-4">
                  <input
                    aria-label="Invite email address"
                    type="email"
                    value={newInviteEmail}
                    onChange={(e) => setNewInviteEmail(e.target.value)}
                    placeholder="member@acme.com"
                    aria-invalid={inviteEmailInvalid}
                    className={`rounded-lg border bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none sm:col-span-2 ${FOCUS_RING} ${
                      inviteEmailInvalid ? 'border-rose-400/55' : 'border-white/[0.10] focus:border-violet-400/50'
                    }`}
                  />
                  <select
                    aria-label="Invite role"
                    value={newInviteRole}
                    onChange={(e) => setNewInviteRole(e.target.value)}
                    className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white focus:outline-none ${FOCUS_RING}`}
                  >
                    <option value="member" className="bg-[#0c0e13]">member</option>
                    <option value="operator" className="bg-[#0c0e13]">operator</option>
                    <option value="admin" className="bg-[#0c0e13]">admin</option>
                  </select>
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'authkit_invite' || !newInviteEmail.trim() || inviteEmailInvalid}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                    style={{ backgroundColor: accentHex }}
                  >
                    {busyAction === 'authkit_invite' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MailPlus className="h-3.5 w-3.5" />
                    )}
                    <span>Send Invite</span>
                  </button>
                </div>
                {inviteEmailInvalid && (
                  <div className="font-mono text-[9.5px] text-rose-300">
                    Enter a valid email address (for example, member@acme.com).
                  </div>
                )}
              </form>

              {authKitInvites.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] p-5 text-center text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {liveMode === 'static_preview'
                    ? 'Organization invites are unavailable in Static Preview.'
                    : 'No organization invites issued for this tenant yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/[0.07]">
                  <table className="w-full text-left font-mono text-[10.5px]">
                    <thead className="border-b border-white/[0.07] bg-black/40 text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                      <tr>
                        <th className="px-3 py-2">Email</th>
                        <th className="px-3 py-2">Role</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Expires</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {authKitInvites.map((inv, idx) => {
                        const iid = inv.id || inv.invite_id || `${inv.email}-${idx}`
                        const st = String(inv.status || 'pending').toLowerCase()
                        const canRevoke = st === 'pending' && Boolean(inv.id || inv.invite_id)
                        return (
                          <tr key={iid} className="hover:bg-white/[0.02]">
                            <td className="px-3 py-2">
                              <div className="font-semibold text-white">{inv.email}</div>
                              {inv.note && <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{inv.note}</div>}
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              {inv.role || (inv.roles && inv.roles.join(', ')) || 'member'}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
                                  st === 'accepted'
                                    ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                    : st === 'revoked' || st === 'expired'
                                      ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                                      : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                                }`}
                              >
                                {inv.status || 'pending'}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-400">{inv.expires_at || inv.created_at || '—'}</td>
                            <td className="px-3 py-2 text-right">
                              {canRevoke && (
                                <button
                                  type="button"
                                  disabled={busyAction === `revoke_invite:${inv.id || inv.invite_id}`}
                                  onClick={() => void handleRevokeInvite(inv)}
                                  className={`rounded-md border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[9.5px] text-rose-200 hover:bg-rose-500/20 disabled:opacity-40 ${FOCUS_RING}`}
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
                </div>
              )}
            </section>

            {/* Active Sessions Table + Per-Session Revoke Button */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <LogOut className="h-3.5 w-3.5 text-sky-400" />
                  <span>Active Sessions</span>
                </h3>
                <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                  {activeSessionsCount} active · {authKitSessions.length} listed
                </span>
              </div>

              {authKitSessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] p-5 text-center text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {liveMode === 'static_preview'
                    ? 'Active sessions are unavailable in Static Preview.'
                    : 'No active AuthKit sessions reported for this tenant.'}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/[0.07]">
                  <table className="w-full text-left font-mono text-[10.5px]">
                    <thead className="border-b border-white/[0.07] bg-black/40 text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                      <tr>
                        <th className="px-3 py-2">Subject / Session</th>
                        <th className="px-3 py-2">Source / Context</th>
                        <th className="px-3 py-2">Last Active / Expires</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {authKitSessions.map((s, idx) => {
                        const sid = s.session_id || s.id || `sess-${idx}`
                        const isRevoked =
                          Boolean(s.revoked) ||
                          s.active === false ||
                          String(s.status || 'active').toLowerCase() === 'revoked'
                        return (
                          <tr key={sid} className="hover:bg-white/[0.02]">
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1.5 font-semibold text-white">
                                <span>{s.subject || s.email || s.actor || s.user_id || sid}</span>
                                {s.is_current && (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-200">
                                    current
                                  </span>
                                )}
                              </div>
                              <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{sid}</div>
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              <div>{s.device || s.source || s.auth_method || 'workstation'}</div>
                              {(s.ip_address || s.ip) && (
                                <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{s.ip_address || s.ip}</div>
                              )}
                            </td>
                            <td className="px-3 py-2 text-slate-400">
                              <div>{s.last_active || s.last_seen_at || s.created_at || '—'}</div>
                              {s.expires_at && <div className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">exp {s.expires_at}</div>}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
                                  isRevoked
                                    ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                                    : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                }`}
                              >
                                {isRevoked ? 'revoked' : s.status || 'active'}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right">
                              {!isRevoked && (
                                <button
                                  type="button"
                                  disabled={liveMode === 'static_preview' || busyAction === `revoke_session:${sid}`}
                                  onClick={() => void handleRevokeSession(s)}
                                  className={`inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[9.5px] text-rose-200 hover:bg-rose-500/20 disabled:opacity-40 ${FOCUS_RING}`}
                                >
                                  {busyAction === `revoke_session:${sid}` ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <LogOut className="h-3 w-3" />
                                  )}
                                  <span>Revoke</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 7: RADAR (BOT, BRUTE-FORCE & EGRESS DEFENSE) (P1-2) */}
        {tab === 'radar' && (
          <div className="space-y-4" data-workos-tab-panel="radar">
            {/* Radar Policy Controls + Local awwall Egress Status Pill */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Radar className="h-3.5 w-3.5 text-sky-400" />
                    <span>Radar Bot, Brute-Force &amp; Egress Defense Policy</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    {liveMode === 'static_preview'
                      ? staticPreview.radarNote
                      : `Active policy for tenant "${tenantId || 'default'}"${radarSource ? ` · via ${radarSource}` : ''}.`}
                  </p>
                </div>

                {/* Local awwall Egress Status Pill */}
                <span
                  data-workos-awwall-pill="true"
                  title={
                    awwallStatus?.detail ||
                    awwallStatus?.path ||
                    'Local awwall egress firewall status'
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    liveMode === 'static_preview'
                      ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                      : awwallStatus?.active || awwallStatus?.systemd_active || awwallStatus?.hosts_sinkhole_active
                        ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                        : awwallAvailable
                          ? 'border-sky-400/35 bg-sky-500/12 text-sky-200'
                          : 'border-white/10 bg-white/5 text-[var(--dg-muted,#7b8ba1)]'
                  }`}
                >
                  <Shield className="h-3 w-3" />
                  <span>
                    {liveMode === 'static_preview'
                      ? 'awwall: Static Preview'
                      : awwallStatus?.active || awwallStatus?.systemd_active || awwallStatus?.hosts_sinkhole_active
                        ? `awwall Egress: Active${awwallStatus?.default_action ? ` (${awwallStatus.default_action})` : ''}`
                        : awwallAvailable
                          ? 'awwall Egress: Ready'
                          : 'awwall Egress: Not Installed'}
                  </span>
                </span>
              </div>

              {liveMode !== 'static_preview' && awwallStatus && (awwallStatus.allow_rules !== undefined || awwallStatus.deny_rules !== undefined) && (
                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                  <span>allow rules: <strong className="text-emerald-300">{awwallStatus.allow_rules ?? 0}</strong></span>
                  <span>·</span>
                  <span>deny rules: <strong className="text-rose-300">{awwallStatus.deny_rules ?? 0}</strong></span>
                  {awwallStatus.hosts_sinkhole_active !== undefined && (
                    <>
                      <span>·</span>
                      <span>hosts sinkhole: <strong className="text-slate-200">{awwallStatus.hosts_sinkhole_active ? 'on' : 'off'}</strong></span>
                    </>
                  )}
                  {awwallStatus.systemd_active !== undefined && (
                    <>
                      <span>·</span>
                      <span>daemon: <strong className="text-slate-200">{awwallStatus.systemd_active ? 'running' : 'stopped'}</strong></span>
                    </>
                  )}
                </div>
              )}

              <form onSubmit={(e) => void handleSaveRadarPolicy(e)} className="mt-3 space-y-3">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="rounded-xl border border-white/[0.08] bg-black/35 p-3 font-mono">
                    <div className="text-[10px] uppercase text-[var(--dg-muted,#7b8ba1)]">Brute-Force Max Attempts</div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        disabled={liveMode === 'static_preview'}
                        value={radarMaxAttempts}
                        onChange={(e) => setRadarMaxAttempts(Number(e.target.value))}
                        className={`w-24 rounded-lg border border-white/[0.12] bg-black/55 px-2.5 py-1 text-xs font-semibold text-white focus:border-sky-400/50 focus:outline-none disabled:opacity-50 ${FOCUS_RING}`}
                      />
                      <span className="text-[10px] text-[var(--dg-muted,#7b8ba1)]">failed auth attempts before lockout</span>
                    </div>
                  </label>

                  <label className="rounded-xl border border-white/[0.08] bg-black/35 p-3 font-mono">
                    <div className="text-[10px] uppercase text-[var(--dg-muted,#7b8ba1)]">Brute-Force Window (seconds)</div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="number"
                        min={30}
                        max={86400}
                        disabled={liveMode === 'static_preview'}
                        value={radarWindowS}
                        onChange={(e) => setRadarWindowS(Number(e.target.value))}
                        className={`w-28 rounded-lg border border-white/[0.12] bg-black/55 px-2.5 py-1 text-xs font-semibold text-white focus:border-sky-400/50 focus:outline-none disabled:opacity-50 ${FOCUS_RING}`}
                      />
                      <span className="text-[10px] text-[var(--dg-muted,#7b8ba1)]">sliding rate-limit window</span>
                    </div>
                  </label>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3 font-mono">
                  {(
                    [
                      {
                        id: 'impossible_travel_enabled',
                        label: 'Impossible Travel',
                        hint: 'Flag logins from impossible geo-velocity hops',
                        checked: radarImpossibleTravel,
                        toggle: () => setRadarImpossibleTravel((v) => !v),
                      },
                      {
                        id: 'bot_protection_enabled',
                        label: 'Bot Protection',
                        hint: 'Block automated credential-stuffing & headless bots',
                        checked: radarBotProtection,
                        toggle: () => setRadarBotProtection((v) => !v),
                      },
                      {
                        id: 'block_disposable_email',
                        label: 'Block Disposable Email',
                        hint: 'Reject throwaway burner email domains on signup/invite',
                        checked: radarBlockDisposable,
                        toggle: () => setRadarBlockDisposable((v) => !v),
                      },
                    ] as const
                  ).map((ctrl) => (
                    <button
                      key={ctrl.id}
                      type="button"
                      disabled={liveMode === 'static_preview'}
                      onClick={ctrl.toggle}
                      aria-pressed={ctrl.checked}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors disabled:opacity-45 ${FOCUS_RING} ${
                        ctrl.checked
                          ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                          : 'border-white/[0.08] bg-black/35 text-slate-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-white">{ctrl.label}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                            ctrl.checked
                              ? 'bg-emerald-400/20 text-emerald-200'
                              : 'bg-white/[0.07] text-[var(--dg-muted,#7b8ba1)]'
                          }`}
                        >
                          {ctrl.checked ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <span className="text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">{ctrl.hint}</span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                    {liveMode === 'static_preview'
                      ? 'Policy editing requires a live local bridge or FAIRIES Server OS connection.'
                      : radarPolicyLoaded
                        ? 'Live Radar policy synchronized.'
                        : 'Defaults loaded — save to persist policy.'}
                  </span>
                  <button
                    type="submit"
                    disabled={liveMode === 'static_preview' || busyAction === 'radar_policy'}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                    style={{ backgroundColor: accentHex }}
                  >
                    {busyAction === 'radar_policy' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Save Radar Policy</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Blocklist Manager (ip, domain, email, user_agent) */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <ShieldBan className="h-3.5 w-3.5 text-rose-400" />
                  <span>Radar Blocklist Manager</span>
                </h3>
                <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">{radarBlocklist.length} active rules</span>
              </div>

              <form
                onSubmit={(e) => void handleAddBlocklist(e)}
                className="mb-3 grid gap-2 rounded-xl border border-white/[0.07] bg-black/35 p-3 sm:grid-cols-12"
              >
                <select
                  aria-label="Blocklist entry type"
                  value={newBlockType}
                  onChange={(e) => setNewBlockType(e.target.value as WorkOsRadarBlocklistType)}
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2 py-1.5 font-mono text-[11px] text-white focus:outline-none sm:col-span-2 ${FOCUS_RING}`}
                >
                  {BLOCKLIST_TYPES.map((bt) => (
                    <option key={bt.id} value={bt.id} className="bg-[#0c0e13]">
                      {bt.label}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Blocklist value"
                  value={newBlockValue}
                  onChange={(e) => setNewBlockValue(e.target.value)}
                  placeholder={selectedBlocklistMeta.placeholder}
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:border-rose-400/50 focus:outline-none sm:col-span-4 ${FOCUS_RING}`}
                />
                <input
                  aria-label="Blocklist reason"
                  value={newBlockReason}
                  onChange={(e) => setNewBlockReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className={`rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none sm:col-span-4 ${FOCUS_RING}`}
                />
                <button
                  type="submit"
                  disabled={liveMode === 'static_preview' || busyAction === 'radar_block_add' || !newBlockValue.trim()}
                  className={`flex items-center justify-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 sm:col-span-2 ${FOCUS_RING}`}
                >
                  {busyAction === 'radar_block_add' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                  <span>Add Block</span>
                </button>
              </form>

              {radarBlocklist.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.10] p-5 text-center text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {liveMode === 'static_preview'
                    ? 'Radar blocklist is unavailable in Static Preview.'
                    : 'No blocked IPs, domains, emails, or user agents configured yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/[0.07]">
                  <table className="w-full text-left font-mono text-[10.5px]">
                    <thead className="border-b border-white/[0.07] bg-black/40 text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                      <tr>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Value</th>
                        <th className="px-3 py-2">Reason</th>
                        <th className="px-3 py-2">Added</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {radarBlocklist.map((entry, idx) => {
                        const etype = entry.entry_type || entry.type || 'ip'
                        const ekey = entry.id || entry.entry_id || `${etype}:${entry.value}:${idx}`
                        return (
                          <tr key={ekey} className="hover:bg-white/[0.02]">
                            <td className="px-3 py-2">
                              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9.5px] uppercase text-rose-200">
                                {etype}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-semibold text-white">{entry.value}</td>
                            <td className="px-3 py-2 text-slate-400">{entry.reason || '—'}</td>
                            <td className="px-3 py-2 text-[var(--dg-muted,#7b8ba1)]">{entry.created_at || '—'}</td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                disabled={
                                  liveMode === 'static_preview' ||
                                  busyAction === `radar_block_rm:${entry.id || entry.entry_id || `${etype}:${entry.value}`}`
                                }
                                onClick={() => void handleRemoveBlocklist(entry)}
                                className={`inline-flex items-center gap-1 rounded-md border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[9.5px] text-slate-200 hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-40 ${FOCUS_RING}`}
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Remove</span>
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Radar Security Events Feed */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                  <span>Recent Radar Security Events ({filteredRadarEvents.length})</span>
                </h3>
                <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-black/45 px-2.5 py-1">
                  <Search className="h-3.5 w-3.5 text-[var(--dg-muted,#7b8ba1)]" />
                  <input
                    aria-label="Filter Radar security events"
                    value={radarEventQuery}
                    onChange={(e) => setRadarEventQuery(e.target.value)}
                    placeholder="Filter IP, event, verdict..."
                    className={`w-48 bg-transparent font-mono text-[10.5px] text-white placeholder:text-[var(--dg-muted,#7b8ba1)] focus:outline-none ${FOCUS_RING} rounded`}
                  />
                  {radarEventQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setRadarEventQuery('')}
                      aria-label="Clear Radar event search"
                      className="text-[var(--dg-muted,#7b8ba1)] hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {filteredRadarEvents.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/[0.10] p-5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <span>
                    {liveMode === 'static_preview'
                      ? 'Radar security events feed is empty in Static Preview.'
                      : radarEventQuery.trim()
                        ? `No Radar events matched "${radarEventQuery.trim()}".`
                        : 'No Radar security events recorded for this tenant.'}
                  </span>
                  {radarEventQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setRadarEventQuery('')}
                      className={`rounded-md border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-white hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Clear search
                    </button>
                  )}
                </div>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto font-mono text-[10.5px]">
                  {filteredRadarEvents.map((ev, idx) => {
                    const verdict = String(ev.verdict || ev.action || ev.severity || 'flagged').toLowerCase()
                    const isBlock = verdict === 'block' || verdict === 'blocked' || verdict === 'deny' || verdict === 'high' || verdict === 'critical'
                    const isWarn = verdict === 'challenge' || verdict === 'challenged' || verdict === 'flagged' || verdict === 'medium'
                    return (
                      <div
                        key={ev.id || ev.event_id || idx}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-black/40 px-2.5 py-2"
                      >
                        <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                          {ev.created_at || ev.timestamp || ev.ts || `#${idx + 1}`}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase ${
                            isBlock
                              ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                              : isWarn
                                ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                                : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                          }`}
                        >
                          {verdict}
                        </span>
                        <span className="font-semibold text-sky-300">
                          {ev.event_type || ev.category || ev.type || 'security_event'}
                        </span>
                        {(ev.ip_address || ev.ip) && (
                          <span className="text-slate-300">{ev.ip_address || ev.ip}</span>
                        )}
                        {(ev.email || ev.actor || ev.domain) && (
                          <span className="text-[var(--dg-muted,#7b8ba1)]">· {ev.email || ev.actor || ev.domain}</span>
                        )}
                        {typeof ev.risk_score === 'number' && (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] text-amber-200">
                            risk {ev.risk_score}
                          </span>
                        )}
                        {(ev.reason || ev.detail) && (
                          <span className="ml-auto truncate text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                            {ev.reason || ev.detail}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'suite' && (
          <div className="-mx-5 -my-5 h-[calc(100%+2.5rem)]">
            <OccupySaasSuiteWindow
              embedded
              initialTab="suite"
              accentHex={accentHex}
              onOpenWindow={onOpenWindow}
              onGenerateFromText={onGenerateFromText}
            />
          </div>
        )}

        {tab === 'deploy' && (
          <div className="-mx-5 -my-5 h-[calc(100%+2.5rem)]">
            <OccupySaasSuiteWindow
              embedded
              initialTab="deploy"
              accentHex={accentHex}
              onOpenWindow={onOpenWindow}
              onGenerateFromText={onGenerateFromText}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default EnterpriseWorkOsWindow
