'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   HYDRA DESK · 10-HEADED PURE BUSINESS RAIL (UprizeOS Default Business Mode)

   Distraction-free pure-business operating surface activated by default on
   UprizeOS (`shellMode === 'hydra'`, `?mode=hydra`, `?scene=hydra-desk`,
   Waybar `Hydra Desk` toggle pill, or Voice `"hydra desk"` / `"work mode"`).

   Organizes all 10 Occupy Hydra Heads + Autopilot + Work Basics around
   Tom's 5 Business Jobs, with 1-click Open and 1-click Summon Agent UI
   on every head and zero personal/consumer/spatial clutter.
   ═══════════════════════════════════════════════════════════════════════════ */

import React, { useEffect, useState } from 'react'
import type { DeployedProjectEntry } from './openaw-cloud-bridge'
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Bot,
  Briefcase,
  Database,
  ExternalLink,
  FileSignature,
  Folder,
  GitBranch,
  Globe,
  Headphones,
  Lock,
  MessageSquare,
  Plug,
  Server,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Ticket,
  Users,
} from 'lucide-react'
import type { BasicWindowId } from './uprize-basic-windows'
import type { OccupySaasTab } from './occupysaas-suite-window'
import type { A2aStudioTab } from './a2a-mcp-studio-window'
import {
  fetchNativeAppsCatalog,
  getStaticNativeAppsCatalog,
  isPlatformBridgeAvailable,
  launchNativeApp,
  type NativeAppCatalogItem,
  type PlatformTierId,
} from './platform-bridge'

function HydraItemGlyph({ id, accent }: { id: string; accent: string }) {
  const cls = 'h-3.5 w-3.5'
  const style = { color: accent }
  switch (id) {
    case 'morning_brief': return <Sun className={cls} style={style} strokeWidth={1.6} />
    case 'a2a_mcp_studio': return <Bot className={cls} style={style} strokeWidth={1.6} />
    case 'server_manager': return <Server className={cls} style={style} strokeWidth={1.6} />
    case 'salescompel': return <Briefcase className={cls} style={style} strokeWidth={1.6} />
    case 'signxline': return <FileSignature className={cls} style={style} strokeWidth={1.6} />
    case 'greetwell': return <Headphones className={cls} style={style} strokeWidth={1.6} />
    case 'gidora': return <GitBranch className={cls} style={style} strokeWidth={1.6} />
    case 'sophidora': return <BookOpen className={cls} style={style} strokeWidth={1.6} />
    case 'servidora': return <Ticket className={cls} style={style} strokeWidth={1.6} />
    case 'datawell': return <Activity className={cls} style={style} strokeWidth={1.6} />
    case 'serenehr': return <Users className={cls} style={style} strokeWidth={1.6} />
    case 'whisperwell': return <MessageSquare className={cls} style={style} strokeWidth={1.6} />
    case 'zeroauthy': return <ShieldCheck className={cls} style={style} strokeWidth={1.6} />
    case 'company_brain': return <Lock className={cls} style={style} strokeWidth={1.6} />
    case 'files': return <Folder className={cls} style={style} strokeWidth={1.6} />
    case 'terminal': return <Terminal className={cls} style={style} strokeWidth={1.6} />
    case 'browser': return <Globe className={cls} style={style} strokeWidth={1.6} />
    default: return <Database className={cls} style={style} strokeWidth={1.6} />
  }
}

export interface HydraDeskRailApp {
  id: string
  label: string
  sub: string
  icon: string
  accent: string
  /** Target action to open the primary workspace surface */
  target:
    | { kind: 'a2a_studio'; tab: A2aStudioTab }
    | { kind: 'basic'; windowId: BasicWindowId }
    | { kind: 'occupysaas'; tab: OccupySaasTab }
    | { kind: 'brain' }
  /** Optional A2A agent id for 1-click Summon Agent UI */
  agentId?: string
  summonPrompt?: string
  isHydraHead?: boolean
  showBriefBadge?: boolean
}

export interface HydraDeskBusinessGroup {
  id: 'autopilot' | 'revenue' | 'build' | 'people' | 'basics'
  title: string
  items: readonly HydraDeskRailApp[]
}

export const HYDRA_DESK_BUSINESS_GROUPS: readonly HydraDeskBusinessGroup[] = [
  {
    id: 'autopilot',
    title: 'Autopilot & AI',
    items: [
      {
        id: 'morning_brief',
        label: 'Morning Brief',
        sub: '60s T0/T1/T2 Control',
        icon: '◎',
        accent: '#F5A642',
        target: { kind: 'a2a_studio', tab: 'hydra' },
        agentId: 'hydra-ops-agent',
        summonPrompt: 'Summon the 60-Second Hydra Morning Brief cockpit with T1 batch approvals and T2 Decision Cards',
        showBriefBadge: true,
      },
      {
        id: 'a2a_mcp_studio',
        label: 'A2A · MCP Studio',
        sub: '16 Agents · 38 Tools',
        icon: '✦',
        accent: '#38BDF8',
        target: { kind: 'a2a_studio', tab: 'a2a' },
        agentId: 'hydra',
        summonPrompt: 'Open a live 10-Headed Occupy Hydra A2A handoff & MCP-to-UI command deck',
      },
      {
        id: 'server_manager',
        label: 'Server Manager',
        sub: 'Roles, GPO & awpatch',
        icon: '▣',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'server_manager' },
        agentId: 'atlas',
        summonPrompt: 'Open a sovereign UprizeOS Server Manager capacity, roles & awpatch fleet console',
      },
    ],
  },
  {
    id: 'revenue',
    title: 'Revenue & Customers',
    items: [
      {
        id: 'salescompel',
        label: 'SalesCompel',
        sub: 'CRM & Pipeline',
        icon: '◈',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'salescompel' },
        agentId: 'salescompel-agent',
        summonPrompt: 'Open a SalesCompel revenue pipeline, deal triage & SignXLine handoff workspace',
        isHydraHead: true,
      },
      {
        id: 'signxline',
        label: 'SignXLine',
        sub: 'eSignature & Vault',
        icon: '◫',
        accent: '#F5A642',
        target: { kind: 'occupysaas', tab: 'signxline' },
        agentId: 'signxline-agent',
        summonPrompt: 'Open a SignXLine contract envelope dispatch & audit status board',
        isHydraHead: true,
      },
      {
        id: 'greetwell',
        label: 'Greetwell',
        sub: 'Support & $0 AI',
        icon: '◉',
        accent: '#38BDF8',
        target: { kind: 'occupysaas', tab: 'greetwell' },
        agentId: 'greetwell-agent',
        summonPrompt: 'Open a Greetwell customer inbox & $0.00/resolution local AI deflection desk',
        isHydraHead: true,
      },
    ],
  },
  {
    id: 'build',
    title: 'Build & Operate',
    items: [
      {
        id: 'gidora',
        label: 'Gidora',
        sub: 'Issues & Sprints',
        icon: '⬡',
        accent: '#6366F1',
        target: { kind: 'occupysaas', tab: 'gidora' },
        agentId: 'gidora-agent',
        summonPrompt: 'Open a Gidora sprint board, issue queue & kickoff tracker',
        isHydraHead: true,
      },
      {
        id: 'sophidora',
        label: 'Sophidora',
        sub: 'Wiki & Knowledge',
        icon: '▤',
        accent: '#A78BFA',
        target: { kind: 'occupysaas', tab: 'sophidora' },
        agentId: 'sophidora-agent',
        summonPrompt: 'Open a Sophidora runbook, SOP & incident KB composer workspace',
        isHydraHead: true,
      },
      {
        id: 'servidora',
        label: 'Servidora',
        sub: 'ITSM & CMDB',
        icon: '▣',
        accent: '#38BDF8',
        target: { kind: 'occupysaas', tab: 'servidora' },
        agentId: 'servidora-agent',
        summonPrompt: 'Open a Servidora P1/P2 incident triage, SLA & CMDB console',
        isHydraHead: true,
      },
      {
        id: 'datawell',
        label: 'DataWell',
        sub: 'SLO & Chronicle',
        icon: '◈',
        accent: '#8B5CF6',
        target: { kind: 'occupysaas', tab: 'datawell' },
        agentId: 'datawell-agent',
        summonPrompt: 'Open a DataWell 10-head SLO monitor & Chronicle .anb replay receipt deck',
        isHydraHead: true,
      },
    ],
  },
  {
    id: 'people',
    title: 'People & Comms',
    items: [
      {
        id: 'serenehr',
        label: 'SereneHR',
        sub: 'HR, PTO & ADA Vault',
        icon: '◎',
        accent: '#EC4899',
        target: { kind: 'occupysaas', tab: 'serenehr' },
        agentId: 'serenehr-agent',
        summonPrompt: 'Open a SereneHR onboarding, PTO approval & ADA vault isolation console',
        isHydraHead: true,
      },
      {
        id: 'whisperwell',
        label: 'Whisperwell',
        sub: 'Team & Agent Chat',
        icon: '◈',
        accent: '#38BDF8',
        target: { kind: 'occupysaas', tab: 'whisperwell' },
        agentId: 'whisperwell-agent',
        summonPrompt: 'Open a Whisperwell Zulip-compatible team & agent stream room',
        isHydraHead: true,
      },
      {
        id: 'zeroauthy',
        label: 'ZeroAuthy',
        sub: 'SSO, OIDC & MFA',
        icon: '◆',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'zeroauthy' },
        agentId: 'zeroauthy-agent',
        summonPrompt: 'Open a ZeroAuthy OIDC/SAML tenant provisioning & MFA audit workspace',
        isHydraHead: true,
      },
    ],
  },
  {
    id: 'basics',
    title: 'Work Basics',
    items: [
      {
        id: 'company_brain',
        label: 'Company Brain',
        sub: 'Org Knowledge Memory',
        icon: '◆',
        accent: '#38BDF8',
        target: { kind: 'brain' },
      },
      {
        id: 'files',
        label: 'Files',
        sub: 'Workspace Files',
        icon: '▤',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'files' },
      },
      {
        id: 'terminal',
        label: 'Terminal',
        sub: 'Sovereign Shell',
        icon: '>_',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'terminal' },
      },
      {
        id: 'browser',
        label: 'Browser',
        sub: 'Web Workspace',
        icon: '◎',
        accent: '#60A5FA',
        target: { kind: 'basic', windowId: 'browser' },
      },
    ],
  },
]

export interface HydraDeskFkeySlotSpec {
  key: string
  id: string
  icon: string
  label: string
  hint: string
  accent: string
  highlight?: boolean
}

export const HYDRA_DESK_FKEY_SLOTS: readonly HydraDeskFkeySlotSpec[] = [
  { key: 'F1', id: 'hd_brief', icon: '◎', label: 'Morning Brief', hint: '60s Hydra Ops T0/T1/T2', accent: '#F5A642', highlight: true },
  { key: 'F2', id: 'hd_a2a', icon: '✦', label: 'A2A/MCP', hint: '16 Agents & 38 MCP Tools', accent: '#38BDF8' },
  { key: 'F3', id: 'hd_hydra', icon: '◈', label: 'Summon Hydra', hint: 'Spawn @hydra Dynamic UI', accent: '#38BDF8' },
  { key: 'F4', id: 'hd_crm', icon: '◈', label: 'SalesCompel', hint: 'Sovereign CRM & Pipeline', accent: '#38BDF8' },
  { key: 'F5', id: 'hd_sign', icon: '◫', label: 'SignXLine', hint: 'eSignature Envelopes', accent: '#F5A642' },
  { key: 'F6', id: 'hd_gidora', icon: '⬡', label: 'Gidora', hint: 'Issues & Sprint Board', accent: '#6366F1' },
  { key: 'F7', id: 'hd_greet', icon: '◉', label: 'Greetwell', hint: 'Support & $0 Local AI', accent: '#38BDF8' },
  { key: 'F8', id: 'hd_chat', icon: '◈', label: 'Whisperwell', hint: 'Team & Agent Streams', accent: '#38BDF8' },
  { key: 'F9', id: 'hd_server', icon: '▣', label: 'Server Mgr', hint: 'Roles, GPO & awpatch', accent: '#38BDF8' },
  { key: 'F10', id: 'hd_voice', icon: '◉', label: 'Voice Ops', hint: 'Hands-Free Business Ops', accent: '#38BDF8' },
]

export type AppCatalogTab = 'hydra' | 'projects' | 'apps' | 'solutions'

export interface HydraDeskRailProps {
  org?: string
  themeLabel?: string
  activeOsTier?: PlatformTierId
  nativeApps?: readonly NativeAppCatalogItem[]
  t1PendingCount: number
  t2PendingCount: number
  activeWindowId?: string | null
  projects?: DeployedProjectEntry[]
  initialCatalogTab?: AppCatalogTab
  onOpenBasicWindow: (id: BasicWindowId) => void
  onOpenConnectWorkspace?: () => void
  onOpenAppStore?: () => void
  onOpenA2aStudio: (tab: A2aStudioTab) => void
  onOpenOccupyHead: (tab: OccupySaasTab) => void
  onOpenBrain: () => void
  onSummonAgentUi: (agentId: string, prompt: string) => void
  onSwitchToSpatial: () => void
  onLaunchNativeApp?: (app: NativeAppCatalogItem) => void
  onLaunchProject?: (proj: DeployedProjectEntry) => void
  onPromoteProject?: (projId: string) => void
  onInstallSolution?: (solutionId: 'occupysaas_suite' | 'sovereign_dev' | 'homeos_suite') => void
}

const COMPLETED_SOLUTIONS: ReadonlyArray<{
  id: 'occupysaas_suite' | 'sovereign_dev' | 'homeos_suite'
  title: string
  summary: string
  badge: string
}> = [
  {
    id: 'occupysaas_suite',
    title: 'OccupySaaS Sovereign Business Suite',
    summary: 'All 10 Hydra business apps + Morning Brief (T0/T1/T2) + 4 UprizeOS Sovereign Roles',
    badge: '10 Heads + Brief',
  },
  {
    id: 'sovereign_dev',
    title: 'Sovereign Dev Studio',
    summary: 'AitherOS + A2A·MCP Studio + Sovereign Shell (awsh) + Strata Files + Server Manager',
    badge: 'Dev + Agents',
  },
  {
    id: 'homeos_suite',
    title: 'HomeOS Personal Suite',
    summary: 'OpenAW Ask, Live Web Search, Feed, Spaces, Messaging & Local Notes (Hearth Theme)',
    badge: 'Personal',
  },
]

export function HydraDeskRail({
  org = 'acme',
  themeLabel = 'Obsidian',
  activeOsTier = 'uprizeos',
  nativeApps: providedNativeApps,
  t1PendingCount,
  t2PendingCount,
  activeWindowId,
  projects = [],
  initialCatalogTab = 'hydra',
  onOpenBasicWindow,
  onOpenConnectWorkspace,
  onOpenAppStore,
  onOpenA2aStudio,
  onOpenOccupyHead,
  onOpenBrain,
  onSummonAgentUi,
  onSwitchToSpatial,
  onLaunchNativeApp,
  onLaunchProject,
  onPromoteProject,
  onInstallSolution,
}: HydraDeskRailProps) {
  const [catalogTab, setCatalogTab] = useState<AppCatalogTab>(initialCatalogTab)
  const [fetchedNativeApps, setFetchedNativeApps] = useState<NativeAppCatalogItem[]>([])
  const [nativeLaunchNote, setNativeLaunchNote] = useState<string | null>(null)

  useEffect(() => {
    if (providedNativeApps && providedNativeApps.length > 0) return
    let cancelled = false
    const load = async () => {
      if (isPlatformBridgeAvailable()) {
        const res = await fetchNativeAppsCatalog({ tier: activeOsTier })
        if (!cancelled && res.ok && Array.isArray(res.data?.apps) && res.data.apps.length > 0) {
          setFetchedNativeApps(res.data.apps)
          return
        }
      }
      if (!cancelled) {
        const fallback = getStaticNativeAppsCatalog({ tier: activeOsTier })
        setFetchedNativeApps(fallback.apps || [])
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [activeOsTier, providedNativeApps])

  const tierNativeApps = (
    providedNativeApps && providedNativeApps.length > 0 ? providedNativeApps : fetchedNativeApps
  ).filter((app) => !app.tiers || app.tiers.length === 0 || app.tiers.includes(activeOsTier))

  const handleNativeClick = async (app: NativeAppCatalogItem) => {
    if (onLaunchNativeApp) {
      onLaunchNativeApp(app)
      return
    }
    if (isPlatformBridgeAvailable()) {
      const r = await launchNativeApp(app.id, activeOsTier)
      if (r.ok && (r.data?.launched || r.data?.focused)) {
        setNativeLaunchNote(`Launched ${app.name} (${r.data.method || 'native'})`)
        return
      }
    }
    const lower = app.id.toLowerCase()
    if (lower.includes('salescompel')) onOpenBasicWindow('salescompel')
    else if (lower.includes('zeroauthy')) onOpenBasicWindow('zeroauthy')
    else if (lower.includes('signxline')) onOpenOccupyHead('signxline')
    else if (lower.includes('gidora')) onOpenOccupyHead('gidora')
    else if (lower.includes('sophidora')) onOpenOccupyHead('sophidora')
    else if (lower.includes('servidora')) onOpenOccupyHead('servidora')
    else if (lower.includes('serenehr')) onOpenOccupyHead('serenehr')
    else if (lower.includes('whisperwell')) onOpenOccupyHead('whisperwell')
    else if (lower.includes('greetwell')) onOpenOccupyHead('greetwell')
    else if (lower.includes('datawell')) onOpenOccupyHead('datawell')
    else if (lower.includes('browser')) onOpenBasicWindow('browser')
    else if (lower.includes('awsh') || lower.includes('tui') || lower.includes('terminal')) onOpenBasicWindow('terminal')
    else if (lower.includes('strata') || lower.includes('files') || lower.includes('aitherone')) onOpenBasicWindow('files')
    else if (lower.includes('mail') || lower.includes('proton')) onOpenBasicWindow('proton')
    else onOpenA2aStudio('a2a')
  }

  const handleOpen = (item: HydraDeskRailApp) => {
    if (item.target.kind === 'a2a_studio') {
      onOpenA2aStudio(item.target.tab)
    } else if (item.target.kind === 'occupysaas') {
      onOpenOccupyHead(item.target.tab)
    } else if (item.target.kind === 'brain') {
      onOpenBrain()
    } else {
      onOpenBasicWindow(item.target.windowId)
    }
  }

  return (
    <aside
      data-hydra-desk-rail="true"
      aria-label="UprizeOS Hydra Desk 10-Headed Business Rail"
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 94%, transparent)',
        borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
      className="pointer-events-auto flex h-full w-[264px] shrink-0 flex-col border-r font-sans shadow-[16px_0_48px_rgba(0,0,0,0.68)] backdrop-blur-2xl"
    >
      {/* Header */}
      <div className="border-b border-white/[0.07] px-3.5 pt-3 pb-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
            <div>
              <div className="text-[13px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                Hydra Desk
              </div>
              <div className="font-mono text-[9.5px] text-[var(--dg-muted,#64748b)]">
                UprizeOS · 10-Headed Business
              </div>
            </div>
          </div>
          <span className="font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
            org:{org}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-1.5">
          <span className="flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--dg-muted,#64748b)]">
            <ShieldCheck className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
            <span>Pure Business · {themeLabel}</span>
          </span>
          <button
            type="button"
            onClick={onSwitchToSpatial}
            title="Switch to AitherOS — Spatial UI + Living 1M Particles (Personal + Work Hybrid)"
            className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300 transition hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeftRight className="h-2.5 w-2.5" strokeWidth={1.6} />
            <span>AitherOS</span>
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-hydra-connect-workspace="true"
            onClick={() => (onOpenConnectWorkspace ? onOpenConnectWorkspace() : onOpenBasicWindow('connect_workspace'))}
            title="Connect Antigravity, Claude Code, Codex, Cursor, Windsurf, Hermes, Remote MCPs, Local mcp.json &amp; External A2A/ACP"
            className="flex items-center justify-between rounded-md border border-white/[0.10] bg-white/[0.03] px-2 py-1.5 text-left text-[10.5px] font-medium text-slate-100 transition hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/12 hover:text-white"
          >
            <span className="flex items-center gap-1.5">
              <Plug className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>+ Connect</span>
            </span>
          </button>
          <button
            type="button"
            data-hydra-apps-store="true"
            onClick={() => onOpenAppStore?.()}
            title="Find, install &amp; pin all 30+ built Aitherium, OccupySaaS &amp; OpenAW apps"
            className="flex items-center justify-between rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-1.5 text-left text-[10.5px] font-medium text-amber-100 transition hover:border-amber-400/55 hover:bg-amber-500/20 hover:text-white"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-amber-300" strokeWidth={1.6} />
              <span>Apps &amp; Store</span>
            </span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="App Catalog Categories"
          className="mt-2.5 grid grid-cols-4 gap-1 border-t border-white/[0.06] pt-1 font-mono text-[10px]"
        >
          {(
            [
              { id: 'hydra', label: 'Hydra' },
              { id: 'projects', label: 'Projects' },
              { id: 'apps', label: 'Apps' },
              { id: 'solutions', label: 'Solutions' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={catalogTab === t.id}
              onClick={() => setCatalogTab(t.id)}
              className={`border-b-2 px-1 py-1.5 font-medium transition ${
                catalogTab === t.id
                  ? 'border-[var(--dg-accent,#38bdf8)] text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#64748b)] hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {catalogTab === 'projects' && (
        <div data-catalog-section="projects" className="flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5">
          <div className="px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Projects · Build App &amp; Dynamic UX ({projects.filter((pr) => pr.status !== 'completed').length})
          </div>
          {projects.filter((pr) => pr.status !== 'completed').length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-[11px] text-slate-400">
              No active Build App or agent UX projects yet. Build an app in OpenAW Ask or prompt the OS to populate Projects.
            </div>
          ) : (
            projects
              .filter((pr) => pr.status !== 'completed')
              .map((proj) => (
                <div key={proj.id} className="space-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                  <div className="text-[11.5px] font-semibold text-white">{proj.title}</div>
                  <div className="line-clamp-2 font-mono text-[9.5px] text-slate-400">{proj.summary}</div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onLaunchProject?.(proj)}
                      className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                    >
                      Launch in OS
                    </button>
                    {onPromoteProject && (
                      <button
                        type="button"
                        onClick={() => onPromoteProject(proj.id)}
                        className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                      >
                        Deploy to OS
                      </button>
                    )}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {catalogTab === 'apps' && (
        <div data-catalog-section="completed-apps" className="flex-1 space-y-1.5 overflow-y-auto px-2.5 py-2.5">
          {tierNativeApps.length > 0 && (
            <div data-hydra-native-apps="true" className="mb-2.5 space-y-1">
              <div className="flex items-center justify-between px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-sky-300">
                <span>Native awnix Apps · {activeOsTier}</span>
                <span className="text-[8.5px] text-slate-500">
                  {tierNativeApps.filter((a) => a.running || a.service_active).length}/{tierNativeApps.length}
                </span>
              </div>
              {nativeLaunchNote && (
                <div className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-2 py-1 font-mono text-[9px] text-sky-200">
                  {nativeLaunchNote}
                </div>
              )}
              {tierNativeApps.slice(0, 14).map((app) => {
                const isLive = Boolean(app.running || app.service_active)
                return (
                  <button
                    key={`native_${app.id}`}
                    type="button"
                    data-hydra-native-app={app.id}
                    onClick={() => void handleNativeClick(app)}
                    className="flex w-full items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2 py-1.5 text-left transition hover:border-sky-400/45 hover:bg-sky-500/[0.08]"
                    title={`${app.name}${app.subtitle ? ` — ${app.subtitle}` : ''}`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        isLive ? 'bg-sky-400 shadow-[0_0_6px_#38BDF8]' : 'bg-slate-600'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[11px] font-semibold text-slate-100">{app.name}</span>
                        <span className="shrink-0 rounded bg-white/[0.06] px-1 py-0.2 font-mono text-[8px] uppercase text-slate-400">
                          {app.kind}
                        </span>
                      </span>
                      {app.subtitle && (
                        <span className="block truncate font-mono text-[9px] text-slate-500">{app.subtitle}</span>
                      )}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                  </button>
                )
              })}
            </div>
          )}

          <div className="px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Completed Apps · Native OS
          </div>
          {HYDRA_DESK_BUSINESS_GROUPS.flatMap((g) => g.items).map((item) => (
            <button
              key={`app_${item.id}`}
              type="button"
              onClick={() => handleOpen(item)}
              className="flex w-full items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5 text-left transition hover:border-sky-400/35 hover:bg-white/[0.05]"
            >
              <span className="text-xs" style={{ color: item.accent }}>{item.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-semibold text-slate-100">{item.label}</span>
                <span className="block truncate font-mono text-[9px] text-slate-500">{item.sub}</span>
              </span>
            </button>
          ))}
          {projects
            .filter((pr) => pr.status === 'completed')
            .map((proj) => (
              <button
                key={`done_${proj.id}`}
                type="button"
                onClick={() => onLaunchProject?.(proj)}
                className="flex w-full items-center gap-2 rounded-lg border border-sky-400/25 bg-sky-500/[0.06] px-2 py-1.5 text-left transition hover:border-sky-400/50"
              >
                <span className="text-xs text-sky-300">✦</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold text-white">{proj.title}</span>
                  <span className="block truncate font-mono text-[9px] text-sky-300/80">Deployed App</span>
                </span>
              </button>
            ))}
        </div>
      )}

      {catalogTab === 'solutions' && (
        <div data-catalog-section="completed-solutions" className="flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5">
          <div className="px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Completed Solutions · Turnkey Bundles
          </div>
          {COMPLETED_SOLUTIONS.map((sol) => (
            <div key={sol.id} className="space-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11.5px] font-semibold text-white">{sol.title}</span>
                <span className="shrink-0 rounded-full border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[8.5px] text-sky-200">
                  {sol.badge}
                </span>
              </div>
              <div className="text-[10.5px] text-slate-400">{sol.summary}</div>
              <button
                type="button"
                onClick={() => onInstallSolution?.(sol.id)}
                className="w-full rounded-lg border border-sky-400/40 bg-sky-500/15 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                Install &amp; Launch Solution
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Business Job Groups */}
      {catalogTab === 'hydra' && (
      <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2.5">
        {HYDRA_DESK_BUSINESS_GROUPS.map((group) => (
          <div key={group.id} data-hydra-desk-group={group.id}>
            <div className="mb-1 flex items-center justify-between px-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              <span>{group.title}</span>
              <span className="text-[8.5px] text-slate-600">{group.items.length}</span>
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  (item.target.kind === 'basic' && activeWindowId === item.target.windowId) ||
                  (item.target.kind === 'a2a_studio' && activeWindowId === 'a2a_studio')
                return (
                  <div
                    key={item.id}
                    data-hydra-desk-app={item.id}
                    className={`group flex items-center gap-1 rounded-lg border px-1.5 py-1 transition ${
                      isActive
                        ? 'border-sky-400/35 bg-sky-500/12'
                        : 'border-transparent hover:border-white/[0.08] hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpen(item)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      title={`Open ${item.label} — ${item.sub}`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.07] bg-white/[0.02]">
                        <HydraItemGlyph id={item.id} accent={item.accent} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[11.5px] font-medium text-slate-100 group-hover:text-white">
                            {item.label}
                          </span>
                          {item.showBriefBadge && (
                            <span
                              data-hydra-desk-brief-badge="true"
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-amber-200"
                            >
                              <span>{t1PendingCount} T1</span>
                              {t2PendingCount > 0 && (
                                <span className="text-rose-300">· {t2PendingCount} T2</span>
                              )}
                            </span>
                          )}
                        </span>
                        <span className="block truncate font-mono text-[9px] text-slate-500">
                          {item.sub}
                        </span>
                      </span>
                    </button>

                    {item.agentId && item.summonPrompt && (
                      <button
                        type="button"
                        data-hydra-desk-summon={item.agentId}
                        onClick={() => onSummonAgentUi(item.agentId!, item.summonPrompt!)}
                        title={`Summon @${item.agentId} floating A2UI workspace`}
                        aria-label={`Summon ${item.label} Agent UI`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-transparent text-slate-500 transition hover:border-white/[0.12] hover:bg-white/[0.06] hover:text-[var(--dg-accent,#38bdf8)]"
                      >
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      )}

      {/* Footer Status */}
      <div className="border-t border-white/[0.08] px-3 py-2 font-mono text-[9.5px] text-slate-400">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sky-300">
            <Activity className="h-3 w-3" />
            <span>10 Heads Ready</span>
          </span>
          <span className="text-slate-500">F1–F10 Hydra Keys</span>
        </div>
      </div>
    </aside>
  )
}
