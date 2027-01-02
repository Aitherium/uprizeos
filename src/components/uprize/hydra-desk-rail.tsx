'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   HYDRA DESK · 10-HEADED PURE BUSINESS RAIL (UprizeOS Default Business Mode)

   Distraction-free pure-business operating surface activated by default on
   UprizeOS (`shellMode === 'hydra'`, `?mode=hydra`, `?scene=hydra-desk`,
   Waybar `Hydra Desk` toggle pill, or Voice `"hydra desk"` / `"work mode"`).

   Organizes all 10 Occupy Hydra Heads + Autopilot + Work Basics around
   5 Business Jobs, with 1-click Open, 1-click Summon Agent UI, clean
   collapsible slim-rail mode (56px) so it never obscures primary content,
   collapsible job groups, and instant keyboard search.
   ═══════════════════════════════════════════════════════════════════════════ */

import React, { memo, useEffect, useMemo, useState } from 'react'
import type { DeployedProjectEntry } from './openaw-cloud-bridge'
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Bot,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Ticket,
  Users,
  X,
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
        accent: '#34D399',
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
        accent: '#34D399',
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
  { key: 'F7', id: 'hd_greet', icon: '◉', label: 'Greetwell', hint: 'Support & $0 Local AI', accent: '#34D399' },
  { key: 'F8', id: 'hd_chat', icon: '◈', label: 'Whisperwell', hint: 'Team & Agent Streams', accent: '#38BDF8' },
  { key: 'F9', id: 'hd_server', icon: '▣', label: 'Server Mgr', hint: 'Roles, GPO & awpatch', accent: '#38BDF8' },
  { key: 'F10', id: 'hd_voice', icon: '◉', label: 'Voice Ops', hint: 'Hands-Free Business Ops', accent: '#38BDF8' },
]

export type AppCatalogTab = 'hydra' | 'projects' | 'apps' | 'solutions'

const CATALOG_TABS: readonly { id: AppCatalogTab; label: string }[] = [
  { id: 'hydra', label: 'Hydra' },
  { id: 'projects', label: 'Projects' },
  { id: 'apps', label: 'Apps' },
  { id: 'solutions', label: 'Solutions' },
]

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
  collapsed?: boolean
  defaultCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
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
    title: 'HearthOS Personal Suite',
    summary: 'OpenAW Ask, Live Web Search, Feed, Spaces, Messaging & Local Notes (Hearth Theme)',
    badge: 'Personal',
  },
]

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75'

const RAIL_TRANSITION =
  'transition-[color,background-color,border-color,transform,opacity] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none'

export function filterHydraDeskGroups(
  groups: readonly HydraDeskBusinessGroup[],
  query: string,
): HydraDeskBusinessGroup[] {
  const q = (query || '').trim().toLowerCase()
  if (!q) return [...groups]
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.sub.toLowerCase().includes(q) ||
          g.title.toLowerCase().includes(q),
      ),
    }))
    .filter((g) => g.items.length > 0)
}

function HydraDeskRailImpl({
  org = 'acme',
  themeLabel = 'Obsidian',
  activeOsTier = 'uprizeos',
  nativeApps: providedNativeApps,
  t1PendingCount,
  t2PendingCount,
  activeWindowId,
  projects = [],
  initialCatalogTab = 'hydra',
  collapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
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
  const [internalCollapsed, setInternalCollapsed] = useState(defaultCollapsed)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
  const [filterQuery, setFilterQuery] = useState('')
  const [fetchedNativeApps, setFetchedNativeApps] = useState<NativeAppCatalogItem[]>([])
  const [nativeLaunchNote, setNativeLaunchNote] = useState<string | null>(null)

  const isCollapsed =
    typeof controlledCollapsed === 'boolean' ? controlledCollapsed : internalCollapsed

  const setCollapsed = (next: boolean) => {
    setInternalCollapsed(next)
    onCollapsedChange?.(next)
  }

  useEffect(() => {
    if (!nativeLaunchNote) return
    const timer = window.setTimeout(() => setNativeLaunchNote(null), 4000)
    return () => window.clearTimeout(timer)
  }, [nativeLaunchNote])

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

  const filteredGroups = useMemo(
    () => filterHydraDeskGroups(HYDRA_DESK_BUSINESS_GROUPS, filterQuery),
    [filterQuery],
  )

  const allRailItems = useMemo(
    () => HYDRA_DESK_BUSINESS_GROUPS.flatMap((g) => g.items),
    [],
  )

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

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = CATALOG_TABS.findIndex((t) => t.id === catalogTab)
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setCatalogTab(CATALOG_TABS[(idx + 1) % CATALOG_TABS.length].id)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setCatalogTab(CATALOG_TABS[(idx - 1 + CATALOG_TABS.length) % CATALOG_TABS.length].id)
    }
  }

  const isItemActive = (item: HydraDeskRailApp) =>
    (item.target.kind === 'basic' && activeWindowId === item.target.windowId) ||
    (item.target.kind === 'a2a_studio' && activeWindowId === 'a2a_studio')

  return (
    <aside
      data-hydra-desk-rail="true"
      data-hydra-rail-collapsed={isCollapsed ? 'true' : 'false'}
      aria-label="UprizeOS Hydra Desk 10-Headed Business Rail"
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 94%, transparent)',
        borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
        color: 'var(--dg-fg, #f1f5f9)',
        boxShadow: 'inset -1px 0 0 rgba(255, 255, 255, 0.05), 16px 0 48px rgba(0, 0, 0, 0.65)',
        contain: 'layout paint',
      }}
      className={`pointer-events-auto flex h-full shrink-0 flex-col border-r font-sans backdrop-blur-md transition-[width] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        isCollapsed ? 'w-[56px]' : 'w-[264px]'
      }`}
    >
      {isCollapsed ? (
        /* ── COLLAPSED SLIM ICON RAIL (56px — never obscures primary canvas) ── */
        <div className="flex h-full flex-col items-center py-2.5">
          <button
            type="button"
            data-hydra-rail-collapse="true"
            aria-expanded="false"
            aria-label="Expand Hydra Desk rail"
            title="Expand Hydra Desk rail"
            onClick={() => setCollapsed(false)}
            className={`flex h-8 w-8 items-center justify-center rounded-[8px] border border-white/[0.10] bg-white/[0.04] text-[#f1f5f9] ${RAIL_TRANSITION} hover:border-[#38bdf8]/50 hover:bg-[#38bdf8]/12 ${FOCUS_RING}`}
          >
            <ChevronRight className="h-4 w-4 text-[#38bdf8]" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            data-hydra-connect-workspace="true"
            aria-label="Connect Agents, MCP & A2A"
            title="Connect Agents, MCP & A2A"
            onClick={() =>
              onOpenConnectWorkspace ? onOpenConnectWorkspace() : onOpenBasicWindow('connect_workspace')
            }
            className={`mt-2 flex h-8 w-8 items-center justify-center rounded-[8px] border border-white/[0.09] bg-white/[0.03] text-[#38bdf8] ${RAIL_TRANSITION} hover:border-[#38bdf8]/50 hover:bg-[#38bdf8]/14 ${FOCUS_RING}`}
          >
            <Plug className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>

          <div className="my-2 h-px w-7 bg-white/[0.08]" />

          <nav
            aria-label="Collapsed Hydra apps"
            className="flex flex-1 flex-col items-center gap-1 overflow-y-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {allRailItems.map((item) => {
              const active = isItemActive(item)
              return (
                <button
                  key={item.id}
                  type="button"
                  data-hydra-desk-app={item.id}
                  onClick={() => handleOpen(item)}
                  aria-label={`${item.label} — ${item.sub}`}
                  title={`${item.label} — ${item.sub}`}
                  className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border ${RAIL_TRANSITION} ${FOCUS_RING} ${
                    active
                      ? 'border-[#38bdf8]/45 bg-[#38bdf8]/14'
                      : 'border-transparent bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.06]'
                  }`}
                >
                  <HydraItemGlyph id={item.id} accent={item.accent} />
                  {item.showBriefBadge && (t1PendingCount > 0 || t2PendingCount > 0) && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#f5a642]"
                    />
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      ) : (
        /* ── EXPANDED HYDRA DESK RAIL (264px) ── */
        <>
          {/* Header */}
          <div className="border-b border-white/[0.07] px-3.5 pt-3 pb-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Briefcase
                  className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]"
                  strokeWidth={1.6}
                />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                    Hydra Desk
                  </div>
                  <div className="truncate font-mono text-[9.5px] text-[#94a3b8]">
                    UprizeOS · 10-Headed Business
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="font-mono text-[9.5px] text-[#94a3b8]">org:{org}</span>
                <button
                  type="button"
                  data-hydra-rail-collapse="true"
                  aria-expanded="true"
                  aria-label="Collapse Hydra Desk rail to slim icons"
                  title="Collapse rail to slim icon bar"
                  onClick={() => setCollapsed(true)}
                  className={`flex h-6 w-6 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.025] text-[#94a3b8] ${RAIL_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[9.5px] text-[#94a3b8]">
                <ShieldCheck className="h-3 w-3 text-[#34d399]" strokeWidth={1.6} />
                <span>Pure Business · {themeLabel}</span>
              </span>
              <button
                type="button"
                onClick={onSwitchToSpatial}
                title="Switch to AitherOS — Developer & Platform OS"
                className={`flex items-center gap-1 rounded-[6px] border border-white/[0.09] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-200 ${RAIL_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[#f1f5f9] ${FOCUS_RING}`}
              >
                <ArrowLeftRight className="h-2.5 w-2.5" strokeWidth={1.6} />
                <span>AitherOS</span>
              </button>
            </div>

            {onOpenAppStore ? (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-hydra-connect-workspace="true"
                  onClick={() =>
                    onOpenConnectWorkspace
                      ? onOpenConnectWorkspace()
                      : onOpenBasicWindow('connect_workspace')
                  }
                  title="Connect Coding Agents, Remote MCPs, Local mcp.json & External A2A/ACP"
                  className={`flex items-center justify-between rounded-[8px] border border-white/[0.10] bg-white/[0.03] px-2 py-1.5 text-left text-[10.5px] font-medium text-[#f1f5f9] ${RAIL_TRANSITION} hover:border-[#38bdf8]/50 hover:bg-[#38bdf8]/12 ${FOCUS_RING}`}
                >
                  <span className="flex items-center gap-1.5">
                    <Plug className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                    <span>+ Connect</span>
                  </span>
                </button>
                <button
                  type="button"
                  data-hydra-apps-store="true"
                  onClick={() => onOpenAppStore()}
                  title="Find, install & pin built Aitherium, OccupySaaS & OpenAW apps"
                  className={`flex items-center justify-between rounded-[8px] border border-[#f5a642]/35 bg-[#f5a642]/10 px-2 py-1.5 text-left text-[10.5px] font-medium text-amber-100 ${RAIL_TRANSITION} hover:border-[#f5a642]/55 hover:bg-[#f5a642]/18 hover:text-white ${FOCUS_RING}`}
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-[#f5a642]" strokeWidth={1.6} />
                    <span>Apps &amp; Store</span>
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-hydra-connect-workspace="true"
                onClick={() =>
                  onOpenConnectWorkspace
                    ? onOpenConnectWorkspace()
                    : onOpenBasicWindow('connect_workspace')
                }
                title="Connect Coding Agents, Remote MCPs, Local mcp.json & External A2A/ACP"
                className={`mt-2 flex w-full items-center justify-between rounded-[8px] border border-white/[0.10] bg-white/[0.03] px-2.5 py-1.5 text-left text-[11px] font-medium text-[#f1f5f9] ${RAIL_TRANSITION} hover:border-[#38bdf8]/50 hover:bg-[#38bdf8]/12 ${FOCUS_RING}`}
              >
                <span className="flex items-center gap-2">
                  <Plug className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                  <span>+ Connect</span>
                </span>
                <span className="font-mono text-[9px] text-[#94a3b8]">Agents · MCP · A2A</span>
              </button>
            )}

            <div
              role="tablist"
              aria-label="App Catalog Categories"
              onKeyDown={handleTabKeyDown}
              className="mt-2.5 grid grid-cols-4 gap-1 border-t border-white/[0.06] pt-1 font-mono text-[10px]"
            >
              {CATALOG_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === t.id}
                  onClick={() => setCatalogTab(t.id)}
                  className={`border-b-2 px-1 py-1.5 font-medium ${RAIL_TRANSITION} ${FOCUS_RING} ${
                    catalogTab === t.id
                      ? 'border-[var(--dg-accent,#38bdf8)] text-[var(--dg-fg,#f1f5f9)]'
                      : 'border-transparent text-[#94a3b8] hover:text-[#f1f5f9]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {catalogTab === 'projects' && (
            <div data-catalog-section="projects" className="flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5">
              <div className="px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#94a3b8]">
                Projects · Build App &amp; Dynamic UX ({projects.filter((pr) => pr.status !== 'completed').length})
              </div>
              {projects.filter((pr) => pr.status !== 'completed').length === 0 ? (
                <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-3 text-[11px] leading-relaxed text-[#94a3b8]">
                  No active Build App or agent UX projects yet. Build an app in OpenAW Ask or prompt the OS to populate Projects.
                </div>
              ) : (
                projects
                  .filter((pr) => pr.status !== 'completed')
                  .map((proj) => (
                    <div
                      key={proj.id}
                      className="space-y-1.5 rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-2.5"
                    >
                      <div className="text-[11.5px] font-semibold text-[#f1f5f9]">{proj.title}</div>
                      <div className="line-clamp-2 font-mono text-[9.5px] text-[#94a3b8]">{proj.summary}</div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onLaunchProject?.(proj)}
                          className={`rounded-[6px] border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 ${RAIL_TRANSITION} hover:bg-[#38bdf8]/25 ${FOCUS_RING}`}
                        >
                          Launch in OS
                        </button>
                        {onPromoteProject && (
                          <button
                            type="button"
                            onClick={() => onPromoteProject(proj.id)}
                            className={`rounded-[6px] border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200 ${RAIL_TRANSITION} hover:bg-[#38bdf8]/25 ${FOCUS_RING}`}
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
                  <div className="flex items-center justify-between px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#38bdf8]">
                    <span>Native awnix Apps · {activeOsTier}</span>
                    <span className="text-[8.5px] tabular-nums text-[#94a3b8]">
                      {tierNativeApps.filter((a) => a.running || a.service_active).length}/{tierNativeApps.length}
                    </span>
                  </div>
                  {nativeLaunchNote && (
                    <div
                      role="status"
                      className="rounded-[8px] border border-[#38bdf8]/35 bg-[#38bdf8]/12 px-2 py-1 font-mono text-[9px] text-sky-200"
                    >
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
                        className={`flex w-full items-center gap-2 rounded-[8px] border border-white/[0.07] bg-white/[0.025] px-2 py-1.5 text-left ${RAIL_TRANSITION} hover:border-[#38bdf8]/45 hover:bg-[#38bdf8]/[0.08] ${FOCUS_RING}`}
                        title={`${app.name}${app.subtitle ? ` — ${app.subtitle}` : ''}`}
                      >
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isLive ? 'bg-[#34d399] shadow-[0_0_6px_rgba(52,211,153,0.75)]' : 'bg-[#7b8ba1]/60'
                          }`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[11px] font-semibold text-[#f1f5f9]">{app.name}</span>
                            <span className="shrink-0 rounded-[6px] bg-white/[0.06] px-1 py-px font-mono text-[8px] uppercase text-[#94a3b8]">
                              {app.kind}
                            </span>
                          </span>
                          {app.subtitle && (
                            <span className="block truncate font-mono text-[9px] text-[#7b8ba1]">
                              {app.subtitle}
                            </span>
                          )}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#7b8ba1]" />
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#94a3b8]">
                Completed Apps · Native OS
              </div>
              {allRailItems.map((item) => (
                <button
                  key={`app_${item.id}`}
                  type="button"
                  onClick={() => handleOpen(item)}
                  className={`flex w-full items-center gap-2 rounded-[8px] border border-white/[0.07] bg-white/[0.02] px-2 py-1.5 text-left ${RAIL_TRANSITION} hover:border-[#38bdf8]/35 hover:bg-white/[0.06] ${FOCUS_RING}`}
                >
                  <span className="text-xs" style={{ color: item.accent }}>
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold text-[#f1f5f9]">{item.label}</span>
                    <span className="block truncate font-mono text-[9px] text-[#7b8ba1]">{item.sub}</span>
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
                    className={`flex w-full items-center gap-2 rounded-[8px] border border-[#38bdf8]/25 bg-[#38bdf8]/[0.06] px-2 py-1.5 text-left ${RAIL_TRANSITION} hover:border-[#38bdf8]/50 ${FOCUS_RING}`}
                  >
                    <span className="text-xs text-[#38bdf8]">✦</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold text-[#f1f5f9]">{proj.title}</span>
                      <span className="block truncate font-mono text-[9px] text-sky-300/80">Deployed App</span>
                    </span>
                  </button>
                ))}
            </div>
          )}

          {catalogTab === 'solutions' && (
            <div data-catalog-section="completed-solutions" className="flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5">
              <div className="px-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#94a3b8]">
                Completed Solutions · Turnkey Bundles
              </div>
              {COMPLETED_SOLUTIONS.map((sol) => (
                <div
                  key={sol.id}
                  className="space-y-1.5 rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-2.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11.5px] font-semibold text-[#f1f5f9]">{sol.title}</span>
                    <span className="shrink-0 rounded-full border border-[#38bdf8]/35 bg-[#38bdf8]/15 px-1.5 py-0.5 font-mono text-[8.5px] text-sky-200">
                      {sol.badge}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[#94a3b8]">{sol.summary}</div>
                  <button
                    type="button"
                    onClick={() => onInstallSolution?.(sol.id)}
                    className={`w-full rounded-[8px] border border-[#38bdf8]/40 bg-[#38bdf8]/15 py-1 font-mono text-[10px] font-semibold text-sky-200 ${RAIL_TRANSITION} hover:bg-[#38bdf8]/25 ${FOCUS_RING}`}
                  >
                    Install &amp; Launch Solution
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Business Job Groups + Quick Filter */}
          {catalogTab === 'hydra' && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="px-2.5 pt-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2 h-3 w-3 text-[#7b8ba1]" />
                  <input
                    type="search"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && filterQuery) {
                        e.stopPropagation()
                        setFilterQuery('')
                      }
                    }}
                    data-hydra-rail-filter="true"
                    aria-label="Filter Hydra Desk apps"
                    placeholder="Filter heads & tools…"
                    className={`w-full rounded-[8px] border border-white/[0.08] bg-white/[0.03] py-1 pl-7 pr-6 text-[10.5px] text-[#f1f5f9] placeholder:text-[#7b8ba1] ${RAIL_TRANSITION} focus:border-[#38bdf8]/50 ${FOCUS_RING}`}
                  />
                  {filterQuery && (
                    <button
                      type="button"
                      aria-label="Clear filter"
                      onClick={() => setFilterQuery('')}
                      className={`absolute right-1.5 rounded-[6px] p-0.5 text-[#94a3b8] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <nav className="flex-1 space-y-2.5 overflow-y-auto px-2.5 py-2.5">
                {filteredGroups.length === 0 ? (
                  <div className="rounded-[12px] border border-white/[0.07] bg-white/[0.02] p-3 text-center text-[11px] text-[#94a3b8]">
                    No Hydra heads match “{filterQuery}”.
                  </div>
                ) : (
                  filteredGroups.map((group) => {
                    const groupCollapsed = !filterQuery && Boolean(collapsedGroups[group.id])
                    return (
                      <div key={group.id} data-hydra-desk-group={group.id}>
                        <button
                          type="button"
                          aria-expanded={!groupCollapsed}
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [group.id]: !prev[group.id],
                            }))
                          }
                          className={`mb-1 flex w-full items-center justify-between rounded-[6px] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#94a3b8] ${RAIL_TRANSITION} hover:bg-white/[0.04] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                        >
                          <span className="flex items-center gap-1">
                            <ChevronDown
                              className={`h-2.5 w-2.5 transition-transform duration-[160ms] motion-reduce:transition-none ${
                                groupCollapsed ? '-rotate-90' : ''
                              }`}
                            />
                            <span>{group.title}</span>
                          </span>
                          <span className="text-[8.5px] tabular-nums text-[#7b8ba1]">
                            {group.items.length}
                          </span>
                        </button>
                        {!groupCollapsed && (
                          <div className="space-y-0.5">
                            {group.items.map((item) => {
                              const isActive = isItemActive(item)
                              return (
                                <div
                                  key={item.id}
                                  data-hydra-desk-app={item.id}
                                  className={`group relative flex items-center gap-1 rounded-[8px] border px-1.5 py-1 ${RAIL_TRANSITION} ${
                                    isActive
                                      ? 'border-[#38bdf8]/40 bg-[#38bdf8]/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                                      : 'border-transparent hover:border-white/[0.09] hover:bg-white/[0.045]'
                                  }`}
                                >
                                  {isActive && (
                                    <span
                                      aria-hidden="true"
                                      className="pointer-events-none absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-r-full bg-[#38bdf8]"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleOpen(item)}
                                    className={`flex min-w-0 flex-1 items-center gap-2 rounded-[6px] text-left ${FOCUS_RING}`}
                                    title={`Open ${item.label} — ${item.sub}`}
                                  >
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.025]">
                                      <HydraItemGlyph id={item.id} accent={item.accent} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="flex items-center gap-1.5">
                                        <span className="truncate text-[11.5px] font-medium text-[#f1f5f9]">
                                          {item.label}
                                        </span>
                                        {item.showBriefBadge && (
                                          <span
                                            data-hydra-desk-brief-badge="true"
                                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#f5a642]/40 bg-[#f5a642]/15 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tabular-nums text-amber-200"
                                          >
                                            <span>{t1PendingCount} T1</span>
                                            {t2PendingCount > 0 && (
                                              <span className="text-red-300">· {t2PendingCount} T2</span>
                                            )}
                                          </span>
                                        )}
                                      </span>
                                      <span className="block truncate font-mono text-[9px] text-[#7b8ba1]">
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
                                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-transparent text-[#7b8ba1] opacity-70 ${RAIL_TRANSITION} hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-[#38bdf8] group-hover:opacity-100 group-focus-within:opacity-100 ${FOCUS_RING}`}
                                    >
                                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
                                    </button>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </nav>
            </div>
          )}

          {/* Footer Status */}
          <div className="border-t border-white/[0.07] px-3 py-2 font-mono text-[9.5px] text-[#94a3b8]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[#34d399]">
                <Activity className="h-3 w-3" />
                <span>10 Heads Ready</span>
              </span>
              <span className="text-[#7b8ba1]">F1–F10 Hydra Keys</span>
            </div>
          </div>
        </>
      )}
    </aside>
  )
}

export const HydraDeskRail = memo(HydraDeskRailImpl)
HydraDeskRail.displayName = 'HydraDeskRail'

export default HydraDeskRail
