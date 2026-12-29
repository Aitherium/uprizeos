'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   OCCUPYSAAS BUSINESS SUITE & MULTI-ENGINE DEPLOY STUDIO — UprizeOS WorkOS

   Integrates all 6 clean-room Apache-2.0 OccupySaaS enterprise apps directly
   into UprizeOS ("WorkOS") backed by real Aitherium deployment & identity
   infrastructure:
     • ZeroAuthy   (Auth0 / Okta OIDC, SAML, Passkeys, MFA — :8443)
     • SalesCompel (Salesforce CRM — :8080)
     • Gidora      (Jira Cloud Issues & Sprints — :8084)
     • SignXLine   (DocuSign eSignature REST v2.1 + SHA-256/awdit seals — :8444)
     • Sophidora   (Confluence Team Wiki + revisions — :8086)
     • Servidora   (ServiceNow Table API IT Service Desk — :8088)
   Deployed cleanly right from UprizeOS via `awrun`, `AitherComet`,
   `AitherZero` (`3069_Deploy-OccupySaaSSuite.ps1`), or local Podman Quadlets.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileSignature,
  GitBranch,
  Layers,
  Link2,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Server,
  Shield,
  Sparkles,
  Square,
  Terminal,
  Ticket,
  Wrench,
} from 'lucide-react'
import {
  controlOccupySaasApp,
  createGidoraIssue,
  createServidoraIncident,
  createSignXLineEnvelope,
  createSignXLineFromDeal,
  createSophidoraPage,
  deployOccupySaasSuite,
  escalateServidoraToGidora,
  getOccupySaasStatus,
  isPlatformBridgeAvailable,
  listDeals,
  listGidoraIssues,
  listOccupySaasDeployJobs,
  listServidoraIncidents,
  listSignXLineEnvelopes,
  listSophidoraPages,
  seedOccupySaasDemo,
  syncOccupySaasToNexus,
  updateGidoraIssue,
  updateServidoraIncident,
  updateSignXLineEnvelope,
  updateSophidoraPage,
  wireOccupySaasIntegrations,
  type Deal,
  type GidoraIssue,
  type OccupySaasAppId,
  type OccupySaasAppStatus,
  type OccupySaasDeployEngine,
  type OccupySaasDeployResult,
  type OccupySaasDeployRun,
  type OccupySaasStatusResponse,
  type ServidoraIncident,
  type SignXLineEnvelope,
  type SophidoraPage,
} from './platform-bridge'
import { getOccupySaasStaticPreview } from './static-client-fallback'

export type OccupySaasTab = 'suite' | 'deploy' | 'gidora' | 'signxline' | 'sophidora' | 'servidora'

export interface OccupySaasSuiteWindowProps {
  accentHex?: string
  initialTab?: OccupySaasTab
  embedded?: boolean
  onOpenWindow?: (id: 'zeroauthy' | 'salescompel' | 'workos' | 'browser') => void
  onGenerateFromText?: (prompt: string) => void
}

const ALL_APPS: readonly OccupySaasAppId[] = [
  'zeroauthy',
  'salescompel',
  'gidora',
  'signxline',
  'sophidora',
  'servidora',
]

export function OccupySaasSuiteWindow({
  accentHex = '#10B981',
  initialTab = 'suite',
  embedded = false,
  onOpenWindow,
}: OccupySaasSuiteWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const preview = useMemo(() => getOccupySaasStaticPreview(), [])

  const [tab, setTab] = useState<OccupySaasTab>(initialTab)
  const [org, setOrg] = useState('acme')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)

  const [status, setStatus] = useState<OccupySaasStatusResponse | null>(null)
  const [statusOffline, setStatusOffline] = useState(!bridgeAvailable)

  // Deploy Studio state
  const [bundle, setBundle] = useState<string>('full-suite')
  const [selectedApps, setSelectedApps] = useState<OccupySaasAppId[]>([...ALL_APPS])
  const [engine, setEngine] = useState<OccupySaasDeployEngine>('auto')
  const [enableOidc, setEnableOidc] = useState(true)
  const [enableStrataS3, setEnableStrataS3] = useState(true)
  const [enableAitherMail, setEnableAitherMail] = useState(true)
  const [enableCrossLinks, setEnableCrossLinks] = useState(true)
  const [startServices, setStartServices] = useState(false)
  const [lastDeploy, setLastDeploy] = useState<OccupySaasDeployResult | null>(null)
  const [deployRuns, setDeployRuns] = useState<OccupySaasDeployRun[]>([])
  const [awrunQueued, setAwrunQueued] = useState<number>(0)

  // Gidora state
  const [issues, setIssues] = useState<GidoraIssue[]>([])
  const [newIssueProj, setNewIssueProj] = useState('WORKOS')
  const [newIssueTitle, setNewIssueTitle] = useState('')
  const [newIssuePrio, setNewIssuePrio] = useState<GidoraIssue['priority']>('medium')

  // SignXLine state
  const [envelopes, setEnvelopes] = useState<SignXLineEnvelope[]>([])
  const [deals, setDeals] = useState<Deal[]>([])
  const [newEnvTitle, setNewEnvTitle] = useState('')
  const [newEnvName, setNewEnvName] = useState('')
  const [newEnvEmail, setNewEnvEmail] = useState('')
  const [selectedDealId, setSelectedDealId] = useState('')

  // Sophidora state
  const [pages, setPages] = useState<SophidoraPage[]>([])
  const [newPageSpace, setNewPageSpace] = useState('ENG')
  const [newPageTitle, setNewPageTitle] = useState('')
  const [newPageBody, setNewPageBody] = useState('')
  const [editingPageId, setEditingPageId] = useState<string | null>(null)

  // Servidora state
  const [incidents, setIncidents] = useState<ServidoraIncident[]>([])
  const [newIncDesc, setNewIncDesc] = useState('')
  const [newIncPrio, setNewIncPrio] = useState<ServidoraIncident['priority']>('P2')
  const [newIncCat, setNewIncCat] = useState('infrastructure')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const refreshAll = useCallback(async () => {
    if (!bridgeAvailable) {
      setStatusOffline(true)
      return
    }
    setLoading(true)
    try {
      const [stRes, jobsRes, gRes, sRes, wRes, vRes, dRes] = await Promise.all([
        getOccupySaasStatus(org),
        listOccupySaasDeployJobs(15),
        listGidoraIssues(),
        listSignXLineEnvelopes(),
        listSophidoraPages(),
        listServidoraIncidents(),
        listDeals(),
      ])
      if (stRes.ok && stRes.data) {
        setStatus(stRes.data)
        setStatusOffline(false)
      } else {
        setStatusOffline(true)
      }
      if (jobsRes.ok && jobsRes.data) {
        setDeployRuns(jobsRes.data.runs || [])
        setAwrunQueued(jobsRes.data.awrun_queue?.queued ?? 0)
      }
      if (gRes.ok && gRes.data?.issues) setIssues(gRes.data.issues)
      if (sRes.ok && sRes.data?.envelopes) setEnvelopes(sRes.data.envelopes)
      if (wRes.ok && wRes.data?.pages) setPages(wRes.data.pages)
      if (vRes.ok && vRes.data?.incidents) setIncidents(vRes.data.incidents)
      if (dRes.ok && dRes.data?.deals) setDeals(dRes.data.deals)
    } finally {
      setLoading(false)
    }
  }, [bridgeAvailable, org])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  const apps: OccupySaasAppStatus[] = useMemo(() => {
    if (status?.apps && status.apps.length > 0) return status.apps
    return preview.apps.map((p) => ({
      id: p.id,
      name: p.name,
      replaces: p.replaces,
      category: p.category,
      license: 'Apache-2.0',
      repo: p.repo,
      image: `ghcr.io/occupysaas/${p.id}:latest`,
      release: 'preview',
      accent: p.accent,
      summary: p.summary,
      integrations: [],
      url: `${p.port === 8443 || p.port === 8444 ? 'https' : 'http'}://127.0.0.1:${p.port}`,
      default_url: `${p.port === 8443 || p.port === 8444 ? 'https' : 'http'}://127.0.0.1:${p.port}`,
      host_port: p.port,
      unit_name: `aither-${p.id}.service`,
      unit_state: 'preview',
      quadlet_staged: false,
      env_staged: false,
      reachable: false,
      healthy: false,
      mode: 'static_preview',
    }))
  }, [preview.apps, status])

  const bundles = status?.bundles || preview.bundles

  const selectBundle = (bundleId: string) => {
    setBundle(bundleId)
    const found = bundles.find((b) => b.id === bundleId)
    if (found) setSelectedApps(found.apps as OccupySaasAppId[])
  }

  const toggleApp = (appId: OccupySaasAppId) => {
    setBundle('custom')
    setSelectedApps((prev) =>
      prev.includes(appId) ? (prev.length > 1 ? prev.filter((x) => x !== appId) : prev) : [...prev, appId],
    )
  }

  const runSeedDemo = async () => {
    setBusy('seed')
    const r = await seedOccupySaasDemo(org)
    setBusy(null)
    if (r.ok && r.data?.ok) {
      setBanner({ kind: 'ok', text: `Seeded WorkOS demo records for '${org}' across Gidora, SignXLine, Sophidora & Servidora.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not seed demo data (loopback bridge offline).' })
    }
  }

  const runWireIntegrations = async () => {
    setBusy('wire')
    const r = await wireOccupySaasIntegrations({
      org,
      enable_oidc: enableOidc,
      enable_strata_s3: enableStrataS3,
      enable_aithermail: enableAitherMail,
      enable_cross_links: enableCrossLinks,
      dry_run: false,
    })
    setBusy(null)
    if (r.ok && r.data?.ok) {
      setBanner({ kind: 'ok', text: `Business integrations wired for '${org}' and recorded to awdit.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Failed to persist integration wiring.' })
    }
  }

  const runDeploy = async (dryRun: boolean) => {
    setBusy(dryRun ? 'plan' : 'deploy')
    const r = await deployOccupySaasSuite({
      org,
      bundle,
      apps: selectedApps,
      engine,
      integrations: {
        enable_oidc: enableOidc,
        enable_strata_s3: enableStrataS3,
        enable_aithermail: enableAitherMail,
        enable_cross_links: enableCrossLinks,
      },
      start_services: !dryRun && startServices,
      dry_run: dryRun,
    })
    setBusy(null)
    if (r.data) {
      setLastDeploy(r.data)
      setBanner({
        kind: r.data.ok ? 'ok' : 'err',
        text: r.data.summary || r.data.error || (dryRun ? 'Deployment dry-run ready.' : 'Deployment finished.'),
      })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Deployment bridge offline (requires local UprizeOS workstation).' })
    }
  }

  const runAppControl = async (appId: OccupySaasAppId, action: 'start' | 'stop' | 'restart') => {
    setBusy(`ctrl:${appId}`)
    const r = await controlOccupySaasApp(appId, action)
    setBusy(null)
    if (r.ok && r.data?.ok) {
      setBanner({ kind: 'ok', text: `${appId}: ${action} -> ${r.data.state || 'ok'}` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.data?.stderr || r.error || `Failed to ${action} ${appId}` })
    }
  }

  const handleCreateIssue = async () => {
    if (!newIssueTitle.trim()) return
    setBusy('gidora:create')
    const r = await createGidoraIssue({
      project: newIssueProj || 'WORKOS',
      title: newIssueTitle.trim(),
      priority: newIssuePrio,
      issue_type: 'task',
      status: 'todo',
    })
    setBusy(null)
    if (r.ok && r.data?.issue) {
      setNewIssueTitle('')
      setBanner({ kind: 'ok', text: `Created Gidora issue ${r.data.issue.issue_key}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Failed to create issue.' })
    }
  }

  const handleTransitionIssue = async (issue: GidoraIssue, nextStatus: GidoraIssue['status']) => {
    setBusy(`gid:${issue.id}`)
    const r = await updateGidoraIssue(issue.id, { status: nextStatus })
    setBusy(null)
    if (r.ok) await refreshAll()
  }

  const handleCreateEnvelope = async () => {
    if (!newEnvTitle.trim()) return
    setBusy('signx:create')
    const r = await createSignXLineEnvelope({
      title: newEnvTitle.trim(),
      recipient_name: newEnvName.trim(),
      recipient_email: newEnvEmail.trim(),
      status: 'sent',
    })
    setBusy(null)
    if (r.ok && r.data?.envelope) {
      setNewEnvTitle('')
      setNewEnvName('')
      setNewEnvEmail('')
      setBanner({ kind: 'ok', text: `Sent SignXLine envelope ${r.data.envelope.id} (logged to awdit).` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Failed to create envelope.' })
    }
  }

  const handleEnvelopeFromDeal = async () => {
    if (!selectedDealId) return
    setBusy('signx:deal')
    const r = await createSignXLineFromDeal({
      deal_id: selectedDealId,
      recipient_email: newEnvEmail.trim() || undefined,
    })
    setBusy(null)
    if (r.ok && r.data?.envelope) {
      setBanner({ kind: 'ok', text: `Created SignXLine MSA envelope from SalesCompel deal (${r.data.envelope.id}).` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not draft contract from deal.' })
    }
  }

  const handleSignEnvelope = async (env: SignXLineEnvelope) => {
    setBusy(`sign:${env.id}`)
    const r = await updateSignXLineEnvelope(env.id, { status: 'signed' })
    setBusy(null)
    if (r.ok && r.data?.envelope) {
      setBanner({
        kind: 'ok',
        text: `Signed & cryptographically sealed (${(r.data.envelope.seal_sha256 || '').slice(0, 16)}…) in awdit.`,
      })
      await refreshAll()
    }
  }

  const handleSavePage = async () => {
    if (!newPageTitle.trim()) return
    setBusy('soph:save')
    const r = editingPageId
      ? await updateSophidoraPage(editingPageId, { title: newPageTitle.trim(), body_markdown: newPageBody })
      : await createSophidoraPage({ space_key: newPageSpace || 'ENG', title: newPageTitle.trim(), body_markdown: newPageBody })
    setBusy(null)
    if (r.ok && r.data?.page) {
      setEditingPageId(null)
      setNewPageTitle('')
      setNewPageBody('')
      setBanner({ kind: 'ok', text: `Saved Sophidora page "${r.data.page.title}" (v${r.data.page.version}).` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Failed to save wiki page.' })
    }
  }

  const handleCreateIncident = async () => {
    if (!newIncDesc.trim()) return
    setBusy('serv:create')
    const r = await createServidoraIncident({
      short_description: newIncDesc.trim(),
      priority: newIncPrio,
      category: newIncCat,
    })
    setBusy(null)
    if (r.ok && r.data?.incident) {
      setNewIncDesc('')
      setBanner({ kind: 'ok', text: `Filed Servidora incident ${r.data.incident.number}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Failed to create incident.' })
    }
  }

  const handleEscalateIncident = async (inc: ServidoraIncident) => {
    setBusy(`esc:${inc.id}`)
    const r = await escalateServidoraToGidora(inc.id, 'ITSM')
    setBusy(null)
    if (r.ok && r.data?.issue) {
      setBanner({ kind: 'ok', text: `Escalated ${inc.number} -> Gidora issue ${r.data.issue.issue_key}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Escalation failed.' })
    }
  }

  const handleSyncNexus = async (app: 'gidora' | 'signxline' | 'sophidora' | 'servidora', id: string) => {
    setBusy(`nex:${id}`)
    const r = await syncOccupySaasToNexus(app, id)
    setBusy(null)
    if (r.ok && r.data?.ok) {
      setBanner({ kind: 'ok', text: `Indexed ${app}:${id} into AitherNexus Company Brain.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'info', text: r.data?.error === 'nexus_offline' ? 'AitherNexus (:8225) is offline on this host.' : (r.error || 'Sync failed.') })
    }
  }

  const tabs: ReadonlyArray<{ id: OccupySaasTab; label: string; icon: typeof Layers }> = [
    { id: 'suite', label: 'Suite (6 Apps)', icon: Layers },
    { id: 'deploy', label: 'Deploy · awrun / Comet / AZ', icon: Rocket },
    { id: 'gidora', label: `Gidora (${issues.length})`, icon: GitBranch },
    { id: 'signxline', label: `SignXLine (${envelopes.length})`, icon: FileSignature },
    { id: 'sophidora', label: `Sophidora (${pages.length})`, icon: BookOpen },
    { id: 'servidora', label: `Servidora (${incidents.length})`, icon: Ticket },
  ]

  return (
    <div
      data-occupysaas-suite="true"
      className={`flex h-full min-h-0 flex-col bg-[#060911] text-slate-100 ${embedded ? '' : ''}`}
    >
      {/* ── Header Strip ── */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#080D18] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
            style={{ borderColor: `${accentHex}55` }}
          >
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold tracking-wide text-white">
                UPRIZE WORKOS · OCCUPYSAAS BUSINESS SUITE
              </h2>
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase ${
                  statusOffline
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                }`}
              >
                {statusOffline
                  ? 'Static Preview'
                  : `${status?.summary?.live_apps ?? 0}/6 Live · ${status?.summary?.staged_apps ?? 0} Staged`}
              </span>
            </div>
            <p className="font-mono text-[10px] text-slate-400">
              Apache-2.0 clean-room SaaS replacements on Aitherium infra — ZeroAuthy · SalesCompel · Gidora · SignXLine · Sophidora · Servidora
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
          <input
            aria-label="Organization slug"
            value={org}
            onChange={(e) => setOrg(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            className="w-24 rounded-lg border border-white/[0.12] bg-black/45 px-2 py-1 text-[11px] text-white outline-none focus:border-emerald-400/60"
            placeholder="acme"
          />
          <button
            type="button"
            disabled={busy === 'seed' || statusOffline}
            onClick={() => void runSeedDemo()}
            className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-sky-200 transition hover:bg-sky-500/22 disabled:opacity-45"
          >
            <Sparkles className="h-3 w-3" />
            <span>Seed Demo</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-slate-200 transition hover:bg-white/[0.09]"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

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
          <button type="button" onClick={() => setBanner(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* ── Sub-Tab Bar ── */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#070B14] px-3 py-1.5 font-mono text-[11px]">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              data-occupysaas-tab={t.id}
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

      {/* ── Tab Body ── */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {/* TAB 1: SUITE OVERVIEW & BUSINESS INTEGRATIONS */}
        {tab === 'suite' && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {apps.map((app) => (
                <div
                  key={app.id}
                  data-occupysaas-app-card={app.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: app.healthy ? '#34D399' : app.quadlet_staged ? '#F59E0B' : '#64748B' }}
                          />
                          <h3 className="text-xs font-bold text-white">{app.name}</h3>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                            :{app.host_port}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-emerald-300/90">
                          Replaces {app.replaces} · {app.category}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                          app.healthy
                            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                            : app.quadlet_staged
                              ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                              : 'border-white/[0.12] bg-white/[0.04] text-slate-400'
                        }`}
                      >
                        {app.healthy ? 'Live' : app.quadlet_staged ? 'Staged' : 'Ledger'}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{app.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-1 font-mono text-[9px] text-slate-400">
                      <span className="rounded bg-black/40 px-1.5 py-0.5">{app.release}</span>
                      <span className="rounded bg-black/40 px-1.5 py-0.5">{app.license}</span>
                      {app.mesh_routed && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">AitherMesh</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                    {app.id === 'zeroauthy' && onOpenWindow && (
                      <button
                        type="button"
                        onClick={() => onOpenWindow('zeroauthy')}
                        className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 text-emerald-200 hover:bg-emerald-500/25"
                      >
                        Open Console
                      </button>
                    )}
                    {app.id === 'salescompel' && onOpenWindow && (
                      <button
                        type="button"
                        onClick={() => onOpenWindow('salescompel')}
                        className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-sky-200 hover:bg-sky-500/25"
                      >
                        Open CRM
                      </button>
                    )}
                    {(app.id === 'gidora' || app.id === 'signxline' || app.id === 'sophidora' || app.id === 'servidora') && (
                      <button
                        type="button"
                        onClick={() => setTab(app.id as OccupySaasTab)}
                        className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 text-emerald-200 hover:bg-emerald-500/25"
                      >
                        Open Workspace
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={statusOffline || busy === `ctrl:${app.id}`}
                      onClick={() => void runAppControl(app.id, app.healthy ? 'stop' : 'start')}
                      className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-slate-300 hover:bg-white/[0.09] disabled:opacity-40"
                    >
                      {app.healthy ? <Square className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                      <span>{app.healthy ? 'Stop' : 'Start'}</span>
                    </button>
                    <a
                      href={app.repo}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto flex items-center gap-0.5 text-slate-400 hover:text-white"
                      title={`Upstream Apache-2.0 repo: ${app.repo}`}
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Business Integrations Fabric */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Link2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Aitherium Business Integrations Fabric</span>
                  </h3>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Auto-wires ZeroAuthy OIDC SSO, AitherStrata S3 buckets, AitherMail SMTP, AitherNexus Company Brain & cross-app workflows.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    disabled={busy === 'wire' || statusOffline}
                    onClick={() => void runWireIntegrations()}
                    className="flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Wire Business Integrations</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('deploy')}
                    className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>Deploy Suite →</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10.5px]">
                {[
                  {
                    label: 'ZeroAuthy / WorkOS OIDC',
                    val: status?.business_integrations?.oidc_sso?.issuer || 'https://127.0.0.1:8443',
                    live: Boolean(status?.business_integrations?.oidc_sso?.live),
                    sub: 'SSO for CRM, Jira, Wiki & ITSM',
                  },
                  {
                    label: 'AitherStrata S3 Storage',
                    val: status?.business_integrations?.strata_s3?.url || 'http://127.0.0.1:8119',
                    live: Boolean(status?.business_integrations?.strata_s3?.live),
                    sub: 'Attachments for Gidora, Sophidora & SignXLine',
                  },
                  {
                    label: 'AitherMail / Proton SMTP',
                    val: status?.business_integrations?.aithermail_smtp?.addr || '127.0.0.1:1025',
                    live: Boolean(status?.business_integrations?.aithermail_smtp?.live),
                    sub: 'Signing invites, alerts & ticket mail',
                  },
                  {
                    label: 'AitherNexus Company Brain',
                    val: status?.business_integrations?.company_brain_nexus?.url || 'http://127.0.0.1:8225',
                    live: Boolean(status?.business_integrations?.company_brain_nexus?.live),
                    sub: 'Unified RAG across Deals, Issues, Docs & ITSM',
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-200">{item.label}</span>
                      <span className={`h-2 w-2 rounded-full ${item.live ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                    </div>
                    <div className="mt-1 truncate text-[10px] text-emerald-300">{item.val}</div>
                    <div className="mt-1 text-[9.5px] text-slate-400">{item.sub}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: DEPLOY STUDIO (awrun / AitherComet / AitherZero / Podman Quadlets) */}
        {tab === 'deploy' && (
          <div className="space-y-4">
            {/* Engine Health Strip */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10.5px]">
              {[
                {
                  id: 'aitherzero' as OccupySaasDeployEngine,
                  label: 'AitherZero IaC',
                  icon: Terminal,
                  ready: Boolean(status?.engines?.aitherzero?.available),
                  detail: status?.engines?.aitherzero?.script ? '3069_Deploy-OccupySaaSSuite.ps1' : 'pwsh + .psd1 playbook',
                },
                {
                  id: 'awrun' as OccupySaasDeployEngine,
                  label: 'awrun Priority Queue',
                  icon: Cpu,
                  ready: Boolean(status?.engines?.awrun?.available),
                  detail: status?.engines?.awrun?.available ? `${awrunQueued} queued job(s)` : 'awrun CLI queue',
                },
                {
                  id: 'aithercomet' as OccupySaasDeployEngine,
                  label: 'AitherComet Fleet',
                  icon: Server,
                  ready: Boolean(status?.engines?.aithercomet?.reachable),
                  detail: status?.engines?.aithercomet?.reachable ? (status?.engines?.aithercomet?.url || 'Live') : 'Mesh quadlet deployer',
                },
                {
                  id: 'quadlet' as OccupySaasDeployEngine,
                  label: 'Podman Quadlet',
                  icon: Shield,
                  ready: Boolean(status?.engines?.podman_quadlet?.available),
                  detail: '~/.config/containers/systemd',
                },
              ].map((engCard) => {
                const Icon = engCard.icon
                const active = engine === engCard.id
                return (
                  <button
                    key={engCard.id}
                    type="button"
                    data-deploy-engine={engCard.id}
                    onClick={() => setEngine(engCard.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-emerald-400/60 bg-emerald-500/15'
                        : 'border-white/[0.09] bg-[#090F1B] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-white">
                        <Icon className="h-3.5 w-3.5 text-emerald-400" />
                        {engCard.label}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] uppercase ${
                          engCard.ready ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/[0.06] text-slate-400'
                        }`}
                      >
                        {engCard.ready ? 'Ready' : 'Offline'}
                      </span>
                    </div>
                    <div className="mt-1.5 truncate text-[9.5px] text-slate-400">{engCard.detail}</div>
                  </button>
                )
              })}
            </div>

            {/* Deployment Configuration Form */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-white">1-Click OccupySaaS Business Deployment</h3>
                  <p className="font-mono text-[10px] text-slate-400">
                    Generates mode-0600 secrets, PostgreSQL init SQL, AitherZero `.psd1` answer file, and Podman Quadlets — then dispatches via your chosen engine.
                  </p>
                </div>
                <select
                  aria-label="Deploy engine"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as OccupySaasDeployEngine)}
                  className="rounded-lg border border-white/[0.14] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-white outline-none"
                >
                  <option value="auto">Engine: Auto (Comet → AitherZero → Quadlet)</option>
                  <option value="aitherzero">Engine: AitherZero (.psd1 + pwsh)</option>
                  <option value="awrun">Engine: awrun Priority Queue</option>
                  <option value="aithercomet">Engine: AitherComet Mesh Deployer</option>
                  <option value="quadlet">Engine: Local Podman Quadlets</option>
                </select>
              </div>

              {/* Bundle Selector */}
              <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                {bundles.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    data-deploy-bundle={b.id}
                    onClick={() => selectBundle(b.id)}
                    className={`rounded-full border px-3 py-1 transition ${
                      bundle === b.id
                        ? 'border-emerald-400/55 bg-emerald-500/20 font-semibold text-white'
                        : 'border-white/[0.1] bg-black/35 text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>

              {/* Per-App Selection */}
              <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                {ALL_APPS.map((aid) => {
                  const on = selectedApps.includes(aid)
                  const meta = apps.find((a) => a.id === aid)
                  return (
                    <button
                      key={aid}
                      type="button"
                      onClick={() => toggleApp(aid)}
                      className={`rounded-lg border px-2.5 py-1 transition ${
                        on
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-white/[0.08] bg-black/30 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {on ? '✓ ' : '+ '}
                      {meta?.name || aid} (:{meta?.host_port})
                    </button>
                  )
                })}
              </div>

              {/* Integration Toggles */}
              <div className="flex flex-wrap gap-3 font-mono text-[10.5px] text-slate-300">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={enableOidc} onChange={(e) => setEnableOidc(e.target.checked)} />
                  <span>ZeroAuthy OIDC SSO</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={enableStrataS3} onChange={(e) => setEnableStrataS3(e.target.checked)} />
                  <span>AitherStrata S3</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={enableAitherMail} onChange={(e) => setEnableAitherMail(e.target.checked)} />
                  <span>AitherMail SMTP</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={enableCrossLinks} onChange={(e) => setEnableCrossLinks(e.target.checked)} />
                  <span>Cross-App Links (CRM↔eSign · ITSM↔Jira↔Wiki)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-amber-200">
                  <input type="checkbox" checked={startServices} onChange={(e) => setStartServices(e.target.checked)} />
                  <span>Start systemd units immediately</span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px]">
                <button
                  type="button"
                  data-deploy-action="dry-run"
                  disabled={busy !== null || statusOffline}
                  onClick={() => void runDeploy(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3.5 py-2 font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-45"
                >
                  {busy === 'plan' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>Dry-Run Plan (.psd1 + Quadlets)</span>
                </button>
                <button
                  type="button"
                  data-deploy-action="apply"
                  disabled={busy !== null || statusOffline}
                  onClick={() => void runDeploy(false)}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-400/55 bg-emerald-500/20 px-4 py-2 font-bold text-white hover:bg-emerald-500/30 disabled:opacity-45"
                >
                  {busy === 'deploy' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
                  <span>Deploy Selected ({selectedApps.length} Apps)</span>
                </button>
              </div>

              {lastDeploy && (
                <div className="rounded-xl border border-white/[0.1] bg-black/50 p-3 font-mono text-[10.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-300">
                      {lastDeploy.summary}
                    </span>
                    <span className="rounded bg-white/[0.08] px-2 py-0.5 text-[9.5px] uppercase text-slate-200">
                      {lastDeploy.engine_used} · {lastDeploy.status}
                    </span>
                  </div>
                  {lastDeploy.awrun_job_id && (
                    <div className="mt-1 text-sky-300">awrun job: {lastDeploy.awrun_job_id}</div>
                  )}
                  {lastDeploy.psd1_preview && (
                    <pre className="mt-2 max-h-40 overflow-auto rounded-lg border border-white/[0.06] bg-[#04070D] p-2.5 text-[10px] text-slate-300">
                      {lastDeploy.psd1_preview}
                    </pre>
                  )}
                </div>
              )}
            </section>

            {/* Deploy History & awrun Queue */}
            <section className="rounded-2xl border border-white/[0.09] bg-[#090F1B] p-4">
              <h3 className="text-xs font-bold text-white">Recent Deployments &amp; awrun Queue ({deployRuns.length})</h3>
              {deployRuns.length === 0 ? (
                <p className="mt-2 font-mono text-[10.5px] text-slate-400">
                  No deployments recorded yet. Run a Dry-Run Plan or Deploy above to generate audited receipts.
                </p>
              ) : (
                <div className="mt-2.5 space-y-1.5 font-mono text-[10.5px]">
                  {deployRuns.map((run) => (
                    <div
                      key={run.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/40 px-3 py-2"
                    >
                      <div>
                        <span className="font-semibold text-white">{run.org}/{run.bundle}</span>
                        <span className="ml-2 text-slate-400">[{run.engine_used}]</span>
                        {run.awrun_job_id && <span className="ml-2 text-sky-300">awrun:{run.awrun_job_id}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[9.5px] uppercase text-emerald-200">
                          {run.status}
                        </span>
                        <span className="text-[9.5px] text-slate-500">{run.created_at}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: GIDORA (JIRA CLOUD ISSUE TRACKER) */}
        {tab === 'gidora' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3 font-mono text-[11px]">
              <input
                value={newIssueProj}
                onChange={(e) => setNewIssueProj(e.target.value.toUpperCase())}
                className="w-24 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                placeholder="WORKOS"
              />
              <input
                value={newIssueTitle}
                onChange={(e) => setNewIssueTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleCreateIssue()}
                className="min-w-[200px] flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                placeholder="New Gidora issue summary (Jira Cloud REST parity)…"
              />
              <select
                value={newIssuePrio}
                onChange={(e) => setNewIssuePrio(e.target.value as GidoraIssue['priority'])}
                className="rounded-lg border border-white/[0.12] bg-black/45 px-2 py-1.5 text-slate-200"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <button
                type="button"
                disabled={busy === 'gidora:create' || statusOffline}
                onClick={() => void handleCreateIssue()}
                className="flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500/30 disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Issue</span>
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-4">
              {(['todo', 'in_progress', 'in_review', 'done'] as const).map((col) => {
                const colIssues = issues.filter((i) => i.status === col)
                return (
                  <div key={col} className="rounded-2xl border border-white/[0.08] bg-[#090F1B] p-3">
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      <span>{col.replace('_', ' ')}</span>
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-200">{colIssues.length}</span>
                    </div>
                    <div className="space-y-2">
                      {colIssues.map((iss) => (
                        <div key={iss.id} className="rounded-xl border border-white/[0.08] bg-black/45 p-2.5 text-[11px]">
                          <div className="flex items-center justify-between gap-1 font-mono text-[9.5px]">
                            <span className="font-bold text-sky-300">{iss.issue_key}</span>
                            <span className="uppercase text-amber-300">{iss.priority}</span>
                          </div>
                          <div className="mt-1 font-medium text-white">{iss.title}</div>
                          <div className="mt-2 flex flex-wrap gap-1 font-mono text-[9px]">
                            {col !== 'done' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleTransitionIssue(
                                    iss,
                                    col === 'todo' ? 'in_progress' : col === 'in_progress' ? 'in_review' : 'done',
                                  )
                                }
                                className="flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200 hover:bg-emerald-500/25"
                              >
                                <ArrowRight className="h-2.5 w-2.5" />
                                Advance
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleSyncNexus('gidora', iss.id)}
                              className="rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-300 hover:bg-white/[0.12]"
                            >
                              Brain
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* TAB 4: SIGNXLINE (DOCUSIGN ESIGNATURE) */}
        {tab === 'signxline' && (
          <div className="space-y-4">
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5 font-mono text-[11px]">
                <div className="font-bold text-white">Send New eSignature Envelope</div>
                <input
                  value={newEnvTitle}
                  onChange={(e) => setNewEnvTitle(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                  placeholder="Agreement title (e.g., Enterprise MSA & Order Form)"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={newEnvName}
                    onChange={(e) => setNewEnvName(e.target.value)}
                    className="rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                    placeholder="Signer name"
                  />
                  <input
                    value={newEnvEmail}
                    onChange={(e) => setNewEnvEmail(e.target.value)}
                    className="rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                    placeholder="signer@company.com"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy === 'signx:create' || statusOffline}
                  onClick={() => void handleCreateEnvelope()}
                  className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-45"
                >
                  Send Envelope
                </button>
              </div>

              <div className="space-y-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5 font-mono text-[11px]">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <Briefcase className="h-3.5 w-3.5 text-sky-400" />
                  <span>Cross-App: SalesCompel Deal → SignXLine Contract</span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Pulls a live SalesCompel deal and generates an MSA envelope linked to the deal &amp; sealed in awdit.
                </p>
                <div className="flex gap-2">
                  <select
                    value={selectedDealId}
                    onChange={(e) => setSelectedDealId(e.target.value)}
                    className="flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200"
                  >
                    <option value="">Select a SalesCompel deal ({deals.length})…</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (${Number(d.amount || 0).toLocaleString()} · {d.stage})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedDealId || busy === 'signx:deal' || statusOffline}
                    onClick={() => void handleEnvelopeFromDeal()}
                    className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-45"
                  >
                    Draft Contract
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {envelopes.map((env) => (
                <div
                  key={env.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.09] bg-[#090F1B] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">{env.title}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                          env.status === 'signed'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {env.status}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {env.recipient_name || 'Signer'} {env.recipient_email ? `<${env.recipient_email}>` : ''}
                      {env.linked_account ? ` · ${env.linked_account}` : ''}
                      {env.seal_sha256 ? ` · SHA-256: ${env.seal_sha256.slice(0, 16)}…` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
                    {env.status !== 'signed' && env.status !== 'voided' && (
                      <button
                        type="button"
                        onClick={() => void handleSignEnvelope(env)}
                        className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-500/30"
                      >
                        Mark Signed + Seal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSyncNexus('signxline', env.id)}
                      className="rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-slate-300 hover:bg-white/[0.1]"
                    >
                      Index Brain
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: SOPHIDORA (CONFLUENCE TEAM WIKI) */}
        {tab === 'sophidora' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3.5 font-mono text-[11px]">
              <div className="font-bold text-white">
                {editingPageId ? 'Edit Wiki Page (New Revision)' : 'New Sophidora Wiki Page'}
              </div>
              <div className="flex gap-2">
                <input
                  value={newPageSpace}
                  onChange={(e) => setNewPageSpace(e.target.value.toUpperCase())}
                  className="w-24 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                  placeholder="ENG"
                />
                <input
                  value={newPageTitle}
                  onChange={(e) => setNewPageTitle(e.target.value)}
                  className="flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                  placeholder="Page title or ITSM runbook…"
                />
              </div>
              <textarea
                rows={6}
                value={newPageBody}
                onChange={(e) => setNewPageBody(e.target.value)}
                className="w-full rounded-lg border border-white/[0.12] bg-black/45 p-2.5 text-slate-200 outline-none"
                placeholder="# Markdown content…"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy === 'soph:save' || statusOffline}
                  onClick={() => void handleSavePage()}
                  className="rounded-lg border border-violet-400/45 bg-violet-500/20 px-3 py-1.5 font-semibold text-violet-100 hover:bg-violet-500/30 disabled:opacity-45"
                >
                  {editingPageId ? 'Publish Revision' : 'Publish Page'}
                </button>
                {editingPageId && (
                  <button
                    type="button"
                    onClick={() => { setEditingPageId(null); setNewPageTitle(''); setNewPageBody('') }}
                    className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {pages.map((pg) => (
                <div key={pg.id} className="rounded-xl border border-white/[0.09] bg-[#090F1B] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-violet-200">
                        {pg.space_key}
                      </span>
                      <span className="text-xs font-semibold text-white">{pg.title}</span>
                    </div>
                    <span className="font-mono text-[9.5px] text-slate-400">v{pg.version}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap font-mono text-[10.5px] text-slate-300">
                    {pg.body_markdown}
                  </p>
                  <div className="mt-2 flex gap-2 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPageId(pg.id)
                        setNewPageSpace(pg.space_key)
                        setNewPageTitle(pg.title)
                        setNewPageBody(pg.body_markdown)
                      }}
                      className="rounded bg-white/[0.06] px-2 py-0.5 text-slate-200 hover:bg-white/[0.12]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSyncNexus('sophidora', pg.id)}
                      className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Index to Company Brain
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: SERVIDORA (SERVICENOW IT SERVICE DESK) */}
        {tab === 'servidora' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/[0.09] bg-[#090F1B] p-3 font-mono text-[11px]">
              <input
                value={newIncDesc}
                onChange={(e) => setNewIncDesc(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleCreateIncident()}
                className="min-w-[220px] flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none"
                placeholder="File IT Service Desk incident (ServiceNow Table API parity)…"
              />
              <select
                value={newIncPrio}
                onChange={(e) => setNewIncPrio(e.target.value as ServidoraIncident['priority'])}
                className="rounded-lg border border-white/[0.12] bg-black/45 px-2 py-1.5 text-slate-200"
              >
                <option value="P1">P1 Critical</option>
                <option value="P2">P2 High</option>
                <option value="P3">P3 Medium</option>
                <option value="P4">P4 Low</option>
              </select>
              <input
                value={newIncCat}
                onChange={(e) => setNewIncCat(e.target.value)}
                className="w-32 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none"
                placeholder="infrastructure"
              />
              <button
                type="button"
                disabled={busy === 'serv:create' || statusOffline}
                onClick={() => void handleCreateIncident()}
                className="flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500/30 disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>File Incident</span>
              </button>
            </div>

            <div className="space-y-2">
              {incidents.map((inc) => (
                <div
                  key={inc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#090F1B] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                      <span className="font-bold text-emerald-300">{inc.number}</span>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200">
                        {inc.priority}
                      </span>
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] uppercase text-slate-300">
                        {inc.state}
                      </span>
                      {inc.linked_gidora_key && (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9.5px] text-sky-200">
                          Gidora: {inc.linked_gidora_key}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs font-medium text-white">{inc.short_description}</div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
                    {!inc.linked_gidora_key && (
                      <button
                        type="button"
                        disabled={busy === `esc:${inc.id}`}
                        onClick={() => void handleEscalateIncident(inc)}
                        className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-sky-200 hover:bg-sky-500/25"
                      >
                        Escalate → Gidora
                      </button>
                    )}
                    {inc.state !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => void updateServidoraIncident(inc.id, { state: 'resolved' }).then(() => refreshAll())}
                        className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/25"
                      >
                        Resolve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSyncNexus('servidora', inc.id)}
                      className="rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-slate-300"
                    >
                      Brain
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default OccupySaasSuiteWindow
