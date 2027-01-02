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

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  Copy,
  CornerDownLeft,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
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
import { scheduleVisibilityAwareInterval, type VisibilityIntervalHandle } from '@/lib/perf-budget'
import {
  A30_SPECIALISTS,
  askAitherSearchOrA30,
  getOpenAwQuickLaunchApps,
  getTierCapabilities,
  isBasicWindowAllowedInTier,
  normalizeSovereignTier,
  readDocumentSovereignTierOrNull,
  useResolvedSovereignTier,
  type A30SpecialistId,
  type SovereignOsTierId,
  type TrinityAnswerResult,
} from '@/lib/sovereign-trinity'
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
  /** Optional active OS tier for strict 4-tier progressive capability gating ('hearth' | 'aitheros' | 'uprizeos' | 'fairies'). */
  activeTier?: SovereignOsTierId | string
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
  onOpenEditions?: (focusTier?: string) => void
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

const BASIC_FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75 focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

const BROWSER_BOOKMARKS_KEY = 'uprizeos:browser-bookmarks:v1'

interface BrowserBookmark {
  label: string
  url: string
  custom?: boolean
}

function loadCustomBookmarks(): BrowserBookmark[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(BROWSER_BOOKMARKS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((b): b is BrowserBookmark => Boolean(b && typeof b.url === 'string' && typeof b.label === 'string'))
      .map((b) => ({ label: b.label, url: b.url, custom: true }))
  } catch {
    return []
  }
}

function hostnameLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '')
  } catch {
    return rawUrl.slice(0, 24)
  }
}

function BrowserBody({
  accentHex,
  initialUrl,
  tier,
  onGenerateFromText,
}: {
  accentHex: string
  initialUrl?: string
  tier?: SovereignOsTierId | string
  onGenerateFromText: (prompt: string) => void
}) {
  const resolvedTier = useResolvedSovereignTier(tier, 'uprizeos')
  const tierCaps = getTierCapabilities(resolvedTier)
  const defaultUrl = initialUrl || 'https://en.wikipedia.org/wiki/Operating_system'
  const [urlInput, setUrlInput] = useState(defaultUrl)
  const [history, setHistory] = useState<string[]>([defaultUrl])
  const [historyIdx, setHistoryIdx] = useState(0)
  const activeUrl = history[historyIdx] || defaultUrl
  const [reloadNonce, setReloadNonce] = useState(0)
  const [frameLoading, setFrameLoading] = useState(false)
  const [customBookmarks, setCustomBookmarks] = useState<BrowserBookmark[]>(() => loadCustomBookmarks())
  const [obscuraOnline, setObscuraOnline] = useState<boolean | null>(null)
  const [obscuraBusy, setObscuraBusy] = useState(false)
  const [obscuraNote, setObscuraNote] = useState('')
  const [bridgeLive, setBridgeLive] = useState<boolean>(() => isPlatformBridgeAvailable())
  const bridge = bridgeLive
  const [viewMode, setViewMode] = useState<'web' | 'search' | 'apps'>('web')
  const [a30Specialist, setA30Specialist] = useState<A30SpecialistId>('auto')
  const [a30Query, setA30Query] = useState('')
  const [a30Busy, setA30Busy] = useState(false)
  const [a30Result, setA30Result] = useState<TrinityAnswerResult | null>(null)
  const quickApps = useMemo(() => getOpenAwQuickLaunchApps(resolvedTier, 8), [resolvedTier])

  useEffect(() => {
    if (initialUrl && initialUrl !== activeUrl) {
      setUrlInput(initialUrl)
      setHistory((prev) => [...prev.slice(0, historyIdx + 1), initialUrl])
      setHistoryIdx((idx) => idx + 1)
    }
  }, [initialUrl]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setFrameLoading(true)
    const timer = window.setTimeout(() => setFrameLoading(false), 2400)
    return () => window.clearTimeout(timer)
  }, [activeUrl, reloadNonce])

  useEffect(() => {
    if (!bridge) return
    void getObscuraStatus().then((r) => {
      if (r.offline) setBridgeLive(false)
      setObscuraOnline(Boolean(r.ok && (r.data.reachable || r.data.online)))
    })
  }, [bridge])

  const artcraftUrl =
    resolveBasicAppUrl({ url: 'https://getartcraft.com/', nativeUrl: 'http://127.0.0.1:12345' }) ||
    'https://getartcraft.com/'

  const builtInBookmarks: BrowserBookmark[] = [
    { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Operating_system' },
    { label: 'Hacker News', url: 'https://news.ycombinator.com/' },
    { label: 'ArtCraft', url: artcraftUrl },
    { label: 'MDN Docs', url: 'https://developer.mozilla.org/' },
  ]

  const allBookmarks = [...builtInBookmarks, ...customBookmarks]
  const isBookmarked = allBookmarks.some((b) => b.url === activeUrl)
  const isCustomBookmarked = customBookmarks.some((b) => b.url === activeUrl)
  const canGoBack = historyIdx > 0
  const canGoForward = historyIdx < history.length - 1
  const isSecureUrl = /^https:\/\//i.test(activeUrl)

  const toggleBookmark = () => {
    let next: BrowserBookmark[]
    if (isCustomBookmarked) {
      next = customBookmarks.filter((b) => b.url !== activeUrl)
    } else if (!isBookmarked) {
      next = [...customBookmarks, { label: hostnameLabel(activeUrl), url: activeUrl, custom: true }]
    } else {
      return
    }
    setCustomBookmarks(next)
    try {
      window.localStorage.setItem(BROWSER_BOOKMARKS_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const removeCustomBookmark = (url: string) => {
    const next = customBookmarks.filter((b) => b.url !== url)
    setCustomBookmarks(next)
    try {
      window.localStorage.setItem(BROWSER_BOOKMARKS_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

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

  const runTrinitySearch = async (rawQ: string, specialistOverride?: A30SpecialistId) => {
    const cleaned = rawQ.replace(/^\?\s*/, '').trim()
    if (!cleaned) return
    const spec = tierCaps.a30Specialists ? (specialistOverride ?? a30Specialist) : 'auto'
    if (specialistOverride && tierCaps.a30Specialists) setA30Specialist(specialistOverride)
    setA30Query(cleaned)
    setViewMode('search')
    setA30Busy(true)
    try {
      const res = await askAitherSearchOrA30(cleaned, { specialist: spec, tier: resolvedTier })
      setA30Result(res)
    } finally {
      setA30Busy(false)
    }
  }

  const navigate = (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    if (trimmed.startsWith('?') || (!/^https?:\/\//i.test(trimmed) && (!trimmed.includes('.') || trimmed.includes(' ')))) {
      void runTrinitySearch(trimmed)
      return
    }
    const target = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    setViewMode('web')
    setUrlInput(target)
    if (target === activeUrl) {
      setReloadNonce((n) => n + 1)
      return
    }
    const nextHist = [...history.slice(0, historyIdx + 1), target]
    setHistory(nextHist)
    setHistoryIdx(nextHist.length - 1)
  }

  const goBack = () => {
    if (!canGoBack) return
    const nextIdx = historyIdx - 1
    setHistoryIdx(nextIdx)
    setUrlInput(history[nextIdx])
  }

  const goForward = () => {
    if (!canGoForward) return
    const nextIdx = historyIdx + 1
    setHistoryIdx(nextIdx)
    setUrlInput(history[nextIdx])
  }

  const openExternally = () => {
    if (/^https?:\/\//i.test(activeUrl) && typeof window !== 'undefined') {
      window.open(activeUrl, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div
      className="flex h-full flex-col bg-[var(--dg-bg-deep,#07080b)]"
      data-uprize-browser-body="true"
      data-browser-tier={tierCaps.id}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          navigate(urlInput)
        }}
        className="flex items-center gap-1.5 border-b border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-2.5 py-2"
      >
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={goBack}
            aria-label="Back"
            title="Back"
            className={`rounded-lg p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-35 ${BASIC_FOCUS_RING}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={goForward}
            aria-label="Forward"
            title="Forward"
            className={`rounded-lg p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-35 ${BASIC_FOCUS_RING}`}
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            aria-label="Reload page"
            title="Reload"
            className={`rounded-lg p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${frameLoading ? 'animate-spin text-[var(--dg-accent,#38bdf8)]' : ''}`} />
          </button>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)]/85 px-2.5 py-1 transition focus-within:border-[var(--dg-accent,#38bdf8)]/55">
          {isSecureUrl ? (
            <Lock className="h-3 w-3 shrink-0 text-[#34d399]" aria-hidden="true" />
          ) : (
            <Globe className="h-3 w-3 shrink-0 text-[#7b8ba1]" aria-hidden="true" />
          )}
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            aria-label="Enter URL or search"
            placeholder="Enter URL or search the web…"
            className="min-w-0 flex-1 bg-transparent font-mono text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] focus:outline-none"
          />
          <button
            type="button"
            onClick={toggleBookmark}
            aria-label={isBookmarked ? 'Bookmarked' : 'Bookmark this page'}
            title={isCustomBookmarked ? 'Remove bookmark' : isBookmarked ? 'Pinned bookmark' : 'Bookmark page'}
            className={`rounded p-0.5 transition hover:bg-white/[0.08] ${BASIC_FOCUS_RING}`}
          >
            <Star
              className={`h-3.5 w-3.5 ${
                isBookmarked ? 'fill-[#f5a642] text-[#f5a642]' : 'text-[#7b8ba1] hover:text-[var(--dg-fg,#f1f5f9)]'
              }`}
            />
          </button>
        </div>

        <button
          type="submit"
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${BASIC_FOCUS_RING}`}
          style={{ backgroundColor: accentHex }}
        >
          Go
        </button>

        {bridge && (
          <button
            type="button"
            disabled={obscuraBusy}
            onClick={() => void runObscuraExtract()}
            title="Extract active page via local Obscura privacy engine with zero cloud cookies"
            className={`rounded-lg border px-2 py-1 font-mono text-[10px] transition ${BASIC_FOCUS_RING} ${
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
          title="Distill this page into an interactive AI reader workspace"
          className={`flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 transition hover:border-sky-400/55 hover:bg-sky-500/22 ${BASIC_FOCUS_RING}`}
        >
          <Sparkles className="h-3 w-3" />
          <span className="hidden sm:inline">AI Remix</span>
        </button>

        <button
          type="button"
          onClick={openExternally}
          aria-label="Open in new browser tab"
          title="Open in new browser tab (helpful if site blocks embedded frames)"
          className={`rounded-lg border border-white/[0.10] p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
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
            className={`shrink-0 text-slate-400 hover:text-white ${BASIC_FOCUS_RING}`}
            aria-label="Dismiss Obscura output"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-[var(--dg-bg-base,#090b10)] px-2.5 py-1.5">
        <div
          className="mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-0.5"
          role="tablist"
          aria-label="Browser view mode"
        >
          {(
            [
              { id: 'web', label: 'Web' },
              { id: 'search', label: tierCaps.a30Specialists ? 'a30.sh Search' : 'AitherSearch' },
              { id: 'apps', label: 'openAW Apps' },
            ] as const
          ).map((modeTab) => {
            const active = viewMode === modeTab.id
            return (
              <button
                key={modeTab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-browser-trinity-tab={modeTab.id}
                onClick={() => setViewMode(modeTab.id)}
                className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10.5px] font-medium transition ${BASIC_FOCUS_RING} ${
                  active
                    ? 'bg-white/[0.12] text-[var(--dg-fg,#f1f5f9)]'
                    : 'text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                {modeTab.label}
              </button>
            )
          })}
        </div>
        {allBookmarks.map((b) => {
          const isActive = viewMode === 'web' && b.url === activeUrl
          return (
            <div
              key={`${b.label}_${b.url}`}
              className={`group flex shrink-0 items-center rounded-md border transition ${
                isActive
                  ? 'border-[var(--dg-accent,#38bdf8)]/45 bg-[var(--dg-accent,#38bdf8)]/12 text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-white/[0.08] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)]'
              }`}
            >
              <button
                type="button"
                onClick={() => navigate(b.url)}
                className={`px-2 py-0.5 text-[11px] font-medium ${BASIC_FOCUS_RING}`}
              >
                {b.label}
              </button>
              {b.custom && (
                <button
                  type="button"
                  onClick={() => removeCustomBookmark(b.url)}
                  aria-label={`Remove bookmark ${b.label}`}
                  className={`pr-1.5 text-[#7b8ba1] hover:text-rose-300 ${BASIC_FOCUS_RING}`}
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          )
        })}
        <span className="ml-auto hidden shrink-0 font-mono text-[10px] text-[#7b8ba1] lg:inline">
          {tierCaps.a30Specialists
            ? 'Type ? question for a30.sh cited answers'
            : 'Type ? question for AitherSearch cited answers'}
        </span>
      </div>

      {/* Subtle Loading Hairline */}
      <div className="relative h-0.5 w-full shrink-0 overflow-hidden bg-transparent">
        {(frameLoading && viewMode === 'web') || a30Busy ? (
          <div
            className="h-full w-2/3 animate-pulse rounded-full"
            style={{ backgroundColor: accentHex }}
          />
        ) : null}
      </div>

      {viewMode === 'search' ? (
        <div
          className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[var(--dg-bg-deep,#07080b)] p-4 text-xs text-[var(--dg-fg,#f1f5f9)]"
          data-browser-a30-panel="true"
        >
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold tracking-[-0.02em]">
                  {tierCaps.a30Specialists
                    ? 'AitherSearch · a30.sh 5-Specialist Answers'
                    : 'AitherSearch · Cited Answers'}
                </div>
                <p className="text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  Cited answers inline — click any source to load directly inside this Browser window
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('web')}
                className={`rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white ${BASIC_FOCUS_RING}`}
              >
                Back to Web
              </button>
            </div>

            {tierCaps.a30Specialists && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Select a30.sh specialist"
                data-browser-a30-specialists="true"
              >
                <button
                  type="button"
                  aria-pressed={a30Specialist === 'auto'}
                  onClick={() => setA30Specialist('auto')}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${BASIC_FOCUS_RING} ${
                    a30Specialist === 'auto'
                      ? 'border-white/[0.22] bg-white/[0.10] text-white'
                      : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                  }`}
                >
                  Auto
                </button>
                {A30_SPECIALISTS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    aria-pressed={a30Specialist === sp.id}
                    onClick={() => setA30Specialist(sp.id)}
                    title={`${sp.name} — ${sp.domain}`}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${BASIC_FOCUS_RING} ${
                      a30Specialist === sp.id
                        ? 'border-white/[0.22] bg-white/[0.10] text-white'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:text-white'
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: sp.accent }} />
                    <span>{sp.name}</span>
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault()
                void runTrinitySearch(a30Query)
              }}
              className="flex items-center gap-2"
            >
              <input
                value={a30Query}
                onChange={(e) => setA30Query(e.target.value)}
                aria-label={tierCaps.a30Specialists ? 'Ask AitherSearch or a30.sh specialist' : 'Ask AitherSearch'}
                placeholder="Ask a question for cited answers…"
                className={`flex-1 rounded-xl border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3.5 py-2 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${BASIC_FOCUS_RING}`}
              />
              <button
                type="submit"
                disabled={a30Busy || !a30Query.trim()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#07080b] disabled:opacity-45 ${BASIC_FOCUS_RING}`}
                style={{ backgroundColor: accentHex }}
              >
                {a30Busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{a30Busy ? 'Searching…' : 'Ask'}</span>
              </button>
            </form>

            {a30Busy && (
              <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="h-3 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.05]" />
              </div>
            )}

            {a30Result && !a30Busy && (
              <div className="space-y-3">
                {a30Result.error && !a30Result.ok && (
                  <div className="rounded-xl border border-[#f5a642]/30 bg-[#f5a642]/[0.08] px-3.5 py-2.5 text-xs text-[#fde68a]">
                    {a30Result.error}
                  </div>
                )}
                {a30Result.answer && (
                  <article className="rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                    <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#a78bfa]">
                      {a30Result.routeLabel}
                    </div>
                    <div className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--dg-fg,#f1f5f9)]">
                      {a30Result.answer}
                    </div>
                  </article>
                )}
                {a30Result.citations.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                      Citations ({a30Result.citations.length})
                    </div>
                    {a30Result.citations.map((c, idx) => (
                      <div
                        key={`${c.url}_${idx}`}
                        className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{c.title}</div>
                          {c.source && <div className="font-mono text-[10px] text-sky-300">{c.source}</div>}
                          {c.snippet && <p className="mt-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">{c.snippet}</p>}
                        </div>
                        {c.url && (
                          <button
                            type="button"
                            onClick={() => navigate(c.url)}
                            className={`shrink-0 rounded-lg border border-white/[0.10] bg-white/[0.05] px-2.5 py-1 text-[11px] text-[var(--dg-fg,#f1f5f9)] hover:border-sky-400/45 ${BASIC_FOCUS_RING}`}
                          >
                            Open
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'apps' ? (
        <div
          className="min-h-0 flex-1 overflow-y-auto bg-[var(--dg-bg-deep,#07080b)] p-4 text-xs text-[var(--dg-fg,#f1f5f9)]"
          data-browser-openaw-apps="true"
        >
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold tracking-[-0.02em]">
                  openAW Workspace &amp; Sovereign Apps
                </div>
                <p className="text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  Launch directly inside this in-OS Browser without external tab bounce
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('https://www.openaw.org/store')}
                className={`rounded-lg border border-[#f5a642]/40 bg-[#f5a642]/12 px-2.5 py-1 text-[11px] font-medium text-[#fde68a] hover:bg-[#f5a642]/20 ${BASIC_FOCUS_RING}`}
              >
                Open Full Store
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {tierCaps.openCopilot && (
                <button
                  type="button"
                  data-browser-opencopilot-card="true"
                  onClick={() => navigate('https://opencopilot.dev')}
                  className={`flex items-start gap-2.5 rounded-xl border border-sky-400/30 bg-sky-500/[0.08] p-3 text-left transition hover:border-sky-400/55 hover:bg-sky-500/[0.14] ${BASIC_FOCUS_RING}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/15 font-mono text-[10.5px] font-semibold text-sky-300">
                    OC
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">awcode + awcopilot</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Sovereign Fusion &amp; BYOK coding, diff review, and PR verification lanes
                    </div>
                  </div>
                </button>
              )}
              {quickApps.map((app) => (
                <button
                  key={app.slug}
                  type="button"
                  onClick={() => navigate(app.launchUrl)}
                  className={`flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3 text-left transition hover:border-sky-400/45 hover:bg-[var(--dg-bg-elevated,#141824)] ${BASIC_FOCUS_RING}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.05] font-mono text-[10.5px] font-semibold text-[#f5a642]">
                    {app.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{app.name}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                      {app.tagline}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <iframe
          key={`${activeUrl}_${reloadNonce}`}
          src={activeUrl}
          title="UprizeOS Browser"
          onLoad={() => setFrameLoading(false)}
          sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
          className="min-h-0 w-full flex-1 border-0 bg-white"
        />
      )}
    </div>
  )
}

const TERMINAL_BUILTIN_COMMANDS = [
  'help',
  'clear',
  'brief',
  'deals',
  'issues',
  'incidents',
  'fleet',
  'swarms',
  'agents',
  'status',
  'ls',
  'cat ',
  'gen ',
  'open ',
  'ws ',
  'mode ',
  'date',
  'uname',
] as const

function TerminalBody({
  accentHex,
  onRunCommand,
  onGenerateFromText,
}: {
  accentHex: string
  onRunCommand: (cmd: string) => void
  onGenerateFromText: (prompt: string) => void
}) {
  const [lines, setLines] = useState<Array<{ kind: 'in' | 'out' | 'ok' | 'err'; text: string }>>([
    { kind: 'out', text: 'UprizeOS Shell — type "help", press Tab to complete, or run "gen <idea>"' },
  ])
  const [input, setInput] = useState('')
  const [cmdHistory, setCmdHistory] = useState<string[]>([])
  const [historyCursor, setHistoryCursor] = useState<number>(-1)
  const [draftBeforeHistory, setDraftBeforeHistory] = useState('')
  const [copiedLog, setCopiedLog] = useState(false)
  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const workspaceSlug = getOpenawContext().slug || 'openaw'

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  const executeCommand = (rawInput: string) => {
    const raw = rawInput.trim()
    if (!raw) return
    setInput('')
    setHistoryCursor(-1)
    setDraftBeforeHistory('')
    setCmdHistory((prev) => (prev[prev.length - 1] === raw ? prev : [...prev.slice(-49), raw]))

    const lower = raw.toLowerCase()
    const slug = getOpenawContext().slug || 'openaw'
    const next: Array<{ kind: 'in' | 'out' | 'ok' | 'err'; text: string }> = [{ kind: 'in', text: raw }]

    if (lower === 'clear') {
      setLines([])
      return
    }
    if (lower === 'help') {
      const nativeExtra = isNativeSpatialDesktop()
        ? [
            '  awsh / adk / awnode / awdesk    Launch AitherShell, ADK, awnode, or Aither Desk',
            '  aitherone / decisions / strata  Launch AitherOne, Decision Cards, AitherStrata, or Care',
            '  open <app>                      Also supports awdesk, decisions, aitherone, awsh, awnode, care, awbeam, awcast, microsec, fusion',
          ]
        : []
      next.push({
        kind: 'out',
        text: [
          'Commands:',
          '  brief | deals | issues | incidents   Query live openAW workspace Hydra Ops, CRM, Gidora & Servidora',
          '  fleet | swarms | agents              Inspect FAIRIES cluster nodes, Swarm100K & A2A specialists',
          '  gen <prompt>                         Generate a live interactive A2UI app window',
          '  mcp <https://...>                    Mount an external MCP-to-UI app window',
          '  open <app>                           Open browser | files | settings | salescompel | occupysaas | server | earth | copilot',
          '  ls | cat <filename>                  List or read local workspace files',
          '  ws <1|2|3|4>                         Switch workspace (1 Canvas, 2 Swarms, 3 Earth, 4 AI Apps)',
          '  mode <zen|workspace|power>           Switch shell layout mode',
          '  uname / date / clear                 System info · Ctrl+L clears · ↑↓ history · Tab completes',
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
            setLines((prev) => [...prev, { kind: 'ok', text: outLines.join('\n') }])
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
            setLines((prev) => [...prev, { kind: 'ok', text: outLines.join('\n') }])
          }
        } catch (err) {
          setLines((prev) => [...prev, { kind: 'err', text: `Query error: ${err instanceof Error ? err.message : 'failed'}` }])
        }
      })()
      return
    } else if (/^(awsh|adk|awdk|awnode|awstack|awdesk|desk|aither-desk|decisions|aitherone|aithermail|aitherbrowser|nexus|gobbonet|gargtracker|certtracker|swarm|awcode|strata|care|system-care|awbeam|awcast|awdive|microsec|fusion)$/i.test(lower)) {
      if (isNativeSpatialDesktop() && invokeNativeSpatial('app.open', { app: lower })) {
        next.push({ kind: 'ok', text: `Launched native desktop app: ${lower}` })
      } else if (lower === 'salescompel' || lower === 'zeroauthy') {
        onRunCommand(`open ${lower}`)
        next.push({ kind: 'ok', text: `Opened ${lower}` })
      } else {
        next.push({
          kind: 'out',
          text: `${lower} runs on the native desktop host — open Orientation & Install (Alt+O) to set up local desktop tools.`,
        })
      }
    } else if (/^open\s+(awsh|adk|awdk|awnode|awstack|awdesk|desk|aither-desk|awdesk-overlay|awdesk-fleet|decisions|aither-decisions|aitherone|aitherone-sheets|aitherone-slides|aitherone-publish|aithermail|aither-mail|aitherbrowser|aither-browser|nexus|aither-nexus|gobbonet|gargtracker|certtracker|swarm|awcode|strata|care|system-care|awbeam|awcast|awdive|microsec|fusion|chat|mail|darkmatters|iris|eusyra|eusyra-studio|openaw|doctor|calendar)$/i.test(lower)) {
      const target = lower.split(/\s+/)[1]
      if (isNativeSpatialDesktop() && invokeNativeSpatial('app.open', { app: target })) {
        next.push({ kind: 'ok', text: `Opened native app: ${target}` })
      } else if (target === 'salescompel' || target === 'zeroauthy' || target === 'mail') {
        onRunCommand(`open ${target === 'mail' ? 'proton' : target}`)
        next.push({ kind: 'ok', text: `Opened ${target}` })
      } else {
        next.push({
          kind: 'out',
          text: `${target} requires the local desktop host — open Orientation & Install (Alt+O) to configure.`,
        })
      }
    } else if (lower === 'uname' || lower === 'uname -a') {
      const plat = typeof navigator !== 'undefined' && navigator.platform ? navigator.platform : 'web'
      next.push({ kind: 'out', text: `UprizeOS 1.0.0 (${plat}) WebGL2 A2UI/0.9 AG-UI` })
    } else if (lower === 'date') {
      next.push({ kind: 'out', text: new Date().toString() })
    } else if (lower === 'ls') {
      const files = loadLocalFiles()
      next.push({ kind: 'out', text: files.map((f) => `${f.folder}/${f.name}`).join('   ') || '(workspace empty)' })
    } else if (/^cat\s+/i.test(raw)) {
      const target = raw.replace(/^cat\s+/i, '').trim().toLowerCase()
      const files = loadLocalFiles()
      const match = files.find(
        (f) => f.name.toLowerCase() === target || `${f.folder}/${f.name}`.toLowerCase() === target,
      )
      if (match) {
        next.push({ kind: 'out', text: match.content || '(empty file)' })
      } else {
        next.push({ kind: 'err', text: `File not found: ${target}. Run "ls" to see available workspace files.` })
      }
    } else if (/^gen\s+/i.test(raw)) {
      const prompt = raw.replace(/^gen\s+/i, '').trim()
      onGenerateFromText(prompt)
      next.push({ kind: 'ok', text: `Spawning dynamic AI app: "${prompt}"` })
    } else if (/^ws\s+([1-4])$/i.test(lower)) {
      const n = lower.split(/\s+/)[1]
      onRunCommand(`workspace ${n}`)
      next.push({ kind: 'ok', text: `Switched to Workspace ${n}` })
    } else if (/^mode\s+(zen|workspace|power)$/i.test(lower)) {
      const m = lower.split(/\s+/)[1]
      onRunCommand(`${m} mode`)
      next.push({ kind: 'ok', text: `Switched to ${m} mode` })
    } else {
      onRunCommand(raw)
      next.push({ kind: 'out', text: `Dispatched → ${raw}` })
    }

    setLines((prev) => [...prev, ...next])
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    executeCommand(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault()
      setLines([])
      return
    }
    if (e.key === 'ArrowUp') {
      if (cmdHistory.length === 0) return
      e.preventDefault()
      if (historyCursor === -1) {
        setDraftBeforeHistory(input)
        const nextIdx = cmdHistory.length - 1
        setHistoryCursor(nextIdx)
        setInput(cmdHistory[nextIdx])
      } else if (historyCursor > 0) {
        const nextIdx = historyCursor - 1
        setHistoryCursor(nextIdx)
        setInput(cmdHistory[nextIdx])
      }
      return
    }
    if (e.key === 'ArrowDown') {
      if (historyCursor === -1) return
      e.preventDefault()
      if (historyCursor < cmdHistory.length - 1) {
        const nextIdx = historyCursor + 1
        setHistoryCursor(nextIdx)
        setInput(cmdHistory[nextIdx])
      } else {
        setHistoryCursor(-1)
        setInput(draftBeforeHistory)
      }
      return
    }
    if (e.key === 'Tab') {
      const cur = input.trimStart().toLowerCase()
      if (!cur) return
      const match = TERMINAL_BUILTIN_COMMANDS.find((c) => c.startsWith(cur))
      if (match) {
        e.preventDefault()
        setInput(match)
      }
    }
  }

  const copyOutput = () => {
    const text = lines.map((l) => (l.kind === 'in' ? `$ ${l.text}` : l.text)).join('\n')
    try {
      void navigator.clipboard.writeText(text)
    } catch {
      /* ignore */
    }
    setCopiedLog(true)
    window.setTimeout(() => setCopiedLog(false), 1500)
  }

  return (
    <div className="flex h-full flex-col bg-[var(--dg-bg-deep,#07080b)] font-mono text-xs" data-uprize-terminal-body="true">
      {/* Compact Command Toolbar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="mr-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
            w/{workspaceSlug}
          </span>
          {(['help', 'ls', 'brief', 'fleet', 'clear'] as const).map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => executeCommand(cmd)}
              className={`shrink-0 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
            >
              {cmd}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={copyOutput}
          className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
        >
          {copiedLog ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
          <span>{copiedLog ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {/* Output Log */}
      <div
        onClick={() => {
          const sel = typeof window !== 'undefined' ? window.getSelection()?.toString() : ''
          if (!sel) inputRef.current?.focus()
        }}
        className="min-h-0 flex-1 cursor-text space-y-1.5 overflow-y-auto p-3.5"
      >
        {lines.length === 0 ? (
          <div className="py-4 text-[11px] text-[#7b8ba1]">
            Terminal cleared — type <span className="text-[var(--dg-fg,#f1f5f9)]">help</span> or press ↑ for previous commands.
          </div>
        ) : (
          lines.map((l, i) => (
            <div key={i} className="whitespace-pre-wrap leading-relaxed">
              {l.kind === 'in' ? (
                <span>
                  <span style={{ color: accentHex }}>uprize@os</span>
                  <span className="text-[#7b8ba1]">:~$ </span>
                  <span className="text-[var(--dg-fg,#f1f5f9)]">{l.text}</span>
                </span>
              ) : l.kind === 'err' ? (
                <span className="text-[#f87171]">{l.text}</span>
              ) : l.kind === 'ok' ? (
                <span className="text-[#e2e8f0]">{l.text}</span>
              ) : (
                <span className="text-[#cbd5e1]">{l.text}</span>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Command Prompt */}
      <form
        onSubmit={submit}
        className="flex items-center gap-2 border-t border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-3.5 py-2.5"
      >
        <span style={{ color: accentHex }} aria-hidden="true">
          $
        </span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            setHistoryCursor(-1)
          }}
          onKeyDown={handleKeyDown}
          aria-label="Terminal command input"
          placeholder="help · ls · cat welcome.md · gen budget planner · ws 2…"
          autoFocus
          className="flex-1 bg-transparent text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Run command"
          className={`rounded-md p-1 text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  )
}

function renderSafeInlineMarkdown(line: string): React.ReactNode {
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return parts.map((seg, i) => {
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-sky-200"
        >
          {seg.slice(1, -1)}
        </code>
      )
    }
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--dg-fg,#f1f5f9)]">
          {seg.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{seg}</span>
  })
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
  const [searchQuery, setSearchQuery] = useState('')
  const [previewMode, setPreviewMode] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Saved')
  const [copiedContent, setCopiedContent] = useState(false)
  const [deletedEntry, setDeletedEntry] = useState<LocalFileEntry | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(files))
    } catch {
      /* ignore */
    }
  }, [files])

  const folderCounts = useMemo(
    () => ({
      All: files.length,
      Notes: files.filter((f) => f.folder === 'Notes').length,
      Projects: files.filter((f) => f.folder === 'Projects').length,
      Prompts: files.filter((f) => f.folder === 'Prompts').length,
    }),
    [files],
  )

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return files.filter((f) => {
      if (folderFilter !== 'All' && f.folder !== folderFilter) return false
      if (q && !f.name.toLowerCase().includes(q) && !f.content.toLowerCase().includes(q)) return false
      return true
    })
  }, [files, folderFilter, searchQuery])

  const selected = visible.find((f) => f.id === selectedId) || visible[0] || null

  const flashSaved = (msg = 'Saved') => {
    setSaveLabel(msg)
  }

  const createFile = () => {
    const folder = folderFilter === 'All' ? 'Notes' : folderFilter
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const created: LocalFileEntry = {
      id: `f_${Date.now()}`,
      folder,
      name: `note-${files.length + 1}.md`,
      content: `# New ${folder.slice(0, -1)}\n\n- [ ] Capture your first thought\n`,
      updatedAt: stamp,
    }
    setFiles((p) => [created, ...p])
    setSelectedId(created.id)
    setSearchQuery('')
    setPreviewMode(false)
    flashSaved(`Saved · ${stamp}`)
  }

  const updateSelected = (patch: Partial<LocalFileEntry>) => {
    if (!selected) return
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setFiles((p) => p.map((f) => (f.id === selected.id ? { ...f, ...patch, updatedAt: stamp } : f)))
    flashSaved(`Saved · ${stamp}`)
  }

  const handleDeleteSelected = () => {
    if (!selected || files.length <= 1) return
    const removed = selected
    setFiles((p) => p.filter((f) => f.id !== removed.id))
    setDeletedEntry(removed)
    window.setTimeout(() => setDeletedEntry((cur) => (cur?.id === removed.id ? null : cur)), 5000)
  }

  const undoDelete = () => {
    if (!deletedEntry) return
    setFiles((p) => [deletedEntry, ...p])
    setSelectedId(deletedEntry.id)
    setDeletedEntry(null)
    flashSaved('Restored')
  }

  const copySelectedContent = () => {
    if (!selected) return
    try {
      void navigator.clipboard.writeText(selected.content)
    } catch {
      /* ignore */
    }
    setCopiedContent(true)
    window.setTimeout(() => setCopiedContent(false), 1500)
  }

  const toggleMarkdownCheckbox = (lineIndex: number) => {
    if (!selected) return
    const rawLines = selected.content.split('\n')
    const line = rawLines[lineIndex]
    if (line === undefined) return
    if (/^\s*-\s+\[\s\]/.test(line)) {
      rawLines[lineIndex] = line.replace(/^(\s*-\s+)\[\s\]/, '$1[x]')
    } else if (/^\s*-\s+\[[xX]\]/.test(line)) {
      rawLines[lineIndex] = line.replace(/^(\s*-\s+)\[[xX]\]/, '$1[ ]')
    }
    updateSelected({ content: rawLines.join('\n') })
  }

  const wordCount = selected ? (selected.content.trim() ? selected.content.trim().split(/\s+/).length : 0) : 0
  const lineCount = selected ? selected.content.split('\n').length : 0

  return (
    <div className="flex h-full bg-[var(--dg-bg-deep,#07080b)] text-xs" data-uprize-files-body="true">
      {/* Left Folder & File Rail (256px so all 4 content-fitted category tabs fit unclipped on 1 row) */}
      <div className="flex w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[var(--dg-bg-base,#090b10)]">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
              Files &amp; Notes
            </span>
            <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
              {files.length}
            </span>
          </div>
          <button
            type="button"
            onClick={createFile}
            aria-label="Create new note"
            title="New note"
            className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:border-white/[0.18] hover:bg-white/[0.12] ${BASIC_FOCUS_RING}`}
          >
            <Plus className="h-3 w-3" />
            <span>New</span>
          </button>
        </div>

        {/* Search input */}
        <div className="border-b border-white/[0.06] p-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3 w-3 text-[#7b8ba1]" />
            <input
              ref={searchRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search files and notes"
              placeholder="Search files & notes…"
              className={`w-full rounded-lg border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] py-1.5 pl-7 pr-6 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${BASIC_FOCUS_RING}`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear file search"
                className={`absolute right-1.5 rounded p-0.5 text-[#7b8ba1] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Single-Row Content-Fitted Category Tabs (zero wrap, zero truncation) */}
        <div
          role="tablist"
          aria-label="Filter files by folder"
          data-files-category-tabs="true"
          className="flex items-center justify-between gap-1 border-b border-white/[0.06] p-1.5"
        >
          {(['All', 'Notes', 'Projects', 'Prompts'] as const).map((f) => {
            const active = folderFilter === f
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFolderFilter(f)}
                title={`${f} (${folderCounts[f]})`}
                className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-center font-mono text-[10.5px] font-medium transition-[background-color,color] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${BASIC_FOCUS_RING} ${
                  active
                    ? 'bg-white/[0.12] text-[var(--dg-fg,#f1f5f9)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                {f}
              </button>
            )
          })}
        </div>

        {/* File List or Helpful Empty State */}
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)]/70 p-4 text-center">
              <div className="text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">No matching files</div>
              <p className="mt-1 text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                Try another keyword or create a new note here.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className={`rounded-md border border-white/[0.10] bg-white/[0.05] px-2 py-1 text-[10.5px] text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.10] ${BASIC_FOCUS_RING}`}
                  >
                    Clear search
                  </button>
                )}
                <button
                  type="button"
                  onClick={createFile}
                  className={`rounded-md px-2 py-1 text-[10.5px] font-semibold text-[#07080b] ${BASIC_FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  + New Note
                </button>
              </div>
            </div>
          ) : (
            visible.map((file) => {
              const active = selected?.id === file.id
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-[background-color,color] duration-150 ${BASIC_FOCUS_RING} ${
                    active
                      ? 'bg-white/[0.10] text-[var(--dg-fg,#f1f5f9)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: active ? accentHex : undefined }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11.5px] font-medium">{file.name}</div>
                    <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] text-[#7b8ba1]">
                      <span>{file.folder}</span>
                      <span>{file.updatedAt}</span>
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </div>

      {/* Right Editor & Markdown Preview */}
      <div className="flex min-w-0 flex-1 flex-col">
        {deletedEntry && (
          <div
            role="status"
            className="flex items-center justify-between border-b border-white/[0.08] bg-[var(--dg-bg-elevated,#141824)] px-3 py-1.5 text-[11px] text-[var(--dg-fg,#f1f5f9)]"
          >
            <span>Deleted &ldquo;{deletedEntry.name}&rdquo;</span>
            <button
              type="button"
              onClick={undoDelete}
              className={`rounded-md bg-white/[0.10] px-2 py-0.5 font-semibold text-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.16] ${BASIC_FOCUS_RING}`}
            >
              Undo
            </button>
          </div>
        )}

        {selected ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <input
                  value={selected.name}
                  onChange={(e) => updateSelected({ name: e.target.value })}
                  aria-label="File name"
                  className={`min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--dg-fg,#f1f5f9)] hover:border-white/[0.08] focus:border-white/[0.18] focus:bg-[var(--dg-bg-deep,#07080b)]/70 ${BASIC_FOCUS_RING}`}
                />
                <select
                  aria-label="File folder"
                  value={selected.folder}
                  onChange={(e) =>
                    updateSelected({ folder: e.target.value as LocalFileEntry['folder'] })
                  }
                  className={`rounded-md border border-white/[0.09] bg-[var(--dg-bg-deep,#07080b)] px-2 py-1 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] ${BASIC_FOCUS_RING}`}
                >
                  <option value="Notes">Notes</option>
                  <option value="Projects">Projects</option>
                  <option value="Prompts">Prompts</option>
                </select>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode((v) => !v)}
                  aria-pressed={previewMode}
                  title={previewMode ? 'Switch to Markdown editor' : 'Preview rendered Markdown'}
                  className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
                >
                  {previewMode ? <Pencil className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  <span>{previewMode ? 'Edit' : 'Preview'}</span>
                </button>
                <button
                  type="button"
                  onClick={copySelectedContent}
                  title="Copy file content"
                  className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2 py-1 text-[11px] text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
                >
                  {copiedContent ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedContent ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onGenerateFromText(
                      `Build an interactive app from this file (${selected.name}): ${selected.content.slice(0, 320)}`,
                    )
                  }
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${BASIC_FOCUS_RING}`}
                  style={{ backgroundColor: accentHex }}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Open as AI App</span>
                </button>
                {files.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    aria-label={`Delete ${selected.name}`}
                    className={`rounded-lg p-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-rose-500/18 hover:text-rose-300 ${BASIC_FOCUS_RING}`}
                    title="Delete file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {previewMode ? (
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 text-[13px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                {selected.content.split('\n').map((rawLine, idx) => {
                  const trimmed = rawLine.trim()
                  if (!trimmed) return <div key={idx} className="h-2" />
                  if (trimmed.startsWith('### ')) {
                    return (
                      <h3 key={idx} className="pt-2 text-sm font-semibold text-[var(--dg-fg,#f1f5f9)]">
                        {renderSafeInlineMarkdown(trimmed.slice(4))}
                      </h3>
                    )
                  }
                  if (trimmed.startsWith('## ')) {
                    return (
                      <h2 key={idx} className="pt-2 text-[15px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                        {renderSafeInlineMarkdown(trimmed.slice(3))}
                      </h2>
                    )
                  }
                  if (trimmed.startsWith('# ')) {
                    return (
                      <h1 key={idx} className="text-base font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                        {renderSafeInlineMarkdown(trimmed.slice(2))}
                      </h1>
                    )
                  }
                  const cbMatch = trimmed.match(/^-\s+\[([ xX])\]\s+(.*)$/)
                  if (cbMatch) {
                    const checked = cbMatch[1].toLowerCase() === 'x'
                    return (
                      <label key={idx} className="flex cursor-pointer items-start gap-2 text-[12.5px]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMarkdownCheckbox(idx)}
                          className="mt-1 h-3.5 w-3.5 accent-[#38bdf8]"
                        />
                        <span className={checked ? 'line-through opacity-60' : 'text-[var(--dg-fg,#f1f5f9)]'}>
                          {renderSafeInlineMarkdown(cbMatch[2])}
                        </span>
                      </label>
                    )
                  }
                  if (trimmed.startsWith('- ')) {
                    return (
                      <div key={idx} className="flex items-start gap-2 pl-1 text-[12.5px]">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--dg-accent,#38bdf8)]" />
                        <span>{renderSafeInlineMarkdown(trimmed.slice(2))}</span>
                      </div>
                    )
                  }
                  return <p key={idx}>{renderSafeInlineMarkdown(trimmed)}</p>
                })}
              </div>
            ) : (
              <textarea
                value={selected.content}
                onChange={(e) => updateSelected({ content: e.target.value })}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                    e.preventDefault()
                    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    flashSaved(`Saved · ${stamp}`)
                  }
                }}
                aria-label={`Edit ${selected.name}`}
                placeholder="Start writing in Markdown…"
                className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] focus:outline-none"
              />
            )}

            {/* Instant Save Feedback & Document Metrics Footer */}
            <div className="flex shrink-0 items-center justify-between border-t border-white/[0.06] bg-[var(--dg-bg-base,#090b10)] px-3 py-1.5 font-mono text-[10px] text-[#7b8ba1]">
              <span className="inline-flex items-center gap-1.5 text-[#34d399]" data-files-save-status="true">
                <Check className="h-3 w-3" />
                <span>{saveLabel}</span>
              </span>
              <span className="tabular-nums">
                {wordCount} word{wordCount === 1 ? '' : 's'} · {lineCount} line{lineCount === 1 ? '' : 's'} · {selected.folder}
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
            <FileText className="h-7 w-7 text-[#7b8ba1]" />
            <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Select or create a file</div>
            <p className="max-w-xs text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
              Capture Markdown notes, checklists, or app prompts locally with instant autosave.
            </p>
            <button
              type="button"
              onClick={createFile}
              className={`mt-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#07080b] ${BASIC_FOCUS_RING}`}
              style={{ backgroundColor: accentHex }}
            >
              + New Note
            </button>
          </div>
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

function SettingsBodyImpl({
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
  const [settingsCategory, setSettingsCategory] = useState<'all' | 'audio_display' | 'system_ai' | 'appearance' | 'care'>('all')
  const [settingsQuery, setSettingsQuery] = useState('')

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

  const qLower = settingsQuery.trim().toLowerCase()
  const showSection = (cat: 'audio_display' | 'system_ai' | 'appearance' | 'care', keywords: string) => {
    if (settingsCategory !== 'all' && settingsCategory !== cat) return false
    if (qLower && !keywords.includes(qLower)) return false
    return true
  }

  const showAudioDisplay = showSection(
    'audio_display',
    'volume mute mic brightness nightlight xr wifi wi-fi bluetooth dnd read-back audio display',
  )
  const showSystemAi = showSection(
    'system_ai',
    'os tier homeos aitheros uprizeos fairies model routing local only first hybrid fusion cloud byok shell mode hydra workspace zen power',
  )
  const showAppearance = showSection(
    'appearance',
    'swarm particle density geometry galaxy iris flock metropolis mercury resonance voice tts spoken reduce motion animations accessibility',
  )
  const showCare = showSection('care', 'system care calm mode security posture orphans connect host')
  const hasVisibleSettings = showAudioDisplay || showSystemAi || showAppearance || showCare

  return (
    <div
      className="flex h-full flex-col bg-[var(--dg-bg-deep,#07080b)] text-xs text-[var(--dg-fg,#f1f5f9)]"
      data-uprize-settings-body="true"
    >
      {/* Clean Filter & Search Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Settings categories">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'audio_display', label: 'Audio & Display' },
              { id: 'system_ai', label: 'System & AI' },
              { id: 'appearance', label: 'Appearance' },
              { id: 'care', label: 'System Care' },
            ] as const
          ).map((cat) => {
            const active = settingsCategory === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSettingsCategory(cat.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${BASIC_FOCUS_RING} ${
                  active
                    ? 'bg-white/[0.12] text-[var(--dg-fg,#f1f5f9)]'
                    : 'text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                {cat.label}
              </button>
            )
          })}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#7b8ba1]" />
          <input
            value={settingsQuery}
            onChange={(e) => setSettingsQuery(e.target.value)}
            aria-label="Search settings"
            placeholder="Filter settings…"
            className={`w-40 rounded-lg border border-white/[0.09] bg-[var(--dg-bg-deep,#07080b)] py-1 pl-7 pr-6 text-[11px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${BASIC_FOCUS_RING}`}
          />
          {settingsQuery && (
            <button
              type="button"
              onClick={() => setSettingsQuery('')}
              aria-label="Clear settings filter"
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 text-[#7b8ba1] hover:text-[var(--dg-fg,#f1f5f9)] ${BASIC_FOCUS_RING}`}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {settingsNotice && (
          <div
            role="status"
            data-uprize-settings-receipt="true"
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
              settingsNotice.tone === 'ok'
                ? 'border-[#34d399]/35 bg-[#34d399]/10 text-[#a7f3d0]'
                : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              {settingsNotice.tone === 'ok' && <Check className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />}
              <span className="truncate font-mono text-[10.5px]">{settingsNotice.text}</span>
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {lastReceipt && lastReceipt.control_id !== 'os.undo' && (
                <button
                  type="button"
                  disabled={ctrlBusy}
                  onClick={() => void runOsControl('os.undo')}
                  className={`rounded-md border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-white/10 ${BASIC_FOCUS_RING}`}
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={() => setSettingsNotice(null)}
                aria-label="Dismiss notification"
                className={`rounded-md p-0.5 text-[var(--dg-fg-dim,#94a3b8)] hover:text-white ${BASIC_FOCUS_RING}`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {!hasVisibleSettings && (
          <div className="rounded-xl border border-dashed border-white/[0.12] bg-[var(--dg-bg-surface,#0c0e13)]/70 p-6 text-center">
            <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
              No settings match &ldquo;{settingsQuery}&rdquo;
            </div>
            <button
              type="button"
              onClick={() => {
                setSettingsQuery('')
                setSettingsCategory('all')
              }}
              className={`mt-2.5 rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.12] ${BASIC_FOCUS_RING}`}
            >
              Show all settings
            </button>
          </div>
        )}

        {/* OS Control: Audio & Display with Live Read-Back */}
        {showAudioDisplay && (
          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-sky-300">
                Audio &amp; Display Controls
              </span>
              {lastReceipt && (
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                    lastReceipt.read_back_match
                      ? 'border-[#34d399]/35 bg-[#34d399]/12 text-[#34d399]'
                      : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  {lastReceipt.read_back_match ? 'Verified' : 'Check state'} · {lastReceipt.via}
                </span>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/65 p-3">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10.5px]">
                  <span className="tabular-nums text-[var(--dg-fg,#f1f5f9)]">Volume: {osState.audio_volume}%</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={ctrlBusy}
                      onClick={() => void runOsControl('audio.volume.mute', { muted: !osState.audio_muted })}
                      className={`rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/10 ${BASIC_FOCUS_RING}`}
                    >
                      {osState.audio_muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      disabled={ctrlBusy}
                      onClick={() => void runOsControl('audio.mic.mute', { muted: !osState.mic_muted })}
                      className={`rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/10 ${BASIC_FOCUS_RING}`}
                    >
                      {osState.mic_muted ? 'Mic Off' : 'Mic On'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="System volume"
                  min={0}
                  max={100}
                  value={osState.audio_volume}
                  onChange={(e) => void runOsControl('audio.volume.set', { level: Number(e.target.value) })}
                  className={`w-full accent-sky-400 ${BASIC_FOCUS_RING}`}
                />
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/65 p-3">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10.5px]">
                  <span className="tabular-nums text-[var(--dg-fg,#f1f5f9)]">Brightness: {osState.display_brightness}%</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={ctrlBusy}
                      onClick={() => void runOsControl('display.nightlight.set', { enabled: !osState.nightlight })}
                      className={`rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/10 ${BASIC_FOCUS_RING}`}
                    >
                      {osState.nightlight ? 'Night ON' : 'Night OFF'}
                    </button>
                    <button
                      type="button"
                      disabled={ctrlBusy}
                      onClick={() => void runOsControl('display.xr.toggle', { enabled: !osState.xr_enabled })}
                      className={`rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-sky-200 hover:bg-white/10 ${BASIC_FOCUS_RING}`}
                    >
                      {osState.xr_enabled ? 'XR ON' : 'XR OFF'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="Display brightness"
                  min={10}
                  max={100}
                  value={osState.display_brightness}
                  onChange={(e) => void runOsControl('display.brightness.set', { level: Number(e.target.value) })}
                  className={`w-full accent-sky-400 ${BASIC_FOCUS_RING}`}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
              <button
                type="button"
                disabled={ctrlBusy}
                onClick={() => void runOsControl('net.wifi.set', { enabled: !osState.wifi_enabled })}
                className={`rounded-lg border px-2.5 py-1 transition ${BASIC_FOCUS_RING} ${
                  osState.wifi_enabled
                    ? 'border-sky-400/35 bg-sky-500/12 text-sky-100'
                    : 'border-white/10 bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/10'
                }`}
              >
                Wi-Fi: {osState.wifi_enabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                disabled={ctrlBusy}
                onClick={() => void runOsControl('net.bluetooth.set', { enabled: !osState.bluetooth_enabled })}
                className={`rounded-lg border px-2.5 py-1 transition ${BASIC_FOCUS_RING} ${
                  osState.bluetooth_enabled
                    ? 'border-sky-400/35 bg-sky-500/12 text-sky-100'
                    : 'border-white/10 bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/10'
                }`}
              >
                Bluetooth: {osState.bluetooth_enabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                disabled={ctrlBusy}
                onClick={() => void runOsControl('power.dnd.set', { enabled: !osState.dnd_enabled })}
                className={`rounded-lg border px-2.5 py-1 transition ${BASIC_FOCUS_RING} ${
                  osState.dnd_enabled
                    ? 'border-[#f5a642]/45 bg-[#f5a642]/14 text-[#fde68a]'
                    : 'border-white/10 bg-white/[0.04] text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/10'
                }`}
              >
                DND: {osState.dnd_enabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                disabled={ctrlBusy}
                onClick={() => void runOsControl('os.status')}
                className={`rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-sky-200 transition hover:bg-sky-500/20 ${BASIC_FOCUS_RING}`}
              >
                Read-Back Status
              </button>
            </div>
          </div>
        )}

        {/* OS Tier, Model Routing & Shell Mode */}
        {showSystemAi && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                  OS Tier
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'hearth' as OsTierId, label: '✿ HearthOS' },
                      { id: 'aitheros' as OsTierId, label: '◈ AitherOS' },
                      { id: 'uprizeos' as OsTierId, label: '▲ UprizeOS' },
                      { id: 'fairies' as OsTierId, label: '✦ FAIRIES' },
                    ]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      disabled={ctrlBusy}
                      onClick={() => void runOsControl('os.tier', { tier: t.id })}
                      className={`rounded-xl border px-2.5 py-2 text-left font-mono text-[10.5px] transition ${BASIC_FOCUS_RING} ${
                        osState.os_tier === t.id
                          ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                          : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                  Model Routing Mode
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'local_only', label: 'Local Only ($0)' },
                      { id: 'local_first', label: 'Local First' },
                      { id: 'hybrid_fusion', label: 'Hybrid Fusion' },
                      { id: 'cloud_primary', label: 'Cloud / BYOK' },
                    ]
                  ).map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      disabled={ctrlBusy}
                      onClick={() => void runOsControl('model.routing_mode', { routing_mode: rm.id })}
                      className={`rounded-xl border px-2.5 py-2 text-left font-mono text-[10.5px] transition ${BASIC_FOCUS_RING} ${
                        osState.routing_mode === rm.id
                          ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                          : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-white'
                      }`}
                    >
                      {rm.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                Shell Mode
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(['hydra', 'workspace', 'zen', 'power'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeShellMode(m)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${BASIC_FOCUS_RING} ${
                      shellMode === m
                        ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-white'
                    }`}
                  >
                    {m === 'hydra' ? 'Hydra Desk' : m.charAt(0).toUpperCase() + m.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Appearance, Motion & Voice */}
        {showAppearance && (
          <div className="space-y-3.5">
            <div>
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                Swarm Particle Density
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { v: 262144 as ParticleDensity, l: '262K · Light' },
                    { v: 524288 as ParticleDensity, l: '524K · Balanced' },
                    { v: 1048576 as ParticleDensity, l: '1M · Ultra' },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => onChangeDensity(opt.v)}
                    className={`rounded-xl border px-3 py-2 font-mono text-[11px] transition ${BASIC_FOCUS_RING} ${
                      density === opt.v
                        ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-white'
                    }`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                Swarm Geometry
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {AETHER_SCENES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onChangeScene(s.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left text-[11.5px] transition ${BASIC_FOCUS_RING} ${
                      sceneId === s.id
                        ? 'border-sky-400/60 bg-sky-500/15 font-medium text-white'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-white'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-3.5 py-3">
              <div>
                <div className="font-medium text-[var(--dg-fg,#f1f5f9)]">Spoken Voice Feedback (TTS)</div>
                <div className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {isBrowserVoiceSupported() ? 'Browser speech with AitherVoice fallback' : 'AitherVoice speech engine'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={ttsEnabled}
                aria-label="Toggle spoken voice feedback"
                onClick={() => {
                  const nextTts = !ttsEnabled
                  onToggleTts()
                  void runOsControl('voice.tts.set', { enabled: nextTts }).then((res) => {
                    if (!res.ok || !res.read_back_match) {
                      onToggleTts()
                    }
                  })
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-[background-color,border-color] duration-150 ${BASIC_FOCUS_RING}`}
                style={{
                  backgroundColor: ttsEnabled ? `${accentHex}38` : 'rgba(255,255,255,0.08)',
                  borderColor: ttsEnabled ? `${accentHex}88` : 'rgba(255,255,255,0.14)',
                }}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    ttsEnabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                  style={{ backgroundColor: ttsEnabled ? accentHex : '#94a3b8' }}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] px-3.5 py-3">
              <div>
                <div className="font-medium text-[var(--dg-fg,#f1f5f9)]">Reduce Motion</div>
                <div className="mt-0.5 text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                  Calm window transitions and sync with desktop motion preferences
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reduceMotion}
                aria-label="Toggle reduce motion"
                onClick={() => void handleToggleReduceMotion()}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-[background-color,border-color] duration-150 ${BASIC_FOCUS_RING}`}
                style={{
                  backgroundColor: reduceMotion ? `${accentHex}38` : 'rgba(255,255,255,0.08)',
                  borderColor: reduceMotion ? `${accentHex}88` : 'rgba(255,255,255,0.14)',
                }}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    reduceMotion ? 'translate-x-5' : 'translate-x-1'
                  }`}
                  style={{ backgroundColor: reduceMotion ? accentHex : '#94a3b8' }}
                />
              </button>
            </div>
          </div>
        )}

        {/* System Care & Calm Mode */}
        {showCare && (
          <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                <span className="font-medium text-[var(--dg-fg,#f1f5f9)]">System Care &amp; Calm Mode</span>
              </div>
              <button
                type="button"
                onClick={() => void probeSystemCare(true)}
                className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:bg-white/[0.10] ${BASIC_FOCUS_RING}`}
              >
                <RefreshCw className={`h-3 w-3 ${careState === 'loading' ? 'animate-spin' : ''}`} />
                <span>{localOptIn ? 'Refresh' : 'Connect Host'}</span>
              </button>
            </div>

            {!localOptIn && careState === 'idle' && (
              <div className="text-[11px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                Web preview mode — click Connect Host to inspect local Calm Mode, security posture, and cleanup status on an AitherOS desktop.
              </div>
            )}

            {careState === 'offline' && (
              <div className="text-[11px] leading-relaxed text-[#fde68a]">
                Local System Care service is not reachable from this browser context. On local AitherOS / UprizeOS desktops, confirm System Care is running.
              </div>
            )}

            {careState === 'online' && careSnap && (
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => void handleToggleCalm()}
                  className={`rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 text-left transition hover:border-sky-400/40 ${BASIC_FOCUS_RING}`}
                >
                  <div className="text-[9.5px] uppercase text-[var(--dg-fg-dim,#94a3b8)]">Calm Mode</div>
                  <div className={careSnap.calm?.enabled ? 'text-sky-300' : 'text-[var(--dg-fg-dim,#94a3b8)]'}>
                    {careSnap.calm?.enabled ? (careSnap.calm?.active_calming ? 'ACTIVE' : 'READY') : 'PAUSED'}
                  </div>
                  <div className="truncate text-[9.5px] text-[#7b8ba1]">
                    {careSnap.calm?.reason || (careSnap.calm?.daemon_running ? 'daemon live' : 'idle')}
                  </div>
                </button>
                <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5">
                  <div className="text-[9.5px] uppercase text-[var(--dg-fg-dim,#94a3b8)]">Security</div>
                  <div className="tabular-nums text-[var(--dg-fg,#f1f5f9)]">
                    {careSnap.security?.counts?.enabled ?? 0}✓ · {careSnap.security?.counts?.disabled ?? 0}! · {careSnap.security?.counts?.unknown ?? 0}?
                  </div>
                  <div className="text-[9.5px] text-[#7b8ba1]">verified posture</div>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5">
                  <div className="text-[9.5px] uppercase text-[var(--dg-fg-dim,#94a3b8)]">Orphans</div>
                  <div className="tabular-nums text-[var(--dg-fg,#f1f5f9)]">{careSnap.orphans?.orphan_count ?? 0} item(s)</div>
                  <div className="tabular-nums text-[9.5px] text-[#7b8ba1]">{(careSnap.orphans?.total_mb ?? 0).toFixed(1)} MB</div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const MemoSettingsBody = memo(SettingsBodyImpl)

function SettingsBody(props: React.ComponentProps<typeof SettingsBodyImpl>) {
  return <MemoSettingsBody {...props} />
}

const MemoBrowserBody = memo(BrowserBody)
const MemoTerminalBody = memo(TerminalBody)
const MemoFilesBody = memo(FilesBody)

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
  const pollRef = useRef<VisibilityIntervalHandle | null>(null)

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
      pollRef.current?.stop()
      pollRef.current = null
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
    pollRef.current?.stop()
    pollRef.current = scheduleVisibilityAwareInterval(
      async () => {
        const s = await refreshSession()
        if (s?.active || Date.now() - started > 180_000) {
          pollRef.current?.stop()
          pollRef.current = null
          setSigningIn(false)
          setNote(s?.active ? 'Signed in with OIDC PKCE (S256) ✓' : 'Sign-in timed out — try again.')
        }
        return true
      },
      {
        intervalMs: 2500,
        hiddenMode: 'pause',
        preventOverlap: true,
        backoffOnError: true,
        maxBackoffMs: 15_000,
      },
    )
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
            className={`inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-2.5 py-1 font-mono text-[10px] font-bold text-[#03101E] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${BASIC_FOCUS_RING}`}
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

const MemoZeroAuthyBody = memo(ZeroAuthyBody)
const MemoSalesCompelBody = memo(SalesCompelBody)
const MemoProtonSuiteBody = memo(ProtonSuiteBody)

function BasicWindowFrameImpl({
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
    ? { left: 6, top: 6, right: 6, bottom: 6, zIndex: win.z }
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
        contain: 'layout paint',
        willChange: dragging ? 'transform' : undefined,
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 92%, transparent)',
        backdropFilter: 'blur(12px) saturate(140%)',
        WebkitBackdropFilter: 'blur(12px) saturate(140%)',
        borderColor: focused
          ? 'var(--dg-glass-border, rgba(255, 255, 255, 0.10))'
          : 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
        boxShadow: focused
          ? 'inset 0 1px 0 rgba(255,255,255,0.09), 0 32px 90px rgba(0,0,0,0.75)'
          : 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 48px rgba(0,0,0,0.58)',
      }}
      className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border font-sans backdrop-blur-md transition-[border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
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
          if (e.pointerType === 'touch' && !e.isPrimary) return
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
        style={{ touchAction: win.maximized ? 'manipulation' : 'none' }}
        className={`flex h-9 shrink-0 select-none items-center justify-between border-b border-white/[0.06] bg-white/[0.015] px-3 ${
          win.maximized ? 'cursor-default' : 'cursor-grab touch-none active:cursor-grabbing'
        }`}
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
              aria-label={isCustomActive ? 'Switch back to native view' : 'Switch to AI-customized view'}
              title={isCustomActive ? 'Switch back to native view' : 'Switch to AI-customized view'}
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.06] hover:text-white ${BASIC_FOCUS_RING}`}
            >
              {isCustomActive ? 'Native' : 'Custom'}
            </button>
          )}
          {isCustomActive && (win.customHistory?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={onUndoCustom}
              aria-label="Undo last prompt customization"
              title="Undo last prompt customization"
              className={`flex h-7 w-7 items-center justify-center rounded-md text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.06] hover:text-white ${BASIC_FOCUS_RING}`}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCustomBar((v) => !v)}
            title="Customize this app's UI with a prompt"
            aria-label="Customize app UI"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition ${BASIC_FOCUS_RING} ${
              showCustomBar || isCustomActive
                ? 'bg-white/[0.08] text-[var(--dg-accent,#38bdf8)]'
                : 'text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onMinimize}
            aria-label={`Minimize ${win.title}`}
            title="Minimize"
            className={`flex h-7 w-7 items-center justify-center rounded-md text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.06] hover:text-white ${BASIC_FOCUS_RING}`}
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={win.maximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
            title={win.maximized ? 'Restore' : 'Maximize'}
            className={`flex h-7 w-7 items-center justify-center rounded-md text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.06] hover:text-white ${BASIC_FOCUS_RING}`}
          >
            {win.maximized ? <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.6} /> : <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${win.title}`}
            title="Close (Alt+W)"
            className={`flex h-7 w-7 items-center justify-center rounded-md text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-rose-500/15 hover:text-rose-300 ${BASIC_FOCUS_RING}`}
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
            <div className="flex items-center gap-2 rounded-xl border border-sky-400/35 bg-[var(--dg-bg-surface,#0c0e13)]/95 px-3.5 py-2 font-mono text-xs text-sky-200 shadow-2xl">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
              <span>Customizing {win.title}…</span>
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
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  setShowCustomBar(false)
                }
              }}
              aria-label={`Customize ${win.title} prompt`}
              placeholder={`Customize ${win.title} with a prompt (e.g. 'add a dark chart or filter')…`}
              className={`flex-1 rounded-lg border border-white/[0.09] bg-[var(--dg-bg-deep,#07080b)]/85 px-2.5 py-1 text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${BASIC_FOCUS_RING}`}
            />
            <button
              type="submit"
              disabled={win.customLoading}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none ${BASIC_FOCUS_RING}`}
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
            if (e.pointerType === 'touch' && !e.isPrimary) return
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

const MemoBasicWindowFrame = memo(BasicWindowFrameImpl)

export function BasicWindowFrame(props: React.ComponentProps<typeof BasicWindowFrameImpl>) {
  return <MemoBasicWindowFrame {...props} />
}

export function UprizeBasicWindowHost({
  windows,
  focusedId,
  swept,
  accentHex,
  activeTier,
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
  onOpenEditions,
  onLaunchNativeApp,
  onAskAgent,
  onOpenServerOobe,
  onOpenBasicWindow,
  onSpawnChildWindow,
  onSpawnAgentWindow,
  onSummonAgentUi,
  onOpenMcpTool,
}: BasicWindowHostProps) {
  const docTier = readDocumentSovereignTierOrNull()
  const effectiveHostTier = activeTier ? normalizeSovereignTier(activeTier) : docTier
  const visible = windows.filter((w) => {
    if (w.minimized) return false
    const enforcingTier = activeTier ?? w.ownerTier ?? docTier
    if (enforcingTier) {
      return isBasicWindowAllowedInTier(w.id, enforcingTier)
    }
    return true
  })
  if (visible.length === 0) return null

  return (
    <div
      aria-hidden={swept}
      data-uprize-host-tier={effectiveHostTier ?? undefined}
      className={`pointer-events-none absolute inset-0 z-[22] transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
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
            <MemoBrowserBody
              accentHex={accentHex}
              initialUrl={win.initialUrl}
              tier={activeTier ?? win.ownerTier ?? docTier ?? undefined}
              onGenerateFromText={onGenerateFromText}
            />
          )}
          {win.id === 'terminal' && (
            <MemoTerminalBody
              accentHex={accentHex}
              onRunCommand={onRunCommand}
              onGenerateFromText={onGenerateFromText}
            />
          )}
          {win.id === 'files' && (
            <MemoFilesBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
          )}
          {win.id === 'zeroauthy' && (
            <MemoZeroAuthyBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
          )}
          {win.id === 'salescompel' && (
            <MemoSalesCompelBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} onOpenInBrowser={onOpenBasicWindow ? (u) => onOpenBasicWindow('browser', u) : undefined} onSpawnChildWindow={onSpawnChildWindow} />
          )}
          {win.id === 'proton' && (
            <MemoProtonSuiteBody accentHex={accentHex} onGenerateFromText={onGenerateFromText} />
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
              tier={activeTier ?? win.ownerTier ?? docTier ?? 'uprizeos'}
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
              tier={activeTier ?? win.ownerTier ?? docTier ?? undefined}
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
              onOpenEditions={onOpenEditions}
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

export const MemoUprizeBasicWindowHost = memo(UprizeBasicWindowHost)

export default MemoUprizeBasicWindowHost
