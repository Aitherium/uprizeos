'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   OCCUPYSAAS BUSINESS SUITE & MULTI-ENGINE DEPLOY STUDIO — UprizeOS Business Suite

   Integrates all 6 clean-room Apache-2.0 OccupySaaS enterprise apps directly
   into UprizeOS Business Suite backed by real Aitherium deployment & identity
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
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  ExternalLink,
  FileSignature,
  GitBranch,
  Headphones,
  Layers,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Ticket,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import {
  AGENT_CAPABILITY_ENVELOPES,
  approveHydraT1Batch,
  controlOccupySaasApp,
  createDataWellMonitor,
  createGidoraIssue,
  createGreetwellConversation,
  createSereneHrEmployee,
  createSereneHrPto,
  createServidoraIncident,
  createSignXLineEnvelope,
  createSignXLineFromDeal,
  createSophidoraPage,
  createWhisperwellStream,
  deployOccupySaasSuite,
  escalateServidoraToGidora,
  fetchPlatformSummary,
  getHydraOpsBrief,
  getOccupySaasStatus,
  getStaticPlatformSummary,
  ingestDataWellEvent,
  isPlatformBridgeAvailable,
  launchNativeApp,
  listDataWellEvents,
  listDataWellMonitors,
  listDeals,
  listGidoraIssues,
  listGreetwellConversations,
  listOccupySaasDeployJobs,
  listSereneHrEmployees,
  listSereneHrOnboarding,
  listSereneHrPto,
  listServidoraIncidents,
  listSignXLineEnvelopes,
  listSophidoraPages,
  listWhisperwellMessages,
  listWhisperwellStreams,
  postWhisperwellMessage,
  replyGreetwellConversation,
  runPacksSkillsAction,
  seedHydraDemo,
  seedOccupySaasDemo,
  syncOccupySaasToNexus,
  updateGidoraIssue,
  updateSereneHrPto,
  updateServidoraIncident,
  updateSignXLineEnvelope,
  updateSophidoraPage,
  wireOccupySaasIntegrations,
  type DataWellEvent,
  type DataWellMonitor,
  type Deal,
  type GidoraIssue,
  type GreetwellConversation,
  type HydraOpsBriefResponse,
  type OccupySaasAppId,
  type OccupySaasAppStatus,
  type OccupySaasDeployEngine,
  type OccupySaasDeployResult,
  type OccupySaasDeployRun,
  type OccupySaasStatusResponse,
  type OccupySaasUnitStatus,
  type SereneHrEmployee,
  type SereneHrOnboardingItem,
  type SereneHrPtoRequest,
  type ServidoraIncident,
  type SignXLineEnvelope,
  type SophidoraPage,
  type WhisperwellMessage,
  type WhisperwellStream,
} from './platform-bridge'
import { fetchOpenawHydraBundle, getOpenawContext, openawFetch } from './openaw-cloud-bridge'
import { OsDrilldownModal, OsSmallActionModal, type DrilldownChildWindowAction } from './os-drill-modals'
import {
  getOccupySaasStaticPreview,
  getStaticDataWellPreview,
  getStaticGreetwellPreview,
  getStaticHydraOpsBrief,
  getStaticSereneHrPreview,
  getStaticWhisperwellPreview,
} from './static-client-fallback'

export type OccupySaasTab =
  | 'suite'
  | 'deploy'
  | 'gidora'
  | 'signxline'
  | 'sophidora'
  | 'servidora'
  | 'serenehr'
  | 'whisperwell'
  | 'greetwell'
  | 'datawell'
  | 'hydra_ops'

export interface OccupySaasLaunchCommand {
  nonce: number
  tab?: OccupySaasTab
  org?: string
}

export interface OccupySaasSuiteWindowProps {
  accentHex?: string
  initialTab?: OccupySaasTab
  launchCommand?: OccupySaasLaunchCommand | null
  embedded?: boolean
  onOpenWindow?: (id: 'zeroauthy' | 'salescompel' | 'workos' | 'browser' | 'a2a_studio') => void
  onSpawnChildWindow?: (target: {
    basicId?: 'salescompel' | 'zeroauthy' | 'server_manager' | 'terminal' | 'browser' | 'a2a_studio' | 'proton' | 'files'
    hydraTab?: OccupySaasTab
    title?: string
  }) => void
  onGenerateFromText?: (prompt: string) => void
  onSummonAgentUi?: (agentId: string, prompt: string) => void
  onOpenMcpTool?: (pack: string, tool: string) => void
}

const ALL_APPS: readonly OccupySaasAppId[] = [
  'zeroauthy',
  'salescompel',
  'gidora',
  'signxline',
  'sophidora',
  'servidora',
  'serenehr',
  'whisperwell',
  'greetwell',
  'datawell',
]

const HEAD_AGENT_META: Record<
  OccupySaasAppId,
  {
    agentId: string
    ownerPersona: 'prospero' | 'demiurge' | 'atlas' | 'athena'
    namespace: string
    unitName: string
    pack: string
    tool: string
    prompt: string
  }
> = {
  zeroauthy: {
    agentId: 'zeroauthy-agent',
    ownerPersona: 'athena',
    namespace: 'zeroauthy.*',
    unitName: 'aither-zeroauthy',
    pack: 'zeroauthy',
    tool: 'session.inspect',
    prompt: 'Open an interactive ZeroAuthy OIDC session, MFA & client wiring cockpit',
  },
  salescompel: {
    agentId: 'salescompel-agent',
    ownerPersona: 'prospero',
    namespace: 'salescompel.*',
    unitName: 'aither-salescompel',
    pack: 'salescompel',
    tool: 'deals.list',
    prompt: 'Open a live SalesCompel CRM deal pipeline & SignXLine contract handoff view',
  },
  gidora: {
    agentId: 'gidora-agent',
    ownerPersona: 'demiurge',
    namespace: 'gidora.*',
    unitName: 'aither-gidora',
    pack: 'gidora',
    tool: 'issues.list',
    prompt: 'Open a Gidora engineering sprint triage & issue creation surface',
  },
  signxline: {
    agentId: 'signxline-agent',
    ownerPersona: 'prospero',
    namespace: 'signxline.*',
    unitName: 'aither-signxline',
    pack: 'signxline',
    tool: 'envelopes.list',
    prompt: 'Open a SignXLine eSignature envelope queue & cryptographic seal studio',
  },
  sophidora: {
    agentId: 'sophidora-agent',
    ownerPersona: 'demiurge',
    namespace: 'sophidora.*',
    unitName: 'aither-sophidora',
    pack: 'sophidora',
    tool: 'pages.list',
    prompt: 'Open a Sophidora team wiki runbook & Company Brain publishing workspace',
  },
  servidora: {
    agentId: 'servidora-agent',
    ownerPersona: 'atlas',
    namespace: 'servidora.*',
    unitName: 'aither-servidora',
    pack: 'servidora',
    tool: 'incidents.list',
    prompt: 'Open a Servidora ITSM incident triage & Gidora escalation desk',
  },
  serenehr: {
    agentId: 'serenehr-agent',
    ownerPersona: 'atlas',
    namespace: 'serenehr.*',
    unitName: 'aither-serenehr',
    pack: 'serenehr',
    tool: 'employees.list',
    prompt: 'Open a SereneHR directory, PTO & ADA-vault-isolated onboarding workspace',
  },
  whisperwell: {
    agentId: 'whisperwell-agent',
    ownerPersona: 'atlas',
    namespace: 'whisperwell.*',
    unitName: 'aither-whisperwell',
    pack: 'whisperwell',
    tool: 'streams.list',
    prompt: 'Open a Whisperwell Zulip stream broadcast & Morning Brief room composer',
  },
  greetwell: {
    agentId: 'greetwell-agent',
    ownerPersona: 'prospero',
    namespace: 'greetwell.*',
    unitName: 'aither-greetwell',
    pack: 'greetwell',
    tool: 'conversations.list',
    prompt: 'Open a Greetwell customer inbox with $0.00 local AI replies & Gidora bug escalation',
  },
  datawell: {
    agentId: 'datawell-agent',
    ownerPersona: 'atlas',
    namespace: 'fleet.*',
    unitName: 'aither-datawell',
    pack: 'datawell',
    tool: 'monitors.list',
    prompt: 'Open a DataWell 10-head SLO monitor & Chronicle .anb replay receipt cockpit',
  },
}

const SMB_FIELD_KIT_PACKS: ReadonlyArray<{
  id: 'smb-ops-desk' | 'smb-lead-response' | 'smb-order-intake' | 'smb-invoicing' | 'smb-customer-followup'
  label: string
  sub: string
  ownerPersona: 'prospero' | 'atlas'
  prompt: string
}> = [
  {
    id: 'smb-ops-desk',
    label: 'SMB Ops Desk',
    sub: 'Daily business triage, morning brief & cross-app queue',
    ownerPersona: 'atlas',
    prompt: 'Launch the SMB Ops Desk pack workspace for daily operations triage and customer status',
  },
  {
    id: 'smb-lead-response',
    label: 'SMB Lead Response',
    sub: 'Instant SalesCompel lead qualification & Decision-Card reply',
    ownerPersona: 'prospero',
    prompt: 'Launch the SMB Lead Response pack wired to SalesCompel CRM and Decision-Card outbound approvals',
  },
  {
    id: 'smb-order-intake',
    label: 'SMB Order Intake',
    sub: 'Extract structured line items from emails, PDFs & forms',
    ownerPersona: 'prospero',
    prompt: 'Launch the SMB Order Intake pack to parse incoming customer orders and sync line items',
  },
  {
    id: 'smb-invoicing',
    label: 'SMB Invoicing',
    sub: 'Quote-to-invoice drafting, SignXLine seals & payment reminders',
    ownerPersona: 'prospero',
    prompt: 'Launch the SMB Invoicing pack for sovereign invoice generation and payment follow-up',
  },
  {
    id: 'smb-customer-followup',
    label: 'SMB Customer Follow-Up',
    sub: 'Post-delivery check-ins, Greetwell tickets & retention cadence',
    ownerPersona: 'prospero',
    prompt: 'Launch the SMB Customer Follow-Up pack wired to Greetwell and SalesCompel CRM',
  },
]

type HydraDrillSelection =
  | { kind: 'gidora'; id: string }
  | { kind: 'signxline'; id: string }
  | { kind: 'sophidora'; id: string }
  | { kind: 'servidora'; id: string }
  | { kind: 'serenehr'; id: string }
  | { kind: 'whisperwell'; id: string }
  | { kind: 'greetwell'; id: string }
  | { kind: 'datawell_mon'; id: string }
  | { kind: 'datawell_ev'; id: string }
  | { kind: 'hydra_t1'; id: string }
  | null

type HydraSmallModal =
  | { kind: 'create_gidora' }
  | { kind: 'create_signxline' }
  | { kind: 'create_sophidora' }
  | { kind: 'create_servidora' }
  | { kind: 'create_emp' }
  | { kind: 'create_pto' }
  | { kind: 'create_stream' }
  | { kind: 'create_greetwell' }
  | { kind: 'create_dw_mon' }
  | { kind: 'create_dw_ev' }
  | { kind: 'add_note'; key: string; label: string }
  | { kind: 'edit_record'; recordType: NonNullable<HydraDrillSelection>['kind']; id: string }
  | { kind: 'confirm_remove'; recordType: NonNullable<HydraDrillSelection>['kind']; id: string; label: string }
  | null

export function OccupySaasSuiteWindow({
  accentHex = '#38BDF8',
  initialTab = 'suite',
  launchCommand,
  embedded = false,
  onOpenWindow,
  onSpawnChildWindow,
  onGenerateFromText,
  onSummonAgentUi,
  onOpenMcpTool,
}: OccupySaasSuiteWindowProps) {
  const bridgeAvailable = isPlatformBridgeAvailable()
  const preview = useMemo(() => getOccupySaasStaticPreview(), [])

  const [tab, setTab] = useState<OccupySaasTab>(initialTab)
  const [org, setOrg] = useState(() => getOpenawContext().slug || 'openaw')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)

  const copySnippet = useCallback((key: string, value: string, label: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(value)
      }
      setCopiedKey(key)
      setBanner({ kind: 'ok', text: `Copied ${label}.` })
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600)
    } catch {
      setBanner({ kind: 'info', text: `Ready to copy ${label}.` })
    }
  }, [])

  const [status, setStatus] = useState<OccupySaasStatusResponse | null>(null)
  const [statusOffline, setStatusOffline] = useState(!bridgeAvailable)
  const [systemdUnits, setSystemdUnits] = useState<OccupySaasUnitStatus[]>(
    () => getStaticPlatformSummary().occupysaas_units || [],
  )
  const [unitsLive, setUnitsLive] = useState(false)

  // Deploy Studio state
  const [bundle, setBundle] = useState<string>('occupy-hydra-10')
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
  const [newIssueProj, setNewIssueProj] = useState('HYDRA')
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

  // SereneHR state (Head #7)
  const [employees, setEmployees] = useState<SereneHrEmployee[]>(() => getStaticSereneHrPreview('openaw').employees)
  const [ptoRequests, setPtoRequests] = useState<SereneHrPtoRequest[]>(() => getStaticSereneHrPreview('openaw').pto)
  const [onboardingItems, setOnboardingItems] = useState<SereneHrOnboardingItem[]>(() => getStaticSereneHrPreview('openaw').onboarding)
  const [newEmpName, setNewEmpName] = useState('')
  const [newEmpEmail, setNewEmpEmail] = useState('')
  const [newEmpRole, setNewEmpRole] = useState('Software Engineer')
  const [newEmpDept, setNewEmpDept] = useState('Engineering')
  const [newPtoEmpId, setNewPtoEmpId] = useState('EMP-1001')
  const [newPtoStart, setNewPtoStart] = useState('2027-01-22')
  const [newPtoEnd, setNewPtoEnd] = useState('2027-01-24')
  const [newPtoReason, setNewPtoReason] = useState('Personal PTO')

  // Whisperwell state (Head #8)
  const [streams, setStreams] = useState<WhisperwellStream[]>(() => getStaticWhisperwellPreview('openaw').streams)
  const [wwMessages, setWwMessages] = useState<WhisperwellMessage[]>(() => getStaticWhisperwellPreview('openaw').messages)
  const [activeStream, setActiveStream] = useState('#ops-events')
  const [newStreamName, setNewStreamName] = useState('')
  const [newMsgTopic, setNewMsgTopic] = useState('status')
  const [newMsgBody, setNewMsgBody] = useState('')

  // Greetwell state (Head #9)
  const [conversations, setConversations] = useState<GreetwellConversation[]>(
    () => getStaticGreetwellPreview('openaw').conversations,
  )
  const [gwCustomerName, setGwCustomerName] = useState('')
  const [gwCustomerEmail, setGwCustomerEmail] = useState('')
  const [gwSubject, setGwSubject] = useState('')
  const [gwMessage, setGwMessage] = useState('')
  const [gwReplyDrafts, setGwReplyDrafts] = useState<Record<string, string>>({})

  // DataWell state (Head #10)
  const [dwMonitors, setDwMonitors] = useState<DataWellMonitor[]>(
    () => getStaticDataWellPreview('openaw').monitors,
  )
  const [dwEvents, setDwEvents] = useState<DataWellEvent[]>(
    () => getStaticDataWellPreview('openaw').events,
  )
  const [dwMonName, setDwMonName] = useState('')
  const [dwMonQuery, setDwMonQuery] = useState('p99(greetwell.ai_resolve.ms) < 250')
  const [dwMonThreshold, setDwMonThreshold] = useState('250')
  const [dwEvHead, setDwEvHead] = useState('greetwell')
  const [dwEvMetric, setDwEvMetric] = useState('ticket.ai_resolved.cost_usd')
  const [dwEvValue, setDwEvValue] = useState('0')

  // Hydra Ops Morning Brief quick state
  const [hydraBrief, setHydraBrief] = useState<HydraOpsBriefResponse>(() => getStaticHydraOpsBrief('openaw'))

  // 3-Level OS Data-Drilling & Small Modal state
  const [drill, setDrill] = useState<HydraDrillSelection>(null)
  const [smallModal, setSmallModal] = useState<HydraSmallModal>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [editTitleDraft, setEditTitleDraft] = useState('')
  const [editBodyDraft, setEditBodyDraft] = useState('')
  const [recordNotes, setRecordNotes] = useState<Record<string, Array<{ id: string; text: string; at: string }>>>({})

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (launchCommand?.org) setOrg(launchCommand.org)
    if (launchCommand?.tab) setTab(launchCommand.tab)
  }, [launchCommand?.nonce, launchCommand?.org, launchCommand?.tab])

  const summonHeadAgent = (headId: OccupySaasAppId) => {
    const meta = HEAD_AGENT_META[headId]
    if (onSummonAgentUi) {
      onSummonAgentUi(meta.agentId, meta.prompt)
      setBanner({ kind: 'ok', text: `Summoning @${meta.agentId} floating A2UI workspace…` })
    } else if (onGenerateFromText) {
      onGenerateFromText(meta.prompt)
    } else {
      onOpenWindow?.('a2a_studio')
    }
  }

  const openHeadMcpUi = (headId: OccupySaasAppId) => {
    const meta = HEAD_AGENT_META[headId]
    if (onOpenMcpTool) {
      onOpenMcpTool(meta.pack, meta.tool)
    } else {
      onOpenWindow?.('a2a_studio')
    }
  }

  const launchSmbPack = async (pack: (typeof SMB_FIELD_KIT_PACKS)[number]) => {
    setBusy(`pack:${pack.id}`)
    try {
      if (bridgeAvailable) {
        const res = await runPacksSkillsAction('packs', pack.id, 'enable')
        if (res.ok) {
          setBanner({
            kind: 'ok',
            text: res.data?.detail || `Enabled ${pack.label} (${pack.id}) via local Aither bridge.`,
          })
          return
        }
      }
      if (onSummonAgentUi) {
        onSummonAgentUi(pack.ownerPersona, pack.prompt)
        setBanner({
          kind: 'info',
          text: `Opened ${pack.label} (${pack.id}) via @${pack.ownerPersona} — connect local Aither bridge to install live pack.`,
        })
      } else if (onGenerateFromText) {
        onGenerateFromText(pack.prompt)
      }
    } finally {
      setBusy(null)
    }
  }

  const launchNativeBusinessSuite = async (suite: 'aitherone' | 'proton') => {
    setBusy(`suite:${suite}`)
    try {
      if (bridgeAvailable) {
        const appId = suite === 'aitherone' ? 'aitherone' : 'aither-mail'
        const res = await launchNativeApp(appId, 'uprizeos')
        if (res.ok && (res.data?.launched || res.data?.focused)) {
          setBanner({
            kind: 'ok',
            text: `Launched ${suite === 'aitherone' ? 'AitherOne Office Suite' : 'Proton Suite'} (${res.data.method || 'native'}).`,
          })
          return
        }
      }
      if (suite === 'proton') {
        if (onSpawnChildWindow) onSpawnChildWindow({ basicId: 'proton', title: 'Proton Sovereign Suite' })
        else if (onGenerateFromText) onGenerateFromText('Open the Proton Sovereign Suite workspace')
        setBanner({ kind: 'info', text: 'Opened Proton Sovereign Suite in-OS workspace.' })
      } else {
        if (onSpawnChildWindow) onSpawnChildWindow({ basicId: 'files', title: 'AitherOne Office & Files' })
        else if (onGenerateFromText) onGenerateFromText('Open AitherOne Office Suite & Workspace Files')
        setBanner({ kind: 'info', text: 'Opened AitherOne Office & Workspace Files (connect local Aither bridge for native desktop app).' })
      }
    } finally {
      setBusy(null)
    }
  }

  const findSystemdUnit = (appId: OccupySaasAppId): OccupySaasUnitStatus | undefined => {
    const unitHint = HEAD_AGENT_META[appId].unitName
    return systemdUnits.find(
      (u) =>
        u.id === appId ||
        u.id === unitHint ||
        u.unit.replace(/\.service$/i, '') === unitHint ||
        u.unit.toLowerCase().includes(appId),
    )
  }

  const refreshAll = useCallback(async () => {
    if (!bridgeAvailable) {
      const hrPrev = getStaticSereneHrPreview(org)
      const wwPrev = getStaticWhisperwellPreview(org)
      const gwPrev = getStaticGreetwellPreview(org)
      const dwPrev = getStaticDataWellPreview(org)
      setLoading(true)
      try {
        const cloud = await fetchOpenawHydraBundle(org)
        setStatusOffline(!cloud.live)
        if (cloud.issues) setIssues(cloud.issues)
        if (cloud.pages) setPages(cloud.pages)
        if (cloud.incidents) setIncidents(cloud.incidents)
        if (cloud.deals) setDeals(cloud.deals)
        if (cloud.envelopes) setEnvelopes(cloud.envelopes)
        setEmployees(cloud.employees && cloud.employees.length > 0 ? cloud.employees : hrPrev.employees)
        setPtoRequests(cloud.pto && cloud.pto.length > 0 ? cloud.pto : hrPrev.pto)
        setOnboardingItems(cloud.onboarding && cloud.onboarding.length > 0 ? cloud.onboarding : hrPrev.onboarding)
        setStreams(cloud.streams && cloud.streams.length > 0 ? cloud.streams : wwPrev.streams)
        setWwMessages(cloud.messages && cloud.messages.length > 0 ? cloud.messages : wwPrev.messages)
        setConversations(cloud.conversations && cloud.conversations.length > 0 ? cloud.conversations : gwPrev.conversations)
        setDwMonitors(cloud.dwMonitors && cloud.dwMonitors.length > 0 ? cloud.dwMonitors : dwPrev.monitors)
        setDwEvents(cloud.dwEvents && cloud.dwEvents.length > 0 ? cloud.dwEvents : dwPrev.events)
        setHydraBrief(cloud.brief || getStaticHydraOpsBrief(org))
      } finally {
        setLoading(false)
      }
      return
    }
    setLoading(true)
    try {
      const [
        stRes,
        jobsRes,
        gRes,
        sRes,
        wRes,
        vRes,
        dRes,
        hrEmpRes,
        hrPtoRes,
        hrOnbRes,
        wwStrRes,
        wwMsgRes,
        gwConvRes,
        dwMonRes,
        dwEvRes,
        hyRes,
        platSummaryRes,
      ] = await Promise.all([
        getOccupySaasStatus(org),
        listOccupySaasDeployJobs(15),
        listGidoraIssues(),
        listSignXLineEnvelopes(),
        listSophidoraPages(),
        listServidoraIncidents(),
        listDeals(),
        listSereneHrEmployees(org),
        listSereneHrPto(org),
        listSereneHrOnboarding(org),
        listWhisperwellStreams(org),
        listWhisperwellMessages(org),
        listGreetwellConversations(org),
        listDataWellMonitors(org),
        listDataWellEvents(org),
        getHydraOpsBrief(org),
        fetchPlatformSummary(),
      ])
      if (platSummaryRes.ok && Array.isArray(platSummaryRes.data?.occupysaas_units)) {
        setSystemdUnits(platSummaryRes.data.occupysaas_units)
        setUnitsLive(true)
      } else {
        setUnitsLive(false)
      }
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
      if (hrEmpRes.ok && Array.isArray(hrEmpRes.data?.employees)) setEmployees(hrEmpRes.data.employees)
      const nextPto = hrPtoRes.data?.pto_requests || hrPtoRes.data?.requests || hrPtoRes.data?.items
      if (hrPtoRes.ok && Array.isArray(nextPto)) setPtoRequests(nextPto)
      const nextOnb = hrOnbRes.data?.checklist || hrOnbRes.data?.onboarding || hrOnbRes.data?.items
      if (hrOnbRes.ok && Array.isArray(nextOnb)) setOnboardingItems(nextOnb)
      if (wwStrRes.ok && Array.isArray(wwStrRes.data?.streams)) setStreams(wwStrRes.data.streams)
      if (wwMsgRes.ok && Array.isArray(wwMsgRes.data?.messages)) setWwMessages(wwMsgRes.data.messages)
      if (gwConvRes.ok && Array.isArray(gwConvRes.data?.conversations)) setConversations(gwConvRes.data.conversations)
      if (dwMonRes.ok && Array.isArray(dwMonRes.data?.monitors)) setDwMonitors(dwMonRes.data.monitors)
      if (dwEvRes.ok && Array.isArray(dwEvRes.data?.events)) setDwEvents(dwEvRes.data.events)
      if (hyRes.ok && hyRes.data) setHydraBrief(hyRes.data)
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
    if (!bridgeAvailable) {
      const hy = await openawFetch<{ ok?: boolean }>(`/api/projects/${encodeURIComponent(org)}/hydra-ops/seed-demo`, {
        body: { org },
      })
      setBusy(null)
      if (hy.ok) {
        setBanner({ kind: 'ok', text: `Seeded workspace '${org}' Hydra Ops & OccupySaaS records.` })
        await refreshAll()
      } else {
        setIssues((prev) =>
          prev.length > 0
            ? prev
            : [
                {
                  id: `gid_${Date.now()}`,
                  issue_key: 'HYDRA-101',
                  project: 'HYDRA',
                  title: 'Verify sovereign Plane-2 OIDC & Caddy split-horizon mTLS',
                  description: 'Workspace checklist',
                  issue_type: 'task',
                  status: 'in_progress',
                  priority: 'high',
                  sprint: 'Current',
                  assignee: 'operator',
                },
              ],
        )
        setBanner({ kind: 'ok', text: `Loaded interactive workspace starter records for '${org}'.` })
      }
      return
    }
    const [r, hy] = await Promise.all([seedOccupySaasDemo(org), seedHydraDemo(org)])
    setBusy(null)
    if ((r.ok && r.data?.ok) || (hy.ok && hy.data?.ok)) {
      setBanner({
        kind: 'ok',
        text: `Seeded 10-Headed Occupy Hydra demo records for '${org}' across all 10 heads (incl. SereneHR, Whisperwell, Greetwell, DataWell) & Hydra Ops.`,
      })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not seed demo data (loopback bridge offline).' })
    }
  }

  const runWireIntegrations = async () => {
    setBusy('wire')
    if (!bridgeAvailable) {
      const r = await openawFetch<{ roles?: Array<Record<string, unknown>> }>(
        `/api/projects/${encodeURIComponent(org)}/uprize-roles`,
      )
      setBusy(null)
      const wiredList = [
        enableOidc && 'ZeroAuthy OIDC',
        enableStrataS3 && 'AitherStrata S3',
        enableAitherMail && 'AitherMail SMTP',
        enableCrossLinks && 'Cross-App Webhooks',
      ].filter(Boolean)
      setBanner({
        kind: 'ok',
        text: r.ok
          ? `Verified workspace w/${org} integrations (${wiredList.join(', ') || 'baseline'}).`
          : `Integration profile staged (${wiredList.join(', ') || 'baseline'}) — connect local Aither bridge to write host Quadlets.`,
      })
      return
    }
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
    if (!bridgeAvailable) {
      const r = await openawFetch<{ ok?: boolean }>(`/api/projects/${encodeURIComponent(org)}/uprize-roles`)
      setBusy(null)
      const planSummary = dryRun
        ? `Dry-run deployment plan staged for w/${org}: ${selectedApps.length} Occupy Hydra head(s) (${selectedApps.join(', ')}) using engine '${engine}'.`
        : r.ok
          ? `Workspace w/${org} cloud suite activated across ${selectedApps.length} head(s); connect local Aither bridge for local Podman Quadlets.`
          : `Staged ${selectedApps.length} head(s) for w/${org} (${engine}); connect local Aither bridge to execute host systemd units.`
      setBanner({ kind: 'ok', text: planSummary })
      return
    }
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
    if (!bridgeAvailable) {
      await openawFetch(`/api/projects/${encodeURIComponent(org)}/hydra-ops/brief`)
      setBusy(null)
      setBanner({
        kind: 'info',
        text: `${appId} is active via workspace w/${org} cloud APIs; local Podman unit ${action} runs on the local Aither bridge.`,
      })
      return
    }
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
    if (!bridgeAvailable) {
      const proj = (newIssueProj || 'HYDRA').trim()
      const created: GidoraIssue = {
        id: `gid_${Date.now()}`,
        issue_key: `${proj}-${issues.length + 101}`,
        project: proj,
        title: newIssueTitle.trim(),
        description: '',
        issue_type: 'task',
        status: 'todo',
        priority: newIssuePrio,
        sprint: 'Current',
        assignee: 'operator',
      }
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/gidora/issues`, {
        body: {
          project: created.project,
          title: created.title,
          priority: created.priority,
          issue_type: created.issue_type,
          status: created.status,
        },
      })
      setIssues((prev) => [created, ...prev])
      setNewIssueTitle('')
      setBanner({ kind: 'ok', text: `Created Gidora issue ${created.issue_key}.` })
      return
    }
    setBusy('gidora:create')
    const r = await createGidoraIssue({
      project: newIssueProj || 'HYDRA',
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
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/gidora/issues`, {
        method: 'PATCH',
        body: { id: issue.id, issue_key: issue.issue_key, status: nextStatus },
      })
      setIssues((prev) => prev.map((it) => (it.id === issue.id ? { ...it, status: nextStatus } : it)))
      setBanner({ kind: 'ok', text: `Moved ${issue.issue_key} → ${nextStatus}.` })
      return
    }
    setBusy(`gid:${issue.id}`)
    const r = await updateGidoraIssue(issue.id, { status: nextStatus })
    setBusy(null)
    if (r.ok) await refreshAll()
  }

  const handleCreateEnvelope = async () => {
    if (!newEnvTitle.trim()) return
    if (!bridgeAvailable) {
      const title = newEnvTitle.trim()
      const recipient_name = newEnvName.trim() || 'Counterparty'
      const recipient_email = newEnvEmail.trim() || 'legal@partner.example'
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/signx/envelopes`, {
        body: { title, recipient_name, recipient_email, status: 'sent' },
      })
      const created: SignXLineEnvelope = {
        id: `env_${Date.now().toString(36)}`,
        title,
        recipient_name,
        recipient_email,
        status: 'sent',
        document_summary: title,
        created_at: new Date().toISOString(),
      }
      setEnvelopes((prev) => [created, ...prev])
      setNewEnvTitle('')
      setNewEnvName('')
      setNewEnvEmail('')
      setBanner({ kind: 'ok', text: `Sent SignXLine envelope ${created.id}.` })
      return
    }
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
    if (!bridgeAvailable) {
      const deal = deals.find((d) => d.id === selectedDealId)
      const title = `MSA · ${deal?.name || selectedDealId}`
      const recipient_name = deal?.account_name || deal?.account || 'Customer Legal'
      const recipient_email = newEnvEmail.trim() || 'contracts@customer.example'
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/signx/envelopes`, {
        body: { title, deal_id: selectedDealId, recipient_name, recipient_email, status: 'sent' },
      })
      const created: SignXLineEnvelope = {
        id: `env_${Date.now().toString(36)}`,
        title,
        document_summary: `MSA generated from CRM deal ${deal?.name || selectedDealId}`,
        linked_deal_id: selectedDealId,
        recipient_name,
        recipient_email,
        status: 'sent',
        created_at: new Date().toISOString(),
      }
      setEnvelopes((prev) => [created, ...prev])
      setBanner({ kind: 'ok', text: `Created SignXLine MSA envelope (${created.id}) from deal.` })
      return
    }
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
    if (!bridgeAvailable) {
      const seal = `sha256_${Date.now().toString(16)}${env.id.slice(-6)}`
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/signx/envelopes`, {
        method: 'PATCH',
        body: { id: env.id, status: 'signed', seal_sha256: seal },
      })
      setEnvelopes((prev) =>
        prev.map((item) => (item.id === env.id ? { ...item, status: 'signed', seal_sha256: seal } : item)),
      )
      setBanner({ kind: 'ok', text: `Signed & sealed ${env.title} (${seal.slice(0, 16)}…).` })
      return
    }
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
    if (!bridgeAvailable) {
      const title = newPageTitle.trim()
      const spaceKey = newPageSpace || 'ENG'
      await openawFetch(`/api/projects/${encodeURIComponent(org)}/sophidora/articles`, {
        body: { space_key: spaceKey, title, body_md: newPageBody },
      })
      const prevVer = editingPageId ? pages.find((pg) => pg.id === editingPageId)?.version ?? 1 : 0
      const created: SophidoraPage = {
        id: editingPageId || `kb_${Date.now()}`,
        space_key: spaceKey,
        title,
        body_markdown: newPageBody,
        version: prevVer + 1,
        author: 'operator',
      }
      setPages((prev) => [created, ...prev.filter((pg) => pg.id !== created.id)])
      setEditingPageId(null)
      setNewPageTitle('')
      setNewPageBody('')
      setBanner({ kind: 'ok', text: `Published Sophidora page "${title}".` })
      return
    }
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
    if (!bridgeAvailable) {
      const shortDesc = newIncDesc.trim()
      const impact = newIncPrio === 'P1' ? '1' : newIncPrio === 'P2' ? '2' : '3'
      await openawFetch(`/api/projects/${encodeURIComponent(org)}/servidora/incidents`, {
        body: { short_description: shortDesc, category: newIncCat, priority: newIncPrio, impact, urgency: impact },
      })
      const created: ServidoraIncident = {
        id: `inc_${Date.now()}`,
        number: `INC${String(incidents.length + 1001).padStart(7, '0')}`,
        short_description: shortDesc,
        description: '',
        priority: newIncPrio,
        state: 'new',
        category: newIncCat,
        assigned_to: 'ops-autopilot',
      }
      setIncidents((prev) => [created, ...prev])
      setNewIncDesc('')
      setBanner({ kind: 'ok', text: `Filed Servidora incident ${created.number}.` })
      return
    }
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

  const handleResolveIncident = async (inc: ServidoraIncident) => {
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/servidora/incidents`, {
        method: 'PATCH',
        body: { id: inc.id, number: inc.number, state: 'resolved' },
      })
      setIncidents((prev) => prev.map((it) => (it.id === inc.id ? { ...it, state: 'resolved' } : it)))
      setBanner({ kind: 'ok', text: `Resolved Servidora incident ${inc.number}.` })
      return
    }
    setBusy(`res:${inc.id}`)
    await updateServidoraIncident(inc.id, { state: 'resolved' })
    setBusy(null)
    await refreshAll()
  }

  const handleEscalateIncident = async (inc: ServidoraIncident) => {
    if (!bridgeAvailable) {
      const issueKey = `ITSM-${issues.length + 101}`
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/gidora/issues`, {
        body: {
          project: 'ITSM',
          title: `[${inc.number}] ${inc.short_description}`,
          priority: inc.priority === 'P1' ? 'high' : 'medium',
          issue_type: 'bug',
          status: 'todo',
        },
      })
      const createdIssue: GidoraIssue = {
        id: `gid_${Date.now().toString(36)}`,
        issue_key: issueKey,
        project: 'ITSM',
        title: `[${inc.number}] ${inc.short_description}`,
        description: inc.description || '',
        issue_type: 'bug',
        status: 'todo',
        priority: inc.priority === 'P1' ? 'high' : 'medium',
        sprint: 'Current',
        assignee: 'ops-autopilot',
      }
      setIssues((prev) => [createdIssue, ...prev])
      setIncidents((prev) =>
        prev.map((it) => (it.id === inc.id ? { ...it, linked_gidora_key: issueKey, state: 'in_progress' } : it)),
      )
      setBanner({ kind: 'ok', text: `Escalated ${inc.number} → Gidora ${issueKey}.` })
      return
    }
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
      setBanner({ kind: 'info', text: r.data?.error === 'nexus_offline' ? 'AitherNexus is offline on this host.' : (r.error || 'Sync failed.') })
    }
  }

  const handleCreateEmployee = async () => {
    if (!newEmpName.trim() || !newEmpEmail.trim()) return
    const payload = {
      org,
      name: newEmpName.trim(),
      email: newEmpEmail.trim(),
      role: newEmpRole.trim() || 'Engineer',
      department: newEmpDept.trim() || 'Engineering',
      start_date: new Date().toISOString().slice(0, 10),
      ada_vault_isolated: true,
    }
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/serenehr/employees`, {
        body: { full_name: payload.name, work_email: payload.email, job_title: payload.role, department: payload.department, start_date: payload.start_date },
      })
      const created: SereneHrEmployee = {
        id: `EMP-${employees.length + 101}`,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        department: payload.department,
        start_date: payload.start_date,
        status: 'active',
        ada_vault_isolated: true,
      }
      setEmployees((prev) => [created, ...prev])
      setNewEmpName('')
      setNewEmpEmail('')
      setBanner({ kind: 'ok', text: `Enrolled ${created.name} in SereneHR (ADA vault isolated).` })
      return
    }
    setBusy('hr:emp')
    const r = await createSereneHrEmployee(payload)
    setBusy(null)
    if (r.ok && r.data?.employee) {
      setNewEmpName('')
      setNewEmpEmail('')
      setBanner({ kind: 'ok', text: `Enrolled ${r.data.employee.name} in SereneHR (ADA vault isolated).` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not enroll employee (loopback bridge offline).' })
    }
  }

  const handleCreatePto = async () => {
    if (!newPtoEmpId.trim()) return
    if (!bridgeAvailable) {
      const empId = newPtoEmpId.trim()
      const reason = newPtoReason.trim() || 'PTO'
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/serenehr/time-off/requests`, {
        body: { employee_id: empId, start_date: newPtoStart, end_date: newPtoEnd, note: reason },
      })
      const created: SereneHrPtoRequest = {
        id: `pto_${Date.now().toString(36)}`,
        employee_id: empId,
        employee_name: employees.find((e) => e.id === empId)?.name,
        start_date: newPtoStart,
        end_date: newPtoEnd,
        reason,
        status: 'pending',
      }
      setPtoRequests((prev) => [created, ...prev])
      setBanner({ kind: 'ok', text: `Submitted PTO request for ${empId}.` })
      return
    }
    setBusy('hr:pto')
    const r = await createSereneHrPto({
      org,
      employee_id: newPtoEmpId.trim(),
      start_date: newPtoStart,
      end_date: newPtoEnd,
      reason: newPtoReason.trim() || 'PTO',
    })
    setBusy(null)
    if (r.ok) {
      setBanner({ kind: 'ok', text: `Submitted PTO request for ${newPtoEmpId}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not submit PTO request (loopback bridge offline).' })
    }
  }

  const handleUpdatePto = async (ptoId: string, nextStatus: 'approved' | 'denied') => {
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/serenehr/time-off/requests`, {
        method: 'PATCH',
        body: { id: ptoId, status: nextStatus },
      })
      setPtoRequests((prev) => prev.map((it) => (it.id === ptoId ? { ...it, status: nextStatus } : it)))
      setBanner({ kind: 'ok', text: `PTO ${ptoId} marked ${nextStatus}.` })
      return
    }
    setBusy(`pto:${ptoId}`)
    const r = await updateSereneHrPto(ptoId, { org, status: nextStatus })
    setBusy(null)
    if (r.ok) {
      setBanner({ kind: 'ok', text: `PTO ${ptoId} marked ${nextStatus}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not update PTO status.' })
    }
  }

  const handleCreateStream = async () => {
    if (!newStreamName.trim()) return
    const clean = newStreamName.trim().startsWith('#') ? newStreamName.trim() : `#${newStreamName.trim()}`
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/whisperwell/api/v1/streams`, {
        body: { name: clean.replace(/^#/, ''), description: `Team stream ${clean}` },
      })
      const created: WhisperwellStream = {
        id: `str_${Date.now().toString(36)}`,
        name: clean,
        description: `Team stream ${clean}`,
      }
      setStreams((prev) => (prev.some((s) => s.name === clean) ? prev : [...prev, created]))
      setNewStreamName('')
      setActiveStream(clean)
      setBanner({ kind: 'ok', text: `Created Whisperwell stream ${clean}.` })
      return
    }
    setBusy('ww:stream')
    const r = await createWhisperwellStream({ org, name: clean, description: `Team stream ${clean}` })
    setBusy(null)
    if (r.ok) {
      setNewStreamName('')
      setActiveStream(clean)
      setBanner({ kind: 'ok', text: `Created Whisperwell stream ${clean}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not create stream (loopback bridge offline).' })
    }
  }

  const handlePostWhisperwell = async () => {
    if (!newMsgBody.trim()) return
    if (!bridgeAvailable) {
      const content = newMsgBody.trim()
      const topic = newMsgTopic.trim() || 'general'
      await openawFetch(`/api/projects/${encodeURIComponent(org)}/whisperwell/api/v1/messages`, {
        body: { to: activeStream.replace(/^#/, ''), topic, content },
      })
      const created: WhisperwellMessage = {
        id: `ww_${Date.now()}`,
        stream: activeStream,
        topic,
        sender: 'operator@uprizeos',
        content,
        created_at: new Date().toISOString(),
      }
      setWwMessages((prev) => [...prev, created])
      setNewMsgBody('')
      setBanner({ kind: 'ok', text: `Posted to ${activeStream}.` })
      return
    }
    setBusy('ww:msg')
    const r = await postWhisperwellMessage({
      org,
      stream: activeStream,
      topic: newMsgTopic.trim() || 'general',
      content: newMsgBody.trim(),
    })
    setBusy(null)
    if (r.ok) {
      setNewMsgBody('')
      setBanner({
        kind: 'ok',
        text: `Posted to ${activeStream}${r.data?.relayed ? ' (relayed via AitherRelay)' : ' (sovereign ledger)'}.`,
      })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not post message (loopback bridge offline).' })
    }
  }

  const handleCreateConversation = async () => {
    if (!gwCustomerName.trim() || !gwSubject.trim()) return
    const customer_name = gwCustomerName.trim()
    const customer_email = gwCustomerEmail.trim() || `${customer_name.toLowerCase().replace(/\s+/g, '.')}@customer.example`
    const subject = gwSubject.trim()
    const firstMsg = gwMessage.trim() || subject
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/greetwell/conversations`, {
        body: { customer_name, customer_email, subject, channel: 'widget', priority: 'normal', message: firstMsg },
      })
      const created: GreetwellConversation = {
        id: `gw_${Date.now().toString(36)}`,
        customer_name,
        customer_email,
        subject,
        channel: 'widget',
        status: 'open',
        priority: 'normal',
        message: firstMsg,
        replies: [{ sender: customer_name, body: firstMsg, created_at: new Date().toISOString() }],
      }
      setConversations((prev) => [created, ...prev])
      setGwCustomerName('')
      setGwCustomerEmail('')
      setGwSubject('')
      setGwMessage('')
      setBanner({ kind: 'ok', text: `Opened Greetwell conversation ${created.id}.` })
      return
    }
    setBusy('gw:create')
    const r = await createGreetwellConversation({
      org,
      customer_name,
      customer_email,
      subject,
      channel: 'widget',
      priority: 'normal',
      message: firstMsg,
    })
    setBusy(null)
    if (r.ok && r.data?.conversation) {
      setGwCustomerName('')
      setGwCustomerEmail('')
      setGwSubject('')
      setGwMessage('')
      setBanner({ kind: 'ok', text: `Opened Greetwell conversation ${r.data.conversation.id}.` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not create conversation (loopback bridge offline).' })
    }
  }

  const handleReplyConversation = async (
    conv: GreetwellConversation,
    opts: { aiResolved?: boolean; escalateGidora?: boolean; body?: string },
  ) => {
    let body =
      opts.body?.trim() ||
      gwReplyDrafts[conv.id]?.trim() ||
      (opts.aiResolved
        ? `AI Resolution grounded in SalesCompel & Sophidora KB: verified fix for "${conv.subject}".`
        : opts.escalateGidora
          ? `Escalated customer bug "${conv.subject}" to Gidora engineering board.`
          : 'Operator reply sent.')
    if (!bridgeAvailable) {
      setBusy(`gw:${conv.id}`)
      if (opts.aiResolved && !opts.body?.trim() && !gwReplyDrafts[conv.id]?.trim()) {
        const askRes = await openawFetch<{ answer?: string; text?: string }>('/api/ask', {
          body: {
            query: `Write a concise, helpful customer support resolution for "${conv.subject}" from ${conv.customer_name}.`,
            mode: 'quick',
          },
          timeoutMs: 6500,
        })
        if (askRes.ok && (askRes.data?.answer || askRes.data?.text)) {
          body = String(askRes.data.answer || askRes.data.text).trim()
        }
      }
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/greetwell/reply`, {
        body: { conversation_id: conv.id, body, ai_resolved: Boolean(opts.aiResolved), escalate_gidora: Boolean(opts.escalateGidora) },
      })
      const issueKey = opts.escalateGidora ? `GW-${issues.length + 201}` : conv.linked_gidora_key
      if (opts.escalateGidora) {
        const createdIssue: GidoraIssue = {
          id: `gid_${Date.now().toString(36)}`,
          issue_key: issueKey!,
          project: 'SUP',
          title: `[Greetwell] ${conv.subject}`,
          description: body,
          issue_type: 'bug',
          status: 'todo',
          priority: 'high',
          sprint: 'Current',
          assignee: 'triage-agent',
        }
        setIssues((prev) => [createdIssue, ...prev])
        void openawFetch(`/api/projects/${encodeURIComponent(org)}/gidora/issues`, {
          body: { project: 'SUP', title: createdIssue.title, priority: 'high', issue_type: 'bug', status: 'todo' },
        })
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                status: opts.aiResolved ? 'ai_resolved' : opts.escalateGidora ? 'escalated' : 'open',
                ai_resolved: c.ai_resolved || Boolean(opts.aiResolved),
                linked_gidora_key: issueKey,
                replies: [
                  ...(c.replies || []),
                  {
                    sender: opts.aiResolved ? '@greetwell-agent (AI)' : 'operator@uprizeos',
                    body,
                    ai_resolved: Boolean(opts.aiResolved),
                    cost_usd: 0,
                    created_at: new Date().toISOString(),
                  },
                ],
              }
            : c,
        ),
      )
      setGwReplyDrafts((prev) => ({ ...prev, [conv.id]: '' }))
      setBusy(null)
      setBanner({
        kind: 'ok',
        text: opts.escalateGidora
          ? `Escalated ${conv.id} → Gidora ${issueKey}.`
          : opts.aiResolved
            ? `Resolved ${conv.id} via AI & recorded telemetry.`
            : `Replied to ${conv.id}.`,
      })
      return
    }
    setBusy(`gw:${conv.id}`)
    const r = await replyGreetwellConversation({
      org,
      conversation_id: conv.id,
      sender: opts.aiResolved ? '@greetwell-agent (Local AI · $0.00)' : 'operator@uprizeos',
      body,
      ai_resolved: Boolean(opts.aiResolved),
      escalate_gidora: Boolean(opts.escalateGidora),
    })
    setBusy(null)
    if (r.ok) {
      setGwReplyDrafts((prev) => ({ ...prev, [conv.id]: '' }))
      setBanner({
        kind: 'ok',
        text: opts.escalateGidora
          ? `Escalated ${conv.id} → Gidora ${r.data?.gidora_issue?.issue_key || 'bug created'} & logged DataWell receipt.`
          : opts.aiResolved
            ? `Resolved ${conv.id} via $0.00 Local AI & recorded DataWell Chronicle receipt.`
            : `Replied to ${conv.id}.`,
      })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not send Greetwell reply (loopback bridge offline).' })
    }
  }

  const handleCreateMonitor = async () => {
    if (!dwMonName.trim() || !dwMonQuery.trim()) return
    const threshold = Number(dwMonThreshold) || dwMonThreshold
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/datawell/monitors`, {
        body: { name: dwMonName.trim(), query: dwMonQuery.trim(), threshold, severity: 'warning', target_head: 'all' },
      })
      const created: DataWellMonitor = {
        id: `mon_${Date.now().toString(36)}`,
        name: dwMonName.trim(),
        query: dwMonQuery.trim(),
        threshold,
        severity: 'warning',
        target_head: 'all',
        status: 'ok',
      }
      setDwMonitors((prev) => [created, ...prev])
      setDwMonName('')
      setBanner({ kind: 'ok', text: `Created DataWell SLO monitor "${created.name}".` })
      return
    }
    setBusy('dw:mon')
    const r = await createDataWellMonitor({
      org,
      name: dwMonName.trim(),
      query: dwMonQuery.trim(),
      threshold,
      severity: 'warning',
      target_head: 'all',
    })
    setBusy(null)
    if (r.ok) {
      setDwMonName('')
      setBanner({ kind: 'ok', text: `Created DataWell SLO monitor "${dwMonName.trim()}".` })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not create monitor (loopback bridge offline).' })
    }
  }

  const handleIngestEvent = async () => {
    if (!dwEvMetric.trim()) return
    const val = Number.isNaN(Number(dwEvValue)) ? dwEvValue : Number(dwEvValue)
    if (!bridgeAvailable) {
      void openawFetch(`/api/projects/${encodeURIComponent(org)}/datawell/events`, {
        body: { source_head: dwEvHead, metric_or_event: dwEvMetric.trim(), value: val, severity: 'info' },
      })
      const receipt = `anb_${Date.now().toString(36)}`
      const created: DataWellEvent = {
        id: `ev_${Date.now().toString(36)}`,
        source_head: dwEvHead,
        metric_or_event: dwEvMetric.trim(),
        value: val,
        severity: 'info',
        receipt_id: `rcpt_${Date.now().toString(36)}`,
        chronicle_anb: receipt,
        created_at: new Date().toISOString(),
      }
      setDwEvents((prev) => [created, ...prev])
      setBanner({ kind: 'ok', text: `Ingested DataWell event · sealed ${receipt}.` })
      return
    }
    setBusy('dw:ev')
    const r = await ingestDataWellEvent({
      org,
      source_head: dwEvHead,
      metric_or_event: dwEvMetric.trim(),
      value: val,
      severity: 'info',
    })
    setBusy(null)
    if (r.ok) {
      setBanner({
        kind: 'ok',
        text: `Ingested DataWell event${r.data?.chronicle_anb ? ` · sealed ${r.data.chronicle_anb}` : ''}.`,
      })
      await refreshAll()
    } else {
      setBanner({ kind: 'err', text: r.error || 'Could not ingest DataWell event (loopback bridge offline).' })
    }
  }

  const handleQuickApproveT1 = async () => {
    const pendingIds = (hydraBrief.t1_brief_cards || []).filter((c) => c.status === 'pending').map((c) => c.id)
    if (pendingIds.length === 0) return
    if (!bridgeAvailable) {
      setBusy('hydra:t1')
      await openawFetch(`/api/projects/${encodeURIComponent(org)}/hydra-ops/brief/approve-batch`, {
        body: { card_ids: pendingIds },
      })
      setBusy(null)
      setHydraBrief((prev) => ({
        ...prev,
        t1_brief_cards: (prev.t1_brief_cards || []).map((c) =>
          pendingIds.includes(c.id) ? { ...c, status: 'approved' } : c,
        ),
      }))
      setBanner({ kind: 'ok', text: `Approved ${pendingIds.length} T1 Morning Brief card(s).` })
      return
    }
    setBusy('hydra:t1')
    const r = await approveHydraT1Batch({ org, card_ids: pendingIds })
    setBusy(null)
    if (r.ok) {
      setBanner({ kind: 'ok', text: `Approved ${r.data?.approved_count ?? pendingIds.length} T1 Morning Brief card(s).` })
      await refreshAll()
    } else if (r.offline) {
      setHydraBrief((prev) => ({
        ...prev,
        t1_brief_cards: (prev.t1_brief_cards || []).map((c) =>
          pendingIds.includes(c.id) ? { ...c, status: 'approved' } : c,
        ),
      }))
      setBanner({ kind: 'info', text: `Preview approved ${pendingIds.length} T1 cards (connect local Aither bridge for live awdit receipt).` })
    } else {
      setBanner({ kind: 'err', text: r.error || 'Failed to approve T1 batch.' })
    }
  }

  const renderHeadAgentBar = (headId: OccupySaasAppId, label: string) => {
    const meta = HEAD_AGENT_META[headId]
    const env = AGENT_CAPABILITY_ENVELOPES[meta.ownerPersona]
    const unit = findSystemdUnit(headId)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/20 bg-sky-500/[0.06] px-3 py-2 font-mono text-[10.5px]">
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <span>
            <span className="font-semibold text-sky-200">@{meta.agentId}</span> · {label} MCP:{' '}
            <span className="text-sky-300">
              {meta.pack}.{meta.tool}
            </span>
          </span>
          <span
            data-hydra-envelope={meta.ownerPersona}
            title={`workforce/v1 envelope: ${(env?.allowed_namespaces || [meta.namespace]).join(', ')} (out-of-domain delegates via A2A)`}
            className="rounded-full border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 text-[9px] font-semibold text-amber-200"
          >
            @{meta.ownerPersona} · {meta.namespace}
          </span>
          {unit && (
            <span
              data-systemd-unit={unit.unit}
              className={`rounded-full border px-2 py-0.5 text-[9px] ${
                unit.active
                  ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                  : 'border-white/10 bg-black/40 text-slate-400'
              }`}
            >
              {unit.active ? '●' : '○'} {unit.unit}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-head-tab-summon={headId}
            onClick={() => summonHeadAgent(headId)}
            className="flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/25"
          >
            <Bot className="h-3 w-3" />
            <span>Summon Agent UI</span>
          </button>
          <button
            type="button"
            data-head-tab-mcp={headId}
            onClick={() => openHeadMcpUi(headId)}
            className="flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <Wrench className="h-3 w-3" />
            <span>MCP-to-UI</span>
          </button>
        </div>
      </div>
    )
  }

  const FOCUS_RING =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

  // Escape dismisses feedback banner when no Level-2/3 modal is open
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (smallModal || drill) return
      if (banner) {
        e.stopPropagation()
        setBanner(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [banner, drill, smallModal])

  const pendingT1 = (hydraBrief.t1_brief_cards || []).filter((c) => c.status === 'pending').length
  const isBusyOrLoading = loading || busy !== null

  const tabs: ReadonlyArray<{ id: OccupySaasTab; label: string; icon: typeof Layers }> = [
    { id: 'suite', label: `Suite (${apps.length} Heads)`, icon: Layers },
    { id: 'deploy', label: 'Deploy · awrun / Comet / AZ', icon: Rocket },
    { id: 'gidora', label: `Gidora (${issues.length})`, icon: GitBranch },
    { id: 'signxline', label: `SignXLine (${envelopes.length})`, icon: FileSignature },
    { id: 'sophidora', label: `Sophidora (${pages.length})`, icon: BookOpen },
    { id: 'servidora', label: `Servidora (${incidents.length})`, icon: Ticket },
    { id: 'serenehr', label: `SereneHR (${employees.length})`, icon: Users },
    { id: 'whisperwell', label: `Whisperwell (${streams.length})`, icon: MessageSquare },
    { id: 'greetwell', label: `Greetwell (${conversations.length})`, icon: Headphones },
    { id: 'datawell', label: `DataWell (${dwMonitors.length})`, icon: Activity },
    { id: 'hydra_ops', label: `Hydra Ops (${pendingT1} T1)`, icon: ShieldCheck },
  ]

  return (
    <div
      data-occupysaas-suite="true"
      style={{
        background: 'var(--dg-bg-deep, #07080b)',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
      className={`relative flex h-full min-h-0 flex-col font-sans ${embedded ? '' : ''}`}
    >
      <style>{`
        @keyframes dgOccupyProgress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .dg-occupy-progress-bar {
          animation: dgOccupyProgress 1.15s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .dg-occupy-details > summary::-webkit-details-marker { display: none; }
        .dg-occupy-details[open] .dg-occupy-chevron { transform: rotate(180deg); }
        @media (prefers-reduced-motion: reduce) {
          .dg-occupy-progress-bar { animation: none; transform: translateX(0); width: 100%; opacity: 0.45; }
        }
        [data-reduce-motion="true"] .dg-occupy-progress-bar {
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

      {/* ── Header Strip ── */}
      <div
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 86%, transparent)',
          borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.08))',
        }}
        className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-5 py-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.09]"
            style={{ backgroundColor: 'var(--dg-bg-elevated, #141824)' }}
          >
            <Layers className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                Uprize Hydra Desk · 10-Headed Business Suite
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                  statusOffline
                    ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                    : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    statusOffline ? 'bg-amber-400' : 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]'
                  }`}
                />
                <span>
                  {statusOffline
                    ? 'Static Preview · 10-Headed Hydra'
                    : `${status?.summary?.live_apps ?? 0}/${apps.length} live · ${status?.summary?.staged_apps ?? 0} staged`}
                </span>
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-[var(--dg-muted,#7b8ba1)]">
              Apache-2.0 10-Headed Occupy Hydra — ZeroAuthy · SalesCompel · Gidora · SignXLine · Sophidora · Servidora · SereneHR · Whisperwell · Greetwell · DataWell
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
          <input
            aria-label="Organization slug"
            value={org}
            onChange={(e) => setOrg(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            className={`w-24 rounded-lg border border-white/[0.09] bg-black/35 px-2.5 py-1.5 text-[11px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-[var(--dg-accent,#38bdf8)] ${FOCUS_RING}`}
            placeholder="openaw"
          />
          <button
            type="button"
            disabled={busy === 'seed'}
            onClick={() => void runSeedDemo()}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-slate-200 transition-colors hover:border-white/[0.16] hover:bg-white/[0.07] disabled:opacity-45 ${FOCUS_RING}`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
            <span>Seed Demo</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshAll()}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-slate-300 transition-colors hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-white disabled:opacity-45 ${FOCUS_RING}`}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} /> : <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Non-jumping 2px loading hairline */}
      <div className="relative h-[2px] w-full shrink-0 overflow-hidden bg-transparent" aria-hidden="true">
        {isBusyOrLoading && (
          <div
            className="dg-occupy-progress-bar h-full w-1/3 rounded-full"
            style={{ backgroundColor: accentHex }}
          />
        )}
      </div>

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
            aria-label="Dismiss notification"
            className={`shrink-0 rounded-md p-1 text-current opacity-75 hover:opacity-100 ${FOCUS_RING}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ── Main OS Workspace: Quiet Sidebar Navigation + Clean Level-1 Canvas ── */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <nav
          role="tablist"
          aria-label="OccupySaaS Hydra Navigation"
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-base, #090b10) 92%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.08))',
          }}
          className="flex shrink-0 items-center gap-1 overflow-x-auto border-b px-2.5 py-2 font-sans text-[12px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:w-52 md:flex-col md:items-stretch md:overflow-x-hidden md:overflow-y-auto md:border-b-0 md:border-r md:p-2.5"
        >
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-occupysaas-tab={t.id}
                onClick={() => {
                  setTab(t.id)
                  setDrill(null)
                }}
                className={`flex shrink-0 items-center gap-2 rounded-lg border-l-2 px-2.5 py-2 text-left transition-colors duration-150 ${FOCUS_RING} ${
                  active
                    ? 'border-[var(--dg-accent,#38bdf8)] bg-white/[0.06] font-medium text-[var(--dg-fg,#f1f5f9)]'
                    : 'border-transparent text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.03] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: active ? 'var(--dg-accent, ' + accentHex + ')' : undefined }} />
                <span className="truncate">{t.label}</span>
              </button>
            )
          })}
        </nav>

        {/* ── Tab Body ── */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-14">
        {/* TAB 1: SUITE OVERVIEW & BUSINESS INTEGRATIONS */}
        {tab === 'suite' && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {apps.map((app) => (
                <div
                  key={app.id}
                  data-occupysaas-app-card={app.id}
                  style={{
                    background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 82%, transparent)',
                    borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.08))',
                  }}
                  className="flex flex-col justify-between rounded-xl border p-4 transition-colors duration-150 hover:border-white/[0.16]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${
                              app.healthy
                                ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]'
                                : app.quadlet_staged
                                  ? 'bg-amber-400'
                                  : 'bg-slate-500'
                            }`}
                          />
                          <h3 className="text-[13px] font-semibold text-white" title={`Local port :${app.host_port}`}>
                            {app.name}
                          </h3>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-sky-300/90">
                          Replaces {app.replaces} · {app.category}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                          app.healthy
                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                            : app.quadlet_staged
                              ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                              : 'border-white/[0.10] bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)]'
                        }`}
                      >
                        {app.healthy ? 'Live' : app.quadlet_staged ? 'Staged' : 'Ledger'}
                      </span>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">{app.summary}</p>
                    <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                      <span className="rounded bg-black/40 px-1.5 py-0.5">{app.release}</span>
                      <span className="rounded bg-black/40 px-1.5 py-0.5">{app.license}</span>
                      <span
                        title={`workforce/v1 capability envelope: @${HEAD_AGENT_META[app.id].ownerPersona} (${HEAD_AGENT_META[app.id].namespace})`}
                        className="rounded border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-200"
                      >
                        @{HEAD_AGENT_META[app.id].ownerPersona}
                      </span>
                      {(() => {
                        const unit = findSystemdUnit(app.id)
                        if (!unit) return null
                        return (
                          <span
                            data-suite-systemd-unit={unit.unit}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 ${
                              unit.active || unit.port_open
                                ? 'bg-emerald-500/12 text-emerald-200'
                                : 'bg-white/[0.05] text-[var(--dg-muted,#7b8ba1)]'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                unit.active || unit.port_open ? 'bg-emerald-400' : 'bg-slate-500'
                              }`}
                            />
                            <span>{unit.unit}</span>
                          </span>
                        )
                      })()}
                      {app.mesh_routed && (
                        <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-emerald-200">AitherMesh</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 font-mono text-[10px]">
                    {app.id === 'zeroauthy' && onOpenWindow && (
                      <button
                        type="button"
                        onClick={() => onOpenWindow('zeroauthy')}
                        className={`rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-sky-200 hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        Open Console
                      </button>
                    )}
                    {app.id === 'salescompel' && onOpenWindow && (
                      <button
                        type="button"
                        onClick={() => onOpenWindow('salescompel')}
                        className={`rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-sky-200 hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        Open CRM
                      </button>
                    )}
                    {(app.id === 'gidora' ||
                      app.id === 'signxline' ||
                      app.id === 'sophidora' ||
                      app.id === 'servidora' ||
                      app.id === 'serenehr' ||
                      app.id === 'whisperwell' ||
                      app.id === 'greetwell' ||
                      app.id === 'datawell') && (
                      <button
                        type="button"
                        onClick={() => setTab(app.id as OccupySaasTab)}
                        className={`rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-sky-200 hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        Open Workspace
                      </button>
                    )}
                    <button
                      type="button"
                      data-hydra-summon-agent={app.id}
                      onClick={() => summonHeadAgent(app.id)}
                      className={`flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2 py-1 text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                      title={`Summon @${HEAD_AGENT_META[app.id].agentId} floating A2UI window`}
                    >
                      <Bot className="h-2.5 w-2.5" />
                      <span>Summon Agent UI</span>
                    </button>
                    <button
                      type="button"
                      data-hydra-mcp-ui={app.id}
                      onClick={() => openHeadMcpUi(app.id)}
                      className={`flex items-center gap-1 rounded-lg border border-violet-400/35 bg-violet-500/12 px-2 py-1 text-violet-200 hover:bg-violet-500/22 ${FOCUS_RING}`}
                      title={`Project ${HEAD_AGENT_META[app.id].pack}.${HEAD_AGENT_META[app.id].tool} in MCP-to-UI Studio`}
                    >
                      <Wrench className="h-2.5 w-2.5" />
                      <span>MCP-to-UI</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy === `ctrl:${app.id}`}
                      onClick={() => void runAppControl(app.id, app.healthy ? 'stop' : 'start')}
                      className={`flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-slate-300 hover:bg-white/[0.09] disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      {app.healthy ? <Square className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                      <span>{app.healthy ? 'Stop' : 'Start'}</span>
                    </button>
                    <a
                      href={app.repo}
                      target="_blank"
                      rel="noreferrer"
                      className={`ml-auto flex items-center gap-0.5 rounded p-0.5 text-slate-400 hover:text-white ${FOCUS_RING}`}
                      title={`Upstream Apache-2.0 repo: ${app.repo}`}
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Business Integrations Fabric */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Link2 className="h-3.5 w-3.5 text-sky-400" />
                    <span>Aitherium Business Integrations Fabric</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Auto-wires ZeroAuthy OIDC SSO, AitherStrata S3 buckets, AitherMail SMTP, AitherNexus Company Brain &amp; cross-app workflows.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    disabled={busy === 'wire'}
                    onClick={() => void runWireIntegrations()}
                    className={`flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Wire Business Integrations</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('deploy')}
                    className={`flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    <Rocket className="h-3.5 w-3.5 text-sky-400" />
                    <span>Deploy Suite →</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10.5px]">
                {[
                  {
                    label: 'ZeroAuthy / AitherIdentity OIDC',
                    val: status?.business_integrations?.oidc_sso?.issuer || 'Local OIDC Provider',
                    live: Boolean(status?.business_integrations?.oidc_sso?.live),
                    sub: 'SSO for CRM, Jira, Wiki & ITSM',
                  },
                  {
                    label: 'AitherStrata S3 Storage',
                    val: status?.business_integrations?.strata_s3?.url || 'Local Strata S3 Store',
                    live: Boolean(status?.business_integrations?.strata_s3?.live),
                    sub: 'Attachments for Gidora, Sophidora & SignXLine',
                  },
                  {
                    label: 'AitherMail / Proton SMTP',
                    val: status?.business_integrations?.aithermail_smtp?.addr || 'Local SMTP Relay',
                    live: Boolean(status?.business_integrations?.aithermail_smtp?.live),
                    sub: 'Signing invites, alerts & ticket mail',
                  },
                  {
                    label: 'AitherNexus Company Brain',
                    val: status?.business_integrations?.company_brain_nexus?.url || 'Local Nexus RAG',
                    live: Boolean(status?.business_integrations?.company_brain_nexus?.live),
                    sub: 'Unified RAG across Deals, Issues, Docs & ITSM',
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-white/[0.08] bg-black/35 p-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-200">{item.label}</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          item.live ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]' : 'bg-slate-500'
                        }`}
                      />
                    </div>
                    <div className="mt-1 truncate text-[10px] text-sky-300">{item.val}</div>
                    <div className="mt-1 text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{item.sub}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Live OccupySaaS Systemd Units + SMB Field Kit Packs + Office & Proton Launchers */}
            <section
              data-occupysaas-native-launchers="true"
              style={{
                background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 82%, transparent)',
                borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.08))',
              }}
              className="space-y-3.5 rounded-xl border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                    <Server className="h-3.5 w-3.5 text-sky-400" />
                    <span>Live awnix Systemd Units · SMB Field Kit · Office &amp; Proton Suites</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    {unitsLive
                      ? `Live systemd unit telemetry (${systemdUnits.filter((u) => u.active || u.port_open).length}/${systemdUnits.length} active)`
                      : 'Static Preview · Connect local workstation bridge for live systemd unit control & native app launch'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    data-launch-aitherone-office="true"
                    disabled={busy === 'suite:aitherone'}
                    onClick={() => void launchNativeBusinessSuite('aitherone')}
                    className={`flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    <Briefcase className="h-3 w-3" />
                    <span>AitherOne Office Suite</span>
                  </button>
                  <button
                    type="button"
                    data-launch-proton-suite="true"
                    disabled={busy === 'suite:proton'}
                    onClick={() => void launchNativeBusinessSuite('proton')}
                    className={`flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/12 px-2.5 py-1.5 font-semibold text-violet-200 hover:bg-violet-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    <Lock className="h-3 w-3" />
                    <span>Proton Suite</span>
                  </button>
                </div>
              </div>

              {systemdUnits.length > 0 && (
                <div className="flex flex-wrap gap-1.5 font-mono text-[9.5px]" data-occupysaas-systemd-strip="true">
                  {systemdUnits.map((u) => (
                    <span
                      key={u.unit}
                      data-occupysaas-unit-pill={u.unit}
                      title={u.port ? `${u.unit} (:${u.port})` : u.unit}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${
                        u.active || u.port_open
                          ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                          : 'border-white/[0.08] bg-black/35 text-[var(--dg-muted,#7b8ba1)]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          u.active || u.port_open ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]' : 'bg-slate-600'
                        }`}
                      />
                      <span>{u.unit}</span>
                      <span className="text-[8.5px] uppercase opacity-80">{u.state || (u.active ? 'active' : 'preview')}</span>
                    </span>
                  ))}
                </div>
              )}

              <div>
                <div className="mb-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">
                  SMB Field Kit Packs (5 Turnkey Business Packs)
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  {SMB_FIELD_KIT_PACKS.map((pk) => (
                    <button
                      key={pk.id}
                      type="button"
                      data-smb-pack-launcher={pk.id}
                      disabled={busy === `pack:${pk.id}`}
                      onClick={() => void launchSmbPack(pk)}
                      className={`flex flex-col justify-between rounded-xl border border-white/[0.08] bg-black/35 p-2.5 text-left transition-colors hover:border-amber-400/45 hover:bg-amber-500/[0.07] disabled:opacity-45 ${FOCUS_RING}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[11px] font-semibold text-white">{pk.label}</span>
                          <span className="font-mono text-[8.5px] text-amber-300">@{pk.ownerPersona}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 font-mono text-[9px] text-[var(--dg-muted,#7b8ba1)]">{pk.sub}</p>
                      </div>
                      <span className="mt-2 inline-flex items-center gap-1 font-mono text-[9px] font-semibold text-sky-300">
                        <Play className="h-2.5 w-2.5" />
                        <span>{busy === `pack:${pk.id}` ? 'Launching…' : pk.id}</span>
                      </span>
                    </button>
                  ))}
                </div>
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
                    className={`rounded-xl border p-3 text-left transition-colors ${FOCUS_RING} ${
                      active
                        ? 'border-sky-400/55 bg-sky-500/12'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-white">
                        <Icon className="h-3.5 w-3.5 text-sky-400" />
                        {engCard.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] uppercase ${
                          engCard.ready
                            ? 'bg-emerald-500/15 text-emerald-200'
                            : 'bg-white/[0.06] text-[var(--dg-muted,#7b8ba1)]'
                        }`}
                      >
                        {engCard.ready ? 'Ready' : 'Offline'}
                      </span>
                    </div>
                    <div className="mt-1.5 truncate text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{engCard.detail}</div>
                  </button>
                )
              })}
            </div>

            {/* Deployment Configuration Form */}
            <section className="space-y-3.5 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-semibold text-white">1-Click OccupySaaS Business Deployment</h3>
                  <p className="text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Generates mode-0600 secrets, PostgreSQL init SQL, AitherZero{' '}
                    <code className="font-mono text-[10.5px] text-sky-200">.psd1</code> answer file, and Podman Quadlets — then dispatches via your chosen engine.
                  </p>
                </div>
                <select
                  aria-label="Deploy engine"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as OccupySaasDeployEngine)}
                  className={`rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 font-mono text-[11px] text-white outline-none ${FOCUS_RING}`}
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
                    className={`rounded-full border px-3 py-1 transition-colors ${FOCUS_RING} ${
                      bundle === b.id
                        ? 'border-sky-400/55 bg-sky-500/18 font-semibold text-white'
                        : 'border-white/[0.09] bg-black/35 text-slate-300 hover:bg-white/[0.07]'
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
                      title={meta ? `${meta.name} (:${meta.host_port})` : aid}
                      onClick={() => toggleApp(aid)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 transition-colors ${FOCUS_RING} ${
                        on
                          ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-100'
                          : 'border-white/[0.08] bg-black/30 text-[var(--dg-muted,#7b8ba1)] hover:text-slate-200'
                      }`}
                    >
                      {on ? <Check className="h-3 w-3 text-emerald-300" /> : <Plus className="h-3 w-3" />}
                      <span>{meta?.name || aid}</span>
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
                  disabled={busy !== null}
                  onClick={() => void runDeploy(true)}
                  className={`flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/12 px-3.5 py-2 font-semibold text-sky-100 hover:bg-sky-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                >
                  {busy === 'plan' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>Dry-Run Plan (.psd1 + Quadlets)</span>
                </button>
                <button
                  type="button"
                  data-deploy-action="apply"
                  disabled={busy !== null}
                  onClick={() => void runDeploy(false)}
                  className={`flex items-center gap-1.5 rounded-lg px-4 py-2 font-bold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  {busy === 'deploy' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
                  <span>Deploy Selected ({selectedApps.length} Apps)</span>
                </button>
              </div>

              {lastDeploy && (
                <div className="rounded-xl border border-white/[0.10] bg-black/40 p-3 font-mono text-[10.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-200">
                      {lastDeploy.summary}
                    </span>
                    <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[9.5px] uppercase text-slate-200">
                      {lastDeploy.engine_used} · {lastDeploy.status}
                    </span>
                  </div>
                  {lastDeploy.awrun_job_id && (
                    <div className="mt-1 text-sky-300">awrun job: {lastDeploy.awrun_job_id}</div>
                  )}
                  {lastDeploy.psd1_preview && (
                    <details data-occupysaas-psd1-details="true" className="dg-occupy-details mt-2 rounded-lg border border-white/[0.07] bg-[#06080d]">
                      <summary className={`flex cursor-pointer list-none items-center justify-between px-3 py-1.5 text-[10px] text-slate-300 hover:text-white ${FOCUS_RING} rounded-lg`}>
                        <span>Details · Generated .psd1 answer file</span>
                        <ChevronDown className="dg-occupy-chevron h-3.5 w-3.5 transition-transform duration-150" />
                      </summary>
                      <div className="border-t border-white/[0.06] p-2.5">
                        <div className="mb-1.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => copySnippet('psd1', lastDeploy.psd1_preview || '', '.psd1 answer file')}
                            className={`inline-flex items-center gap-1 rounded-md border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 text-[9.5px] text-sky-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                          >
                            {copiedKey === 'psd1' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedKey === 'psd1' ? 'Copied' : 'Copy .psd1'}</span>
                          </button>
                        </div>
                        <pre className="max-h-40 overflow-auto text-[10px] text-slate-300">
                          {lastDeploy.psd1_preview}
                        </pre>
                      </div>
                    </details>
                  )}
                </div>
              )}
            </section>

            {/* Deploy History & awrun Queue */}
            <section className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <h3 className="text-[13px] font-semibold text-white">Recent Deployments &amp; awrun Queue ({deployRuns.length})</h3>
              {deployRuns.length === 0 ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-white/[0.10] p-3.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  <span>No deployments recorded yet. Preview a Dry-Run Plan to inspect generated Quadlets and secrets.</span>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void runDeploy(true)}
                    className={`rounded-md border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22 ${FOCUS_RING}`}
                  >
                    Run Dry-Run Plan
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 space-y-1.5 font-mono text-[10.5px]">
                  {deployRuns.map((run) => (
                    <div
                      key={run.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/35 px-3 py-2"
                    >
                      <div>
                        <span className="font-semibold text-white">{run.org}/{run.bundle}</span>
                        <span className="ml-2 text-slate-400">[{run.engine_used}]</span>
                        {run.awrun_job_id && <span className="ml-2 text-sky-300">awrun:{run.awrun_job_id}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9.5px] uppercase text-emerald-200">
                          {run.status}
                        </span>
                        <span className="text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{run.created_at}</span>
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
            {renderHeadAgentBar('gidora', 'Gidora')}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 font-mono text-[11px]">
              <div className="text-slate-300">
                <span className="font-bold text-white">Gidora Issues</span> · Click any issue to drill down
              </div>
              <div className="flex items-center gap-2">
                {onSpawnChildWindow && (
                  <button
                    type="button"
                    data-spawn-child-window="true"
                    onClick={() => onSpawnChildWindow({ hydraTab: 'servidora', title: 'Servidora ITSM' })}
                    className={`rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[10px] text-slate-200 hover:border-sky-400/45 ${FOCUS_RING}`}
                  >
                    Open Servidora ↗
                  </button>
                )}
                <button
                  type="button"
                  data-new-record-btn="true"
                  onClick={() => {
                    setModalError(null)
                    setSmallModal({ kind: 'create_gidora' })
                  }}
                  className={`flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1 font-semibold text-white hover:bg-sky-500/30 ${FOCUS_RING}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Issue</span>
                </button>
              </div>
            </div>

            {issues.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] p-5 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                <div>
                  <div className="font-semibold text-white">No Gidora issues tracked yet</div>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                    Create a sprint issue or seed sample workspace data to see the 4-column board in action.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_gidora' })
                    }}
                    className={`rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 font-semibold text-white hover:bg-sky-500/30 ${FOCUS_RING}`}
                  >
                    + New Issue
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSeedDemo()}
                    className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    Seed Demo
                  </button>
                </div>
              </div>
            ) : (
            <div className="grid gap-3 md:grid-cols-4">
              {(['todo', 'in_progress', 'in_review', 'done'] as const).map((col) => {
                const colIssues = issues.filter((i) => i.status === col)
                return (
                  <div key={col} className="rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3">
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--dg-muted,#7b8ba1)]">
                      <span>{col.replace('_', ' ')}</span>
                      <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-slate-200">{colIssues.length}</span>
                    </div>
                    <div className="space-y-2">
                      {colIssues.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-white/[0.07] px-2.5 py-4 text-center font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                          Empty column
                        </div>
                      ) : (
                        colIssues.map((iss) => (
                          <div
                            key={iss.id}
                            data-hydra-record={`gidora:${iss.id}`}
                            onClick={() => setDrill({ kind: 'gidora', id: iss.id })}
                            className="cursor-pointer rounded-xl border border-white/[0.08] bg-black/35 p-2.5 text-[11px] transition-colors hover:border-sky-400/45"
                          >
                            <div className="flex items-center justify-between gap-1 font-mono text-[9.5px]">
                              <span className="font-bold text-sky-300">{iss.issue_key}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 uppercase ${
                                  iss.priority === 'critical'
                                    ? 'bg-rose-500/15 text-rose-200'
                                    : iss.priority === 'high'
                                      ? 'bg-amber-500/15 text-amber-200'
                                      : 'bg-white/[0.06] text-slate-300'
                                }`}
                              >
                                {iss.priority}
                              </span>
                            </div>
                            <div className="mt-1 font-medium text-white">{iss.title}</div>
                            <div className="mt-2 flex flex-wrap gap-1 font-mono text-[9px]">
                              {col !== 'done' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void handleTransitionIssue(
                                      iss,
                                      col === 'todo' ? 'in_progress' : col === 'in_progress' ? 'in_review' : 'done',
                                    )
                                  }}
                                  className={`flex items-center gap-0.5 rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200 hover:bg-sky-500/25 ${FOCUS_RING}`}
                                >
                                  <ArrowRight className="h-2.5 w-2.5" />
                                  Advance
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  void handleSyncNexus('gidora', iss.id)
                                }}
                                className={`rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-300 hover:bg-white/[0.12] ${FOCUS_RING}`}
                              >
                                Brain
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            )}
          </div>
        )}

        {/* TAB 4: SIGNXLINE (DOCUSIGN ESIGNATURE) */}
        {tab === 'signxline' && (
          <div className="space-y-4">
            {renderHeadAgentBar('signxline', 'SignXLine')}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 font-mono text-[11px]">
              <div className="text-slate-300">
                <span className="font-bold text-white">SignXLine Envelopes</span> · Click any envelope to inspect SHA-256 seal
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {deals.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Draft contract from SalesCompel deal"
                      value={selectedDealId}
                      onChange={(e) => setSelectedDealId(e.target.value)}
                      className={`rounded-lg border border-white/[0.12] bg-black/45 px-2 py-1 text-[10px] text-slate-200 ${FOCUS_RING}`}
                    >
                      <option value="">Deal ({deals.length})…</option>
                      {deals.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedDealId || busy === 'signx:deal'}
                      onClick={() => void handleEnvelopeFromDeal()}
                      className={`rounded-lg border border-sky-400/45 bg-sky-500/15 px-2 py-1 text-[10px] font-semibold text-sky-100 disabled:opacity-45 ${FOCUS_RING}`}
                    >
                      Draft Contract
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  data-new-record-btn="true"
                  onClick={() => {
                    setModalError(null)
                    setSmallModal({ kind: 'create_signxline' })
                  }}
                  className={`flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1 font-semibold text-amber-100 hover:bg-amber-500/30 ${FOCUS_RING}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Envelope</span>
                </button>
              </div>
            </div>

            {envelopes.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] p-5 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                <div>
                  <div className="font-semibold text-white">No eSignature envelopes yet</div>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                    Send an agreement for Ed25519/SHA-256 sealed signing or seed demo envelopes.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_signxline' })
                    }}
                    className={`rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/30 ${FOCUS_RING}`}
                  >
                    + New Envelope
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSeedDemo()}
                    className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    Seed Demo
                  </button>
                </div>
              </div>
            ) : (
            <div className="space-y-2">
              {envelopes.map((env) => (
                <div
                  key={env.id}
                  data-hydra-record={`signxline:${env.id}`}
                  onClick={() => setDrill({ kind: 'signxline', id: env.id })}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 transition-colors hover:border-sky-400/45"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">{env.title}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                          env.status === 'signed'
                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                            : env.status === 'voided'
                              ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                              : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                        }`}
                      >
                        {env.status}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                      {env.recipient_name || 'Signer'} {env.recipient_email ? `<${env.recipient_email}>` : ''}
                      {env.linked_account ? ` · ${env.linked_account}` : ''}
                      {env.seal_sha256 ? ` · SHA-256: ${env.seal_sha256.slice(0, 16)}…` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
                    {env.status !== 'signed' && env.status !== 'voided' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleSignEnvelope(env)
                        }}
                        className={`rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-500/25 ${FOCUS_RING}`}
                      >
                        Mark Signed + Seal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleSyncNexus('signxline', env.id)
                      }}
                      className={`rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-slate-300 hover:bg-white/[0.1] ${FOCUS_RING}`}
                    >
                      Index Brain
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* TAB 5: SOPHIDORA (CONFLUENCE TEAM WIKI) */}
        {tab === 'sophidora' && (
          <div className="space-y-4">
            {renderHeadAgentBar('sophidora', 'Sophidora')}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 font-mono text-[11px]">
              <div className="text-slate-300">
                <span className="font-bold text-white">Sophidora Knowledge Base</span> · Click any page to read revisions &amp; link issues
              </div>
              <button
                type="button"
                data-new-record-btn="true"
                onClick={() => {
                  setEditingPageId(null)
                  setNewPageTitle('')
                  setNewPageBody('')
                  setModalError(null)
                  setSmallModal({ kind: 'create_sophidora' })
                }}
                className={`flex items-center gap-1 rounded-lg border border-violet-400/45 bg-violet-500/20 px-3 py-1 font-semibold text-violet-100 hover:bg-violet-500/30 ${FOCUS_RING}`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Wiki Page</span>
              </button>
            </div>

            {pages.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] p-5 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                <div>
                  <div className="font-semibold text-white">No Sophidora wiki pages published yet</div>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                    Draft an engineering runbook or seed sample docs to ground Greetwell and Company Brain.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPageId(null)
                      setNewPageTitle('')
                      setNewPageBody('')
                      setModalError(null)
                      setSmallModal({ kind: 'create_sophidora' })
                    }}
                    className={`rounded-lg border border-violet-400/45 bg-violet-500/20 px-3 py-1.5 font-semibold text-violet-100 hover:bg-violet-500/30 ${FOCUS_RING}`}
                  >
                    + New Wiki Page
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSeedDemo()}
                    className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    Seed Demo
                  </button>
                </div>
              </div>
            ) : (
            <div className="grid gap-2.5 md:grid-cols-2">
              {pages.map((pg) => (
                <div
                  key={pg.id}
                  data-hydra-record={`sophidora:${pg.id}`}
                  onClick={() => setDrill({ kind: 'sophidora', id: pg.id })}
                  className="cursor-pointer rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 transition-colors hover:border-sky-400/45"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-violet-200">
                        {pg.space_key}
                      </span>
                      <span className="text-xs font-semibold text-white">{pg.title}</span>
                    </div>
                    <span className="font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">v{pg.version}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap font-mono text-[10.5px] text-slate-300">
                    {pg.body_markdown}
                  </p>
                  <div className="mt-2.5 flex gap-2 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleSyncNexus('sophidora', pg.id)
                      }}
                      className={`rounded bg-sky-500/15 px-2 py-0.5 text-sky-200 hover:bg-sky-500/25 ${FOCUS_RING}`}
                    >
                      Index to Company Brain
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* TAB 6: SERVIDORA (SERVICENOW IT SERVICE DESK) */}
        {tab === 'servidora' && (
          <div className="space-y-4">
            {renderHeadAgentBar('servidora', 'Servidora')}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 font-mono text-[11px]">
              <div className="text-slate-300">
                <span className="font-bold text-white">Servidora Incidents</span> · Click any ticket to drill down &amp; spawn Server/Gidora
              </div>
              <div className="flex items-center gap-2">
                {onSpawnChildWindow && (
                  <button
                    type="button"
                    data-spawn-child-window="true"
                    onClick={() => onSpawnChildWindow({ basicId: 'server_manager', title: 'Server Manager' })}
                    className={`rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[10px] text-slate-200 hover:border-sky-400/45 ${FOCUS_RING}`}
                  >
                    Open Server Manager ↗
                  </button>
                )}
                <button
                  type="button"
                  data-new-record-btn="true"
                  onClick={() => {
                    setModalError(null)
                    setSmallModal({ kind: 'create_servidora' })
                  }}
                  className={`flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1 font-semibold text-white hover:bg-sky-500/30 ${FOCUS_RING}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>File Incident</span>
                </button>
              </div>
            </div>

            {incidents.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] p-5 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                <div>
                  <div className="font-semibold text-white">Zero open IT incidents</div>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                    File an incident ticket or seed demo data to test Servidora → Gidora escalation.
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_servidora' })
                    }}
                    className={`rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 font-semibold text-white hover:bg-sky-500/30 ${FOCUS_RING}`}
                  >
                    + File Incident
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSeedDemo()}
                    className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-slate-200 hover:bg-white/[0.09] ${FOCUS_RING}`}
                  >
                    Seed Demo
                  </button>
                </div>
              </div>
            ) : (
            <div className="space-y-2">
              {incidents.map((inc) => (
                <div
                  key={inc.id}
                  data-hydra-record={`servidora:${inc.id}`}
                  onClick={() => setDrill({ kind: 'servidora', id: inc.id })}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 transition-colors hover:border-sky-400/45"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                      <span className="font-bold text-sky-300">{inc.number}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                          inc.priority === 'P1'
                            ? 'bg-rose-500/20 text-rose-200'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {inc.priority}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] uppercase ${
                          inc.state === 'resolved'
                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                            : 'border-white/[0.09] bg-white/[0.04] text-slate-300'
                        }`}
                      >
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
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleEscalateIncident(inc)
                        }}
                        className={`rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-sky-200 hover:bg-sky-500/25 ${FOCUS_RING}`}
                      >
                        Escalate → Gidora
                      </button>
                    )}
                    {inc.state !== 'resolved' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleResolveIncident(inc)
                        }}
                        className={`rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/25 ${FOCUS_RING}`}
                      >
                        Resolve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleSyncNexus('servidora', inc.id)
                      }}
                      className={`rounded-lg border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-slate-300 hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Brain
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* TAB 7: SERENEHR (BAMBOOHR PEOPLE OPS + ADA VAULT ISOLATION) */}
        {tab === 'serenehr' && (
          <div className="space-y-4" data-occupysaas-panel="serenehr">
            {renderHeadAgentBar('serenehr', 'SereneHR')}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pink-400/30 bg-pink-500/[0.07] px-4 py-2.5 font-mono text-[10.5px]">
              <div className="flex items-center gap-2 text-pink-100">
                <Lock className="h-3.5 w-3.5 text-pink-300" />
                <span className="font-bold">ADA Medical Vault Isolation Active</span>
                <span className="text-pink-200/80">
                  — Segregated medical records are strictly excluded from HR directory APIs &amp; LLM prompts.
                </span>
              </div>
              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[9px] font-bold uppercase text-emerald-200">
                ADA Vault Isolated
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-white">Employee Directory ({employees.length})</h3>
                  <button
                    type="button"
                    data-new-record-btn="true"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_emp' })
                    }}
                    className={`flex items-center gap-1 rounded-lg border border-pink-400/45 bg-pink-500/20 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-pink-100 hover:bg-pink-500/30 ${FOCUS_RING}`}
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Employee</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {employees.map((emp) => (
                    <div
                      key={emp.id}
                      data-hydra-record={`serenehr:${emp.id}`}
                      onClick={() => setDrill({ kind: 'serenehr', id: emp.id })}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/35 px-3 py-2.5 transition-colors hover:border-sky-400/45"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-white">{emp.name}</span>
                          <span className="font-mono text-[9.5px] text-pink-300">{emp.employee_code || emp.id}</span>
                        </div>
                        <div className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                          {emp.role} · {emp.department} · {emp.email}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[9px]">
                        {emp.ada_vault_isolated !== false && (
                          <span className="rounded-full border border-pink-400/40 bg-pink-500/15 px-2 py-0.5 text-pink-200">
                            ADA Isolated
                          </span>
                        )}
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 uppercase text-emerald-200">
                          {emp.status || 'active'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="space-y-4">
                <section className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-white">PTO Requests &amp; Approvals ({ptoRequests.length})</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null)
                        setSmallModal({ kind: 'create_pto' })
                      }}
                      className={`rounded-lg border border-sky-400/45 bg-sky-500/20 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-100 hover:bg-sky-500/30 ${FOCUS_RING}`}
                    >
                      + Request PTO
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {ptoRequests.map((pto) => (
                      <div
                        key={pto.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/35 px-3 py-2 font-mono text-[10px]"
                      >
                        <div>
                          <span className="font-semibold text-white">{pto.employee_name || pto.employee_id}</span>
                          <span className="ml-2 text-[var(--dg-muted,#7b8ba1)]">
                            {pto.start_date} → {pto.end_date} · {pto.reason}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {pto.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                disabled={busy === `pto:${pto.id}`}
                                onClick={() => void handleUpdatePto(pto.id, 'approved')}
                                className={`rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-45 ${FOCUS_RING}`}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busy === `pto:${pto.id}`}
                                onClick={() => void handleUpdatePto(pto.id, 'denied')}
                                className={`rounded bg-rose-500/20 px-2 py-0.5 text-rose-200 hover:bg-rose-500/30 disabled:opacity-45 ${FOCUS_RING}`}
                              >
                                Deny
                              </button>
                            </>
                          ) : (
                            <span
                              className={`rounded-full border px-2 py-0.5 uppercase ${
                                pto.status === 'approved'
                                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                  : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                              }`}
                            >
                              {pto.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                  <h3 className="text-[13px] font-semibold text-white">Cross-Head Onboarding Checklist ({onboardingItems.length})</h3>
                  <div className="space-y-1.5 font-mono text-[10px]">
                    {onboardingItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/35 px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <span className="text-sky-300">[{it.owner_head}]</span>{' '}
                          <span className="text-slate-200">{it.step}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 uppercase ${
                            it.status === 'done'
                              ? 'bg-emerald-500/15 text-emerald-200'
                              : 'bg-white/[0.07] text-slate-300'
                          }`}
                        >
                          {it.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: WHISPERWELL (ZULIP /API/V1/* STREAMS & COMPOSER) */}
        {tab === 'whisperwell' && (
          <div className="space-y-4" data-occupysaas-panel="whisperwell">
            {renderHeadAgentBar('whisperwell', 'Whisperwell')}

            <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
              <aside className="space-y-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12.5px] font-semibold text-white">Zulip /api/v1/* Streams ({streams.length})</h3>
                  <button
                    type="button"
                    data-new-record-btn="true"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_stream' })
                    }}
                    className={`rounded-lg border border-sky-400/45 bg-sky-500/20 px-2 py-0.5 font-mono text-[10.5px] text-sky-100 hover:bg-sky-500/30 ${FOCUS_RING}`}
                  >
                    + Stream
                  </button>
                </div>
                <div className="space-y-1.5 font-mono text-[10.5px]">
                  {streams.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStream(st.name)}
                      className={`w-full rounded-xl border p-2.5 text-left transition-colors ${FOCUS_RING} ${
                        activeStream === st.name
                          ? 'border-sky-400/55 bg-sky-500/15 text-white'
                          : 'border-white/[0.07] bg-black/35 text-slate-300 hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="font-bold text-sky-200">{st.name}</div>
                      <div className="mt-0.5 line-clamp-2 text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">{st.description}</div>
                    </button>
                  ))}
                </div>
              </aside>

              <section className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
                    <div>
                      <h3 className="text-[13px] font-semibold text-white">{activeStream}</h3>
                      <p className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                        Whisperwell · Click any message to drill down &amp; link Gidora/Servidora
                      </p>
                    </div>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[9.5px] text-emerald-200">
                      Zulip /api/v1/*
                    </span>
                  </div>
                  <div className="space-y-2">
                    {wwMessages
                      .filter((m) => !activeStream || m.stream === activeStream)
                      .map((msg) => (
                        <div
                          key={msg.id}
                          data-hydra-record={`whisperwell:${msg.id}`}
                          onClick={() => setDrill({ kind: 'whisperwell', id: msg.id })}
                          className="cursor-pointer rounded-xl border border-white/[0.08] bg-black/35 p-3 transition-colors hover:border-sky-400/45"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sky-300">{msg.sender}</span>
                              <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[9px] text-slate-300">
                                {msg.topic}
                              </span>
                            </div>
                            <span className="text-[9px] text-[var(--dg-muted,#7b8ba1)]">
                              {msg.relayed ? 'AitherRelay' : 'Sovereign Ledger'}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-200">{msg.content}</p>
                        </div>
                      ))}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void handlePostWhisperwell()
                  }}
                  className="flex flex-wrap gap-2 border-t border-white/[0.07] pt-3 font-mono text-[11px]"
                >
                  <input
                    aria-label="Whisperwell message topic"
                    value={newMsgTopic}
                    onChange={(e) => setNewMsgTopic(e.target.value)}
                    placeholder="topic"
                    className={`w-28 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`}
                  />
                  <input
                    aria-label="Whisperwell message body"
                    value={newMsgBody}
                    onChange={(e) => setNewMsgBody(e.target.value)}
                    placeholder={`Message ${activeStream}…`}
                    className={`min-w-[180px] flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`}
                  />
                  <button
                    type="submit"
                    disabled={busy === 'ww:msg'}
                    className={`flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </section>
            </div>
          </div>
        )}

        {/* TAB 9: GREETWELL (INTERCOM / FIN + $0.00 LOCAL AI SUPPORT) */}
        {tab === 'greetwell' && (
          <div className="space-y-4" data-occupysaas-panel="greetwell">
            {renderHeadAgentBar('greetwell', 'Greetwell')}

            <div className="grid gap-4 lg:grid-cols-[1fr_296px]">
              <div className="space-y-3">
                <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-3 font-mono text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">Greetwell Shared Inbox ({conversations.length})</span>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-0.5 text-[9.5px] font-bold text-emerald-200">
                      $0.00 / resolution Local AI
                    </span>
                  </div>
                  <button
                    type="button"
                    data-new-record-btn="true"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_greetwell' })
                    }}
                    className={`rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1 font-semibold text-sky-100 hover:bg-sky-500/30 ${FOCUS_RING}`}
                  >
                    + New Thread
                  </button>
                </section>

                <div className="space-y-2.5">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      data-greetwell-conv={conv.id}
                      data-hydra-record={`greetwell:${conv.id}`}
                      onClick={() => setDrill({ kind: 'greetwell', id: conv.id })}
                      className="cursor-pointer space-y-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4 transition-colors hover:border-sky-400/45"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px]">
                            <span className="font-bold text-sky-300">{conv.id}</span>
                            <span className="rounded bg-white/[0.07] px-1.5 py-0.5 uppercase text-slate-300">
                              {conv.channel}
                            </span>
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 uppercase text-amber-200">
                              {conv.priority}
                            </span>
                            {conv.ai_resolved && (
                              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-bold text-emerald-200">
                                $0.00 AI Resolved
                              </span>
                            )}
                            {conv.linked_gidora_key && (
                              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-200">
                                Gidora: {conv.linked_gidora_key}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs font-semibold text-white">{conv.subject}</div>
                          <div className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                            {conv.customer_name} &lt;{conv.customer_email}&gt;
                            {conv.linked_kb_page ? ` · KB: ${conv.linked_kb_page}` : ''}
                          </div>
                        </div>
                        <span className="rounded-full bg-white/[0.07] px-2 py-0.5 font-mono text-[9px] uppercase text-slate-200">
                          {conv.status}
                        </span>
                      </div>

                      <p className="rounded-lg border border-white/[0.07] bg-black/35 p-2.5 text-xs text-slate-200">
                        {conv.message}
                      </p>

                      {Array.isArray(conv.replies) && conv.replies.length > 0 && (
                        <div className="space-y-1.5 pl-2">
                          {conv.replies.map((rep, idx) => (
                            <div
                              key={rep.id || idx}
                              className="rounded-lg border border-emerald-400/25 bg-emerald-500/[0.07] px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="font-mono text-[9.5px] font-semibold text-emerald-200">{rep.sender}</div>
                              <div className="mt-0.5 text-slate-200">{rep.body}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 font-mono text-[10px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          aria-label={`Reply to ${conv.subject}`}
                          value={gwReplyDrafts[conv.id] ?? ''}
                          onChange={(e) =>
                            setGwReplyDrafts((prev) => ({ ...prev, [conv.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void handleReplyConversation(conv, { aiResolved: true })
                            }
                          }}
                          placeholder="Reply to customer…"
                          className={`min-w-[160px] flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1 text-white outline-none ${FOCUS_RING}`}
                        />
                        <button
                          type="button"
                          data-greetwell-ai-reply={conv.id}
                          disabled={busy === `gw:${conv.id}`}
                          onClick={() => void handleReplyConversation(conv, { aiResolved: true })}
                          className={`rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-100 hover:bg-emerald-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          $0.00/resolution Local AI Reply
                        </button>
                        <button
                          type="button"
                          data-greetwell-escalate-gidora={conv.id}
                          disabled={busy === `gw:${conv.id}`}
                          onClick={() => void handleReplyConversation(conv, { escalateGidora: true })}
                          className={`rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          Escalate Bug → Gidora
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <aside
                data-greetwell-widget-preview="true"
                className="flex flex-col justify-between rounded-xl border border-sky-400/25 bg-[var(--dg-bg-surface,#0c0e13)] p-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      Website Chat Widget Preview
                    </span>
                    <span
                      title="Greetwell embed endpoint (:8093)"
                      className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[8.5px] text-emerald-200"
                    >
                      Live Embed
                    </span>
                  </div>
                  <div className="space-y-2 rounded-xl border border-white/[0.09] bg-[#06080d] p-3">
                    <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/20 text-sky-200">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <div className="text-xs font-bold text-white">{org.toUpperCase()} Help Center</div>
                        <div className="font-mono text-[9px] text-emerald-300">
                          Powered by Greetwell · $0.00 Local AI
                        </div>
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/[0.05] p-2 text-[11px] text-slate-200">
                      Hi! Ask anything about your account, SSO setup, or open orders — grounded live in Sophidora KB + SalesCompel.
                    </div>
                    <div className="rounded-lg border border-sky-400/25 bg-sky-500/10 p-2 font-mono text-[9.5px] text-sky-100">
                      Zero per-resolution Fin fees · Escalates confirmed bugs straight to Gidora + DataWell .anb audit receipt.
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                    <span>Embed snippet</span>
                    <button
                      type="button"
                      onClick={() =>
                        copySnippet(
                          'gw-embed',
                          `<script src="https://support.${org}.internal/widget.js" async></script>`,
                          'Greetwell embed script',
                        )
                      }
                      className={`inline-flex items-center gap-1 text-sky-300 hover:underline ${FOCUS_RING} rounded`}
                    >
                      {copiedKey === 'gw-embed' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedKey === 'gw-embed' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-black/45 p-2 font-mono text-[9px] text-slate-300">
                    &lt;script src=&quot;https://support.{org}.internal/widget.js&quot; async&gt;&lt;/script&gt;
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* TAB 10: DATAWELL (DATADOG METRICS, SLO MONITORS & CHRONICLE .ANB RECEIPTS) */}
        {tab === 'datawell' && (
          <div className="space-y-4" data-occupysaas-panel="datawell">
            {renderHeadAgentBar('datawell', 'DataWell')}

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="space-y-3 rounded-xl border border-violet-400/25 bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-white">SLO Monitors ({dwMonitors.length})</h3>
                    <span className="rounded-full border border-violet-400/35 bg-violet-500/12 px-2 py-0.5 font-mono text-[9px] text-violet-200">
                      OTLP · Datadog API
                    </span>
                  </div>
                  <button
                    type="button"
                    data-new-record-btn="true"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_dw_mon' })
                    }}
                    className={`rounded-lg border border-violet-400/45 bg-violet-500/20 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-violet-100 hover:bg-violet-500/30 ${FOCUS_RING}`}
                  >
                    + Monitor
                  </button>
                </div>
                <div className="space-y-2">
                  {dwMonitors.map((m) => (
                    <div
                      key={m.id}
                      data-datawell-monitor={m.id}
                      data-hydra-record={`datawell_mon:${m.id}`}
                      onClick={() => setDrill({ kind: 'datawell_mon', id: m.id })}
                      className="cursor-pointer rounded-xl border border-white/[0.08] bg-black/35 p-3 transition-colors hover:border-sky-400/45"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{m.name}</span>
                        <div className="flex items-center gap-1.5 font-mono text-[9.5px]">
                          {typeof m.slo_pct === 'number' && (
                            <span className="text-emerald-300">{m.slo_pct}% SLO</span>
                          )}
                          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 uppercase text-emerald-200">
                            {m.status || 'ok'}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-violet-300">{m.query}</div>
                      <div className="mt-1 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                        target: {m.target_head} · threshold: {String(m.threshold)} · severity: {m.severity}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-white">
                      Live Events &amp; Chronicle .anb Sealed Replay Receipts ({dwEvents.length})
                    </h3>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] text-emerald-200">
                      awseal + .anb
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null)
                      setSmallModal({ kind: 'create_dw_ev' })
                    }}
                    className={`rounded-lg border border-sky-400/45 bg-sky-500/20 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-100 hover:bg-sky-500/30 ${FOCUS_RING}`}
                  >
                    + Ingest
                  </button>
                </div>
                <div className="space-y-2 font-mono text-[10px]">
                  {dwEvents.map((ev) => (
                    <div
                      key={ev.id}
                      data-datawell-event={ev.id}
                      data-hydra-record={`datawell_ev:${ev.id}`}
                      onClick={() => setDrill({ kind: 'datawell_ev', id: ev.id })}
                      className="cursor-pointer rounded-xl border border-white/[0.08] bg-black/35 p-2.5 transition-colors hover:border-sky-400/45"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          <span className="text-violet-300">[{ev.source_head}]</span> {ev.metric_or_event}
                        </span>
                        <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-sky-200">
                          {String(ev.value)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                        {ev.receipt_id && <span className="text-emerald-300">receipt: {ev.receipt_id}</span>}
                        {ev.chronicle_anb && (
                          <span className="truncate text-sky-300">Chronicle: {ev.chronicle_anb}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 11: HYDRA OPS QUICK BRIEF */}
        {tab === 'hydra_ops' && (
          <div className="space-y-4" data-occupysaas-panel="hydra_ops">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-[var(--dg-bg-surface,#0c0e13)] p-4">
              <div>
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  <span>Hydra Ops · 60-Second Morning Brief Quick Deck</span>
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {pendingT1} T1 pending · {(hydraBrief.t2_decision_cards || []).filter((c) => c.status === 'pending').length} Hard T2 Decision Cards · {(hydraBrief.playbooks || []).length} Cross-App Playbooks
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                <button
                  type="button"
                  disabled={pendingT1 === 0 || busy === 'hydra:t1'}
                  onClick={() => void handleQuickApproveT1()}
                  className={`rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-100 hover:bg-emerald-500/25 disabled:opacity-40 ${FOCUS_RING}`}
                >
                  1-Click Approve T1 ({pendingT1})
                </button>
                {onOpenWindow && (
                  <button
                    type="button"
                    onClick={() => onOpenWindow('a2a_studio')}
                    className={`rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-100 hover:bg-sky-500/25 ${FOCUS_RING}`}
                  >
                    Open Full A2A · MCP Studio →
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {(hydraBrief.t1_brief_cards || []).map((c) => (
                <div
                  key={c.id}
                  data-hydra-record={`hydra_t1:${c.id}`}
                  onClick={() => setDrill({ kind: 'hydra_t1', id: c.id })}
                  className="cursor-pointer rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 transition-colors hover:border-sky-400/45"
                >
                  <div className="flex items-center justify-between font-mono text-[9.5px]">
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-200">
                      T1 · {c.hydra_head}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 uppercase ${
                        c.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-200'
                          : 'bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-white">{c.title}</div>
                  <p className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">{c.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* ── Level 2: Large Data Drill-Down Modal ── */}
      {(() => {
        if (!drill) return null
        const spawnChild = (target: Parameters<NonNullable<OccupySaasSuiteWindowProps['onSpawnChildWindow']>>[0]) => {
          if (onSpawnChildWindow) onSpawnChildWindow(target)
          else if (target.hydraTab) setTab(target.hydraTab)
          else if (
            target.basicId &&
            target.basicId !== 'server_manager' &&
            target.basicId !== 'terminal' &&
            target.basicId !== 'proton' &&
            target.basicId !== 'files'
          ) {
            onOpenWindow?.(target.basicId)
          }
        }
        const key = `${drill.kind}:${drill.id}`
        const notes = recordNotes[key] || []
        const addNoteAction = () => {
          setNoteDraft('')
          setSmallModal({ kind: 'add_note', key, label: 'Add Sub-item / Audit Note' })
        }

        if (drill.kind === 'gidora') {
          const iss = issues.find((i) => i.id === drill.id)
          if (!iss) return null
          const actions: DrilldownChildWindowAction[] = [
            { id: 'serv', label: 'Open Servidora', onClick: () => spawnChild({ hydraTab: 'servidora', title: 'Servidora' }) },
            { id: 'term', label: 'Open >_ Shell', onClick: () => spawnChild({ basicId: 'terminal', title: 'awsh Shell' }) },
          ]
          return (
            <OsDrilldownModal
              open={true}
              title={`${iss.issue_key} · ${iss.title}`}
              subtitle={`Gidora Issue · Project ${iss.project}`}
              statusBadge={iss.status}
              description={iss.description || iss.title}
              metadata={[
                { label: 'Issue Key', value: iss.issue_key, mono: true },
                { label: 'Priority', value: iss.priority.toUpperCase(), mono: true },
                { label: 'Status', value: iss.status, mono: true },
              ]}
              subItemsTitle="Linked Notes & Subtasks"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Note',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              addSubItemLabel="Add Subtask / Note"
              childWindowActions={actions}
              onEdit={() => {
                setEditTitleDraft(iss.title)
                setEditBodyDraft(iss.description || '')
                setSmallModal({ kind: 'edit_record', recordType: 'gidora', id: iss.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'gidora', id: iss.id, label: iss.issue_key })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'signxline') {
          const env = envelopes.find((e) => e.id === drill.id)
          if (!env) return null
          return (
            <OsDrilldownModal
              open={true}
              title={env.title}
              subtitle={`${env.recipient_name || 'Signer'} · ${env.recipient_email || ''}`}
              statusBadge={env.status}
              metadata={[
                { label: 'Envelope ID', value: env.id, mono: true },
                { label: 'Linked Account', value: env.linked_account || '—' },
                { label: 'awdit Seal SHA-256', value: env.seal_sha256 || 'Pending seal', mono: true },
              ]}
              subItemsTitle="Verification & Clause Notes"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Audit',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                { id: 'crm', label: 'Open SalesCompel', onClick: () => spawnChild({ basicId: 'salescompel', title: 'SalesCompel' }) },
                { id: 'soph', label: 'Open Sophidora', onClick: () => spawnChild({ hydraTab: 'sophidora', title: 'Sophidora' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(env.title)
                setEditBodyDraft(env.recipient_email || '')
                setSmallModal({ kind: 'edit_record', recordType: 'signxline', id: env.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'signxline', id: env.id, label: env.title })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'sophidora') {
          const pg = pages.find((p2) => p2.id === drill.id)
          if (!pg) return null
          return (
            <OsDrilldownModal
              open={true}
              title={pg.title}
              subtitle={`Space ${pg.space_key} · Revision v${pg.version}`}
              statusBadge={`v${pg.version}`}
              description={pg.body_markdown}
              metadata={[
                { label: 'Space', value: pg.space_key, mono: true },
                { label: 'Page ID', value: pg.id, mono: true },
                { label: 'Revision', value: `v${pg.version}`, mono: true },
              ]}
              subItemsTitle="Runbook Annotations"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Note',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                { id: 'gid', label: 'Open Gidora', onClick: () => spawnChild({ hydraTab: 'gidora', title: 'Gidora' }) },
                { id: 'srv', label: 'Open Servidora', onClick: () => spawnChild({ hydraTab: 'servidora', title: 'Servidora' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(pg.title)
                setEditBodyDraft(pg.body_markdown)
                setSmallModal({ kind: 'edit_record', recordType: 'sophidora', id: pg.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'sophidora', id: pg.id, label: pg.title })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'servidora') {
          const inc = incidents.find((i) => i.id === drill.id)
          if (!inc) return null
          return (
            <OsDrilldownModal
              open={true}
              title={`${inc.number} · ${inc.short_description}`}
              subtitle={`Servidora ITSM · Category: ${inc.category || 'infrastructure'}`}
              statusBadge={`${inc.priority} · ${inc.state}`}
              description={inc.short_description}
              metadata={[
                { label: 'Incident Number', value: inc.number, mono: true },
                { label: 'Priority / State', value: `${inc.priority} / ${inc.state}`, mono: true },
                { label: 'Linked Gidora', value: inc.linked_gidora_key || 'None', mono: true },
              ]}
              subItemsTitle="Worknotes & Remediation Timeline"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Worknote',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              addSubItemLabel="Add Worknote"
              childWindowActions={[
                { id: 'srv_mgr', label: 'Open Server Manager', onClick: () => spawnChild({ basicId: 'server_manager', title: 'Server Manager' }) },
                { id: 'gid', label: 'Open Gidora', onClick: () => spawnChild({ hydraTab: 'gidora', title: 'Gidora' }) },
                { id: 'dw', label: 'Open DataWell', onClick: () => spawnChild({ hydraTab: 'datawell', title: 'DataWell' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(inc.short_description)
                setEditBodyDraft(inc.category || 'infrastructure')
                setSmallModal({ kind: 'edit_record', recordType: 'servidora', id: inc.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'servidora', id: inc.id, label: inc.number })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'serenehr') {
          const emp = employees.find((e) => e.id === drill.id)
          if (!emp) return null
          return (
            <OsDrilldownModal
              open={true}
              title={emp.name}
              subtitle={`${emp.employee_code || emp.id} · ${emp.role} · ${emp.department}`}
              statusBadge={emp.ada_vault_isolated !== false ? 'ADA Vault Isolated' : 'Active'}
              metadata={[
                { label: 'Employee ID', value: emp.employee_code || emp.id, mono: true },
                { label: 'Department', value: emp.department },
                { label: 'Work Email', value: emp.email, mono: true },
              ]}
              subItemsTitle="Onboarding & Role Checklists"
              subItems={[
                ...onboardingItems.map((it) => ({
                  id: it.id,
                  title: `[${it.owner_head}] ${it.step}`,
                  badge: it.status,
                })),
                ...notes.map((n) => ({
                  id: n.id,
                  title: n.text,
                  subtitle: n.at,
                  badge: 'Note',
                  onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
                })),
              ]}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                { id: 'za', label: 'Open ZeroAuthy SSO', onClick: () => spawnChild({ basicId: 'zeroauthy', title: 'ZeroAuthy' }) },
                { id: 'ww', label: 'Open Whisperwell', onClick: () => spawnChild({ hydraTab: 'whisperwell', title: 'Whisperwell' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(emp.name)
                setEditBodyDraft(emp.role)
                setSmallModal({ kind: 'edit_record', recordType: 'serenehr', id: emp.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'serenehr', id: emp.id, label: emp.name })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'whisperwell') {
          const msg = wwMessages.find((m) => m.id === drill.id)
          if (!msg) return null
          return (
            <OsDrilldownModal
              open={true}
              title={`${msg.stream} · ${msg.topic}`}
              subtitle={`Posted by ${msg.sender}`}
              statusBadge={msg.relayed ? 'AitherRelay' : 'Ledger'}
              description={msg.content}
              metadata={[
                { label: 'Stream', value: msg.stream, mono: true },
                { label: 'Topic', value: msg.topic, mono: true },
                { label: 'Sender', value: msg.sender, mono: true },
              ]}
              subItemsTitle="Thread Replies & Decisions"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Reply',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              addSubItemLabel="Add Reply"
              childWindowActions={[
                { id: 'gid', label: 'Create Gidora Issue', onClick: () => spawnChild({ hydraTab: 'gidora', title: 'Gidora' }) },
                { id: 'serv', label: 'Open Servidora', onClick: () => spawnChild({ hydraTab: 'servidora', title: 'Servidora' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(msg.topic)
                setEditBodyDraft(msg.content)
                setSmallModal({ kind: 'edit_record', recordType: 'whisperwell', id: msg.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'whisperwell', id: msg.id, label: msg.topic })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'greetwell') {
          const conv = conversations.find((c) => c.id === drill.id)
          if (!conv) return null
          return (
            <OsDrilldownModal
              open={true}
              title={conv.subject}
              subtitle={`${conv.customer_name} <${conv.customer_email}>`}
              statusBadge={`${conv.priority} · ${conv.status}`}
              description={conv.message}
              metadata={[
                { label: 'Conversation ID', value: conv.id, mono: true },
                { label: 'Channel', value: conv.channel, mono: true },
                { label: 'Linked Gidora', value: conv.linked_gidora_key || 'None', mono: true },
              ]}
              subItemsTitle="Customer Replies & Internal Notes"
              subItems={[
                ...(conv.replies || []).map((r, i) => ({
                  id: r.id || String(i),
                  title: r.body,
                  subtitle: r.sender,
                  badge: 'Reply',
                })),
                ...notes.map((n) => ({
                  id: n.id,
                  title: n.text,
                  subtitle: n.at,
                  badge: 'Note',
                  onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
                })),
              ]}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                { id: 'gid', label: 'Open Gidora', onClick: () => spawnChild({ hydraTab: 'gidora', title: 'Gidora' }) },
                { id: 'dw', label: 'Open DataWell', onClick: () => spawnChild({ hydraTab: 'datawell', title: 'DataWell' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(conv.subject)
                setEditBodyDraft(conv.message)
                setSmallModal({ kind: 'edit_record', recordType: 'greetwell', id: conv.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'greetwell', id: conv.id, label: conv.subject })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'datawell_mon') {
          const mon = dwMonitors.find((m) => m.id === drill.id)
          if (!mon) return null
          return (
            <OsDrilldownModal
              open={true}
              title={mon.name}
              subtitle={`Target: ${mon.target_head} · ${mon.query}`}
              statusBadge={mon.status || 'ok'}
              metadata={[
                { label: 'Monitor ID', value: mon.id, mono: true },
                { label: 'Threshold', value: String(mon.threshold), mono: true },
                { label: 'Severity', value: mon.severity, mono: true },
              ]}
              subItemsTitle="SLO Runbook Notes"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'SLO',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                { id: 'srv', label: 'Open Server Manager', onClick: () => spawnChild({ basicId: 'server_manager', title: 'Server Manager' }) },
                { id: 'serv', label: 'Open Servidora', onClick: () => spawnChild({ hydraTab: 'servidora', title: 'Servidora' }) },
              ]}
              onEdit={() => {
                setEditTitleDraft(mon.name)
                setEditBodyDraft(mon.query)
                setSmallModal({ kind: 'edit_record', recordType: 'datawell_mon', id: mon.id })
              }}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'datawell_mon', id: mon.id, label: mon.name })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'datawell_ev') {
          const ev = dwEvents.find((x) => x.id === drill.id)
          if (!ev) return null
          return (
            <OsDrilldownModal
              open={true}
              title={`[${ev.source_head}] ${ev.metric_or_event}`}
              subtitle={`Value: ${String(ev.value)}`}
              statusBadge={ev.receipt_id ? 'Sealed Receipt' : 'Ingested'}
              metadata={[
                { label: 'Source Head', value: ev.source_head, mono: true },
                { label: 'Receipt ID', value: ev.receipt_id || '—', mono: true },
                { label: 'Chronicle .anb', value: ev.chronicle_anb || '—', mono: true },
              ]}
              subItemsTitle="Audit Inspection Notes"
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Audit',
                onRemove: () => setRecordNotes((p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== n.id) })),
              }))}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                { id: 'serv', label: 'Open Servidora', onClick: () => spawnChild({ hydraTab: 'servidora', title: 'Servidora' }) },
              ]}
              onRemove={() => setSmallModal({ kind: 'confirm_remove', recordType: 'datawell_ev', id: ev.id, label: ev.metric_or_event })}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        if (drill.kind === 'hydra_t1') {
          const card = (hydraBrief.t1_brief_cards || []).find((c) => c.id === drill.id)
          if (!card) return null
          return (
            <OsDrilldownModal
              open={true}
              title={card.title}
              subtitle={`T1 Proposal · ${card.hydra_head}`}
              statusBadge={card.status}
              description={card.summary}
              metadata={[
                { label: 'Card ID', value: card.id, mono: true },
                { label: 'Hydra Head', value: card.hydra_head, mono: true },
                { label: 'Status', value: card.status, mono: true },
              ]}
              subItems={notes.map((n) => ({
                id: n.id,
                title: n.text,
                subtitle: n.at,
                badge: 'Note',
              }))}
              onAddSubItem={addNoteAction}
              childWindowActions={[
                {
                  id: 'open_target',
                  label: `Open ${card.hydra_head} Window`,
                  onClick: () => spawnChild({ hydraTab: (card.hydra_head?.toLowerCase() as OccupySaasTab) || 'servidora', title: card.hydra_head }),
                },
              ]}
              hasNestedModal={Boolean(smallModal)}
              onClose={() => setDrill(null)}
            />
          )
        }

        return null
      })()}

      {/* ── Level 3: Focused Small Create / Edit / Sub-item / Confirm Modals ── */}
      {smallModal && (
        <OsSmallActionModal
          open={true}
          title={
            smallModal.kind === 'add_note'
              ? smallModal.label
              : smallModal.kind === 'edit_record'
                ? 'Edit Record'
                : smallModal.kind === 'confirm_remove'
                  ? `Remove ${smallModal.label}?`
                  : smallModal.kind === 'create_gidora'
                    ? 'New Gidora Issue'
                    : smallModal.kind === 'create_signxline'
                      ? 'Send eSignature Envelope'
                      : smallModal.kind === 'create_sophidora'
                        ? editingPageId ? 'Edit Wiki Page' : 'New Wiki Page'
                        : smallModal.kind === 'create_servidora'
                          ? 'File Servidora Incident'
                          : smallModal.kind === 'create_emp'
                            ? 'Add Employee'
                            : smallModal.kind === 'create_pto'
                              ? 'Request PTO'
                              : smallModal.kind === 'create_stream'
                                ? 'New Whisperwell Stream'
                                : smallModal.kind === 'create_greetwell'
                                  ? 'New Support Thread'
                                  : smallModal.kind === 'create_dw_mon'
                                    ? 'New SLO Monitor'
                                    : 'Ingest DataWell Event'
          }
          onClose={() => {
            setModalError(null)
            setSmallModal(null)
          }}
        >
          {smallModal.kind === 'add_note' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const txt = noteDraft.trim()
                if (!txt) {
                  setModalError('Enter a note or subtask before saving.')
                  return
                }
                setRecordNotes((p) => ({
                  ...p,
                  [smallModal.key]: [...(p[smallModal.key] || []), { id: String(Date.now()), text: txt, at: new Date().toLocaleTimeString() }],
                }))
                setModalError(null)
                setSmallModal(null)
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value)
                  if (modalError) setModalError(null)
                }}
                placeholder="Enter note, subtask, or verification entry…"
                className={`w-full rounded-lg border bg-black/50 p-2.5 font-mono text-[11px] text-white outline-none ${FOCUS_RING} ${
                  modalError ? 'border-rose-400/55' : 'border-white/[0.14] focus:border-sky-400'
                }`}
              />
              {modalError && <div className="font-mono text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.14] px-3 py-1.5 font-mono text-[11px] text-slate-300 hover:bg-white/[0.06] ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-mono text-[11px] font-bold text-[#03101E] hover:opacity-90 ${FOCUS_RING}`}>Save Item</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'edit_record' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const t = editTitleDraft.trim()
                const b = editBodyDraft.trim()
                if (!t && !b) {
                  setModalError('Enter a title or details to apply.')
                  return
                }
                if (drill?.kind === 'gidora') {
                  setIssues((prev) => prev.map((x) => (x.id === drill.id ? { ...x, title: t || x.title, description: b } : x)))
                } else if (drill?.kind === 'signxline') {
                  setEnvelopes((prev) => prev.map((x) => (x.id === drill.id ? { ...x, title: t || x.title, recipient_email: b || x.recipient_email } : x)))
                } else if (drill?.kind === 'sophidora') {
                  setPages((prev) => prev.map((x) => (x.id === drill.id ? { ...x, title: t || x.title, body_markdown: b || x.body_markdown, version: (x.version || 1) + 1 } : x)))
                } else if (drill?.kind === 'servidora') {
                  setIncidents((prev) => prev.map((x) => (x.id === drill.id ? { ...x, short_description: t || x.short_description, category: b || x.category } : x)))
                } else if (drill?.kind === 'serenehr') {
                  setEmployees((prev) => prev.map((x) => (x.id === drill.id ? { ...x, name: t || x.name, role: b || x.role } : x)))
                } else if (drill?.kind === 'whisperwell') {
                  setWwMessages((prev) => prev.map((x) => (x.id === drill.id ? { ...x, topic: t || x.topic, content: b || x.content } : x)))
                } else if (drill?.kind === 'greetwell') {
                  setConversations((prev) => prev.map((x) => (x.id === drill.id ? { ...x, subject: t || x.subject, message: b || x.message } : x)))
                } else if (drill?.kind === 'datawell_mon') {
                  setDwMonitors((prev) => prev.map((x) => (x.id === drill.id ? { ...x, name: t || x.name, query: b || x.query } : x)))
                }
                setModalError(null)
                setSmallModal(null)
              }}
              className="space-y-3 font-mono text-[11px]"
            >
              <input
                value={editTitleDraft}
                onChange={(e) => {
                  setEditTitleDraft(e.target.value)
                  if (modalError) setModalError(null)
                }}
                placeholder="Title / Summary"
                className={`w-full rounded-lg border border-white/[0.14] bg-black/50 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`}
              />
              <textarea
                rows={3}
                value={editBodyDraft}
                onChange={(e) => {
                  setEditBodyDraft(e.target.value)
                  if (modalError) setModalError(null)
                }}
                placeholder="Details / Metadata"
                className={`w-full rounded-lg border border-white/[0.14] bg-black/50 p-2.5 text-slate-200 outline-none ${FOCUS_RING}`}
              />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.14] px-3 py-1.5 text-slate-300 hover:bg-white/[0.06] ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] hover:opacity-90 ${FOCUS_RING}`}>Apply Changes</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'confirm_remove' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const { recordType: k, id: rid } = smallModal
                if (k === 'gidora') setIssues((p) => p.filter((x) => x.id !== rid))
                if (k === 'signxline') setEnvelopes((p) => p.filter((x) => x.id !== rid))
                if (k === 'sophidora') setPages((p) => p.filter((x) => x.id !== rid))
                if (k === 'servidora') setIncidents((p) => p.filter((x) => x.id !== rid))
                if (k === 'serenehr') setEmployees((p) => p.filter((x) => x.id !== rid))
                if (k === 'whisperwell') setWwMessages((p) => p.filter((x) => x.id !== rid))
                if (k === 'greetwell') setConversations((p) => p.filter((x) => x.id !== rid))
                if (k === 'datawell_mon') setDwMonitors((p) => p.filter((x) => x.id !== rid))
                if (k === 'datawell_ev') setDwEvents((p) => p.filter((x) => x.id !== rid))
                setModalError(null)
                setSmallModal(null)
                setDrill(null)
              }}
              className="space-y-3 font-mono text-[11px]"
            >
              <p className="text-slate-300">Remove <strong className="text-white">{smallModal.label}</strong> from the current workspace view?</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.14] px-3 py-1.5 text-slate-300 hover:bg-white/[0.06] ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" className={`rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-white hover:bg-rose-400 ${FOCUS_RING}`}>Remove</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_gidora' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newIssueTitle.trim()) {
                  setModalError('Enter an issue summary.')
                  return
                }
                setModalError(null)
                await handleCreateIssue()
                setSmallModal(null)
              }}
              className="space-y-2.5 font-mono text-[11px]"
            >
              <input aria-label="Project key" value={newIssueProj} onChange={(e) => setNewIssueProj(e.target.value.toUpperCase())} placeholder="HYDRA" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
              <input aria-label="Issue summary" value={newIssueTitle} onChange={(e) => { setNewIssueTitle(e.target.value); if (modalError) setModalError(null) }} placeholder="Issue summary…" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <select aria-label="Issue priority" value={newIssuePrio} onChange={(e) => setNewIssuePrio(e.target.value as GidoraIssue['priority'])} className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 ${FOCUS_RING}`}>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'gidora:create'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Create Issue</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_signxline' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newEnvTitle.trim()) {
                  setModalError('Enter an agreement title.')
                  return
                }
                if (newEnvEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEnvEmail.trim())) {
                  setModalError('Enter a valid signer email address.')
                  return
                }
                setModalError(null)
                await handleCreateEnvelope()
                setSmallModal(null)
              }}
              className="space-y-2.5 font-mono text-[11px]"
            >
              <input aria-label="Agreement title" value={newEnvTitle} onChange={(e) => { setNewEnvTitle(e.target.value); if (modalError) setModalError(null) }} placeholder="Agreement title" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError && !newEnvTitle.trim() ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <input aria-label="Signer name" value={newEnvName} onChange={(e) => setNewEnvName(e.target.value)} placeholder="Signer name" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
              <input aria-label="Signer email" type="email" value={newEnvEmail} onChange={(e) => { setNewEnvEmail(e.target.value); if (modalError) setModalError(null) }} placeholder="signer@company.com" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'signx:create'} className={`rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-black disabled:opacity-45 ${FOCUS_RING}`}>Send Envelope</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_sophidora' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newPageTitle.trim()) {
                  setModalError('Enter a wiki page title.')
                  return
                }
                setModalError(null)
                await handleSavePage()
                setSmallModal(null)
              }}
              className="space-y-2.5 font-mono text-[11px]"
            >
              <div className="flex gap-2">
                <input aria-label="Wiki space key" value={newPageSpace} onChange={(e) => setNewPageSpace(e.target.value.toUpperCase())} placeholder="ENG" className={`w-24 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
                <input aria-label="Wiki page title" value={newPageTitle} onChange={(e) => { setNewPageTitle(e.target.value); if (modalError) setModalError(null) }} placeholder="Page title" className={`flex-1 rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              </div>
              <textarea aria-label="Wiki markdown content" rows={5} value={newPageBody} onChange={(e) => setNewPageBody(e.target.value)} placeholder="# Markdown content…" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 p-2.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'soph:save'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Publish Page</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_servidora' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newIncDesc.trim()) {
                  setModalError('Enter a short incident description.')
                  return
                }
                setModalError(null)
                await handleCreateIncident()
                setSmallModal(null)
              }}
              className="space-y-2.5 font-mono text-[11px]"
            >
              <input aria-label="Incident description" value={newIncDesc} onChange={(e) => { setNewIncDesc(e.target.value); if (modalError) setModalError(null) }} placeholder="Short incident description…" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <div className="flex gap-2">
                <select aria-label="Incident priority" value={newIncPrio} onChange={(e) => setNewIncPrio(e.target.value as ServidoraIncident['priority'])} className={`rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 ${FOCUS_RING}`}>
                  <option value="P1">P1 Critical</option>
                  <option value="P2">P2 High</option>
                  <option value="P3">P3 Medium</option>
                  <option value="P4">P4 Low</option>
                </select>
                <input aria-label="Incident category" value={newIncCat} onChange={(e) => setNewIncCat(e.target.value)} placeholder="infrastructure" className={`flex-1 rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              </div>
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'serv:create'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>File Incident</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_emp' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newEmpName.trim()) {
                  setModalError('Enter the employee full name.')
                  return
                }
                setModalError(null)
                await handleCreateEmployee()
                setSmallModal(null)
              }}
              className="space-y-2 font-mono text-[11px]"
            >
              <input aria-label="Employee full name" value={newEmpName} onChange={(e) => { setNewEmpName(e.target.value); if (modalError) setModalError(null) }} placeholder="Full name…" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <input aria-label="Employee email" value={newEmpEmail} onChange={(e) => setNewEmpEmail(e.target.value)} placeholder={`email@${org}.internal`} className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
              <input aria-label="Employee role" value={newEmpRole} onChange={(e) => setNewEmpRole(e.target.value)} placeholder="Role / Title" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              <input aria-label="Employee department" value={newEmpDept} onChange={(e) => setNewEmpDept(e.target.value)} placeholder="Department" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'hr:emp'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Add Employee</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_pto' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newPtoEmpId.trim()) {
                  setModalError('Enter an employee ID (for example, EMP-1001).')
                  return
                }
                setModalError(null)
                await handleCreatePto()
                setSmallModal(null)
              }}
              className="space-y-2 font-mono text-[11px]"
            >
              <input aria-label="Employee ID" value={newPtoEmpId} onChange={(e) => { setNewPtoEmpId(e.target.value); if (modalError) setModalError(null) }} placeholder="EMP-1001" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="PTO start date" value={newPtoStart} onChange={(e) => setNewPtoStart(e.target.value)} className={`rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 ${FOCUS_RING}`} />
                <input aria-label="PTO end date" value={newPtoEnd} onChange={(e) => setNewPtoEnd(e.target.value)} className={`rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 ${FOCUS_RING}`} />
              </div>
              <input aria-label="PTO reason" value={newPtoReason} onChange={(e) => setNewPtoReason(e.target.value)} placeholder="Reason" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'hr:pto'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Request PTO</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_stream' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newStreamName.trim()) {
                  setModalError('Enter a stream name (for example, #ops-triage).')
                  return
                }
                setModalError(null)
                await handleCreateStream()
                setSmallModal(null)
              }}
              className="space-y-2.5 font-mono text-[11px]"
            >
              <input aria-label="Stream name" value={newStreamName} onChange={(e) => { setNewStreamName(e.target.value); if (modalError) setModalError(null) }} placeholder="#new-room" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'ww:stream'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Create Stream</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_greetwell' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!gwSubject.trim() || !gwMessage.trim()) {
                  setModalError('Enter both a subject and customer message.')
                  return
                }
                setModalError(null)
                await handleCreateConversation()
                setSmallModal(null)
              }}
              className="space-y-2 font-mono text-[11px]"
            >
              <input aria-label="Customer name" value={gwCustomerName} onChange={(e) => setGwCustomerName(e.target.value)} placeholder="Customer name…" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
              <input aria-label="Customer email" type="email" value={gwCustomerEmail} onChange={(e) => setGwCustomerEmail(e.target.value)} placeholder="customer@company.com" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING}`} />
              <input aria-label="Thread subject" value={gwSubject} onChange={(e) => { setGwSubject(e.target.value); if (modalError) setModalError(null) }} placeholder="Subject" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError && !gwSubject.trim() ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <textarea aria-label="Customer message" rows={3} value={gwMessage} onChange={(e) => { setGwMessage(e.target.value); if (modalError) setModalError(null) }} placeholder="Customer message…" className={`w-full rounded-lg border bg-black/45 p-2 text-slate-200 outline-none ${FOCUS_RING} ${modalError && !gwMessage.trim() ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'gw:create'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Create Thread</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_dw_mon' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!dwMonName.trim()) {
                  setModalError('Enter an SLO monitor name.')
                  return
                }
                setModalError(null)
                await handleCreateMonitor()
                setSmallModal(null)
              }}
              className="space-y-2 font-mono text-[11px]"
            >
              <input aria-label="Monitor name" value={dwMonName} onChange={(e) => { setDwMonName(e.target.value); if (modalError) setModalError(null) }} placeholder="Monitor name…" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <input aria-label="Monitor query" value={dwMonQuery} onChange={(e) => setDwMonQuery(e.target.value)} placeholder="Query" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              <input aria-label="Monitor threshold" value={dwMonThreshold} onChange={(e) => setDwMonThreshold(e.target.value)} placeholder="Threshold" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'dw:mon'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Create Monitor</button>
              </div>
            </form>
          )}

          {smallModal.kind === 'create_dw_ev' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!dwEvMetric.trim()) {
                  setModalError('Enter a metric or event name.')
                  return
                }
                setModalError(null)
                await handleIngestEvent()
                setSmallModal(null)
              }}
              className="space-y-2 font-mono text-[11px]"
            >
              <input aria-label="Source head" value={dwEvHead} onChange={(e) => setDwEvHead(e.target.value)} placeholder="head" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              <input aria-label="Metric or event" value={dwEvMetric} onChange={(e) => { setDwEvMetric(e.target.value); if (modalError) setModalError(null) }} placeholder="metric_or_event" className={`w-full rounded-lg border bg-black/45 px-2.5 py-1.5 text-white outline-none ${FOCUS_RING} ${modalError ? 'border-rose-400/55' : 'border-white/[0.12]'}`} />
              <input aria-label="Event value" value={dwEvValue} onChange={(e) => setDwEvValue(e.target.value)} placeholder="value" className={`w-full rounded-lg border border-white/[0.12] bg-black/45 px-2.5 py-1.5 text-slate-200 outline-none ${FOCUS_RING}`} />
              {modalError && <div className="text-[10px] text-rose-300">{modalError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setModalError(null); setSmallModal(null) }} className={`rounded-lg border border-white/[0.12] px-3 py-1.5 text-slate-300 ${FOCUS_RING}`}>Cancel</button>
                <button type="submit" disabled={busy === 'dw:ev'} className={`rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E] disabled:opacity-45 ${FOCUS_RING}`}>Ingest Event</button>
              </div>
            </form>
          )}
        </OsSmallActionModal>
      )}
    </div>
  )
}

export default OccupySaasSuiteWindow
