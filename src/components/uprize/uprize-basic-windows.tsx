'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS NATIVE BASIC WINDOWS — 100% Pure, Zero-Aitherium OS Fundamentals

   Provides clean, standalone draggable/maximizable OS windows for the core
   operating system basics:
     • Browser  (URL bar, bookmarks, sandboxed web frame + pop-out)
     • Terminal (live interactive UprizeOS shell wired to voice/AI/apps/files)
     • Files    (localStorage virtual filesystem + 1-click "Open in AI App")
     • Settings (Zen/Workspace/Power mode, voice/TTS, GPU density, geometry)
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  Copy,
  CornerDownLeft,
  ExternalLink,
  FileText,
  Folder,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Plug,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { AetherSceneId, ParticleDensity } from './aether-particle-field'
import { AETHER_SCENES } from './aether-particle-field'
import type { UprizeShellMode } from './waybar-top-bar'
import { probeUprizeIntegrationsClient } from './static-client-fallback'
import { enableLocalNodeProbing, hasLocalNodeOptIn, isLoopbackUrl } from '@/lib/local-node-optin'
import {
  applyOsControlWithReadBack,
  getLatestOsControlReceipts,
  readClientOsState,
  type ClientOsState,
  type OsControlReceipt,
} from '@/lib/os-control'
import type { OsTierId } from '@/lib/context-envelope'
import { isBrowserVoiceSupported } from './voice-command-engine'
import { invokeNativeSpatial, isNativeSpatialDesktop } from './native-bridge'
import { resolveBasicAppUrl } from './uprize-basics'
import { A2uiBlock } from '../a2ui/a2ui-block'
import { EnterpriseWorkOsWindow } from './enterprise-workos-window'
import { OccupySaasSuiteWindow, type OccupySaasLaunchCommand, type OccupySaasTab } from './occupysaas-suite-window'
import { OsDrilldownModal, OsSmallActionModal } from './os-drill-modals'
import { fetchOpenawFairiesClusterBundle, fetchOpenawHydraBundle, getOpenawContext, openawFetch } from './openaw-cloud-bridge'
import { ServerManagerWindow, type ServerManagerLaunchCommand } from './server-manager-window'
import { A2aMcpStudioWindow, type A2aMcpStudioLaunchCommand } from './a2a-mcp-studio-window'
import { HomeOsOpenAwSurface } from './homeos-openaw-surface'
import {
  FairiesResearchSoftwareWindow,
  type FairiesPlatformChildWindowTarget,
  type FairiesPlatformTab,
} from './fairies-research-software-window'
import {
  ConnectWorkspaceWindow,
  type ConnectWorkspaceTab,
} from './connect-workspace-window'
import {
  createAitherOneProposal,
  createDeal,
  DEAL_STAGES,
  discoverOidc,
  formatMoney,
  getEnterpriseStatus,
  getObscuraStatus,
  getProtonDriveList,
  getProtonMailInbox,
  getProtonPassVaults,
  getProtonStatus,
  getZeroAuthySession,
  importSalesforce,
  isPlatformBridgeAvailable,
  listAccounts,
  listDeals,
  LOCAL_HOST_REQUIRED,
  logoutZeroAuthy,
  provisionZeroAuthy,
  renderArtCraftVisual,
  runObscuraTask,
  runProtonDoctor,
  seedSalesDemo,
  sendAitherMail,
  shareDealToCompanyBrain,
  startZeroAuthyPkce,
  updateDeal,
  updateProtonSetting,
  type Account,
  type A2aSpawnWindowSpec,
  type Deal,
  type EnterpriseStatus,
  type OidcDiscovery,
  type PlatformTierId,
  type ProtonDoctorResult,
  type ProtonDriveList,
  type ProtonMailInbox,
  type ProtonPassVaults,
  type ProtonStatus,
} from './platform-bridge'

export const UPRIZE_BASIC_TOUCH_DRAG_V2_MARKER = 'uprize-basic-touch-drag-v2'

export type BasicWindowId = 'browser' | 'terminal' | 'files' | 'settings' | 'openaw' | 'zeroauthy' | 'salescompel' | 'proton' | 'workos' | 'occupysaas' | 'server_manager' | 'a2a_studio' | 'platform_command' | 'connect_workspace'

export interface BasicWindowCustomSnapshot {
  html: string
  a2uiSource?: string
  title: string
  prompt: string
}

export interface BasicOsWindow {
  id: BasicWindowId
  ownerTier?: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
  title: string
  initialUrl?: string
  customHtml?: string
  customA2ui?: string
  customTitle?: string
  customPrompt?: string
  customHistory?: BasicWindowCustomSnapshot[]
  customLoading?: boolean
  customError?: string
  showNative?: boolean
  minimized: boolean
  maximized: boolean
  x: number
  y: number
  w: number
  h: number
  z: number
}

interface LocalFileEntry {
  id: string
  folder: 'Notes' | 'Projects' | 'Prompts'
  name: string
  content: string
  updatedAt: string
}

const FILES_STORAGE_KEY = 'uprizeos:files:v1'

const DEFAULT_FILES: LocalFileEntry[] = [
  {
    id: 'f_welcome',
    folder: 'Notes',
    name: 'welcome.md',
    content:
      '# UprizeOS\n\nSimple OS basics + dynamically generated AI apps.\n\n- Press Alt+V to speak any command or app idea\n- Press Alt+Space for the concentric Radial Quick Menu\n- Press Alt+R for your 3D Spatial Rolodex\n- Press F1–F10 to drive the focused app without a mouse\n',
    updatedAt: 'Today',
  },
  {
    id: 'f_prompts',
    folder: 'Prompts',
    name: 'favorite-apps.md',
    content:
      '# Dynamic App Ideas\n\n- Build a personal budget & 12-month runway calculator\n- Compare ultrawide monitors under $900\n- Create a daily focus timer and priority checklist\n- Research local-first voice UX patterns\n',
    updatedAt: 'Today',
  },
  {
    id: 'f_project',
    folder: 'Projects',
    name: 'scratchpad.md',
    content:
      '# Scratchpad\n\nClick "Generate AI App" below to turn this note directly into an interactive workspace window.\n',
    updatedAt: 'Today',
  },
]

function loadLocalFiles(): LocalFileEntry[] {
  if (typeof window === 'undefined') return DEFAULT_FILES
  try {
    const raw = window.localStorage.getItem(FILES_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_FILES
  } catch {
    return DEFAULT_FILES
  }
}

export interface BasicWindowHostProps {
  windows: readonly BasicOsWindow[]
  focusedId: BasicWindowId | null
  swept: boolean
  accentHex: string
  shellMode: UprizeShellMode
  density: ParticleDensity
  sceneId: AetherSceneId
  ttsEnabled: boolean
  onFocus: (id: BasicWindowId) => void
  onMove: (id: BasicWindowId, x: number, y: number) => void
  onResize: (id: BasicWindowId, w: number, h: number) => void
  onToggleMaximize: (id: BasicWindowId) => void
  onMinimize: (id: BasicWindowId) => void
  onClose: (id: BasicWindowId) => void
  onCustomize: (id: BasicWindowId, prompt: string) => void
  onUndoCustom: (id: BasicWindowId) => void
  onToggleNative: (id: BasicWindowId) => void
  onRunCommand: (cmd: string) => void
  onGenerateFromText: (prompt: string) => void
  onChangeShellMode: (m: UprizeShellMode) => void
  onChangeDensity: (d: ParticleDensity) => void
  onChangeScene: (s: AetherSceneId) => void
  onToggleTts: () => void
  serverLaunchCommand?: ServerManagerLaunchCommand | null
  a2aLaunchCommand?: A2aMcpStudioLaunchCommand | null
  occupySaasLaunchCommand?: OccupySaasLaunchCommand | null
  platformCommandInitialTab?: FairiesPlatformTab
  onPlatformCommandTabChange?: (tab: FairiesPlatformTab) => void
  onSpawnPlatformChildWindow?: (target: FairiesPlatformChildWindowTarget) => void
  workspaceSlug?: string
  connectWorkspaceInitialTab?: ConnectWorkspaceTab
  onConnectWorkspaceTabChange?: (tab: ConnectWorkspaceTab) => void
  onOpenMcpStudio?: () => void
  onLaunchNativeApp?: (id: string, tier?: PlatformTierId) => void | Promise<void>
  onAskAgent?: (agent: string, prompt: string) => void
  onOpenServerOobe?: () => void
  onOpenBasicWindow?: (id: BasicWindowId, url?: string) => void
  onSpawnChildWindow?: (target: { basicId?: BasicWindowId; hydraTab?: OccupySaasTab; title?: string }) => void
  onSpawnAgentWindow?: (spec: A2aSpawnWindowSpec) => void
  onSummonAgentUi?: (agentId: string, prompt: string) => void
  onOpenMcpTool?: (pack: string, tool: string) => void
}

const BASIC_CUSTOMIZE_CHIPS: Record<BasicWindowId, readonly string[]> = {
  browser: ['Distraction-free reader', 'Add bookmark manager', 'Split research notes'],
  terminal: ['Add live GPU/CPU telemetry', 'Command cheat-sheet rail', 'Script runner deck'],
  files: ['Kanban board view', 'Tag filter & search', 'Markdown split preview'],
  settings: ['Audio & visual theme lab', 'Shortcut cheat-sheet', 'Performance profiler'],
  openaw: ['Live web search & feed', 'Spaces & messaging switcher', 'Local-first notes capture'],
  zeroauthy: ['Live OIDC & MFA audit board', 'Tenant client matrix', 'Token inspector'],
  salescompel: ['Deal funnel & forecast chart', 'Lead triage kanban', 'Quarterly KPI board'],
  proton: ['SoD & escrow compliance audit', 'Encrypted mail triage deck', 'Lumo AI zero-log workspace'],
  workos: ['Executive SOC2 & audit summary', 'SSO & domain readiness matrix', 'RBAC policy simulator'],
  occupysaas: ['Full 10-headed Occupy Hydra topology & SSO graph', 'Revenue-to-eSignature funnel board', 'Hire-to-Onboard HR & IT cockpit'],
  server_manager: ['Server capacity & RAM/Disk gauge', 'Split-horizon Caddy TLS topology map', 'Workstation GPO compliance matrix'],
  a2a_studio: ['16-agent A2A handoff topology', 'Live MCP tool telemetry grid', '60s Morning Brief executive board'],
  platform_command: ['Software Factory awsh & Fusion deck', '62 Forge Personas division matrix', 'Silicon RTX 5090 + Spark telemetry'],
  connect_workspace: ['Coding agents auto-wire matrix', 'BYO Remote MCP & mcp.json inspector', 'External A2A / ACP capability envelopes'],
}

function BrowserBody({
  accentHex,
  initialUrl,
  onGenerateFromText,
}: {
  accentHex: string
  initialUrl?: string
  onGenerateFromText: (prompt: string) => void
}) {
  const defaultUrl = initialUrl || 'https://en.wikipedia.org/wiki/Operating_system'
  const [urlInput, setUrlInput] = useState(defaultUrl)
  const [activeUrl, setActiveUrl] = useState(defaultUrl)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [obscuraOnline, setObscuraOnline] = useState<boolean | null>(null)
  const [obscuraBusy, setObscuraBusy] = useState(false)
  const [obscuraNote, setObscuraNote] = useState('')
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive

  useEffect(() => {
    if (initialUrl && initialUrl !== activeUrl) {
      setUrlInput(initialUrl)
      setActiveUrl(initialUrl)
    }
  }, [initialUrl]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!bridge) return
    void getObscuraStatus().then((r) => {
      if (r.offline) setBridgeLive(false)
      setObscuraOnline(Boolean(r.ok && (r.data.reachable || r.data.online)))
    })
  }, [bridge])

  const artcraftUrl = resolveBasicAppUrl({ url: 'https://getartcraft.com/', nativeUrl: 'http://127.0.0.1:12345' }) || 'https://getartcraft.com/'

  const bookmarks = [
    { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Operating_system' },
    { label: 'Hacker News', url: 'https://news.ycombinator.com/' },
    { label: 'ArtCraft', url: artcraftUrl },
    { label: 'MDN Docs', url: 'https://developer.mozilla.org/' },
  ]

  const runObscuraExtract = async () => {
    setObscuraBusy(true)
    setObscuraNote('')
    const r = await runObscuraTask(activeUrl, 'extract_text')
    setObscuraBusy(false)
    setObscuraNote(
      r.ok
        ? `Obscura extracted ${(r.data.text || '').slice(0, 140) || 'page snapshot'} (${r.data.engine || 'obscura'})`
        : `Obscura: ${r.error || 'offline'}`,
    )
  }

  const navigate = (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    const target = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('.')
        ? `https://${trimmed}`
        : `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`
    setUrlInput(target)
    setActiveUrl(target)
  }

  return (
    <div className="flex h-full flex-col bg-[#05080F]">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          navigate(urlInput)
        }}
        className="flex items-center gap-1.5 border-b border-white/[0.08] bg-[#080C15] px-2.5 py-2"
      >
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          title="Reload"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Enter URL or search..."
          className="flex-1 rounded-lg border border-white/[0.10] bg-black/50 px-3 py-1 font-mono text-xs text-white placeholder:text-slate-500 focus:border-white/25 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-950"
          style={{ backgroundColor: accentHex }}
        >
          Go
        </button>
        {bridge && (
          <button
            type="button"
            disabled={obscuraBusy}
            onClick={() => void runObscuraExtract()}
            title="Extract active page via local Obscura (:3000) with zero cloud cookies"
            className={`rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
              obscuraOnline
                ? 'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {obscuraBusy ? 'Obscura…' : obscuraOnline ? '● Obscura' : '○ Obscura'}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onGenerateFromText(
              `Build an interactive web reader, summary, and research workspace for ${activeUrl}`,
            )
          }
          title="Remix this page into a live prompt-customizable AI App"
          className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
        >
          <Sparkles className="h-3 w-3" />
          <span className="hidden sm:inline">AI Remix</span>
        </button>
        <button
          type="button"
          onClick={() => { setUrlInput(activeUrl); setActiveUrl(activeUrl); onGenerateFromText(`Extract key facts and build an interactive briefing view for ${activeUrl}`) }}
          title="Open live interactive view inside OS"
          className="rounded-lg border border-white/[0.10] p-1.5 text-slate-300 hover:bg-white/[0.08] hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </form>

      {obscuraNote && (
        <div
          data-uprize-obscura-note="true"
          className="flex items-center justify-between gap-2 border-b border-sky-400/20 bg-sky-500/10 px-3 py-1 font-mono text-[10px] text-sky-200"
        >
          <span className="truncate">{obscuraNote}</span>
          <button
            type="button"
            onClick={() => setObscuraNote('')}
            className="shrink-0 text-slate-400 hover:text-white"
            aria-label="Dismiss Obscura output"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5 border-b border-white/[0.06] bg-[#060911] px-2.5 py-1.5">
        {bookmarks.map((b) => (
          <button
            key={b.label}
            type="button"
            onClick={() => navigate(b.url)}
            className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-white/20 hover:text-white"
          >
            {b.label}
          </button>
        ))}
        <span className="ml-auto hidden font-mono text-[9px] text-slate-500 sm:inline">
          In-OS Sovereign Frame · AI Remix ready
        </span>
      </div>

      <iframe
        key={`${activeUrl}_${reloadNonce}`}
        src={activeUrl}
        title="UprizeOS Browser"
        sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
        className="min-h-0 w-full flex-1 border-0 bg-white"
      />
    </div>
  )
}

function TerminalBody({
  accentHex,
  onRunCommand,
  onGenerateFromText,
}: {
  accentHex: string
  onRunCommand: (cmd: string) => void
  onGenerateFromText: (prompt: string) => void
}) {
  const [lines, setLines] = useState<Array<{ kind: 'in' | 'out'; text: string }>>([
    { kind: 'out', text: 'UprizeOS Shell v1.0 — type "help", any OS command, or "gen <app idea>"' },
  ])
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = input.trim()
    if (!raw) return
    setInput('')
    const lower = raw.toLowerCase()
    const slug = getOpenawContext().slug || 'openaw'
    const next: Array<{ kind: 'in' | 'out'; text: string }> = [{ kind: 'in', text: raw }]

    if (lower === 'clear') {
      setLines([])
      return
    }
    if (lower === 'help') {
      const nativeExtra = isNativeSpatialDesktop()
        ? [
            '  awsh / adk / awnode / awdesk    Launch AitherShell, ADK, awnode, or Aither Desk (:47931)',
            '  aitherone / decisions / strata  Launch AitherOne, Decision Cards, AitherStrata, or Care',
            '  open <app>                      Also supports awdesk, decisions, aitherone, awsh, awnode, care, awbeam, awcast, microsec, fusion',
          ]
        : []
      next.push({
        kind: 'out',
        text: [
          'Commands:',
          '  brief | deals | issues | incidents   Query live OpenAW workspace Hydra Ops, CRM, Gidora & Servidora',
          '  fleet | swarms | agents              Inspect FAIRIES cluster nodes, Swarm100K & A2A specialists',
          '  gen <prompt>                         Generate a live interactive A2UI app window',
          '  mcp <https://...>                    Mount an external MCP-to-UI app window',
          '  open <app>                           Open browser | files | settings | salescompel | occupysaas | server | earth | copilot',
          '  ws <1|2|3|4>                         Switch workspace (1 Canvas, 2 Swarms, 3 Earth, 4 AI Apps)',
          '  mode <zen|workspace|power>',
          '  uname / date / ls / clear',
          ...nativeExtra,
        ].join('\n'),
      })
    } else if (/^(brief|deals|issues|incidents|fleet|nodes|swarms|agents|status)$/i.test(lower)) {
      setLines((prev) => [...prev, ...next, { kind: 'out', text: `Querying w/${slug} (${lower})…` }])
      void (async () => {
        try {
          if (lower === 'fleet' || lower === 'nodes' || lower === 'swarms' || lower === 'agents') {
            const fb = await fetchOpenawFairiesClusterBundle(slug)
            const outLines = [
              `FAIRIES Cluster (w/${fb.slug}) · ${fb.live ? 'LIVE' : 'Preview'}`,
              `  Fleet nodes: ${fb.fleetNodes.length} · Agents: ${fb.agents.length} · Tasks: ${fb.tasks.length} · MCP: ${fb.mcpServers.length}`,
              ...fb.fleetNodes.slice(0, 5).map((n) => `  • ${n.name} [${n.status}] ${n.gpu || n.role || n.endpoint || ''}`),
              ...fb.agents.slice(0, 5).map((a) => `  • @${a.id} (${a.status || 'active'}) ${a.role || a.name}`),
            ]
            setLines((prev) => [...prev, { kind: 'out', text: outLines.join('\n') }])
          } else {
            const hb = await fetchOpenawHydraBundle(slug)
            const outLines: string[] = [`Hydra Workspace w/${hb.slug} · ${hb.live ? 'LIVE D1' : 'Preview'}`]
            if (lower === 'brief' || lower === 'status') {
              const t1 = (hb.brief?.t1_brief_cards || []).filter((c) => c.status === 'pending').length
              const t2 = (hb.brief?.t2_decision_cards || []).filter((c) => c.status === 'pending').length
              const t0 = (hb.brief?.t0_receipts || []).length
              outLines.push(`  Morning Brief: ${t1} T1 pending · ${t2} T2 pending · ${t0} T0 receipts`)
              outLines.push(`  CRM Deals: ${hb.deals?.length ?? 0} · Gidora Issues: ${hb.issues?.length ?? 0} · Servidora Tickets: ${hb.incidents?.length ?? 0}`)
            } else if (lower === 'deals') {
              const ds = hb.deals || []
              outLines.push(...(ds.length > 0 ? ds.slice(0, 8).map((d) => `  • ${d.name} (${d.stage || 'open'}) ${formatMoney(d.amount, d.currency)}`) : ['  (0 deals in workspace)']))
            } else if (lower === 'issues') {
              const is = hb.issues || []
              outLines.push(...(is.length > 0 ? is.slice(0, 8).map((i) => `  • [${i.issue_key}] ${i.title} (${i.status})`) : ['  (0 issues in workspace)']))
            } else if (lower === 'incidents') {
              const incs = hb.incidents || []
              outLines.push(...(incs.length > 0 ? incs.slice(0, 8).map((x) => `  • [${x.number}] ${x.short_description} (${x.priority} · ${x.state})`) : ['  (0 incidents in workspace)']))
            }
            setLines((prev) => [...prev, { kind: 'out', text: outLines.join('\n') }])
          }
        } catch (err) {
          setLines((prev) => [...prev, { kind: 'out', text: `Query error: ${err instanceof Error ? err.message : 'failed'}` }])
        }
      })()
      return
    } else if (/^(awsh|adk|awdk|awnode|awstack|awdesk|desk|aither-desk|decisions|aitherone|aithermail|aitherbrowser|nexus|gobbonet|gargtracker|certtracker|swarm|awcode|strata|care|system-care|awbeam|awcast|awdive|microsec|fusion)$/i.test(lower)) {
      if (isNativeSpatialDesktop() && invokeNativeSpatial('app.open', { app: lower })) {
        next.push({ kind: 'out', text: `Launched native desktop app: ${lower}` })
      } else if (lower === 'salescompel' || lower === 'zeroauthy') {
        onRunCommand(`open ${lower}`)
        next.push({ kind: 'out', text: `Opened ${lower}` })
      } else {
        next.push({
          kind: 'out',
          text: `${lower} is a local host CLI/app — run inside the native UprizeOS desktop host or a local system terminal.`,
        })
      }
    } else if (/^open\s+(awsh|adk|awdk|awnode|awstack|awdesk|desk|aither-desk|awdesk-overlay|awdesk-fleet|decisions|aither-decisions|aitherone|aitherone-sheets|aitherone-slides|aitherone-publish|aithermail|aither-mail|aitherbrowser|aither-browser|nexus|aither-nexus|gobbonet|gargtracker|certtracker|swarm|awcode|strata|care|system-care|awbeam|awcast|awdive|microsec|fusion|chat|mail|darkmatters|iris|eusyra|eusyra-studio|openaw|doctor|calendar)$/i.test(lower)) {
      const target = lower.split(/\s+/)[1]
      if (isNativeSpatialDesktop() && invokeNativeSpatial('app.open', { app: target })) {
        next.push({ kind: 'out', text: `Opened native app: ${target}` })
      } else if (target === 'salescompel' || target === 'zeroauthy' || target === 'mail') {
        onRunCommand(`open ${target === 'mail' ? 'proton' : target}`)
        next.push({ kind: 'out', text: `Opened ${target}` })
      } else {
        next.push({
          kind: 'out',
          text: `${target} requires the local UprizeOS desktop host — run locally or open Orientation & Download (Alt+O).`,
        })
      }
    } else if (lower === 'uname' || lower === 'uname -a') {
      const plat = typeof navigator !== 'undefined' && navigator.platform ? navigator.platform : 'web'
      next.push({ kind: 'out', text: `UprizeOS 1.0.0 (${plat}) WebGL2 A2UI/0.9 AG-UI` })
    } else if (lower === 'date') {
      next.push({ kind: 'out', text: new Date().toString() })
    } else if (lower === 'ls') {
      const files = loadLocalFiles()
      next.push({ kind: 'out', text: files.map((f) => `${f.folder}/${f.name}`).join('   ') })
    } else if (/^gen\s+/i.test(raw)) {
      const prompt = raw.replace(/^gen\s+/i, '').trim()
      onGenerateFromText(prompt)
      next.push({ kind: 'out', text: `Spawning dynamic AI app: "${prompt}"` })
    } else if (/^ws\s+([1-4])$/i.test(lower)) {
      const n = lower.split(/\s+/)[1]
      onRunCommand(`workspace ${n}`)
      next.push({ kind: 'out', text: `Switched to Workspace ${n}` })
    } else if (/^mode\s+(zen|workspace|power)$/i.test(lower)) {
      const m = lower.split(/\s+/)[1]
      onRunCommand(`${m} mode`)
      next.push({ kind: 'out', text: `Switched to ${m} mode` })
    } else {
      onRunCommand(raw)
      next.push({ kind: 'out', text: `Dispatched → ${raw}` })
    }

    setLines((prev) => [...prev, ...next])
  }

  return (
    <div className="flex h-full flex-col bg-[#04060B] font-mono text-xs">
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
        {lines.map((l, i) => (
          <div key={i} className="whitespace-pre-wrap leading-relaxed">
            {l.kind === 'in' ? (
              <span>
                <span style={{ color: accentHex }}>uprize@os</span>
                <span className="text-slate-500">:~$ </span>
                <span className="text-white">{l.text}</span>
              </span>
            ) : (
              <span className="text-slate-300">{l.text}</span>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form
        onSubmit={submit}
        className="flex items-center gap-2 border-t border-white/[0.08] bg-black/50 px-3 py-2"
      >
        <span style={{ color: accentHex }}>$</span>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="help · gen budget planner · open files · ws 2..."
          autoFocus
          className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-600 focus:outline-none"
        />
        <button type="submit" className="text-slate-400 hover:text-white">
          <CornerDownLeft className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  )
}

function FilesBody({
  accentHex,
  onGenerateFromText,
}: {
  accentHex: string
  onGenerateFromText: (prompt: string) => void
}) {
  const [files, setFiles] = useState<LocalFileEntry[]>(() => loadLocalFiles())
  const [selectedId, setSelectedId] = useState<string>(() => loadLocalFiles()[0]?.id || 'f_welcome')
  const [folderFilter, setFolderFilter] = useState<'All' | 'Notes' | 'Projects' | 'Prompts'>('All')

  useEffect(() => {
    try {
      window.localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(files))
    } catch {
      /* ignore */
    }
  }, [files])

  const visible = folderFilter === 'All' ? files : files.filter((f) => f.folder === folderFilter)
  const selected = files.find((f) => f.id === selectedId) || visible[0] || null

  const createFile = () => {
    const folder = folderFilter === 'All' ? 'Notes' : folderFilter
    const created: LocalFileEntry = {
      id: `f_${Date.now()}`,
      folder,
      name: `note-${files.length + 1}.md`,
      content: `# New ${folder.slice(0, -1)}\n\n`,
      updatedAt: 'Just now',
    }
    setFiles((p) => [created, ...p])
    setSelectedId(created.id)
  }

  return (
    <div className="flex h-full bg-[#05080F] text-xs">
      {/* Left Folder & File Rail */}
      <div className="flex w-48 shrink-0 flex-col border-r border-white/[0.08] bg-[#070B13]">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-2.5 py-2">
          <span className="font-mono text-[10px] font-semibold uppercase text-slate-400">Workspace</span>
          <button
            type="button"
            onClick={createFile}
            title="New file"
            className="rounded-md bg-white/[0.07] p-1 text-slate-200 hover:bg-white/[0.14]"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1 border-b border-white/[0.06] p-1.5">
          {(['All', 'Notes', 'Projects', 'Prompts'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolderFilter(f)}
              className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${
                folderFilter === f ? 'bg-white/[0.12] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
          {visible.map((file) => {
            const active = selected?.id === file.id
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedId(file.id)}
                className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left transition ${
                  active ? 'bg-white/[0.10] text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                }`}
              >
                <FileText className="h-3 w-3 shrink-0" style={{ color: active ? accentHex : undefined }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px]">{file.name}</div>
                  <div className="font-mono text-[9px] text-slate-500">{file.folder}</div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Right Editor */}
      <div className="flex min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
              <input
                value={selected.name}
                onChange={(e) =>
                  setFiles((p) => p.map((f) => (f.id === selected.id ? { ...f, name: e.target.value } : f)))
                }
                className="bg-transparent font-mono text-xs font-semibold text-white focus:outline-none"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onGenerateFromText(`Build an interactive app from this file (${selected.name}): ${selected.content.slice(0, 320)}`)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] font-semibold text-slate-950"
                  style={{ backgroundColor: accentHex }}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Open as AI App</span>
                </button>
                {files.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setFiles((p) => p.filter((f) => f.id !== selected.id))}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    title="Delete file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <textarea
              value={selected.content}
              onChange={(e) =>
                setFiles((p) =>
                  p.map((f) =>
                    f.id === selected.id ? { ...f, content: e.target.value, updatedAt: 'Edited' } : f,
                  ),
                )
              }
              className="min-h-0 flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
            />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-slate-500">Select or create a file.</div>
        )}
      </div>
    </div>
  )
}

const REDUCE_MOTION_KEY = 'uprizeos.reduce_motion'

interface HostSystemCareSnap {
  calm?: { enabled?: boolean; daemon_running?: boolean; active_calming?: boolean; reason?: string; calmed_count?: number }
  security?: { counts?: { enabled?: number; disabled?: number; unknown?: number } }
  orphans?: { orphan_count?: number; total_mb?: number }
}

function readReduceMotionPref(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(REDUCE_MOTION_KEY) === '1'
  } catch {
    return false
  }
}

function applyReduceMotionPref(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (enabled) window.localStorage.setItem(REDUCE_MOTION_KEY, '1')
    else window.localStorage.removeItem(REDUCE_MOTION_KEY)
  } catch {
    /* ignore storage failures */
  }
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.reduceMotion = enabled ? 'true' : 'false'
  }
}

function SettingsBody({
  accentHex,
  shellMode,
  density,
  sceneId,
  ttsEnabled,
  onChangeShellMode,
  onChangeDensity,
  onChangeScene,
  onToggleTts,
}: {
  accentHex: string
  shellMode: UprizeShellMode
  density: ParticleDensity
  sceneId: AetherSceneId
  ttsEnabled: boolean
  onChangeShellMode: (m: UprizeShellMode) => void
  onChangeDensity: (d: ParticleDensity) => void
  onChangeScene: (s: AetherSceneId) => void
  onToggleTts: () => void
}) {
  const [reduceMotion, setReduceMotion] = useState<boolean>(() => readReduceMotionPref())
  const [careSnap, setCareSnap] = useState<HostSystemCareSnap | null>(null)
  const [careState, setCareState] = useState<'idle' | 'loading' | 'online' | 'offline'>('idle')
  const [localOptIn, setLocalOptIn] = useState<boolean>(() => hasLocalNodeOptIn())
  const [osState, setOsState] = useState<ClientOsState>(() => readClientOsState())
  const [lastReceipt, setLastReceipt] = useState<OsControlReceipt | null>(
    () => getLatestOsControlReceipts()[0] ?? null,
  )
  const [settingsNotice, setSettingsNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [ctrlBusy, setCtrlBusy] = useState(false)

  const probeSystemCare = async (userInitiated = false) => {
    if (userInitiated) {
      enableLocalNodeProbing()
      setLocalOptIn(true)
    }
    if (!userInitiated && !hasLocalNodeOptIn()) return
    setCareState('loading')
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 2200)
      const res = await fetch('https://127.0.0.1:9443/api/desktop/system-care', {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl.signal,
      })
      clearTimeout(timer)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as HostSystemCareSnap
      setCareSnap(data)
      setCareState('online')
    } catch {
      setCareState('offline')
    }
  }

  useEffect(() => {
    applyReduceMotionPref(reduceMotion)
  }, [reduceMotion])

  useEffect(() => {
    if (!localOptIn) return
    if (typeof document !== 'undefined' && document.hidden) return
    void probeSystemCare(false)
    void applyOsControlWithReadBack({ control_id: 'os.status', source: 'ui' }).then((res) => {
      if (res.ok) {
        const next = readClientOsState()
        setOsState(next)
        if (typeof res.verified_state?.reduce_motion === 'boolean') {
          setReduceMotion(res.verified_state.reduce_motion)
        }
      }
    })
  }, [localOptIn])

  const runOsControl = async (
    controlId: string,
    params: Record<string, unknown> = {},
    utterance?: string,
  ) => {
    setCtrlBusy(true)
    const res = await applyOsControlWithReadBack({
      control_id: controlId,
      params,
      utterance,
      source: 'ui',
    })
    setCtrlBusy(false)
    setLastReceipt(res)
    if (res.ok && res.read_back_match) {
      setOsState(readClientOsState())
      setSettingsNotice({
        tone: 'ok',
        text: `${res.spoken_reply} · read-back verified (${res.via} · ${res.receipt_id})`,
      })
    } else {
      setSettingsNotice({
        tone: 'err',
        text: res.error || `${controlId} failed read-back (${res.via})`,
      })
    }
    return res
  }

  const handleToggleReduceMotion = async () => {
    const prev = reduceMotion
    const next = !prev
    setReduceMotion(next)
    applyReduceMotionPref(next)
    const res = await runOsControl('ui.reduce_motion.set', { enabled: next })
    if (!res.ok || !res.read_back_match) {
      setReduceMotion(prev)
      applyReduceMotionPref(prev)
    }
  }

  const handleToggleCalm = async () => {
    const next = careSnap?.calm ? !careSnap.calm.enabled : !osState.calm_enabled
    const res = await runOsControl('power.calm.set', { enabled: next })
    if (res.via === 'system-care-9443') {
      void probeSystemCare(false)
    }
  }

  return (
    <div className="space-y-4 overflow-y-auto p-4 text-xs text-slate-200" data-uprize-settings-body="true">
      {settingsNotice && (
        <div
          data-uprize-settings-receipt="true"
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 font-mono text-[10.5px] ${
            settingsNotice.tone === 'ok'
              ? 'border-sky-400/40 bg-sky-500/12 text-sky-200'
              : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
          }`}
        >
          <span className="truncate">{settingsNotice.text}</span>
          {lastReceipt && lastReceipt.control_id !== 'os.undo' && (
            <button
              type="button"
              disabled={ctrlBusy}
              onClick={() => void runOsControl('os.undo')}
              className="shrink-0 rounded-lg border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-white/10"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* OS Control: Audio & Display with Live Read-Back */}
      <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-black/40 p-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
            OS Audio &amp; Display Controls (Apply + Read-Back)
          </span>
          {lastReceipt && (
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${
                lastReceipt.read_back_match
                  ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              {lastReceipt.read_back_match ? 'READ-BACK ✓' : 'READ-BACK MISMATCH'} · {lastReceipt.via}
            </span>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
              <span>Volume: {osState.audio_volume}%</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={ctrlBusy}
                  onClick={() => void runOsControl('audio.volume.mute', { muted: !osState.audio_muted })}
                  className="rounded border border-white/10 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:bg-white/10"
                >
                  {osState.audio_muted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  type="button"
                  disabled={ctrlBusy}
                  onClick={() => void runOsControl('audio.mic.mute', { muted: !osState.mic_muted })}
                  className="rounded border border-white/10 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:bg-white/10"
                >
                  {osState.mic_muted ? 'Mic Off' : 'Mic On'}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={osState.audio_volume}
              onChange={(e) => void runOsControl('audio.volume.set', { level: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
              <span>Brightness: {osState.display_brightness}%</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={ctrlBusy}
                  onClick={() => void runOsControl('display.nightlight.set', { enabled: !osState.nightlight })}
                  className="rounded border border-white/10 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:bg-white/10"
                >
                  {osState.nightlight ? 'Night ON' : 'Night OFF'}
                </button>
                <button
                  type="button"
                  disabled={ctrlBusy}
                  onClick={() => void runOsControl('display.xr.toggle', { enabled: !osState.xr_enabled })}
                  className="rounded border border-white/10 px-1.5 py-0.5 text-[9.5px] text-sky-200 hover:bg-white/10"
                >
                  {osState.xr_enabled ? 'XR ON' : 'XR OFF'}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={osState.display_brightness}
              onChange={(e) => void runOsControl('display.brightness.set', { level: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            disabled={ctrlBusy}
            onClick={() => void runOsControl('net.wifi.set', { enabled: !osState.wifi_enabled })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 hover:bg-white/10"
          >
            Wi-Fi: {osState.wifi_enabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            disabled={ctrlBusy}
            onClick={() => void runOsControl('net.bluetooth.set', { enabled: !osState.bluetooth_enabled })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 hover:bg-white/10"
          >
            Bluetooth: {osState.bluetooth_enabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            disabled={ctrlBusy}
            onClick={() => void runOsControl('power.dnd.set', { enabled: !osState.dnd_enabled })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 hover:bg-white/10"
          >
            DND: {osState.dnd_enabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            disabled={ctrlBusy}
            onClick={() => void runOsControl('os.status')}
            className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-sky-200 hover:bg-sky-500/20"
          >
            Read-Back Status
          </button>
        </div>
      </div>

      {/* OS Tier & Model Routing Mode */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">OS Tier</div>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              { id: 'hearth' as OsTierId, label: '✿ HomeOS' },
              { id: 'aitheros' as OsTierId, label: '◈ AitherOS' },
              { id: 'uprizeos' as OsTierId, label: '▲ UprizeOS' },
              { id: 'fairies' as OsTierId, label: '✦ FAIRIES' },
            ]).map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={ctrlBusy}
                onClick={() => void runOsControl('os.tier', { tier: t.id })}
                className={`rounded-xl border px-2.5 py-1.5 text-left font-mono text-[10.5px] transition ${
                  osState.os_tier === t.id
                    ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                    : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Model Routing Mode
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              { id: 'local_only', label: 'Local Only ($0)' },
              { id: 'local_first', label: 'Local First' },
              { id: 'hybrid_fusion', label: 'Hybrid Fusion' },
              { id: 'cloud_primary', label: 'Cloud / BYOK' },
            ]).map((rm) => (
              <button
                key={rm.id}
                type="button"
                disabled={ctrlBusy}
                onClick={() => void runOsControl('model.routing_mode', { routing_mode: rm.id })}
                className={`rounded-xl border px-2.5 py-1.5 text-left font-mono text-[10.5px] transition ${
                  osState.routing_mode === rm.id
                    ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                    : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
                }`}
              >
                {rm.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">Shell Mode</div>
        <div className="grid grid-cols-4 gap-2">
          {(['hydra', 'workspace', 'zen', 'power'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeShellMode(m)}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                shellMode === m
                  ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                  : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
              }`}
            >
              {m === 'hydra' ? 'Hydra Desk' : m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Swarm Particle Density
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { v: 262144 as ParticleDensity, l: '262K · Light' },
            { v: 524288 as ParticleDensity, l: '524K · Balanced' },
            { v: 1048576 as ParticleDensity, l: '1M · Ultra' },
          ]).map((opt) => (
            <button
              key={opt.v}
              type="button"
              onClick={() => onChangeDensity(opt.v)}
              className={`rounded-xl border px-3 py-2 font-mono text-[11px] transition ${
                density === opt.v
                  ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                  : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Swarm Geometry
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {AETHER_SCENES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChangeScene(s.id)}
              className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition ${
                sceneId === s.id
                  ? 'border-sky-400/60 bg-sky-500/15 text-white'
                  : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-black/40 px-3 py-2.5">
        <div>
          <div className="font-medium text-white">Spoken Voice Feedback (TTS)</div>
          <div className="font-mono text-[10px] text-slate-400">
            Engine: {isBrowserVoiceSupported() ? 'Web Speech + AitherVoice fallback' : 'AitherVoice (/api/voice/*)'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const nextTts = !ttsEnabled
            onToggleTts()
            void runOsControl('voice.tts.set', { enabled: nextTts }).then((res) => {
              if (!res.ok || !res.read_back_match) {
                onToggleTts()
              }
            })
          }}
          className="rounded-lg px-3 py-1 font-mono text-[10px] font-semibold"
          style={{
            backgroundColor: ttsEnabled ? `${accentHex}28` : 'rgba(255,255,255,0.08)',
            color: ttsEnabled ? accentHex : '#94A3B8',
          }}
        >
          {ttsEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-black/40 px-3 py-2.5">
        <div>
          <div className="font-medium text-white">Reduce Motion</div>
          <div className="font-mono text-[10px] text-slate-400">
            Suppress window transitions & sync with Hyprland animations on local host
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleToggleReduceMotion()}
          className="rounded-lg px-3 py-1 font-mono text-[10px] font-semibold"
          style={{
            backgroundColor: reduceMotion ? `${accentHex}28` : 'rgba(255,255,255,0.08)',
            color: reduceMotion ? accentHex : '#94A3B8',
          }}
        >
          {reduceMotion ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="space-y-2 rounded-xl border border-white/[0.08] bg-black/40 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-medium text-white">System Care &amp; Calm Mode</span>
          </div>
          <button
            type="button"
            onClick={() => void probeSystemCare(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:bg-white/[0.1]"
          >
            <RefreshCw className={`h-2.5 w-2.5 ${careState === 'loading' ? 'animate-spin' : ''}`} />
            {localOptIn ? 'Refresh' : 'Connect Host'}
          </button>
        </div>

        {!localOptIn && careState === 'idle' && (
          <div className="font-mono text-[10px] text-slate-400">
            Static web preview — click Connect Host to probe local awnix Calm Mode, 3-state security posture, and orphan counts.
          </div>
        )}

        {careState === 'offline' && (
          <div className="font-mono text-[10px] text-amber-300/90">
            Local console (:9443) unreachable from this browser context. On local AitherOS / UprizeOS desktops, ensure System Care (:9443) is running.
          </div>
        )}

        {careState === 'online' && careSnap && (
          <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => void handleToggleCalm()}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-left transition hover:border-sky-400/40"
            >
              <div className="text-[9px] uppercase text-slate-400">Calm Mode</div>
              <div className={careSnap.calm?.enabled ? 'text-sky-300' : 'text-slate-400'}>
                {careSnap.calm?.enabled ? (careSnap.calm?.active_calming ? 'ACTIVE' : 'READY') : 'PAUSED'}
              </div>
              <div className="truncate text-[9px] text-slate-500">
                {careSnap.calm?.reason || (careSnap.calm?.daemon_running ? 'daemon live' : 'idle')}
              </div>
            </button>
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2">
              <div className="text-[9px] uppercase text-slate-400">Security</div>
              <div className="text-slate-100">
                {careSnap.security?.counts?.enabled ?? 0}✓ · {careSnap.security?.counts?.disabled ?? 0}! · {careSnap.security?.counts?.unknown ?? 0}?
              </div>
              <div className="text-[9px] text-slate-500">honest 3-state</div>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2">
              <div className="text-[9px] uppercase text-slate-400">Orphans</div>
              <div className="text-slate-100">{careSnap.orphans?.orphan_count ?? 0} item(s)</div>
              <div className="text-[9px] text-slate-500">{(careSnap.orphans?.total_mb ?? 0).toFixed(1)} MB</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ZeroAuthyBody({
  accentHex,
  onGenerateFromText,
}: {
  accentHex: string
  onGenerateFromText: (prompt: string) => void
}) {
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive
  const [endpoint, setEndpoint] = useState<string>(() => {
    if (typeof window === 'undefined') return 'https://zeroauthy.aitherium.com'
    return window.localStorage.getItem('uprizeos:zeroauthy-url') || 'https://zeroauthy.aitherium.com'
  })
  const [clientId, setClientId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'uprizeos-desktop'
    return window.localStorage.getItem('uprizeos:zeroauthy-client-id') || 'uprizeos-desktop'
  })
  const [status, setStatus] = useState<{ healthy: boolean; http: number; detail: string; loading: boolean }>({
    healthy: false,
    http: 0,
    detail: 'Checking ZeroAuthy OIDC IdP…',
    loading: true,
  })
  const [copied, setCopied] = useState(false)
  const [discovery, setDiscovery] = useState<OidcDiscovery | null>(null)
  const [discoLoading, setDiscoLoading] = useState(false)
  const [session, setSession] = useState<{ active?: boolean; sub?: string; email?: string; name?: string; issuer?: string; expires_at?: number } | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  const [provision, setProvision] = useState<{ ok?: boolean; config_dir?: string; files?: Array<{ path: string; kind?: string; status?: string }>; units?: string[]; next_steps?: string[]; dryRun: boolean } | null>(null)
  const [provBusy, setProvBusy] = useState(false)
  const [note, setNote] = useState('')
  const pollRef = useRef<number | null>(null)

  const probe = async (userInitiated = false) => {
    if (userInitiated) {
      enableLocalNodeProbing()
    }
    if (!userInitiated && isLoopbackUrl(endpoint) && !hasLocalNodeOptIn()) {
      setStatus({
        healthy: false,
        http: 0,
        detail: `Local ZeroAuthy probing (${endpoint}) paused — click Probe to scan localhost`,
        loading: false,
      })
      return
    }
    setStatus((s) => ({ ...s, loading: true }))
    const data = await probeUprizeIntegrationsClient({
      zeroauthyUrl: endpoint,
      allowLoopback: userInitiated,
    })
    const za = data.zeroauthy
    setStatus({
      healthy: Boolean(za.healthy),
      http: Number(za.status || 0),
      detail: String(za.detail || 'Probe complete'),
      loading: false,
    })
  }

  const refreshSession = async () => {
    if (!bridge) {
      const slug = getOpenawContext().slug || 'openaw'
      const r = await openawFetch<{ roles?: Array<Record<string, unknown>> }>(`/api/projects/${encodeURIComponent(slug)}/uprize-roles`)
      if (r.ok) {
        setSession({ active: true, sub: `w/${slug}`, email: `operator@${slug}.openaw.org`, name: `Workspace ${slug}`, issuer: endpoint })
        setStatus({ healthy: true, http: 200, detail: `Workspace w/${slug} Sovereign Identity verified`, loading: false })
      }
      return undefined
    }
    const r = await getZeroAuthySession()
    if (r.offline) {
      setBridgeLive(false)
      return undefined
    }
    if (r.ok) {
      setBridgeLive(true)
      setSession(r.data)
    }
    return r.data
  }

  useEffect(() => {
    void probe(false)
    void refreshSession()
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const saveEndpoint = (next: string) => {
    setEndpoint(next)
    setDiscovery(null)
    try {
      window.localStorage.setItem('uprizeos:zeroauthy-url', next)
    } catch { /* ignore */ }
  }

  const saveClientId = (next: string) => {
    setClientId(next)
    try {
      window.localStorage.setItem('uprizeos:zeroauthy-client-id', next)
    } catch { /* ignore */ }
  }

  const inspectDiscovery = async () => {
    setDiscoLoading(true)
    setNote('')
    const r = await discoverOidc(endpoint)
    setDiscoLoading(false)
    setDiscovery(r.data && Object.keys(r.data).length > 0 ? r.data : { ok: false, error: r.error })
  }

  const signIn = async () => {
    setSigningIn(true)
    setNote('')
    const r = await startZeroAuthyPkce(endpoint, clientId, true)
    if (!r.ok || !r.data.authorize_url) {
      setSigningIn(false)
      setNote(`Sign-in could not start: ${r.error || 'unknown error'}`)
      return
    }
    if (!r.data.opened) window.open(r.data.authorize_url, '_blank', 'noopener,noreferrer')
    setNote('Complete sign-in in the ZeroAuthy window — this panel updates automatically.')
    const started = Date.now()
    if (pollRef.current) window.clearInterval(pollRef.current)
    pollRef.current = window.setInterval(async () => {
      const s = await refreshSession()
      if (s?.active || Date.now() - started > 180_000) {
        if (pollRef.current) window.clearInterval(pollRef.current)
        pollRef.current = null
        setSigningIn(false)
        setNote(s?.active ? 'Signed in with OIDC PKCE (S256) ✓' : 'Sign-in timed out — try again.')
      }
    }, 2500)
  }

  const signOut = async () => {
    await logoutZeroAuthy()
    setSession({ active: false })
  }

  const runProvision = async (dryRun: boolean) => {
    setProvBusy(true)
    const r = await provisionZeroAuthy(getOpenawContext().slug || 'openaw', dryRun)
    setProvBusy(false)
    setProvision({ ...(r.data || {}), ok: r.ok, dryRun })
    if (!r.ok) setNote(`Provisioning ${dryRun ? 'preview' : 'stage'} failed: ${r.error || 'error'}`)
  }

  const dockerSnippet =
    'docker run -d --name zeroauthy -p 8443:8443 -v zeroauthy-data:/data -v "$PWD/certs:/certs:ro" -e ZEROAUTHY_SERVER__LISTEN=:8443 -e ZEROAUTHY_SERVER__SYSTEM_HOST=system.localhost:8443 -e ZEROAUTHY_SERVER__TLS_CERT_FILE=/certs/cert.pem -e ZEROAUTHY_SERVER__TLS_KEY_FILE=/certs/key.pem -e ZEROAUTHY_SECURITY__MASTER_KEY="$(cat master.key)" ghcr.io/occupysaas/zeroauthy:1.0.0-rc.3.2'

  const sessionActive = Boolean(session?.active)

  return (
    <div className="h-full space-y-4 overflow-y-auto p-4 text-xs" data-uprize-zeroauthy-live="true">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/25 bg-sky-500/8 p-3.5">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-sky-300" />
            <span>ZeroAuthy — Sovereign OIDC / SAML / MFA Identity</span>
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-slate-300">
            Apache-2.0 clean-room Go IdP by OccupySaaS · standard OIDC PKCE + JWKS + MFA
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
              status.healthy
                ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
            }`}
          >
            {status.loading ? 'PROBING…' : status.healthy ? `ONLINE · HTTP ${status.http}` : `OFFLINE · HTTP ${status.http}`}
          </span>
          <button
            type="button"
            onClick={() => void probe(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
            title="Probe / Refresh ZeroAuthy"
          >
            <RefreshCw className={`h-3 w-3 ${status.loading ? 'animate-spin' : ''}`} />
            <span>Probe</span>
          </button>
        </div>
      </div>

      <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
          <span>OIDC Issuer / ZeroAuthy Endpoint</span>
          {bridge && (
            <button
              type="button"
              onClick={() => saveEndpoint('https://127.0.0.1:8443')}
              className="rounded-md border border-white/10 px-1.5 py-0.5 normal-case tracking-normal text-slate-300 hover:bg-white/10"
            >
              Use local :8443
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            value={endpoint}
            onChange={(e) => saveEndpoint(e.target.value)}
            placeholder="https://zeroauthy.aitherium.com"
            className="flex-1 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 font-mono text-[11px] text-white focus:border-sky-400/50 focus:outline-none"
          />
          <a
            href={/^https?:\/\//i.test(endpoint.trim()) ? endpoint.trim() : 'https://zeroauthy.aitherium.com'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-[11px] font-semibold text-slate-950"
            style={{ backgroundColor: accentHex }}
          >
            <span>Open IdP</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <div className="font-mono text-[10px] text-slate-400">{status.detail}</div>
      </div>

      {/* Live OIDC session + PKCE sign-in */}
      <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Session · OIDC PKCE (S256)</span>
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
              sessionActive ? 'border-sky-400/45 bg-sky-500/15 text-sky-200' : 'border-white/10 text-slate-400'
            }`}
          >
            {sessionActive ? 'SIGNED IN' : 'SIGNED OUT'}
          </span>
        </div>
        {sessionActive ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] p-2.5 font-mono text-[11px]">
            <div className="min-w-0">
              <div className="truncate text-white">{session?.email || session?.name || session?.sub}</div>
              <div className="truncate text-[10px] text-slate-500">
                {session?.issuer}
                {session?.expires_at ? ` · expires ${new Date(session.expires_at * 1000).toLocaleTimeString()}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/10"
            >
              <LogOut className="h-3 w-3" />
              Sign out
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={clientId}
              onChange={(e) => saveClientId(e.target.value)}
              placeholder="client_id"
              className="w-40 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 font-mono text-[11px] text-white focus:border-sky-400/50 focus:outline-none"
              title="OIDC public client_id registered in ZeroAuthy"
            />
            <button
              type="button"
              disabled={!bridge || signingIn}
              onClick={() => void signIn()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-[11px] font-semibold text-slate-950 disabled:opacity-50"
              style={{ backgroundColor: accentHex }}
            >
              {signingIn ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
              Sign in with ZeroAuthy
            </button>
          </div>
        )}
        {!bridge && <div className="font-mono text-[10px] text-amber-200/80">{LOCAL_HOST_REQUIRED}</div>}
        {note && <div className="font-mono text-[10px] text-slate-300">{note}</div>}
      </div>

      {/* OIDC Discovery inspector */}
      <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">OIDC Discovery Inspector</span>
          <button
            type="button"
            disabled={!bridge || discoLoading}
            onClick={() => void inspectDiscovery()}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
          >
            {discoLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <KeyRound className="h-3 w-3" />}
            Inspect
          </button>
        </div>
        {discovery && (discovery.ok ? (
          <div className="space-y-1 font-mono text-[10.5px]">
            {([
              ['issuer', discovery.issuer],
              ['authorize', discovery.authorization_endpoint],
              ['token', discovery.token_endpoint],
              ['jwks', discovery.jwks_uri],
              ['userinfo', discovery.userinfo_endpoint],
            ] as const).filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <span className="w-16 shrink-0 text-slate-500">{k}</span>
                <span className="truncate text-slate-200" title={String(v)}>{v}</span>
              </div>
            ))}
            <div className="flex flex-wrap gap-1 pt-1">
              <span className={`rounded border px-1.5 py-0.5 text-[9.5px] ${discovery.pkce_s256 ? 'border-sky-400/40 text-sky-200' : 'border-rose-400/40 text-rose-200'}`}>
                PKCE S256 {discovery.pkce_s256 ? '✓' : '✗'}
              </span>
              {(discovery.scopes_supported || []).slice(0, 8).map((s) => (
                <span key={s} className="rounded border border-white/10 px-1.5 py-0.5 text-[9.5px] text-slate-400">{s}</span>
              ))}
            </div>
          </div>
        ) : (
          <div className="font-mono text-[10.5px] text-rose-200">Discovery failed: {discovery.detail || discovery.error || 'unreachable'}</div>
        ))}
      </div>

      {/* Local sovereign appliance provisioning */}
      <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Local ZeroAuthy Appliance (:8443)</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={!bridge || provBusy}
              onClick={() => void runProvision(true)}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              Preview
            </button>
            <button
              type="button"
              disabled={!bridge || provBusy}
              onClick={() => void runProvision(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 font-mono text-[10px] text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
            >
              {provBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Server className="h-3 w-3" />}
              Stage Configs
            </button>
          </div>
        </div>
        <p className="font-mono text-[10px] text-slate-500">
          Generates internal TLS, a 0600 master key, the 3-principal Postgres DSN config, and user units — staged, never auto-started.
        </p>
        {provision && (
          <div className="space-y-1 rounded-xl bg-white/[0.03] p-2.5 font-mono text-[10px]">
            <div className={provision.ok ? 'text-sky-200' : 'text-rose-200'}>
              {provision.ok ? (provision.dryRun ? 'Preview' : 'Staged') : 'Failed'}
              {provision.config_dir ? ` · ${provision.config_dir}` : ''}
            </div>
            {(provision.files || []).slice(0, 8).map((f) => (
              <div key={f.path} className="flex justify-between gap-2 text-slate-400">
                <span className="truncate">{f.path}</span>
                <span className="shrink-0 text-slate-500">{f.status || f.kind}</span>
              </div>
            ))}
            {(provision.next_steps || []).slice(0, 3).map((s) => (
              <div key={s} className="text-slate-300">→ {s}</div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            onGenerateFromText(
              `Build an interactive ZeroAuthy OIDC tenant, PKCE client, and MFA audit checklist connected to ${endpoint}`,
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Spawn A2UI Auth Manager</span>
        </button>
        <a
          href="https://github.com/occupysaas/zeroauthy"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-[11px] text-slate-200 hover:bg-white/10"
        >
          <span>occupysaas/zeroauthy</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-black/45 p-3.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase text-slate-400">Self-Host ZeroAuthy (Docker)</span>
          <button
            type="button"
            onClick={() => {
              try {
                void navigator.clipboard?.writeText(dockerSnippet).catch(() => {})
              } catch {
                /* ignore clipboard errors */
              }
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1600)
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
          >
            {copied ? <Check className="h-3 w-3 text-sky-300" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <pre className="overflow-x-auto rounded-xl bg-[#04070D] p-2.5 font-mono text-[10px] leading-relaxed text-sky-200">
          {dockerSnippet}
        </pre>
      </div>
    </div>
  )
}

type SalesTab = 'pipeline' | 'accounts' | 'import' | 'connection'

function nextStage(stage?: string): string | null {
  const order = ['prospecting', 'qualification', 'proposal', 'negotiation', 'closed_won']
  const i = order.indexOf(String(stage || 'prospecting'))
  return i >= 0 && i < order.length - 1 ? order[i + 1] : null
}

function SalesCompelBody({
  accentHex,
  onGenerateFromText,
  onOpenInBrowser,
  onSpawnChildWindow,
}: {
  accentHex: string
  onGenerateFromText: (prompt: string) => void
  onOpenInBrowser?: (url: string) => void
  onSpawnChildWindow?: (target: { basicId?: BasicWindowId; hydraTab?: OccupySaasTab; title?: string }) => void
}) {
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive
  const [tab, setTab] = useState<SalesTab>('pipeline')
  const [endpoint, setEndpoint] = useState<string>(() => {
    if (typeof window === 'undefined') return 'https://crm.aitherium.com'
    return window.localStorage.getItem('uprizeos:salescompel-url') || 'https://crm.aitherium.com'
  })
  const [status, setStatus] = useState<{ healthy: boolean; http: number; detail: string; loading: boolean }>({
    healthy: false,
    http: 0,
    detail: 'Checking SalesCompel CRM…',
    loading: true,
  })
  const [ent, setEnt] = useState<EnterpriseStatus | null>(null)
  const [deals, setDeals] = useState<Deal[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null)
  const [form, setForm] = useState({ name: '', amount: '', stage: 'prospecting', account_name: '' })
  const [importText, setImportText] = useState('')
  const [obscuraUrl, setObscuraUrl] = useState('https://login.salesforce.com')
  const [obscuraOnline, setObscuraOnline] = useState(false)
  const [showLost, setShowLost] = useState(false)
  const [mailToDraft, setMailToDraft] = useState('')
  const [pendingMail, setPendingMail] = useState<{ deal: Deal; to: string; subject: string; body: string; token: string } | null>(null)
  const [drillDealId, setDrillDealId] = useState<string | null>(null)
  const [dealModal, setDealModal] = useState<'create' | 'edit' | 'add_note' | 'confirm_remove' | null>(null)
  const [dealNoteDraft, setDealNoteDraft] = useState('')
  const [dealNotes, setDealNotes] = useState<Record<string, Array<{ id: string; text: string; at: string }>>>({})
  const [editDealForm, setEditDealForm] = useState({ name: '', amount: '', account_name: '', stage: 'prospecting' })

  const probe = async (userInitiated = false) => {
    if (userInitiated) {
      enableLocalNodeProbing()
    }
    if (!userInitiated && isLoopbackUrl(endpoint) && !hasLocalNodeOptIn()) {
      setStatus({
        healthy: false,
        http: 0,
        detail: `Local SalesCompel probing (${endpoint}) paused — click Probe to scan localhost`,
        loading: false,
      })
      return
    }
    setStatus((s) => ({ ...s, loading: true }))
    const data = await probeUprizeIntegrationsClient({
      salescompelUrl: endpoint,
      allowLoopback: userInitiated,
    })
    const sc = data.salescompel
    setStatus({
      healthy: Boolean(sc.healthy),
      http: Number(sc.status || 0),
      detail: String(sc.detail || 'Probe complete'),
      loading: false,
    })
  }

  const refresh = async () => {
    if (!bridge) {
      const slug = getOpenawContext().slug || 'openaw'
      setLoading(true)
      try {
        const hb = await fetchOpenawHydraBundle(slug)
        if (hb.deals && hb.deals.length > 0) {
          setDeals(hb.deals)
          const seen = new Set<string>()
          const derivedAccounts: Account[] = []
          for (const d of hb.deals) {
            const nm = (d.account_name || d.account || '').trim()
            if (nm && !seen.has(nm.toLowerCase())) {
              seen.add(nm.toLowerCase())
              derivedAccounts.push({ id: `acc_${derivedAccounts.length + 1}`, name: nm })
            }
          }
          setAccounts(derivedAccounts)
          setStatus({ healthy: true, http: 200, detail: `OpenAW Workspace CRM (w/${slug})`, loading: false })
        }
      } finally {
        setLoading(false)
      }
      return
    }
    setLoading(true)
    const [s, d, a, ob] = await Promise.all([getEnterpriseStatus(), listDeals(), listAccounts(), getObscuraStatus()])
    setLoading(false)
    if (s.offline && d.offline) {
      setBridgeLive(false)
      setNote({ tone: 'warn', text: LOCAL_HOST_REQUIRED })
      return
    }
    if (s.ok) {
      setBridgeLive(true)
      setEnt(s.data)
    }
    setObscuraOnline(Boolean(ob.ok && (ob.data.reachable || ob.data.online)))
    setDeals(Array.isArray(d.data?.deals) ? d.data.deals : [])
    setAccounts(Array.isArray(a.data?.accounts) ? a.data.accounts : [])
    if (d.data?.available === false) setNote({ tone: 'warn', text: d.data.detail || 'Enterprise stack not installed on this desktop yet' })
  }

  useEffect(() => {
    void probe(false)
    void refresh()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const saveEndpoint = (next: string) => {
    setEndpoint(next)
    try {
      window.localStorage.setItem('uprizeos:salescompel-url', next)
    } catch { /* ignore */ }
  }

  const addDeal = async () => {
    const name = form.name.trim()
    if (!name) return
    if (!bridge) {
      const slug = getOpenawContext().slug || 'openaw'
      const amt = form.amount ? Number(form.amount) : 0
      const acct = form.account_name.trim() || undefined
      void openawFetch(`/api/projects/${encodeURIComponent(slug)}/crm/deals`, {
        body: { name, amount: amt, stage: form.stage, account_name: acct },
      })
      const created: Deal = {
        id: `deal_${Date.now().toString(36)}`,
        name,
        amount: amt,
        currency: 'USD',
        stage: form.stage,
        account_name: acct,
      }
      setDeals((prev) => [created, ...prev])
      setForm({ name: '', amount: '', stage: form.stage, account_name: '' })
      setNote({ tone: 'ok', text: `Added deal “${name}” to pipeline.` })
      return
    }
    setBusy('add')
    const r = await createDeal({
      name,
      amount: form.amount ? Number(form.amount) : undefined,
      stage: form.stage,
      account_name: form.account_name.trim() || undefined,
    })
    setBusy(null)
    setNote(r.ok ? { tone: 'ok', text: `Added deal “${name}”` } : { tone: 'err', text: `Add failed: ${r.error}` })
    if (r.ok) setForm({ name: '', amount: '', stage: form.stage, account_name: '' })
    void refresh()
  }

  const advance = async (deal: Deal, stage: string) => {
    if (!bridge) {
      const slug = getOpenawContext().slug || 'openaw'
      void openawFetch(`/api/projects/${encodeURIComponent(slug)}/crm/deals`, {
        method: 'PATCH',
        body: { id: deal.id, stage },
      })
      setDeals((prev) => prev.map((d) => (d.id === deal.id ? { ...d, stage } : d)))
      setNote({ tone: 'ok', text: `Moved “${deal.name}” → ${stage}.` })
      return
    }
    setBusy(`adv:${deal.id}`)
    const r = await updateDeal(deal.id, { stage })
    setBusy(null)
    if (!r.ok) setNote({ tone: 'err', text: `Stage change failed: ${r.error}` })
    void refresh()
  }

  const share = async (deal: Deal) => {
    if (!bridge) {
      const slug = getOpenawContext().slug || 'openaw'
      void openawFetch(`/api/projects/${encodeURIComponent(slug)}/sophidora/articles`, {
        body: {
          space_key: 'CRM',
          title: `Deal Brief · ${deal.name}`,
          body_md: `Account: ${deal.account_name || deal.account || 'Customer'}\nStage: ${deal.stage || 'prospecting'}\nValue: ${formatMoney(deal.amount, deal.currency)}`,
        },
      })
      setNote({ tone: 'ok', text: `“${deal.name}” indexed into Sophidora Knowledge & Company Brain.` })
      return
    }
    setBusy(`share:${deal.id}`)
    const r = await shareDealToCompanyBrain(deal.id)
    setBusy(null)
    setNote(r.ok ? { tone: 'ok', text: `“${deal.name}” shared to the Company Brain` } : { tone: 'err', text: `Share failed: ${r.error}` })
  }

  const draftProposal = async (deal: Deal) => {
    setBusy(`prop:${deal.id}`)
    const r = await createAitherOneProposal(deal.id, {
      deal_name: deal.name,
      account: deal.account_name || deal.account || '',
      amount: deal.amount || 0,
      stage: deal.stage || 'prospecting',
    })
    setBusy(null)
    if (r.ok) {
      setNote({
        tone: 'ok',
        text: `AitherOne proposal ready: “${r.data.title || deal.name}” (${r.data.aitherone_live ? 'live :8224' : 'local draft'})`,
      })
      if (r.data.url && r.data.aitherone_live && onOpenInBrowser) {
        onOpenInBrowser(r.data.url)
      }
      return
    }
    onGenerateFromText(
      `Draft a polished sales proposal in AitherOne for the ${deal.name} opportunity with ${deal.account_name || deal.account || 'the customer'} (${formatMoney(deal.amount, deal.currency)}, stage ${deal.stage || 'prospecting'}${deal.close_date ? `, closing ${deal.close_date}` : ''}).`,
    )
  }

  const renderVisual = async (deal: Deal) => {
    setBusy(`vis:${deal.id}`)
    const r = await renderArtCraftVisual(
      `Executive slide hero visual for ${deal.name} (${deal.account_name || deal.account || 'Enterprise'}) in dark obsidian electric blue glass`,
      true,
      false,
    )
    setBusy(null)
    if (r.ok) {
      const leaseTxt = r.data.lease_yielded
        ? r.data.lease_restored
          ? 'VRAM lease yielded → restored ✓'
          : 'VRAM lease yielded'
        : r.data.vram_lease || 'host-managed (no lease required)'
      setNote({
        tone: 'ok',
        text: `ArtCraft (:12345 ${r.data.reachable ? 'online' : 'staged'}) · ${leaseTxt}`,
      })
    } else {
      setNote({ tone: 'warn', text: `ArtCraft visual: ${r.error || 'offline'}` })
    }
  }

  const requestEmail = async (deal: Deal) => {
    const slug = (deal.account_name || deal.account || 'customer').toLowerCase().replace(/[^a-z0-9]+/g, '')
    const to = mailToDraft.trim() || (slug ? `sales@${slug}.com` : '')
    if (!to || !to.includes('@')) {
      setNote({ tone: 'warn', text: 'Enter a valid recipient email address in the Pipeline bar before sending.' })
      return
    }
    const subject = `Proposal Update · ${deal.name}`
    const body = `Sharing latest proposal and timeline for ${deal.name} (${formatMoney(deal.amount, deal.currency)}).`
    setBusy(`mail:${deal.id}`)
    const r = await sendAitherMail({ to, subject, body, request_decision: true })
    setBusy(null)
    if (r.status === 428 && r.data.confirm_token) {
      setPendingMail({ deal, to, subject, body, token: r.data.confirm_token })
      return
    }
    setNote(r.ok ? { tone: 'ok', text: `Sent update via AitherMail to ${to} ✓` } : { tone: 'warn', text: `AitherMail: ${r.error || `HTTP ${r.status}`}` })
  }

  const confirmEmail = async () => {
    if (!pendingMail) return
    setBusy(`mail-confirm:${pendingMail.deal.id}`)
    const r = await sendAitherMail({
      to: pendingMail.to,
      subject: pendingMail.subject,
      body: pendingMail.body,
      confirm_token: pendingMail.token,
      confirm: true,
    })
    setBusy(null)
    setPendingMail(null)
    setNote(r.ok ? { tone: 'ok', text: `AitherMail sent to ${pendingMail.to} ✓` } : { tone: 'warn', text: `AitherMail send: ${r.error || `HTTP ${r.status}`}` })
  }

  const extractViaObscura = async () => {
    setBusy('obscura')
    const r = await runObscuraTask(obscuraUrl.trim() || 'https://login.salesforce.com', 'extract_salesforce')
    setBusy(null)
    const recs = r.data.extracted_records || r.data.extracted || []
    if (r.ok && recs.length > 0) {
      setImportText(JSON.stringify(recs, null, 2))
      setNote({ tone: 'ok', text: `Obscura extracted ${recs.length} legacy Salesforce record(s) — review & click Import Records` })
    } else {
      setNote({ tone: 'warn', text: `Obscura (${r.data.engine || 'local'}): ${r.error || 'No records extracted from current session'}` })
    }
  }

  const runImport = async (raw: string) => {
    const text = raw.trim()
    if (!text) return
    setBusy('import')
    const r = await importSalesforce(text.startsWith('[') || text.startsWith('{') ? { json: text } : { csv: text })
    setBusy(null)
    setNote(
      r.ok
        ? { tone: 'ok', text: `Imported ${r.data.count ?? r.data.received ?? 0} Salesforce record(s)` }
        : { tone: 'err', text: `Import failed: ${r.error}` },
    )
    if (r.ok) {
      setImportText('')
      setTab('pipeline')
    }
    void refresh()
  }

  const seed = async () => {
    setBusy('seed')
    const r = await seedSalesDemo('acme')
    setBusy(null)
    setNote(r.ok ? { tone: 'ok', text: `Seeded ${r.data.count ?? 0} demo record(s) into the sovereign ledger` } : { tone: 'err', text: `Seed failed: ${r.error}` })
    void refresh()
  }

  const ledger = ent?.ledger || {}
  const openDeals = deals.filter((d) => d.stage !== 'closed_won' && d.stage !== 'closed_lost')
  const pipelineTotal = ledger.pipeline_total ?? openDeals.reduce((s, d) => s + Number(d.amount || 0), 0)
  const wonTotal = ledger.won_total ?? deals.filter((d) => d.stage === 'closed_won').reduce((s, d) => s + Number(d.amount || 0), 0)
  const modeLabel = ent?.mode === 'live-salescompel' ? 'LIVE SALESCOMPEL' : ent?.mode === 'local-sovereign-ledger' ? 'SOVEREIGN LEDGER' : bridge ? 'LOCAL' : 'OFFLINE'

  const drillDeal = deals.find((d) => d.id === drillDealId) || null

  return (
    <div className="relative flex h-full flex-col text-xs" data-uprize-salescompel-live="true">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] p-3.5">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Briefcase className="h-4 w-4 text-sky-300" />
            <span>SalesCompel — Sovereign Open-Source CRM</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
            <span className="rounded-full border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 text-sky-200">{modeLabel}</span>
            <span>Pipeline <b className="text-white">{formatMoney(pipelineTotal)}</b></span>
            <span>Won <b className="text-sky-300">{formatMoney(wonTotal)}</b></span>
            <span>{deals.length} deals · {accounts.length} accounts</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-new-record-btn="true"
            onClick={() => {
              setForm({ name: '', amount: '', stage: 'prospecting', account_name: '' })
              setDealModal('create')
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-2.5 py-1 font-mono text-[10px] font-bold text-[#03101E] hover:brightness-110"
          >
            <Plus className="h-3 w-3" />
            New Deal
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="flex gap-1 border-b border-white/[0.06] px-3 py-2">
        {(['pipeline', 'accounts', 'import', 'connection'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-2.5 py-1 font-mono text-[10.5px] capitalize ${
              tab === t ? 'font-semibold text-slate-950' : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
            style={tab === t ? { backgroundColor: accentHex } : undefined}
          >
            {t === 'import' ? 'Salesforce Import' : t}
          </button>
        ))}
      </div>

      {note && (
        <div
          className={`mx-3 mt-2 rounded-xl border px-3 py-1.5 font-mono text-[10.5px] ${
            note.tone === 'ok' ? 'border-sky-400/35 bg-sky-500/10 text-sky-200' : note.tone === 'warn' ? 'border-amber-400/35 bg-amber-500/10 text-amber-200' : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {note.text}
        </div>
      )}

      <div className="flex-1 overflow-auto p-3">
        {tab === 'pipeline' && (
          <div className="space-y-3">

            {deals.length === 0 && !loading && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/10 p-4 font-mono text-[11px] text-slate-400">
                <span>No deals yet — add one above, import from Salesforce, or seed a demo ledger.</span>
                <button type="button" disabled={busy === 'seed'} onClick={() => void seed()} className="rounded-lg border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-sky-200 hover:bg-sky-500/20">
                  Seed Demo Ledger
                </button>
              </div>
            )}

            {pendingMail && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 font-mono text-[10.5px] text-amber-100">
                <span>Confirm AitherMail send to <b>{pendingMail.to}</b> (“{pendingMail.subject}”)?</span>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => void confirmEmail()} className="rounded-lg px-2.5 py-1 font-semibold text-slate-950" style={{ backgroundColor: accentHex }}>
                    Approve &amp; Send
                  </button>
                  <button type="button" onClick={() => setPendingMail(null)} className="rounded-lg border border-white/15 px-2 py-1 text-slate-300">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto pb-1">
            <div className="grid min-w-[660px] grid-cols-5 gap-2" data-salescompel-kanban-5col="true">
              {DEAL_STAGES.filter((s) => s.id !== 'closed_lost').map((stg) => {
                const col = deals.filter((d) => (d.stage || 'prospecting') === stg.id)
                const colTotal = col.reduce((s, d) => s + Number(d.amount || 0), 0)
                return (
                  <div key={stg.id} className="flex min-h-[180px] min-w-0 flex-col rounded-xl border border-white/[0.07] bg-white/[0.02]">
                    <div className="flex items-center justify-between gap-1 border-b border-white/[0.06] px-2 py-1.5 font-mono text-[9.5px]">
                      <span className="truncate font-semibold uppercase tracking-wider" style={{ color: stg.color }}>{stg.label}</span>
                      <span className="shrink-0 text-slate-500">{col.length} · {formatMoney(colTotal)}</span>
                    </div>
                    <div className="space-y-1.5 p-1.5">
                      {col.map((d) => {
                        const nxt = nextStage(d.stage)
                        return (
                          <div
                            key={d.id}
                            data-salescompel-deal={d.id}
                            onClick={() => setDrillDealId(d.id)}
                            className="cursor-pointer rounded-lg border border-white/[0.07] bg-[#0A0D13] p-2 transition hover:border-sky-400/45"
                          >
                            <div className="truncate text-[11px] font-semibold text-white" title={d.name}>{d.name}</div>
                            <div className="flex justify-between font-mono text-[9.5px] text-slate-400">
                              <span className="truncate">{d.account_name || d.account || '—'}</span>
                              <span className="shrink-0 text-slate-200">{formatMoney(d.amount, d.currency)}</span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {nxt && (
                                <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void advance(d, nxt) }} className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] text-slate-200 hover:bg-white/10" title={`Advance to ${nxt}`}>
                                  <ArrowRight className="h-2.5 w-2.5" />
                                  {DEAL_STAGES.find((s) => s.id === nxt)?.label}
                                </button>
                              )}
                              <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void draftProposal(d) }} className="inline-flex items-center gap-0.5 rounded-md border border-violet-400/30 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[9px] text-violet-200 hover:bg-violet-500/20" title="Create Proposal in AitherOne (:8224)">
                                <FileText className="h-2.5 w-2.5" />
                                Proposal
                              </button>
                              <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void renderVisual(d) }} className="inline-flex items-center gap-0.5 rounded-md border border-pink-400/30 bg-pink-500/10 px-1.5 py-0.5 font-mono text-[9px] text-pink-200 hover:bg-pink-500/20" title="Render Visual in ArtCraft (:12345) with VRAM lease">
                                ◈ Visual
                              </button>
                              <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void requestEmail(d) }} className="inline-flex items-center gap-0.5 rounded-md border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9px] text-sky-200 hover:bg-sky-500/20" title="Send Update via AitherMail (Decision Card gated)">
                                Email
                              </button>
                              <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void share(d) }} className="inline-flex items-center gap-0.5 rounded-md border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9px] text-sky-200 hover:bg-sky-500/20" title="Share to Company Brain">
                                {busy === `share:${d.id}` ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : null}
                                Share
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
            </div>
            {deals.some((d) => d.stage === 'closed_lost') && (
              <div className="pt-1 font-mono text-[10px] text-slate-500">
                <button type="button" onClick={() => setShowLost((v) => !v)} className="hover:text-rose-300">
                  {showLost ? '▾' : '▸'} Closed Lost ({deals.filter((d) => d.stage === 'closed_lost').length})
                </button>
                {showLost && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {deals.filter((d) => d.stage === 'closed_lost').map((d) => (
                      <span key={d.id} className="rounded border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 text-rose-200">
                        {d.name} · {formatMoney(d.amount, d.currency)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'accounts' && (
          <div className="overflow-hidden rounded-xl border border-white/[0.08]">
            <table className="w-full font-mono text-[11px]">
              <thead className="bg-white/[0.04] text-left text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">Account</th>
                  <th className="px-3 py-2">Industry</th>
                  <th className="px-3 py-2 text-right">Deals</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id} className="border-t border-white/[0.05] text-slate-200">
                    <td className="px-3 py-2">{a.name}</td>
                    <td className="px-3 py-2 text-slate-400">{a.industry || '—'}</td>
                    <td className="px-3 py-2 text-right">{a.deals ?? deals.filter((d) => d.account_id === a.id).length}</td>
                  </tr>
                ))}
                {accounts.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-3 py-4 text-center text-slate-500">No accounts yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'import' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/[0.05] p-2.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                {obscuraOnline ? '● Obscura (:3000) Live' : '○ Obscura (:3000)'}
              </span>
              <input
                value={obscuraUrl}
                onChange={(e) => setObscuraUrl(e.target.value)}
                placeholder="Legacy Salesforce URL for local Obscura extraction"
                className="min-w-[180px] flex-1 rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1 font-mono text-[10.5px] text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={busy === 'obscura'}
                onClick={() => void extractViaObscura()}
                className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
              >
                {busy === 'obscura' ? 'Extracting…' : 'Extract via Obscura'}
              </button>
            </div>
            <p className="font-mono text-[10.5px] text-slate-400">
              Or paste a Salesforce Opportunities CSV export (Name, Amount, StageName, CloseDate, Account.Name) or JSON array.
            </p>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={9}
              placeholder={'Name,Amount,StageName,CloseDate,Account.Name\nGlobex Expansion,48000,Proposal/Price Quote,2027-02-28,Globex'}
              className="w-full rounded-xl border border-white/10 bg-[#04070D] p-2.5 font-mono text-[10.5px] text-white focus:border-sky-400/50 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[10.5px] text-slate-200 hover:bg-white/10">
                <Upload className="h-3 w-3" />
                Choose .csv / .json
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (f.size > 900_000) {
                      setNote({ tone: 'err', text: 'File too large (max ~900 KB)' })
                      return
                    }
                    void f.text().then((t) => setImportText(t))
                  }}
                />
              </label>
              <button
                type="button"
                disabled={busy === 'import' || !importText.trim()}
                onClick={() => void runImport(importText)}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-950 disabled:opacity-50"
                style={{ backgroundColor: accentHex }}
              >
                {busy === 'import' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                Import Records
              </button>
            </div>
          </div>
        )}

        {tab === 'connection' && (
          <div className="space-y-3">
            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <span>SalesCompel Instance URL</span>
                <span className="flex items-center gap-2">
                  <span className={status.healthy ? 'text-sky-300' : 'text-amber-300'}>
                    {status.loading ? 'PROBING…' : status.healthy ? `ONLINE · HTTP ${status.http}` : `OFFLINE · HTTP ${status.http}`}
                  </span>
                  <button type="button" onClick={() => void probe(true)} className="rounded-md border border-white/10 px-1.5 py-0.5 normal-case tracking-normal text-slate-300 hover:bg-white/10">
                    Probe
                  </button>
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  value={endpoint}
                  onChange={(e) => saveEndpoint(e.target.value)}
                  placeholder="https://crm.aitherium.com"
                  className="flex-1 rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 font-mono text-[11px] text-white focus:border-sky-400/50 focus:outline-none"
                />
                <a href={/^https?:\/\//i.test(endpoint.trim()) ? endpoint.trim() : 'https://crm.aitherium.com'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-[11px] font-semibold text-slate-950" style={{ backgroundColor: accentHex }}>
                  <span>Open CRM</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="font-mono text-[10px] text-slate-400">{status.detail}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onGenerateFromText(`Build an interactive SalesCompel deal pipeline, lead triage, and revenue forecast workspace connected to ${endpoint}`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Spawn A2UI Deal Pipeline</span>
              </button>
              <a href="https://github.com/occupysaas/salescompel" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-[11px] text-slate-200 hover:bg-white/10">
                <span>occupysaas/salescompel</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-black/45 p-3.5 font-mono text-[10px] leading-relaxed text-slate-300">
              <div className="mb-1 text-sky-300">Self-Host Architecture (3-Principal PostgreSQL Split)</div>
              • <span className="text-white">MIGRATION_DATABASE_URL</span>: operator principal for forward-only `salescompel migrate up`<br />
              • <span className="text-white">DATABASE_URL</span>: non-owner runtime principal for CRM records<br />
              • <span className="text-white">AUTH_DATABASE_URL</span>: isolated runtime principal for OAuth PKCE &amp; identity
            </div>
          </div>
        )}
      </div>

      {/* Level 2: Large Deal Drill-Down Modal */}
      {drillDeal && (
        <OsDrilldownModal
          open={true}
          title={drillDeal.name}
          subtitle={`${drillDeal.account_name || drillDeal.account || 'Direct Account'} · ${drillDeal.stage}`}
          statusBadge={formatMoney(drillDeal.amount, drillDeal.currency)}
          metadata={[
            { label: 'Deal ID', value: drillDeal.id, mono: true },
            { label: 'Stage', value: drillDeal.stage || 'prospecting', mono: true },
            { label: 'Value', value: formatMoney(drillDeal.amount, drillDeal.currency), mono: true },
          ]}
          subItemsTitle="Deal Activity & Action Notes"
          subItems={(dealNotes[drillDeal.id] || []).map((n) => ({
            id: n.id,
            title: n.text,
            subtitle: n.at,
            badge: 'Note',
            onRemove: () =>
              setDealNotes((p) => ({ ...p, [drillDeal.id]: (p[drillDeal.id] || []).filter((x) => x.id !== n.id) })),
          }))}
          onAddSubItem={() => {
            setDealNoteDraft('')
            setDealModal('add_note')
          }}
          addSubItemLabel="Add Deal Note"
          childWindowActions={[
            {
              id: 'signx',
              label: 'Open SignXLine Contract',
              onClick: () => onSpawnChildWindow?.({ hydraTab: 'signxline', title: 'SignXLine' }),
            },
            {
              id: 'serv',
              label: 'Open Servidora Ticket',
              onClick: () => onSpawnChildWindow?.({ hydraTab: 'servidora', title: 'Servidora' }),
            },
            {
              id: 'za',
              label: 'Open ZeroAuthy SSO',
              onClick: () => onSpawnChildWindow?.({ basicId: 'zeroauthy', title: 'ZeroAuthy' }),
            },
          ]}
          onEdit={() => {
            setEditDealForm({
              name: drillDeal.name,
              amount: String(drillDeal.amount ?? ''),
              account_name: drillDeal.account_name || drillDeal.account || '',
              stage: drillDeal.stage || 'prospecting',
            })
            setDealModal('edit')
          }}
          onRemove={() => setDealModal('confirm_remove')}
          hasNestedModal={Boolean(dealModal)}
          onClose={() => setDrillDealId(null)}
        />
      )}

      {/* Level 3: Focused Create / Edit / Sub-item / Remove Modals */}
      {dealModal && (
        <OsSmallActionModal
          open={true}
          title={
            dealModal === 'create'
              ? 'New SalesCompel Deal'
              : dealModal === 'edit'
                ? 'Edit Deal'
                : dealModal === 'add_note'
                  ? 'Add Deal Note'
                  : 'Remove Deal?'
          }
          subtitle={drillDeal?.name}
          onClose={() => setDealModal(null)}
        >
          {dealModal === 'create' && (
            <div className="space-y-2.5 font-mono text-[11px]">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Deal name" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <input value={form.account_name} onChange={(e) => setForm({ ...form, account_name: e.target.value })} placeholder="Account" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="$ Amount" inputMode="decimal" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <input value={mailToDraft} onChange={(e) => setMailToDraft(e.target.value)} placeholder="Contact email (optional)" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none">
                {DEAL_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setDealModal(null)} className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300">Cancel</button>
                <button type="button" disabled={busy === 'add' || !form.name.trim()} onClick={async () => { await addDeal(); setDealModal(null) }} className="rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E]">Create Deal</button>
              </div>
            </div>
          )}

          {dealModal === 'edit' && drillDeal && (
            <div className="space-y-2.5 font-mono text-[11px]">
              <input value={editDealForm.name} onChange={(e) => setEditDealForm({ ...editDealForm, name: e.target.value })} placeholder="Deal name" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <input value={editDealForm.account_name} onChange={(e) => setEditDealForm({ ...editDealForm, account_name: e.target.value })} placeholder="Account" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <input value={editDealForm.amount} onChange={(e) => setEditDealForm({ ...editDealForm, amount: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="$ Amount" className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none" />
              <select value={editDealForm.stage} onChange={(e) => setEditDealForm({ ...editDealForm, stage: e.target.value })} className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white outline-none">
                {DEAL_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setDealModal(null)} className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    setDeals((prev) =>
                      prev.map((d) =>
                        d.id === drillDeal.id
                          ? {
                              ...d,
                              name: editDealForm.name.trim() || d.name,
                              account_name: editDealForm.account_name.trim() || d.account_name,
                              amount: editDealForm.amount ? Number(editDealForm.amount) : d.amount,
                              stage: editDealForm.stage,
                            }
                          : d,
                      ),
                    )
                    setDealModal(null)
                  }}
                  className="rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E]"
                >
                  Save Deal
                </button>
              </div>
            </div>
          )}

          {dealModal === 'add_note' && drillDeal && (
            <div className="space-y-3 font-mono text-[11px]">
              <textarea
                rows={3}
                value={dealNoteDraft}
                onChange={(e) => setDealNoteDraft(e.target.value)}
                placeholder="Next call step, pricing note, or stakeholder blocker…"
                className="w-full rounded-lg border border-white/15 bg-black/50 p-2 text-white outline-none"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDealModal(null)} className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = dealNoteDraft.trim()
                    if (!txt) return
                    setDealNotes((p) => ({
                      ...p,
                      [drillDeal.id]: [...(p[drillDeal.id] || []), { id: String(Date.now()), text: txt, at: new Date().toLocaleTimeString() }],
                    }))
                    setDealModal(null)
                  }}
                  className="rounded-lg bg-[#38BDF8] px-3 py-1.5 font-bold text-[#03101E]"
                >
                  Save Note
                </button>
              </div>
            </div>
          )}

          {dealModal === 'confirm_remove' && drillDeal && (
            <div className="space-y-3 font-mono text-[11px]">
              <p className="text-slate-300">Remove <strong className="text-white">{drillDeal.name}</strong> from your pipeline?</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDealModal(null)} className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    setDeals((prev) => prev.filter((x) => x.id !== drillDeal.id))
                    setDealModal(null)
                    setDrillDealId(null)
                  }}
                  className="rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-white"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </OsSmallActionModal>
      )}
    </div>
  )
}

type ProtonTab = 'overview' | 'mail' | 'pass' | 'drive' | 'calvpn' | 'lumo'

function stripAnsi(raw: string | undefined | null): string {
  return String(raw || '').replace(/\x1b\[[0-9;]*m/g, '').trim()
}

function ProtonSuiteBody({
  accentHex,
  onGenerateFromText,
}: {
  accentHex: string
  onGenerateFromText: (prompt: string) => void
}) {
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive
  const [tab, setTab] = useState<ProtonTab>('overview')
  const [status, setStatus] = useState<ProtonStatus | null>(null)
  const [doctor, setDoctor] = useState<ProtonDoctorResult | null>(null)
  const [vaults, setVaults] = useState<ProtonPassVaults | null>(null)
  const [driveList, setDriveList] = useState<ProtonDriveList | null>(null)
  const [inbox, setInbox] = useState<ProtonMailInbox | null>(null)
  const [loading, setLoading] = useState(false)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [escrowInput, setEscrowInput] = useState('/my-files/AitherEscrow')
  const [patDaysInput, setPatDaysInput] = useState('90')
  const [drivePath, setDrivePath] = useState('')
  const [mailTo, setMailTo] = useState('')
  const [mailSubject, setMailSubject] = useState('')
  const [mailBody, setMailBody] = useState('')
  const [mailPending, setMailPending] = useState<{ token: string; decisionId?: string } | null>(null)
  const [mailBusy, setMailBusy] = useState(false)

  const refreshAll = async () => {
    if (!bridge) return
    setLoading(true)
    const st = await getProtonStatus()
    setLoading(false)
    if (st.offline) {
      setBridgeLive(false)
      setNote(LOCAL_HOST_REQUIRED)
      return
    }
    if (st.ok && st.data) {
      setBridgeLive(true)
      setStatus(st.data)
      if (st.data.settings?.escrow_dir) setEscrowInput(st.data.settings.escrow_dir)
      if (st.data.settings?.pat_rotation_days != null) setPatDaysInput(String(st.data.settings.pat_rotation_days))
      if (st.data.doctor) {
        setDoctor({
          ok: true,
          doctor_ok: st.data.doctor.ok,
          status: st.data.doctor.status,
          checks: st.data.doctor.checks,
          warnings: st.data.doctor.warnings,
          errors: st.data.doctor.errors,
          checked_at: st.data.checked_at,
        })
      }
    }
  }

  useEffect(() => {
    void refreshAll()
  }, [bridge]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!bridge) return
    if (tab === 'pass' && !vaults) {
      void getProtonPassVaults().then((r) => {
        if (!r.ok) setNote(`Proton Pass (${r.status}): ${r.error || 'unavailable'}`)
        setVaults(r.data)
      })
    } else if (tab === 'drive' && !driveList) {
      void getProtonDriveList(drivePath).then((r) => {
        if (!r.ok) setNote(`Proton Drive (${r.status}): ${r.error || 'unavailable'}`)
        setDriveList(r.data)
      })
    } else if (tab === 'mail' && !inbox) {
      void getProtonMailInbox(15).then((r) => {
        if (!r.ok) setNote(`Proton Mail (${r.status}): ${r.error || 'unavailable'}`)
        setInbox(r.data)
      })
    }
  }, [bridge, tab]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveSetting = async (key: string, value: string | number | boolean) => {
    if (!bridge) {
      setNote(LOCAL_HOST_REQUIRED)
      return
    }
    setSavingKey(key)
    setNote('')
    const r = await updateProtonSetting(key, value)
    setSavingKey(null)
    if (!r.ok) {
      setNote(`Setting rejected (${r.status}): ${r.error || 'blocked by policy'}`)
      return
    }
    setNote(`Saved ${key} = ${String(value)} via awsettings proton set ✓`)
    await refreshAll()
  }

  const triggerDoctor = async () => {
    if (!bridge) {
      setNote(LOCAL_HOST_REQUIRED)
      return
    }
    setLoading(true)
    const r = await runProtonDoctor()
    setLoading(false)
    if (r.ok && r.data) {
      setDoctor(r.data)
      setNote(`Doctor completed: ${r.data.status || (r.data.doctor_ok ? 'ok' : 'attention required')}`)
    } else {
      setNote(`Doctor error: ${r.error || 'unavailable'}`)
    }
  }

  const submitAitherMail = async (confirmToken?: string, decisionId?: string) => {
    if (!bridge) {
      setNote(LOCAL_HOST_REQUIRED)
      return
    }
    if (!mailTo.trim() || !mailSubject.trim()) {
      setNote('Recipient email and subject are required.')
      return
    }
    setMailBusy(true)
    const r = await sendAitherMail({
      to: mailTo.trim(),
      subject: mailSubject.trim(),
      body: mailBody.trim() || '(Sent via UprizeOS Proton Sovereign Suite)',
      ...(confirmToken ? { confirm_token: confirmToken, confirm: true, decision_id: decisionId } : { request_decision: true }),
    })
    setMailBusy(false)
    if (r.status === 428 && r.data?.confirm_token) {
      setMailPending({ token: r.data.confirm_token, decisionId: r.data.decision_id })
      setNote(`Decision Card required before sending mail to ${mailTo.trim()} — review & confirm below.`)
    } else if (r.ok && r.data?.sent) {
      setMailPending(null)
      setMailSubject('')
      setMailBody('')
      setNote(`Sent encrypted mail to ${mailTo.trim()} via AitherMail ✓`)
    } else {
      setMailPending(null)
      setNote(`AitherMail (${r.status}): ${r.error || r.data?.status || 'offline (start AitherMail :8205)'}`)
    }
  }

  const cfg = status?.settings || {}
  const sodOk = status?.vault_separation?.ok !== false
  const checks = doctor?.checks || status?.doctor?.checks || []
  const tabs: Array<{ id: ProtonTab; label: string }> = [
    { id: 'overview', label: 'Overview & Doctor' },
    { id: 'mail', label: 'Mail & Bridge' },
    { id: 'pass', label: 'Pass & SoD' },
    { id: 'drive', label: 'Drive & Escrow' },
    { id: 'calvpn', label: 'Calendar & VPN' },
    { id: 'lumo', label: 'Lumo AI' },
  ]

  return (
    <div className="flex h-full flex-col bg-[#050810] text-xs text-white" data-uprize-proton-suite="true">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-400/20 bg-violet-500/[0.07] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-500/20 text-violet-200">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <span>Proton Sovereign Suite</span>
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                  sodOk
                    ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                    : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                }`}
              >
                {sodOk ? 'SoD VERIFIED · ZERO SECRETS EXPOSED' : 'SoD CHECK FAILED'}
              </span>
            </div>
            <div className="font-mono text-[10px] text-slate-300">
              {status?.vault_separation?.detail || 'AitherSecrets-Mirror != Aither-Breakglass'} ·{' '}
              {bridge ? 'Live local awsettings + Proton CLIs' : 'Public preview (connect on Awnix desktop for live CLIs)'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={loading || !bridge}
            onClick={() => void triggerDoctor()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-violet-100 hover:bg-violet-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Run Doctor</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onGenerateFromText('Generate a Proton Sovereign Suite security & escrow readiness audit board')
            }
            className="inline-flex items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <Sparkles className="h-3 w-3" />
            <span>AI Audit</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-white/[0.08] bg-[#070B14] px-3 py-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-2.5 py-1 font-mono text-[10.5px] transition ${
              tab === t.id
                ? 'border border-violet-400/45 bg-violet-500/20 font-semibold text-violet-100'
                : 'border border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {note && (
        <div className="flex items-center justify-between gap-2 border-b border-violet-400/25 bg-violet-500/10 px-4 py-1.5 font-mono text-[10.5px] text-violet-100">
          <span className="truncate">{note}</span>
          <button type="button" onClick={() => setNote('')} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
        {tab === 'overview' && (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Mail &amp; Bridge</span>
                  <span className={status?.mail?.aithermail_up ? 'text-sky-300' : 'text-amber-300'}>
                    {status?.mail?.aithermail_up ? '● :8205 LIVE' : '○ :8205 OFFLINE'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  Bridge IMAP {status?.mail?.bridge_imap_up ? ':1143 UP' : ':1143 OFF'} · SMTP {status?.mail?.bridge_smtp_up ? ':1025 UP' : ':1025 OFF'}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  {status?.mail?.awnix_proton_mail_bin ? 'awnix-proton-mail ready' : 'Start AitherMail (:8205) on local host'}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Pass &amp; SoD</span>
                  <span className={status?.pass_cli?.authenticated ? 'text-sky-300' : 'text-amber-300'}>
                    {status?.pass_cli?.authenticated ? '● AUTHENTICATED' : '○ AUTH REQUIRED'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  pass-cli {status?.pass_cli?.version || (bridge ? 'not found' : '2.8+')}
                </div>
                <div className="mt-1 font-mono text-[10px] text-sky-300/90">
                  Mirror: {cfg.mirror_vault || 'AitherSecrets-Mirror'} · Breakglass isolated
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Drive &amp; Escrow</span>
                  <span className={status?.proton_drive?.installed ? 'text-sky-300' : 'text-slate-400'}>
                    {status?.proton_drive?.installed ? `● v${status.proton_drive.version}` : '○ CLI'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  RKE004 {cfg.rke004_enabled ? 'ON' : 'OFF'} · SK004 {cfg.sk004_enabled ? 'ON' : 'OFF'}
                </div>
                <div className="mt-1 truncate font-mono text-[10px] text-slate-400">
                  {cfg.escrow_dir || '/my-files/AitherEscrow'}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Calendar &amp; VPN</span>
                  <span className={status?.vpn?.connected ? 'text-sky-300' : 'text-slate-400'}>
                    {status?.vpn?.connected ? `● ${status.vpn.interface || 'VPN UP'}` : '○ OFFLINE'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  Zero-knowledge Calendar + WireGuard VPN
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  {status?.vpn?.cli_installed ? 'protonvpn-cli installed' : 'Web & system WireGuard ready'}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Lumo AI</span>
                  <span className={cfg.lumo_enabled ? 'text-sky-300' : 'text-slate-400'}>
                    {cfg.lumo_enabled ? '● ENABLED' : '○ DISABLED'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  Model: {cfg.lumo_default_model || 'lumo-max'}
                </div>
                <div className="mt-1 truncate font-mono text-[10px] text-slate-400">
                  Zero-access privacy-first AI routing
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Aither Packs</span>
                  <span className="text-violet-300">SOVEREIGN</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  proton-suite {status?.packs?.proton_suite?.version || 'v2.0.0'} · proton-dev
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  PAT rotation: {cfg.pat_rotation_days ?? 90}d · store: {cfg.drive_credentials_store || 'pass'}
                </div>
              </div>
            </div>

            {/* Quick Sovereign Controls */}
            <div className="rounded-2xl border border-violet-400/20 bg-black/40 p-3.5">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-violet-200">
                <span>Live Sovereign Policy Toggles (awsettings proton set)</span>
                <span className="text-slate-500">Zero secrets in config</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: 'lumo_enabled', label: 'Lumo AI Privacy Routing', on: Boolean(cfg.lumo_enabled) },
                    { key: 'rke004_enabled', label: 'RKE004 Recovery Kit Escrow', on: Boolean(cfg.rke004_enabled) },
                    { key: 'sk004_enabled', label: 'SK004 Signing Key Escrow', on: Boolean(cfg.sk004_enabled) },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!bridge || savingKey === item.key}
                    onClick={() => void saveSetting(item.key, !item.on)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-[10.5px] transition disabled:opacity-45 ${
                      item.on
                        ? 'border-sky-400/50 bg-sky-500/20 font-semibold text-sky-100'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    {item.on ? '● ' : '○ '}
                    {item.label}: {item.on ? 'ON' : 'OFF'}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Proton Doctor */}
            <div className="rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Proton Doctor Checks ({checks.length})
                </span>
                <span className="font-mono text-[10px] text-slate-500">
                  {doctor?.checked_at || status?.checked_at || (bridge ? 'Ready' : 'Local host required')}
                </span>
              </div>
              {checks.length === 0 ? (
                <div className="font-mono text-[11px] text-slate-400">
                  {bridge ? 'Click Run Doctor to inspect live Proton CLIs, vault separation, and credential store.' : LOCAL_HOST_REQUIRED}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {checks.map((ck, i) => (
                    <div
                      key={`${ck.name}_${i}`}
                      className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[10.5px] font-semibold text-white">{ck.name}</div>
                        <div className="truncate font-mono text-[9.5px] text-slate-400" title={stripAnsi(ck.detail)}>
                          {stripAnsi(ck.detail)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] uppercase ${
                          ck.status === 'ok'
                            ? 'bg-sky-500/20 text-sky-200'
                            : ck.status === 'warn'
                              ? 'bg-amber-500/20 text-amber-200'
                              : 'bg-rose-500/20 text-rose-200'
                        }`}
                      >
                        {ck.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'mail' && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  AitherMail Inbox (:8205) · Bridge (:1143 / :1025)
                </span>
                <button
                  type="button"
                  disabled={!bridge}
                  onClick={() => void getProtonMailInbox(15).then((r) => setInbox(r.data))}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-200 hover:bg-white/10"
                >
                  Refresh
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                <span className={`rounded-full border px-2 py-0.5 ${status?.mail?.aithermail_up ? 'border-sky-400/40 bg-sky-500/15 text-sky-200' : 'border-amber-400/35 bg-amber-500/10 text-amber-200'}`}>
                  AitherMail {status?.mail?.aithermail_up ? 'ONLINE' : 'OFFLINE'}
                </span>
                <span className={`rounded-full border px-2 py-0.5 ${status?.mail?.bridge_imap_up ? 'border-sky-400/40 bg-sky-500/15 text-sky-200' : 'border-white/10 text-slate-400'}`}>
                  IMAP :1143 {status?.mail?.bridge_imap_up ? 'UP' : 'DOWN'}
                </span>
                <span className={`rounded-full border px-2 py-0.5 ${status?.mail?.bridge_smtp_up ? 'border-sky-400/40 bg-sky-500/15 text-sky-200' : 'border-white/10 text-slate-400'}`}>
                  SMTP :1025 {status?.mail?.bridge_smtp_up ? 'UP' : 'DOWN'}
                </span>
              </div>
              {inbox?.messages && inbox.messages.length > 0 ? (
                <div className="space-y-1.5">
                  {inbox.messages.slice(0, 12).map((m, idx) => (
                    <div key={m.id || idx} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2">
                      <div className="truncate font-semibold text-white">{m.subject || '(No subject)'}</div>
                      <div className="truncate font-mono text-[10px] text-slate-400">
                        {m.from || m.sender || 'Unknown'} {m.date ? `· ${m.date}` : ''}
                      </div>
                      {m.snippet && <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-300">{m.snippet}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 font-mono text-[10.5px] text-slate-400">
                  {inbox?.status === 'offline'
                    ? 'AitherMail (:8205) is currently offline — start AitherMail or Proton Bridge to stream encrypted inbox messages (never fabricated).'
                    : bridge
                      ? 'No inbox messages returned.'
                      : LOCAL_HOST_REQUIRED}
                </div>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                Decision-Card-Gated Encrypted Send (AitherMail :8205)
              </div>
              <input
                value={mailTo}
                onChange={(e) => setMailTo(e.target.value)}
                placeholder="recipient@proton.me"
                className="w-full rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 font-mono text-[11px] text-white focus:border-violet-400/50 focus:outline-none"
              />
              <input
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 font-mono text-[11px] text-white focus:border-violet-400/50 focus:outline-none"
              />
              <textarea
                rows={4}
                value={mailBody}
                onChange={(e) => setMailBody(e.target.value)}
                placeholder="Encrypted message body…"
                className="w-full rounded-xl border border-white/10 bg-[#04070D] px-3 py-2 font-mono text-[11px] text-white focus:border-violet-400/50 focus:outline-none"
              />
              {mailPending ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 p-2.5 font-mono text-[10.5px] text-amber-100">
                  <span>Confirm outbound send to {mailTo}?</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={mailBusy}
                      onClick={() => void submitAitherMail(mailPending.token, mailPending.decisionId)}
                      className="rounded-lg bg-sky-400 px-2.5 py-1 font-semibold text-slate-950"
                    >
                      Approve &amp; Send
                    </button>
                    <button
                      type="button"
                      onClick={() => setMailPending(null)}
                      className="rounded-lg border border-white/15 px-2 py-1 text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={mailBusy || !bridge}
                  onClick={() => void submitAitherMail()}
                  className="rounded-xl px-3.5 py-2 font-mono text-[11px] font-semibold text-slate-950 disabled:opacity-50"
                  style={{ backgroundColor: accentHex }}
                >
                  {mailBusy ? 'Requesting Decision…' : 'Send via AitherMail (428-Gated)'}
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'pass' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-sky-200">
                Strict Separation of Duties (SoD) — Metadata-Only View
              </div>
              <div className="mt-1 text-xs text-slate-200">
                Mirror Vault: <span className="font-mono font-semibold text-white">{cfg.mirror_vault || 'AitherSecrets-Mirror'}</span> ·
                Breakglass Vault: <span className="font-mono font-semibold text-rose-200">{cfg.breakglass_vault || 'Aither-Breakglass'} (HARD-EXCLUDED)</span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-300">
                Raw passwords, TOTP seeds, API keys, and breakglass items are never fetched or exposed to HTTP or UI layers.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <span className="font-mono text-[10.5px] text-slate-300">PAT Rotation Policy (days):</span>
              <input
                type="number"
                min={7}
                max={365}
                value={patDaysInput}
                onChange={(e) => setPatDaysInput(e.target.value)}
                className="w-24 rounded-lg border border-white/10 bg-[#04070D] px-2.5 py-1 font-mono text-[11px] text-white"
              />
              <button
                type="button"
                disabled={savingKey === 'pat_rotation_days' || !bridge}
                onClick={() => void saveSetting('pat_rotation_days', Math.max(7, Math.min(365, Number(patDaysInput) || 90)))}
                className="rounded-lg border border-violet-400/40 bg-violet-500/20 px-2.5 py-1 font-mono text-[10.5px] text-violet-100 hover:bg-violet-500/30 disabled:opacity-50"
              >
                Save Rotation
              </button>
              <button
                type="button"
                disabled={!bridge}
                onClick={() => void getProtonPassVaults().then((r) => setVaults(r.data))}
                className="ml-auto rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10.5px] text-slate-200 hover:bg-white/10"
              >
                Refresh Vaults
              </button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Safe Pass Vaults (pass-cli {status?.pass_cli?.version || '2.8+'})
              </div>
              {vaults?.auth_required ? (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 font-mono text-[10.5px] text-amber-100">
                  pass-cli session is not authenticated. Run <span className="text-white">pass-cli login</span> in Terminal to inspect mirror vault metadata.
                </div>
              ) : vaults?.vaults && vaults.vaults.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {vaults.vaults.map((v, idx) => (
                    <div key={v.id || v.name || idx} className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2">
                      <span className="font-mono text-xs font-semibold text-white">{v.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">{v.item_count ?? 0} item(s)</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="font-mono text-[10.5px] text-slate-400">
                  {bridge ? 'No non-breakglass vaults loaded yet.' : LOCAL_HOST_REQUIRED}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'drive' && (
          <div className="space-y-3">
            <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Encrypted Escrow &amp; Drive Configuration (proton-drive {status?.proton_drive?.version || '0.9+'})
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!bridge || savingKey === 'rke004_enabled'}
                  onClick={() => void saveSetting('rke004_enabled', !cfg.rke004_enabled)}
                  className={`rounded-xl border px-3 py-1.5 font-mono text-[10.5px] disabled:opacity-45 ${
                    cfg.rke004_enabled
                      ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  RKE004 Recovery Escrow: {cfg.rke004_enabled ? 'ENABLED' : 'OFF'}
                </button>
                <button
                  type="button"
                  disabled={!bridge || savingKey === 'sk004_enabled'}
                  onClick={() => void saveSetting('sk004_enabled', !cfg.sk004_enabled)}
                  className={`rounded-xl border px-3 py-1.5 font-mono text-[10.5px] disabled:opacity-45 ${
                    cfg.sk004_enabled
                      ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  SK004 Signing Escrow: {cfg.sk004_enabled ? 'ENABLED' : 'OFF'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={escrowInput}
                  onChange={(e) => setEscrowInput(e.target.value)}
                  placeholder="/my-files/AitherEscrow"
                  className="min-w-[200px] flex-1 rounded-xl border border-white/10 bg-[#04070D] px-3 py-1.5 font-mono text-[11px] text-white"
                />
                <button
                  type="button"
                  disabled={savingKey === 'escrow_dir' || !bridge}
                  onClick={() => void saveSetting('escrow_dir', escrowInput.trim())}
                  className="rounded-xl border border-violet-400/40 bg-violet-500/20 px-3 py-1.5 font-mono text-[10.5px] text-violet-100 hover:bg-violet-500/30 disabled:opacity-50"
                >
                  Save Escrow Path
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Drive Folder Listing ({driveList?.path || cfg.escrow_dir || '/my-files/AitherEscrow'})
                </span>
                <div className="flex gap-1.5">
                  <input
                    value={drivePath}
                    onChange={(e) => setDrivePath(e.target.value)}
                    placeholder="Optional subpath…"
                    className="w-40 rounded-lg border border-white/10 bg-[#04070D] px-2 py-0.5 font-mono text-[10px] text-white"
                  />
                  <button
                    type="button"
                    disabled={!bridge}
                    onClick={() => void getProtonDriveList(drivePath).then((r) => setDriveList(r.data))}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-200 hover:bg-white/10"
                  >
                    List
                  </button>
                </div>
              </div>
              {driveList?.auth_required ? (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 font-mono text-[10.5px] text-amber-100">
                  Proton Drive requires authentication. Sign in via <span className="text-white">proton-drive</span> in Terminal to browse encrypted escrow files.
                </div>
              ) : driveList?.entries && driveList.entries.length > 0 ? (
                <div className="space-y-1">
                  {driveList.entries.map((e, i) => (
                    <div key={`${e.name}_${i}`} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 font-mono text-[10.5px]">
                      <span className="inline-flex items-center gap-1.5 text-white">
                        {e.type === 'dir' ? <Folder className="h-3 w-3 text-amber-300" strokeWidth={1.6} /> : <FileText className="h-3 w-3 text-slate-400" strokeWidth={1.6} />}
                        <span>{e.name}</span>
                      </span>
                      <span className="text-slate-400">{e.size != null ? String(e.size) : e.type || ''}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="font-mono text-[10.5px] text-slate-400">
                  {bridge ? 'Escrow folder is empty or awaiting Drive sign-in.' : LOCAL_HOST_REQUIRED}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'calvpn' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-violet-200">Proton Calendar</div>
              <div className="text-xs text-slate-300">
                End-to-end encrypted schedule &amp; team invites via Proton Calendar web/bridge.
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                Bridge calendar sync: {status?.calendar?.bridge_available ? 'AVAILABLE' : 'WEB-ONLY'}
              </div>
              <a
                href={status?.calendar?.web_url || 'https://calendar.proton.me'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/20 px-3 py-1.5 font-mono text-[10.5px] text-violet-100 hover:bg-violet-500/30"
              >
                <span>Open Proton Calendar</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-sky-200">Proton VPN</div>
              <div className="text-xs text-slate-300">
                Swiss-jurisdiction Secure Core &amp; WireGuard tunnel status.
              </div>
              <div className="font-mono text-[10.5px] text-white">
                Tunnel: {status?.vpn?.connected ? `CONNECTED (${status.vpn.interface || 'proton0'})` : 'DISCONNECTED'}
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                CLI: {status?.vpn?.cli_installed ? 'Installed' : 'Not installed (optional WireGuard profile supported)'}
              </div>
            </div>
          </div>
        )}

        {tab === 'lumo' && (
          <div className="space-y-3 rounded-2xl border border-violet-400/25 bg-black/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">Proton Lumo AI — Zero-Access Private Inference</div>
                <div className="font-mono text-[10px] text-slate-400">
                  Endpoint: {cfg.lumo_base_url || status?.lumo?.base_url || 'https://lumo-api.proton.me/v1'}
                </div>
              </div>
              <button
                type="button"
                disabled={!bridge || savingKey === 'lumo_enabled'}
                onClick={() => void saveSetting('lumo_enabled', !cfg.lumo_enabled)}
                className={`rounded-xl border px-3.5 py-1.5 font-mono text-[11px] font-semibold disabled:opacity-45 ${
                  cfg.lumo_enabled
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                {cfg.lumo_enabled ? '● Lumo Enabled' : '○ Lumo Disabled'}
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Default Lumo Model</div>
              <div className="flex flex-wrap gap-2">
                {['lumo-max', 'lumo-fast', 'lumo-code'].map((mdl) => {
                  const active = (cfg.lumo_default_model || 'lumo-max') === mdl
                  return (
                    <button
                      key={mdl}
                      type="button"
                      disabled={!bridge || savingKey === 'lumo_default_model'}
                      onClick={() => void saveSetting('lumo_default_model', mdl)}
                      className={`rounded-xl border px-3 py-1.5 font-mono text-[11px] transition disabled:opacity-45 ${
                        active
                          ? 'border-violet-400/55 bg-violet-500/25 font-semibold text-violet-100'
                          : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      {mdl}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function BasicWindowFrame({
  win,
  focused,
  accentHex,
  onFocus,
  onMove,
  onResize,
  onToggleMaximize,
  onMinimize,
  onClose,
  onCustomize,
  onUndoCustom,
  onToggleNative,
  children,
}: {
  win: BasicOsWindow
  focused: boolean
  accentHex: string
  onFocus: () => void
  onMove: (x: number, y: number) => void
  onResize: (w: number, h: number) => void
  onToggleMaximize: () => void
  onMinimize: () => void
  onClose: () => void
  onCustomize: (prompt: string) => void
  onUndoCustom: () => void
  onToggleNative: () => void
  children: React.ReactNode
}) {
  const [dragging, setDragging] = useState(false)
  const [resizing, setResizing] = useState(false)
  const [customPromptInput, setCustomPromptInput] = useState('')
  const [showCustomBar, setShowCustomBar] = useState(Boolean(win.customHtml || win.customA2ui))
  const sectionRef = useRef<HTMLElement | null>(null)
  const dragRef = useRef<{
    pointerId: number
    sx: number
    sy: number
    ox: number
    oy: number
    lx: number
    ly: number
  } | null>(null)
  const resizeRef = useRef<{
    pointerId: number
    sx: number
    sy: number
    ow: number
    oh: number
    lw: number
    lh: number
  } | null>(null)
  const hasCustomContent = Boolean(win.customHtml || win.customA2ui)
  const isCustomActive = Boolean(hasCustomContent && !win.showNative)
  const customVersion = (win.customHistory?.length ?? 0) + (hasCustomContent ? 1 : 0)
  const chips = BASIC_CUSTOMIZE_CHIPS[win.id] || []
  const icon =
    win.id === 'browser' ? (
      <Globe className="h-3.5 w-3.5 text-sky-400" />
    ) : win.id === 'terminal' ? (
      <Terminal className="h-3.5 w-3.5 text-sky-400" />
    ) : win.id === 'files' ? (
      <Folder className="h-3.5 w-3.5 text-amber-300" />
    ) : win.id === 'zeroauthy' ? (
      <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
    ) : win.id === 'salescompel' ? (
      <Briefcase className="h-3.5 w-3.5 text-sky-300" />
    ) : win.id === 'proton' ? (
      <ShieldCheck className="h-3.5 w-3.5 text-violet-300" />
    ) : win.id === 'workos' ? (
      <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
    ) : win.id === 'server_manager' ? (
      <Server className="h-3.5 w-3.5 text-sky-400" />
    ) : win.id === 'openaw' ? (
      <Globe className="h-3.5 w-3.5 text-amber-300" />
    ) : win.id === 'a2a_studio' ? (
      <Bot className="h-3.5 w-3.5 text-sky-400" />
    ) : win.id === 'platform_command' ? (
      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
    ) : win.id === 'connect_workspace' ? (
      <Plug className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
    ) : (
      <Settings className="h-3.5 w-3.5 text-slate-300" />
    )

  const clampPos = (rawX: number, rawY: number) => {
    const parentEl = sectionRef.current?.parentElement
    const cw = parentEl?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280)
    const ch = parentEl?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800)
    const elW = sectionRef.current?.offsetWidth ?? Math.min(win.w, Math.max(240, cw - 16))
    const elH = sectionRef.current?.offsetHeight ?? Math.min(win.h, Math.max(200, ch - 16))
    const maxX = Math.max(8, cw - elW - 8)
    const maxY = Math.max(8, ch - Math.min(elH, 120) - 8)
    return {
      x: Math.round(Math.max(8, Math.min(maxX, rawX))),
      y: Math.round(Math.max(8, Math.min(maxY, rawY))),
    }
  }

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (sectionRef.current) {
      sectionRef.current.style.left = `${d.lx}px`
      sectionRef.current.style.top = `${d.ly}px`
      sectionRef.current.style.transform = ''
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      /* ignore */
    }
    if (d.lx !== d.ox || d.ly !== d.oy) {
      onMove(d.lx, d.ly)
    }
  }

  const boxStyle: React.CSSProperties = win.maximized
    ? { left: 8, top: 8, right: 8, bottom: 8, zIndex: win.z }
    : {
        left: `min(${Math.max(8, win.x)}px, max(8px, calc(100% - min(${win.w}px, calc(100% - 16px)) - 8px)))`,
        top: `min(${Math.max(8, win.y)}px, max(8px, calc(100% - min(${win.h}px, calc(100% - 16px)) - 8px)))`,
        width: `min(${win.w}px, calc(100% - 16px))`,
        height: `min(${win.h}px, calc(100% - 16px))`,
        maxWidth: 'calc(100% - 16px)',
        maxHeight: 'calc(100% - 16px)',
        zIndex: win.z,
      }

  return (
    <section
      ref={sectionRef}
      data-uprize-window={win.id}
      data-touch-drag={UPRIZE_BASIC_TOUCH_DRAG_V2_MARKER}
      onPointerDown={onFocus}
      style={{
        ...boxStyle,
        willChange: dragging ? 'transform' : undefined,
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 88%, transparent)',
        backdropFilter: 'blur(28px) saturate(150%)',
        WebkitBackdropFilter: 'blur(28px) saturate(150%)',
        borderColor: focused
          ? 'var(--dg-glass-border, rgba(255, 255, 255, 0.10))'
          : 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
        boxShadow: focused
          ? 'inset 0 1px 0 rgba(255,255,255,0.09), 0 32px 90px rgba(0,0,0,0.75)'
          : 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 48px rgba(0,0,0,0.58)',
      }}
      className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-xl border font-sans backdrop-blur-2xl"
    >
      {focused && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
          style={{
            background:
              'radial-gradient(55% 100% at 50% 0%, color-mix(in srgb, var(--dg-accent, #38bdf8) 55%, transparent), transparent 100%)',
          }}
        />
      )}
      <div
        data-uprize-drag-handle=""
        onPointerDown={(e) => {
          if (win.maximized || (e.target as HTMLElement).closest('button')) return
          if (e.pointerType === 'mouse' && e.button !== 0) return
          e.preventDefault()
          onFocus()
          dragRef.current = {
            pointerId: e.pointerId,
            sx: e.clientX,
            sy: e.clientY,
            ox: win.x,
            oy: win.y,
            lx: win.x,
            ly: win.y,
          }
          setDragging(true)
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            /* ignore */
          }
        }}
        onPointerMove={(e) => {
          const d = dragRef.current
          if (!d || d.pointerId !== e.pointerId) return
          e.preventDefault()
          const next = clampPos(d.ox + (e.clientX - d.sx), d.oy + (e.clientY - d.sy))
          d.lx = next.x
          d.ly = next.y
          if (sectionRef.current) {
            sectionRef.current.style.transform = `translate3d(${next.x - d.ox}px, ${next.y - d.oy}px, 0)`
          }
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onDoubleClick={onToggleMaximize}
        style={{ touchAction: 'none' }}
        className="flex h-9 shrink-0 cursor-grab select-none touch-none items-center justify-between border-b border-white/[0.06] bg-white/[0.015] px-3 active:cursor-grabbing"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden pr-2">
          {icon}
          <span className="truncate text-[13px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
            {isCustomActive && win.customTitle ? win.customTitle : win.title}
          </span>
          {isCustomActive && (
            <span className="hidden font-mono text-[10px] tracking-[0.06em] text-[var(--dg-accent,#38bdf8)] sm:inline">
              v{customVersion}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {win.customLoading && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />}
          {hasCustomContent && (
            <button
              type="button"
              onClick={onToggleNative}
              title={isCustomActive ? 'Switch back to native view' : 'Switch to AI-customized view'}
              className="rounded-md px-1.5 py-0.5 font-mono text-[10px] text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              {isCustomActive ? 'Native' : 'Custom'}
            </button>
          )}
          {isCustomActive && (win.customHistory?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={onUndoCustom}
              title="Undo last prompt customization"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCustomBar((v) => !v)}
            title="Customize this app's UI with a prompt"
            aria-label="Customize app UI"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
              showCustomBar || isCustomActive
                ? 'bg-white/[0.08] text-[var(--dg-accent,#38bdf8)]'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onMinimize}
            title="Minimize"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            title={win.maximized ? 'Restore' : 'Maximize'}
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            {win.maximized ? <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.6} /> : <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close (Alt+W)"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div className={`relative min-h-0 flex-1 overflow-hidden ${dragging || resizing ? 'pointer-events-none select-none' : ''}`}>
        {isCustomActive && win.customHtml ? (
          <iframe
            srcDoc={win.customHtml}
            title={win.customTitle || win.title}
            sandbox="allow-scripts allow-forms"
            className="h-full w-full border-0 bg-[#070B12]"
          />
        ) : isCustomActive && win.customA2ui ? (
          <div className="h-full overflow-y-auto bg-[#070B12] p-3">
            <A2uiBlock
              source={win.customA2ui}
              onEvent={(_txt, ev) => {
                if ('action' in ev) {
                  onCustomize(`${win.customPrompt || win.title} (${ev.action.name})`)
                }
              }}
            />
          </div>
        ) : (
          children
        )}
        {win.customLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#05080F]/75 backdrop-blur-sm">
            <div className="flex items-center gap-2 rounded-xl border border-sky-400/35 bg-[#080D16]/95 px-3.5 py-2 font-mono text-xs text-sky-200 shadow-2xl">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
              <span>Customizing {win.title} live on GPU…</span>
            </div>
          </div>
        )}
      </div>

      {win.customError && (
        <div className="flex items-center justify-between border-t border-rose-400/25 bg-rose-500/10 px-3 py-1 font-mono text-[10px] text-rose-200">
          <span className="truncate">{win.customError}</span>
          {win.customPrompt && (
            <button
              type="button"
              onClick={() => onCustomize(win.customPrompt!)}
              className="ml-2 rounded bg-rose-500/20 px-2 py-0.5 text-rose-100 hover:bg-rose-500/30"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {(showCustomBar || isCustomActive) && (
        <div className="shrink-0 border-t border-white/[0.08] bg-black/55 px-2.5 py-1.5">
          {chips.length > 0 && (
            <div className="mb-1.5 flex items-center gap-1 overflow-x-auto">
              {chips.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  disabled={win.customLoading}
                  onClick={() => onCustomize(ch)}
                  className="shrink-0 rounded-md border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] text-slate-300 transition hover:border-sky-400/45 hover:text-white disabled:opacity-40"
                >
                  ✦ {ch}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const q = customPromptInput.trim()
              if (!q || win.customLoading) return
              onCustomize(q)
              setCustomPromptInput('')
            }}
            className="flex items-center gap-1.5"
          >
            <input
              value={customPromptInput}
              onChange={(e) => setCustomPromptInput(e.target.value)}
              placeholder={`Customize ${win.title} with a prompt (e.g. 'add a dark chart or filter')...`}
              className="flex-1 rounded-lg border border-white/[0.09] bg-black/50 px-2.5 py-1 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/45 focus:outline-none"
            />
            <button
              type="submit"
              disabled={win.customLoading}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              style={{ backgroundColor: accentHex }}
            >
              <span>Customize</span>
              <CornerDownLeft className="h-3 w-3" />
            </button>
          </form>
        </div>
      )}

      {/* Corner Resize Handle */}
      {!win.maximized && (
        <div
          aria-label="Resize window"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onFocus()
            resizeRef.current = {
              pointerId: e.pointerId,
              sx: e.clientX,
              sy: e.clientY,
              ow: sectionRef.current?.offsetWidth ?? win.w,
              oh: sectionRef.current?.offsetHeight ?? win.h,
              lw: win.w,
              lh: win.h,
            }
            setResizing(true)
            try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
          }}
          onPointerMove={(e) => {
            const r = resizeRef.current
            if (!r || r.pointerId !== e.pointerId) return
            e.preventDefault()
            const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
            const vh = typeof window !== 'undefined' ? window.innerHeight : 800
            const nw = Math.round(Math.max(360, Math.min(vw - 24, r.ow + (e.clientX - r.sx))))
            const nh = Math.round(Math.max(280, Math.min(vh - 110, r.oh + (e.clientY - r.sy))))
            r.lw = nw
            r.lh = nh
            if (sectionRef.current) {
              sectionRef.current.style.width = `${nw}px`
              sectionRef.current.style.height = `${nh}px`
            }
          }}
          onPointerUp={(e) => {
            const r = resizeRef.current
            if (!r || r.pointerId !== e.pointerId) return
            resizeRef.current = null
            setResizing(false)
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId)
              }
            } catch { /* ignore */ }
            if (r.lw !== r.ow || r.lh !== r.oh) onResize(r.lw, r.lh)
          }}
          onPointerCancel={(e) => {
            const r = resizeRef.current
            if (!r || r.pointerId !== e.pointerId) return
            resizeRef.current = null
            setResizing(false)
          }}
          onLostPointerCapture={() => {
            if (!resizeRef.current) return
            resizeRef.current = null
            setResizing(false)
          }}
          style={{ touchAction: 'none' }}
          className="absolute bottom-0 right-0 z-20 h-4 w-4 cursor-nwse-resize"
          title="Drag to resize"
        >
          <span className="pointer-events-none absolute bottom-1 right-1 h-2 w-2 rounded-br border-b-2 border-r-2 border-white/25" />
        </div>
      )}
    </section>
  )
}

export function UprizeBasicWindowHost({
  windows,
  focusedId,
  swept,
  accentHex,
  shellMode,
  density,
  sceneId,
  ttsEnabled,
  onFocus,
  onMove,
  onResize,
  onToggleMaximize,
  onMinimize,
  onClose,
  onCustomize,
  onUndoCustom,
  onToggleNative,
  onRunCommand,
  onGenerateFromText,
  onChangeShellMode,
  onChangeDensity,
  onChangeScene,
  onToggleTts,
  serverLaunchCommand,
  a2aLaunchCommand,
  occupySaasLaunchCommand,
  platformCommandInitialTab = 'software',
  onPlatformCommandTabChange,
  onSpawnPlatformChildWindow,
  workspaceSlug = 'openaw',
  connectWorkspaceInitialTab = 'aither_stack',
  onConnectWorkspaceTabChange,
  onOpenMcpStudio,
  onLaunchNativeApp,
  onAskAgent,
  onOpenServerOobe,
  onOpenBasicWindow,
  onSpawnChildWindow,
  onSpawnAgentWindow,
  onSummonAgentUi,
  onOpenMcpTool,
}: BasicWindowHostProps) {
  const visible = windows.filter((w) => !w.minimized)
  if (visible.length === 0) return null

  return (
    <div
      aria-hidden={swept}
      className={`pointer-events-none absolute inset-0 z-[22] transition-all duration-300 ${
        swept ? 'opacity-0 scale-[0.94] -translate-x-8 [&_*]:!pointer-events-none' : 'opacity-100'
      }`}
    >
      {visible.map((win) => (
        <BasicWindowFrame
          key={win.id}
          win={win}
          focused={win.id === focusedId}
          accentHex={accentHex}
          onFocus={() => onFocus(win.id)}
          onMove={(x, y) => onMove(win.id, x, y)}
          onResize={(w, h) => onResize(win.id, w, h)}
          onToggleMaximize={() => onToggleMaximize(win.id)}
          onMinimize={() => onMinimize(win.id)}
          onClose={() => onClose(win.id)}
          onCustomize={(p) => onCustomize(win.id, p)}
          onUndoCustom={() => onUndoCustom(win.id)}
          onToggleNative={() => onToggleNative(win.id)}
        >
          {win.id === 'browser' && (
            <BrowserBody
              accentHex={accentHex}
              initialUrl={win.initialUrl}
              onGenerateFromText={onGenerateFromText}
            />
          )}
          {win.id === 'terminal' && (
            <TerminalBody
              accentHex={accentHex}
              onRunCommand={onRunCommand}
              onGenerateFromText={onGenerateFromText}
            />
          )}
          {win.id === 'files' && (
            <FilesBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
          )}
          {win.id === 'zeroauthy' && (
            <ZeroAuthyBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
          )}
          {win.id === 'salescompel' && (
            <SalesCompelBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} onOpenInBrowser={onOpenBasicWindow ? (u) => onOpenBasicWindow('browser', u) : undefined} onSpawnChildWindow={onSpawnChildWindow} />
          )}
          {win.id === 'proton' && (
            <ProtonSuiteBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
          )}
          {win.id === 'workos' && (
            <EnterpriseWorkOsWindow accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
          )}
          {win.id === 'occupysaas' && (
            <OccupySaasSuiteWindow
              accentHex={accentHex}
              launchCommand={occupySaasLaunchCommand}
              onOpenWindow={
                onOpenBasicWindow
                  ? (target) => onOpenBasicWindow(target)
                  : undefined
              }
              onSpawnChildWindow={onSpawnChildWindow}
              onGenerateFromText={onGenerateFromText}
              onSummonAgentUi={onSummonAgentUi}
              onOpenMcpTool={onOpenMcpTool}
            />
          )}
          {win.id === 'a2a_studio' && (
            <A2aMcpStudioWindow
              accentHex={accentHex}
              launchCommand={a2aLaunchCommand}
              onSpawnAgentWindow={onSpawnAgentWindow}
              onOpenWindow={
                onOpenBasicWindow
                  ? (target) => onOpenBasicWindow(target)
                  : undefined
              }
            />
          )}
          {win.id === 'server_manager' && (
            <ServerManagerWindow
              accentHex={accentHex}
              launchCommand={serverLaunchCommand}
              onOpenServerOobe={onOpenServerOobe}
              onOpenWindow={
                onOpenBasicWindow
                  ? (target, url) => onOpenBasicWindow(target, url)
                  : undefined
              }
              onSpawnChildWindow={onSpawnChildWindow}
              onGenerateFromText={onGenerateFromText}
            />
          )}
          {win.id === 'openaw' && (
            <HomeOsOpenAwSurface
              onOpenFiles={onOpenBasicWindow ? () => onOpenBasicWindow('files') : undefined}
              onOpenBrowser={onOpenBasicWindow ? (u) => onOpenBasicWindow('browser', u) : undefined}
            />
          )}
          {win.id === 'platform_command' && (
            <FairiesResearchSoftwareWindow
              accentHex={accentHex}
              initialTab={platformCommandInitialTab}
              onTabChange={onPlatformCommandTabChange}
              onSpawnChildWindow={onSpawnPlatformChildWindow}
              onLaunchNativeApp={onLaunchNativeApp}
              onSpawnAgentWindow={onSpawnAgentWindow}
              onAskAgent={onAskAgent}
            />
          )}
          {win.id === 'connect_workspace' && (
            <ConnectWorkspaceWindow
              workspace={workspaceSlug}
              accentHex={accentHex}
              initialTab={connectWorkspaceInitialTab}
              onTabChange={onConnectWorkspaceTabChange}
              onOpenMcpStudio={
                onOpenMcpStudio
                  ? onOpenMcpStudio
                  : onOpenBasicWindow
                    ? () => onOpenBasicWindow('a2a_studio')
                    : undefined
              }
              onOpenTerminal={onOpenBasicWindow ? () => onOpenBasicWindow('terminal') : undefined}
            />
          )}
          {win.id === 'settings' && (
            <SettingsBody
              accentHex={accentHex}
              shellMode={shellMode}
              density={density}
              sceneId={sceneId}
              ttsEnabled={ttsEnabled}
              onChangeShellMode={onChangeShellMode}
              onChangeDensity={onChangeDensity}
              onChangeScene={onChangeScene}
              onToggleTts={onToggleTts}
            />
          )}
        </BasicWindowFrame>
      ))}
    </div>
  )
}

export default UprizeBasicWindowHost
